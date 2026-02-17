
"use client";

import * as React from "react";
import * as XLSX from "xlsx";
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
import { format, startOfToday, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import Link from 'next/link';
import { Button } from "../ui/button";
import { ChevronRight, Download, Calendar as CalendarIcon, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import type { DateRange } from "react-day-picker";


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
                        No se encontraron citas que coincidan con los filtros seleccionados.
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
  const [activeTab, setActiveTab] = React.useState("upcoming");
  const [professionalFilter, setProfessionalFilter] = React.useState("all");
  const [date, setDate] = React.useState<DateRange | undefined>(undefined);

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

  const allAppointments = React.useMemo(() => [
    ...(upcomingAppointments || []),
    ...(overdueAppointments || []),
    ...(historyAppointments || [])
  ], [upcomingAppointments, overdueAppointments, historyAppointments]);

  const professionals = React.useMemo(() => {
      const professionalSet = new Set<string>();
      allAppointments.forEach(appt => {
          if (appt.professional) {
              professionalSet.add(appt.professional);
          }
      });
      return ["all", ...Array.from(professionalSet).sort()];
  }, [allAppointments]);

  const filterAppointments = React.useCallback((appointments: AppointmentWithPatient[] | null) => {
    if (!appointments) return [];

    let filtered = [...appointments];

    if (professionalFilter !== "all") {
        filtered = filtered.filter(appt => appt.professional === professionalFilter);
    }
    
    if (date?.from) {
        const from = startOfDay(date.from);
        // If no 'to' date is selected, filter for the single day.
        const to = date.to ? startOfDay(date.to) : from;

        filtered = filtered.filter(appt => {
            if (!appt.scheduledDate) return false;
            const scheduledDate = startOfDay(appt.scheduledDate?.toDate ? appt.scheduledDate.toDate() : new Date(appt.scheduledDate));
            return scheduledDate >= from && scheduledDate <= to;
        });
    }

    return filtered;
  }, [professionalFilter, date]);

  const filteredUpcoming = React.useMemo(() => filterAppointments(upcomingAppointments), [upcomingAppointments, filterAppointments]);
  const filteredOverdue = React.useMemo(() => filterAppointments(overdueAppointments), [overdueAppointments, filterAppointments]);
  const filteredHistory = React.useMemo(() => filterAppointments(historyAppointments), [historyAppointments, filterAppointments]);

  const handleDownload = () => {
    let dataToExport: Appointment[] = [];
    let sheetName = "Citas";

    if (activeTab === 'upcoming') {
        dataToExport = filteredUpcoming;
        sheetName = 'Proximas_Citas';
    } else if (activeTab === 'overdue') {
        dataToExport = filteredOverdue;
        sheetName = 'Citas_Atrasadas';
    } else if (activeTab === 'history') {
        dataToExport = filteredHistory;
        sheetName = 'Historial_Citas';
    }

    if (dataToExport.length === 0) {
        alert("No hay datos para exportar con los filtros seleccionados.");
        return;
    }

    const worksheetData = dataToExport.map(appt => {
        const scheduledDateObject = appt.scheduledDate?.toDate ? appt.scheduledDate.toDate() : new Date(appt.scheduledDate);
        return {
            "Fecha Programada": format(scheduledDateObject, 'dd/MM/yyyy'),
            "Paciente": appt.patientName || 'N/A',
            "RUT Paciente": appt.patientRut || 'N/A',
            "Profesional": appt.professional,
            "Estado": appt.status,
        };
    });

    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, `${sheetName}.xlsx`);
  };

  const isLoading = isUserLoading || (!user && (loadingUpcoming || loadingOverdue || loadingHistory));

  return (
    <>
      <PageHeader
        title="Gestión de Citas"
        description="Administra las citas programadas, atrasadas y el historial de atenciones."
      >
        <Button onClick={handleDownload} variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Descargar Reporte
        </Button>
      </PageHeader>
      <Tabs defaultValue="upcoming" onValueChange={setActiveTab}>
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <TabsList className="grid w-full grid-cols-3 md:w-auto">
              <TabsTrigger value="upcoming">Próximas</TabsTrigger>
              <TabsTrigger value="overdue">Atrasadas</TabsTrigger>
              <TabsTrigger value="history">Historial</TabsTrigger>
            </TabsList>
            <div className="flex flex-col sm:flex-row w-full md:w-auto items-center gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            id="date"
                            variant={"outline"}
                            className={cn(
                                "w-full sm:w-[260px] justify-start text-left font-normal",
                                !date && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {date?.from ? (
                                date.to ? (
                                    <>
                                        {format(date.from, "d LLL, y", { locale: es })} -{" "}
                                        {format(date.to, "d LLL, y", { locale: es })}
                                    </>
                                ) : (
                                    format(date.from, "d LLL, y", { locale: es })
                                )
                            ) : (
                                <span>Filtrar por fecha...</span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={date?.from}
                            selected={date}
                            onSelect={setDate}
                            numberOfMonths={2}
                            locale={es}
                        />
                    </PopoverContent>
                </Popover>
                {date && (
                    <Button variant="ghost" size="sm" onClick={() => setDate(undefined)} className="w-full sm:w-auto">
                        <X className="h-4 w-4 mr-1" />
                        Limpiar
                    </Button>
                )}
                <Select value={professionalFilter} onValueChange={setProfessionalFilter}>
                  <SelectTrigger className="w-full sm:w-[280px]">
                      <SelectValue placeholder="Filtrar por profesional..." />
                  </SelectTrigger>
                  <SelectContent>
                      {professionals.map(prof => (
                          <SelectItem key={prof} value={prof}>
                              {prof === 'all' ? 'Todos los profesionales' : prof}
                          </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
            </div>
        </div>

        <TabsContent value="upcoming" className="mt-4">
            <AppointmentsTableWrapper appointments={filteredUpcoming} isLoading={isLoading || loadingUpcoming} />
        </TabsContent>
        <TabsContent value="overdue" className="mt-4">
            <AppointmentsTableWrapper appointments={filteredOverdue} isLoading={isLoading || loadingOverdue} />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
            <AppointmentsTableWrapper appointments={filteredHistory} isLoading={isLoading || loadingHistory} />
        </TabsContent>
      </Tabs>
    </>
  );
}
