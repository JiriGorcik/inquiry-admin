import { z } from 'zod';
import { statuses } from '../api/inquiries.ts';

export const inquirySchema = z.object({
  name: z.string().trim().min(1, 'Vyplň jméno'),
  email: z.email(),
  phone: z.string().trim(),
  service: z.enum(
    ['kuchyne', 'skrine', 'schody', 'nabytek', 'jine'],
    'Vyber druh zakázky',
  ),
  message: z
    .string()
    .trim()
    .min(1, 'Zpráva je až moc krátka')
    .max(5000, 'Zpráva je až moc dlouhá'),
});

export type InquiryForm = z.infer<typeof inquirySchema>;

export const paramsSchema = z.object({
  q: z.string().trim().catch(''),
  status: z.enum(statuses).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});

export type InquiryParamsSchema = z.infer<typeof paramsSchema>;
