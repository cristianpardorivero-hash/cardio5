"use client";

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { Skeleton } from "@/components/ui/skeleton";
import { usePatientsContext } from "@/contexts/patients-context";
import { useClinicalRules } from "@/contexts/clinical-rules-context";
import { useAllEncounters } from "@/hooks/use-patients";

export default function DashboardPage() {
  const { patients, loading: loadingPatients } = usePatientsContext();
  const { loading: loadingRules } = useClinicalRules();
  const { encounters, isLoading: loadingEncounters } = useAllEncounters();

  const isLoading = loadingPatients || loadingRules || loadingEncounters;

  if (isLoading) {
    return (
       <div className="space-y-4">
        <Skeleton className="h-8 w-1/4" />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
            </div>
        </div>
      </div>
    )
  }

  return <DashboardClient patients={patients} allEncounters={encounters} />;
}
