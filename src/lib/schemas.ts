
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

export const patientSchema = z.object({
  id: z.string(),
  docId: z.string(),
  nombre: z.string(),
  sexo: z.enum(['Masculino', 'Femenino', 'No especificado']).optional().nullable(),
  fechaNacimiento: z.string().optional().nullable(),
  edadAnos: z.number().optional().nullable(),
  status: z.enum(['Activo', 'Inactivo']).default('Activo'),
  
  riskLevel: z.enum(['Bajo', 'Moderado', 'Alto', 'Desconocido']).optional().nullable(),
  compensationHTA: clinicalStatusSchema.optional(),
  compensationDM2: clinicalStatusSchema.optional(),
  compensationLDL: clinicalStatusSchema.optional(),
  
  lastImc: z.number().optional().nullable(),
  lastImcStatus: z.string().optional().nullable(),

  vigencias: z.object({
    ecg: vigenciaStatusSchema.optional(),
    rac: vigenciaStatusSchema.optional(),
    fondoOjo: vigenciaStatusSchema.optional(),
  }).optional(),

  nextAppointment: z.object({
    professional: z.string().optional().nullable(),
    date: z.string().optional().nullable(),
    status: z.string().optional().nullable(),
  }).optional(),

  nextControls: z.object({
    medico: z.string().optional().nullable(),
    enfermera: z.string().optional().nullable(),
    nutricionista: z.string().optional().nullable(),
    basedOn: z.object({
        lastDate: z.string().optional().nullable(),
        lastType: z.enum(['MEDICO', 'ENFERMERA', 'NUTRICIONISTA']).optional().nullable(),
    }).optional(),
    updatedAt: z.string().optional(),
  }).optional(),
  
  lastEncounterDate: z.string().optional().nullable(),
  primaryDiagnoses: z.array(z.string()).optional(),
  comorbidities: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  createdAt: z.any().optional(),
  updatedAt: z.any().optional(),
  avatarId: z.string(),
});

export const encounterSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  fechaAtencion: z.string(),
  
  professional: z.object({
    name: z.string().optional().nullable(),
    type: z.string().optional().nullable(),
  }).optional(),
  
  prestacion: z.string().optional().nullable(),
  establecimiento: z.string().optional().nullable(),

  presionSistolica: z.number().optional().nullable(),
  presionDiastolica: z.number().optional().nullable(),
  pesoKg: z.number().optional().nullable(),
  tallaCm: z.number().optional().nullable(),
  imc: z.number().optional().nullable(),
  circunferenciaCintura: z.number().optional().nullable(),

  resultadoHemoglobinaGlicosilada: z.number().optional().nullable(),
  colesterolTotal: z.number().optional().nullable(),
  colesterolHDL: z.number().optional().nullable(),
  colesterolLDL: z.number().optional().nullable(),
  trigliceridos: z.number().optional().nullable(),
  glicemia: z.number().optional().nullable(),
  creatinina: z.number().optional().nullable(),
  velocidadFiltracionGlomerular: z.number().optional().nullable(),
  razonAlbuminaCreatinina: z.number().optional().nullable(),

  fechaUltimoElectrocardiograma: z.string().optional().nullable(),
  fechaUltimoRAC: z.string().optional().nullable(),
  vigenciaFondoOjo: z.string().optional().nullable(),

  diagnosticos: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  riesgoCardiovascular: z.string().optional().nullable(),
  usandoProtocoloHearts: z.boolean().optional(),

  factoresRiesgo: z.record(z.boolean()).optional(),
  complicaciones: z.record(z.boolean()).optional(),
  
  diabetes: z.string().optional().nullable(),
  hipertension: z.string().optional().nullable(),
  dislipidemia: z.string().optional().nullable(),
  obesidad: z.string().optional().nullable(),

  importBatchId: z.string().optional().nullable(),
  createdAt: z.any(),

  patientName: z.string().optional().nullable(),
  sexo: z.string().optional().nullable(),
  edadAnos: z.number().optional().nullable(),
});

export const appointmentSchema = z.object({
    id: z.string(),
    patientId: z.string(),
    patientName: z.string().optional().nullable(),
    patientRut: z.string().optional().nullable(),
    professional: z.string(),
    scheduledDate: z.any(),
    status: z.enum(['Programada', 'Confirmada', 'Realizada', 'Reprogramada', 'Cancelada', 'Atrasada']),
    reason: z.string().optional().nullable(),
    riskLevel: z.string().optional().nullable(),
    createdAt: z.any(),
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
  metasLDL: z.object({
    bajoModerado: z.number(),
    altoMuyAlto: z.number(),
  }),
  vigencias: z.object({
    ecgMeses: z.number(),
    racMeses: z.number(),
    fondoOjoMeses: z.number(),
    ventanaProximoVencerDias: z.number(),
  }),
  frecuenciaCitasMeses: {
    Bajo: z.number(),
    Moderado: z.number(),
    Alto: z.number(),
  },
  updatedAt: z.any(),
});

export const importBatchSchema = z.object({
  id: z.string(),
  originalFileName: z.string(),
  userId: z.string().optional().nullable(),
  createdAt: z.any(),
  status: z.enum(['Procesando', 'Terminado', 'Fallido']),
  totalRows: z.number().optional().nullable(),
  processedRows: z.number().optional().nullable(),
  errorCount: z.number().optional().nullable(),
  logs: z.array(z.string()).optional(),
  notes: z.string().optional().nullable(),
});

export const userProfileSchema = z.object({
  uid: z.string(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.enum(["admin", "clinico"]),
  createdAt: z.string().optional().nullable(),
});

export const aiConfigSchema = z.object({
  reportPrompt: z.string(),
  updatedAt: z.any().optional(),
});
