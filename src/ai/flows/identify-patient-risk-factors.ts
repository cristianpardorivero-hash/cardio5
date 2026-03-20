'use server';

/**
 * @fileOverview An AI agent that identifies potential risk factors for a patient based on their historical data.
 *
 * - identifyPatientRiskFactors - A function that analyzes patient data and returns potential risk factors.
 * - IdentifyPatientRiskFactorsInput - The input type for the identifyPatientRiskFactors function.
 * - IdentifyPatientRiskFactorsOutput - The return type for the identifyPatientRiskFactors function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const IdentifyPatientRiskFactorsInputSchema = z.object({
  patientData: z
    .string()
    .describe(
      'A comprehensive record of the patient, including medical history, lab results, lifestyle factors, and family history.'
    ),
});
export type IdentifyPatientRiskFactorsInput = z.infer<
  typeof IdentifyPatientRiskFactorsInputSchema
>;

const IdentifyPatientRiskFactorsOutputSchema = z.object({
  riskFactors: z
    .string()
    .describe(
      'A detailed analysis of potential risk factors identified from the patient data, including possible disease progression scenarios.'
    ),
});
export type IdentifyPatientRiskFactorsOutput = z.infer<
  typeof IdentifyPatientRiskFactorsOutputSchema
>;

export async function identifyPatientRiskFactors(
  input: IdentifyPatientRiskFactorsInput
): Promise<IdentifyPatientRiskFactorsOutput> {
  // === SANITIZACIÓN LEGAL (Ley 19.628 / 21.663) ===
  // Evita que identificadores reales en texto libre escapen hacia APIs de IA Transfronterizas.
  const regexRut = /\b\d{1,2}\.?\d{3}\.?\d{3}[-][0-9kK]{1}\b/g;
  const sanitizedData = input.patientData.replace(regexRut, '[RUT ANÓNIMO LEY 19.628]');

  return identifyPatientRiskFactorsFlow({ patientData: sanitizedData });
}

const prompt = ai.definePrompt({
  name: 'identifyPatientRiskFactorsPrompt',
  input: {schema: IdentifyPatientRiskFactorsInputSchema},
  output: {schema: IdentifyPatientRiskFactorsOutputSchema},
  prompt: `Analiza los siguientes datos del paciente para identificar posibles factores de riesgo y predecir una posible progresión de la enfermedad. La respuesta debe ser siempre en español.

Datos del Paciente: {{{patientData}}}

Proporciona un análisis detallado de los factores de riesgo identificados y los posibles escenarios de progresión de la enfermedad.
`,
});

const identifyPatientRiskFactorsFlow = ai.defineFlow(
  {
    name: 'identifyPatientRiskFactorsFlow',
    inputSchema: IdentifyPatientRiskFactorsInputSchema,
    outputSchema: IdentifyPatientRiskFactorsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
