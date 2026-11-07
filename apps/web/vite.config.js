import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// em desenvolvimento, /api vai para a API local: mesma origem, sem CORS
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  css: { preprocessorOptions: { scss: { quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'] } } },
});
