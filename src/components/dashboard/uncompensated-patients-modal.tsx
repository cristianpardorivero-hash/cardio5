
"use client";

import * as React from "react";
import type { Patient } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "../ui/button";
import { ExternalLink, FileDown } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { encodeUrlPii } from "@/lib/obfuscator";

type ModalType = 'dm' | 'hta' | 'ecg' | 'fondoOjo' | 'rac' | 'podologia' | 'churn' | 'ai-churn' | null;

type UncompensatedPatientsModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  patients: Patient[];
  type: ModalType;
};

const formatDateLiteral = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        return date.toLocaleDateString('es-CL');
    } catch {
        return dateStr;
    }
};

const MODAL_CONFIGS = {
  dm: {
    title: "Pacientes Diabéticos No Compensados",
    description: "Lista de pacientes que no cumplen la meta de hemoglobina glicosilada (HbA1c).",
    valueHeader: "HbA1c (%)",
    goalHeader: "Meta",
    getValue: (p: Patient) => p.compensationDM2?.value?.toFixed(1) ?? 'N/A',
    getGoal: (p: Patient) => p.compensationDM2?.goal ?? 'N/A',
    getDate: (p: Patient) => p.compensationDM2?.date ? formatDateLiteral(p.compensationDM2.date) : 'N/A',
  },
  hta: {
    title: "Pacientes Hipertensos No Compensados",
    description: "Lista de pacientes que no cumplen la meta de presión arterial.",
    valueHeader: "P.A. (mmHg)",
    goalHeader: "Meta P.A.",
    getValue: (p: Patient) => {
      const hta = p.compensationHTA;
      if (!hta || hta.value == null) return 'N/A';
      return hta.value2 ? `${hta.value}/${hta.value2}` : `${hta.value} (Sist.)`;
    },
    getGoal: (p: Patient) => p.compensationHTA?.goal ?? 'N/A',
    getDate: (p: Patient) => p.compensationHTA?.date ? formatDateLiteral(p.compensationHTA.date) : 'N/A',
  },
  ecg: {
    title: "Pacientes con ECG Vencido",
    description: "Electrocardiogramas con más de 12 meses de antigüedad o sin registro.",
    valueHeader: "Último ECG",
    goalHeader: "Vencimiento",
    getValue: (p: Patient) => formatDateLiteral(p.vigencias?.ecg?.lastDate),
    getGoal: (p: Patient) => formatDateLiteral(p.vigencias?.ecg?.dueDate),
    getDate: (p: Patient) => formatDateLiteral(p.vigencias?.ecg?.lastDate),
  },
  fondoOjo: {
    title: "Pacientes con Fondo de Ojo Vencido",
    description: "Evaluación de fondo de ojo fuera de plazo para tamizaje de retinopatía.",
    valueHeader: "Última Eval.",
    goalHeader: "Vencimiento",
    getValue: (p: Patient) => formatDateLiteral(p.vigencias?.fondoOjo?.lastDate),
    getGoal: (p: Patient) => formatDateLiteral(p.vigencias?.fondoOjo?.dueDate),
    getDate: (p: Patient) => formatDateLiteral(p.vigencias?.fondoOjo?.lastDate),
  },
  rac: {
    title: "Pacientes con RAC Vencido",
    description: "Razón Albúmina/Creatinina (RAC) pendiente para evaluación de daño renal.",
    valueHeader: "Último RAC",
    goalHeader: "Vencimiento",
    getValue: (p: Patient) => formatDateLiteral(p.vigencias?.rac?.lastDate),
    getGoal: (p: Patient) => formatDateLiteral(p.vigencias?.rac?.dueDate),
    getDate: (p: Patient) => formatDateLiteral(p.vigencias?.rac?.lastDate),
  },
  podologia: {
    title: "Pacientes con Podología Vencida",
    description: "Evaluación podológica fuera de plazo (mayor a 12 meses) para pacientes diabéticos.",
    valueHeader: "Condición",
    goalHeader: "Meta",
    getValue: () => "Sin atención >12m",
    getGoal: () => "Anual",
    getDate: () => "N/A",
  },
  churn: {
    title: "Pacientes en Abandono Médico (Desertores)",
    description: "Pacientes con riesgo de abandono de tratamiento sin registro clínico en más de 365 días.",
    valueHeader: "Días sin control",
    goalHeader: "Estado",
    getValue: (p: Patient) => {
        const d = p.lastEncounterDate ? new Date(p.lastEncounterDate) : null;
        if (!d) return '> 365 días';
        const diff = Math.floor((new Date('2024-06-01').getTime() - d.getTime()) / (1000 * 3600 * 24));
        return `${diff} días`;
    },
    getGoal: () => "Abandono",
    getDate: (p: Patient) => formatDateLiteral(p.lastEncounterDate),
  },
  'ai-churn': {
    title: "Predictiva: Fuga Inminente (IA)",
    description: "Pacientes que, por su irregularidad en asistencia (promedios de brecha crónicos), arrojan +80% de riesgo inminente de deserción.",
    valueHeader: "Última Cita",
    goalHeader: "Riesgo Fuga",
    getValue: (p: Patient) => formatDateLiteral(p.lastEncounterDate),
    getGoal: () => "Crítico IA",
    getDate: (p: Patient) => formatDateLiteral(p.lastEncounterDate),
  }
};


