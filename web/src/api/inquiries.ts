import type { InquiryParamsSchema } from '../inquiries/inquirySchemas.ts';
import {
  type CreateInquiryBody,
  type Inquiry,
  type InquiryDetail,
  type InquiryPage,
  type Note,
  type Status,
} from '@inquiry-admin/shared';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`API responded with ${status}`);
    this.status = status;
  }
}

export async function fetchInquiry(id: number): Promise<InquiryDetail> {
  const response = await fetch(`/api/inquiries/${id}`);
  if (!response.ok) throw new ApiError(response.status);
  const body = (await response.json()) as { inquiry: InquiryDetail };
  return body.inquiry;
}

export async function fetchInquiries(
  params: InquiryParamsSchema,
): Promise<InquiryPage> {
  const { q, page, status, sort, order } = params;
  const search = new URLSearchParams({ page: String(page), sort, order });
  if (q) search.set('q', q);
  if (status) search.set('status', status);

  const response = await fetch(`/api/inquiries?${search}`);
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as InquiryPage;
}

export async function createInquiry(
  formBody: CreateInquiryBody,
): Promise<Inquiry> {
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

export async function createNote(id: number, text: string): Promise<Note> {
  const response = await fetch(`/api/inquiries/${id}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new ApiError(response.status);

  const body = (await response.json()) as { note: Note };
  return body.note;
}
