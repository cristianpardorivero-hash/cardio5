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
import { ChevronRight, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toZonedTime } from 'date-fns-tz';
import { useRouter } from "next/navigation";

type PatientsListClientProps = {
  patients: Patient[];
};

export function PatientsListClient({ patients: initialPatients }: PatientsListClientProps) {
  const [patients, setPatients] = React.useState(initialPatients);
  const router = useRouter();

  React.useEffect(() => {
    // This effect runs only on the client side
    const uploadedData = localStorage.getItem("uploadedPatients");
    if (uploadedData) {
      try {
        const newPatients = JSON.parse(uploadedData);
        // Combine initial server-rendered patients with new client-side patients
        setPatients(prev => [...prev, ...newPatients]);
        // Clear storage to prevent re-adding on refresh
        localStorage.removeItem("uploadedPatients");
      } catch (error) {
        console.error("Error parsing uploaded patient data:", error);
      }
    }
  }, []);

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
  
  const handleClearUploads = () => {
    // This is a temporary solution for the demo to clear non-persistent data.
    // In a real app, you'd have a proper backend and data management.
    setPatients(initialPatients);
  }

  return (
    <>
      <PageHeader
        title="Pacientes"
        description="Explore y gestione los registros de todos los pacientes."
      >
        {patients.length > initialPatients.length && (
            <Button variant="destructive" onClick={handleClearUploads}>
                <Trash2 className="mr-2 h-4 w-4" />
                Limpiar Datos Cargados
            </Button>
        )}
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
    </>
  );
}
