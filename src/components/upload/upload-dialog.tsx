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

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Mapping from display names in Excel to schema keys
const columnMapping: { [key: string]: string } = {
  'Benef.': 'id',
  'Paciente': 'nombre',
  'F.Atención': 'fechaAtencion',
  'Sexo': 'sexo',
  'Edad Expresada en Años': 'edadAnos',
  'Diagnostico 1 (CIE10)': 'diagnostico1',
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
        const workbook = XLSX.read(data, { type: "array", cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json: any[] = XLSX.utils.sheet_to_json(worksheet, {raw: false});
        
        let batch = writeBatch(firestore);
        const patientsCollection = collection(firestore, "patients");
        
        let processedCount = 0;
        let rowCount = 0;
        let batchCount = 0;

        for (const row of json) {
          rowCount++;
          const mappedRow: { [key: string]: any } = {
            avatarId: `patient-${(rowCount % 6) + 1}`
          };

          for (const excelHeader in row) {
            const schemaKey = columnMapping[excelHeader.trim()];
            if (schemaKey) {
                 mappedRow[schemaKey] = row[excelHeader];
            }
          }
          
          const patientIdentifier = String(mappedRow.nombre || '').trim();
          if (!patientIdentifier) {
            console.warn("Row skipped: Missing 'Paciente' name", row);
            continue;
          }
          
          const idMatch = patientIdentifier.match(/^(\d+)/);
          const docId = idMatch ? idMatch[1] : null;

          if (!docId) {
             console.warn("Row skipped: Could not extract numeric ID from name", patientIdentifier);
             continue;
          }

          // Convert values and prepare for upload
          const dataToUpload = {
            ...mappedRow,
            id: docId,
            fechaAtencion: mappedRow.fechaAtencion instanceof Date ? mappedRow.fechaAtencion.toLocaleDateString('es-CL') : String(mappedRow.fechaAtencion || ''),
            edadAnos: Number(mappedRow.edadAnos) || 0,
            pesoKg: Number(mappedRow.pesoKg) || 0,
            tallaCm: Number(mappedRow.tallaCm) || 0,
            imc: Number(mappedRow.imc) || 0,
            presionSistolica: Number(mappedRow.presionSistolica) || 0,
            presionDiastolica: Number(mappedRow.presionDiastolica) || 0,
            colesterolTotal: Number(mappedRow.colesterolTotal) || 0,
            colesterolHDL: Number(mappedRow.colesterolHDL) || 0,
            colesterolLDL: Number(mappedRow.colesterolLDL) || 0,
            trigliceridos: Number(mappedRow.trigliceridos) || 0,
            glicemia: Number(mappedRow.glicemia) || 0,
            tabaquismo: mappedRow.tabaquismo ? true : false,
            hipertension: mappedRow.hipertension ? true : false,
            diabetes: mappedRow.diabetes ? true : false,
            riesgoCardiovascular: mappedRow.riesgoCardiovascular || 'Bajo',
            sexo: mappedRow.sexo === 'M' ? 'Masculino' : (mappedRow.sexo === 'F' ? 'Femenino' : 'No especificado'),
            diagnostico1: mappedRow.diagnostico1 || 'Sin diagnóstico',
            nombre: patientIdentifier,
          };
          
          const docRef = doc(patientsCollection, docId);
          batch.set(docRef, dataToUpload, { merge: true }); 
          processedCount++;
          batchCount++;

          // Commit batch every 500 records
          if (batchCount === 500) {
            await batch.commit();
            batch = writeBatch(firestore);
            batchCount = 0;
          }
        }
        
        // Commit any remaining records in the last batch
        if (batchCount > 0) {
            await batch.commit();
        }

        toast({
          title: "Carga Exitosa",
          description: `${processedCount} de ${json.length} registros de pacientes han sido procesados y guardados.`,
        });
        onOpenChange(false);
        setFile(null);
        // This will trigger a re-fetch in usePatients hook
        window.dispatchEvent(new Event('storage'));
      } catch (error) {
        console.error("Error processing file:", error);
        toast({
          variant: "destructive",
          title: "Error al procesar el archivo",
          description: "Hubo un problema al leer o guardar los datos del archivo. Revise la consola para más detalles.",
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
                      accept=".xlsx"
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
