/**
 * axe-core pass over the read view, the map view, an open case-study drawer and a
 * standalone case page. Fails on serious or critical violations. Run with the dev server up.
 */
import { chromium, type Page } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { BASE, GPU_ARGS } from './shared.ts';

const targets: { name: string; url: string; prepare?: (p: Page) => Promise<void> }[] = [
  { name: 'read view', url: '/?view=read' },
  { name: 'map view', url: '/?tier=1' },
  { name: 'case drawer', url: '/?tier=1#case-mindhub' },
  { name: 'case page', url: '/work/tess.html' },
  { name: 'reduced motion', url: '/', prepare: (p) => p.emulateMedia({ reducedMotion: 'reduce' }) },
];

const browser = await chromium.launch({ args: GPU_ARGS });
let serious = 0;
try {
  for (const t of targets) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await t.prepare?.(page);
    await page.goto(BASE + t.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    // @axe-core/playwright pins its own playwright-core; the Page API it uses is the same
    const axePage = page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page'];
    const result = await new AxeBuilder({ page: axePage }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    serious += bad.length;
    console.log(`\n${t.name}: ${result.violations.length} violation(s), ${bad.length} serious or critical`);
    for (const v of result.violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node${v.nodes.length > 1 ? 's' : ''})`);
      v.nodes.slice(0, 3).forEach((n) => console.log(`      ${n.target.join(' ')}`));
    }
    await context.close();
  }
} finally {
  await browser.close();
}
process.exit(serious ? 1 : 0);
