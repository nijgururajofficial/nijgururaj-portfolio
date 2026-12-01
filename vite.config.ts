import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { htmlPartials, resumeCheck, sitemap } from './vite/plugins.ts';

/** Your deployed origin. Used for canonical links, Open Graph and the sitemap. */
export const SITE_URL = 'https://example.com';

const root = import.meta.dirname;
export const CASES = ['mindhub', 's3cura', 'rag', 'signals', 'tess', 'kerr'] as const;

export default defineConfig({
  // the letter form reuses the EmailJS settings the previous site kept in Vercel
  envPrefix: ['VITE_', 'REACT_APP_EMAILJS_'],
  plugins: [
    htmlPartials(root, SITE_URL),
    resumeCheck(root),
    sitemap(SITE_URL, ['/', ...CASES.map((c) => `/work/${c}.html`)]),
  ],
  build: {
    target: 'es2022',
    // Three.js is one lazily loaded chunk (~160 KB gzipped) fetched only in map mode.
    // the atlas chunk (three + postprocessing) loads lazily after the words are on screen
    chunkSizeWarningLimit: 850,
    rolldownOptions: {
      input: {
        main: resolve(root, 'index.html'),
        ...Object.fromEntries(CASES.map((c) => [`work-${c}`, resolve(root, `work/${c}.html`)])),
      },
    },
  },
  server: { port: 5173 },
});
