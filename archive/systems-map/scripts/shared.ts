import type { Page } from 'playwright';

export const BASE = process.env.BASE ?? 'http://localhost:5173';

/** Launch flags that give headless Chromium a GPU-backed WebGL context where the OS allows it. */
export const GPU_ARGS = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=metal', '--enable-unsafe-swiftshader'];

/** Waits until the lazily loaded stage exists and has drawn its first frame. */
export async function waitForStage(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean((window as unknown as { __stage?: unknown }).__stage) && document.documentElement.classList.contains('stage-ready'), null, { timeout: 60_000 });
}

/** Scrolls to realm i's framed shot (the top of its hold window). */
export async function scrollToRealm(page: Page, i: number): Promise<void> {
  await page.evaluate((idx) => {
    const s = document.querySelectorAll<HTMLElement>('section.realm')[idx];
    const top = idx === 0 ? 0 : Math.round(s.getBoundingClientRect().top + scrollY + 0.18 * s.offsetHeight);
    scrollTo({ top, behavior: 'instant' });
  }, i);
}
