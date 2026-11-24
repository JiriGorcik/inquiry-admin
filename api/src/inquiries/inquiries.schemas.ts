import { z } from 'zod';
import { Status } from '../generated/prisma/enums.js';

export const updateStatusSchema = z.object({
  status: z.enum(Status),
});

export type UpdateStatusBody = z.infer<typeof updateStatusSchema>;
