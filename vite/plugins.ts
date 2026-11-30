import { existsSync, readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import type { Plugin } from 'vite';

/**
 * <!-- @include content/case/mindhub.html level=2 -->
 * Inlines an HTML partial. Inside the partial, {{H1}} and {{H2}} become heading
 * tags one and two levels below `level`, so the same case study can be a drawer
 * (h2/h3) inside index.html and a standalone page (h1/h2) under /work.
 */
export function htmlPartials(root: string, siteUrl: string): Plugin {
  const INCLUDE = /<!--\s*@include\s+([^\s]+)(?:\s+level=(\d))?\s*-->/g;
  const expand = (html: string, depth = 0): string =>
    html.replace(INCLUDE, (_m, file: string, level?: string) => {
      if (depth > 3) throw new Error(`Partial nesting too deep at ${file}`);
      const path = resolve(root, file);
      if (!existsSync(path)) throw new Error(`Missing partial: ${file}`);
      const top = Number(level ?? 2);
      const body = readFileSync(path, 'utf8')
        .replaceAll('{{H1}}', `h${top}`)
        .replaceAll('{{H2}}', `h${top + 1}`)
        .replaceAll('{{H3}}', `h${top + 2}`);
      return expand(body, depth + 1);
    });

  return {
    name: 'html-partials',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => expand(html).replaceAll('{{SITE_URL}}', siteUrl.replace(/\/$/, '')),
    },
    handleHotUpdate({ file, server }) {
      if (relative(root, file).startsWith('content')) {
        server.ws.send({ type: 'full-reload' });
        return [];
      }
    },
  };
}

/** Warns when the résumé the HUD links to has not been added yet. */
export function resumeCheck(root: string): Plugin {
  return {
    name: 'resume-check',
    buildStart() {
      if (!existsSync(resolve(root, 'public/resume.pdf'))) {
        this.warn('public/resume.pdf is missing. The Résumé links will 404 until you add the file.');
      }
    },
  };
}

/** Emits sitemap.xml and robots.txt for the site URL. */
export function sitemap(siteUrl: string, paths: string[]): Plugin {
  const base = siteUrl.replace(/\/$/, '');
  return {
    name: 'sitemap',
    apply: 'build',
    buildStart() {
      if (base.includes('example.com')) {
        this.warn('SITE_URL in vite.config.ts is still the placeholder. Set it to your domain before deploying.');
      }
    },
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      const urls = paths
        .map((p) => `  <url><loc>${base}${p}</loc><lastmod>${today}</lastmod></url>`)
        .join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`,
      });
    },
  };
}
