
import { type z } from 'zod';
import { 
  type patientSchema, 
  type encounterSchema, 
  type appointmentSchema, 
  type clinicalRulesSchema, 
  type importBatchSchema, 
  type userProfileSchema,
  type aiConfigSchema 
} from '@/lib/schemas';

// Representa el documento de resumen de un paciente en la colección /patients
export type Patient = z.infer<typeof patientSchema>;

// Representa un único control/atención en la subcolección /patients/{id}/encounters
export type Encounter = z.infer<typeof encounterSchema>;

// Representa una cita
export type Appointment = z.infer<typeof appointmentSchema>;

// Representa la configuración de reglas clínicas
export type ClinicalRules = z.infer<typeof clinicalRulesSchema>;

// Representa un lote de importación
export type ImportBatch = z.infer<typeof importBatchSchema>;

// Representa un perfil de usuario
export type UserProfile = z.infer<typeof userProfileSchema> & { id: string };

export type AIConfig = z.infer<typeof aiConfigSchema>;

export type StaffType = "MEDICO" | "ENFERMERA" | "NUTRICIONISTA" | null;

export type NextControls = {
  medico: string | null;
  enfermera: string | null;
  nutricionista: string | null;
  basedOn: {
    lastDate: string | null;
    lastType: "MEDICO" | "ENFERMERA" | null;
  };
  updatedAt: string;
};
