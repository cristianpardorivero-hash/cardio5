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
import { Loader2, Upload, File as FileIcon, CheckCircle2, AlertCircle } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Mapeo exacto de tus columnas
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
    setStatusMessage("Limpiando datos...");

    // 1. FILTRADO INICIAL: Eliminar filas vacías o basura del Excel
    // Tu archivo tiene muchas filas con comas al final, esto las elimina.
    const cleanData = jsonData.filter(row => {
        const rawName = row['Paciente'];
        // Solo procesamos si hay algo en la columna Paciente
        return rawName && String(rawName).trim().length > 0;
    });

    if (cleanData.length === 0) {
        toast({ variant: "destructive", title: "Archivo vacío", description: "No se encontraron datos válidos." });
        setIsProcessing(false);
        return;
    }

    const patientsCollection = collection(firestore, "patients");
    const batches: any[] = [];
    let batch = writeBatch(firestore);
    let batchOpCount = 0;
    let successCount = 0;
    
    // 2. PROCESAMIENTO POR LOTES (CHUNK)
    // Procesamos de 50 en 50 para dejar respirar al navegador
    const CHUNK_SIZE = 50; 

    for (let i = 0; i < cleanData.length; i += CHUNK_SIZE) {
        // PAUSA TÉCNICA: Esto evita que se congele la pantalla
        await new Promise(resolve => setTimeout(resolve, 5));

        const chunk = cleanData.slice(i, i + CHUNK_SIZE);
        const currentProgress = Math.round((i / cleanData.length) * 100);
        setProgress(currentProgress);
        setStatusMessage(`Procesando ${i} de ${cleanData.length} pacientes...`);

        chunk.forEach((row) => {
            try {
                const patientStr = String(row['Paciente'] || '').trim();
                const idMatch = patientStr.match(/^(\d+)/); 
                const docId = idMatch ? idMatch[1] : null;

                if (!docId) return; // Saltamos si no hay ID

                const mappedRow: any = {
                    id: docId,
                    avatarId: `patient-${(parseInt(docId) % 6) + 1}`
                };

                for (const [excelHeader, schemaKey] of Object.entries(columnMapping)) {
                    if (row[excelHeader] !== undefined) {
                        mappedRow[schemaKey] = row[excelHeader];
                    }
                }

                // --- TRANSFORMACIÓN DE DATOS ---

                // Fechas Excel
                const parseDate = (val: any) => {
                    if (!val) return undefined;
                    let date;
                    if (typeof val === 'number') {
                        date = new Date(Math.round((val - 25569) * 864e5));
                    } else {
                        date = new Date(val);
                    }
                    if (!isNaN(date.getTime())) {
                        return date.toISOString().split('T')[0];
                    }
                    return undefined;
                };

                // Booleanos (Enfermedades)
                // Si la celda tiene texto (ej: "Diabetes"), es true.
                const parseBoolean = (val: any) => {
                    if (!val) return false;
                    const s = String(val).toLowerCase().trim();
                    if (s === 'no' || s === '0' || s === 'false') return false;
                    return true; 
                };

                const parseNumber = (val: any) => {
                    if (val === null || val === undefined || String(val).trim() === '') return undefined;
                    const num = Number(String(val).replace(',', '.'));
                    return isNaN(num) ? undefined : num;
                };

                // Corrección Riesgo Cardiovascular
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

                // Validación simple para velocidad (evitamos loguear cada error)
                const result = patientSchema.safeParse(finalData);
                
                if (result.success) {
                    const docRef = doc(patientsCollection, docId);
                    batch.set(docRef, result.data, { merge: true });
                    batchOpCount++;
                    successCount++;
                }

                // Lógica de Batches de Firestore (max 500)
                if (batchOpCount >= 450) {
                    batches.push(batch);
                    batch = writeBatch(firestore);
                    batchOpCount = 0;
                }

            } catch (err) {
                // Ignoramos errores individuales para no detener el proceso masivo
            }
        });
    }

    if (batchOpCount > 0) batches.push(batch);

    // 3. SUBIDA A FIREBASE
    setStatusMessage(`Guardando ${successCount} registros...`);
    
    try {
        // Subimos los lotes uno por uno para actualizar progreso
        const totalBatches = batches.length;
        for (let i = 0; i < totalBatches; i++) {
            await batches[i].commit();
            // Actualizar progreso en la etapa de subida (los últimos 10% de la barra)
            setProgress(90 + Math.round(((i + 1) / totalBatches) * 10)); 
        }

        toast({
            title: "¡Éxito!",
            description: `${successCount} pacientes importados correctamente.`,
            className: "bg-green-600 text-white"
        });
        refetchPatients();
    } catch (e) {
        console.error(e);
        toast({ variant: "destructive", title: "Error", description: "Falló la conexión al guardar los datos." });
    }

    setIsProcessing(false);
    setProgress(100);
    setTimeout(() => {
        onOpenChange(false);
        setFile(null);
        setProgress(0);
    }, 1000);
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
            const jsonData = XLSX.utils.sheet_to_json(sheet);
            processAndUpload(jsonData);
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", title: "Error", description: "El archivo no es válido." });
            setIsProcessing(false);
        }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Importar Pacientes</DialogTitle>
          <DialogDescription>
            Sube tu Excel. El sistema filtrará filas vacías y corregirá formatos automáticamente.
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
                            {file ? file.name : "Haz click para subir el archivo (.xlsx)"}
                        </p>
                    </div>
                    <Input type="file" className="hidden" onChange={handleFileChange} accept=".xlsx, .xls" />
                </label>
            ) : (
                <div className="space-y-3">
                    <div className="flex justify-between text-xs text-slate-600 font-medium">
                        <span>{statusMessage}</span>
                        <span>{progress}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden shadow-inner">
                        <div 
                            className="bg-blue-600 h-full rounded-full transition-all duration-300 ease-out" 
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                    <p className="text-xs text-center text-muted-foreground pt-2">
                        Por favor no cierres esta ventana.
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
            {isProcessing ? "Procesando..." : "Iniciar Carga"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
