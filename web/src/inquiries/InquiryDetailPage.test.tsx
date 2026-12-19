import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '../test/server.ts';
import InquiryDetailPage from './InquiryDetailPage.tsx';
import { inquiryDetailResponse, inquiryDetail } from '../test/fixtures.ts';
import { renderWithProviders } from '../test/renderWithProviders.tsx';

it('shows the product from the URL', async () => {
  server.use(
    http.get('/api/inquiries/:id', () =>
      HttpResponse.json(inquiryDetailResponse),
    ),
  );

  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  expect(
    await screen.findByRole('heading', { name: 'Jana Nováková' }),
  ).toBeInTheDocument();
});

it('shows an error when the server fails', async () => {
  server.use(
    http.get(
      '/api/inquiries/:id',
      () => new HttpResponse(null, { status: 500 }),
    ),
  );

  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Poptávku se nepodařilo načíst.',
  );
});

it('shows an 404 error when the server fails', async () => {
  server.use(
    http.get(
      '/api/inquiries/:id',
      () => new HttpResponse(null, { status: 404 }),
    ),
  );

  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Poptávka s id:');
});

it('marks a new inquiry as done and shows the new status', async () => {
  let inquiry = inquiryDetail;
  let body: unknown;
  server.use(
    http.get('/api/inquiries/:id', () => HttpResponse.json({ inquiry })),
    http.patch('/api/inquiries/:id', async ({ request }) => {
      body = await request.json();
      inquiry = { ...inquiry, status: 'done' };
      return HttpResponse.json({ inquiry });
    }),
  );
  const user = userEvent.setup();
  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  await user.click(
    await screen.findByRole('button', { name: 'Označit jako vyřízenou' }),
  );

  expect(await screen.findByText('Vyřízená')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Vrátit mezi nové' }),
  ).toBeInTheDocument();
  expect(body).toEqual({ status: 'done' });
});
