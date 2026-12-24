import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './auth/AuthContext';
import { CartProvider } from './cart/CartContext';
import { Splash } from './components/Splash';
import App from './App';
import './index.css';
import { StoreProvider } from './context/StoreProvider';
import { BrandProvider } from './context/BrandProvider';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 15_000 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrandProvider>
      <Splash>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <StoreProvider>
              <AuthProvider>
                <CartProvider>
                  <App />
                </CartProvider>
              </AuthProvider>
            </StoreProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </Splash>
    </BrandProvider>
  </StrictMode>,
);
