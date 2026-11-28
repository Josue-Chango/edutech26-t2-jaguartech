import { copyFileSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// GitHub Pages solo sirve archivos: no hay servidor, base de datos ni IA. Aquí se publica la demostración que funciona
// sin servidor (portada, juegos de ejemplo y app del estudiante con datos inventados). La portada pasa a ser index.html.
// Las rutas son relativas ("./") porque el sitio vive en https://<usuario>.github.io/<repositorio>/.
const web = path.resolve(import.meta.dirname, 'web');
const salida = path.resolve(import.meta.dirname, 'dist-pages');

const portadaComoInicio = (): Plugin => ({
  name: 'portada-como-inicio',
  closeBundle() {
    copyFileSync(path.join(salida, 'demo.html'), path.join(salida, 'index.html'));
  },
});

export default defineConfig({
  root: 'web',
  base: './',
  plugins: [react(), portadaComoInicio()],
  build: {
    outDir: salida,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        demo: path.join(web, 'demo.html'),
        'juego-demo': path.join(web, 'juego-demo.html'),
        'estudiante-demo': path.join(web, 'estudiante-demo.html'),
      },
    },
  },
});
