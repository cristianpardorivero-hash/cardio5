"use client";

import * as React from 'react';
import { usePatient } from "@/hooks/use-patients";
import { notFound } from "next/navigation";
import { PatientProfile } from "@/components/patients/patient-profile";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { PageHeader } from "@/components/shared/page-header";

type PatientPageProps = {
  params: {
    id: string;
  };
};

export default function PatientPage({ params }: PatientPageProps) {
  // `params` is a Promise, so we use `React.use()` to unwrap it.
  const resolvedParams = React.use(params);
  const { patient, loading } = usePatient(resolvedParams.id);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!patient) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={patient.nombre}
        description={`ID de Paciente: ${patient.id}`}
      >
        <Button variant="outline" asChild>
          <Link href="/patients">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a la lista
          </Link>
        </Button>
      </PageHeader>
      <PatientProfile patient={patient} />
    </>
  );
}
