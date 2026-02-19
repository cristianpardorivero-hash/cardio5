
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
import Link from "next/link";
import { Button } from "../ui/button";
import { ExternalLink, FileDown } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

type ModalType = 'dm' | 'hta' | 'ecg' | 'fondoOjo' | 'rac' | null;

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
  },
  ecg: {
    title: "Pacientes con ECG Vencido",
    description: "Electrocardiogramas con más de 12 meses de antigüedad o sin registro.",
    valueHeader: "Último ECG",
    goalHeader: "Vencimiento",
    getValue: (p: Patient) => formatDateLiteral(p.vigencias?.ecg?.lastDate),
    getGoal: (p: Patient) => formatDateLiteral(p.vigencias?.ecg?.dueDate),
  },
  fondoOjo: {
    title: "Pacientes con Fondo de Ojo Vencido",
    description: "Evaluación de fondo de ojo fuera de plazo para tamizaje de retinopatía.",
    valueHeader: "Última Eval.",
    goalHeader: "Vencimiento",
    getValue: (p: Patient) => formatDateLiteral(p.vigencias?.fondoOjo?.lastDate),
    getGoal: (p: Patient) => formatDateLiteral(p.vigencias?.fondoOjo?.dueDate),
  },
  rac: {
    title: "Pacientes con RAC Vencido",
    description: "Razón Albúmina/Creatinina (RAC) pendiente para evaluación de daño renal.",
    valueHeader: "Último RAC",
    goalHeader: "Vencimiento",
    getValue: (p: Patient) => formatDateLiteral(p.vigencias?.rac?.lastDate),
    getGoal: (p: Patient) => formatDateLiteral(p.vigencias?.rac?.dueDate),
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
        ? p.nombre?.toLowerCase().includes(searchTermLower) || p.id.includes(searchTermLower)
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
      head: [['Nombre del Paciente', 'Edad', config.valueHeader, config.goalHeader]],
      body: filteredPatients.map(p => [
        p.nombre,
        p.edadAnos,
        config.getValue(p),
        config.getGoal(p)
      ]),
      headStyles: { fillColor: [0, 191, 255] }
    });

    doc.save(`pacientes_${type}_atrasados.pdf`);
  };

  if (!config) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{config.title}</DialogTitle>
          <DialogDescription>{config.description}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4">
            <Input
                id="searchTerm"
                placeholder="Buscar por Nombre o RUT..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1"
            />
            <Button onClick={handleDownloadPdf} variant="outline" size="icon" disabled={filteredPatients.length === 0}>
                <FileDown className="h-4 w-4" />
                <span className="sr-only">Descargar PDF</span>
            </Button>
        </div>

        <div className="flex-1 min-h-0 border rounded-lg">
          <ScrollArea className="h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-secondary z-10">
                <TableRow>
                  <TableHead className="text-secondary-foreground">Nombre del Paciente</TableHead>
                  <TableHead className="text-center w-24 text-secondary-foreground">Edad</TableHead>
                  <TableHead className="text-center w-36 text-secondary-foreground">{config.valueHeader}</TableHead>
                  <TableHead className="text-center w-36 text-secondary-foreground">{config.goalHeader}</TableHead>
                  <TableHead className="text-right w-20 text-secondary-foreground">Historial</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPatients.length > 0 ? (
                  filteredPatients.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.nombre}</TableCell>
                      <TableCell className="text-center">{p.edadAnos}</TableCell>
                      <TableCell className="text-center font-bold">
                        {config.getValue(p)}
                      </TableCell>
                       <TableCell className="text-center">
                        {config.getGoal(p)}
                      </TableCell>
                      <TableCell className="text-right">
                         <Button variant="ghost" size="icon" asChild title="Ver Ficha Completa">
                           <Link href={`/patients/${p.id}`} target="_blank">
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
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No hay pacientes que coincidan con los filtros.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
