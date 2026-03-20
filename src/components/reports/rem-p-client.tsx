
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
import { useAuditLogger } from "@/hooks/use-audit-logger";

type RemPClientProps = {
  patients: Patient[];
};

const renderCell = (data: { hombres: number; mujeres: number }) => (
  <>
    <TableCell className="text-center font-bold border-l bg-muted/5">{data.hombres + data.mujeres}</TableCell>
    <TableCell className="text-center border-l">{data.hombres}</TableCell>
    <TableCell className="text-center border-l">{data.mujeres}</TableCell>
  </>
);

const renderSection = (title: string, data: Record<string, any>) => {
    // Títulos que se renderizan como separadores visuales sin datos
    const groupHeaders = [
        "Clasificación del Riesgo Cardiovascular",
        "Variables de Seguimiento al Corte"
    ];
    
    return (
        <>
            <TableRow className="bg-primary/10 hover:bg-primary/15">
                <TableCell colSpan={ageGroups.length * 3 + 4} className="font-black text-primary uppercase tracking-wider py-4 pl-4 border-y-2 border-primary/20">
                    {title}
                </TableCell>
            </TableRow>
            {Object.entries(data).map(([concept, values]) => {
                if (groupHeaders.includes(concept)) {
                    return (
                        <TableRow key={concept} className="bg-muted/30 hover:bg-muted/30 border-y">
                            <TableCell colSpan={ageGroups.length * 3 + 4} className="pl-8 font-bold italic text-muted-foreground py-2 uppercase text-[11px] tracking-widest">
                                {concept}
                            </TableCell>
                        </TableRow>
                    );
                }
            
                return (
                  <TableRow key={concept} className="hover:bg-accent/5">
                      <TableCell className="font-bold sticky left-0 bg-background/95 z-10 border-r min-w-[300px] shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                        {concept}
                      </TableCell>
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
  const { logAction } = useAuditLogger();
  const reportData = React.useMemo(() => aggregateRemPData(patients), [patients]);

  const handleDownload = () => {
    const header1 = ["Concepto", "Total", "", "", ...ageGroups.flatMap(age => [age, "", ""])];
    const header2 = ["", "Ambos", "Hombres", "Mujeres", ...ageGroups.flatMap(() => ["Ambos", "Hombres", "Mujeres"])];
    
    const dataToExport: (string | number)[][] = [header1, header2];

    const processSectionForExport = (sectionTitle: string, sectionData: Record<string, any>) => {
        dataToExport.push([sectionTitle.toUpperCase()]);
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
        dataToExport.push([]); // Espacio entre secciones
    };
    
    processSectionForExport("SECCIÓN A: PROGRAMA SALUD CARDIOVASCULAR (PSCV)", reportData.sections.A);
    processSectionForExport("SECCIÓN B: METAS DE COMPENSACIÓN", reportData.sections.B);
    processSectionForExport("SECCIÓN C: VARIABLES DE SEGUIMIENTO AL CORTE", reportData.sections.C);


    const worksheet = XLSX.utils.aoa_to_sheet(dataToExport);

    const colWidths = header2.map((_, i) => ({ wch: i === 0 ? 55 : 10 }));
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "REM-P");
    XLSX.writeFile(workbook, `Reporte_REM_P_PSCV_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    // Trazabilidad legal del acceso a la exportación
    logAction('DOWNLOAD_REM_P', 'REPORTE_GLOBAL_EXCEL', `Descarga de consolidado REM-P con ${patients.length} pacientes.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reporte REM-P"
        description="Programa Salud Cardiovascular (PSCV) estructurado según normativa ministerial."
      >
        <Button onClick={handleDownload} className="font-bold shadow-lg">
          <Download className="mr-2 h-4 w-4" />
          Exportar REM-P (Excel)
        </Button>
      </PageHeader>
      
      <Card className="border-2 shadow-xl overflow-hidden">
        <CardContent className="p-0">
          <ScrollArea className="w-full whitespace-nowrap" style={{ height: "calc(100vh - 240px)" }}>
            <Table className="w-full border-collapse">
              <TableHeader className="bg-muted/80 sticky top-0 z-30 shadow-md">
                <TableRow>
                  <TableHead rowSpan={2} className="sticky left-0 bg-background z-40 min-w-[300px] border-r border-b-2 font-black uppercase text-[10px] tracking-widest">Concepto</TableHead>
                  <TableHead colSpan={3} className="text-center border-l-2 border-b-2 font-black uppercase text-[10px] bg-primary/5">Total Nacional</TableHead>
                  {ageGroups.map((ageGroup) => (
                    <TableHead key={ageGroup} colSpan={3} className="text-center border-l-2 border-b-2 font-black uppercase text-[10px]">
                      Población {ageGroup}
                    </TableHead>
                  ))}
                </TableRow>
                <TableRow>
                  <TableHead className="text-center border-l-2 border-b-2 font-bold text-[9px] bg-primary/5">Ambos</TableHead>
                  <TableHead className="text-center border-l border-b-2 font-bold text-[9px] bg-primary/5">Hom.</TableHead>
                  <TableHead className="text-center border-l border-b-2 font-bold text-[9px] bg-primary/5">Muj.</TableHead>
                   {ageGroups.map((ageGroup) => (
                        <React.Fragment key={`${ageGroup}-sub`}>
                            <TableHead className="text-center border-l-2 border-b-2 font-bold text-[9px]">Ambos</TableHead>
                            <TableHead className="text-center border-l border-b-2 font-bold text-[9px]">Hom.</TableHead>
                            <TableHead className="text-center border-l border-b-2 font-bold text-[9px]">Muj.</TableHead>
                        </React.Fragment>
                    ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {renderSection("SECCIÓN A: PROGRAMA SALUD CARDIOVASCULAR (PSCV)", reportData.sections.A)}
                {renderSection("SECCIÓN B: METAS DE COMPENSACIÓN", reportData.sections.B)}
                {renderSection("SECCIÓN C: VARIABLES DE SEGUIMIENTO AL CORTE", reportData.sections.C)}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
