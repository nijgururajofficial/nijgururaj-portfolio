/**
 * Renders the still images used by poster mode (no WebGL, or a slow device) and the
 * Open Graph image, straight from the real scene. Run with the dev server up:
 *   npm run dev   (in another terminal)
 *   npm run posters
 */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { BASE, GPU_ARGS, waitForStage, scrollToRealm } from './shared.ts';

const out = resolve(import.meta.dirname, '../public/posters');
mkdirSync(out, { recursive: true });

const shots = [
  { name: 'land', width: 1600, height: 1000 },
  { name: 'port', width: 800, height: 1200 },
];

const browser = await chromium.launch({ args: GPU_ARGS });
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: 1 });
    await page.goto(`${BASE}/?tier=2`, { waitUntil: 'networkidle' });
    await waitForStage(page);
    for (let i = 0; i < 6; i++) {
      await scrollToRealm(page, i);
      await page.waitForTimeout(300);
      const dataUrl = await page.evaluate(async (idx) => {
        const w = window as unknown as { __stage: { renderStill(i: number): Promise<void> } };
        await w.__stage.renderStill(idx);
        return (document.querySelector('#stage') as HTMLCanvasElement).toDataURL('image/png');
      }, i);
      const png = Buffer.from(dataUrl.split(',')[1], 'base64');
      const base = resolve(out, `r0${i}-${shot.name}`);
      await sharp(png).avif({ quality: 52, effort: 6 }).toFile(`${base}.avif`);
      await sharp(png).webp({ quality: 80 }).toFile(`${base}.webp`);
      console.log(`posters/r0${i}-${shot.name}  ✓`);
    }
    await page.close();
  }

  // Open Graph card: the Meridian overview of the whole map
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await og.goto(`${BASE}/?tier=2`, { waitUntil: 'networkidle' });
  await waitForStage(og);
  await scrollToRealm(og, 5);
  await og.waitForTimeout(300);
  const ogUrl = await og.evaluate(async () => {
    const w = window as unknown as { __stage: { renderStill(i: number, centred?: boolean): Promise<void> } };
    await w.__stage.renderStill(5, true);
    return (document.querySelector('#stage') as HTMLCanvasElement).toDataURL('image/png');
  });
  await sharp(Buffer.from(ogUrl.split(',')[1], 'base64')).png({ compressionLevel: 9 }).toFile(resolve(out, '../og.png'));
  console.log('og.png  ✓');
} finally {
  await browser.close();
}
