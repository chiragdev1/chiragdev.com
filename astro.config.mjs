// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://chiragdev.com',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // External stylesheets only: the site must run under `style-src 'self'`.
    inlineStylesheets: 'never',
  },
  markdown: {
    // Prism emits class names; Shiki emits style="" attributes that a strict CSP blocks.
    syntaxHighlight: 'prism',
  },
  vite: {
    build: {
      // Never inline scripts/assets as data: or inline tags (strict CSP).
      assetsInlineLimit: 0,
    },
  },
  devToolbar: { enabled: false },
});
