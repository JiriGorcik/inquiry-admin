import { z } from 'zod';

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
