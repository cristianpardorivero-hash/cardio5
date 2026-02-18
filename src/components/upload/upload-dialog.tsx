
'use client';

import * as React from "react";
import * as XLSX from "xlsx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Upload,
  File as FileIcon,
  CheckCircle2,
  Terminal,
  X,
} from "lucide-react";
import { useFirestore, useUser } from "@/firebase";
import { collection, writeBatch, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { usePatientsContext } from "@/contexts/patients-context";
import type { Patient, Encounter, Appointment, ImportBatch } from "@/lib/types";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { computeClinicalStatus } from "@/lib/clinical-computations";
import { Progress } from "../ui/progress";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const normalizeHeader = (s: string): string => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.\u00BA\u00B0]/g, "").replace(/[-_/]+/g, " ").replace(/\s+/g, " ");

const getCell = (row: any, rowKeyMap: Map<string, string>, expectedHeader: string): any => {
    const normalizedExpected = normalizeHeader(expectedHeader);
    
    // Mapa de alias para cabeceras comunes en exportaciones clínicas (Chile)
    const aliases: Record<string, string[]> = {
        "riesgo cardiovascular": ["riesgo cv", "rcv", "riesgo", "cv", "cardiovascular"],
        "resultado hemoglobina glicosilada": ["hba1c", "glicosilada", "hba1 c", "hba1", "glicosilada (%)"],
        "presion arterial sistolica": ["pa sistolica", "pas", "pa s", "sistolica", "p.a. sistolica", "p.a.s."],
        "presion arterial diastolica": ["pa diastolica", "pad", "pa d", "diastolica", "p.a. diastolica", "p.a.d."],
        "colesterol ldl": ["ldl", "col ldl", "colesterol-ldl"],
        "peso kg": ["peso", "peso (kg)", "peso kg"],
        "talla cm": ["talla", "talla (cm)", "estatura"],
        "f atencion": ["fecha", "f atención", "fecha atención", "f. atención", "f.atencion"],
        "paciente": ["rut", "id", "identificador", "paciente", "rut paciente"],
        "funcionario": ["profesional", "medico", "enfermera", "funcionario", "nombre profesional"],
        "estamento": ["tipo funcionario", "estamento", "cargo", "tipo", "especialidad"]
    };

    const currentAliases = aliases[normalizedExpected] || [];

    for (const [normalizedKey, originalKey] of rowKeyMap.entries()) {
        if (normalizedKey === normalizedExpected) return row[originalKey];
        if (currentAliases.includes(normalizedKey)) return row[originalKey];
        if (normalizedKey.includes(normalizedExpected) || normalizedExpected.includes(normalizedKey)) return row[originalKey];
        
        // Búsqueda en los alias
        for (const alias of currentAliases) {
            if (normalizedKey.includes(alias)) return row[originalKey];
        }
    }
    return undefined;
};

const parseNumber = (val: any): number | null => {
  if (val === null || val === undefined) return null;
  // Evitamos parsear RUTs o Años como métricas si son muy grandes, 
  // pero permitimos valores clínicos comunes (PA, HbA1c, etc)
  const raw = String(val).trim();
  if (raw === "" || isNaN(parseFloat(raw.replace(",", ".")))) return null;
  
  const num = Number(raw.replace(",", "."));
  return isFinite(num) ? num : null;
};

