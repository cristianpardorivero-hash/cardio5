"use client";

import { usePatients } from "@/hooks/use-patients";
import { PatientsListClient } from "@/components/patients/patients-list-client";
import { Skeleton } from "@/components/ui/skeleton";

export default function PatientsPage() {
  const { patients, loading } = usePatients();

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/4" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  return <PatientsListClient patients={patients} />;
}
