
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Upload,
  File as FileIcon,
  CheckCircle2,
  Terminal,
  X,
  MessageSquare,
} from "lucide-react";
import { useFirestore, useUser } from "@/firebase";
import { collection, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { usePatientsContext } from "@/contexts/patients-context";
import type { Encounter, Patient } from "@/lib/types";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { computeClinicalStatus } from "@/lib/clinical-computations";
import { Progress } from "../ui/progress";
import { writeBatch } from "firebase/firestore";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const normalizeHeader = (s: string): string => 
  String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.\u00BA\u00B0]/g, "").replace(/[-_/]+/g, " ").replace(/\s+/g, " ");

const getCell = (row: any, rowKeyMap: Map<string, string>, expectedHeader: string): any => {
    const normalizedExpected = normalizeHeader(expectedHeader);
    
    const directMappings: Record<string, string> = {
        "paciente": "Paciente",
        "f atencion": "F.Atención",
        "funcionario": "Funcionario ",
        "tipo funcionario": "Tipo-Funcionario ",
        "sexo": "Sexo ",
        "edad": "Edad Expresada en Años",
        "riesgo cardiovascular": "Riesgo Cardiovascular",
        "resultado hemoglobina glicosilada": "Resultado-Hemoglobina-Glicosilada",
        "presion arterial sistolica": "Presión Arterial Sistólica",
        "presion arterial diastolica": "Presión Arterial Diastólica",
        "colesterol ldl": "Colesterol LDL (mg/dl)",
        "peso kg": "Peso (kg)",
        "talla cm": "Talla (cm)",
        "imc": "IMC",
        "circunferencia de cintura": "Circunferencia de Cintura (cms)",
        "trigliceridos": "Triglicéridos mg/dL ",
        "glicemia": "Glicemia mg/dL",
        "vfg": "Velocidad de Filtración Glomerular (VFG) ",
        "rac": "Fecha Último RAC",
        "ecg": "Fecha Último Electrocardiograma",
        "fondo ojo": "Vigencia Fondo de Ojo",
        "diabetes": "Diabetes",
        "hipertension": "Hipertensión",
        "dislipidemia": "Dislipidemia",
        "obesidad": "Obesidad",
        "medicamentos": "Medicamentos"
    };

    const targetKey = directMappings[normalizedExpected];
    if (targetKey && row[targetKey] !== undefined) return row[targetKey];

    for (const [normalizedKey, originalKey] of rowKeyMap.entries()) {
        if (normalizedKey === normalizedExpected) return row[originalKey];
    }
    return undefined;
};

const parseNumber = (val: any): number | null => {
  if (val === null || val === undefined) return null;
  const raw = String(val).trim();
  if (raw === "" || isNaN(parseFloat(raw.replace(",", ".")))) return null;
  const num = Number(raw.replace(",", "."));
  return isFinite(num) ? num : null;
};

const parseDate = (val: any): string | null => {
  if (val === null || val === undefined) return null;
  
  const sStr = String(val).trim();

  if (/^\d{5,6}$/.test(sStr)) {
    const mStr = sStr.length === 6 ? sStr.substring(0, 2) : sStr.substring(0, 1);
    const yStr = sStr.length === 6 ? sStr.substring(2, 6) : sStr.substring(1, 5);
    const m = parseInt(mStr);
    const y = parseInt(yStr);
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) {
      return `${y}-${String(m).padStart(2, '0')}-01`;
    }
  }

  let date: Date | undefined;
  
  if (typeof val === 'number') {
    date = new Date(Math.round((val - 25569) * 864e5));
    const offset = date.getTimezoneOffset() * 60000;
    date = new Date(date.getTime() + offset);
  } 
  else if (typeof val === 'string') {
    const s = val.trim();
    if (!s) return null;
    const parts = s.split(/[\/\-]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      } else {
        date = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
      }
    } else {
      const tempDate = new Date(s);
      if (!isNaN(tempDate.getTime())) {
          const offset = tempDate.getTimezoneOffset() * 60000;
          date = new Date(tempDate.getTime() + offset);
      }
    }
  } 
  else if (val instanceof Date) {
    date = val;
  }
  
  if (date && !isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return null;
};

