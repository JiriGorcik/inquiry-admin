import userEvent from '@testing-library/user-event';
import { server } from '../test/server.ts';
import { http, HttpResponse } from 'msw';
import { waitFor } from '@testing-library/dom';
import { expect, it } from 'vitest';
import { renderWithProviders } from '../test/renderWithProviders.tsx';
import InquiryFormularPage from './InquiryFormularPage.tsx';
import { screen } from '@testing-library/react';

it('sends the new inquiry', async () => {
  let body: unknown;
  server.use(
    http.post('/api/inquiries', async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(
        {
          inquiry: {
            id: 9,
            name: 'Pepa',
            email: 'pepa@invalid.cz',
            phone: '755877988',
            service: 'kuchyne',
            message: 'dafawfasegeggsergsergserdgse',
          },
        },
        { status: 201 },
      );
    }),
  );
  const user = userEvent.setup();
  renderWithProviders(
    '/inquiries/new',
    '/inquiries/new',
    <InquiryFormularPage />,
  );

  await user.type(screen.getByLabelText('Jméno'), 'Petr');
  await user.type(screen.getByLabelText('E-mail'), 'petr@jemitojedno.cz');
  await user.type(screen.getByLabelText('Telefon'), '877988655');
  await user.selectOptions(screen.getByLabelText('Druh zakázky'), 'kuchyne');
  await user.type(
    screen.getByLabelText('Zpráva'),
    'ddawdawdwadawdawdawdawdawdawdawd',
  );

  await user.click(screen.getByRole('button', { name: 'Uložit poptávku' }));

  await waitFor(() =>
    expect(body).toEqual({
      email: 'petr@jemitojedno.cz',
      message: 'ddawdawdwadawdawdawdawdawdawdawd',
      name: 'Petr',
      phone: '877988655',
      service: 'kuchyne',
    }),
  );
});

it('does not send an invalid inquiry', async () => {
  let posted = 0;
  server.use(
    http.post('/api/inquiries', () => {
      posted++;
      return HttpResponse.json({ inquiry: { id: 9 } }, { status: 201 });
    }),
  );
  const user = userEvent.setup();
  renderWithProviders(
    '/inquiries/new',
    '/inquiries/new',
    <InquiryFormularPage />,
  );

  await user.click(screen.getByRole('button', { name: 'Uložit poptávku' }));

  expect(await screen.findByText('Vyplň jméno')).toBeInTheDocument();
  expect(posted).toBe(0);
});

it('keeps the values and shows an error when saving fails', async () => {
  server.use(
    http.post('/api/inquiries', () => new HttpResponse(null, { status: 500 })),
  );
  const user = userEvent.setup();
  renderWithProviders(
    '/inquiries/new',
    '/inquiries/new',
    <InquiryFormularPage />,
  );

  await user.type(screen.getByLabelText('Jméno'), 'Petr');
  await user.type(screen.getByLabelText('E-mail'), 'petr@example.cz');
  await user.selectOptions(screen.getByLabelText('Druh zakázky'), 'kuchyne');
  await user.type(screen.getByLabelText('Zpráva'), 'Nová kuchyně');

  await user.click(screen.getByRole('button', { name: 'Uložit poptávku' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Poptávku se nepodařilo uložit.',
  );
  expect(screen.getByLabelText('Jméno')).toHaveValue('Petr');
  expect(screen.getByLabelText('E-mail')).toHaveValue('petr@example.cz');
  expect(screen.getByLabelText('Druh zakázky')).toHaveValue('kuchyne');
  expect(screen.getByLabelText('Zpráva')).toHaveValue('Nová kuchyně');
});
