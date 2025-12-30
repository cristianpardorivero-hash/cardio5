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
import { Loader2, Upload, File } from "lucide-react";
import { useFirestore } from "@/firebase";
import { collection, writeBatch, doc } from "firebase/firestore";
import { patientSchema } from "@/lib/schemas";
import { usePatientsContext } from "@/contexts/patients-context";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Mapping: Asegúrate que las claves coincidan EXACTAMENTE con los encabezados del CSV/Excel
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
    'Diabetes': 'diabetes'
};

export function UploadDialog({ isOpen, onOpenChange }: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const { toast } = useToast();
  const firestore = useFirestore();
  const { refetchPatients } = usePatientsContext();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const processAndUpload = async (jsonData: any[]) => {
    if (!firestore) {
      toast({
        variant: "destructive",
        title: "Error de Conexión",
        description: "No se pudo conectar a la base de datos.",
      });
      return;
    }

    const patientsCollection = collection(firestore, "patients");
    const batches: any[] = [];
    let batch = writeBatch(firestore);
    let batchCount = 0;
    let processedCount = 0;
    let skippedCount = 0;

    jsonData.forEach((row, index) => {
        const patientIdentifier = String(row['Paciente'] || '').trim();
          
        if (!patientIdentifier) {
          skippedCount++;
          return;
        }

        // Extraer RUT/ID del inicio de la cadena (ej: "12345678 NOMBRE...")
        const idMatch = patientIdentifier.match(/^(\d+)/);
        const docId = idMatch ? idMatch[1] : null;

        if (!docId) {
           console.warn(`Fila ${index + 2} omitida: No ID en '${patientIdentifier}'`);
           skippedCount++;
           return;
        }
        
        const mappedRow: { [key: string]: any } = {
          id: docId,
          // Generar avatar aleatorio pero consistente basado en el ID
          avatarId: `patient-${(parseInt(docId, 10) % 6) + 1}`
        };
        
        for (const excelHeader in columnMapping) {
          if (Object.prototype.hasOwnProperty.call(row, excelHeader)) {
            const schemaKey = columnMapping[excelHeader];
            const value = row[excelHeader];
             if (value !== undefined && value !== null && value !== '') {
                 mappedRow[schemaKey] = value;
            }
          }
        }

        // CORRECCIÓN 1: Lógica booleana mejorada para detectar texto como "Diabetes"
        const getBoolean = (value: any) => {
          if (value === null || value === undefined || value === '') return false;
          if (typeof value === 'string') {
            const lower = value.toLowerCase().trim();
            // Si dice "no" explícitamente es falso, cualquier otro texto (ej: "Diabetes", "Si") es verdadero
            if (lower === 'no' || lower === 'false' || lower === '0') return false;
            return true; 
          }
          if (typeof value === 'number') {
            return value === 1;
          }
          return value === true;
        };
        
        const getNumber = (value: any) => {
          if (value === null || value === undefined || String(value).trim() === '') return undefined;
          // Reemplazar comas por puntos para decimales
          const num = Number(String(value).replace(',', '.'));
          return isNaN(num) ? undefined : num;
        }

        const formatDate = (dateValue: any) => {
            if (!dateValue) return undefined;
            let date;
            if (typeof dateValue === 'number') {
                const excelEpoch = new Date(Date.UTC(1899, 11, 30));
                date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
            } else if (dateValue instanceof Date) {
                date = dateValue;
            } else if (typeof dateValue === 'string') {
                date = new Date(dateValue);
            }
            if (date && !isNaN(date.getTime())) {
                const year = date.getUTCFullYear();
                const month = String(date.getUTCMonth() + 1).padStart(2, '0');
                const day = String(date.getUTCDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            }
            return undefined;
        };

        // CORRECCIÓN 2: Normalizar Riesgo Cardiovascular
        let riesgoCV = mappedRow.riesgoCardiovascular;
        if (riesgoCV === 'Moderado') riesgoCV = 'Medio'; // Mapear Moderado a Medio
        if (!['Bajo', 'Medio', 'Alto'].includes(riesgoCV)) riesgoCV = 'Bajo'; // Default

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
          tabaquismo: getBoolean(mappedRow.tabaquismo),
          hipertension: getBoolean(mappedRow.hipertension),
          diabetes: getBoolean(mappedRow.diabetes),
          avatarId: mappedRow.avatarId,
        };
        
        // Limpiar undefined
        Object.keys(dataToUpload).forEach(key => {
          if (dataToUpload[key] === undefined) {
            delete dataToUpload[key];
          }
        });

        const parseResult = patientSchema.safeParse(dataToUpload);

        if (!parseResult.success) {
          console.warn(`Error validación ID ${docId}:`, parseResult.error.flatten());
          skippedCount++;
          return;
        }
        
        const docRef = doc(patientsCollection, docId);
        batch.set(docRef, parseResult.data, { merge: true }); 
        processedCount++;
        batchCount++;

        if (batchCount === 500) {
          batches.push(batch);
          batch = writeBatch(firestore);
          batchCount = 0;
        }
      });
      
    if (batchCount > 0) {
        batches.push(batch);
    }

    try {
        await Promise.all(batches.map(b => b.commit()));
        
        if (processedCount > 0) {
            toast({
              title: "Carga Exitosa",
              description: `${processedCount} pacientes guardados. ${skippedCount > 0 ? `${skippedCount} omitidos.` : ''}`,
            });
            refetchPatients();
        } else {
            toast({
              variant: "destructive",
              title: "Atención",
              description: "No se guardaron registros. Verifica el formato del archivo.",
            });
        }
    } catch (error) {
        console.error("Error al guardar en Firebase:", error);
        toast({
            variant: "destructive",
            title: "Error de Guardado",
            description: "Hubo un error al escribir en la base de datos.",
        });
    }

    onOpenChange(false);
    setFile(null);
  }

  const handleProcessFile = () => {
    if (!file) return;

    setIsProcessing(true);
    const reader = new FileReader();

    reader.onload = async (e) => {
        try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: "array", cellDates: true }); // codepage no siempre es necesario en navegadores modernos
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet);
            
            await processAndUpload(jsonData);

        } catch (error: any) {
            console.error("Error procesando:", error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "No se pudo procesar el archivo Excel.",
            });
        } finally {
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
            Sube el archivo Excel (.xlsx). Asegúrate de que las columnas coincidan.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center gap-4">
              <label htmlFor="file-upload" className="flex-1 cursor-pointer">
                  <div className="flex items-center justify-center w-full border border-dashed rounded-md p-6 hover:bg-accent/50 transition-colors">
                      {file ? (
                          <div className="flex items-center text-sm">
                              <File className="mr-2 h-4 w-4" />
                              {file.name}
                          </div>
                      ) : (
                          <div className="flex flex-col items-center text-muted-foreground">
                              <Upload className="h-8 w-8 mb-2" />
                              <span>Click para seleccionar archivo</span>
                          </div>
                      )}
                  </div>
                  <Input 
                      id="file-upload" 
                      type="file" 
                      className="hidden" 
                      onChange={handleFileChange}
                      accept=".xlsx, .xls"
                      disabled={isProcessing}
                  />
              </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
            {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Procesar y Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
