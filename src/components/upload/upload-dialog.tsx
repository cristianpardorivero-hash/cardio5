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
import { ZodError } from "zod";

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
  
  const excelSerialDateToJSDate = (serial: number) => {
      if (typeof serial !== 'number' || isNaN(serial)) {
        return null;
      }
      // Excel's epoch starts on 1900-01-01, but it incorrectly thinks 1900 was a leap year.
      // The subtraction of 2 accounts for this and the 1-based vs 0-based day difference.
      const utc_days  = Math.floor(serial - 25569);
      const utc_value = utc_days * 86400;                                        
      const date_info = new Date(utc_value * 1000);

      const year = date_info.getUTCFullYear();
      const month = date_info.getUTCMonth() + 1;
      const day = date_info.getUTCDate();

      // Format to YYYY-MM-DD
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  
  const parseNumericDate = (dateNumber: number): string | null => {
      const dateString = String(dateNumber);
      let day, month, year;
      
      // Format can be MMDDYYYY or MDYYYY or even M/D/YYYY
       if (dateString.includes('/')) {
        const parts = dateString.split(' ')[0].split('/');
        if (parts.length === 3) {
            month = parseInt(parts[0], 10);
            day = parseInt(parts[1], 10);
            year = parseInt(parts[2], 10);
             if (year < 100) {
              year += 2000;
            }
        } else {
            return null;
        }
    } else if (dateString.length === 8) { // MMDDYYYY
          month = parseInt(dateString.substring(0, 2), 10);
          day = parseInt(dateString.substring(2, 4), 10);
          year = parseInt(dateString.substring(4, 8), 10);
      } else if (dateString.length <= 7) { // MDYYYY or similar
          month = parseInt(dateString.substring(0, 1), 10);
          day = parseInt(dateString.substring(1, 3), 10);
          year = parseInt(dateString.substring(3), 10);
      } else {
        return null; // Invalid format
      }

      if (isNaN(day) || isNaN(month) || isNaN(year) || month < 1 || month > 12 || day < 1 || day > 31) {
          return null;
      }

      // Format to YYYY-MM-DD
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }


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
        const workbook = XLSX.read(data, { type: "array" });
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

          for (const excelHeader in columnMapping) {
            if (row[excelHeader] !== undefined && row[excelHeader] !== null && row[excelHeader] !== ' ') {
              const schemaKey = columnMapping[excelHeader];
              let value = row[excelHeader];

              // Convert boolean-like fields. Check for any truthy value other than 'No' or 0
              if (['tabaquismo', 'hipertension', 'diabetes'].includes(schemaKey)) {
                  value = (value && value !== 'No' && value !== 0);
              }

              if (schemaKey === 'fechaAtencion') {
                if (value instanceof Date) {
                    value = value.toISOString().split('T')[0];
                } else if (typeof value === 'string' && (value.includes('/') || value.includes('-'))) {
                    const date = new Date(value);
                    if (!isNaN(date.getTime())) {
                        value = date.toISOString().split('T')[0];
                    }
                } else if (typeof value === 'number') {
                  const formattedDate = excelSerialDateToJSDate(value) || parseNumericDate(value);
                  if(formattedDate) {
                    value = formattedDate;
                  } else {
                     console.warn(`Invalid date value for row: ${JSON.stringify(row)}`);
                     continue; 
                  }
                }
              }
              
              if(schemaKey === 'id') {
                value = String(value).replace(/\./g, '').replace(/[^a-zA-Z0-9]/g, '');
              }

              mappedRow[schemaKey] = value;
            }
          }
          
           if (!mappedRow.id) {
            console.warn("Row skipped: Missing ID", row);
            continue;
          }

          try {
            const parsedData = {
                ...mappedRow,
                edadAnos: parseInt(mappedRow.edadAnos, 10),
                pesoKg: parseFloat(mappedRow.pesoKg) || 0,
                tallaCm: parseFloat(mappedRow.tallaCm) || 0,
                imc: parseFloat(mappedRow.imc) || 0,
                presionSistolica: parseInt(mappedRow.presionSistolica, 10) || 0,
                presionDiastolica: parseInt(mappedRow.presionDiastolica, 10) || 0,
                colesterolTotal: parseInt(mappedRow.colesterolTotal, 10) || 0,
                colesterolHDL: parseInt(mappedRow.colesterolHDL, 10) || 0,
                colesterolLDL: parseInt(mappedRow.colesterolLDL, 10) || 0,
                trigliceridos: parseInt(mappedRow.trigliceridos, 10) || 0,
                glicemia: parseInt(mappedRow.glicemia, 10) || 0,
                // Fill missing required fields with defaults
                diagnostico1: mappedRow.diagnostico1 || 'N/A',
                sexo: ['Masculino', 'Femenino', 'F', 'M'].includes(mappedRow.sexo) ? (mappedRow.sexo === 'F' ? 'Femenino' : mappedRow.sexo === 'M' ? 'Masculino' : mappedRow.sexo) : 'Masculino',
                riesgoCardiovascular: ['Bajo', 'Medio', 'Alto', 'Moderado'].includes(mappedRow.riesgoCardiovascular) ? (mappedRow.riesgoCardiovascular === 'Moderado' ? 'Medio' : mappedRow.riesgoCardiovascular) : 'Bajo',
                fechaAtencion: mappedRow.fechaAtencion || new Date().toISOString().split('T')[0],
            };

            const validatedData = patientSchema.parse(parsedData);
            const docRef = doc(patientsCollection, String(validatedData.id));
            batch.set(docRef, validatedData, { merge: true }); 
            processedCount++;
            batchCount++;

            // Commit batch every 500 records
            if (batchCount === 500) {
              await batch.commit();
              batch = writeBatch(firestore);
              batchCount = 0;
            }

          } catch (error) {
            if (error instanceof ZodError) {
              console.warn(`Validation failed for row, skipping.`, {
                id: mappedRow.id,
                data: mappedRow,
                errors: error.flatten().fieldErrors,
              });
            } else {
              console.warn(`An unknown error occurred during validation for row ${mappedRow.id}`, error)
            }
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
