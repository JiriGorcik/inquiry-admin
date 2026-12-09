import { z } from 'zod';
import { statuses } from '@inquiry-admin/shared';

export const paramsSchema = z.object({
  q: z.string().trim().catch(''),
  status: z.enum(statuses).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});

export type InquiryParamsSchema = z.infer<typeof paramsSchema>;
