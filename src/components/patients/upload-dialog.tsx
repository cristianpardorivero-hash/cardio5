"use client";

import * as React from "react";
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

  const processCSV = (csvText: string): Patient[] => {
    const lines = csvText.split('\n').filter(line => line.trim() !== '');
    const headers = lines[0].split(',').map(h => h.trim());
    const patients: Patient[] = [];

    for (let i = 1; i < lines.length; i++) {
        const data = lines[i].split(',').map(d => d.trim());
        const patientData: any = {};
        headers.forEach((header, index) => {
            patientData[header] = data[index];
        });
        
        const imc = parseFloat(patientData.pesoKg) / Math.pow(parseFloat(patientData.tallaCm) / 100, 2);

        const newPatient: Patient = {
            id: `new-${Date.now()}-${i}`,
            nombre: patientData.nombre,
            fechaAtencion: patientData.fechaAtencion,
            sexo: patientData.sexo as 'Masculino' | 'Femenino',
            edadAnos: parseInt(patientData.edadAnos, 10),
            diagnostico1: patientData.diagnostico1,
            pesoKg: parseFloat(patientData.pesoKg),
            tallaCm: parseFloat(patientData.tallaCm),
            imc: imc,
            presionSistolica: parseInt(patientData.presionSistolica, 10),
            presionDiastolica: parseInt(patientData.presionDiastolica, 10),
            colesterolTotal: parseInt(patientData.colesterolTotal, 10),
            colesterolHDL: parseInt(patientData.colesterolHDL, 10),
            colesterolLDL: parseInt(patientData.colesterolLDL, 10),
            trigliceridos: parseInt(patientData.trigliceridos, 10),
            glicemia: parseInt(patientData.glicemia, 10),
            riesgoCardiovascular: patientData.riesgoCardiovascular as 'Bajo' | 'Medio' | 'Alto',
            tabaquismo: patientData.tabaquismo.toLowerCase() === 'true',
            hipertension: patientData.hipertension.toLowerCase() === 'true',
            diabetes: patientData.diabetes.toLowerCase() === 'true',
            avatarId: `patient-new-${Math.floor(Math.random() * 100)}`,
        };
        patients.push(newPatient);
    }
    return patients;
};


  const handleUpload = async () => {
    if (!file) {
      toast({
        variant: "destructive",
        title: "No se ha seleccionado ningún archivo",
        description: "Por favor, seleccione un archivo CSV para subir.",
      });
      return;
    }

    setIsUploading(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const newPatients = processCSV(text);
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
          description: "Hubo un problema al leer o procesar el archivo CSV. Asegúrese de que el formato sea correcto.",
        });
        console.error("Error processing CSV:", error);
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
    reader.readAsText(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Subir Datos de Pacientes</DialogTitle>
          <DialogDescription>
            Seleccione un archivo CSV con los datos de los pacientes. Asegúrese de que las columnas coincidan con el formato esperado.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
                <FileUp className="h-5 w-5 text-muted-foreground" />
                <Input
                    id="patient-data-file"
                    type="file"
                    accept=".csv"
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
