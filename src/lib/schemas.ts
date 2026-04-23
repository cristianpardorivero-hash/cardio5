import { z } from 'zod';

const clinicalStatusSchema = z.object({
  status: z.enum(['Compensado', 'No Compensado', 'Sin Datos']),
  value: z.number().optional().nullable(),
  value2: z.number().optional().nullable(),
  goal: z.string().optional().nullable(),
  date: z.string().optional().nullable(),
  isIndividualized: z.boolean().default(false),
  individualizedReason: z.string().optional().nullable(),
});

const vigenciaStatusSchema = z.object({
  status: z.enum(['Vigente', 'Próximo a Vencer', 'Atrasado', 'Sin Registro']),
  lastDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
});

export const patientPIISchema = z.object({
  rut: z.string(),
  nombre: z.string(),
  telefono: z.string().optional().nullable(),
  direccion: z.string().optional().nullable(),
});

export const patientClinicalSummarySchema = z.object({
  riskLevel: z.enum(['Bajo', 'Moderado', 'Alto', 'Desconocido']).optional().nullable(),
  compensationHTA: clinicalStatusSchema.optional(),
  compensationDM2: clinicalStatusSchema.optional(),
  compensationLDL: clinicalStatusSchema.optional(),
  medications: z.array(z.string()).optional(),
  comorbidities: z.array(z.string()).optional(),
  vigencias: z.object({
    ecg: vigenciaStatusSchema.optional(),
    rac: vigenciaStatusSchema.optional(),
    fondoOjo: vigenciaStatusSchema.optional(),
    vfg: vigenciaStatusSchema.optional(),
    pieDiabetico: vigenciaStatusSchema.optional(),
    curacion: vigenciaStatusSchema.optional(),
  }).optional(),
  lastVFG: z.object({ value: z.number(), date: z.string() }).optional().nullable(),
  lastLDL: z.object({ value: z.number(), date: z.string() }).optional().nullable(),
  nextControls: z.any().optional(),
  // Campos REM P04 para agregación rápida
  retinopatia: z.boolean().optional().nullable(),
  insulina: z.boolean().optional().nullable(),
  riesgoCardiovascular: z.string().optional().nullable(),
  footEvaluation: z.string().optional().nullable(),
  activeUlcer: z.boolean().optional().nullable(),
  vascularAmputation: z.boolean().optional().nullable(),
});


export const patientMetadataSchema = z.object({
  id: z.string(),
  sexo: z.enum(['Masculino', 'Femenino', 'No especificado']).optional().nullable(),
  edadAnos: z.number().optional().nullable(),
  status: z.enum(['Activo', 'Inactivo']).default('Activo'),
  lastEncounterDate: z.string().optional().nullable(),
  sector: z.enum(['Azul', 'Rojo', 'Amarillo', 'Sin Sector']).default('Sin Sector').optional().nullable(),
  avatarId: z.string(),
  updatedAt: z.any().optional(),
  consentimientoLey19628: z.boolean().default(false).optional().nullable(),
});

// Tipo compuesto para la UI
export const patientSchema = patientMetadataSchema.extend({
  rut: z.string().optional(),
  nombre: z.string(),
  riskLevel: z.enum(['Bajo', 'Moderado', 'Alto', 'Desconocido']).optional().nullable(),
  consentimientoLey19628: z.boolean().default(false).optional().nullable(),
  compensationHTA: clinicalStatusSchema.optional(),
  compensationDM2: clinicalStatusSchema.optional(),
  medications: z.array(z.string()).optional(),
  comorbidities: z.array(z.string()).optional(),
  vigencias: z.any().optional(),
  lastVFG: z.object({ value: z.number(), date: z.string() }).optional().nullable(),
  lastLDL: z.object({ value: z.number(), date: z.string() }).optional().nullable(),
  imc: z.number().optional().nullable(),
  nextControls: z.any().optional(),
  sector: z.enum(['Azul', 'Rojo', 'Amarillo', 'Sin Sector']).optional().nullable(),
  // Campos REM P04 para agregación rápida
  retinopatia: z.boolean().optional().nullable(),
  insulina: z.boolean().optional().nullable(),
  riesgoCardiovascular: z.string().optional().nullable(),
  footEvaluation: z.string().optional().nullable(),
  activeUlcer: z.boolean().optional().nullable(),
  vascularAmputation: z.boolean().optional().nullable(),
});

