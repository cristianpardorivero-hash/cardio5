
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
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { Button } from "../ui/button";
import { ExternalLink, FileDown } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type ModalType = 'dm' | 'ht';

type UncompensatedPatientsModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  patients: Patient[];
  type: ModalType;
};

function LabeledInput({
  id,
  label,
  ...props
}: React.ComponentProps<typeof Input> & { id: string; label: string }) {
  return (
    <div className="grid w-full items-center gap-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input id={id} {...props} />
    </div>
  );
}

const MODAL_CONFIGS = {
  dm: {
    title: "Pacientes Diabéticos No Compensados",
    description: "Lista de pacientes que no cumplen las metas de hemoglobina glicosilada (HbA1c), según su última atención.",
    valueHeader: "HbA1c (%)",
    getValue: (p: Patient) => p.resultadoHemoglobinaGlicosilada?.toFixed(1),
  },
  ht: {
    title: "Pacientes Hipertensos No Compensados",
    description: "Lista de pacientes que no cumplen las metas de presión arterial, según su última atención.",
    valueHeader: "P.A. (mmHg)",
    getValue: (p: Patient) => p.presionSistolica && p.presionDiastolica ? `${p.presionSistolica}/${p.presionDiastolica}` : 'N/A',
  }
};


export function UncompensatedPatientsModal({
  isOpen,
  onOpenChange,
  patients,
  type,
}: UncompensatedPatientsModalProps) {
  const [minAge, setMinAge] = React.useState("");
  const [maxAge, setMaxAge] = React.useState("");
  const [minHba1c, setMinHba1c] = React.useState("");
  const [maxHba1c, setMaxHba1c] = React.useState("");
  const [searchTerm, setSearchTerm] = React.useState("");
  const [minSystolic, setMinSystolic] = React.useState("");
  const [maxSystolic, setMaxSystolic] = React.useState("");
  const [minDiastolic, setMinDiastolic] = React.useState("");
  const [maxDiastolic, setMaxDiastolic] = React.useState("");

  const config = MODAL_CONFIGS[type];

  React.useEffect(() => {
    if (!isOpen) {
      // Reset filters when modal is closed
      setMinAge("");
      setMaxAge("");
      setMinHba1c("");
      setMaxHba1c("");
      setSearchTerm("");
      setMinSystolic("");
      setMaxSystolic("");
      setMinDiastolic("");
      setMaxDiastolic("");
    }
  }, [isOpen]);

  const filteredPatients = React.useMemo(() => {
    return patients.filter((p) => {
      const age = p.edadAnos ?? 0;
      const hba1c = p.resultadoHemoglobinaGlicosilada ?? 0;
      const systolic = p.presionSistolica ?? 0;
      const diastolic = p.presionDiastolica ?? 0;

      const minAgeNum = minAge ? parseFloat(minAge) : -Infinity;
      const maxAgeNum = maxAge ? parseFloat(maxAge) : Infinity;
      const searchTermLower = searchTerm.toLowerCase();
      
      const ageMatch = age >= minAgeNum && age <= maxAgeNum;
      
      const searchMatch = searchTerm
        ? p.nombre?.toLowerCase().includes(searchTermLower) || p.id.includes(searchTermLower)
        : true;
      
      let typeSpecificMatch = true;

      if (type === 'dm') {
        const minHba1cNum = minHba1c ? parseFloat(minHba1c) : -Infinity;
        const maxHba1cNum = maxHba1c ? parseFloat(maxHba1c) : Infinity;
        typeSpecificMatch = hba1c >= minHba1cNum && hba1c <= maxHba1cNum;
      } else if (type === 'ht') {
        const minSysNum = minSystolic ? parseFloat(minSystolic) : -Infinity;
        const maxSysNum = maxSystolic ? parseFloat(maxSystolic) : Infinity;
        const minDiaNum = minDiastolic ? parseFloat(minDiastolic) : -Infinity;
        const maxDiaNum = maxDiastolic ? parseFloat(maxDiastolic) : Infinity;
        const systolicMatch = systolic >= minSysNum && systolic <= maxSysNum;
        const diastolicMatch = diastolic >= minDiaNum && diastolic <= maxDiaNum;
        typeSpecificMatch = systolicMatch && diastolicMatch;
      }

      return ageMatch && searchMatch && typeSpecificMatch;
    });
  }, [
    patients, 
    minAge, maxAge, 
    minHba1c, maxHba1c, 
    minSystolic, maxSystolic, 
    minDiastolic, maxDiastolic,
    searchTerm, 
    type
  ]);
  
  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    
    doc.text(config.title, 14, 16);
    doc.setFontSize(10);
    doc.text(`Total de pacientes: ${filteredPatients.length}`, 14, 22);

    autoTable(doc, {
      startY: 28,
      head: [['Nombre del Paciente', 'Edad', config.valueHeader]],
      body: filteredPatients.map(p => [
        p.nombre,
        p.edadAnos,
        config.getValue(p),
      ]),
      headStyles: { fillColor: [38, 128, 235] }
    });

    doc.save("pacientes_no_compensados.pdf");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{config.title}</DialogTitle>
          <DialogDescription>{config.description}</DialogDescription>
        </DialogHeader>

        <div className="p-4 border bg-blue-50 border-blue-200 rounded-lg grid grid-cols-1 md:grid-cols-10 gap-x-4 gap-y-4 items-end">
            <div className="md:col-span-3">
              <LabeledInput
                  id="searchTerm"
                  label="Buscar por Nombre o RUT"
                  placeholder="Ej: Juan Pérez o 12345678"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
                <LabeledInput
                    id="minAge"
                    label="Edad Mínima"
                    type="number"
                    placeholder="Ej: 50"
                    value={minAge}
                    onChange={(e) => setMinAge(e.target.value)}
                />
            </div>
            <div className="md:col-span-2">
                 <LabeledInput
                    id="maxAge"
                    label="Edad Máxima"
                    type="number"
                    placeholder="Ej: 80"
                    value={maxAge}
                    onChange={(e) => setMaxAge(e.target.value)}
                />
            </div>
             {type === 'dm' ? (
              <>
                <div className="md:col-span-1">
                    <LabeledInput
                        id="minHba1c"
                        label="HbA1c Mín."
                        type="number"
                        placeholder="7.0"
                        step="0.1"
                        value={minHba1c}
                        onChange={(e) => setMinHba1c(e.target.value)}
                    />
                </div>
                <div className="md:col-span-1">
                    <LabeledInput
                        id="maxHba1c"
                        label="HbA1c Máx."
                        type="number"
                        placeholder="12.0"
                        step="0.1"
                        value={maxHba1c}
                        onChange={(e) => setMaxHba1c(e.target.value)}
                    />
                </div>
              </>
            ) : (
              <>
                <div className="md:col-span-1">
                  <LabeledInput id="minSystolic" label="P.A.S. Mín." type="number" placeholder="140" value={minSystolic} onChange={(e) => setMinSystolic(e.target.value)} />
                </div>
                <div className="md:col-span-1">
                  <LabeledInput id="maxSystolic" label="P.A.S. Máx." type="number" placeholder="180" value={maxSystolic} onChange={(e) => setMaxSystolic(e.target.value)} />
                </div>
                <div className="md:col-span-1">
                  <LabeledInput id="minDiastolic" label="P.A.D. Mín." type="number" placeholder="90" value={minDiastolic} onChange={(e) => setMinDiastolic(e.target.value)} />
                </div>
                <div className="md:col-span-1">
                  <LabeledInput id="maxDiastolic" label="P.A.D. Máx." type="number" placeholder="110" value={maxDiastolic} onChange={(e) => setMaxDiastolic(e.target.value)} />
                </div>
              </>
            )}
            <div className="md:col-start-10 md:col-span-1 flex justify-end">
                 <Button onClick={handleDownloadPdf} variant="outline" size="icon" disabled={filteredPatients.length === 0}>
                    <FileDown className="h-4 w-4" />
                    <span className="sr-only">Descargar PDF</span>
                </Button>
            </div>
        </div>

        <div className="flex-1 min-h-0 border rounded-lg">
          <ScrollArea className="h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-secondary z-10">
                <TableRow>
                  <TableHead className="text-secondary-foreground">Nombre del Paciente</TableHead>
                  <TableHead className="text-center w-24 text-secondary-foreground">Edad</TableHead>
                  <TableHead className="text-center w-36 text-secondary-foreground">{config.valueHeader}</TableHead>
                  <TableHead className="text-right w-20 text-secondary-foreground">Historial</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPatients.length > 0 ? (
                  filteredPatients.map((p) => (
                    <TableRow key={p.docId}>
                      <TableCell className="font-medium">{p.nombre}</TableCell>
                      <TableCell className="text-center">{p.edadAnos}</TableCell>
                      <TableCell className="text-center font-bold">
                        {config.getValue(p)}
                      </TableCell>
                      <TableCell className="text-right">
                         <Button variant="ghost" size="icon" asChild>
                           <Link href={`/patients/${p.id}`} target="_blank">
                             <ExternalLink className="h-4 w-4" />
                           </Link>
                         </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={4}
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
