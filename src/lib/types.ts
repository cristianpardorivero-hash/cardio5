import { type z } from 'zod';
import { type patientSchema } from '@/lib/schemas';

export type Patient = z.infer<typeof patientSchema>;
