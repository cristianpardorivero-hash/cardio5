"use client";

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
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc, serverTimestamp } from "firebase/firestore";
import { usePatientsContext } from "@/contexts/patients-context";
import type { Patient, Encounter } from "@/lib/types";

// --- TIPOS ---
type LogType = "info" | "success" | "warning" | "error";
interface LogEntry {
  id: string;
  timestamp: string;
  type: LogType;
  message: string;
}

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// --- Colaborador Clínico (Simulación de Cloud Function) ---
// En una app real, esto estaría en el backend.
// Aquí lo simulamos en el cliente para demostrar la funcionalidad.
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { computeClinicalStatus } from "@/lib/clinical-computations";


const normalizeHeader = (s: string): string => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.\u00BA\u00B0]/g, "").replace(/[-_/]+/g, " ").replace(/\s+/g, " ");

const getCell = (row: any, rowKeyMap: Map<string, string>, expectedHeader: string): any => {
    const directHit = row[expectedHeader];
    if (directHit !== undefined) return directHit;

    const normalizedExpected = normalizeHeader(expectedHeader);
    for (const [normalizedKey, originalKey] of rowKeyMap.entries()) {
        if (normalizedKey.includes(normalizedExpected)) {
            return row[originalKey];
        }
    }
    return undefined;
};

const parseNumber = (val: any): number | undefined => {
  if (val === null || val === undefined) return undefined;
  const raw = String(val).trim();
  if (raw === "" || isNaN(parseFloat(raw.replace(",", ".")))) return undefined;
  const num = Number(raw.replace(",", "."));
  return isFinite(num) ? num : undefined;
};

const parseDate = (val: any): string | undefined => {
  if (!val) return undefined;

  let date: Date | undefined;
  if (typeof val === 'number' && val > 1 && val < 100000) {
    date = new Date(Math.round((val - 25569) * 864e5));
  } else if (typeof val === 'string') {
    const s = val.trim();
    const partsSlash = s.split('/');
    if (partsSlash.length === 3) {
      date = new Date(parseInt(partsSlash[2]), parseInt(partsSlash[1]) - 1, parseInt(partsSlash[0]));
    } else {
      const partsDash = s.split('-');
      if (partsDash.length === 3) {
        date = new Date(parseInt(partsDash[0]), parseInt(partsDash[1]) - 1, parseInt(partsDash[2]));
      } else if (!isNaN(Date.parse(s))) {
        date = new Date(s);
      }
    }
  } else if (val instanceof Date) {
    date = val;
  }
  
  if (date && !isNaN(date.getTime())) {
    return date.toISOString().split('T')[0]; // Formato YYYY-MM-DD
  }
  return undefined;
};

const normalizeRut = (rut: string): string | null => {
    if (!rut) return null;
    let r = String(rut).trim().toUpperCase().replace(/[^0-9K]/g, '');
    if (r.length < 2) return null;
    return r;
}

const getConditionValue = (row: any, rowKeyMap: Map<string, string>, key: string): boolean => {
    const val = getCell(row, rowKeyMap, key);
    if (val === true || String(val).toLowerCase().trim() === 'si' || String(val).toLowerCase().trim() === 'sí') {
        return true;
    }
    const normalizedVal = normalizeHeader(String(val));
    const normalizedKey = normalizeHeader(key);
    // e.g. if cell value is "Diabetes" and key is "Diabetes"
    return normalizedVal.includes(normalizedKey) || normalizedVal.includes(key.toLowerCase());
};

