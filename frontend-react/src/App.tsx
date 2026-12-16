import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './contexts/ThemeContext';
import { ErrorBoundary } from './components/shared/error-boundary';
import { TemuOrders } from './pages/temu/orders';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ErrorBoundary>
          <BrowserRouter>
            <main className="min-h-screen bg-background dark:bg-dark-background p-4 md:p-6">
              <Routes>
                <Route path="/temu" element={<TemuOrders />} />
                <Route path="*" element={<Navigate to="/temu" replace />} />
              </Routes>
            </main>
          </BrowserRouter>
        </ErrorBoundary>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
