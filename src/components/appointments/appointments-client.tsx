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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  format, startOfDay, isBefore, isAfter, parseISO, 
  startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths, 
  getDay, isSameDay
} from "date-fns";
import { es } from "date-fns/locale";
import Link from 'next/link';
import { Button } from "../ui/button";
import { 
    ChevronRight, Download, Calendar as CalendarIcon, X, 
    CalendarCheck, AlertCircle, Search, FilterX, Filter, 
    User, Stethoscope as StethoscopeIcon, Clock
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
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
    riskLevel?: Patient['riskLevel'];
    isCompensated?: boolean;
};

const statusVariantMap: Record<VirtualAppointment['status'], "default" | "secondary" | "destructive" | "outline"> = {
    'Sin Programar': 'secondary',
    'Programada': 'default',
    'Confirmada': 'default',
    'Realizada': 'outline',
    'Atrasada': 'destructive',
    'Cancelada': 'destructive',
    'Reprogramada': 'secondary',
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
  const [searchTerm, setSearchTerm] = React.useState("");
  const [professionalFilter, setProfessionalFilter] = React.useState("all");
  const [compensationFilter, setCompensationFilter] = React.useState("all");
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = React.useState<VirtualAppointment | null>(null);

  // Fecha de referencia "Hoy" para la lógica de la agenda
  const simulationDate = startOfDay(new Date(2026, 1, 18));
  const [currentMonth, setCurrentMonth] = React.useState<Date>(startOfMonth(simulationDate));

  const nextMonth = () => setCurrentMonth(prev => addMonths(prev, 1));
  const prevMonth = () => setCurrentMonth(prev => subMonths(prev, 1));

  const appointmentsQuery = React.useMemo(() => {
    if (!firestore) return null;
    return query(collection(firestore, "appointments"), orderBy("scheduledDate", "asc"));
  }, [firestore]);

  const { data: realAppointments, isLoading: loadingReal } = useCollection<Appointment>(appointmentsQuery);

  const allVirtualAppointments = React.useMemo(() => {
    const list: VirtualAppointment[] = [];
    
    // 1. Citas Reales (Manuales)
    realAppointments?.forEach(app => {
        const appDate = app.scheduledDate?.toDate();
        if (!appDate) return;
        const dateStr = appDate.toISOString().split('T')[0];
        
        let currentStatus = app.status;
        if (!['Realizada', 'Cancelada'].includes(app.status) && isBefore(startOfDay(appDate), simulationDate)) {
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
            isReal: true,
            riskLevel: patients.find(p => p.id === app.patientId)?.riskLevel,
            isCompensated: patients.find(p => p.id === app.patientId)?.compensationHTA?.status === 'Compensado' && 
                          patients.find(p => p.id === app.patientId)?.compensationDM2?.status !== 'No Compensado'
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
                    patientRut: p.rut || 'COD-' + p.id.substring(0, 6).toUpperCase(),
                    professional: role.charAt(0).toUpperCase() + role.slice(1),
                    date: dateStr,
                    status: isBefore(dateObj, simulationDate) ? 'Atrasada' : 'Sin Programar',
                    isReal: false,
                    riskLevel: p.riskLevel,
                    isCompensated: p.compensationHTA?.status === 'Compensado' && p.compensationDM2?.status !== 'No Compensado'
                });
            }
        });
    });

    return list;
  }, [patients, realAppointments, simulationDate]);

  const filteredAndSortedAppointments = React.useMemo(() => {
    const filtered = allVirtualAppointments.filter(appt => {
        const apptDateObj = startOfDay(parseISO(appt.date));

        if (activeTab === 'upcoming') {
            const isFuture = !isBefore(apptDateObj, simulationDate);
            const isNotFinalized = !['Realizada', 'Cancelada'].includes(appt.status);
            if (!isFuture || !isNotFinalized) return false;
        }
        
        if (activeTab === 'overdue') {
            const isPast = isBefore(apptDateObj, simulationDate);
            const isNotFinalized = !['Realizada', 'Cancelada'].includes(appt.status);
            if (!isPast || !isNotFinalized) return false;
        }

        if (activeTab === 'history') {
            if (!appt.isReal) return false;
        }

        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const matchesSearch = appt.patientName.toLowerCase().includes(term) || appt.patientRut.toLowerCase().includes(term);
            if (!matchesSearch) return false;
        }

        if (professionalFilter !== 'all' && appt.professional.toUpperCase() !== professionalFilter.toUpperCase()) return false;

        if (dateRange?.from) {
            const from = startOfDay(dateRange.from);
            const to = dateRange.to ? startOfDay(dateRange.to) : from;
            if (isBefore(apptDateObj, from) || isAfter(apptDateObj, to)) return false;
        }

        if (compensationFilter === 'uncompensated' && appt.isCompensated) return false;
        if (compensationFilter === 'compensated' && !appt.isCompensated) return false;

        return true;
    });

    // Ordenamiento por contexto
    return filtered.sort((a, b) => {
        if (activeTab === 'history') {
            return b.date.localeCompare(a.date); // Más reciente primero
        }
        if (activeTab === 'overdue') {
            return a.date.localeCompare(b.date); // El más atrasado primero
        }
        return a.date.localeCompare(b.date); // Cronológico normal
    });
  }, [allVirtualAppointments, activeTab, searchTerm, professionalFilter, dateRange, simulationDate]);

  const handleDownload = () => {
    if (filteredAndSortedAppointments.length === 0) return;
    const worksheetData = filteredAndSortedAppointments.map(appt => ({
        "Fecha": appt.date,
        "Hora": appt.time || 'N/A',
        "Paciente": appt.patientName,
        "RUT": appt.patientRut,
        "Profesional": appt.professional,
        "Estado": appt.status,
        "Tipo": appt.isReal ? "Manual" : "Sugerencia PSCV"
    }));
    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Citas");
    XLSX.writeFile(workbook, `Agenda_PSCV_${activeTab}.xlsx`);
  };

  const clearFilters = () => {
      setSearchTerm("");
      setProfessionalFilter("all");
      setCompensationFilter("all");
      setDateRange(undefined);
  };

  const overdueCount = allVirtualAppointments.filter(a => isBefore(parseISO(a.date), simulationDate) && !['Realizada', 'Cancelada'].includes(a.status)).length;

  const isLoading = loadingPatients || loadingReal;

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="bg-red-500/10 border-red-500/20 p-4 rounded-xl border-2">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-red-500 rounded-lg text-white">
                    <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[10px] font-black uppercase text-red-600 tracking-widest">Citas Atrasadas</p>
                    <p className="text-2xl font-black text-red-700">{overdueCount}</p>
                </div>
            </div>
        </Card>
        <Card className="bg-blue-500/10 border-blue-500/20 p-4 rounded-xl border-2">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500 rounded-lg text-white">
                    <CalendarCheck className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[10px] font-black uppercase text-blue-600 tracking-widest">Pendientes Hoy</p>
                    <p className="text-2xl font-black text-blue-700">
                        {allVirtualAppointments.filter(a => a.date === simulationDate.toISOString().split('T')[0] && !['Realizada', 'Cancelada'].includes(a.status)).length}
                    </p>
                </div>
            </div>
        </Card>
        <Card className="bg-purple-500/10 border-purple-500/20 p-4 rounded-xl border-2">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500 rounded-lg text-white">
                    <Clock className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-[10px] font-black uppercase text-purple-600 tracking-widest">Sugerencias IA</p>
                    <p className="text-2xl font-black text-purple-700">
                        {allVirtualAppointments.filter(a => !a.isReal && !['Realizada', 'Cancelada'].includes(a.status)).length}
                    </p>
                </div>
            </div>
        </Card>
      </div>

      <PageHeader
        title="Gestión de Citas y Agenda"
        description="Coordinación integral de controles crónicos. Priorice los casos con alertas del algoritmo."
      >
        <Button onClick={handleDownload} variant="outline" size="sm" className="font-bold border-primary/20 hover:bg-primary/5">
          <Download className="mr-2 h-4 w-4" />
          Exportar
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-6">
        <Card className="border-none shadow-sm bg-muted/20 p-5 rounded-2xl">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
                <div className="relative flex-1 w-full max-w-2xl">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/60" />
                    <Input 
                        placeholder="Buscar por Nombre del Paciente o RUT..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-12 h-12 bg-background border-none shadow-sm text-base focus-visible:ring-2 focus-visible:ring-primary/20 rounded-xl"
                    />
                </div>
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full lg:w-auto">
                    <TabsList className="grid grid-cols-4 h-12 bg-background/50 p-1 rounded-xl shadow-inner w-full lg:w-[600px]">
                      <TabsTrigger value="upcoming" className="rounded-lg data-[state=active]:shadow-sm font-bold text-xs uppercase tracking-tight">Planificadas</TabsTrigger>
                      <TabsTrigger value="overdue" className="relative rounded-lg data-[state=active]:shadow-sm font-bold text-xs uppercase tracking-tight">
                        Atrasadas
                        {overdueCount > 0 && (
                            <span className="absolute top-1 right-1 flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                            </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="history" className="rounded-lg data-[state=active]:shadow-sm font-bold text-xs uppercase tracking-tight">Historial</TabsTrigger>
                      <TabsTrigger value="agenda" className="rounded-lg data-[state=active]:shadow-sm font-bold text-xs uppercase tracking-tight">
                        <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                        Agenda
                      </TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 mt-6 pt-5 border-t border-border/40">
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/70 mr-auto flex items-center gap-2">
                    <Filter className="h-3 w-3" /> Herramientas de Filtrado
                </div>

                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                                "w-full sm:w-[320px] justify-start text-left font-black text-[11px] uppercase tracking-wider h-11 bg-background border-2 border-primary/5 hover:border-primary/20 shadow-sm rounded-xl transition-all",
                                !dateRange && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-3 h-4 w-4 text-primary" />
                            {dateRange?.from ? (
                                dateRange.to ? (
                                    <span className="text-foreground">
                                        {format(dateRange.from, "d MMM", { locale: es })} -{" "}
                                        {format(dateRange.to, "d MMM, yyyy", { locale: es })}
                                    </span>
                                ) : (
                                    <span className="text-foreground">{format(dateRange.from, "d MMM, yyyy", { locale: es })}</span>
                                )
                            ) : (
                                <span className="opacity-60">Seleccionar periodo...</span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 rounded-2xl overflow-hidden border-none shadow-2xl" align="end">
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
                  <SelectTrigger className="w-full sm:w-[220px] h-11 bg-background border-2 border-primary/5 shadow-sm rounded-xl font-black text-[11px] uppercase tracking-widest">
                      <SelectValue placeholder="Especialidad..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl font-medium">
                      <SelectItem value="all">Cualquier Profesional</SelectItem>
                      <SelectItem value="MEDICO">Médicos</SelectItem>
                      <SelectItem value="ENFERMERA">Enfermeras</SelectItem>
                      <SelectItem value="NUTRICIONISTA">Nutricionistas</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={compensationFilter} onValueChange={setCompensationFilter}>
                  <SelectTrigger className="w-full sm:w-[180px] h-11 bg-background border-2 border-primary/5 shadow-sm rounded-xl font-black text-[11px] uppercase tracking-widest">
                      <SelectValue placeholder="Compensación..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl font-medium">
                      <SelectItem value="all">Todo el Estado</SelectItem>
                      <SelectItem value="uncompensated">Solo No Compensados</SelectItem>
                      <SelectItem value="compensated">Solo Compensados</SelectItem>
                  </SelectContent>
                </Select>

                {(dateRange || professionalFilter !== 'all' || searchTerm || compensationFilter !== 'all') && (
                    <Button variant="ghost" size="icon" onClick={clearFilters} className="h-11 w-11 shrink-0 hover:bg-red-50 hover:text-red-600 transition-colors rounded-xl">
                        <FilterX className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </Card>

        {activeTab === 'agenda' ? (
            <Card className="shadow-2xl border-none overflow-hidden rounded-2xl bg-card/50 backdrop-blur-sm p-6">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex flex-col gap-1">
                        <h3 className="text-xl font-black uppercase tracking-tighter flex items-center gap-3">
                            <CalendarIcon className="h-6 w-6 text-primary" />
                            Vista de Agenda Mensual
                        </h3>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest pl-9">
                            Explora y gestiona citas por calendario dinámico
                        </p>
                    </div>
                    
                    <div className="flex items-center gap-6">
                        <div className="flex items-center gap-2 bg-muted/40 p-1.5 rounded-xl border">
                            <Button variant="ghost" size="icon" onClick={prevMonth} className="h-8 w-8 rounded-lg hover:bg-background"><ChevronRight className="h-4 w-4 rotate-180" /></Button>
                            <span className="text-xs font-black uppercase tracking-widest min-w-[140px] text-center">
                                {format(currentMonth, "MMMM yyyy", { locale: es })}
                            </span>
                            <Button variant="ghost" size="icon" onClick={nextMonth} className="h-8 w-8 rounded-lg hover:bg-background"><ChevronRight className="h-4 w-4" /></Button>
                        </div>
                        <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                             <div className="flex items-center gap-1.5"><div className="size-2 rounded-full bg-primary" /> Real</div>
                             <div className="flex items-center gap-1.5"><div className="size-2 rounded-full bg-primary/30 border border-primary/50" /> Sugerencia</div>
                             <div className="flex items-center gap-1.5"><div className="size-2 rounded-full bg-red-500" /> Riesgo Alto</div>
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-7 gap-px bg-muted/40 border rounded-xl overflow-hidden shadow-inner">
                    {['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'].map((day) => (
                        <div key={day} className="bg-muted/10 py-3 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground border-b">{day}</div>
                    ))}
                    {(() => {
                        const monthStart = startOfMonth(currentMonth);
                        const monthEnd = endOfMonth(monthStart);
                        const calendarDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
                        const startDayOfWeek = getDay(monthStart);
                        
                        const padding = Array.from({ length: startDayOfWeek }).map((_, i) => (
                            <div key={`pad-${i}`} className="bg-muted/5 h-40 border-r border-b opacity-40 shrink-0" />
                        ));

                        const dayElements = calendarDays.map((day) => {
                            const dateStr = format(day, "yyyy-MM-dd");
                            const dayAppointments = allVirtualAppointments.filter(a => a.date === dateStr);
                            const isToday = isSameDay(day, simulationDate);

                            return (
                                <div key={dateStr} className={cn(
                                    "bg-background min-h-[160px] p-3 border-r border-b transition-colors hover:bg-primary/[0.02] group relative",
                                    isToday && "bg-primary/5 ring-2 ring-primary/20 ring-inset z-10"
                                )}>
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex flex-col">
                                            <span className={cn(
                                                "text-xs font-black p-1.5 rounded-lg w-8 h-8 flex items-center justify-center transition-all",
                                                isToday ? "bg-primary text-white shadow-lg shadow-primary/30 scale-110" : "text-muted-foreground group-hover:text-foreground"
                                            )}>
                                                {format(day, "d")}
                                            </span>
                                        </div>
                                        {dayAppointments.length > 0 && (
                                            <Badge variant="outline" className="text-[9px] font-bold py-0 h-5 border-primary/20 bg-background/50">
                                                {dayAppointments.length}
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="space-y-1.5 overflow-y-auto max-h-[100px] pr-1 pb-1 custom-scrollbar">
                                        {dayAppointments.slice(0, 4).map(appt => (
                                            <div 
                                                key={appt.id} 
                                                onClick={() => setSelectedSlot(appt)}
                                                className={cn(
                                                    "text-[9px] p-1.5 rounded-md border-l-4 truncate cursor-pointer transition-all hover:translate-x-1 shadow-sm",
                                                    appt.isReal ? "bg-primary/5 border-primary font-bold" : "bg-muted/30 border-muted-foreground/30 text-muted-foreground",
                                                    appt.riskLevel === 'Alto' && "border-red-500 bg-red-50 text-red-700"
                                                )}
                                            >
                                                <span className="opacity-60 tabular-nums">{appt.time || 'Sug.'}</span> {appt.patientName.split(' ')[0]}
                                            </div>
                                        ))}
                                        {dayAppointments.length > 4 && (
                                            <div className="text-[8px] text-center font-bold text-muted-foreground py-1 bg-muted/20 rounded-md cursor-help border border-transparent hover:border-primary/20 transition-colors">
                                                + {dayAppointments.length - 4} más...
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        });

                        const totalCells = padding.length + dayElements.length;
                        const finalPaddingCount = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
                        const finalPadding = Array.from({ length: finalPaddingCount }).map((_, i) => (
                             <div key={`pad-end-${i}`} className="bg-muted/5 h-40 border-r border-b opacity-40 shrink-0" />
                        ));

                        return [...padding, ...dayElements, ...finalPadding];
                    })()}
                </div>
            </Card>
        ) : (
            <Card className="shadow-2xl border-none overflow-hidden rounded-2xl bg-card/50 backdrop-blur-sm">
            <CardContent className="p-0">
                <Table>
                    <TableHeader className="bg-muted/30 border-b">
                        <TableRow>
                            <TableHead className="w-[220px] font-black uppercase text-[10px] tracking-widest py-5 pl-6">Fecha Programada</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest py-5">Paciente</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest py-5">Profesional</TableHead>
                            <TableHead className="font-black uppercase text-[10px] tracking-widest text-center py-5">Estado</TableHead>
                            <TableHead className="text-right font-black uppercase text-[10px] tracking-widest py-5 pr-6">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <TableRow key={i} className="border-b/10">
                                    <TableCell className="pl-6"><Skeleton className="h-5 w-32" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-28 mx-auto" /></TableCell>
                                    <TableCell className="pr-6"><Skeleton className="h-5 w-24 ml-auto" /></TableCell>
                                </TableRow>
                            ))
                        ) : filteredAndSortedAppointments.length > 0 ? (
                            filteredAndSortedAppointments.map((appt) => {
                                const isPast = isBefore(startOfDay(parseISO(appt.date)), simulationDate);
                                const isFinalized = ['Realizada', 'Cancelada'].includes(appt.status);
                                
                                return (
                                    <TableRow key={appt.id} className="hover:bg-primary/5 transition-colors border-b last:border-0 group">
                                        <TableCell className="pl-6 py-4">
                                            <div className={cn(
                                                "font-black text-sm",
                                                isPast && !isFinalized ? "text-destructive" : "text-primary"
                                            )}>
                                                {formatDateLiteral(appt.date)}
                                            </div>
                                            <div className="flex items-center gap-2 mt-1">
                                                {appt.time ? (
                                                    <div className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                                                        <Clock className="h-3 w-3" /> {appt.time} hrs
                                                    </div>
                                                ) : (
                                                    <div className="text-[10px] text-muted-foreground/60 italic">Hora pendiente</div>
                                                )}
                                            </div>
                                            {!appt.isReal && (
                                                <div className="text-[9px] text-primary/70 uppercase font-black tracking-tighter mt-2 flex items-center gap-1.5 bg-primary/10 w-fit px-2 py-0.5 rounded-full">
                                                    <AlertCircle className="h-2.5 w-2.5"/> Sugerencia
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground shrink-0 border">
                                                    <User className="h-4 w-4" />
                                                </div>
                                                    <div className="font-black text-sm text-foreground/90 group-hover:text-primary transition-all flex items-center gap-2">
                                                        {appt.patientName}
                                                        {appt.riskLevel === 'Alto' && (
                                                            <div className="size-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.5)]" title="Riesgo Alto" />
                                                        )}
                                                        {appt.riskLevel === 'Moderado' && (
                                                            <div className="size-2 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" title="Riesgo Moderado" />
                                                        )}
                                                        {appt.riskLevel === 'Bajo' && (
                                                            <div className="size-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" title="Riesgo Bajo" />
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <div className="text-[10px] text-muted-foreground font-mono tracking-wider opacity-70">RUT: {appt.patientRut}</div>
                                                        {appt.isCompensated === false && (
                                                            <span className="text-[9px] font-black text-destructive uppercase tracking-tighter bg-destructive/10 px-1.5 rounded-sm">No Compensado</span>
                                                        )}
                                                    </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-4">
                                            <div className="flex items-center gap-2">
                                                <StethoscopeIcon className="h-3.5 w-3.5 text-muted-foreground opacity-40" />
                                                <span className="font-bold text-xs text-muted-foreground uppercase tracking-tight">{appt.professional}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center py-4">
                                            <Badge variant={statusVariantMap[appt.status]} className="font-black text-[10px] uppercase px-3 py-1 rounded-lg">
                                                {statusLabelMap[appt.status]}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right pr-6 py-4 space-x-2">
                                            <Button variant="outline" size="sm" onClick={() => setSelectedSlot(appt)} className="font-black text-[10px] h-8 rounded-lg uppercase tracking-tight border-2">
                                                <CalendarCheck className="mr-2 h-3.5 w-3.5" />
                                                Gestionar
                                            </Button>
                                            <Button variant="ghost" size="icon" asChild title="Ver Perfil" className="h-8 w-8 rounded-lg hover:bg-primary hover:text-white transition-all">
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
                                <TableCell colSpan={5} className="h-80 text-center text-muted-foreground">
                                    <div className="flex flex-col items-center gap-5">
                                        <div className="p-6 bg-muted/50 rounded-full border-2 border-dashed">
                                            <CalendarIcon className="h-12 w-12 opacity-20" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="font-black text-lg text-foreground/80 uppercase tracking-tighter">Sin registros encontrados</p>
                                            <p className="text-sm">Ajuste los filtros o cambie de sección para ver otros controles.</p>
                                        </div>
                                        {(searchTerm || dateRange || professionalFilter !== 'all') && (
                                            <Button variant="link" onClick={clearFilters} className="text-primary font-black uppercase text-xs tracking-widest underline-offset-8">Limpiar filtros de búsqueda</Button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      )}
      </div>

      <ScheduleDialog 
        isOpen={!!selectedSlot}
        onOpenChange={(open) => !open && setSelectedSlot(null)}
        appointment={selectedSlot}
      />
    </>
  );
}
