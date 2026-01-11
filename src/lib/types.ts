import { type z } from 'zod';
import { type patientSchema } from '@/lib/schemas';

// Ahora Patient representa una única atención/registro
export type Patient = z.infer<typeof patientSchema>;
