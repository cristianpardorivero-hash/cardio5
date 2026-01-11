"use client";

import * as React from "react";
import type { Patient } from "@/lib/types";
import { identifyPatientRiskFactors } from "@/ai/flows/identify-patient-risk-factors";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Loader2 } from "lucide-react";
import { ScrollArea } from "../ui/scroll-area";

type RiskAnalysisProps = {
  patient: Patient; // Representa la atención más reciente
};

export function RiskAnalysis({ patient }: RiskAnalysisProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [analysis, setAnalysis] = React.useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const { toast } = useToast();

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setIsOpen(true);
    setAnalysis(null);

    // Create a simplified text representation of the patient data for the AI
    const patientDataString = `
      Nombre: ${patient.nombre}
      Edad: ${patient.edadAnos} años
      Sexo: ${patient.sexo}
      Fecha de Atención: ${patient.fechaAtencion}
      Diagnóstico Principal: ${patient.diagnostico1}
      Métricas Clave:
      - IMC: ${patient.imc?.toFixed(1)}
      - Presión Arterial: ${patient.presionSistolica}/${patient.presionDiastolica} mmHg
      - Glicemia: ${patient.glicemia} mg/dL
      - Colesterol Total: ${patient.colesterolTotal} mg/dL
      - Colesterol LDL: ${patient.colesterolLDL} mg/dL
      - Hemoglobina Glicosilada: ${patient.resultadoHemoglobinaGlicosilada} %
      Condiciones:
      - Diabetes: ${patient.diabetes ? "Sí" : "No"}
      - Hipertensión: ${patient.hipertension ? "Sí" : "No"}
      - Tabaquismo: ${patient.tabaquismo ? "Sí" : "No"}
      - Sedentarismo: ${patient.sedentarismo ? "Sí" : "No"}
      Riesgo Cardiovascular Actual: ${patient.riesgoCardiovascular}
    `;

    try {
      const result = await identifyPatientRiskFactors({
        patientData: patientDataString,
      });
      setAnalysis(result.riskFactors);
    } catch (error) {
      console.error("Error analyzing patient risk factors:", error);
      setIsOpen(false);
      toast({
        variant: "destructive",
        title: "Error en el Análisis",
        description:
          "No se pudo completar el análisis de riesgo. Por favor, intente de nuevo.",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <>
      <Button onClick={handleAnalyze} disabled={isAnalyzing} className="w-full">
        {isAnalyzing ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="mr-2 h-4 w-4" />
        )}
        Analizar Última Atención
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Análisis de Riesgo para {patient.nombre}</DialogTitle>
            <DialogDescription>
              A continuación se presenta un análisis de la atención del {patient.fechaAtencion} generado por IA.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-[50vh] pr-4">
          {isAnalyzing ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p>Analizando datos del paciente...</p>
            </div>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
              {analysis}
            </div>
          )}
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
