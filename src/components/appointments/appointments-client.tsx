
"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import { usePatientsContext } from "@/contexts/patients-context";
import type { Patient } from "@/lib/types";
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
import { ChevronRight, Download, Calendar as CalendarIcon, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import type { DateRange } from "react-day-picker";

type VirtualAppointment = {
    id: string;
    patientId: string;
    patientName: string;
    patientRut: string;
    professional: string;
    date: string;
    status: 'Programada' | 'Atrasada' | 'Realizada';
};

const statusVariantMap: Record<VirtualAppointment['status'], "default" | "secondary" | "destructive" | "outline"> = {
    'Programada': 'default',
    'Atrasada': 'destructive',
    'Realizada': 'outline',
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

function AppointmentsTable({ appointments, isLoading }: { appointments: VirtualAppointment[], isLoading: boolean }) {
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
                    <TableCell colSpan={5} className="h-48 text-center text-muted-foreground bg-muted/5">
                        <div className="flex flex-col items-center gap-2">
                            <CalendarIcon className="h-10 w-10 opacity-20" />
                            <p>No se encontraron citas que coincidan con los filtros seleccionados.</p>
                        </div>
                    </TableCell>
                </TableRow>
            </TableBody>
        )
    }

    return (
        <TableBody>
            {appointments.map((appt) => (
                <TableRow key={appt.id}>
                    <TableCell>
                        <div className="font-medium">{formatDateLiteral(appt.date)}</div>
                    </TableCell>
                    <TableCell>
                        <div className="font-medium">{appt.patientName}</div>
                        <div className="text-xs text-muted-foreground">RUT: {appt.patientRut}</div>
                    </TableCell>
                    <TableCell>
                        <Badge variant="outline" className="font-bold">{appt.professional}</Badge>
                    </TableCell>
                    <TableCell>
                        <Badge variant={statusVariantMap[appt.status]}>{appt.status}</Badge>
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
            ))}
        </TableBody>
    )
}

export function AppointmentsClient() {
  const { patients, loading: loadingPatients } = usePatientsContext();
  const [activeTab, setActiveTab] = React.useState("upcoming");
  const [professionalFilter, setProfessionalFilter] = React.useState("all");
  const [date, setDate] = React.useState<DateRange | undefined>(undefined);

  // Fecha de simulación del sistema
  const simulationDate = startOfDay(new Date(2026, 1, 18));

  // Generar lista virtual de citas basadas en nextControls de pacientes activos
  const allVirtualAppointments = React.useMemo(() => {
    const list: VirtualAppointment[] = [];
    
    patients.filter(p => p.status !== 'Inactivo').forEach(p => {
        const nc = p.nextControls;
        if (!nc) return;

        if (nc.medico) {
            const dateObj = startOfDay(parseISO(nc.medico));
            list.push({
                id: `${p.id}-medico`,
                patientId: p.id,
                patientName: p.nombre,
                patientRut: p.id,
                professional: "Médico",
                date: nc.medico,
                status: isBefore(dateObj, simulationDate) ? 'Atrasada' : 'Programada'
            });
        }
        if (nc.enfermera) {
            const dateObj = startOfDay(parseISO(nc.enfermera));
            list.push({
                id: `${p.id}-enfermera`,
                patientId: p.id,
                patientName: p.nombre,
                patientRut: p.id,
                professional: "Enfermera",
                date: nc.enfermera,
                status: isBefore(dateObj, simulationDate) ? 'Atrasada' : 'Programada'
            });
        }
        if (nc.nutricionista) {
            const dateObj = startOfDay(parseISO(nc.nutricionista));
            list.push({
                id: `${p.id}-nutricionista`,
                patientId: p.id,
                patientName: p.nombre,
                patientRut: p.id,
                professional: "Nutricionista",
                date: nc.nutricionista,
                status: isBefore(dateObj, simulationDate) ? 'Atrasada' : 'Programada'
            });
        }
    });

    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [patients, simulationDate]);

  const filteredAppointments = React.useMemo(() => {
    return allVirtualAppointments.filter(appt => {
        // Filtro por Tab
        if (activeTab === 'upcoming' && appt.status !== 'Programada') return false;
        if (activeTab === 'overdue' && appt.status !== 'Atrasada') return false;
        if (activeTab === 'history' && appt.status !== 'Realizada') return false;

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
    if (filteredAppointments.length === 0) {
        alert("No hay datos para exportar con los filtros seleccionados.");
        return;
    }

    const worksheetData = filteredAppointments.map(appt => ({
        "Fecha Programada": appt.date,
        "Paciente": appt.patientName,
        "RUT": appt.patientRut,
        "Profesional": appt.professional,
        "Estado": appt.status,
    }));

    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Citas");
    XLSX.writeFile(workbook, `Reporte_Citas_${activeTab}.xlsx`);
  };

  return (
    <>
      <PageHeader
        title="Gestión de Citas"
        description="Basado en la alternancia de controles (Médico/Enfermera) del programa PSCV."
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
                  <TabsTrigger value="upcoming">Próximas</TabsTrigger>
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
                      <SelectItem value="MÉDICO">Médicos</SelectItem>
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
                            <TableHead><span className="sr-only">Acciones</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <AppointmentsTable appointments={filteredAppointments} isLoading={loadingPatients} />
                </Table>
            </CardContent>
        </Card>
      </div>
    </>
  );
}