const normalizeRut = (rut: string): string | null => {
    if (!rut) return null;
    let r = String(rut).trim().toUpperCase().replace(/[^0-9K]/g, '');
    if (r.length < 1) return null;
    return r;
};

const isValueTrue = (val: any): boolean => {
  if (!val) return false;
  const s = normalizeHeader(String(val));
  const keywords = ['si', 'true', '1', 'diabet', 'hipertension', 'obesidad', 'dislipid'];
  return keywords.some(k => s.includes(k));
};

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [notes, setNotes] = React.useState("");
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
      addLog("Error: Faltan requisitos.");
      setIsProcessing(false);
      return;
    }

    setIsProcessing(true);
    setLogs([]);
    const totalRows = jsonData.length;
    setProgress({ processed: 0, total: totalRows });
    setStatusText(`Analizando ${totalRows} filas...`);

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
        notes: notes.trim(),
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

            const rut = normalizeRut(String(getCell(row, rowKeyMap, "Paciente")));
            if (!rut) {
                errorCount++;
                continue;
            }

            const medsRaw = getCell(row, rowKeyMap, "Medicamentos");
            const medications = medsRaw ? String(medsRaw).split(',').map(m => m.trim()).filter(m => m !== '') : [];

            const encounterId = doc(collection(firestore, `patients/${rut}/encounters`)).id;
            
            const rawFO = getCell(row, rowKeyMap, "Vigencia Fondo de Ojo");
            const parsedFO = parseDate(rawFO);

            const encounter: Encounter = {
                id: encounterId,
                patientId: rut,
                fechaAtencion: parseDate(getCell(row, rowKeyMap, "F.Atención")) || "2026-01-01",
                professional: {
                    name: String(getCell(row, rowKeyMap, "Funcionario") || "N/A"),
                    type: String(getCell(row, rowKeyMap, "Tipo-Funcionario") || "N/A"),
                },
                presionSistolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Sistólica")),
                presionDiastolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Diastólica")),
                pesoKg: parseNumber(getCell(row, rowKeyMap, "Peso (kg)")),
                tallaCm: parseNumber(getCell(row, rowKeyMap, "Talla (cm)")),
                imc: parseNumber(getCell(row, rowKeyMap, "IMC")),
                resultadoHemoglobinaGlicosilada: parseNumber(getCell(row, rowKeyMap, "Resultado-Hemoglobina-Glicosilada")),
                colesterolLDL: parseNumber(getCell(row, rowKeyMap, "Colesterol LDL")),
                riesgoCardiovascular: String(getCell(row, rowKeyMap, "Riesgo Cardiovascular") || "Desconocido"),
                diabetes: isValueTrue(getCell(row, rowKeyMap, "Diabetes")) ? "Diabetes" : null,
                hipertension: isValueTrue(getCell(row, rowKeyMap, "Hipertensión")) ? "Hipertensión" : null,
                dislipidemia: isValueTrue(getCell(row, rowKeyMap, "Dislipidemia")) ? "Dislipidemia" : null,
                obesidad: isValueTrue(getCell(row, rowKeyMap, "Obesidad")) ? "Obesidad" : null,
                medications: medications,
                fechaUltimoElectrocardiograma: parseDate(getCell(row, rowKeyMap, "ecg")),
                fechaUltimoRAC: parseDate(getCell(row, rowKeyMap, "rac")),
                vigenciaFondoOjo: parsedFO || (String(rawFO || '').includes("1. Vigente") ? "1. Vigente" : null),
                createdAt: serverTimestamp(),
                importBatchId: importId,
                patientName: String(getCell(row, rowKeyMap, "Paciente") || '').replace(/[0-9-K]/g, '').trim(),
                sexo: String(getCell(row, rowKeyMap, "Sexo") || ''),
                edadAnos: parseNumber(getCell(row, rowKeyMap, "Edad")),
                diagnosticos: [
                    row["Diagnostico 1 (CIE10)"],
                    row["Diagnostico 2 (CIE10)"],
                    row["Diagnostico 3 (CIE10)"]
                ]
                .map(d => String(d || "").trim())
                .filter(d => d !== "") as string[],
            };

            if (!patientEncountersMap.has(rut)) {
                patientEncountersMap.set(rut, []);
            }
            patientEncountersMap.get(rut)!.push(encounter);
        }
        
        setStatusText(`Procesando fila ${processedRowsCount} de ${totalRows}...`);
        setProgress({ processed: processedRowsCount, total: totalRows });
        await updateDoc(importRef, { processedRows: processedRowsCount });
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
                id: rut,
                docId: rut,
                nombre: mostRecentRow.patientName || 'Paciente',
                sexo: sexo,
                edadAnos: mostRecentRow.edadAnos ?? (existingPatient?.edadAnos || null),
                lastEncounterDate: mostRecentRow.fechaAtencion,
                avatarId: existingPatient?.avatarId || `patient-${(parseInt(rut.substring(0, 6)) % 6) + 1}`,
                status: (existingPatient?.status as any) || 'Activo',
            };

            const { updatedPatient } = computeClinicalStatus(patient, encounters, rules!);
            const patientRef = doc(firestore, 'patients', rut);
            
            const sanitizedPatient = JSON.parse(JSON.stringify(updatedPatient, (key, value) => value === undefined ? null : value));
            
            batch.set(patientRef, { ...sanitizedPatient, updatedAt: serverTimestamp() }, { merge: true });

            encounters.forEach(enc => {
                const encounterRef = doc(firestore, `patients/${rut}/encounters`, enc.id);
                const sanitizedEncounter = JSON.parse(JSON.stringify(enc, (key, value) => value === undefined ? null : value));
                batch.set(encounterRef, sanitizedEncounter);
            });
        }
        writePromises.push(batch.commit());
    }
    
    try {
        await Promise.all(writePromises);
        addLog(`Importación completada con éxito.`);
        await updateDoc(importRef, { status: 'Terminado', errorCount });
    } catch(e: any) {
        addLog(`Error en carga a Firestore: ${e.message}`);
        await updateDoc(importRef, { status: 'Fallido', errorCount: totalRows });
    }
    
    toast({ title: "Carga Finalizada", description: "La agenda se ha poblado con las sugerencias automáticas." });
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
        addLog(`Error en lectura de archivo: ${error.message}`);
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };
  
  const handleClose = () => {
    if (isProcessing) return;
    setFile(null);
    setNotes("");
    setLogs([]);
    onOpenChange(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar Controles de Pacientes</DialogTitle>
          <DialogDescription>
            Suba su archivo Excel. El sistema generará automáticamente las sugerencias de citas basadas en el algoritmo PSCV.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
            {!file ? (
              <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 border-slate-300 transition-colors">
                <div className="flex flex-col items-center justify-center">
                  <Upload className="w-10 h-10 text-slate-400 mb-2" />
                  <p className="text-sm text-slate-500 font-medium">Click para seleccionar archivo Excel (.xlsx)</p>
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
                  <Button variant="ghost" size="sm" onClick={() => setFile(null)} className="text-red-500 hover:text-red-700">
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )}

            <div className="space-y-2">
                <Label htmlFor="import-notes" className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted-foreground">
                    <MessageSquare className="h-3 w-3" /> Observaciones de la Carga (Opcional)
                </Label>
                <Textarea 
                    id="import-notes"
                    placeholder="Ej: Datos correspondientes al corte de enero 2026..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={isProcessing}
                    className="resize-none h-20"
                />
            </div>
            
            {isProcessing && (
              <div className="space-y-2">
                  <Progress value={progress.total > 0 ? (progress.processed / progress.total) * 100 : 0} />
                  <p className="text-sm text-muted-foreground text-center font-medium animate-pulse">{statusText}</p>
              </div>
            )}

            {logs.length > 0 && (
                 <div className="border rounded-md bg-slate-950 text-slate-50 p-3 h-48 font-mono text-xs flex flex-col shadow-inner">
                    <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
                        <Terminal className="h-3 w-3 text-slate-400" />
                        <span className="text-slate-400 font-bold">Consola de Importación</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-1">
                        {logs.map((log, index) => <p key={index}>{log}</p>)}
                    </div>
                </div>
            )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isProcessing}>Cerrar</Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing || isUserLoading || !user}>
              {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isProcessing ? "Procesando..." : "Cargar y Generar Agenda"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
