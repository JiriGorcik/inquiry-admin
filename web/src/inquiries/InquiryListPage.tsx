import { useQuery } from '@tanstack/react-query';
import { fetchInquiries } from '../api/inquiries.ts';
import { Link } from 'react-router';
import { formatDate, statusLabels } from './labels.ts';
import './InquiryPages.css';

function useInquiries() {
  return useQuery({
    queryKey: ['inquiries'],
    queryFn: () => fetchInquiries(),
  });
}

const InquiryListPage = () => {
  const { data: inquiries, isPending, error } = useInquiries();

  if (isPending) return <p className="inquiry-page">Načítám…</p>;
  if (error)
    return (
      <p role="alert" className="inquiry-page">
        Poptávky se nepodařilo načíst.
      </p>
    );

  return (
    <main className="inquiry-page">
      <div className="page-header">
        <h1>Poptávky</h1>
        <Link className="button-link" to={`/inquiries/new`}>
          Nová poptávka
        </Link>
      </div>
      {inquiries.length === 0 ? (
        <p>Žádné poptávky</p>
      ) : (
        <ul>
          {inquiries.map((inquiry) => (
            <li key={inquiry.id}>
              <Link to={`/inquiries/${inquiry.id}`}>{inquiry.name}</Link>
              <span className="meta">
                {inquiry.service} · {formatDate(inquiry.createdAt)}
              </span>
              <span className={`badge badge-${inquiry.status}`}>
                {statusLabels[inquiry.status]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
};
export default InquiryListPage;
