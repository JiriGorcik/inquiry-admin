import { z } from 'zod';
import { Status } from '../generated/prisma/enums.js';

export const updateStatusSchema = z.object({
  status: z.enum(Status),
});

export type UpdateStatusBody = z.infer<typeof updateStatusSchema>;

export const createInquirySchema = z.object({
  name: z.string().trim().min(1, 'Vyplň jméno'),
  email: z.email(),
  phone: z
    .string()
    .trim()
    .nullish()
    .transform((phone) => phone || null),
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

export type CreateInquiryBody = z.infer<typeof createInquirySchema>;
