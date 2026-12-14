import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const deezerProxy = {
  '/api/deezer': {
    target: 'https://api.deezer.com',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api\/deezer/, ''),
  },
};

export default defineConfig({
  plugins: [react()],
  base: '/servir/',
  server: {
    port: 5173,
    open: true,
    proxy: deezerProxy,
  },
  preview: {
    proxy: deezerProxy,
  },
});
