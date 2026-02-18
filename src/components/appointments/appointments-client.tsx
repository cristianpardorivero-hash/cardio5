
"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import { usePatientsContext } from "@/contexts/patients-context";
import { useCollection, useFirestore } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import type { Patient, Appointment } from "@/lib/types";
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
import { format, startOfDay, isBefore, isAfter, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import Link from 'next/link';
import { Button } from "../ui/button";
import { ChevronRight, Download, Calendar as CalendarIcon, X, CalendarCheck } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import type { DateRange } from "react-day-picker";
import { ScheduleDialog } from "./schedule-dialog";

type VirtualAppointment = {
    id: string;
    patientId: string;
    patientName: string;
    patientRut: string;
    professional: string;
    date: string; // ISO String for projection or scheduled
    time?: string;
    status: Appointment['status'] | 'Sin Programar';
    isReal?: boolean;
    dbId?: string;
};

const statusVariantMap: Record<VirtualAppointment['status'], "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    'Sin Programar': 'secondary',
    'Programada': 'default',
    'Confirmada': 'success',
    'Realizada': 'outline',
    'Atrasada': 'destructive',
    'Cancelada': 'destructive',
    'Reprogramada': 'warning',
};

const statusLabelMap: Record<VirtualAppointment['status'], string> = {
    'Sin Programar': 'Sin Programar',
    'Programada': 'Programada',
    'Confirmada': 'Confirmada',
    'Realizada': 'Realizada',
    'Atrasada': 'Atrasada',
    'Cancelada': 'Cancelada',
    'Reprogramada': 'Reprogramada',
};

/** Helper to display dates without timezone shifts */
const formatDateLiteral = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        return format(date, 'PPP', { locale: es });
    } catch {
        return dateStr;
    }
};

