
"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import type { Patient } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { aggregateRemPData, ageGroups, type RemPData } from "@/lib/rem-p-aggregator";
import { ScrollArea } from "../ui/scroll-area";
import { Button } from "../ui/button";
import { Download } from "lucide-react";

type RemPClientProps = {
  patients: Patient[];
};

const renderCell = (data: { hombres: number; mujeres: number }) => (
  <>
    <TableCell className="text-center font-bold">{data.hombres + data.mujeres}</TableCell>
    <TableCell className="text-center">{data.hombres}</TableCell>
    <TableCell className="text-center">{data.mujeres}</TableCell>
  </>
);

const renderSection = (title: string, data: RemPData['sections'][string]) => {
    // Define the group headers that should not be rendered as data rows.
    const groupHeaders = [
        "Clasificación del Riesgo Cardiovascular",
        "Personas bajo control según patología y factores de riesgo (existencia)",
        "Enfermedad renal crónica (etapas 1 a 5)",
        "Personas Bajo Control por Hipertensión",
        "Personas Bajo Control por Diabetes Mellitus",
        "Personas con RCV alto",
        "Personas bajo control con antecedentes enfermedad cardiovascular (ECV), excepto IAM y ACV",
        "Personas bajo control con antecedentes de Infarto agudo al miocardio (IAM)",
        "Personas bajo control con Antecedentes de Ataque Cerebrovascular (ACV)",
        "PERSONAS CON DIABETES EN PSCV",
        "Con *evaluación vigente del pie según pauta de estimación del riesgo de ulceración en personas con diabetes",
        "Con úlceras activas de pie diabético tratadas con curación",
        "PERSONAS CON HIPERTENSION EN PSCV",
        "TODAS LAS PERSONAS EN PSCV",
        "Enfermedad Renal Crónica (ERC)",
    ];
    
    return (
        <>
            <TableRow className="bg-secondary hover:bg-secondary">
                <TableCell colSpan={ageGroups.length * 3 + 4} className="font-bold text-secondary-foreground">
                {title}
                </TableCell>
            </TableRow>
            {Object.entries(data).map(([concept, values]) => {
                // If the concept is a group header, render it as a header row.
                if (groupHeaders.includes(concept)) {
                    return (
                        <TableRow key={concept} className="bg-muted/20 hover:bg-muted/20">
                            <TableCell colSpan={ageGroups.length * 3 + 4} className="pl-6 font-semibold italic text-muted-foreground">
                                {concept}
                            </TableCell>
                        </TableRow>
                    );
                }
            
                // Otherwise, render it as a data row.
                return (
                  <TableRow key={concept}>
                      <TableCell className="font-medium sticky left-0 bg-background/95 z-10">{concept}</TableCell>
                       {renderCell(values.total)}
                      {ageGroups.map(ageGroup => (
                          <React.Fragment key={ageGroup}>
                              {renderCell(values.byAge[ageGroup] || { hombres: 0, mujeres: 0 })}
                          </React.Fragment>
                      ))}
                  </TableRow>
                )
            })}
        </>
    )
};


export function RemPClient({ patients }: RemPClientProps) {
  const reportData = React.useMemo(() => aggregateRemPData(patients), [patients]);

  const handleDownload = () => {
    const header1 = ["Concepto", "Total", "", "", ...ageGroups.flatMap(age => [age, "", ""])];
    const header2 = ["", "Ambos", "Hombres", "Mujeres", ...ageGroups.flatMap(() => ["Ambos", "Hombres", "Mujeres"])];
    
    const dataToExport: (string | number)[][] = [header1, header2];

    const processSectionForExport = (sectionTitle: string, sectionData: RemPData['sections'][string]) => {
        dataToExport.push([sectionTitle]);
        Object.entries(sectionData).forEach(([concept, values]) => {
            const row = [
              concept,
              values.total.hombres + values.total.mujeres,
              values.total.hombres,
              values.total.mujeres,
              ...ageGroups.flatMap(age => {
                const ageData = values.byAge[age] || { hombres: 0, mujeres: 0 };
                return [ageData.hombres + ageData.mujeres, ageData.hombres, ageData.mujeres];
              })
            ];
            dataToExport.push(row);
        });
    };
    
    processSectionForExport("SECCIÓN A: PROGRAMA SALUD CARDIOVASCULAR (PSCV)", reportData.sections.A);
    processSectionForExport("SECCIÓN B: METAS DE COMPENSACIÓN", reportData.sections.B);
    processSectionForExport("SECCIÓN C: VARIABLES DE SEGUIMIENTO DEL PSCV AL CORTE", reportData.sections.C);


    const worksheet = XLSX.utils.aoa_to_sheet(dataToExport);

    const colWidths = header2.map((_, i) => ({ wch: i === 0 ? 60 : 10 }));
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Reporte REM-P");
    XLSX.writeFile(workbook, "reporte_rem_p.xlsx");
  };

  return (
    <>
      <PageHeader
        title="Reporte REM-P"
        description="Programa Salud Cardiovascular (PSCV) según estructura MINSAL."
      >
        <Button onClick={handleDownload}>
          <Download className="mr-2 h-4 w-4" />
          Descargar Excel
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="w-full whitespace-nowrap" style={{ height: "calc(100vh - 220px)" }}>
            <Table className="w-full">
              <TableHeader>
                <TableRow>
                  <TableHead rowSpan={2} className="sticky left-0 bg-background/95 z-20 min-w-[400px]">Concepto</TableHead>
                  <TableHead colSpan={3} className="text-center border-l">Total</TableHead>
                  {ageGroups.map((ageGroup) => (
                    <TableHead key={ageGroup} colSpan={3} className="text-center border-l">
                      {ageGroup}
                    </TableHead>
                  ))}
                </TableRow>
                <TableRow>
                  <TableHead className="text-center border-l">Ambos</TableHead>
                  <TableHead className="text-center">Hombres</TableHead>
                  <TableHead className="text-center">Mujeres</TableHead>
                   {ageGroups.map((ageGroup) => (
                        <React.Fragment key={`${ageGroup}-sub`}>
                            <TableHead className="text-center border-l">Ambos</TableHead>
                            <TableHead className="text-center">Hombres</TableHead>
                            <TableHead className="text-center">Mujeres</TableHead>
                        </React.Fragment>
                    ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {renderSection("SECCIÓN A: PROGRAMA SALUD CARDIOVASCULAR (PSCV)", reportData.sections.A)}
                {renderSection("SECCIÓN B: METAS DE COMPENSACIÓN", reportData.sections.B)}
                {renderSection("SECCIÓN C: VARIABLES DE SEGUIMIENTO DEL PSCV AL CORTE", reportData.sections.C)}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </>
  );
}