export function UncompensatedPatientsModal({
  isOpen,
  onOpenChange,
  patients,
  type,
}: UncompensatedPatientsModalProps) {
  const [searchTerm, setSearchTerm] = React.useState("");

  const config = type ? MODAL_CONFIGS[type] : null;

  React.useEffect(() => {
    if (!isOpen) {
      setSearchTerm("");
    }
  }, [isOpen]);

  const filteredPatients = React.useMemo(() => {
    return patients.filter((p) => {
      const searchTermLower = searchTerm.toLowerCase();
      return searchTerm
        ? p.nombre?.toLowerCase().includes(searchTermLower) || 
          p.id.toLowerCase().includes(searchTermLower) ||
          p.rut?.toLowerCase().includes(searchTermLower)
        : true;
    });
  }, [patients, searchTerm]);
  
  const handleDownloadPdf = () => {
    if (!config) return;
    const doc = new jsPDF();
    
    doc.text(config.title, 14, 16);
    doc.setFontSize(10);
    doc.text(`Total de pacientes: ${filteredPatients.length}`, 14, 22);

    autoTable(doc, {
      startY: 28,
      head: [['Nombre del Paciente', 'Edad', 'Fecha', config.valueHeader, config.goalHeader, 'Diagnósticos']],
      body: (filteredPatients.map(p => [
        p.nombre,
        p.edadAnos,
        config.getDate(p),
        config.getValue(p),
        config.getGoal(p),
        p.comorbidities?.join(", ") ?? ""
      ]) as any[]),
      headStyles: { fillColor: [0, 191, 255] }
    });

    doc.save(`pacientes_${type}_atrasados.pdf`);
  };

  if (!config) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[85vh] flex flex-col p-0 overflow-hidden">
        <div className="p-6 pb-2">
            <DialogHeader>
              <DialogTitle>{config.title}</DialogTitle>
              <DialogDescription>{config.description}</DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-4 mt-4">
                <Input
                    id="searchTerm"
                    placeholder="Buscar por Nombre o RUT..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1"
                />
                <Button onClick={handleDownloadPdf} variant="outline" size="sm" className="gap-2" disabled={filteredPatients.length === 0}>
                    <FileDown className="h-4 w-4" />
                    Exportar Nómina
                </Button>
            </div>
        </div>

        <div className="flex-1 min-h-0 border-t">
          <ScrollArea className="h-full w-full">
            <div className="p-6 pt-0">
                <Table>
                  <TableHeader className="sticky top-0 bg-background z-20 shadow-sm">
                    <TableRow>
                      <TableHead className="font-bold">Paciente</TableHead>
                      <TableHead className="text-center w-20 font-bold">Edad</TableHead>
                      <TableHead className="text-center w-28 font-bold">Fecha</TableHead>
                      <TableHead className="text-center w-32 font-bold">{config.valueHeader}</TableHead>
                      <TableHead className="text-center w-32 font-bold">{config.goalHeader}</TableHead>
                      <TableHead className="font-bold">Diagnósticos</TableHead>
                      <TableHead className="text-right w-16 font-bold">Ficha</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPatients.length > 0 ? (
                      filteredPatients.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-bold">
                            <div>{p.nombre}</div>
                            <div className="text-[10px] text-muted-foreground">RUT: {p.rut}</div>
                          </TableCell>
                          <TableCell className="text-center">{p.edadAnos}</TableCell>
                          <TableCell className="text-center text-xs">
                            {config.getDate(p)}
                          </TableCell>
                          <TableCell className="text-center font-black text-destructive">
                            {config.getValue(p)}
                          </TableCell>
                           <TableCell className="text-center font-medium">
                            {config.getGoal(p)}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {p.comorbidities?.slice(0, 2).map((c, i) => (
                                <Badge key={i} variant="outline" className="text-[9px] uppercase px-1.5 border-primary/20 bg-primary/5 text-primary">
                                  {c}
                                </Badge>
                              ))}
                              {p.comorbidities && p.comorbidities.length > 2 && (
                                <span className="text-[9px] text-muted-foreground">+{p.comorbidities.length - 2}</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                             <Button variant="ghost" size="icon" asChild title="Ver Ficha Completa">
                               <Link href={`/patients/${encodeUrlPii(p.id)}`} target="_blank">
                                 <ExternalLink className="h-4 w-4" />
                                 <span className="sr-only">Ver Perfil</span>
                               </Link>
                             </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-24 text-center text-muted-foreground"
                        >
                          No hay pacientes que coincidan con los filtros.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
