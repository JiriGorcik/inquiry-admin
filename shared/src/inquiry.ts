import {z} from "zod";

export const statuses = ['new', 'done'] as const;
export type Status = (typeof statuses)[number];

export const inquirySortColumns = ['createdAt', 'name', 'status'] as const;

export const updateStatusSchema = z.object({
    status: z.enum(statuses),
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

export type CreateInquiryInput = z.input<typeof createInquirySchema>;
export type CreateInquiryBody = z.output<typeof createInquirySchema>;

export const listInquiriesSchema = z.object({
    q: z.string().trim().optional(),
    status: z.enum(statuses).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(inquirySortColumns).default('createdAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
});

export type ListInquiriesQuery = z.infer<typeof listInquiriesSchema>;

export const createNoteSchema = z.object({
    text: z
        .string()
        .trim()
        .min(1, 'Napiš text poznámky')
        .max(2000, 'Poznámka je moc dlouhá'),
});

export type CreateNoteBody = z.infer<typeof createNoteSchema>;

export type Note = {
id: number;
text: string;
createdAt: string;
}

export type StatusChange = {
id: number;
status: Status;
changedAt: string;
}

export type Inquiry = {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    service: string;
    message: string;
    status: Status;
    createdAt: string;
    updatedAt: string;
};

export type InquiryDetail = Inquiry & {
    notes: Note[];
    statusChanges: StatusChange[];
}

export type InquiryWithNoteCount = Inquiry & {
    noteCount: number
}

export type InquiryPage = {
    inquiries: InquiryWithNoteCount[];
    total: number;
    page: number;
    pageSize: number;
};

