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
  const rawId = params?.id;
  // Normalizamos el ID de la URL
  const patientId = rawId ? decodeURIComponent(rawId as string) : null;
  
  const [isChartOpen, setIsChartOpen] = React.useState(false);

  // Pasamos patientId o undefined para que usePatient maneje el estado de carga
  const { patient, loading: loadingPatient } = usePatient(patientId || undefined);
  const { encounters, loading: loadingEncounters } = usePatientEncounters(patientId || undefined);

  // Mientras el patientId no se resuelva de useParams o el paciente esté cargando, mostramos el loader
  const isLoading = !patientId || loadingPatient || loadingEncounters;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">Cargando perfil del paciente...</p>
        </div>
      </div>
    );
  }

  // Solo disparamos notFound si la carga terminó (isLoading=false), tenemos un ID y el paciente es nulo
  if (patientId && !patient) {
    notFound();
  }

  const hasMultipleEncounters = encounters && encounters.length > 1;

  return (
    <>
      <PageHeader
        title={patient?.nombre || "Sin Nombre"}
        description={`RUT: ${patient?.id}`}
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
            <PatientSummaryCard patient={patient!} />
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
                <div className="text-center py-12 text-muted-foreground border rounded-lg bg-muted/20">
                    <p>No se encontraron atenciones para este paciente.</p>
                </div>
            )}
        </div>
      </div>
      
      {hasMultipleEncounters && patientId && (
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