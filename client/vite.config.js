import { defineConfig } from 'vite';

export default defineConfig({

  base: './',
  server: {
    port: 5173,
    open: true,

    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});