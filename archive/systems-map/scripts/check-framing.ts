/**
 * Framing check: for every viewport and realm, scroll to the framed shot, let the camera
 * settle, and confirm the monument never overlaps its card and stays mostly on screen.
 * Screenshots land in artifacts/framing/. Run with the dev server up: npm run check:framing
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { BASE, GPU_ARGS, waitForStage, scrollToRealm } from './shared.ts';

const ALL = [
  [375, 812], [768, 1024], [1280, 800], [1440, 900], [1920, 1080], [2560, 1080], [3440, 1440],
] as const;
// ONLY=375x812,1440x900 limits the run to some viewports
const only = process.env.ONLY?.split(',');
const VIEWPORTS = only ? ALL.filter(([w, h]) => only.includes(`${w}x${h}`)) : ALL;
const MIN_ON_SCREEN = 0.85;

interface Framing { realm: number; overlap: boolean; onScreen: number; settled: boolean }

const dir = resolve(import.meta.dirname, '../artifacts/framing');
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: GPU_ARGS });
const failures: string[] = [];
const rows: string[] = [];

try {
  for (const [width, height] of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(`${BASE}/?tier=1&debug`, { waitUntil: 'networkidle' });
    await waitForStage(page);
    for (let i = 0; i < 6; i++) {
      await scrollToRealm(page, i);
      const settled = await page
        .waitForFunction(
          (idx) => {
            const f = (window as unknown as { __framing?: Framing }).__framing;
            return Boolean(f && f.realm === idx && f.settled);
          },
          i,
          { timeout: 30_000 },
        )
        .then(() => true, () => false);
      await page.waitForTimeout(400);
      const f = (await page.evaluate(() => (window as unknown as { __framing: Framing }).__framing)) as Framing;
      if (!settled) {
        const y = await page.evaluate(() => scrollY);
        rows.push(`${`${width}×${height}`.padEnd(11)} realm 0${i}  did not settle (framing reports realm 0${f?.realm}, scrollY ${y})  ✗`);
        failures.push(`${width}×${height} realm 0${i} (no settle)`);
        await page.screenshot({ path: resolve(dir, `${width}x${height}-r0${i}.png`) });
        continue;
      }
      await page.screenshot({ path: resolve(dir, `${width}x${height}-r0${i}.png`) });
      const ok = !f.overlap && f.onScreen >= MIN_ON_SCREEN;
      rows.push(`${`${width}×${height}`.padEnd(11)} realm 0${i}  overlap ${f.overlap ? 'YES' : 'no '}  on screen ${(f.onScreen * 100).toFixed(0).padStart(3)}%  ${ok ? '✓' : '✗'}`);
      if (!ok) failures.push(`${width}×${height} realm 0${i}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}

console.log(rows.join('\n'));
if (failures.length) {
  console.error(`\n${failures.length} framing problem(s): ${failures.join(', ')}`);
  process.exit(1);
}
console.log(`\nAll ${rows.length} shots frame cleanly. Screenshots: artifacts/framing/`);
