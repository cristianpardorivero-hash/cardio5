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
import { Loader2, FileUp } from "lucide-react";
import type { Patient } from "@/lib/types";

type UploadDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDataUploaded: (data: Patient[]) => void;
};

export function UploadDialog({
  isOpen,
  onOpenChange,
  onDataUploaded,
}: UploadDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const { toast } = useToast();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const excelSerialDateToJSDate = (serial: number) => {
    // Excel's epoch starts on 1900-01-01. JavaScript's epoch is 1970-01-01.
    // Excel's serial date is the number of days since the epoch.
    // 25569 is the number of days between 1900-01-01 and 1970-01-01, with a correction for Excel's leap year bug.
    const utc_days = Math.floor(serial - 25569);
    const utc_value = utc_days * 86400; // seconds in a day
    const date_info = new Date(utc_value * 1000);

    // Get year, month, and day in UTC to avoid timezone shifts.
    const year = date_info.getUTCFullYear();
    const month = date_info.getUTCMonth() + 1; // getUTCMonth() is 0-indexed
    const day = date_info.getUTCDate();

    // Pad month and day with a leading zero if needed
    const paddedMonth = month.toString().padStart(2, '0');
    const paddedDay = day.toString().padStart(2, '0');

    return `${year}-${paddedMonth}-${paddedDay}`;
  }
  
  const parseDateFromNumber = (num: number): string => {
    const s = String(num);
    // Handles MMDDYYYY, MDYYYY, MMDDY, etc.
    const year = s.slice(-4);
    const day = s.slice(-6, -4).padStart(2, '0');
    const month = s.slice(0, -6).padStart(2, '0');

    if (!isNaN(parseInt(year)) && !isNaN(parseInt(month)) && !isNaN(parseInt(day))) {
      return `${year}-${month}-${day}`;
    }
    // Fallback for standard excel dates if logic fails
    return excelSerialDateToJSDate(num);
  }

  const processExcel = (data: ArrayBuffer): Patient[] => {
    const workbook = XLSX.read(data, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json<any>(worksheet);

    const patients: Patient[] = jsonData.map((row: any, i: number) => {
      const imc = parseFloat(row.pesoKg) / Math.pow(parseFloat(row.tallaCm) / 100, 2);
      
      let fechaAtencion;
      if (typeof row.fechaAtencion === 'number') {
         // Standard excel date is a number of days since 1900. e.g. 45000
         // Other numeric formats could be MMDDYYYY
         if(row.fechaAtencion > 99999) { // Likely MMDDYYYY format
            fechaAtencion = parseDateFromNumber(row.fechaAtencion);
         } else { // Standard excel serial date
            fechaAtencion = excelSerialDateToJSDate(row.fechaAtencion);
         }
      } else if (typeof row.fechaAtencion === 'string') {
        // Handle cases where it's already a string 'YYYY-MM-DD HH:mm:ss' or 'DD/MM/YYYY' or other formats
        // Attempt to parse it into a standard YYYY-MM-DD format.
        const dateMatch = row.fechaAtencion.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (dateMatch) {
            fechaAtencion = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
        } else {
             // Fallback for DD/MM/YYYY
            const slashDateMatch = row.fechaAtencion.match(/(\d{1,2})[/](\d{1,2})[/](\d{4})/);
            if(slashDateMatch){
              fechaAtencion = `${slashDateMatch[3]}-${slashDateMatch[2].padStart(2, '0')}-${slashDateMatch[1].padStart(2, '0')}`;
            } else {
              // Last attempt for other formats
              fechaAtencion = String(row.fechaAtencion).split(' ')[0];
            }
        }
      } else {
        fechaAtencion = ""; // Or some other default/error value
      }


      return {
        id: `new-${Date.now()}-${i}`,
        nombre: row.nombre,
        fechaAtencion: fechaAtencion,
        sexo: row.sexo as 'Masculino' | 'Femenino',
        edadAnos: parseInt(row.edadAnos, 10),
        diagnostico1: row.diagnostico1,
        pesoKg: parseFloat(row.pesoKg),
        tallaCm: parseFloat(row.tallaCm),
        imc: isNaN(imc) ? 0 : imc,
        presionSistolica: parseInt(row.presionSistolica, 10),
        presionDiastolica: parseInt(row.presionDiastolica, 10),
        colesterolTotal: parseInt(row.colesterolTotal, 10),
        colesterolHDL: parseInt(row.colesterolHDL, 10),
        colesterolLDL: parseInt(row.colesterolLDL, 10),
        trigliceridos: parseInt(row.trigliceridos, 10),
        glicemia: parseInt(row.glicemia, 10),
        riesgoCardiovascular: row.riesgoCardiovascular as 'Bajo' | 'Medio' | 'Alto',
        tabaquismo: String(row.tabaquismo).toLowerCase() === 'true',
        hipertension: String(row.hipertension).toLowerCase() === 'true',
        diabetes: String(row.diabetes).toLowerCase() === 'true',
        avatarId: `patient-new-${Math.floor(Math.random() * 100)}`,
      };
    });
    return patients;
  };


  const handleUpload = async () => {
    if (!file) {
      toast({
        variant: "destructive",
        title: "No se ha seleccionado ningún archivo",
        description: "Por favor, seleccione un archivo .xlsx para subir.",
      });
      return;
    }

    setIsUploading(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result as ArrayBuffer;
        const newPatients = processExcel(data);
        onDataUploaded(newPatients);
        toast({
          title: "Carga Exitosa",
          description: `${newPatients.length} nuevos registros de pacientes agregados.`,
        });
        onOpenChange(false);
        setFile(null);
      } catch (error) {
        toast({
          variant: "destructive",
          title: "Error al Procesar el Archivo",
          description: "Hubo un problema al leer o procesar el archivo .xlsx. Asegúrese de que el formato sea correcto.",
        });
        console.error("Error processing .xlsx:", error);
      } finally {
        setIsUploading(false);
      }
    };
    reader.onerror = () => {
        toast({
            variant: "destructive",
            title: "Error de Lectura",
            description: "No se pudo leer el archivo seleccionado.",
        });
        setIsUploading(false);
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Subir Datos de Pacientes</DialogTitle>
          <DialogDescription>
            Seleccione un archivo .xlsx con los datos de los pacientes. Asegúrese de que las columnas coincidan con el formato esperado.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
                <FileUp className="h-5 w-5 text-muted-foreground" />
                <Input
                    id="patient-data-file"
                    type="file"
                    accept=".xlsx"
                    onChange={handleFileChange}
                    className="flex-1"
                />
            </div>
            {file && <p className="text-sm text-muted-foreground">Archivo seleccionado: {file.name}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isUploading}>
            Cancelar
          </Button>
          <Button onClick={handleUpload} disabled={isUploading || !file}>
            {isUploading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Subir y Procesar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
