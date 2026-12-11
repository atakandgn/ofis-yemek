import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run server` varsayılan olarak 3001'de çalışır (PORT ile değiştirilebilir).
const apiTarget = `http://localhost:${process.env.PORT ?? '3001'}`;

export default defineConfig({
  server: {
    port: 3000,
    host: '0.0.0.0',
    // Geliştirmede API ve Socket.IO (Kafa Topu, Halı Saha) aynı origin'den görünsün:
    // istemci `window.location.origin` kullanır, istekler Express sunucusuna aktarılır.
    proxy: {
      '/api': { target: apiTarget },
      '/socket.io': { target: apiTarget, ws: true },
    },
  },
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Az değişen kütüphaneler ayrı pakette: uygulama güncellense de
        // tarayıcı bunları önbellekten kullanır.
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom", "react-toastify"],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  }
});
