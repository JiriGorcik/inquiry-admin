import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '../test/server.ts';
import InquiryDetailPage from './InquiryDetailPage.tsx';
import { inquiryDetailResponse } from '../test/fixtures.ts';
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
