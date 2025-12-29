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
    risk: "Bajo" | "Medio" | "Alto"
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
      // Handle Excel serial date number
      // Excel's epoch starts on 1900-01-01, but it incorrectly thinks 1900 is a leap year.
      // JS epoch is 1970-01-01. The difference is 25569 days (for dates after 1900-02-28).
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
    } else if (typeof dateValue === 'string') {
       // Handle date strings like "DD/MM/YYYY" or "YYYY-MM-DD"
      const parts = dateValue.split(/[\/\-]/);
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        if (parts[2].length === 4) { // DD/MM/YYYY
            date = new Date(year, month, day);
        } else { // YYYY-MM-DD
            date = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
      } else {
        date = new Date(dateValue);
      }
    } else {
        date = new Date(dateValue);
    }

    if (isNaN(date.getTime())) {
      return "Fecha Inválida";
    }

    const zonedDate = toZonedTime(date, 'UTC');
    return format(zonedDate, "dd/MM/yyyy", { locale: es });
  };
  
  const calculateScore = (patient: Patient): number => {
    // This is a simplified simulation of a score. 
    // A real implementation would have a more complex algorithm.
    let score = 100;
    if (patient.riesgoCardiovascular === 'Alto') score -= 30;
    if (patient.riesgoCardiovascular === 'Medio') score -= 15;
    if (patient.diabetes) score -= 10;
    if (patient.hipertension) score -= 10;
    if (patient.tabaquismo) score -= 10;
    if (patient.imc > 30) score -= 10;
    if (patient.colesterolTotal > 240) score -= 5;

    return Math.max(0, score);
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
                <TableHead>Fecha Control</TableHead>
                <TableHead className="hidden md:table-cell">Diagnóstico</TableHead>
                <TableHead>Riesgo</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="font-medium">{patient.nombre}</TableCell>
                  <TableCell>
                    {formatDate(patient.fechaAtencion)}
                  </TableCell>
                  <TableCell className="hidden md:table-cell truncate max-w-xs">
                    {patient.diagnostico1}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getRiskVariant(patient.riesgoCardiovascular)}>
                      {patient.riesgoCardiovascular}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {calculateScore(patient)}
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
