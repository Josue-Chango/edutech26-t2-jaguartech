import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Lo que se publica en Netlify: la aplicación real (index.html, que habla con las funciones de /api) y, además,
// las páginas de demostración sin cuenta (demo.html, juegos de ejemplo y app del estudiante con datos inventados).
const web = path.resolve(import.meta.dirname, 'web');

export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: {
    outDir: '../dist-netlify',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: path.join(web, 'index.html'),
        demo: path.join(web, 'demo.html'),
        'juego-demo': path.join(web, 'juego-demo.html'),
        'estudiante-demo': path.join(web, 'estudiante-demo.html'),
      },
    },
  },
});
