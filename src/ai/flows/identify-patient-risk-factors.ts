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
  return identifyPatientRiskFactorsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'identifyPatientRiskFactorsPrompt',
  input: {schema: IdentifyPatientRiskFactorsInputSchema},
  output: {schema: IdentifyPatientRiskFactorsOutputSchema},
  prompt: `Analyze the following patient data to identify potential risk factors and predict possible disease progression:

Patient Data: {{{patientData}}}

Provide a detailed analysis of the identified risk factors and potential disease progression scenarios.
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
