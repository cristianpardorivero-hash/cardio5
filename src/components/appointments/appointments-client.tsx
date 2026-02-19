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
import { format, startOfDay, isBefore, isAfter, parseISO } from "date-fns";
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
  const [searchTerm, setSearchTerm] = React.useState("");
  const [professionalFilter, setProfessionalFilter] = React.useState("all");
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = React.useState<VirtualAppointment | null>(null);

  // Fecha de referencia "Hoy" para la lógica de la agenda
  const simulationDate = startOfDay(new Date(2026, 1, 18));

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
      setDateRange(undefined);
  };

  const overdueCount = allVirtualAppointments.filter(a => isBefore(parseISO(a.date), simulationDate) && !['Realizada', 'Cancelada'].includes(a.status)).length;

  const isLoading = loadingPatients || loadingReal;

  return (
    <>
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
                    <TabsList className="grid grid-cols-3 h-12 bg-background/50 p-1 rounded-xl shadow-inner w-full lg:w-[480px]">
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

                {(dateRange || professionalFilter !== 'all' || searchTerm) && (
                    <Button variant="ghost" size="icon" onClick={clearFilters} className="h-11 w-11 shrink-0 hover:bg-red-50 hover:text-red-600 transition-colors rounded-xl">
                        <FilterX className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </Card>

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
                                                <div>
                                                    <div className="font-black text-sm text-foreground/90 group-hover:text-primary transition-colors">{appt.patientName}</div>
                                                    <div className="text-[10px] text-muted-foreground font-mono tracking-wider opacity-70">RUT: {appt.patientRut}</div>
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
      </div>

      <ScheduleDialog 
        isOpen={!!selectedSlot}
        onOpenChange={(open) => !open && setSelectedSlot(null)}
        appointment={selectedSlot}
      />
    </>
  );
}
