import { getPatientById } from "@/lib/data";
import { notFound } from "next/navigation";
import { PatientProfile } from "@/components/patients/patient-profile";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from "@/components/shared/page-header";

type PatientPageProps = {
  params: {
    id: string;
  };
};

export default async function PatientPage({ params }: PatientPageProps) {
  const patient = await getPatientById(params.id);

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
