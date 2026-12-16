import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, changeStatus, fetchInquiry } from '../api/inquiries.ts';
import { Link, useParams } from 'react-router';
import { formatDate, statusLabels } from './labels.ts';
import './InquiryPages.css';

function useInquiry(id: number) {
  return useQuery({
    queryKey: ['inquiries', id],
    queryFn: () => fetchInquiry(id),
  });
}

const InquiryDetailPage = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { data: inquiry, isPending, error } = useInquiry(Number(id));
  const nextStatus = inquiry?.status === 'new' ? 'done' : 'new';

  const change = useMutation({
    mutationFn: () => changeStatus(Number(id), nextStatus),
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: ['inquiries'] }),
  });

  if (isPending) return <p className="inquiry-page">Načítám…</p>;
  if (error instanceof ApiError && error.status === 404)
    return (
      <p role="alert" className="inquiry-page">
        Poptávka s id: {id} neexistuje
      </p>
    );

  if (error)
    return (
      <p role="alert" className="inquiry-page">
        Poptávku se nepodařilo načíst.
      </p>
    );

  return (
    <main className="inquiry-page">
      <Link className="back-link" to="/">
        Zpět na seznam
      </Link>
      <h1>{inquiry.name}</h1>
      {change.isError && <span role="alert">Stav se nepodařilo změnit.</span>}
      <dl>
        <dt>E-mail</dt>
        <dd>{inquiry.email}</dd>
        <dt>Telefon</dt>
        <dd>{inquiry.phone ?? '—'}</dd>
        <dt>Druh zakázky</dt>
        <dd>{inquiry.service}</dd>
        <dt>Stav</dt>
        <dd>
          <span className={`badge badge-${inquiry.status}`}>
            {statusLabels[inquiry.status]}
          </span>
        </dd>
        <dt>Datum</dt>
        <dd>{formatDate(inquiry.createdAt)}</dd>
      </dl>
      <p className="message">{inquiry.message}</p>
      <button
        type="button"
        disabled={change.isPending}
        onClick={() => change.mutate()}
      >
        {inquiry.status === 'new' && 'Označit jako vyřízenou'}
        {inquiry.status === 'done' && 'Vrátit mezi nové'}
      </button>
      <section aria-labelledby="history-heading">
        <h2 id="history-heading">Historie stavu</h2>
        <ol className="history">
          <li>Vyřízená · 5. 11. 2026</li>
        </ol>
      </section>

      <section aria-labelledby="notes-heading">
        <h2 id="notes-heading">Poznámky</h2>
        <form className="note-form" noValidate>
          <label htmlFor="note">Nová poznámka</label>
          <textarea id="note" />
          <span className="error">Napiš text poznámky</span>
          <button>Přidat poznámku</button>
        </form>
        <ul className="notes">
          <li>
            <p>Volala, chce dub.</p>
            <span className="meta">4. 11. 2026</span>
          </li>
        </ul>
      </section>
    </main>
  );
};
export default InquiryDetailPage;
