import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchInquiries } from '../api/inquiries.ts';
import { Link, useSearchParams } from 'react-router';
import './InquiryPages.css';
import { type InquiryParamsSchema, paramsSchema } from './inquirySchemas.ts';
import InquiryTable from './InquiryTable.tsx';

function useInquiries(params: InquiryParamsSchema) {
  return useQuery({
    queryKey: ['inquiries', params],
    queryFn: () => fetchInquiries(params),
    placeholderData: keepPreviousData,
  });
}

const InquiryListPage = () => {
  const [searchParams, setSearchParams] = useSearchParams('');
  const params = paramsSchema.parse(Object.fromEntries(searchParams));
  const { data, isPending, error, isPlaceholderData } = useInquiries(params);

  const setFilter = (name: 'q' | 'status', value: string) => {
    setSearchParams((prev) => {
      if (value) prev.set(name, value);
      else prev.delete(name);
      prev.delete('page');
      return prev;
    });
  };

  const setSort = (sort: string, order: 'asc' | 'desc') => {
    setSearchParams((prev) => {
      prev.set('sort', sort);
      prev.set('order', order);

      prev.delete('page');
      return prev;
    });
  };

  const goToPage = (value: number) => {
    setSearchParams((prev) => {
      prev.set('page', String(value));
      return prev;
    });
  };

  if (isPending) return <p className="inquiry-page">Načítám…</p>;
  if (error)
    return (
      <p role="alert" className="inquiry-page">
        Poptávky se nepodařilo načíst.
      </p>
    );

  const totalPages = Math.ceil(data.total / data.pageSize);

  return (
    <main className="inquiry-page wide">
      <div className="page-header">
        <h1>Poptávky</h1>
        <Link className="button-link" to={`/inquiries/new`}>
          Nová poptávka
        </Link>
      </div>
      <div className="list-controls">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(
              new FormData(e.currentTarget).get('q') ?? '',
            ).trim();
            setFilter('q', q);
          }}
        >
          <div className="field">
            <label htmlFor="q">Jméno nebo e-mail</label>
            <input
              id="q"
              name="q"
              defaultValue={params.q}
              key={params.q}
              type="search"
            />
          </div>
          <button type="submit">Hledat</button>
        </form>
        <div className="field">
          <label htmlFor="status">Stav</label>
          <select
            id="status"
            defaultValue={params.status}
            key={params.status}
            onChange={(e) => setFilter('status', e.target.value)}
          >
            <option value="">Všechny</option>
            <option value="new">Nové</option>
            <option value="done">Vyřízené</option>
          </select>
        </div>
      </div>
      <div className="table-preferences">
        <fieldset>
          <legend>Sloupce</legend>
          <label>
            <input type="checkbox" />
            Služba
          </label>
          {/* Přijato, Poznámky, Stav */}
        </fieldset>
        <div className="field">
          <label htmlFor="density">Výška řádků</label>
          <select id="density">
            <option value="normal">Normální</option>
            <option value="compact">Nízká</option>
          </select>
        </div>
      </div>
      {data.inquiries.length === 0 ? (
        <p>Žádné poptávky</p>
      ) : (
        <>
          <InquiryTable
            data={data.inquiries}
            sort={params.sort}
            order={params.order}
            onSortChange={setSort}
          />

          <nav className="pagination" aria-label="Stránkování">
            <button
              type="button"
              disabled={isPlaceholderData || params.page <= 1}
              onClick={() => goToPage(params.page - 1)}
            >
              Předchozí
            </button>
            <span>
              Strana {params.page} z {totalPages}
            </span>
            <button
              type="button"
              disabled={isPlaceholderData || params.page >= totalPages}
              onClick={() => goToPage(params.page + 1)}
            >
              Další
            </button>
          </nav>
        </>
      )}
    </main>
  );
};
export default InquiryListPage;