export const encounterSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  fechaAtencion: z.string(),
  professional: z.object({
    name: z.string().optional().nullable(),
    type: z.string().optional().nullable(),
  }).optional(),
  presionSistolica: z.number().optional().nullable(),
  presionDiastolica: z.number().optional().nullable(),
  pesoKg: z.number().optional().nullable(),
  tallaCm: z.number().optional().nullable(),
  imc: z.number().optional().nullable(),
  circunferenciaCintura: z.number().optional().nullable(),
  estadoNutricional: z.string().optional().nullable(),
  sedentarismo: z.string().optional().nullable(),
  resultadoHemoglobinaGlicosilada: z.number().optional().nullable(),
  colesterolTotal: z.number().optional().nullable(),
  colesterolHDL: z.number().optional().nullable(),
  colesterolLDL: z.number().optional().nullable(),
  trigliceridos: z.number().optional().nullable(),
  glicemia: z.number().optional().nullable(),
  velocidadFiltracionGlomerular: z.number().optional().nullable(),
  razonAlbuminaCreatinina: z.number().optional().nullable(),
  creatinina: z.number().optional().nullable(),
  albumina: z.number().optional().nullable(),
  fechaUltimoElectrocardiograma: z.string().optional().nullable(),
  fechaUltimoRAC: z.string().optional().nullable(),
  vigenciaFondoOjo: z.string().optional().nullable(),
  fechaCuracion: z.string().optional().nullable(),
  diagnosticos: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  riesgoCardiovascular: z.string().optional().nullable(),
  diabetes: z.string().optional().nullable(),
  hipertension: z.string().optional().nullable(),
  dislipidemia: z.string().optional().nullable(),
  obesidad: z.string().optional().nullable(),
  importBatchId: z.string().optional().nullable(),
  createdAt: z.any(),
  patientName: z.string().optional().nullable(),
  sexo: z.string().optional().nullable(),
  edadAnos: z.number().optional().nullable(),
  // Nuevos indicadores REM P04
  racStatus: z.boolean().optional().nullable(),
  racValue: z.number().optional().nullable(),
  insulina: z.boolean().optional().nullable(),
  otrosInyectables: z.boolean().optional().nullable(),
  retinopatia: z.boolean().optional().nullable(),
  footEvaluation: z.string().optional().nullable(),
  activeUlcer: z.boolean().optional().nullable(),
  vascularAmputation: z.boolean().optional().nullable(),
  rawImportData: z.record(z.any()).optional(),
});

export const appointmentSchema = z.object({
    id: z.string(),
    patientId: z.string(),
    patientName: z.string().optional().nullable(),
    patientRut: z.string().optional().nullable(),
    professional: z.string(),
    scheduledDate: z.any(),
    status: z.enum(['Programada', 'Confirmada', 'Realizada', 'Reprogramada', 'Cancelada', 'Atrasada']),
    updatedAt: z.any(),
});

export const clinicalRulesSchema = z.object({
  version: z.number(),
  metasHTA: z.object({
    menor80: z.object({ pas: z.number(), pad: z.number() }),
    mayorIgual80: z.object({ pas: z.number(), pad: z.number() }),
  }),
  metasDM2: z.object({
    menor80: z.object({ hba1c: z.number() }),
    mayorIgual80: z.object({ hba1c: z.number() }),
    vigenciaMeses: z.number(),
  }),
  vigencias: z.object({
    ecgMeses: z.number(),
    racMeses: z.number(),
    fondoOjoMeses: z.number(),
  }),
  frecuenciaCitasMeses: z.any(),
  updatedAt: z.any(),
});

export const importBatchSchema = z.object({
  id: z.string(),
  originalFileName: z.string(),
  userId: z.string().optional().nullable(),
  createdAt: z.any(),
  status: z.enum(['Procesando', 'Terminado', 'Fallido']),
  type: z.string().optional().nullable(),
  totalRows: z.number().optional().nullable(),

  processedRows: z.number().optional().nullable(),
  errorCount: z.number().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const userProfileSchema = z.object({
  uid: z.string(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.enum(["admin", "clinico", "some"]),
  createdAt: z.string().optional().nullable(),
});

export const aiConfigSchema = z.object({
  reportPrompt: z.string(),
  updatedAt: z.any().optional(),
});