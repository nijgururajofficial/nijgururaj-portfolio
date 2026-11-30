/**
 * Visual review: captures every section of a page on desktop and phone after scrolling
 * through once (so reveal animations have run). Run with the dev server up:
 *   npm run screens                 (home page)
 *   PAGES=/work/tess.html npm run screens
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { BASE, GPU_ARGS } from './shared.ts';

const out = resolve(import.meta.dirname, '../artifacts/screens');
mkdirSync(out, { recursive: true });
const pages = (process.env.PAGES ?? '/').split(',');
const views = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const browser = await chromium.launch({ args: GPU_ARGS });
try {
  for (const path of pages) {
    for (const v of views) {
      const page = await browser.newPage({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: 1 });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += v.height * 0.6) {
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
        await page.waitForTimeout(160);
      }
      const slug = path === '/' ? 'home' : path.replace(/[/.]/g, '-').replace(/^-|-html$/g, '');
      const ids = await page.evaluate(() => [...document.querySelectorAll('main > section, main > header, .case-hero')].map((s, i) => s.id || `s${i}`));
      let n = 0;
      for (const id of ids) {
        await page.evaluate((sid) => {
          const s = document.getElementById(sid) ?? document.querySelectorAll('main > section, main > header, .case-hero')[Number(sid.slice(1))];
          const top = (s as HTMLElement).getBoundingClientRect().top + scrollY - 70;
          scrollTo({ top: Math.max(0, top), behavior: 'instant' });
        }, id);
        await page.waitForTimeout(1300);
        await page.screenshot({ path: resolve(out, `${slug}-${v.name}-${String(n++).padStart(2, '0')}-${id}.png`) });
      }
      if (errors.length) console.log(`${slug} ${v.name} errors:\n  ${errors.join('\n  ')}`);
      console.log(`${slug} ${v.name}: ${ids.length} shots`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
