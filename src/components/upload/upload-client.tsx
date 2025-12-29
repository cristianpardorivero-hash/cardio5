"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileUp } from "lucide-react";
import type { Patient } from "@/lib/types";

export function UploadClient() {
  const [file, setFile] = React.useState<File | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const excelSerialDateToJSDate = (serial: number) => {
    const utc_days = Math.floor(serial - 25569);
    const utc_value = utc_days * 86400;
    const date_info = new Date(utc_value * 1000);
    const year = date_info.getUTCFullYear();
    const month = date_info.getUTCMonth() + 1;
    const day = date_info.getUTCDate();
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

    if (!isNaN(parseInt(year)) && !isNaN(parseInt(month)) && !isNaN(parseInt(day)) && parseInt(month) <= 12 && parseInt(day) <= 31) {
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
         if(row.fechaAtencion > 99999) {
            fechaAtencion = parseDateFromNumber(row.fechaAtencion);
         } else {
            fechaAtencion = excelSerialDateToJSDate(row.fechaAtencion);
         }
      } else if (typeof row.fechaAtencion === 'string') {
        // Handles YYYY-MM-DD or YYYY/MM/DD
        const isoDateMatch = row.fechaAtencion.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (isoDateMatch) {
            fechaAtencion = `${isoDateMatch[1]}-${isoDateMatch[2].padStart(2, '0')}-${isoDateMatch[3].padStart(2, '0')}`;
        } else {
            // Handles DD/MM/YYYY
            const slashDateMatch = row.fechaAtencion.match(/(\d{1,2})[/](\d{1,2})[/](\d{4})/);
            if(slashDateMatch){
              fechaAtencion = `${slashDateMatch[3]}-${slashDateMatch[2].padStart(2, '0')}-${slashDateMatch[1].padStart(2, '0')}`;
            } else {
              // Fallback for other string formats, might be just the date part
              fechaAtencion = String(row.fechaAtencion).split(' ')[0];
            }
        }
      } else {
        fechaAtencion = ""; // Handle cases where date is missing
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

    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result as ArrayBuffer;
        const newPatients = processExcel(data);
        
        // Store in local storage to be picked up by the patients list page
        localStorage.setItem("uploadedPatients", JSON.stringify(newPatients));
        
        toast({
          title: "Carga Exitosa",
          description: `${newPatients.length} nuevos registros de pacientes agregados.`,
        });
        
        router.push("/patients");

      } catch (error) {
        toast({
          variant: "destructive",
          title: "Error al Procesar el Archivo",
          description: "Hubo un problema al leer o procesar el archivo .xlsx. Asegúrese de que el formato sea correcto.",
        });
        console.error("Error processing .xlsx:", error);
      } finally {
        setIsProcessing(false);
      }
    };
    reader.onerror = () => {
        toast({
            variant: "destructive",
            title: "Error de Lectura",
            description: "No se pudo leer el archivo seleccionado.",
        });
        setIsProcessing(false);
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Seleccionar Archivo</CardTitle>
        <CardDescription>
          El archivo debe ser de formato .xlsx y tener las columnas esperadas
          para los datos del paciente.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 py-4">
        <div className="flex items-center gap-2">
          <FileUp className="h-5 w-5 text-muted-foreground" />
          <Input
            id="patient-data-file"
            type="file"
            accept=".xlsx"
            onChange={handleFileChange}
            className="flex-1"
            disabled={isProcessing}
          />
        </div>
        {file && (
          <p className="text-sm text-muted-foreground">
            Archivo seleccionado: {file.name}
          </p>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={handleUpload} disabled={isProcessing || !file}>
          {isProcessing ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          Subir y Procesar
        </Button>
      </CardFooter>
    </Card>
  );
}
