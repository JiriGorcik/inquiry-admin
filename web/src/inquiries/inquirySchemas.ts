import { z } from 'zod';
import { inquirySortColumns, statuses } from '@inquiry-admin/shared';

export const paramsSchema = z.object({
  q: z.string().trim().catch(''),
  status: z.enum(statuses).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
  sort: z.enum(inquirySortColumns).catch('createdAt'),
  order: z.enum(['asc', 'desc']).catch('desc'),
});

export type InquiryParamsSchema = z.infer<typeof paramsSchema>;
