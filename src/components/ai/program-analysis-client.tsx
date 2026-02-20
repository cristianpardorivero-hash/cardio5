"use client";

import * as React from "react";
import { usePatientsContext } from "@/contexts/patients-context";
import { generateProgramReport, type GenerateProgramReportOutput } from "@/ai/flows/generate-program-report";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
    Sparkles, 
    BrainCircuit, 
    FileText, 
    TrendingUp, 
    AlertTriangle, 
    CheckCircle2, 
    Loader2,
    Lightbulb,
    Target,
    Download
} from "lucide-react";
import { isPatientBajoControl, hasDiagnostic } from "@/lib/clinical-computations";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export function ProgramAnalysisClient() {
  const { patients, loading: loadingPatients } = usePatientsContext();
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [report, setReport] = React.useState<GenerateProgramReportOutput | null>(null);

  const statsSummary = React.useMemo(() => {
    const active = patients.filter(p => isPatientBajoControl(p));
    const hta = active.filter(p => hasDiagnostic(p, 'hta'));
    const dm = active.filter(p => hasDiagnostic(p, 'dm'));
    
    const htaComp = hta.filter(p => p.compensationHTA?.status === 'Compensado').length;
    const dmComp = dm.filter(p => p.compensationDM2?.status === 'Compensado').length;

    const ecgVig = active.filter(p => p.vigencias?.ecg?.status === 'Vigente').length;
    const racVig = active.filter(p => p.vigencias?.rac?.status === 'Vigente').length;
    const foVig = active.filter(p => p.vigencias?.fondoOjo?.status === 'Vigente').length;

    return `
      Total pacientes activos: ${active.length}
      Pacientes HTA: ${hta.length} (Compensados: ${htaComp}, ${(htaComp/hta.length*100).toFixed(1)}%)
      Pacientes DM2: ${dm.length} (Compensados: ${dmComp}, ${(dmComp/dm.length*100).toFixed(1)}%)
      Vigencia ECG: ${ecgVig}/${active.length}
      Vigencia RAC: ${racVig}/${active.length}
      Vigencia Fondo Ojo: ${foVig}/${dm.length}
      Riesgo CV: Alto (${active.filter(p => p.riskLevel === 'Alto').length}), Moderado (${active.filter(p => p.riskLevel === 'Moderado').length}), Bajo (${active.filter(p => p.riskLevel === 'Bajo').length})
    `;
  }, [patients]);

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    try {
      const result = await generateProgramReport({ statsSummary });
      setReport(result);
    } catch (error) {
      console.error("Error generating report:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportPDF = () => {
    if (!report) return;
    
    const doc = new jsPDF();
    const now = new Date().toLocaleDateString('es-CL');
    
    // Header
    doc.setFontSize(18);
    doc.setTextColor(0, 150, 200); // Primary color
    doc.text("INFORME ESTRATÉGICO PSCV", 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Institución: HCUREPTO`, 14, 26);
    doc.text(`Fecha de Emisión: ${now}`, 14, 30);
    doc.text("Generado por Inteligencia Artificial Clínica", 14, 34);
    
    doc.setLineWidth(0.5);
    doc.setDrawColor(0, 150, 200);
    doc.line(14, 38, 196, 38);

    let currentY = 48;

    // Resumen Ejecutivo
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text("1. RESUMEN EJECUTIVO", 14, currentY);
    currentY += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const execLines = doc.splitTextToSize(report.executiveSummary, 180);
    doc.text(execLines, 14, currentY);
    currentY += (execLines.length * 5) + 10;

    // Análisis Clínico
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("2. DESEMPEÑO CLÍNICO Y METAS", 14, currentY);
    currentY += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const clinicalLines = doc.splitTextToSize(report.clinicalAnalysis, 180);
    doc.text(clinicalLines, 14, currentY);
    currentY += (clinicalLines.length * 5) + 10;

    // Comportamiento
    if (currentY > 240) { doc.addPage(); currentY = 20; }
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("3. COMPORTAMIENTO DE LA POBLACIÓN", 14, currentY);
    currentY += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const behaviorLines = doc.splitTextToSize(report.patientBehavior, 180);
    doc.text(behaviorLines, 14, currentY);
    currentY += (behaviorLines.length * 5) + 15;

    // Alertas Críticas (Tabla)
    if (report.criticalAlerts.length > 0) {
        if (currentY > 220) { doc.addPage(); currentY = 20; }
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(200, 0, 0);
        doc.text("ALERTAS CRÍTICAS", 14, currentY);
        
        autoTable(doc, {
            startY: currentY + 4,
            body: report.criticalAlerts.map(alert => [alert]),
            theme: 'plain',
            styles: { fontSize: 9, textColor: [200, 0, 0] },
            columnStyles: { 0: { cellWidth: 180 } }
        });
        currentY = (doc as any).lastAutoTable.finalY + 15;
    }

    // Recomendaciones (Tabla)
    if (currentY > 220) { doc.addPage(); currentY = 20; }
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 100, 0);
    doc.text("RECOMENDACIONES ESTRATÉGICAS", 14, currentY);
    
    autoTable(doc, {
        startY: currentY + 4,
        head: [['Acción Recomendada']],
        body: report.recommendations.map(rec => [rec]),
        theme: 'striped',
        headStyles: { fillColor: [0, 150, 200] },
        styles: { fontSize: 9 }
    });

    doc.save(`Informe_PSCV_IA_${now.replace(/\//g, '-')}.pdf`);
  };

  return (
    <div className="space-y-8 pb-20">
      <PageHeader
        title="Análisis Clínico Inteligente"
        description="Generación de informes estratégicos PSCV mediante Inteligencia Artificial."
      >
        <div className="flex gap-2">
            {report && (
                <Button variant="outline" onClick={handleExportPDF} className="font-bold border-primary/20 text-primary hover:bg-primary/5">
                    <Download className="mr-2 h-4 w-4" />
                    Exportar PDF
                </Button>
            )}
            <Button 
                onClick={handleGenerateReport} 
                disabled={isGenerating || loadingPatients}
                className="font-black uppercase tracking-widest shadow-xl group"
            >
                {isGenerating ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                    <Sparkles className="mr-2 h-4 w-4 group-hover:animate-pulse" />
                )}
                {isGenerating ? "Analizando Datos..." : "Generar Informe IA"}
            </Button>
        </div>
      </PageHeader>

      {!report && !isGenerating && (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
            <div className="p-6 bg-primary/5 rounded-full border-2 border-dashed border-primary/20">
                <BrainCircuit className="h-16 w-16 text-primary/40" />
            </div>
            <div className="max-w-md space-y-2">
                <h3 className="text-xl font-bold uppercase tracking-tight">Potencia tu gestión con IA</h3>
                <p className="text-muted-foreground text-sm">
                    Presiona el botón superior para analizar el estado actual de tu población. 
                    La IA evaluará los indicadores frente a las normas técnicas MINSAL vigentes.
                </p>
            </div>
        </div>
      )}

      {isGenerating && (
        <div className="space-y-6 animate-pulse">
            <Card className="border-2 border-primary/10">
                <CardContent className="p-12 flex flex-col items-center justify-center space-y-4">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="font-black text-sm uppercase tracking-widest text-primary/60">Cruzando datos con normativa PSCV...</p>
                </CardContent>
            </Card>
        </div>
      )}

      {report && !isGenerating && (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 xl:col-span-8 space-y-8">
                {/* Resumen Ejecutivo */}
                <Card className="border-2 shadow-sm overflow-hidden bg-card">
                    <div className="bg-primary/5 p-4 border-b flex items-center gap-3">
                        <FileText className="h-5 w-5 text-primary" />
                        <h3 className="font-black text-xs uppercase tracking-widest text-primary">Resumen Ejecutivo</h3>
                    </div>
                    <CardContent className="p-6 leading-relaxed text-sm text-slate-700 whitespace-pre-wrap">
                        {report.executiveSummary}
                    </CardContent>
                </Card>

                {/* Análisis Clínico */}
                <Card className="border-2 shadow-sm overflow-hidden bg-card">
                    <div className="bg-emerald-50 p-4 border-b flex items-center gap-3 border-emerald-100">
                        <TrendingUp className="h-5 w-5 text-emerald-600" />
                        <h3 className="font-black text-xs uppercase tracking-widest text-emerald-700">Desempeño Clínico y Metas</h3>
                    </div>
                    <CardContent className="p-6 leading-relaxed text-sm text-slate-700 whitespace-pre-wrap">
                        {report.clinicalAnalysis}
                    </CardContent>
                </Card>

                {/* Comportamiento */}
                <Card className="border-2 shadow-sm overflow-hidden bg-card">
                    <div className="bg-amber-50 p-4 border-b flex items-center gap-3 border-amber-100">
                        <Target className="h-5 w-5 text-amber-600" />
                        <h3 className="font-black text-xs uppercase tracking-widest text-amber-700">Comportamiento de la Población</h3>
                    </div>
                    <CardContent className="p-6 leading-relaxed text-sm text-slate-700 whitespace-pre-wrap">
                        {report.patientBehavior}
                    </CardContent>
                </Card>
            </div>

            <div className="lg:col-span-5 xl:col-span-4 space-y-6 lg:sticky lg:top-24">
                {/* Alertas Críticas */}
                {report.criticalAlerts.length > 0 && (
                    <Card className="border-2 border-destructive/30 bg-destructive/5 shadow-md">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-destructive">
                                <AlertTriangle className="h-4 w-4" /> Alertas Críticas
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {report.criticalAlerts.map((alert, i) => (
                                <div key={i} className="flex gap-3 items-start text-xs font-medium text-destructive leading-normal">
                                    <div className="h-1.5 w-1.5 rounded-full bg-destructive shrink-0 mt-1.5" />
                                    <p>{alert}</p>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}

                {/* Recomendaciones */}
                <Card className="border-2 border-primary/20 bg-card shadow-md">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                            <Lightbulb className="h-4 w-4" /> Recomendaciones Estratégicas
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {report.recommendations.map((rec, i) => (
                            <div key={i} className="flex gap-3 items-start bg-muted/30 p-3 rounded-xl border border-border/50">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                                <p className="text-[11px] font-semibold text-slate-600 leading-tight">{rec}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
      )}
    </div>
  );
}
