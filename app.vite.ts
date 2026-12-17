import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Private server bundle. It is deliberately outside the GitHub Pages build.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: { outDir: 'app-dist', rolldownOptions: { input: 'app.html' } },
});
