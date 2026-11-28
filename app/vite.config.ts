import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// La interfaz vive en web/ y habla con el servidor por /api (mismo origen gracias al proxy).
const puertoApi = process.env.WINAY_PUERTO_API ?? '5190';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: {
    port: 5191,
    strictPort: true,
    proxy: { '/api': { target: `http://127.0.0.1:${puertoApi}`, changeOrigin: false } },
  },
  build: { outDir: '../dist-web', emptyOutDir: true },
});
