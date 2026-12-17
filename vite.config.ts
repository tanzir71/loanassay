import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this repo at https://tanzir71.github.io/loanassay/, so the base path must match the repo name.
export default defineConfig({
  plugins: [react()],
  base: '/loanassay/',
});
