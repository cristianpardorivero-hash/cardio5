'use server';

/**
 * @fileOverview Agente de IA para la generación de informes estratégicos del PSCV Chile.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { doc, getDoc } from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/init';

const GenerateProgramReportInputSchema = z.object({
  statsSummary: z.string().describe('Resumen de estadísticas del programa: totales, compensación, vigencias y riesgo.'),
});
export type GenerateProgramReportInput = z.infer<typeof GenerateProgramReportInputSchema>;

const GenerateProgramReportOutputSchema = z.object({
  executiveSummary: z.string().describe('Resumen ejecutivo de la situación actual.'),
  clinicalAnalysis: z.string().describe('Análisis detallado de indicadores de compensación HTA/DM2.'),
  patientBehavior: z.string().describe('Observaciones sobre el comportamiento y adherencia de la población.'),
  recommendations: z.array(z.string()).describe('Lista de recomendaciones estratégicas basadas en normas MINSAL.'),
  criticalAlerts: z.array(z.string()).describe('Alertas rojas que requieren intervención inmediata.'),
});
export type GenerateProgramReportOutput = z.infer<typeof GenerateProgramReportOutputSchema>;

const DEFAULT_PROMPT = `Eres un experto consultor en Salud Pública y especialista en el Programa de Salud Cardiovascular (PSCV) de Chile.
Tu tarea es analizar el resumen de datos proporcionado y generar un informe estratégico de alto nivel.

Resumen de Datos:
{{{statsSummary}}}

La respuesta debe ser profesional, técnica y en español.`;

export async function generateProgramReport(input: GenerateProgramReportInput): Promise<GenerateProgramReportOutput> {
  return generateProgramReportFlow(input);
}

async function getReportPromptTemplate(): Promise<string> {
  try {
    const { firestore } = initializeFirebase();
    const configDoc = await getDoc(doc(firestore, "settings", "aiConfig"));
    
    if (configDoc.exists()) {
      const data = configDoc.data();
      if (data.reportPrompt) {
        return data.reportPrompt;
      }
    }
  } catch (error) {
    console.error("Error al obtener prompt personalizado de Firestore:", error);
  }
  return DEFAULT_PROMPT;
}

const generateProgramReportFlow = ai.defineFlow(
  {
    name: 'generateProgramReportFlow',
    inputSchema: GenerateProgramReportInputSchema,
    outputSchema: GenerateProgramReportOutputSchema,
  },
  async input => {
    const template = await getReportPromptTemplate();
    const promptWithData = template.replace('{{{statsSummary}}}', input.statsSummary);

    const { output } = await ai.generate({
      prompt: promptWithData,
      output: {
        schema: GenerateProgramReportOutputSchema,
      },
    });

    if (!output) {
      throw new Error("La IA no devolvió un resultado válido.");
    }

    return output;
  }
);
