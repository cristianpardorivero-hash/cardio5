import { type z } from 'zod';
import { type patientSchema, type encounterSchema, type appointmentSchema, type clinicalRulesSchema } from '@/lib/schemas';

// Representa el documento de resumen de un paciente en la colección /patients
export type Patient = z.infer<typeof patientSchema>;

// Representa un único control/atención en la subcolección /patients/{id}/encounters
export type Encounter = z.infer<typeof encounterSchema>;

// Representa una cita
export type Appointment = z.infer<typeof appointmentSchema>;

// Representa la configuración de reglas clínicas
export type ClinicalRules = z.infer<typeof clinicalRulesSchema>;
