"use client";

import { usePatients } from "@/hooks/use-patients";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardPage() {
  const { patients, loading } = usePatients();

  if (loading) {
    return (
       <div className="space-y-4">
        <Skeleton className="h-8 w-1/4" />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
        </div>
        <div className="grid grid-cols-1 gap-6">
            <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  return <DashboardClient patients={patients} />;
}
