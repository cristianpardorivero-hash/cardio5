'use server';

/**
 * @fileOverview Agente de IA para la generación de informes estratégicos del PSCV Chile.
 *
 * - generateProgramReport - Función principal que analiza los indicadores del programa.
 * - GenerateProgramReportInput - Esquema de entrada con datos agregados.
 * - GenerateProgramReportOutput - Esquema de salida con el reporte estructurado.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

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

export async function generateProgramReport(input: GenerateProgramReportInput): Promise<GenerateProgramReportOutput> {
  return generateProgramReportFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateProgramReportPrompt',
  input: {schema: GenerateProgramReportInputSchema},
  output: {schema: GenerateProgramReportOutputSchema},
  prompt: `Eres un experto consultor en Salud Pública y especialista en el Programa de Salud Cardiovascular (PSCV) de Chile.
Tu tarea es analizar el resumen de datos proporcionado y generar un informe estratégico de alto nivel.

Debes basar tus análisis y recomendaciones estrictamente en:
1. Orientaciones Técnicas del PSCV Chile (MINSAL).
2. Protocolo HEARTS.
3. Metas de compensación vigentes (PA < 140/90 o < 150/90 según edad; HbA1c < 7% o < 8% según edad).

Resumen de Datos:
{{{statsSummary}}}

Genera un informe con los siguientes puntos:
- Resumen ejecutivo: Visión general del estado del centro.
- Análisis clínico: Interpretación de los porcentajes de compensación actuales.
- Comportamiento de población: Análisis de adherencia y vigencia de exámenes (ECG, RAC, Fondo de Ojo).
- Recomendaciones: 5-7 acciones concretas para mejorar los indicadores.
- Alertas críticas: Identifica grupos de riesgo o indicadores fuera de norma.

La respuesta debe ser profesional, técnica y en español.`,
});

const generateProgramReportFlow = ai.defineFlow(
  {
    name: 'generateProgramReportFlow',
    inputSchema: GenerateProgramReportInputSchema,
    outputSchema: GenerateProgramReportOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
