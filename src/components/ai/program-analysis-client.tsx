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
    ArrowRight,
    Loader2,
    Lightbulb,
    Target
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isPatientBajoControl, hasDiagnostic } from "@/lib/clinical-computations";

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

  return (
    <div className="space-y-8 pb-20">
      <PageHeader
        title="Análisis Clínico Inteligente"
        description="Generación de informes estratégicos PSCV mediante Inteligencia Artificial."
      >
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
        <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-8">
                {/* Resumen Ejecutivo */}
                <Card className="border-2 shadow-lg overflow-hidden">
                    <div className="bg-primary/5 p-4 border-b flex items-center gap-3">
                        <FileText className="h-5 w-5 text-primary" />
                        <h3 className="font-black uppercase tracking-tighter text-primary">Resumen Ejecutivo</h3>
                    </div>
                    <CardContent className="p-6 leading-relaxed text-slate-700">
                        {report.executiveSummary}
                    </CardContent>
                </Card>

                {/* Análisis Clínico */}
                <Card className="border-2 shadow-lg overflow-hidden">
                    <div className="bg-emerald-50 p-4 border-b flex items-center gap-3 border-emerald-100">
                        <TrendingUp className="h-5 w-5 text-emerald-600" />
                        <h3 className="font-black uppercase tracking-tighter text-emerald-700">Desempeño Clínico y Metas</h3>
                    </div>
                    <CardContent className="p-6 leading-relaxed text-slate-700">
                        {report.clinicalAnalysis}
                    </CardContent>
                </Card>

                {/* Comportamiento */}
                <Card className="border-2 shadow-lg overflow-hidden">
                    <div className="bg-amber-50 p-4 border-b flex items-center gap-3 border-amber-100">
                        <Target className="h-5 w-5 text-amber-600" />
                        <h3 className="font-black uppercase tracking-tighter text-amber-700">Comportamiento de la Población</h3>
                    </div>
                    <CardContent className="p-6 leading-relaxed text-slate-700">
                        {report.patientBehavior}
                    </CardContent>
                </Card>
            </div>

            <div className="lg:col-span-4 space-y-8">
                {/* Recomendaciones */}
                <Card className="border-2 border-primary/20 bg-primary/5 shadow-xl sticky top-24">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-primary">
                            <Lightbulb className="h-4 w-4" /> Recomendaciones Estratégicas
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {report.recommendations.map((rec, i) => (
                            <div key={i} className="flex gap-3 items-start bg-background/50 p-3 rounded-lg border shadow-sm">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                                <p className="text-xs font-medium text-slate-700">{rec}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>

                {/* Alertas Críticas */}
                {report.criticalAlerts.length > 0 && (
                    <Card className="border-2 border-destructive/20 bg-destructive/5 shadow-lg">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-destructive">
                                <AlertTriangle className="h-4 w-4" /> Alertas Críticas
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {report.criticalAlerts.map((alert, i) => (
                                <div key={i} className="flex gap-3 items-center text-xs font-bold text-destructive">
                                    <div className="h-1.5 w-1.5 rounded-full bg-destructive" />
                                    {alert}
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
      )}
    </div>
  );
}
