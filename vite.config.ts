import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this repo at https://tanzir71.github.io/loanassay/, so the base path must match the repo name.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'offline-demo',
      apply: 'build',
      transformIndexHtml(_html, ctx) {
        if (!ctx.path.endsWith('/demo/index.html')) return;
        return [
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content:
                "default-src 'self'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:",
            },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
  ],
  // The public build can only use fictional, in-memory data. The private build
  // has a separate Vite config and resolves the normal server transport.
  resolve: {
    alias: [
      {
        find: /^\.\/workspace-api$/,
        replacement: fileURLToPath(new URL('./src/demo/transport.ts', import.meta.url)),
      },
    ],
  },
  build: {
    rolldownOptions: {
      input: [
        'index.html',
        'demo/index.html',
        ...['document-intake', 'policy-training', 'brand-voice'].map(
          (slug) => 'industries/' + slug + '/index.html',
        ),
      ],
    },
  },
  base: '/loanassay/',
});
