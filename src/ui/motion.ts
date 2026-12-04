/**
 * Motion helpers shared by the atlas and the case pages:
 * - glide(): an eased scroll to a position that any wheel, touch or key cancels at once;
 * - initSettle(): after scrolling stops near a resting shot, glide the last stretch onto it;
 * - initTransitions() / go(): a curtain between pages, naming where you're headed.
 * All of it steps aside for prefers-reduced-motion.
 */
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeInOut = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);

let glideId = 0;
let gliding = false;
export const isGliding = () => gliding;

/** Scrolls to `to` along an eased curve. Resolves when it arrives or the visitor takes over. */
export function glide(to: number, ms?: number): Promise<void> {
  const from = scrollY;
  const dist = to - from;
  if (Math.abs(dist) < 2 || reducedMotion) {
    scrollTo({ top: to, behavior: 'instant' });
    return Promise.resolve();
  }
  const duration = ms ?? Math.min(2200, Math.max(700, Math.abs(dist) / innerHeight * 520));
  const id = ++glideId;
  gliding = true;
  return new Promise((done) => {
    const stop = () => {
      if (id !== glideId) return;
      gliding = false;
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => removeEventListener(e, cancel));
      done();
    };
    const cancel = () => { glideId++; gliding = false; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => removeEventListener(e, cancel)); done(); };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => addEventListener(e, cancel, { passive: true }));
    const t0 = performance.now();
    const step = (now: number) => {
      if (id !== glideId) return;
      const k = Math.min(1, (now - t0) / duration);
      scrollTo({ top: from + dist * easeInOut(k), behavior: 'instant' });
      if (k < 1) requestAnimationFrame(step);
      else stop();
    };
    requestAnimationFrame(step);
  });
}

/**
 * When scrolling comes to rest within `radius` px of one of `points()`, glide onto it, so the
 * page always settles on a composed shot. Off while `enabled()` is false.
 */
export function initSettle(points: () => number[], radius: () => number, enabled: () => boolean): void {
  if (reducedMotion) return;
  let timer = 0;
  addEventListener('scroll', () => {
    clearTimeout(timer);
    if (gliding) return;
    timer = window.setTimeout(() => {
      if (gliding || !enabled()) return;
      const y = scrollY, r = radius();
      let best: number | null = null;
      for (const p of points()) if (Math.abs(p - y) < r && (best === null || Math.abs(p - y) < Math.abs(best - y))) best = p;
      if (best !== null && Math.abs(best - y) > 4) void glide(best, Math.min(1100, Math.max(520, Math.abs(best - y) * 2.2)));
    }, 170);
  }, { passive: true });
}

/* ---------- the curtain between pages ---------- */

const KEY = 'atlas-curtain';
const PLACES: [RegExp, string][] = [
  [/\/work\/mindhub/, 'MindHub'], [/\/work\/s3cura/, 'S3CURA'], [/\/work\/rag/, 'Enterprise RAG'],
  [/\/work\/signals/, 'The signal pipeline'], [/\/work\/tess/, 'The TESS hunter'], [/\/work\/kerr/, 'The Kerr renderer'],
  [/^\/(index\.html)?$/, 'The atlas'],
];
const placeOf = (url: URL) => PLACES.find(([re]) => re.test(url.pathname))?.[1] ?? 'Next page';

let curtain: HTMLElement | null = null;
const makeCurtain = () => {
  if (curtain) return curtain;
  curtain = document.createElement('div');
  curtain.className = 'curtain';
  curtain.setAttribute('aria-hidden', 'true');
  curtain.innerHTML = '<div class="curtain-inner"><span class="curtain-k">Setting course for</span><span class="curtain-name"></span><i class="curtain-line"></i></div>';
  document.body.append(curtain);
  return curtain;
};

/** Leaves for `href` behind the curtain. */
export function go(href: string): void {
  const url = new URL(href, location.href);
  if (reducedMotion) { location.href = url.href; return; }
  const c = makeCurtain();
  c.querySelector('.curtain-name')!.textContent = placeOf(url);
  try { sessionStorage.setItem(KEY, placeOf(url)); } catch { /* no curtain on arrival then */ }
  c.classList.remove('lift');
  c.classList.add('drop');
  setTimeout(() => (location.href = url.href), 720);
}

/** Lifts the curtain on arrival and draws it for links to the other pages of the site. */
export function initTransitions(): void {
  let arriving: string | null = null;
  try { arriving = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* storage off */ }
  if (arriving && !reducedMotion) {
    const c = makeCurtain();
    c.querySelector('.curtain-name')!.textContent = arriving;
    c.classList.add('drop', 'instant');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      c.classList.remove('instant');
      setTimeout(() => { c.classList.remove('drop'); c.classList.add('lift'); }, 160);
    }));
  }
  // coming back with the browser's back button restores the page as it was left: curtain and all
  addEventListener('pageshow', (e) => { if (e.persisted && curtain) curtain.className = 'curtain'; });
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/(\.html|\/)$/.test(url.pathname)) return;
    if (url.pathname === location.pathname) return; // in-page anchors scroll; the atlas handles those
    e.preventDefault();
    go(url.href);
  });
}
