import type {
  InquiryForm,
  InquiryParamsSchema,
} from '../inquiries/inquirySchemas.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API responded with ${status}`);
    this.status = status;
  }
}

export const statuses = ['new', 'done'] as const;
export type Status = (typeof statuses)[number]; // 'new' | 'done'

export type Inquiry = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  service: string;
  message: string;
  status: Status;
  createdAt: string;
};

export type InquiryPage = {
  inquiries: Inquiry[];
  total: number;
  page: number;
  pageSize: number;
};

export async function fetchInquiry(id: number): Promise<Inquiry> {
  const response = await fetch(`/api/inquiries/${id}`);
  if (!response.ok) throw new ApiError(response.status);
  const body = (await response.json()) as { inquiry: Inquiry };
  return body.inquiry;
}

export async function fetchInquiries(
  params: InquiryParamsSchema,
): Promise<InquiryPage> {
  const { q, page, status } = params;
  const search = new URLSearchParams({ page: String(page) });
  if (q) search.set('q', q);
  if (status) search.set('status', status);

  const response = await fetch(`/api/inquiries?${search}`);
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as InquiryPage;
}

export async function createInquiry(formBody: InquiryForm): Promise<Inquiry> {
  const response = await fetch(`/api/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formBody),
  });
  if (!response.ok) throw new ApiError(response.status);
  const body = (await response.json()) as { inquiry: Inquiry };
  return body.inquiry;
}

export async function changeStatus(
  id: number,
  status: Status,
): Promise<Inquiry> {
  const response = await fetch(`/api/inquiries/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new ApiError(response.status);
  const body = (await response.json()) as { inquiry: Inquiry };
  return body.inquiry;
}
