"use client";

import { RemP4Client } from "@/components/reports/rem-p4-client";
import { Skeleton } from "@/components/ui/skeleton";
import { usePatientsContext } from "@/contexts/patients-context";

export default function ReportsPage() {
  const { patients, loading } = usePatientsContext();

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  return <RemP4Client patients={patients} />;
}
