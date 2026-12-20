import type {
  Inquiry,
  InquiryDetail,
  InquiryPage,
} from '@inquiry-admin/shared';

export const inquiryNew: Inquiry = {
  id: 1,
  name: 'Jana Nováková',
  email: 'jana.novakova@example.com',
  phone: '+420 777 123 456',
  service: 'Rekonstrukce koupelny',
  message:
    'Dobrý den, potřebovala bych předělat koupelnu v paneláku, cca 5 m².',
  status: 'new',
  createdAt: '2026-11-01T09:30:00.000Z',
  updatedAt: '2026-11-01T09:30:00.000Z',
};

export const inquiryDone: Inquiry = {
  id: 2,
  name: 'Petr Svoboda',
  email: 'petr.svoboda@example.com',
  phone: null,
  service: 'Pokládka dlažby',
  message: 'Zajímá mě cena za pokládku dlažby na terase.',
  status: 'done',
  createdAt: '2026-10-28T14:05:00.000Z',
  updatedAt: '2026-10-29T08:00:00.000Z',
};

export const inquiryListResponse: InquiryPage = {
  inquiries: [
    { ...inquiryNew, noteCount: 3 },
    { ...inquiryDone, noteCount: 0 },
  ],
  total: 2,
  page: 1,
  pageSize: 20,
};
export const emptyListResponse: InquiryPage = {
  inquiries: [],
  total: 0,
  page: 1,
  pageSize: 20,
};
export const inquiryDetail: InquiryDetail = {
  ...inquiryNew,
  notes: [],
  statusChanges: [
    { id: 1, status: 'new', changedAt: '2026-11-01T09:30:00.000Z' },
  ],
};
export const inquiryDetailResponse = { inquiry: inquiryDetail };
