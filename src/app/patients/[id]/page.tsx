"use client";

import * as React from 'react';
import { usePatientHistory } from "@/hooks/use-patients";
import { notFound } from "next/navigation";
import { PatientHistory } from "@/components/patients/patient-history";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { PageHeader } from "@/components/shared/page-header";

type PatientPageProps = {
  params: {
    id: string; // Este ID es el RUT del paciente
  };
};

export default function PatientPage({ params }: PatientPageProps) {
  const { attentions, loading } = usePatientHistory(params.id);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!attentions || attentions.length === 0) {
    notFound();
  }

  const patientInfo = attentions[0]; // Usamos la atención más reciente para los datos generales

  return (
    <>
      <PageHeader
        title={patientInfo.nombre || "Sin Nombre"}
        description={`RUT: ${patientInfo.id}`}
      >
        <Button variant="outline" asChild>
          <Link href="/patients">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a la lista
          </Link>
        </Button>
      </PageHeader>
      <PatientHistory attentions={attentions} />
    </>
  );
}
