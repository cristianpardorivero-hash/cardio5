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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { aggregateRemP4Data, ageGroups, type RemP4Data } from "@/lib/rem-p4-aggregator";
import { useAllEncounters } from "@/hooks/use-patients";
import { ScrollArea } from "../ui/scroll-area";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Download, FileSpreadsheet, RefreshCw, AlertCircle, Database, Search } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Badge } from "../ui/badge";

type RemP4ClientProps = {
  patients: Patient[];
};

export function RemP4Client({ patients }: RemP4ClientProps) {
  const [asOfDate, setAsOfDate] = React.useState<string>(new Date().toISOString().split('T')[0]);
  const [onlyActive, setOnlyActive] = React.useState(true);
  const { encounters, isLoading: isEncLoading } = useAllEncounters();
  const [reportData, setReportData] = React.useState<RemP4Data | null>(null);

  const generateReport = React.useCallback(() => {
    if (isEncLoading) return;
    const data = aggregateRemP4Data(patients, new Date(asOfDate), onlyActive, encounters);
    setReportData(data);
  }, [patients, asOfDate, onlyActive, encounters, isEncLoading]);

  React.useEffect(() => {
    generateReport();
  }, [generateReport]);

  const handleDownloadExcel = () => {
    if (!reportData) return;
    const workbook = XLSX.utils.book_new();

    Object.entries(reportData.sections).forEach(([secId, section]) => {
      const header1 = ["Concepto", "Total Ambos", "Hombres", "Mujeres", ...ageGroups.flatMap(age => [age, ""])];
      const header2 = ["", "", "", "", ...ageGroups.flatMap(() => ["Hom", "Muj"])];
      
      const rows = Object.entries(section).map(([label, concept]) => [
        label,
        concept.total.total,
        concept.total.hombres,
        concept.total.mujeres,
        ...ageGroups.flatMap(age => [concept.byAge[age].hombres, concept.byAge[age].mujeres])
      ]);

      const ws = XLSX.utils.aoa_to_sheet([
        [`REPORTE REM P4 - FECHA DE CORTE: ${asOfDate}`],
        [],
        header1, 
        header2, 
        ...rows
      ]);
      XLSX.utils.book_append_sheet(workbook, ws, `Seccion ${secId}`);
    });

    XLSX.writeFile(workbook, `REM_P4_PSCV_${asOfDate}.xlsx`);
  };

  const renderCell = (h: number, m: number) => (
    <>
      <TableCell className="text-center font-bold border-l bg-muted/5">{h + m}</TableCell>
      <TableCell className="text-center border-l text-[10px]">{h}</TableCell>
      <TableCell className="text-center border-l text-[10px]">{m}</TableCell>
    </>
  );

  return (
    <div className="space-y-8 pb-20">
      <PageHeader
        title="REM P4 (PSCV)"
        description="Generador de reporte ministerial para el Programa de Salud Cardiovascular."
      >
        <div className="flex gap-2">
            <Button onClick={handleDownloadExcel} variant="outline" className="font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Exportar Excel
            </Button>
            <Button onClick={generateReport} className="font-bold shadow-lg" disabled={isEncLoading}>
                {isEncLoading ? (
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Actualizar Datos
            </Button>
        </div>
      </PageHeader>

      {isEncLoading && (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-xl border-2 border-dashed gap-4 shadow-inner">
          <div className="relative">
            <Database className="h-12 w-12 text-primary/20" />
            <RefreshCw className="h-6 w-6 text-primary absolute bottom-0 right-0 animate-spin" />
          </div>
          <div className="text-center">
            <p className="font-black text-slate-700 uppercase tracking-tight">Sincronizando Historial Clínico</p>
            <p className="text-xs text-muted-foreground italic">Esto puede tomar unos segundos para {patients.length} pacientes...</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-4">
        <Card className="md:col-span-1 shadow-sm border-2">
            <CardHeader className="pb-4">
                <CardTitle className="text-sm font-black uppercase tracking-widest text-muted-foreground">Parámetros del Corte</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-2">
                    <Label htmlFor="as-of-date">Fecha de Corte (Al día)</Label>
                    <Input 
                        id="as-of-date" 
                        type="date" 
                        value={asOfDate} 
                        onChange={(e) => setAsOfDate(e.target.value)}
                        className="h-11 font-bold"
                    />
                </div>
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border border-dashed">
                    <div className="space-y-0.5">
                        <Label className="text-xs font-bold">Solo Activos</Label>
                        <p className="text-[10px] text-muted-foreground italic">Excluye inactivos manuales</p>
                    </div>
                    <Switch checked={onlyActive} onCheckedChange={setOnlyActive} />
                </div>
            </CardContent>
        </Card>

        {reportData && (
            <Card className="md:col-span-3 shadow-sm border-2 bg-slate-50/50">
                <CardHeader className="pb-4 flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-sm font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                            <Database className="h-4 w-4" /> Auditoría de Calidad de Datos
                        </CardTitle>
                        <CardDescription className="text-[10px]">Basado en el universo de {reportData.quality.totalProcessed} registros</CardDescription>
                    </div>
                    <Badge variant="outline" className="bg-white">Estándar MINSAL v2026</Badge>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <QualityItem label="VFG Pendiente" value={reportData.quality.missingVFG || 0} type="warning" />
                        <QualityItem label="HbA1c Pendiente" value={reportData.quality.missingHbA1c || 0} type="warning" />
                        <QualityItem label="Sexo Desconocido" value={reportData.quality.unknownSex || 0} type="error" />
                        <QualityItem label="Pacientes REM" value={reportData.quality.totalProcessed - reportData.quality.excludedNullAge - reportData.quality.excludedUnder15} type="success" />
                    </div>
                </CardContent>
            </Card>
        )}
      </div>
      
      {reportData && (
        <div className="space-y-10">
            {Object.entries(reportData.sections).map(([id, section]) => (
                <Card key={id} className="border-2 shadow-xl overflow-hidden">
                    <div className="bg-primary/5 p-4 border-b-2 flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-primary text-white flex items-center justify-center font-black">{id}</div>
                        <h3 className="font-black uppercase tracking-tighter text-slate-700">Sección {id}: {id === 'A' ? 'Programa Salud Cardiovascular' : id === 'B' ? 'Metas de Compensación' : 'Variables de Seguimiento'}</h3>
                    </div>
                    <CardContent className="p-0">
                        <ScrollArea className="w-full">
                            <Table className="border-collapse border border-slate-300">
                                <TableHeader className="bg-muted/80 sticky top-0 z-30 border-b-2 border-slate-400">
                                    <TableRow>
                                        <TableHead rowSpan={2} colSpan={2} className="min-w-[300px] border-r border-b-2 font-black uppercase text-[10px] bg-background">Indicador / Concepto</TableHead>
                                        <TableHead colSpan={3} className="text-center border-l-2 border-b-2 font-black uppercase text-[10px] bg-primary/10 border-slate-400">Total Nacional</TableHead>
                                        {ageGroups.map((ageGroup) => (
                                            <TableHead key={ageGroup} colSpan={3} className="text-center border-l-2 border-b-2 font-black uppercase text-[10px]">
                                                {ageGroup}
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                    <TableRow>
                                        <TableHead className="text-center border-l-2 border-b-2 font-bold text-[9px] bg-primary/10">Amb</TableHead>
                                        <TableHead className="text-center border-l border-b-2 font-bold text-[9px] bg-primary/10">H</TableHead>
                                        <TableHead className="text-center border-l border-b-2 font-bold text-[9px] bg-primary/10">M</TableHead>
                                        {ageGroups.map((ageGroup) => (
                                            <React.Fragment key={`${ageGroup}-sub`}>
                                                <TableHead className="text-center border-l-2 border-b-2 font-bold text-[9px]">Amb</TableHead>
                                                <TableHead className="text-center border-l border-b-2 font-bold text-[9px]">H</TableHead>
                                                <TableHead className="text-center border-l border-b-2 font-bold text-[9px]">M</TableHead>
                                            </React.Fragment>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {Object.entries(section).map(([fullLabel, data], index, entries) => {
                                        const parts = fullLabel.split('|');
                                        const isGrouped = parts.length > 1;
                                        const categoryLabel = isGrouped ? parts[0] : null;
                                        const indicatorLabel = isGrouped ? parts[1] : fullLabel;

                                        // Lógica de rowSpan para agrupaciones con '|'
                                        let categoryHeader = null;
                                        let rowSpanCount = 0;
                                        let isFirstInGroup = false;

                                        if (isGrouped) {
                                            // Solo buscar el inicio del grupo CONTIGUO
                                            const isPrevSame = index > 0 && entries[index-1][0].startsWith(categoryLabel + '|');
                                            isFirstInGroup = !isPrevSame;
                                            
                                            if (isFirstInGroup) {
                                                categoryHeader = categoryLabel;
                                                // Contar cuántos elementos CONTIGUOS hay
                                                for (let i = index; i < entries.length; i++) {
                                                    if (entries[i][0].startsWith(categoryLabel + '|')) {
                                                        rowSpanCount++;
                                                    } else {
                                                        break;
                                                    }
                                                }
                                            }
                                        } else if (id === 'A') {
                                            // Mantener lógica específica para Sección A si no usa '|'
                                            if (index === 1) {
                                                categoryHeader = "Clasificación del Riesgo Cardiovascular";
                                                rowSpanCount = 3;
                                                isFirstInGroup = true;
                                            } else if (index === 4) {
                                                categoryHeader = "Personas bajo control según patología y factores de riesgo (existencia)";
                                                rowSpanCount = 8;
                                                isFirstInGroup = true;
                                            }
                                        }

                                        return (
                                            <TableRow key={fullLabel} className="hover:bg-accent/5 transition-colors">
                                                {(categoryHeader || (isGrouped && !isFirstInGroup) || (id === 'A' && index > 0 && index < 4) || (id === 'A' && index > 4)) ? (
                                                    isFirstInGroup && (
                                                        <TableCell 
                                                            rowSpan={rowSpanCount} 
                                                            className="font-black text-[9px] uppercase border-r-2 bg-muted/20 text-slate-500 w-[120px] text-center"
                                                        >
                                                            {categoryHeader}
                                                        </TableCell>
                                                    )
                                                ) : (
                                                    // Celda vacía para mantener alineación en filas sin categoría
                                                    <TableCell className="border-r-2 bg-muted/5 w-[120px]" />
                                                )}
                                                
                                                <TableCell 
                                                    className={`font-semibold text-xs sticky left-0 bg-background/95 z-10 border-r min-w-[200px] shadow-[2px_0_5px_rgba(0,0,0,0.05)]`}
                                                >
                                                    {indicatorLabel}
                                                </TableCell>
                                                <TableCell className="text-center font-black border-l bg-primary/5 text-primary">{data.total.hombres + data.total.mujeres}</TableCell>
                                                <TableCell className="text-center border-l text-[10px] bg-primary/5">{data.total.hombres}</TableCell>
                                                <TableCell className="text-center border-l text-[10px] bg-primary/5">{data.total.mujeres}</TableCell>
                                                {ageGroups.map(ageGroup => (
                                                    <React.Fragment key={ageGroup}>
                                                        {renderCell(data.byAge[ageGroup].hombres, data.byAge[ageGroup].mujeres)}
                                                    </React.Fragment>
                                                ))}
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </CardContent>
                </Card>
            ))}
        </div>
      )}
    </div>
  );
}

function QualityItem({ label, value, type }: { label: string, value: number, type: 'success' | 'warning' | 'error' }) {
    const colors = {
        success: "text-emerald-600 bg-emerald-50 border-emerald-100",
        warning: "text-amber-600 bg-amber-50 border-amber-100",
        error: "text-red-600 bg-red-50 border-red-100"
    };
    return (
        <div className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center ${colors[type]}`}>
            <span className="text-[10px] font-black uppercase tracking-tighter opacity-70 mb-1">{label}</span>
            <span className="text-xl font-black tabular-nums">{value}</span>
        </div>
    );
}
