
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
import { ChevronRight, Download, Calendar as CalendarIcon, X, CalendarCheck, AlertCircle, AlertTriangle } from "lucide-react";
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
    date: string; // ISO String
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
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = React.useState<VirtualAppointment | null>(null);

  const simulationDate = startOfDay(new Date(2026, 1, 18));

  const appointmentsQuery = React.useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, "appointments"), orderBy("scheduledDate", "asc"));
  }, [firestore]);

  const { data: realAppointments, isLoading: loadingReal } = useCollection<Appointment>(appointmentsQuery);

  const allVirtualAppointments = React.useMemo(() => {
    const list: VirtualAppointment[] = [];
    
    // 1. Citas Reales
    realAppointments?.forEach(app => {
        const appDate = app.scheduledDate?.toDate();
        if (!appDate) return;
        const dateStr = appDate.toISOString().split('T')[0];
        
        let currentStatus = app.status;
        if ((app.status === 'Programada' || app.status === 'Confirmada') && isBefore(startOfDay(appDate), simulationDate)) {
            currentStatus = 'Atrasada';
        }

        list.push({
            id: app.id,
            dbId: app.id,
            patientId: app.patientId,
            patientName: app.patientName || 'Paciente',
            patientRut: app.patientRut || 'N/A',
            professional: app.professional,
            date: dateStr,
            time: appDate.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
            status: currentStatus,
            isReal: true
        });
    });

    // 2. Sugerencias del Algoritmo
    patients.filter(p => p.status !== 'Inactivo').forEach(p => {
        const nc = p.nextControls;
        if (!nc) return;

        const roles: ('medico' | 'enfermera' | 'nutricionista')[] = ['medico', 'enfermera', 'nutricionista'];
        roles.forEach(role => {
            const dateStr = nc[role];
            if (!dateStr) return;

            const exists = realAppointments?.some(app => 
                app.patientId === p.id && 
                app.professional.toUpperCase() === role.toUpperCase() &&
                ['Programada', 'Confirmada', 'Reprogramada', 'Realizada'].includes(app.status)
            );

            if (!exists) {
                const dateObj = startOfDay(parseISO(dateStr));
                list.push({
                    id: `${p.id}-${role}-suggested`,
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
        const apptDateObj = startOfDay(parseISO(appt.date));

        // Lógica de Pestañas
        if (activeTab === 'upcoming') {
            // Planificadas: Sugerencias (aunque estén vencidas) + Programadas futuras
            const isSuggestion = !appt.isReal && (appt.status === 'Sin Programar' || appt.status === 'Atrasada');
            const isConfirmedFuture = appt.isReal && ['Programada', 'Confirmada', 'Reprogramada'].includes(appt.status) && !isBefore(apptDateObj, simulationDate);
            if (!isSuggestion && !isConfirmedFuture) return false;
        }
        
        if (activeTab === 'overdue') {
            // Atrasadas: Solo las que están REALMENTE en mora (fecha pasada y no realizada)
            if (appt.status !== 'Atrasada') return false;
        }

        if (activeTab === 'history') {
            // Historial: Realizadas o Canceladas
            if (!['Realizada', 'Cancelada'].includes(appt.status)) return false;
        }

        // Filtro Profesional
        if (professionalFilter !== 'all' && appt.professional.toUpperCase() !== professionalFilter.toUpperCase()) return false;

        // Filtro Fecha
        if (dateRange?.from) {
            const from = startOfDay(dateRange.from);
            const to = dateRange.to ? startOfDay(dateRange.to) : from;
            if (isBefore(apptDateObj, from) || isAfter(apptDateObj, to)) return false;
        }

        return true;
    });
  }, [allVirtualAppointments, activeTab, professionalFilter, dateRange, simulationDate]);

  const handleDownload = () => {
    if (filteredAppointments.length === 0) return;
    const worksheetData = filteredAppointments.map(appt => ({
        "Fecha": appt.date,
        "Hora": appt.time || 'N/A',
        "Paciente": appt.patientName,
        "RUT": appt.patientRut,
        "Profesional": appt.professional,
        "Estado": appt.status,
        "Tipo": appt.isReal ? "Programada" : "Sugerencia PSCV"
    }));
    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Citas");
    XLSX.writeFile(workbook, `Agenda_PSCV_${activeTab}.xlsx`);
  };

  const isLoading = loadingPatients || loadingReal;

  return (
    <>
      <PageHeader
        title="Gestión de Citas y Agenda"
        description="Planifique los controles del PSCV. Las sugerencias del algoritmo aparecen aquí para ser coordinadas."
      >
        <Button onClick={handleDownload} variant="outline" disabled={filteredAppointments.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Exportar Lista
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="upcoming">Planificadas</TabsTrigger>
                  <TabsTrigger value="overdue" className="relative">
                    Atrasadas
                    {allVirtualAppointments.filter(a => a.status === 'Atrasada').length > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                        </span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="history">Historial</TabsTrigger>
                </TabsList>
            </Tabs>

            <div className="flex flex-col sm:flex-row w-full md:w-auto items-center gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                                "w-full sm:w-[260px] justify-start text-left font-normal h-10",
                                !dateRange && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dateRange?.from ? (
                                dateRange.to ? (
                                    <>
                                        {format(dateRange.from, "d LLL, y", { locale: es })} -{" "}
                                        {format(dateRange.to, "d LLL, y", { locale: es })}
                                    </>
                                ) : (
                                    format(dateRange.from, "d LLL, y", { locale: es })
                                )
                            ) : (
                                <span>Filtrar por periodo...</span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={dateRange?.from}
                            selected={dateRange}
                            onSelect={setDateRange}
                            numberOfMonths={2}
                            locale={es}
                        />
                    </PopoverContent>
                </Popover>
                
                <Select value={professionalFilter} onValueChange={setProfessionalFilter}>
                  <SelectTrigger className="w-full sm:w-[200px] h-10">
                      <SelectValue placeholder="Profesional..." />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="MEDICO">Médicos</SelectItem>
                      <SelectItem value="ENFERMERA">Enfermeras</SelectItem>
                      <SelectItem value="NUTRICIONISTA">Nutricionistas</SelectItem>
                  </SelectContent>
                </Select>

                {(dateRange || professionalFilter !== 'all') && (
                    <Button variant="ghost" size="icon" onClick={() => { setDateRange(undefined); setProfessionalFilter('all'); }} className="h-10 w-10">
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </div>

        <Card className="shadow-sm">
            <CardContent className="p-0">
                <Table>
                    <TableHeader className="bg-muted/50">
                        <TableRow>
                            <TableHead className="w-[200px]">Fecha Programada</TableHead>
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
                            filteredAppointments.map((appt) => {
                                const isPast = isBefore(startOfDay(parseISO(appt.date)), simulationDate);
                                return (
                                    <TableRow key={appt.id} className="hover:bg-muted/30">
                                        <TableCell>
                                            <div className={cn(
                                                "font-bold",
                                                isPast ? "text-destructive" : "text-primary"
                                            )}>
                                                {formatDateLiteral(appt.date)}
                                            </div>
                                            {appt.time ? (
                                                <div className="text-xs font-medium text-muted-foreground">{appt.time} hrs</div>
                                            ) : (
                                                <div className="text-[10px] text-muted-foreground italic">Hora no definida</div>
                                            )}
                                            {!appt.isReal && (
                                                <div className="text-[9px] text-muted-foreground uppercase font-black tracking-tighter mt-1 flex items-center gap-1">
                                                    <AlertCircle className="h-2.5 w-2.5"/> Sugerencia Algoritmo
                                                </div>
                                            )}
                                            {isPast && appt.status !== 'Realizada' && (
                                                <Badge variant="destructive" className="h-4 text-[8px] px-1 mt-1 font-black uppercase">Vencida</Badge>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-bold text-sm">{appt.patientName}</div>
                                            <div className="text-xs text-muted-foreground">RUT: {appt.patientRut}</div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="font-bold border-primary/20 bg-primary/5 text-primary uppercase text-[10px]">
                                                {appt.professional}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={statusVariantMap[appt.status]} className="font-bold">
                                                {statusLabelMap[appt.status]}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right space-x-2">
                                            <Button variant="outline" size="sm" onClick={() => setSelectedSlot(appt)} className="font-bold">
                                                <CalendarCheck className="mr-2 h-4 w-4" />
                                                Gestionar
                                            </Button>
                                            <Button variant="ghost" size="icon" asChild title="Ver Perfil">
                                              <Link href={`/patients/${appt.patientId}`}>
                                                <ChevronRight className="h-4 w-4" />
                                                <span className="sr-only">Ver Paciente</span>
                                              </Link>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        ) : (
                            <TableRow>
                                <TableCell colSpan={5} className="h-48 text-center text-muted-foreground">
                                    <div className="flex flex-col items-center gap-2">
                                        <CalendarIcon className="h-10 w-10 opacity-10" />
                                        <p className="font-medium">No se encontraron citas planificadas automáticas.</p>
                                        <p className="text-xs">Suba un archivo Excel para poblar la agenda automáticamente.</p>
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
