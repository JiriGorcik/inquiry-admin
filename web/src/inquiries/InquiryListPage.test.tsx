import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '../test/server.ts';
import { emptyListResponse, inquiryListResponse } from '../test/fixtures.ts';
import { renderWithProviders } from '../test/renderWithProviders.tsx';
import InquiryListPage from './InquiryListPage.tsx';

it('shows the inquiry list', async () => {
  server.use(
    http.get('/api/inquiries', () => HttpResponse.json(inquiryListResponse)),
  );

  renderWithProviders('/inquiries', '/inquiries', <InquiryListPage />);

  const rows = await screen.findAllByRole('listitem');
  expect(rows).toHaveLength(2);

  expect(screen.getByRole('link', { name: 'Jana Nováková' })).toHaveAttribute(
    'href',
    '/inquiries/1',
  );
  expect(screen.getByRole('link', { name: 'Petr Svoboda' })).toHaveAttribute(
    'href',
    '/inquiries/2',
  );
});

it('shows an error when the server fails', async () => {
  server.use(
    http.get('/api/inquiries', () => new HttpResponse(null, { status: 500 })),
  );

  renderWithProviders('/inquiries', '/inquiries', <InquiryListPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Poptávky se nepodařilo načíst.',
  );
});

it('shows error message when no inquiries', async () => {
  server.use(
    http.get('/api/inquiries', () => HttpResponse.json(emptyListResponse)),
  );

  renderWithProviders('/inquiries', '/inquiries', <InquiryListPage />);

  expect(await screen.findByText('Žádné poptávky')).toBeInTheDocument();
});
