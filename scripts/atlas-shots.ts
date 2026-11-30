/**
 * Stills of the atlas at chosen moments of each chapter, for reviewing the camera, the machines
 * and the title cards together. Run with the dev server up:
 *   node scripts/atlas-shots.ts                     (desktop and phone, the default moments)
 *   VIEWS=desktop AT=mindhub:0.62,s3cura:0.3 node scripts/atlas-shots.ts
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { BASE, GPU_ARGS } from './shared.ts';

const out = resolve(import.meta.dirname, '../artifacts/atlas');
mkdirSync(out, { recursive: true });
const all = {
  desktop: { width: 1440, height: 900 },
  wide: { width: 2560, height: 1080 },
  laptop: { width: 1280, height: 720 },
  mobile: { width: 390, height: 844 },
};
const views = (process.env.VIEWS ?? 'desktop,mobile').split(',') as (keyof typeof all)[];
const moments = (process.env.AT ?? 'prologue:0,prologue:0.6,mindhub:0.12,mindhub:0.4,mindhub:0.7,s3cura:0.4,s3cura:0.7,foundry:0.4,foundry:0.7,observatory:0.4,observatory:0.7,write:0.5')
  .split(',').map((m) => { const [id, t] = m.split(':'); return { id, t: Number(t) }; });

const browser = await chromium.launch({ args: GPU_ARGS });
try {
  for (const name of views) {
    const v = all[name];
    const page = await browser.newPage({ viewport: v, deviceScaleFactor: 1, hasTouch: name === 'mobile', isMobile: name === 'mobile' });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
    const t0 = Date.now();
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.documentElement.classList.contains('atlas-ready') || !document.documentElement.classList.contains('gl'), null, { timeout: 60000 });
    console.log(`${name}: map ready in ${Date.now() - t0} ms`);
    for (const m of moments) {
      await page.evaluate(({ id, t }) => {
        const s = document.getElementById(id)!;
        const r = s.getBoundingClientRect();
        const top = r.top + scrollY + Math.max(1, r.height - innerHeight * 0.4) * t;
        scrollTo({ top, behavior: 'instant' });
      }, m);
      await page.waitForTimeout(2200);
      await page.screenshot({ path: resolve(out, `${name}-${m.id}-${String(m.t).replace('.', '')}.png`) });
    }
    const fps = await page.evaluate(() => new Promise<number>((done) => {
      let n = 0; const s = performance.now();
      const f = () => { n++; if (performance.now() - s < 2000) requestAnimationFrame(f); else done((n * 1000) / (performance.now() - s)); };
      requestAnimationFrame(f);
    }));
    console.log(`${name}: ~${fps.toFixed(0)} fps headless`);
    if (errors.length) console.log(`${name} console:\n  ${[...new Set(errors)].join('\n  ')}`);
    await page.close();
  }
} finally {
  await browser.close();
}
