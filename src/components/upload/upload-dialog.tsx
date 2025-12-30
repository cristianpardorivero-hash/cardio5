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
import { Loader2, Upload, File as FileIcon, CheckCircle2, XCircle } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";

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
  const [statusMessage, setStatusMessage] = React.useState("");
  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
      setProgress(0);
      setStatusMessage("");
    }
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) return;

    setIsProcessing(true);
    setStatusMessage("Analizando y limpiando archivo...");

    // 1. Limpieza estricta inicial
    const cleanData = jsonData.filter(row => {
        const rawName = row['Paciente'];
        // Verificar que tenga nombre/RUT y que no sea una fila vacía
        return rawName && String(rawName).trim().length > 0;
    });

    if (cleanData.length === 0) {
        toast({ variant: "destructive", title: "Error", description: "El archivo parece estar vacío o no tiene la columna 'Paciente'." });
        setIsProcessing(false);
        return;
    }

    const patientsCollection = collection(firestore, "patients");
    
    // ESTRATEGIA SECUENCIAL: Lotes de 400 (Seguro bajo el límite de 500 de Firestore)
    const BATCH_SIZE = 400; 
    let successCount = 0;
    let errorCount = 0;

    // Iteramos por bloques y ENVIAMOS inmediatamente
    for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
        
        // 1. Pausa obligatoria para refrescar la UI (Evita el congelamiento)
        await new Promise(resolve => setTimeout(resolve, 50));

        const currentBatchIndex = Math.floor(i / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(cleanData.length / BATCH_SIZE);
        
        setStatusMessage(`Subiendo lote ${currentBatchIndex} de ${totalBatches}...`);
        setProgress(Math.round((i / cleanData.length) * 100));

        // 2. Crear un nuevo batch para este bloque
        const batch = writeBatch(firestore);
        const chunk = cleanData.slice(i, i + BATCH_SIZE);
        let operationsInBatch = 0;

        chunk.forEach((row) => {
            try {
                // Extracción segura de ID
                const patientStr = String(row['Paciente'] || '').trim();
                const idMatch = patientStr.match(/^(\d+)/); 
                const docId = idMatch ? idMatch[1] : null;

                if (!docId) return; // Si no hay ID, saltamos silenciosamente

                const mappedRow: any = {
                    id: docId,
                    avatarId: `patient-${(parseInt(docId) % 6) + 1}`
                };

                // Mapeo de columnas
                for (const [excelHeader, schemaKey] of Object.entries(columnMapping)) {
                    if (row[excelHeader] !== undefined) {
                        mappedRow[schemaKey] = row[excelHeader];
                    }
                }

                // --- Parsers ---
                const parseDate = (val: any) => {
                    if (!val) return undefined;
                    let date;
                    if (typeof val === 'number') {
                         // Excel serial date conversion
                        date = new Date(Math.round((val - 25569) * 864e5));
                    } else {
                        date = new Date(val);
                    }
                    if (!isNaN(date.getTime())) {
                        return date.toISOString().split('T')[0];
                    }
                    return undefined;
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

                // Normalización de Riesgo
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

                // Limpieza de undefined
                Object.keys(finalData).forEach(key => (finalData as any)[key] === undefined && delete (finalData as any)[key]);

                // Validación Zod (Silenciosa para no saturar consola)
                const result = patientSchema.safeParse(finalData);
                
                if (result.success) {
                    const docRef = doc(patientsCollection, docId);
                    batch.set(docRef, result.data, { merge: true });
                    operationsInBatch++;
                } else {
                    errorCount++; // Contamos error pero no detenemos
                }
            } catch (err) {
                console.error("Error en fila individual", err);
                errorCount++;
            }
        });

        // 3. ENVIAR ESTE LOTE AHORA MISMO
        if (operationsInBatch > 0) {
            try {
                await batch.commit(); // Esperamos a que Firebase confirme antes de seguir
                successCount += operationsInBatch;
            } catch (batchError) {
                console.error("Error al subir lote:", batchError);
                toast({ 
                    variant: "destructive", 
                    title: "Error de conexión", 
                    description: "Falló un lote de datos. Intentando continuar..." 
                });
            }
        }
    }

    // Finalización
    setProgress(100);
    setStatusMessage("¡Completado!");
    
    toast({
        title: "Proceso Finalizado",
        description: `Se cargaron ${successCount} registros exitosamente.`,
        className: "bg-green-600 text-white"
    });
    
    refetchPatients();
    
    setTimeout(() => {
        onOpenChange(false);
        setFile(null);
        setProgress(0);
    }, 1500);
    
    setIsProcessing(false);
  };

  const handleProcessFile = () => {
    if (!file) return;
    setIsProcessing(true);
    setStatusMessage("Leyendo archivo...");
    
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: "array" });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            // Usamos raw: true para controlar mejor el parsing manual de fechas
            const jsonData = XLSX.utils.sheet_to_json(sheet);
            processAndUpload(jsonData);
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Error crítico", description: "No se pudo leer el archivo Excel." });
            setIsProcessing(false);
        }
    };
    
    reader.onerror = () => {
        toast({ variant: "destructive", title: "Error", description: "Error de lectura de archivo." });
        setIsProcessing(false);
    }

    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Importar Pacientes</DialogTitle>
          <DialogDescription>
            Sube tu Excel. El proceso subirá los datos por partes para evitar errores.
          </DialogDescription>
        </DialogHeader>

        <div className="py-6 space-y-6">
            {!isProcessing ? (
                 <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 border-slate-300 transition-colors">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        {file ? (
                             <FileIcon className="w-8 h-8 text-green-600 mb-2" />
                        ) : (
                             <Upload className="w-8 h-8 text-slate-400 mb-2" />
                        )}
                        <p className="text-sm text-slate-500 font-medium text-center px-4">
                            {file ? file.name : "Seleccionar archivo Excel (.xlsx)"}
                        </p>
                    </div>
                    <Input type="file" className="hidden" onChange={handleFileChange} accept=".xlsx, .xls" />
                </label>
            ) : (
                <div className="space-y-4">
                    <div className="flex justify-between text-xs text-slate-600 font-medium">
                        <span>{statusMessage}</span>
                        <span>{progress}%</span>
                    </div>
                    {/* Barra de progreso */}
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden shadow-inner border border-slate-200">
                        <div 
                            className="bg-blue-600 h-full rounded-full transition-all duration-300 ease-out" 
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                    <p className="text-xs text-center text-muted-foreground animate-pulse">
                        Sincronizando con base de datos...
                    </p>
                </div>
            )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
            {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            {isProcessing ? "Subiendo..." : "Iniciar Carga"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
