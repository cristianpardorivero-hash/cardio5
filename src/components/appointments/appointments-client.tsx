"use client";

import * as React from "react";
import { getApp } from "firebase/app";
import { useCollection, useUser } from "@/firebase";
import { collection, query, orderBy, where, Timestamp } from "firebase/firestore";
import { useFirestore } from "@/firebase";
import type { Appointment } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, startOfToday } from "date-fns";
import { es } from "date-fns/locale";
import Link from 'next/link';
import { Button } from "../ui/button";
import { ChevronRight } from "lucide-react";

type AppointmentWithPatient = Appointment & { patientName?: string };

const statusVariantMap: Record<Appointment['status'], "default" | "secondary" | "destructive" | "outline"> = {
    'Programada': 'default',
    'Confirmada': 'secondary',
    'Realizada': 'outline',
    'Reprogramada': 'default',
    'Cancelada': 'destructive',
    'Atrasada': 'destructive',
};

function AppointmentsTable({ appointments, isLoading }: { appointments: AppointmentWithPatient[], isLoading: boolean }) {
    if (isLoading) {
        return (
            <TableBody>
                {Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    </TableRow>
                ))}
            </TableBody>
        )
    }

    if (!appointments || appointments.length === 0) {
        return (
            <TableBody>
                <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        No se encontraron citas para esta categoría.
                    </TableCell>
                </TableRow>
            </TableBody>
        )
    }

    return (
        <TableBody>
            {appointments.map((appt) => {
                const scheduledDateObject = appt.scheduledDate?.toDate ? appt.scheduledDate.toDate() : new Date(appt.scheduledDate);
                return (
                    <TableRow key={appt.id}>
                        <TableCell>
                            <div className="font-medium">{format(scheduledDateObject, 'PPP', { locale: es })}</div>
                            <div className="text-sm text-muted-foreground">{format(scheduledDateObject, 'p', { locale: es })}</div>
                        </TableCell>
                        <TableCell>
                            <div className="font-medium">{appt.patientName || 'Nombre no disponible'}</div>
                            <div className="text-sm text-muted-foreground">RUT: {appt.patientRut || 'N/A'}</div>
                        </TableCell>
                        <TableCell>{appt.professional}</TableCell>
                        <TableCell>
                            <Badge variant={statusVariantMap[appt.status] || 'default'}>{appt.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                            <Button variant="ghost" size="icon" asChild>
                              <Link href={`/patients/${appt.patientId}`}>
                                <ChevronRight className="h-4 w-4" />
                                <span className="sr-only">Ver Paciente</span>
                              </Link>
                            </Button>
                          </TableCell>
                    </TableRow>
                )
            })}
        </TableBody>
    )
}

function AppointmentsTableWrapper({ appointments, isLoading }: { appointments: AppointmentWithPatient[], isLoading: boolean }) {
    return (
        <Card className="mt-4">
            <CardContent className="p-0">
                <div className="border-t rounded-lg overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Fecha Programada</TableHead>
                                <TableHead>Paciente</TableHead>
                                <TableHead>Profesional</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead><span className="sr-only">Acciones</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <AppointmentsTable appointments={appointments} isLoading={isLoading} />
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}

export function AppointmentsClient() {
  React.useEffect(() => {
    try {
      const app = getApp();
      console.log("🔥 projectId:", app.options.projectId);
      console.log("🔥 authDomain:", app.options.authDomain);
    } catch (e) {
      console.error("🔥 Could not get Firebase App instance. Is it initialized?", e);
    }
  }, []);

  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const todayTs = React.useMemo(() => Timestamp.fromDate(startOfToday()), []);

  const upcomingQuery = React.useMemo(() => {
    if (!firestore || isUserLoading || !user) return null;
    return query(
      collection(firestore, "appointments"),
      where("scheduledDate", ">=", todayTs),
      where("status", "in", ["Programada", "Confirmada"]),
      orderBy("scheduledDate", "asc")
    );
  }, [firestore, todayTs, user, isUserLoading]);

  const overdueQuery = React.useMemo(() => {
    if (!firestore || isUserLoading || !user) return null;
    return query(
      collection(firestore, "appointments"),
      where("scheduledDate", "<", todayTs),
      where("status", "in", ["Programada", "Confirmada"]),
      orderBy("scheduledDate", "desc")
    );
  }, [firestore, todayTs, user, isUserLoading]);

  const historyQuery = React.useMemo(() => {
    if (!firestore || isUserLoading || !user) return null;
    return query(
      collection(firestore, "appointments"),
      where("status", "in", ["Realizada", "Cancelada", "Reprogramada"]),
      orderBy("scheduledDate", "desc")
    );
  }, [firestore, user, isUserLoading]);

  const { data: upcomingAppointments, isLoading: loadingUpcoming } = useCollection<Appointment>(upcomingQuery);
  const { data: overdueAppointments, isLoading: loadingOverdue } = useCollection<Appointment>(overdueQuery);
  const { data: historyAppointments, isLoading: loadingHistory } = useCollection<Appointment>(historyQuery);

  const isLoading = isUserLoading || (!user && (loadingUpcoming || loadingOverdue || loadingHistory));

  return (
    <>
      <PageHeader
        title="Gestión de Citas"
        description="Administra las citas programadas, atrasadas y el historial de atenciones."
      />
      <Tabs defaultValue="upcoming">
        <TabsList className="grid w-full grid-cols-3 md:w-[400px]">
          <TabsTrigger value="upcoming">Próximas</TabsTrigger>
          <TabsTrigger value="overdue">Atrasadas</TabsTrigger>
          <TabsTrigger value="history">Historial</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming">
          <AppointmentsTableWrapper appointments={upcomingAppointments || []} isLoading={isLoading || loadingUpcoming} />
        </TabsContent>
        <TabsContent value="overdue">
          <AppointmentsTableWrapper appointments={overdueAppointments || []} isLoading={isLoading || loadingOverdue} />
        </TabsContent>
        <TabsContent value="history">
          <AppointmentsTableWrapper appointments={historyAppointments || []} isLoading={isLoading || loadingHistory} />
        </TabsContent>
      </Tabs>
    </>
  );
}
