import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    allowedHosts: [
      'wj38f7bk-4173.asse.devtunnels.ms',
      '.trycloudflare.com',
    ],
    proxy:  {
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
});