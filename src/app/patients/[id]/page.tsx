"use client";

import * as React from 'react';
import { usePatient, usePatientEncounters } from "@/hooks/use-patients";
import { notFound, useParams } from "next/navigation";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, TrendingUp } from 'lucide-react';
import { PageHeader } from "@/components/shared/page-header";
import { PatientSummaryCard } from '@/components/patients/patient-summary-card';
import { EncounterCard } from '@/components/patients/encounter-card';
import { HistoricalDataChart } from '@/components/patients/historical-data-chart';

export default function PatientPage() {
  const params = useParams();
  const patientId = params.id as string;
  
  const [isChartOpen, setIsChartOpen] = React.useState(false);

  const { patient, loading: loadingPatient } = usePatient(patientId);
  const { encounters, loading: loadingEncounters } = usePatientEncounters(patientId);

  const isLoading = loadingPatient || loadingEncounters;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!patient) {
    notFound();
  }

  const hasMultipleEncounters = encounters && encounters.length > 1;

  return (
    <>
      <PageHeader
        title={patient.nombre || "Sin Nombre"}
        description={`RUT: ${patient.id}`}
      >
        <Button variant="outline" asChild>
          <Link href="/patients">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a la lista
          </Link>
        </Button>
      </PageHeader>
      
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 xl:col-span-3 space-y-6">
            <PatientSummaryCard patient={patient} />
        </div>

        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold">Historial de Atenciones ({encounters?.length ?? 0})</h2>
              {hasMultipleEncounters && (
                <Button variant="outline" size="sm" onClick={() => setIsChartOpen(true)}>
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Ver Gráficos
                </Button>
              )}
            </div>
            {encounters && encounters.length > 0 ? (
                encounters.map((encounter) => (
                    <EncounterCard key={encounter.id} encounter={encounter} />
                ))
            ) : (
                <div className="text-center py-12 text-muted-foreground">
                    <p>No se encontraron atenciones para este paciente.</p>
                </div>
            )}
        </div>
      </div>
      
      {hasMultipleEncounters && (
        <HistoricalDataChart
          isOpen={isChartOpen}
          onOpenChange={setIsChartOpen}
          encounters={encounters}
          patientId={patientId}
        />
      )}
    </>
  );
}
