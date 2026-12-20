import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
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

it('saves a note, shows it on the page and empties the field', async () => {
  let inquiry = inquiryDetail;
  let body: unknown;
  server.use(
    http.get('/api/inquiries/:id', () => HttpResponse.json({ inquiry })),
    http.post('/api/inquiries/:id/notes', async ({ request }) => {
      body = await request.json();
      const note = {
        id: 1,
        text: 'Zavolat v pondělí',
        createdAt: '2026-11-02T10:00:00.000Z',
      };
      inquiry = { ...inquiry, notes: [note] };
      return HttpResponse.json({ note }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  const field = await screen.findByLabelText('Nová poznámka');
  await user.type(field, 'Zavolat v pondělí');
  await user.click(screen.getByRole('button', { name: 'Přidat poznámku' }));

  const notes = screen.getByRole('region', { name: 'Poznámky' });
  expect(await within(notes).findByRole('listitem')).toHaveTextContent(
    'Zavolat v pondělí',
  );
  await waitFor(() => expect(field).toHaveValue(''));
  expect(body).toEqual({ text: 'Zavolat v pondělí' });
});

it.each([
  ['an empty note', '', 'Napiš text poznámky'],
  ['a note over 2000 characters', 'a'.repeat(2001), 'Poznámka je moc dlouhá'],
])('shows an error and does not send %s', async (_name, text, message) => {
  let sent = false;
  server.use(
    http.get('/api/inquiries/:id', () =>
      HttpResponse.json(inquiryDetailResponse),
    ),
    http.post('/api/inquiries/:id/notes', () => {
      sent = true;
      return new HttpResponse(null, { status: 400 });
    }),
  );
  const user = userEvent.setup();
  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  await user.click(await screen.findByLabelText('Nová poznámka'));
  if (text) await user.paste(text);
  await user.click(screen.getByRole('button', { name: 'Přidat poznámku' }));

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(sent).toBe(false);
});

it('does not send a second note while the first one is being saved', async () => {
  let requests = 0;
  server.use(
    http.get('/api/inquiries/:id', () =>
      HttpResponse.json(inquiryDetailResponse),
    ),
    http.post('/api/inquiries/:id/notes', async () => {
      requests += 1;
      await delay(200);
      return HttpResponse.json({ note: {} }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  const field = await screen.findByLabelText('Nová poznámka');
  await user.type(field, 'Zavolat');
  const button = screen.getByRole('button', { name: 'Přidat poznámku' });
  await user.click(button);
  await user.click(button);

  await waitFor(() => expect(field).toHaveValue(''));
  expect(requests).toBe(1);
});

it('shows an error and keeps the text when the server is down', async () => {
  server.use(
    http.get('/api/inquiries/:id', () =>
      HttpResponse.json(inquiryDetailResponse),
    ),
    http.post('/api/inquiries/:id/notes', () => HttpResponse.error()),
  );
  const user = userEvent.setup();
  renderWithProviders('/inquiries/1', '/inquiries/:id', <InquiryDetailPage />);

  const field = await screen.findByLabelText('Nová poznámka');
  await user.type(field, 'Zavolat v pondělí');
  await user.click(screen.getByRole('button', { name: 'Přidat poznámku' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Poznámku se nepodařilo uložit.',
  );
  expect(field).toHaveValue('Zavolat v pondělí');
});
