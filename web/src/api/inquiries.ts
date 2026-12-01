import type { InquiryForm } from '../inquiries/inquirySchemas.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API responded with ${status}`);
    this.status = status;
  }
}

export type Status = 'new' | 'done';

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

export async function fetchInquiry(id: number): Promise<Inquiry> {
  const response = await fetch(`/api/inquiries/${id}`);
  if (!response.ok) throw new ApiError(response.status);
  const body = (await response.json()) as { inquiry: Inquiry };
  return body.inquiry;
}

export async function fetchInquiries(): Promise<Inquiry[]> {
  const response = await fetch(`/api/inquiries`);
  if (!response.ok) throw new ApiError(response.status);
  const body = (await response.json()) as { inquiries: Inquiry[] };
  return body.inquiries;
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
