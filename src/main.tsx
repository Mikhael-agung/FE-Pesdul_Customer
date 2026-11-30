import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './auth/AuthContext';
import { CartProvider } from './cart/CartContext';
import { Splash } from './components/Splash';
import App from './App';
import './index.css';
import { TableProvider } from './context/TableContext';

const qc = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 15_000 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash>
      <QueryClientProvider client={qc}>
        <BrowserRouter>
          <TableProvider>
            <AuthProvider>
              <CartProvider>
                <App />
              </CartProvider>
            </AuthProvider>
          </TableProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </Splash>
  </StrictMode>,
);
