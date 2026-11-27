import { useQuery } from '@tanstack/react-query';
import { fetchInquiries } from '../api/inquiries.ts';
import { Link } from 'react-router';
import { formatDate, statusLabels } from './labels.ts';

function useInquiries() {
  return useQuery({
    queryKey: ['inquiries'],
    queryFn: () => fetchInquiries(),
  });
}

const InquiryListPage = () => {
  const { data: inquiries, isPending, error } = useInquiries();

  if (isPending) return <p>Načítám…</p>;
  if (error) return <p role="alert">Poptávky se nepodařilo načíst.</p>;
  if (inquiries.length === 0) return <p>Žádné poptávky</p>;

  return (
    <main>
      <h1>Poptávky</h1>
      <ul>
        {inquiries.map((inquiry) => (
          <li key={inquiry.id}>
            <Link to={`/inquiries/${inquiry.id}`}>{inquiry.name}</Link>
            {' · '}
            {inquiry.service} · {statusLabels[inquiry.status]} ·{' '}
            {formatDate(inquiry.createdAt)}
          </li>
        ))}
      </ul>
    </main>
  );
};
export default InquiryListPage;
