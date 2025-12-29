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

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Mapping from display names in Excel to schema keys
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

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const handleProcessFile = async () => {
    if (!file || !firestore) {
      toast({
        variant: "destructive",
        title: "No se ha seleccionado ningún archivo",
        description: "Por favor, elija un archivo .xlsx para continuar.",
      });
      return;
    }

    setIsProcessing(true);
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array", cellDates: true, codepage: 65001 });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json: any[] = XLSX.utils.sheet_to_json(worksheet, {raw: true});
        
        let batch = writeBatch(firestore);
        const patientsCollection = collection(firestore, "patients");
        
        let processedCount = 0;
        let batchCount = 0;

        for (const [index, row] of json.entries()) {
          const patientIdentifier = String(row['Paciente'] || '').trim();
          
          if (!patientIdentifier) {
            console.warn(`Fila ${index + 2} omitida: La columna 'Paciente' está vacía.`);
            continue;
          }

          const idMatch = patientIdentifier.match(/^(\d+)/);
          const docId = idMatch ? idMatch[1] : null;

          if (!docId) {
             console.warn(`Fila ${index + 2} omitida: No se pudo extraer el ID numérico de '${patientIdentifier}'.`);
             continue;
          }
          
          const mappedRow: { [key: string]: any } = {
            id: docId,
            avatarId: `patient-${(processedCount % 6) + 1}`
          };

          for (const excelHeader in columnMapping) {
            const schemaKey = columnMapping[excelHeader];
            const value = row[excelHeader];
            
            if (value !== undefined && value !== null) {
                 mappedRow[schemaKey] = value;
            }
          }
          
          const dataToUpload = {
            id: docId,
            nombre: mappedRow.nombre || patientIdentifier,
            fechaAtencion: mappedRow.fechaAtencion instanceof Date ? mappedRow.fechaAtencion.toISOString().split('T')[0] : String(mappedRow.fechaAtencion || ''),
            sexo: mappedRow.sexo === 'M' ? 'Masculino' : (mappedRow.sexo === 'F' ? 'Femenino' : 'No especificado'),
            edadAnos: Number(mappedRow.edadAnos) || undefined,
            diagnostico1: String(mappedRow.diagnostico1 || ''),
            diagnostico2: String(mappedRow.diagnostico2 || ''),
            diagnostico3: String(mappedRow.diagnostico3 || ''),
            pesoKg: Number(mappedRow.pesoKg) || undefined,
            tallaCm: Number(mappedRow.tallaCm) || undefined,
            imc: Number(mappedRow.imc) || undefined,
            presionSistolica: Number(mappedRow.presionSistolica) || undefined,
            presionDiastolica: Number(mappedRow.presionDiastolica) || undefined,
            colesterolTotal: Number(mappedRow.colesterolTotal) || undefined,
            colesterolHDL: Number(mappedRow.colesterolHDL) || undefined,
            colesterolLDL: Number(mappedRow.colesterolLDL) || undefined,
trigliceridos: Number(mappedRow.trigliceridos) || undefined,
            glicemia: Number(mappedRow.glicemia) || undefined,
            riesgoCardiovascular: ['Bajo', 'Medio', 'Alto'].includes(mappedRow.riesgoCardiovascular) ? mappedRow.riesgoCardiovascular : 'Bajo',
            tabaquismo: mappedRow.tabaquismo === 'SI' || mappedRow.tabaquismo === 'si' || mappedRow.tabaquismo === 1 || mappedRow.tabaquismo === true,
            hipertension: mappedRow.hipertension === 'SI' || mappedRow.hipertension === 'si' || mappedRow.hipertension === 1 || mappedRow.hipertension === true,
            diabetes: mappedRow.diabetes === 'SI' || mappedRow.diabetes === 'si' || mappedRow.diabetes === 1 || mappedRow.diabetes === true,
            avatarId: mappedRow.avatarId,
          };

          const parseResult = patientSchema.safeParse(dataToUpload);

          if (!parseResult.success) {
            console.warn(`Fila ${index + 2} omitida por error de validación:`, parseResult.error.flatten());
            continue;
          }
          
          const docRef = doc(patientsCollection, docId);
          batch.set(docRef, parseResult.data, { merge: true }); 
          processedCount++;
          batchCount++;

          if (batchCount === 500) {
            await batch.commit();
            batch = writeBatch(firestore);
            batchCount = 0;
          }
        }
        
        if (batchCount > 0) {
            await batch.commit();
        }

        toast({
          title: "Carga Exitosa",
          description: `${processedCount} de ${json.length} registros de pacientes han sido procesados y guardados.`,
        });
        onOpenChange(false);
        setFile(null);
        // This event tells the usePatients hook to refetch data
        window.dispatchEvent(new Event('storage'));
      } catch (error) {
        console.error("Error al procesar el archivo:", error);
        toast({
          variant: "destructive",
          title: "Error al procesar el archivo",
          description: "Hubo un problema al leer o guardar los datos. Revise la consola para más detalles.",
        });
      } finally {
        setIsProcessing(false);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Subir Datos de Pacientes</DialogTitle>
          <DialogDescription>
            Seleccione un archivo .xlsx con los datos de los pacientes. Asegúrese de que las columnas coincidan con la plantilla.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center gap-4">
              <label htmlFor="file-upload" className="flex-1">
                  <Button asChild variant="outline" className="w-full justify-start text-muted-foreground">
                      <div>
                          {file ? <File className="mr-2" /> : <Upload className="mr-2" />}
                          {file ? file.name : "Seleccionar archivo"}
                      </div>
                  </Button>
                  <Input 
                      id="file-upload" 
                      type="file" 
                      className="hidden" 
                      onChange={handleFileChange}
                      accept=".xlsx, .xls"
                  />
              </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button onClick={handleProcessFile} disabled={!file || isProcessing}>
            {isProcessing ? (
              <Loader2 className="mr-2 animate-spin" />
            ) : null}
            Procesar y Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
