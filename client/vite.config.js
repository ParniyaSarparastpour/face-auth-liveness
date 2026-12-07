import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8'));

export default defineConfig({


  base: './',


  define: {
    __APP_VERSION__: JSON.stringify(version),
  },


  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    open: true,

    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});