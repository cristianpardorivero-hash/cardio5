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
import { Upload, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toZonedTime } from 'date-fns-tz';
import { UploadDialog } from "./upload-dialog";

type PatientsListClientProps = {
  patients: Patient[];
};

export function PatientsListClient({ patients: initialPatients }: PatientsListClientProps) {
  const [patients, setPatients] = React.useState(initialPatients);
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
  
  const handleDataUploaded = (newPatients: Patient[]) => {
    setPatients(prevPatients => [...prevPatients, ...newPatients]);
  };

  const formatDate = (dateString: string) => {
    // Prevent crashes if dateString is not valid
    if (!dateString || typeof dateString !== 'string') {
      return "Fecha no disponible";
    }
    
    // The date string from data is like '2024-05-10'.
    // new Date('2024-05-10') can be unreliable as it might be parsed as local time or UTC depending on the browser.
    // Appending 'T00:00:00Z' ensures it is parsed as UTC midnight.
    const date = new Date(`${dateString}T00:00:00Z`);

    // Check if the created date is valid
    if (isNaN(date.getTime())) {
        return "Fecha inválida";
    }

    const zonedDate = toZonedTime(date, 'UTC');
    return format(zonedDate, "dd 'de' LLLL, yyyy", { locale: es });
  };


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
                <TableHead className="hidden sm:table-cell">Sexo</TableHead>
                <TableHead className="hidden md:table-cell">Edad</TableHead>
                <TableHead className="hidden lg:table-cell">
                  Última Atención
                </TableHead>
                <TableHead>Riesgo CV</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="font-medium">{patient.nombre}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {patient.sexo}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {patient.edadAnos} años
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {formatDate(patient.fechaAtencion)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getRiskVariant(patient.riesgoCardiovascular)}>
                      {patient.riesgoCardiovascular}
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
      <UploadDialog
        isOpen={isUploadDialogOpen}
        onOpenChange={setIsUploadDialogOpen}
        onDataUploaded={handleDataUploaded}
      />
    </>
  );
}
