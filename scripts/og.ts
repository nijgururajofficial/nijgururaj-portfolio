/**
 * Renders public/og.png (the link-preview image) from the atlas prologue at 1200×630.
 * Run with the dev server up: npm run og
 */
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { BASE, GPU_ARGS } from './shared.ts';

const browser = await chromium.launch({ args: GPU_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.documentElement.classList.contains('atlas-ready'), null, { timeout: 60000 });
  await page.addStyleTag({ content: '.chapters, .tc-cue, .hud { display: none !important; }' });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: resolve(import.meta.dirname, '../public/og.png'), clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log('public/og.png ✓');
} finally {
  await browser.close();
}
