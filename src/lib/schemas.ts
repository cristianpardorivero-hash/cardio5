import { z } from 'zod';

export const patientSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  fechaAtencion: z.union([z.string(), z.number()]).optional(),
  sexo: z.enum(['Masculino', 'Femenino', 'No especificado']).optional(),
  edadAnos: z.number().optional(),
  diagnostico1: z.string().optional(),
  diagnostico2: z.string().optional(),
  diagnostico3: z.string().optional(),
  pesoKg: z.number().optional(),
  tallaCm: z.number().optional(),
  imc: z.number().optional(),
  presionSistolica: z.number().optional(),
  presionDiastolica: z.number().optional(),
  colesterolTotal: z.number().optional(),
  colesterolHDL: z.number().optional(),
  colesterolLDL: z.number().optional(),
  trigliceridos: z.number().optional(),
  glicemia: z.number().optional(),
  riesgoCardiovascular: z.enum(['Bajo', 'Medio', 'Alto']).optional(),
  tabaquismo: z.boolean().optional(),
  hipertension: z.boolean().optional(),
  diabetes: z.boolean().optional(),
  sedentarismo: z.boolean().optional(),
  obesidad: z.boolean().optional(),
  dislipidemia: z.boolean().optional(),
  avatarId: z.string(),
});

    