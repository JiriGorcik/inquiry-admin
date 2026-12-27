import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { server } from '../test/server.ts';
import {
  emptyListResponse,
  inquiryDone,
  inquiryListResponse,
  inquiryNew,
} from '../test/fixtures.ts';
import { renderWithProviders } from '../test/renderWithProviders.tsx';
import InquiryListPage from './InquiryListPage.tsx';

it('shows the inquiry list', async () => {
  server.use(
    http.get('/api/inquiries', () => HttpResponse.json(inquiryListResponse)),
  );

  renderWithProviders('/inquiries', '/inquiries', <InquiryListPage />);

  await screen.findByRole('table');
  const [, jana, petr] = screen.getAllByRole('row');
  expect(within(jana).getByRole('cell', { name: '3' })).toBeInTheDocument();
  expect(within(petr).getByRole('cell', { name: '0' })).toBeInTheDocument();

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

/** Answers 25 inquiries, 20 per page, one row each page so a test sees which page arrived. Returns the query of every request. */
function serveTwoPages() {
  const requests: Record<string, string>[] = [];
  server.use(
    http.get('/api/inquiries', ({ request }) => {
      const query: Record<string, string> = {};
      new URL(request.url).searchParams.forEach((value, key) => {
        query[key] = value;
      });
      requests.push(query);
      const page = Number(query.page);
      return HttpResponse.json({
        inquiries: [
          { ...(page === 1 ? inquiryNew : inquiryDone), noteCount: 0 },
        ],
        total: 25,
        page,
        pageSize: 20,
      });
    }),
  );
  return requests;
}

it('sends the search, status and page from the URL to the API', async () => {
  const requests = serveTwoPages();

  renderWithProviders(
    '/inquiries?q=jana&status=done&page=2',
    '/inquiries',
    <InquiryListPage />,
  );

  await screen.findByRole('link', { name: 'Petr Svoboda' });
  expect(requests[0]).toEqual({
    q: 'jana',
    status: 'done',
    page: '2',
    sort: 'createdAt',
    order: 'desc',
  });
  expect(
    screen.getByRole('searchbox', { name: 'Jméno nebo e-mail' }),
  ).toHaveValue('jana');
  expect(screen.getByRole('combobox', { name: 'Stav' })).toHaveValue('done');
});

it('moves between pages and disables the buttons at the edges', async () => {
  const user = userEvent.setup();
  const requests = serveTwoPages();

  renderWithProviders('/inquiries', '/inquiries', <InquiryListPage />);

  expect(await screen.findByText('Strana 1 z 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Předchozí' })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Další' }));

  await screen.findByRole('link', { name: 'Petr Svoboda' });
  expect(screen.getByText('Strana 2 z 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Další' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Předchozí' })).toBeEnabled();
  expect(requests.at(-1)?.page).toBe('2');
});

it('a new search goes back to page 1', async () => {
  const user = userEvent.setup();
  const requests = serveTwoPages();

  renderWithProviders('/inquiries?page=2', '/inquiries', <InquiryListPage />);
  await screen.findByRole('link', { name: 'Petr Svoboda' });

  await user.type(
    screen.getByRole('searchbox', { name: 'Jméno nebo e-mail' }),
    '  petr ',
  );
  await user.click(screen.getByRole('button', { name: 'Hledat' }));

  await waitFor(() =>
    expect(requests.at(-1)).toEqual({
      q: 'petr',
      page: '1',
      sort: 'createdAt',
      order: 'desc',
    }),
  );
});

it('a new status goes back to page 1', async () => {
  const user = userEvent.setup();
  const requests = serveTwoPages();

  renderWithProviders('/inquiries?page=2', '/inquiries', <InquiryListPage />);
  await screen.findByRole('link', { name: 'Petr Svoboda' });

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Stav' }),
    'done',
  );

  await waitFor(() =>
    expect(requests.at(-1)).toEqual({
      status: 'done',
      page: '1',
      sort: 'createdAt',
      order: 'desc',
    }),
  );
});

it('shows error message when no inquiries', async () => {
  server.use(
    http.get('/api/inquiries', () => HttpResponse.json(emptyListResponse)),
  );

  renderWithProviders('/inquiries', '/inquiries', <InquiryListPage />);

  expect(await screen.findByText('Žádné poptávky')).toBeInTheDocument();
});

it('sorts by the clicked column, moves the arrow and keeps the filter', async () => {
  const user = userEvent.setup();
  const requests = serveTwoPages();

  renderWithProviders(
    '/inquiries?page=2&status=done',
    '/inquiries',
    <InquiryListPage />,
  );
  await screen.findByRole('table');
  const header = (name: string) => screen.getByRole('columnheader', { name });
  expect(header('Přijato')).toHaveAttribute('aria-sort', 'descending');
  expect(header('Zákazník')).not.toHaveAttribute('aria-sort');

  await user.click(screen.getByRole('button', { name: 'Zákazník' }));

  await waitFor(() =>
    expect(requests.at(-1)).toEqual({
      status: 'done',
      page: '1',
      sort: 'name',
      order: 'asc',
    }),
  );
  expect(header('Zákazník')).toHaveAttribute('aria-sort', 'ascending');
  expect(header('Přijato')).not.toHaveAttribute('aria-sort');

  await user.click(screen.getByRole('button', { name: 'Zákazník' }));

  await waitFor(() =>
    expect(requests.at(-1)).toMatchObject({ sort: 'name', order: 'desc' }),
  );
  expect(header('Zákazník')).toHaveAttribute('aria-sort', 'descending');
});

it('uses the default sorting when the URL has a wrong one', async () => {
  const requests = serveTwoPages();

  renderWithProviders(
    '/inquiries?sort=password&order=up',
    '/inquiries',
    <InquiryListPage />,
  );
  await screen.findByRole('table');

  expect(requests).toEqual([{ page: '1', sort: 'createdAt', order: 'desc' }]);
});

/** Opens the page like after a reload: the store is created again, so it has to read localStorage. */
async function openPageFresh() {
  cleanup();
  vi.resetModules();
  const { default: FreshPage } = await import('./InquiryListPage.tsx');
  renderWithProviders('/inquiries', '/inquiries', <FreshPage />);
  await screen.findByRole('table');
}

it('keeps the hidden column and the row height after a reload', async () => {
  const user = userEvent.setup();
  serveTwoPages();
  await openPageFresh();

  await user.click(screen.getByRole('checkbox', { name: 'Služba' }));
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Výška řádků' }),
    'Nízká',
  );

  await openPageFresh();

  expect(screen.queryByRole('columnheader', { name: 'Služba' })).toBeNull();
  expect(screen.getByRole('checkbox', { name: 'Služba' })).not.toBeChecked();
  expect(screen.getByRole('table')).toHaveClass('compact');
  expect(screen.getByRole('combobox', { name: 'Výška řádků' })).toHaveValue(
    'compact',
  );
});
