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
import { Loader2, Upload, File as FileIcon, CheckCircle2, AlertTriangle, XCircle, Terminal } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";
import { ScrollArea } from "@/components/ui/scroll-area"; // Asegúrate de tener esto o usa un div con overflow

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

// Mapeo de columnas
const columnMapping: { [key: string]: string } = {
    'F.Atención': 'fechaAtencion',
    'Paciente': 'nombre',
    'Sexo': 'sexo',
    'Edad Expresada en Años': 'edadAnos',
    'Diagnostico 1 (CIE10)': 'diagnostico1',
    'Diagnostico 2 (CIE10)': 'diagnostico2',
    'Diagnostico 3 (CIE10)': 'diagnostico3',
    'Peso (kg)': 'pesoKg',
    'Talla (cm)': 'tallaCm',
    'IMC': 'imc',
    'Presión Arterial Sistólica': 'presionSistolica',
    'Presión Arterial Diastólica': 'presionDiastolica',
    'Colesterol-Total': 'colesterolTotal',
    'Colesterol HDL (mg/dl)': 'colesterolHDL',
    'Colesterol LDL (mg/dl)': 'colesterolLDL',
    'Triglicéridos mg/dL': 'trigliceridos',
    'Glicemia mg/dL': 'glicemia',
    'Riesgo Cardiovascular': 'riesgoCardiovascular',
    'Tabaquismo': 'tabaquismo',
    'Hipertensión': 'hipertension',
    'Diabetes': 'diabetes',
    'Sedentarismo': 'sedentarismo',
    'Obesidad': 'obesidad',
    'Dislipidemia': 'dislipidemia'
};

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  
  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();
  const logsEndRef = React.useRef<HTMLDivElement>(null);

  // Auto-scroll al final del log
  React.useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (message: string, type: LogType = "info") => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message
    };
    setLogs(prev => [...prev, entry]);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
      setProgress(0);
      setLogs([]);
    }
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      addLog("No hay conexión con Firebase.", "error");
      return;
    }

    setIsProcessing(true);
    addLog("Iniciando análisis de datos...", "info");

    // 1. Limpieza
    const cleanData = jsonData.filter((row, index) => {
        const rawName = row['Paciente'];
        const hasData = rawName && String(rawName).trim().length > 0;
        if (!hasData && index < 20) { // Solo loguear filas vacías si están al principio para no saturar
             // addLog(`Fila ${index + 2} ignorada (vacía).`, "warning");
        }
        return hasData;
    });

    addLog(`Se encontraron ${cleanData.length} filas con datos válidos.`, "info");

    if (cleanData.length === 0) {
        addLog("Error: El archivo no contiene pacientes o la columna 'Paciente' no existe.", "error");
        setIsProcessing(false);
        return;
    }

    const patientsCollection = collection(firestore, "patients");
    const BATCH_SIZE = 250; // Reducido para mayor seguridad
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
        // Pausa UI
        await new Promise(resolve => setTimeout(resolve, 100));

        const currentBatchNum = Math.floor(i / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(cleanData.length / BATCH_SIZE);
        
        addLog(`Procesando lote ${currentBatchNum} de ${totalBatches}...`, "info");
        setProgress(Math.round((i / cleanData.length) * 100));

        const batch = writeBatch(firestore);
        const chunk = cleanData.slice(i, i + BATCH_SIZE);
        let opsInBatch = 0;

        chunk.forEach((row, idx) => {
            const rowIndex = i + idx + 2; // Excel row number approximation
            try {
                const patientStr = String(row['Paciente'] || '').trim();
                const idMatch = patientStr.match(/^(\d+)/); 
                const docId = idMatch ? idMatch[1] : null;

                if (!docId) {
                    addLog(`Fila ${rowIndex}: OMITIDA. No se detectó RUT en "${patientStr.substring(0, 20)}..."`, "warning");
                    errorCount++;
                    return;
                }

                const mappedRow: any = {
                    id: docId,
                    avatarId: `patient-${(parseInt(docId) % 6) + 1}`
                };

                // Mapeo
                for (const [excelHeader, schemaKey] of Object.entries(columnMapping)) {
                    if (row[excelHeader] !== undefined) {
                        mappedRow[schemaKey] = row[excelHeader];
                    }
                }

                // Parsers
                const parseDate = (val: any) => {
                    if (!val) return undefined;
                    let date;
                    if (typeof val === 'number') date = new Date(Math.round((val - 25569) * 864e5));
                    else date = new Date(val);
                    return !isNaN(date.getTime()) ? date.toISOString().split('T')[0] : undefined;
                };

                const parseBoolean = (val: any) => {
                    if (!val) return false;
                    const s = String(val).toLowerCase().trim();
                    return !(s === 'no' || s === '0' || s === 'false');
                };

                const parseNumber = (val: any) => {
                    if (val === null || val === undefined || String(val).trim() === '') return undefined;
                    const num = Number(String(val).replace(',', '.'));
                    return isNaN(num) ? undefined : num;
                };

                // Normalización
                let riesgo = mappedRow.riesgoCardiovascular;
                if (riesgo === 'Moderado') riesgo = 'Medio';
                if (!['Bajo', 'Medio', 'Alto'].includes(riesgo)) riesgo = 'Bajo';

                const finalData = {
                    id: docId,
                    nombre: mappedRow.nombre,
                    fechaAtencion: parseDate(mappedRow.fechaAtencion),
                    sexo: mappedRow.sexo === 'M' ? 'Masculino' : (mappedRow.sexo === 'F' ? 'Femenino' : 'No especificado'),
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
                    avatarId: mappedRow.avatarId,
                };

                // Limpieza undefined
                Object.keys(finalData).forEach(key => (finalData as any)[key] === undefined && delete (finalData as any)[key]);

                // Validación
                const result = patientSchema.safeParse(finalData);
                
                if (result.success) {
                    const docRef = doc(patientsCollection, docId);
                    batch.set(docRef, result.data, { merge: true });
                    opsInBatch++;
                } else {
                    const errorMsg = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(', ');
                    addLog(`Error Fila ${rowIndex} (ID: ${docId}): ${errorMsg}`, "error");
                    errorCount++;
                }
            } catch (err: any) {
                addLog(`Excepción en fila ${rowIndex}: ${err.message}`, "error");
                errorCount++;
            }
        });

        if (opsInBatch > 0) {
            try {
                await batch.commit();
                successCount += opsInBatch;
                // Mensaje de éxito discreto por lote
                // addLog(`Lote ${currentBatchNum} guardado (${opsInBatch} pacientes).`, "success");
            } catch (batchError: any) {
                addLog(`ERROR CRÍTICO AL GUARDAR LOTE ${currentBatchNum}: ${batchError.message}`, "error");
            }
        }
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
    setLogs([]);
    addLog("Leyendo archivo...", "info");
    
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: "array" });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(sheet);
            addLog(`Archivo leído. ${jsonData.length} filas detectadas.`, "info");
            processAndUpload(jsonData);
        } catch (error: any) {
            addLog(`Error al parsear Excel: ${error.message}`, "error");
            setIsProcessing(false);
        }
    };
    
    reader.onerror = () => {
        addLog("Error de lectura de archivo I/O.", "error");
        setIsProcessing(false);
    }

    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar Pacientes</DialogTitle>
          <DialogDescription>
            Sube el archivo Excel. Revisa el log inferior para ver el estado de cada fila.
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
                    <Input type="file" className="hidden" onChange={handleFileChange} accept=".xlsx, .xls" />
                </label>
            ) : (
                <div className="flex items-center justify-between border p-3 rounded-md bg-slate-50">
                    <div className="flex items-center gap-3">
                        <FileIcon className="h-5 w-5 text-blue-600" />
                        <span className="text-sm font-medium truncate max-w-[200px]">{file.name}</span>
                    </div>
                    {!isProcessing && (
                        <Button variant="ghost" size="sm" onClick={() => setFile(null)} className="h-8 text-red-500 hover:text-red-700">
                            Cambiar
                        </Button>
                    )}
                </div>
            )}

            {/* BARRA DE PROGRESO */}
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

            {/* CONSOLA DE LOGS */}
            <div className="border rounded-md bg-slate-950 text-slate-50 p-3 h-64 font-mono text-xs flex flex-col shadow-inner">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
                    <Terminal className="h-3 w-3 text-slate-400" />
                    <span className="text-slate-400 font-bold">Log de Operaciones</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent pr-2">
                    {logs.length === 0 && (
                        <span className="text-slate-600 italic">Esperando archivo...</span>
                    )}
                    {logs.map((log) => (
                        <div key={log.id} className="flex gap-2">
                            <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                            <span className={
                                log.type === 'error' ? 'text-red-400' :
                                log.type === 'success' ? 'text-green-400' :
                                log.type === 'warning' ? 'text-yellow-400' :
                                'text-blue-300'
                            }>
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
            {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            {isProcessing ? "Procesando..." : "Comenzar Carga"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
