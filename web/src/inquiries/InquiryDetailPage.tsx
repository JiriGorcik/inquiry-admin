import { useQuery } from '@tanstack/react-query';
import { ApiError, fetchInquiry } from '../api/inquiries.ts';
import { Link, useParams } from 'react-router';
import { formatDate, statusLabels } from './labels.ts';

function useInquiry(id: number) {
  return useQuery({
    queryKey: ['inquiries', id],
    queryFn: () => fetchInquiry(id),
  });
}

const InquiryDetailPage = () => {
  const { id } = useParams();
  const { data: inquiry, isPending, error } = useInquiry(Number(id));

  if (isPending) return <p>Načítám…</p>;
  if (error instanceof ApiError && error.status === 404)
    return <p role="alert">Poptávka s id: {id} neexistuje</p>;

  if (error) return <p role="alert">Poptávku se nepodařilo načíst.</p>;

  return (
    <main>
      <Link to="/">Zpět na seznam</Link>
      <h1>{inquiry.name}</h1>
      <dl>
        <dt>E-mail</dt>
        <dd>{inquiry.email}</dd>
        <dt>Telefon</dt>
        <dd>{inquiry.phone ?? '—'}</dd>
        <dt>Druh zakázky</dt>
        <dd>{inquiry.service}</dd>
        <dt>Stav</dt>
        <dd>{statusLabels[inquiry.status]}</dd>
        <dt>Datum</dt>
        <dd>{formatDate(inquiry.createdAt)}</dd>
      </dl>
      <p>{inquiry.message}</p>
    </main>
  );
};
export default InquiryDetailPage;
