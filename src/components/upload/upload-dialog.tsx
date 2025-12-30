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
import { Loader2, Upload, File as FileIcon, CheckCircle2, Terminal } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";
import { ScrollArea } from "@/components/ui/scroll-area"; 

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

// Mapeo de columnas (Excel -> objeto)
const columnMapping: Record<string, string> = {
  "F.Atención": "fechaAtencion",
  "Paciente": "pacienteRaw", // RUT + NOMBRE (lo separamos)
  "Sexo": "sexo",
  "Edad Expresada en Años": "edadAnos",
  "Diagnostico 1 (CIE10)": "diagnostico1",
  "Diagnostico 2 (CIE10)": "diagnostico2",
  "Diagnostico 3 (CIE10)": "diagnostico3",
  "Peso (kg)": "pesoKg",
  "Talla (cm)": "tallaCm",
  "IMC": "imc",
  "Presión Arterial Sistólica": "presionSistolica",
  "Presión Arterial Diastólica": "presionDiastolica",
  "Colesterol-Total": "colesterolTotal",
  "Colesterol HDL (mg/dl)": "colesterolHDL",
  "Colesterol LDL (mg/dl)": "colesterolLDL",
  "Triglicéridos mg/dL": "trigliceridos",
  "Glicemia mg/dL": "glicemia",
  "Riesgo Cardiovascular": "riesgoCardiovascular",
  "Tabaquismo": "tabaquismo",
  "Hipertensión": "hipertension",
  "Diabetes": "diabetes",
  "Sedentarismo": "sedentarismo",
  "Obesidad": "obesidad",
  "Dislipidemia": "dislipidemia",
};

// ---------- Helpers (robustos para Excel) ----------
const normText = (v: any) =>
  String(v ?? "")
    .replace(/\u00A0/g, " ") // NBSP
    .replace(/\s+/g, " ")
    .trim();

const findKeyInsensitive = (obj: Record<string, any>, desired: string) => {
  const target = normText(desired).toLowerCase();
  return Object.keys(obj).find((k) => normText(k).toLowerCase() === target);
};

const normalizeRut = (s: string) => {
  // Soporta: 12.345.678-9 | 12345678-9 | 12345678-K
  const str = normText(s);
  const m = str.match(/(\d{1,2}(?:\.\d{3}){2}-[\dkK]|\d{7,8}-[\dkK])/);
  if (!m) return null;
  return m[1].replace(/\./g, "").toLowerCase(); // 10953343-2
};

const extractNombre = (s: string) => {
  // Quita el RUT al inicio si existe
  const str = normText(s);
  const out = str.replace(
    /^\s*(\d{1,2}(?:\.\d{3}){2}-[\dkK]|\d{7,8}-[\dkK])\s*/i,
    ""
  );
  return normText(out) || undefined;
};

const parseDate = (val: any) => {
  if (!val) return undefined;

  let date: Date;
  if (val instanceof Date) date = val;
  else if (typeof val === "number") {
    // Excel serial
    date = new Date(Math.round((val - 25569) * 864e5));
  } else {
    date = new Date(String(val));
  }

  if (isNaN(date.getTime())) return undefined;
  return date.toISOString().split("T")[0];
};

const parseNumber = (val: any) => {
  if (val === null || val === undefined || normText(val) === "") return undefined;
  const num = Number(String(val).replace(",", "."));
  return isNaN(num) ? undefined : num;
};

const parseBoolean = (val: any) => {
  const s = normText(val).toLowerCase();
  if (!s) return false;
  if (["no", "0", "false", "n"].includes(s)) return false;
  if (["si", "sí", "1", "true", "x"].includes(s)) return true;
  // Si trae texto tipo "diabetes", "hipertensión" -> true
  return true;
};

const safePreview = (s: string, max = 32) => (s.length <= max ? s : `${s.slice(0, max)}...`);

