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

  const formatDate = (dateString: string) => {
    // Check for invalid or empty date strings
    if (!dateString || typeof dateString !== 'string' || dateString.trim() === '') {
      return "N/A";
    }
    
    // The string is expected to be in "YYYY-MM-DD" format.
    // Adding T00:00:00Z ensures it's parsed as a UTC date, avoiding timezone shifts.
    const date = new Date(`${dateString}T00:00:00Z`);

    // Check if the created date is valid
    if (isNaN(date.getTime())) {
        // Fallback for numeric dates like 1042025 for 01/04/2025
        if (/^\d{7,8}$/.test(dateString)) {
            const day = parseInt(dateString.substring(1, 3), 10);
            const month = parseInt(dateString.substring(0, 1), 10) -1;
            const year = parseInt(dateString.substring(3), 10);
            const numericDate = new Date(year, month, day);
             if (!isNaN(numericDate.getTime())) {
                const zonedDate = toZonedTime(numericDate, 'UTC');
                return format(zonedDate, "dd/MM/yyyy", { locale: es });
            }
        }
        return "Fecha Inválida";
    }

    // toZonedTime is used to ensure formatting happens in the correct timezone context if needed,
    // but since we start with UTC, it's consistent.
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