const parseDate = (val: any): string | undefined => {
  if (!val) return undefined;

  let date: Date | undefined;
  if (typeof val === 'number' && val > 1 && val < 100000) {
    date = new Date(Math.round((val - 25569) * 864e5));
    const userTimezoneOffset = date.getTimezoneOffset() * 60000;
    date = new Date(date.getTime() + userTimezoneOffset);
  } else if (typeof val === 'string') {
    const s = val.trim();
    const partsSlash = s.split('/');
    if (partsSlash.length === 3) {
      date = new Date(parseInt(partsSlash[2]), parseInt(partsSlash[1]) - 1, parseInt(partsSlash[0]));
    } else {
      const tempDate = new Date(s);
      if (!isNaN(tempDate.getTime())) {
          const userTimezoneOffset = tempDate.getTimezoneOffset() * 60000;
          date = new Date(tempDate.getTime() + userTimezoneOffset);
      }
    }
  } else if (val instanceof Date) {
    date = val;
  }
  
  if (date && !isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return undefined;
};

const normalizeRut = (rut: string): string | null => {
    if (!rut) return null;
    let r = String(rut).trim().toUpperCase().replace(/[^0-9K]/g, '');
    if (r.length < 1) return null; // RUTs cortos permitidos para demos
    return r;
};

const getConditionValue = (row: any, rowKeyMap: Map<string, string>, key: string): string | null => {
    const originalValue = getCell(row, rowKeyMap, key);
    if (!originalValue) return null;
    const normalizedValue = normalizeHeader(String(originalValue));
    if (normalizedValue === 'si' || normalizedValue === 'sí' || normalizedValue === normalizeHeader(key)) {
        return key; 
    }
    return null;
};

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [logs, setLogs] = React.useState<string[]>([]);
  const [progress, setProgress] = React.useState({ processed: 0, total: 0 });
  const [statusText, setStatusText] = React.useState("");
  const { rules } = useClinicalRules();
  const { user, isUserLoading } = useUser();

  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients, patients: existingPatients } = usePatientsContext();

  const addLog = (message: string) => {
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev]);
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!user || !firestore || !rules || !file) {
      addLog("Error: Faltan requisitos (Auth, Firestore, Reglas o Archivo).");
      setIsProcessing(false);
      return;
    }

    setIsProcessing(true);
    setLogs([]);
    const totalRows = jsonData.length;
    setProgress({ processed: 0, total: totalRows });
    setStatusText(`Iniciando procesamiento de ${totalRows} filas...`);

    const importId = doc(collection(firestore, 'imports')).id;
    const importRef = doc(collection(firestore, 'imports'), importId);
    let errorCount = 0;
    
    await setDoc(importRef, {
        id: importId,
        originalFileName: file.name,
        userId: user.uid,
        createdAt: serverTimestamp(),
        status: 'Procesando',
        totalRows: totalRows,
        processedRows: 0,
        errorCount: 0,
    });

    const BATCH_SIZE = 400;
    const CHUNK_SIZE = 500;
    const patientEncountersMap: Map<string, Encounter[]> = new Map();
    let processedRowsCount = 0;

    for (let i = 0; i < jsonData.length; i += CHUNK_SIZE) {
        const chunk = jsonData.slice(i, i + CHUNK_SIZE);
        for (const row of chunk) {
            processedRowsCount++;
            const rowKeyMap = new Map(Object.keys(row).map(k => [normalizeHeader(k), k]));

            const patientIdentifier = getCell(row, rowKeyMap, "Paciente") || getCell(row, rowKeyMap, "RUT");
            const rut = normalizeRut(String(patientIdentifier));

            if (!rut) {
                errorCount++;
                continue;
            }

            const encounterId = doc(collection(firestore, `patients/${rut}/encounters`)).id;
            
            // Detección mejorada de profesional y estamento
            const staffType = getCell(row, rowKeyMap, "Estamento");
            const profName = getCell(row, rowKeyMap, "Funcionario");

            const encounter: Encounter = {
                id: encounterId,
                patientId: rut,
                fechaAtencion: parseDate(getCell(row, rowKeyMap, "F.Atención")) || new Date().toISOString().split('T')[0],
                professional: {
                    name: String(profName || "N/A"),
                    type: String(staffType || "N/A"),
                },
                presionSistolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Sistólica")),
                presionDiastolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Diastólica")),
                pesoKg: parseNumber(getCell(row, rowKeyMap, "Peso (kg)")),
                tallaCm: parseNumber(getCell(row, rowKeyMap, "Talla (cm)")),
                imc: parseNumber(getCell(row, rowKeyMap, "IMC")),
                resultadoHemoglobinaGlicosilada: parseNumber(getCell(row, rowKeyMap, "Resultado-Hemoglobina-Glicosilada")),
                colesterolLDL: parseNumber(getCell(row, rowKeyMap, "Colesterol LDL")),
                riesgoCardiovascular: String(getCell(row, rowKeyMap, "Riesgo Cardiovascular") || "Desconocido"),
                diabetes: getConditionValue(row, rowKeyMap, 'Diabetes'),
                hipertension: getConditionValue(row, rowKeyMap, 'Hipertensión'),
                dislipidemia: getConditionValue(row, rowKeyMap, 'Dislipidemia'),
                createdAt: serverTimestamp(),
                importBatchId: importId,
                patientName: String(patientIdentifier || ''),
                sexo: String(getCell(row, rowKeyMap, "Sexo") || ''),
                edadAnos: parseNumber(getCell(row, rowKeyMap, "Edad")),
            };

            if (!patientEncountersMap.has(rut)) {
                patientEncountersMap.set(rut, []);
            }
            patientEncountersMap.get(rut)!.push(encounter);
        }
        
        setStatusText(`Analizando ${processedRowsCount} de ${totalRows} filas...`);
        setProgress({ processed: processedRowsCount, total: totalRows });
        await updateDoc(importRef, { processedRows: processedRowsCount });
        await new Promise(resolve => setTimeout(resolve, 0));
    }
    
    const patientRuts = Array.from(patientEncountersMap.keys());
    const writePromises: Promise<void>[] = [];

    for (let i = 0; i < patientRuts.length; i += BATCH_SIZE) {
        const batch = writeBatch(firestore);
        const chunkRuts = patientRuts.slice(i, i + BATCH_SIZE);

        for (const rut of chunkRuts) {
            const encounters = patientEncountersMap.get(rut)!;
            const mostRecentRow = encounters.sort((a,b) => new Date(b.fechaAtencion).getTime() - new Date(a.fechaAtencion).getTime())[0];
            const rawSexo = (mostRecentRow.sexo || '').toUpperCase();
            const sexo = rawSexo.startsWith('M') ? 'Masculino' : rawSexo.startsWith('F') ? 'Femenino' : 'No especificado';
            
            const existingPatient = existingPatients.find(p => p.id === rut);

            const patient: Patient = {
                ...(existingPatient as Patient || {}),
                id: rut,
                docId: rut,
                nombre: String(mostRecentRow.patientName || 'Sin Nombre').replace(rut, '').replace('-', '').trim(),
                sexo: sexo,
                edadAnos: mostRecentRow.edadAnos ?? existingPatient?.edadAnos ?? null,
                lastEncounterDate: mostRecentRow.fechaAtencion,
                avatarId: existingPatient?.avatarId || `patient-${(parseInt(rut.substring(0, 6)) % 6) + 1}`,
                status: 'Activo',
            };

            const { updatedPatient } = computeClinicalStatus(patient, encounters, rules!);
            const patientRef = doc(firestore, 'patients', rut);
            batch.set(patientRef, { ...updatedPatient, updatedAt: serverTimestamp() }, { merge: true });

            encounters.forEach(enc => {
                const encounterRef = doc(firestore, `patients/${rut}/encounters`, enc.id);
                batch.set(encounterRef, enc);
            });
        }
        writePromises.push(batch.commit());
    }
    
    try {
        await Promise.all(writePromises);
        addLog(`Importación exitosa: ${patientRuts.length} pacientes procesados.`);
    } catch(e: any) {
        errorCount = patientRuts.length;
        addLog(`Error en escritura: ${e.message}`);
    }
    
    await updateDoc(importRef, {
        status: errorCount > 0 ? 'Fallido' : 'Terminado',
        processedRows: processedRowsCount,
        errorCount: errorCount,
    });

    toast({ title: "Carga Finalizada", description: "Los datos de los pacientes han sido importados correctamente." });
    refetchPatients();
    setIsProcessing(false);
  };

  const handleProcessFile = () => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array", cellDates: true });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: null });
        processAndUpload(jsonData as any[]);
      } catch (error: any) {
        addLog(`Error al leer Excel: ${error.message}`);
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };
  
  const handleClose = () => {
    if (isProcessing) return;
    setFile(null);
    setLogs([]);
    setProgress({ processed: 0, total: 0 });
    setStatusText("");
    onOpenChange(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar Controles de Pacientes</DialogTitle>
          <DialogDescription>
            Sube tu archivo Excel (.xlsx) con los registros de atención. El sistema detectará automáticamente los profesionales y calculará los próximos controles basándose en el riesgo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
            {!file ? (
              <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 border-slate-300 transition-colors">
                <div className="flex flex-col items-center justify-center">
                  <Upload className="w-10 h-10 text-slate-400 mb-2" />
                  <p className="text-sm text-slate-500 font-medium">
                    Click para seleccionar archivo Excel (.xlsx)
                  </p>
                </div>
                <Input type="file" className="hidden" onChange={(e) => e.target.files && setFile(e.target.files[0])} accept=".xlsx, .xls" disabled={isProcessing}/>
              </label>
            ) : (
              <div className="flex items-center justify-between border p-4 rounded-md bg-green-50 border-green-200">
                <div className="flex items-center gap-3">
                  <FileIcon className="h-6 w-6 text-green-600" />
                  <div>
                    <p className="text-sm font-bold text-green-800">{file.name}</p>
                    <p className="text-xs text-green-600">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                {!isProcessing && (
                  <Button variant="ghost" size="sm" onClick={() => setFile(null)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
            
            {isProcessing && (
              <div className="space-y-2">
                  <Progress value={progress.total > 0 ? (progress.processed / progress.total) * 100 : 0} />
                  <p className="text-sm text-muted-foreground text-center">
                    {statusText}
                  </p>
              </div>
            )}

            {logs.length > 0 && (
                 <div className="border rounded-md bg-slate-950 text-slate-50 p-3 h-48 font-mono text-xs flex flex-col shadow-inner mt-2">
                    <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
                        <Terminal className="h-3 w-3 text-slate-400" />
                        <span className="text-slate-400 font-bold">Consola de Carga</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-1 pr-2">
                        {logs.map((log, index) => (
                         <p key={index} className="whitespace-pre-wrap">{log}</p>
                        ))}
                    </div>
                </div>
            )}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={handleClose} disabled={isProcessing}>
            {isProcessing ? "Cerrar (al finalizar)" : "Cerrar"}
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing || isUserLoading || !user}>
              {isProcessing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              {isProcessing ? "Procesando..." : "Cargar y Procesar"}
            </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

