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
import { Loader2, Upload, File as FileIcon } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Mapeo exacto basado en tu archivo paciente2.xlsx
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
  const [progress, setProgress] = React.useState(0); // Para mostrar progreso
  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
      setProgress(0);
    }
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      toast({ variant: "destructive", title: "Error", description: "Sin conexión a base de datos." });
      return;
    }

    const patientsCollection = collection(firestore, "patients");
    const batches: any[] = [];
    let batch = writeBatch(firestore);
    let batchOperationCount = 0;
    let processedCount = 0;
    let skippedCount = 0;

    // Procesamos por bloques para no congelar el navegador
    const CHUNK_SIZE = 100;
    
    for (let i = 0; i < jsonData.length; i += CHUNK_SIZE) {
        const chunk = jsonData.slice(i, i + CHUNK_SIZE);
        
        // Pausa pequeña para liberar el hilo principal (evita que se pegue)
        await new Promise(resolve => setTimeout(resolve, 0));
        setProgress(Math.round((i / jsonData.length) * 100));

        chunk.forEach((row: any) => {
            const patientIdentifier = String(row['Paciente'] || '').trim();
            if (!patientIdentifier) { skippedCount++; return; }

            // Extraer RUT/ID del inicio (ej: "12345678 NOMBRE...")
            const idMatch = patientIdentifier.match(/^(\d+)/);
            const docId = idMatch ? idMatch[1] : null;

            if (!docId) { skippedCount++; return; }
            
            const mappedRow: { [key: string]: any } = {
                id: docId,
                avatarId: `patient-${(parseInt(docId, 10) % 6) + 1}`
            };
            
            // Mapear columnas
            for (const excelHeader in columnMapping) {
                if (row[excelHeader] !== undefined) {
                    mappedRow[columnMapping[excelHeader]] = row[excelHeader];
                }
            }

            // CORRECCIÓN 1: Detección inteligente de SI/NO para enfermedades
            // Si la celda contiene texto (ej: "Diabetes", "Tabaquismo"), es true. Si está vacía o dice "No", es false.
            const getBoolean = (value: any) => {
                if (!value) return false;
                const strVal = String(value).toLowerCase().trim();
                if (strVal === 'no' || strVal === 'false' || strVal === '0') return false;
                return true; // Cualquier otro valor (como el nombre de la enfermedad) es True
            };
            
            const getNumber = (value: any) => {
                if (value === null || value === undefined || String(value).trim() === '') return undefined;
                const num = Number(String(value).replace(',', '.'));
                return isNaN(num) ? undefined : num;
            }

            // Parseo de fechas mejorado
            const formatDate = (dateValue: any) => {
                if (!dateValue) return undefined;
                let date;
                // Si es string ISO '2025-04-01' (común en CSVs exportados)
                if (typeof dateValue === 'string' && dateValue.includes('-')) {
                    date = new Date(dateValue);
                } else if (typeof dateValue === 'number') {
                    // Formato fecha Excel numérico
                    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
                    date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
                } else {
                    date = new Date(dateValue);
                }

                if (date && !isNaN(date.getTime())) {
                    return date.toISOString().split('T')[0]; // YYYY-MM-DD
                }
                return undefined;
            };

            // CORRECCIÓN 2: Normalizar Riesgo Cardiovascular
            let riesgoCV = mappedRow.riesgoCardiovascular;
            // Tu Excel usa "Moderado", lo cambiamos a "Medio" para que la BD lo acepte
            if (riesgoCV === 'Moderado') riesgoCV = 'Medio'; 
            if (!['Bajo', 'Medio', 'Alto'].includes(riesgoCV)) riesgoCV = 'Bajo'; // Valor por defecto seguro

            const dataToUpload: { [key: string]: any } = {
                id: docId,
                nombre: mappedRow.nombre || patientIdentifier,
                fechaAtencion: formatDate(mappedRow.fechaAtencion),
                sexo: mappedRow.sexo === 'M' ? 'Masculino' : (mappedRow.sexo === 'F' ? 'Femenino' : 'No especificado'),
                edadAnos: getNumber(mappedRow.edadAnos),
                diagnostico1: mappedRow.diagnostico1 ? String(mappedRow.diagnostico1) : undefined,
                diagnostico2: mappedRow.diagnostico2 ? String(mappedRow.diagnostico2) : undefined,
                diagnostico3: mappedRow.diagnostico3 ? String(mappedRow.diagnostico3) : undefined,
                pesoKg: getNumber(mappedRow.pesoKg),
                tallaCm: getNumber(mappedRow.tallaCm),
                imc: getNumber(mappedRow.imc),
                presionSistolica: getNumber(mappedRow.presionSistolica),
                presionDiastolica: getNumber(mappedRow.presionDiastolica),
                colesterolTotal: getNumber(mappedRow.colesterolTotal),
                colesterolHDL: getNumber(mappedRow.colesterolHDL),
                colesterolLDL: getNumber(mappedRow.colesterolLDL),
                trigliceridos: getNumber(mappedRow.trigliceridos),
                glicemia: getNumber(mappedRow.glicemia),
                riesgoCardiovascular: riesgoCV,
                // Aplicar la lógica booleana corregida
                tabaquismo: getBoolean(mappedRow.tabaquismo),
                hipertension: getBoolean(mappedRow.hipertension),
                diabetes: getBoolean(mappedRow.diabetes),
                sedentarismo: getBoolean(mappedRow.sedentarismo),
                obesidad: getBoolean(mappedRow.obesidad),
                dislipidemia: getBoolean(mappedRow.dislipidemia),
                avatarId: mappedRow.avatarId,
            };
            
            // Eliminar campos undefined
            Object.keys(dataToUpload).forEach(key => dataToUpload[key] === undefined && delete dataToUpload[key]);

            // Validación (si falla, solo avisamos en consola pero no rompemos el proceso)
            const parseResult = patientSchema.safeParse(dataToUpload);
            
            if (parseResult.success) {
                const docRef = doc(patientsCollection, docId);
                batch.set(docRef, parseResult.data, { merge: true }); 
                processedCount++;
                batchOperationCount++;
            } else {
                console.warn(`Error validando ID ${docId}:`, parseResult.error.flatten());
                skippedCount++;
            }

            // Límites de Firestore (500 ops por batch)
            if (batchOperationCount >= 450) {
                batches.push(batch);
                batch = writeBatch(firestore);
                batchOperationCount = 0;
            }
        });
    }
      
    if (batchOperationCount > 0) {
        batches.push(batch);
    }

    // Subir a Firebase
    try {
        await Promise.all(batches.map(b => b.commit()));
        
        if (processedCount > 0) {
            toast({
                title: "Carga Finalizada",
                description: `Se actualizaron ${processedCount} pacientes correctamente. (${skippedCount} omitidos)`,
            });
            refetchPatients();
        } else {
            toast({
                variant: "destructive",
                title: "Error en Carga",
                description: `No se guardó ningún paciente. Verifica que las columnas del Excel sean correctas.`,
            });
        }
    } catch (error) {
        console.error("Error Firebase:", error);
        toast({
            variant: "destructive",
            title: "Error de Servidor",
            description: "Falló la escritura en la base de datos.",
        });
    }

    setIsProcessing(false);
    onOpenChange(false);
    setFile(null);
    setProgress(0);
  }

  const handleProcessFile = () => {
    if (!file) return;
    setIsProcessing(true);
    setProgress(1); // Iniciar progreso

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            // Leer el archivo. SheetJS suele detectar CSV vs Excel automáticamente.
            const workbook = XLSX.read(data, { type: "array", cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            // Importante: raw: false ayuda con algunas fechas, pero puede dar problemas con números. 
            // Usamos raw: true (default) o undefined y manejamos el tipo manualmente en la lógica.
            const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet);
            
            await processAndUpload(jsonData);

        } catch (error: any) {
            console.error("Error archivo:", error);
            toast({
                variant: "destructive",
                title: "Error al leer archivo",
                description: "El formato no es válido o está dañado.",
            });
            setIsProcessing(false);
        }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isProcessing && onOpenChange(open)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Subir Datos de Pacientes</DialogTitle>
          <DialogDescription>
            Soporta archivos Excel (.xlsx) y CSV.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="flex items-center gap-4">
              <label htmlFor="file-upload" className="flex-1 cursor-pointer">
                  <div className="flex flex-col items-center justify-center w-full border-2 border-dashed rounded-lg p-6 hover:bg-accent/50 transition-colors">
                      {file ? (
                          <div className="flex flex-col items-center text-center">
                              <FileIcon className="h-8 w-8 mb-2 text-primary" />
                              <span className="text-sm font-medium">{file.name}</span>
                              <span className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>
                          </div>
                      ) : (
                          <div className="flex flex-col items-center text-muted-foreground">
                              <Upload className="h-8 w-8 mb-2" />
                              <span className="text-sm">Click para seleccionar archivo</span>
                          </div>
                      )}
                  </div>
                  <Input 
                      id="file-upload" 
                      type="file" 
                      className="hidden" 
                      onChange={handleFileChange}
                      accept=".xlsx, .xls, .csv"
                      disabled={isProcessing}
                  />
              </label>
          </div>
          {isProcessing && (
              <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-primary h-full transition-all duration-300" 
                    style={{ width: `${progress}%` }} 
                  />
              </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
            {isProcessing ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Procesando {progress}%
                </>
            ) : (
                "Procesar y Guardar"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    