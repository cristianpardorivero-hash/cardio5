"use client";

import { PatientsListClient } from "@/components/patients/patients-list-client";
import { Skeleton } from "@/components/ui/skeleton";
import { usePatientsContext } from "@/contexts/patients-context";

export default function PatientsPage() {
  const { patients, loading } = usePatientsContext();

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  return <PatientsListClient patients={patients} />;
}
