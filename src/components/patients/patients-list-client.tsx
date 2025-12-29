"use client";

import * as React from "react";
import Link from "next/link";
import type { Patient } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Upload } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toZonedTime } from 'date-fns-tz';
import { UploadDialog } from "@/components/upload/upload-dialog";


type PatientsListClientProps = {
  patients: Patient[];
};

export function PatientsListClient({ patients }: PatientsListClientProps) {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = React.useState(false);

  const getRiskVariant = (
    risk?: "Bajo" | "Medio" | "Alto"
  ): "default" | "secondary" | "destructive" => {
    switch (risk) {
      case "Alto":
        return "destructive";
      case "Medio":
        return "secondary";
      case "Bajo":
      default:
        return "default";
    }
  };

  const formatDate = (dateValue: string | number) => {
    if (!dateValue) {
      return "N/A";
    }

    let date: Date;

    if (typeof dateValue === 'number') {
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
    } else if (typeof dateValue === 'string') {
      const parts = dateValue.split(/[\/\-]/);
      if (parts.length === 3) {
        let day, month, year;
        if (parts[0].length === 4) { // YYYY-MM-DD
          year = parseInt(parts[0], 10);
          month = parseInt(parts[1], 10) - 1;
          day = parseInt(parts[2], 10);
        } else { // DD/MM/YYYY
          day = parseInt(parts[0], 10);
          month = parseInt(parts[1], 10) - 1;
          year = parseInt(parts[2], 10);
        }
        date = new Date(year, month, day);
      } else {
        date = new Date(dateValue);
      }
    } else {
        date = new Date(dateValue);
    }

    if (isNaN(date.getTime())) {
      return String(dateValue);
    }

    const zonedDate = toZonedTime(date, 'UTC');
    return format(zonedDate, "dd/MM/yyyy", { locale: es });
  };
  
  const getDiagnoses = (patient: Patient) => {
    const diagnoses = [patient.diagnostico1, patient.diagnostico2, patient.diagnostico3].filter(Boolean);
    return diagnoses.length > 0 ? diagnoses.join(', ') : 'N/A';
  }


  return (
    <>
      <PageHeader
        title="Pacientes"
        description="Explore y gestione los registros de todos los pacientes."
      >
        <Button onClick={() => setIsUploadDialogOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Subir Datos
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Edad</TableHead>
                <TableHead>Diagnóstico</TableHead>
                <TableHead>IMC</TableHead>
                <TableHead>P. Arterial</TableHead>
                <TableHead>Riesgo</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="font-medium">{patient.nombre}</TableCell>
                   <TableCell>{patient.edadAnos}</TableCell>
                  <TableCell className="hidden md:table-cell truncate max-w-xs">
                    {getDiagnoses(patient)}
                  </TableCell>
                  <TableCell>{patient.imc?.toFixed(1) || 'N/A'}</TableCell>
                  <TableCell>
                    {patient.presionSistolica && patient.presionDiastolica
                      ? `${patient.presionSistolica}/${patient.presionDiastolica}`
                      : 'N/A'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getRiskVariant(patient.riesgoCardiovascular)}>
                      {patient.riesgoCardiovascular || 'N/A'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/patients/${patient.id}`}>
                        <ChevronRight className="h-4 w-4" />
                        <span className="sr-only">Ver Paciente</span>
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <UploadDialog isOpen={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen} />
    </>
  );
}