function hashCode(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

// ---------- Componente ----------
export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [logs, setLogs] = React.useState<LogEntry[]>([]);

  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const logsEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (message: string, type: LogType = "info") => {
    const entry: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
    };
    setLogs((prev) => [...prev, entry]);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.[0]) {
      setFile(event.target.files[0]);
      setProgress(0);
      setLogs([]);
    }
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      addLog("No hay conexión con Firebase.", "error");
      toast({ variant: "destructive", title: "Error", description: "No hay conexión con Firebase." });
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    addLog("Iniciando análisis de datos...", "info");

    // 1) Limpieza: detectar columna Paciente aunque venga con espacios raros
    const cleanData = jsonData.filter((row) => {
      const k = findKeyInsensitive(row, "Paciente") ?? "Paciente";
      const raw = row?.[k];
      return normText(raw).length > 0;
    });

    addLog(`Archivo: ${jsonData.length} filas leídas. Válidas: ${cleanData.length}.`, "info");

    if (cleanData.length === 0) {
      addLog("Error: No hay filas válidas o no existe la columna 'Paciente'.", "error");
      setIsProcessing(false);
      return;
    }

    const patientsCollection = collection(firestore, "patients");

    // 2) Batching seguro. Firestore permite 500 ops por batch; usamos menos por margen.
    const BATCH_SIZE = 350;

    let successCount = 0;
    let errorCount = 0;

    const totalBatches = Math.ceil(cleanData.length / BATCH_SIZE);

    for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
      await new Promise((resolve) => setTimeout(resolve, 30)); // respirar UI

      const currentBatchNum = Math.floor(i / BATCH_SIZE) + 1;
      const chunk = cleanData.slice(i, i + BATCH_SIZE);

      addLog(`Procesando lote ${currentBatchNum}/${totalBatches} (${chunk.length} filas)...`, "info");

      const batch = writeBatch(firestore);
      let opsInBatch = 0;

      for (let idx = 0; idx < chunk.length; idx++) {
        const row = chunk[idx];
        const rowIndex = i + idx + 2; // aproximación fila Excel

        try {
          const pacienteKey = findKeyInsensitive(row, "Paciente") ?? "Paciente";
          const pacienteStr = normText(row[pacienteKey]);

          const rut = normalizeRut(pacienteStr);
          if (!rut) {
            addLog(
              `Fila ${rowIndex}: OMITIDA. No se detectó RUT en "${safePreview(pacienteStr)}"`,
              "warning"
            );
            errorCount++;
            continue;
          }

          const nombreLimpio = extractNombre(pacienteStr);

          // Mapeo robusto a headers (tolerante a espacios/nbps)
          const mappedRow: any = {};
          for (const [excelHeader, schemaKey] of Object.entries(columnMapping)) {
            const rk = findKeyInsensitive(row, excelHeader);
            const value = rk ? row[rk] : row[excelHeader];
            if (value !== undefined) mappedRow[schemaKey] = value;
          }

          // Normalización de riesgo (tolerante a espacios y mayúsculas)
          let riesgo = normText(mappedRow.riesgoCardiovascular);
          if (riesgo) {
            riesgo = riesgo.charAt(0).toUpperCase() + riesgo.slice(1).toLowerCase();
          }
          if (riesgo === "Moderado") riesgo = "Medio";
          if (!["Bajo", "Medio", "Alto"].includes(riesgo)) riesgo = "Bajo";

          // Sexo robusto
          const sexoRaw = normText(mappedRow.sexo).toUpperCase();
          const sexo =
            sexoRaw === "M"
              ? "Masculino"
              : sexoRaw === "F"
              ? "Femenino"
              : "No especificado";

          const finalData: any = {
            id: rut,
            nombre: nombreLimpio,
            fechaAtencion: parseDate(mappedRow.fechaAtencion),
            sexo,
            edadAnos: parseNumber(mappedRow.edadAnos),
            diagnostico1: mappedRow.diagnostico1 ? String(mappedRow.diagnostico1) : undefined,
            diagnostico2: mappedRow.diagnostico2 ? String(mappedRow.diagnostico2) : undefined,
            diagnostico3: mappedRow.diagnostico3 ? String(mappedRow.diagnostico3) : undefined,
            pesoKg: parseNumber(mappedRow.pesoKg),
            tallaCm: parseNumber(mappedRow.tallaCm),
            imc: parseNumber(mappedRow.imc),
            presionSistolica: parseNumber(mappedRow.presionSistolica),
            presionDiastolica: parseNumber(mappedRow.presionDiastolica),
            colesterolTotal: parseNumber(mappedRow.colesterolTotal),
            colesterolHDL: parseNumber(mappedRow.colesterolHDL),
            colesterolLDL: parseNumber(mappedRow.colesterolLDL),
            trigliceridos: parseNumber(mappedRow.trigliceridos),
            glicemia: parseNumber(mappedRow.glicemia),
            riesgoCardiovascular: riesgo,
            tabaquismo: parseBoolean(mappedRow.tabaquismo),
            hipertension: parseBoolean(mappedRow.hipertension),
            diabetes: parseBoolean(mappedRow.diabetes),
            sedentarismo: parseBoolean(mappedRow.sedentarismo),
            obesidad: parseBoolean(mappedRow.obesidad),
            dislipidemia: parseBoolean(mappedRow.dislipidemia),
            avatarId: `patient-${(Math.abs(hashCode(rut)) % 6) + 1}`,
          };

          // eliminar undefined
          Object.keys(finalData).forEach((k) => finalData[k] === undefined && delete finalData[k]);

          const result = patientSchema.safeParse(finalData);

          if (!result.success) {
            const errorMsg = result.error.issues
              .map((iss) => `${iss.path.join(".") || "campo"}: ${iss.message}`)
              .join(" | ");
            addLog(`Fila ${rowIndex} (ID: ${rut}): ${errorMsg}`, "error");
            errorCount++;
            continue;
          }

          const docRef = doc(patientsCollection, rut);
          batch.set(docRef, result.data, { merge: true });
          opsInBatch++;
        } catch (err: any) {
          addLog(`Excepción fila ${rowIndex}: ${err?.message ?? String(err)}`, "error");
          errorCount++;
        }
      }

      // Commit
      if (opsInBatch > 0) {
        try {
          await batch.commit();
          successCount += opsInBatch;
          addLog(`Lote ${currentBatchNum}/${totalBatches} guardado (${opsInBatch} registros).`, "success");
        } catch (batchError: any) {
          addLog(
            `ERROR al guardar lote ${currentBatchNum}/${totalBatches}: ${batchError?.message ?? String(batchError)}`,
            "error"
          );
        }
      } else {
        addLog(`Lote ${currentBatchNum}/${totalBatches} sin registros válidos para guardar.`, "warning");
      }

      const done = Math.min(100, Math.round(((i + chunk.length) / cleanData.length) * 100));
      setProgress(done);
    }

    setProgress(100);

    const finalMsg = `Proceso finalizado. Subidos: ${successCount}. Errores/Omitidos: ${errorCount}.`;
    addLog(finalMsg, errorCount > 0 ? "warning" : "success");

    if (successCount > 0) {
      toast({ title: "Carga Completa", description: finalMsg });
      refetchPatients();
    } else {
      toast({ variant: "destructive", title: "Fallo", description: "No se cargaron pacientes." });
    }

    setIsProcessing(false);
  };

  const handleProcessFile = () => {
    if (!file) return;

    setIsProcessing(true);
    setProgress(0);
    setLogs([]);
    addLog("Leyendo archivo...", "info");

    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        // Importante: defval y raw hacen el parse más estable
        const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: true }) as any[];

        addLog(`Archivo leído. ${jsonData.length} filas detectadas.`, "info");
        processAndUpload(jsonData);
      } catch (error: any) {
        addLog(`Error al parsear Excel: ${error?.message ?? String(error)}`, "error");
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      addLog("Error de lectura de archivo (I/O).", "error");
      setIsProcessing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar Pacientes</DialogTitle>
          <DialogDescription>
            Sube el archivo Excel. Revisa el log inferior para ver el estado del proceso.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {!file ? (
            <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 border-slate-300 transition-colors">
              <div className="flex flex-col items-center justify-center">
                <Upload className="w-8 h-8 text-slate-400 mb-2" />
                <p className="text-sm text-slate-500 font-medium text-center px-4">
                  Click para seleccionar Excel
                </p>
              </div>
              <Input
                type="file"
                className="hidden"
                onChange={handleFileChange}
                accept=".xlsx, .xls"
              />
            </label>
          ) : (
            <div className="flex items-center justify-between border p-3 rounded-md bg-slate-50">
              <div className="flex items-center gap-3">
                <FileIcon className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium truncate max-w-[240px]">{file.name}</span>
              </div>
              {!isProcessing && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFile(null)}
                  className="h-8 text-red-500 hover:text-red-700"
                >
                  Cambiar
                </Button>
              )}
            </div>
          )}

          {isProcessing && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Progreso global</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="border rounded-md bg-slate-950 text-slate-50 p-3 h-64 font-mono text-xs flex flex-col shadow-inner">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
              <Terminal className="h-3 w-3 text-slate-400" />
              <span className="text-slate-400 font-bold">Log de Operaciones</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 pr-2">
              {logs.length === 0 && (
                <span className="text-slate-600 italic">Esperando archivo...</span>
              )}
              {logs.map((log) => (
                <div key={log.id} className="flex gap-2">
                  <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                  <span
                    className={
                      log.type === "error"
                        ? "text-red-400"
                        : log.type === "success"
                        ? "text-green-400"
                        : log.type === "warning"
                        ? "text-yellow-400"
                        : "text-blue-300"
                    }
                  >
                    {log.message}
                  </span>
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cerrar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
            {isProcessing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-2 h-4 w-4" />
            )}
            {isProcessing ? "Procesando..." : "Comenzar Carga"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
