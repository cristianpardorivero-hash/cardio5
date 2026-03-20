import { AppointmentsClient } from "@/components/appointments/appointments-client";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

function AppointmentsLoadingSkeleton() {
    return (
        <div className="space-y-4">
            <Skeleton className="h-10 w-1/3" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-96 w-full" />
        </div>
    )
}

export default function AppointmentsPage() {
    return (
        <Suspense fallback={<AppointmentsLoadingSkeleton/>}>
            <AppointmentsClient />
        </Suspense>
    );
}
