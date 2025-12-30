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
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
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

  const formatDate = (dateValue?: string | number) => {
    if (!dateValue) {
      return "N/A";
    }
    try {
      if (typeof dateValue === 'number') {
        const excelEpoch = new Date(Date.UTC(1899, 11, 30));
        const date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
        return format(date, "dd/MM/yyyy", { locale: es });
      }
      // Asumimos formato YYYY-MM-DD
      const date = parseISO(String(dateValue));
      return format(date, "dd/MM/yyyy", { locale: es });
    } catch {
      return String(dateValue);
    }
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
                <TableHead className="hidden sm:table-cell">F. Atención</TableHead>
                <TableHead>Diagnóstico</TableHead>
                <TableHead>Riesgo</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="font-medium">
                    <div className="flex flex-col">
                      <span>{patient.nombre}</span>
                      <span className="text-xs text-muted-foreground md:hidden">
                        {formatDate(patient.fechaAtencion)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{formatDate(patient.fechaAtencion)}</TableCell>
                  <TableCell className="hidden md:table-cell truncate max-w-xs">
                    {getDiagnoses(patient)}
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

    