export function AppointmentsClient() {
  const { patients, loading: loadingPatients } = usePatientsContext();
  const firestore = useFirestore();
  const [activeTab, setActiveTab] = React.useState("upcoming");
  const [professionalFilter, setProfessionalFilter] = React.useState("all");
  const [date, setDate] = React.useState<DateRange | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = React.useState<VirtualAppointment | null>(null);

  // Fecha de simulación del sistema
  const simulationDate = startOfDay(new Date(2026, 1, 18));

  const appointmentsQuery = React.useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, "appointments"), orderBy("scheduledDate", "asc"));
  }, [firestore]);

  const { data: realAppointments, isLoading: loadingReal } = useCollection<Appointment>(appointmentsQuery);

  // Combinar sugerencias del algoritmo (nextControls) con citas reales de la DB
  const allVirtualAppointments = React.useMemo(() => {
    const list: VirtualAppointment[] = [];
    
    // 1. Procesar citas reales de la base de datos
    realAppointments?.forEach(app => {
        list.push({
            id: app.id,
            dbId: app.id,
            patientId: app.patientId,
            patientName: app.patientName || 'Paciente',
            patientRut: app.patientRut || 'N/A',
            professional: app.professional,
            date: app.scheduledDate?.toDate().toISOString().split('T')[0] || '',
            time: app.scheduledDate?.toDate().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
            status: app.status,
            isReal: true
        });
    });

    // 2. Procesar sugerencias del algoritmo que NO tengan una cita real aún
    patients.filter(p => p.status !== 'Inactivo').forEach(p => {
        const nc = p.nextControls;
        if (!nc) return;

        const roles: ('medico' | 'enfermera' | 'nutricionista')[] = ['medico', 'enfermera', 'nutricionista'];
        
        roles.forEach(role => {
            const dateStr = nc[role];
            if (!dateStr) return;

            // Evitar duplicados si ya hay una cita real para este paciente/profesional en fechas cercanas
            const exists = realAppointments?.some(app => 
                app.patientId === p.id && 
                app.professional.toUpperCase() === role.toUpperCase() &&
                app.scheduledDate?.toDate().toISOString().startsWith(dateStr)
            );

            if (!exists) {
                const dateObj = startOfDay(parseISO(dateStr));
                list.push({
                    id: `${p.id}-${role}-virtual`,
                    patientId: p.id,
                    patientName: p.nombre,
                    patientRut: p.id,
                    professional: role.charAt(0).toUpperCase() + role.slice(1),
                    date: dateStr,
                    status: isBefore(dateObj, simulationDate) ? 'Atrasada' : 'Sin Programar',
                    isReal: false
                });
            }
        });
    });

    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [patients, realAppointments, simulationDate]);

  const filteredAppointments = React.useMemo(() => {
    return allVirtualAppointments.filter(appt => {
        // Filtro por Tab
        if (activeTab === 'upcoming') {
            const isUpcoming = appt.status === 'Programada' || appt.status === 'Confirmada' || appt.status === 'Sin Programar';
            if (!isUpcoming) return false;
        }
        if (activeTab === 'overdue' && appt.status !== 'Atrasada') return false;
        if (activeTab === 'history' && (appt.status !== 'Realizada' && appt.status !== 'Cancelada')) return false;

        // Filtro por Profesional
        if (professionalFilter !== 'all' && appt.professional.toUpperCase() !== professionalFilter.toUpperCase()) return false;

        // Filtro por Rango de Fecha
        if (date?.from) {
            const apptDate = startOfDay(parseISO(appt.date));
            const from = startOfDay(date.from);
            const to = date.to ? startOfDay(date.to) : from;
            if (isBefore(apptDate, from) || isAfter(apptDate, to)) return false;
        }

        return true;
    });
  }, [allVirtualAppointments, activeTab, professionalFilter, date]);

  const handleDownload = () => {
    if (filteredAppointments.length === 0) return;
    const worksheetData = filteredAppointments.map(appt => ({
        "Fecha": appt.date,
        "Hora": appt.time || 'N/A',
        "Paciente": appt.patientName,
        "RUT": appt.patientRut,
        "Profesional": appt.professional,
        "Estado": appt.status,
    }));
    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Citas");
    XLSX.writeFile(workbook, `Gestión_Citas_${activeTab}.xlsx`);
  };

  const isLoading = loadingPatients || loadingReal;

  return (
    <>
      <PageHeader
        title="Gestión de Citas"
        description="Planifica y coordina los controles sugeridos por el algoritmo PSCV."
      >
        <Button onClick={handleDownload} variant="outline" disabled={filteredAppointments.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Descargar Reporte
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="upcoming">Planificadas</TabsTrigger>
                  <TabsTrigger value="overdue">Atrasadas</TabsTrigger>
                  <TabsTrigger value="history">Historial</TabsTrigger>
                </TabsList>
            </Tabs>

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
                
                <Select value={professionalFilter} onValueChange={setProfessionalFilter}>
                  <SelectTrigger className="w-full sm:w-[220px]">
                      <SelectValue placeholder="Profesional..." />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">Todos los profesionales</SelectItem>
                      <SelectItem value="MEDICO">Médicos</SelectItem>
                      <SelectItem value="ENFERMERA">Enfermeras</SelectItem>
                      <SelectItem value="NUTRICIONISTA">Nutricionistas</SelectItem>
                  </SelectContent>
                </Select>

                {(date || professionalFilter !== 'all') && (
                    <Button variant="ghost" size="icon" onClick={() => { setDate(undefined); setProfessionalFilter('all'); }} title="Limpiar Filtros">
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </div>

        <Card>
            <CardContent className="p-0">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Fecha Programada</TableHead>
                            <TableHead>Paciente</TableHead>
                            <TableHead>Profesional</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <TableRow key={i}>
                                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                </TableRow>
                            ))
                        ) : filteredAppointments.length > 0 ? (
                            filteredAppointments.map((appt) => (
                                <TableRow key={appt.id}>
                                    <TableCell>
                                        <div className="font-bold text-primary">{formatDateLiteral(appt.date)}</div>
                                        {appt.time && <div className="text-xs font-medium text-muted-foreground">{appt.time} hrs</div>}
                                    </TableCell>
                                    <TableCell>
                                        <div className="font-bold">{appt.patientName}</div>
                                        <div className="text-xs text-muted-foreground">RUT: {appt.patientRut}</div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className="font-bold border-primary/20 bg-primary/5 text-primary">
                                            {appt.professional}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={statusVariantMap[appt.status]} className="font-bold">
                                            {statusLabelMap[appt.status]}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right space-x-2">
                                        <Button variant="outline" size="sm" onClick={() => setSelectedSlot(appt)}>
                                            <CalendarCheck className="mr-2 h-4 w-4" />
                                            Gestionar
                                        </Button>
                                        <Button variant="ghost" size="icon" asChild>
                                          <Link href={`/patients/${appt.patientId}`}>
                                            <ChevronRight className="h-4 w-4" />
                                            <span className="sr-only">Ver Paciente</span>
                                          </Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={5} className="h-48 text-center text-muted-foreground">
                                    <div className="flex flex-col items-center gap-2">
                                        <CalendarIcon className="h-10 w-10 opacity-20" />
                                        <p>No se encontraron citas que coincidan con los filtros.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      </div>

      <ScheduleDialog 
        isOpen={!!selectedSlot}
        onOpenChange={(open) => !open && setSelectedSlot(null)}
        appointment={selectedSlot}
      />
    </>
  );
}

