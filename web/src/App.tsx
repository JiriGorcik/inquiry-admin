import { BrowserRouter, Route, Routes } from 'react-router';
import InquiryListPage from './inquiries/InquiryListPage.tsx';
import InquiryDetailPage from './inquiries/InquiryDetailPage.tsx';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { ApiError } from './api/inquiries.ts';
import InquiryFormularPage from './inquiries/InquiryFormularPage.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status === 404) return false;
        return failureCount < 3;
      },
    },
  },
});

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<InquiryListPage />} />
          <Route path="/inquiries/:id" element={<InquiryDetailPage />} />
          <Route path="/inquiries/new" element={<InquiryFormularPage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};
export default App;