const getAllDiagnoses = (row: any, rowKeyMap: Map<string, string>): string[] => {
    const diagnoses = [];
    const d1 = getCell(row, rowKeyMap, "Diagnostico 1");
    const d2 = getCell(row, rowKeyMap, "Diagnostico 2");
    const d3 = getCell(row, rowKeyMap, "Diagnostico 3");
    if(d1) diagnoses.push(String(d1));
    if(d2) diagnoses.push(String(d2));
    if(d3) diagnoses.push(String(d3));
    return diagnoses;
}

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const { rules } = useClinicalRules();

  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();

  const addLog = (message: string, type: LogType = "info") => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [...prev, entry]);
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      addLog("Error: Firestore no está disponible.", "error");
      return;
    }
     if (!rules) {
      addLog("Error: Reglas clínicas no cargadas. Intente de nuevo.", "error");
      return;
    }

    setIsProcessing(true);
    setLogs([]);
    addLog("Iniciando procesamiento de archivo...", "info");

    const BATCH_SIZE = 400;
    const patientCache: Map<string, Patient> = new Map();

    for (let i = 0; i < jsonData.length; i += BATCH_SIZE) {
      const batch = writeBatch(firestore);
      const chunk = jsonData.slice(i, i + BATCH_SIZE);
      addLog(`--- Procesando lote ${i / BATCH_SIZE + 1} (${chunk.length} filas) ---`, "info");
      
      for (const row of chunk) {
        const rowKeyMap = new Map(Object.keys(row).map(k => [normalizeHeader(k), k]));

        const patientIdentifier = getCell(row, rowKeyMap, "Paciente") || getCell(row, rowKeyMap, "RUT");
        const rut = normalizeRut(String(patientIdentifier));

        if (!rut) {
          addLog(`Fila ${i + 1}: Omitida. No se pudo encontrar o normalizar el RUT.`, "warning");
          continue;
        }

        const encounterId = doc(collection(firestore, `patients/${rut}/encounters`)).id;
        const encounterRef = doc(firestore, `patients/${rut}/encounters`, encounterId);
        
        const encounter: Encounter = {
          id: encounterId,
          patientId: rut,
          fechaAtencion: parseDate(getCell(row, rowKeyMap, "F.Atención")) || new Date().toISOString().split('T')[0],
          professional: {
            name: String(getCell(row, rowKeyMap, "Funcionario") || "N/A"),
            type: String(getCell(row, rowKeyMap, "Tipo-Funcionario") || "N/A"),
          },
          presionSistolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Sistólica")),
          presionDiastolica: parseNumber(getCell(row, rowKeyMap, "Presión Arterial Diastólica")),
          pesoKg: parseNumber(getCell(row, rowKeyMap, "Peso (kg)")),
          tallaCm: parseNumber(getCell(row, rowKeyMap, "Talla (cm)")),
          imc: parseNumber(getCell(row, rowKeyMap, "IMC")),
          circunferenciaCintura: parseNumber(getCell(row, rowKeyMap, "Circunferencia de Cintura")),
          resultadoHemoglobinaGlicosilada: parseNumber(getCell(row, rowKeyMap, "Resultado-Hemoglobina-Glicosilada")),
          colesterolLDL: parseNumber(getCell(row, rowKeyMap, "Colesterol LDL")),
          colesterolHDL: parseNumber(getCell(row, rowKeyMap, "Colesterol HDL")),
          colesterolTotal: parseNumber(getCell(row, rowKeyMap, "Colesterol-Total")),
          trigliceridos: parseNumber(getCell(row, rowKeyMap, "Triglicéridos")),
          glicemia: parseNumber(getCell(row, rowKeyMap, "Glicemia")),
          creatinina: parseNumber(getCell(row, rowKeyMap, "Creatinina")),
          velocidadFiltracionGlomerular: parseNumber(getCell(row, rowKeyMap, "Velocidad de Filtración Glomerular")),
          razonAlbuminaCreatinina: parseNumber(getCell(row, rowKeyMap, "Razón Albúmina Creatinina")),
          diagnosticos: getAllDiagnoses(row, rowKeyMap),
          riesgoCardiovascular: String(getCell(row, rowKeyMap, "Riesgo Cardiovascular") || "Desconocido"),
          createdAt: serverTimestamp(),
        };

        batch.set(encounterRef, encounter);

        // Actualizar o crear el resumen del paciente en caché
        let patientSummary = patientCache.get(rut) || {
          id: rut,
          docId: rut,
          nombre: String(patientIdentifier).replace(rut, '').replace('-', '').trim(),
          sexo: getCell(row, rowKeyMap, "Sexo") === "M" ? "Masculino" : "Femenino",
          edadAnos: parseNumber(getCell(row, rowKeyMap, "Edad Expresada en Años")),
          lastEncounterDate: encounter.fechaAtencion,
          avatarId: `patient-${(parseInt(rut.substring(0, 6)) % 6) + 1}`,
          createdAt: serverTimestamp(),
        };

        if (!patientSummary.lastEncounterDate || new Date(encounter.fechaAtencion) > new Date(patientSummary.lastEncounterDate)) {
             patientSummary.lastEncounterDate = encounter.fechaAtencion;
             patientSummary.edadAnos = parseNumber(getCell(row, rowKeyMap, "Edad Expresada en Años")) || patientSummary.edadAnos;
        }

        const { updatedPatient } = computeClinicalStatus(patientSummary, [encounter], rules);
        patientCache.set(rut, { ...updatedPatient, updatedAt: serverTimestamp() });
      }

      try {
        // Escribir los resúmenes de paciente actualizados en el batch
        patientCache.forEach((patient, rut) => {
            const patientRef = doc(firestore, 'patients', rut);
            batch.set(patientRef, patient, { merge: true });
        });
        
        await batch.commit();
        addLog(`Lote ${i / BATCH_SIZE + 1} guardado con éxito.`, "success");
      } catch (e: any) {
        addLog(`Error al guardar lote: ${e.message}`, "error");
      }
      patientCache.clear(); // Limpiar caché para el siguiente lote
    }

    addLog("Proceso de carga finalizado.", "success");
    toast({ title: "Carga Finalizada", description: "Los datos de los pacientes han sido importados y procesados." });
    refetchPatients();
    setIsProcessing(false);
    onOpenChange(false); // Cerrar diálogo al finalizar
  };

  const handleProcessFile = () => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: null });
        processAndUpload(jsonData as any[]);
      } catch (error: any) {
        addLog(`Error al leer el archivo Excel: ${error.message}`, "error");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Importar Controles de Pacientes</DialogTitle>
          <DialogDescription>
            Selecciona un archivo Excel (.xlsx) con los registros de atención para cargarlos al sistema.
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
                <Input type="file" className="hidden" onChange={(e) => e.target.files && setFile(e.target.files[0])} accept=".xlsx, .xls" />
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
            
            {logs.length > 0 && (
                 <div className="border rounded-md bg-slate-950 text-slate-50 p-3 h-40 font-mono text-xs flex flex-col shadow-inner mt-2">
                    <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
                        <Terminal className="h-3 w-3 text-slate-400" />
                        <span className="text-slate-400 font-bold">Consola de Carga</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-1 pr-2">
                        {logs.map((log) => (
                        <div key={log.id} className="flex gap-2">
                            <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                            <span className={ log.type === "error" ? "text-red-400" : log.type === "success" ? "text-green-400" : log.type === "warning" ? "text-yellow-400" : "text-blue-300" }>
                            {log.message}
                            </span>
                        </div>
                        ))}
                    </div>
                </div>
            )}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cerrar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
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
