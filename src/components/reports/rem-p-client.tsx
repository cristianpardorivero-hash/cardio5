"use client";

import * as React from "react";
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

const renderSection = (title: string, data: RemPData['sections'][string]) => (
    <>
        <TableRow className="bg-secondary hover:bg-secondary">
            <TableCell colSpan={ageGroups.length * 3 + 2} className="font-bold text-secondary-foreground">
            {title}
            </TableCell>
        </TableRow>
        {Object.entries(data).map(([concept, values]) => (
            <TableRow key={concept}>
                <TableCell className="font-medium sticky left-0 bg-background/95 z-10">{concept}</TableCell>
                 {renderCell(values.total)}
                {ageGroups.map(ageGroup => (
                    <React.Fragment key={ageGroup}>
                        {renderCell(values.byAge[ageGroup] || { hombres: 0, mujeres: 0 })}
                    </React.Fragment>
                ))}
            </TableRow>
        ))}
    </>
);


export function RemPClient({ patients }: RemPClientProps) {
  const reportData = React.useMemo(() => aggregateRemPData(patients), [patients]);

  return (
    <>
      <PageHeader
        title="Reporte REM-P"
        description="Programa Salud Cardiovascular (PSCV) según estructura MINSAL."
      />
      <Card>
        <CardContent className="p-0">
          <ScrollArea className="w-full whitespace-nowrap">
            <Table className="w-full">
              <TableHeader>
                <TableRow>
                  <TableHead rowSpan={2} className="sticky left-0 bg-background/95 z-20">Concepto</TableHead>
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
                {renderSection("SECCIÓN A: PROGRAMA SALUD CARDIOVASCULAR (PSCV)", reportData.sections["A"])}
                {renderSection("SECCIÓN B: METAS DE COMPENSACIÓN", reportData.sections["B"])}
                {renderSection("SECCIÓN C: VARIABLES DE SEGUIMIENTO DEL PSCV AL CORTE", reportData.sections["C"])}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </>
  );
}
