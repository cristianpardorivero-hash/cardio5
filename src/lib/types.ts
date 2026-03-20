import { type z } from 'zod';
import { 
  type patientSchema, 
  type encounterSchema, 
  type appointmentSchema, 
  type clinicalRulesSchema, 
  type importBatchSchema, 
  type userProfileSchema,
  type aiConfigSchema,
  type patientPIISchema,
  type patientClinicalSummarySchema,
  type patientMetadataSchema
} from '@/lib/schemas';

// Representa el objeto de UI compuesto
export type Patient = z.infer<typeof patientSchema>;

// Segmentos de datos separados
export type PatientPII = z.infer<typeof patientPIISchema>;
export type PatientClinicalSummary = z.infer<typeof patientClinicalSummarySchema>;
export type PatientMetadata = z.infer<typeof patientMetadataSchema>;

export type Encounter = z.infer<typeof encounterSchema>;
export type Appointment = z.infer<typeof appointmentSchema>;
export type ClinicalRules = z.infer<typeof clinicalRulesSchema>;
export type ImportBatch = z.infer<typeof importBatchSchema>;
export type UserProfile = z.infer<typeof userProfileSchema> & { id: string };
export type AIConfig = z.infer<typeof aiConfigSchema>;

export type StaffType = "MEDICO" | "ENFERMERA" | "NUTRICIONISTA" | null;