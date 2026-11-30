import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/chrome.css';
import './styles/atlas.css';
import { initContact } from './ui/contact';
import type { AtlasHandle } from './atlas/Atlas';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sections = [...document.querySelectorAll<HTMLElement>('section[data-scene]')];
const cards = sections.map((s) => s.querySelector<HTMLElement>('.title-card')!);
const railLinks = [...document.querySelectorAll<HTMLAnchorElement>('.chapters a')];
const rail = document.querySelector<HTMLElement>('.chapters');
const railBar = document.querySelector<HTMLElement>('.chapters-bar');
const credits = document.querySelector<HTMLElement>('#credits')!;
const hud = document.querySelector<HTMLElement>('.hud');

initContact();

if (root.classList.contains('gl')) startAtlas();

function startAtlas() {
  /* ---------- layout ---------- */
  let tops: number[] = [], spans: number[] = [], vh = innerHeight, creditsTop = 0;
  const boxes: { right: number; height: number }[] = [];
  const measure = () => {
    vh = innerHeight;
    sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      tops[i] = r.top + scrollY;
      spans[i] = Math.max(1, r.height - vh * 0.4);
      cards[i].style.setProperty('--card-h', `${cards[i].offsetHeight}px`);
      boxes[i] = { right: cards[i].getBoundingClientRect().right, height: cards[i].offsetHeight };
    });
    creditsTop = credits.getBoundingClientRect().top + scrollY;
  };
  measure();

  /* ---------- damped scroll: the camera eases after the page, never against it ---------- */
  let damped = scrollY, lastT = performance.now();
  const step = (now: number) => {
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    const target = scrollY;
    damped = reducedMotion ? target : damped + (target - damped) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - damped) < 0.3) damped = target;
  };

  /* ---------- title cards and the chapter rail ---------- */
  const local = (i: number, y: number) => Math.min(1, Math.max(0, (y - tops[i]) / spans[i]));
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const shown: number[] = cards.map(() => -1);
  let current = -1;
  const updateUi = () => {
    const y = damped;
    sections.forEach((_, i) => {
      const t = local(i, y);
      const last = i === sections.length - 1;
      let show: number;
      if (i === 0) show = 1 - smooth(0.42, 0.7, t);
      else if (last) show = smooth(0.2, 0.36, t);
      else show = smooth(0.2, 0.34, t) * (1 - smooth(0.8, 0.94, t));
      if (y < tops[i] - 1 || (y > tops[i] + spans[i] + vh && !last)) show = 0;
      const q = Math.round(show * 100) / 100;
      if (q !== shown[i]) {
        shown[i] = q;
        cards[i].style.setProperty('--show', String(q));
        cards[i].toggleAttribute('data-visible', q > 0.4);
      }
    });
    let idx = 0;
    for (let k = 0; k < sections.length; k++) if (scrollY >= tops[k] - vh * 0.5) idx = k;
    if (idx !== current) {
      current = idx;
      railLinks.forEach((a, k) => (k === idx ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
    }
    railBar?.style.setProperty('--p', String(Math.min(1, Math.max(0, scrollY / Math.max(1, creditsTop - vh)))));
    rail?.classList.toggle('away', scrollY > creditsTop - vh * 0.6);
  };

  /* ---------- the atlas itself, loaded after the words are on screen ---------- */
  let atlas: AtlasHandle | null = null;
  const blocked = () => {
    const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
    cards.forEach((c, i) => {
      if (shown[i] <= 0.05) return;
      const r = c.getBoundingClientRect();
      out.push({ x0: r.left - 40, y0: r.top - 30, x1: r.right + 40, y1: r.bottom + 30 });
    });
    if (hud) out.push({ x0: 0, y0: 0, x1: innerWidth, y1: hud.offsetHeight + 10 });
    if (rail) { const r = rail.getBoundingClientRect(); out.push({ x0: r.left - 20, y0: r.top - 20, x1: r.right + 20, y1: innerHeight }); }
    return out;
  };

  // The subject sits in the middle of whatever the title card leaves free.
  const frameCenter = (i: number): [number, number] => {
    const w = innerWidth, h = innerHeight, b = boxes[i];
    if (!b || cards[i].classList.contains('center')) return [w / 2, w / h >= 1 ? h / 2 : h * 0.6];
    if (w / h >= 1) return [(b.right + w) / 2, h / 2];
    const sheetTop = h - 86 - b.height;
    return [w / 2, Math.max(70, (64 + sheetTop) / 2 + 10)];
  };

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    step(now);
    updateUi();
    // once the credits cover the screen the map has nothing to show
    atlas?.setPaused(scrollY > creditsTop + 2);
  };
  requestAnimationFrame(loop);

  const coarse = matchMedia('(pointer: coarse)').matches;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const quality: 1 | 2 = coarse || mem < 4 || Math.min(screen.width, screen.height) < 700 ? 1 : 2;
  const fallBack = (err: unknown) => {
    console.warn('The map could not start, showing the plain page instead.', err);
    root.classList.remove('gl');
  };
  import('./atlas/Atlas')
    .then(({ createAtlas }) => createAtlas({
      canvas: document.querySelector<HTMLCanvasElement>('#atlas')!,
      tags: document.querySelector<HTMLElement>('.atlas-tags')!,
      sections,
      scroll: () => damped,
      blocked,
      frameCenter,
      quality,
      reducedMotion,
    }))
    .then((a) => {
      atlas = a;
      requestAnimationFrame(() => root.classList.add('atlas-ready'));
      (window as Window & { __atlas?: AtlasHandle }).__atlas = a;
    })
    .catch(fallBack);
  document.querySelector<HTMLCanvasElement>('#atlas')?.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallBack('context lost'); });

  /* ---------- resize, chapter jumps, keyboard focus ---------- */
  let rz = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => { measure(); atlas?.relayout(); });
  });
  new ResizeObserver(() => { measure(); atlas?.relayout(); }).observe(document.body);

  // A chapter link lands on the moment the machine has finished assembling, not on the section's first pixel.
  const holdY = (i: number) => tops[i] + spans[i] * (i === 0 ? 0 : i === sections.length - 1 ? 0.5 : 0.62);
  const jumpTo = (i: number) => {
    const far = Math.abs(i - current) > 1 || reducedMotion;
    scrollTo({ top: holdY(i), behavior: far ? 'instant' : 'smooth' });
    if (far) damped = holdY(i);
  };
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    const id = a.getAttribute('href')!.slice(1);
    const i = sections.findIndex((s) => s.id === id);
    if (i < 0) return;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      jumpTo(i);
      history.replaceState(null, '', `#${id}`);
    });
  });
  // Tabbing into a card that is faded out brings its chapter on screen.
  cards.forEach((c, i) => c.addEventListener('focusin', () => {
    if (shown[i] < 0.5) { scrollTo({ top: holdY(i), behavior: 'instant' }); damped = holdY(i); }
  }));
  if (location.hash) {
    const i = sections.findIndex((s) => `#${s.id}` === location.hash);
    if (i > 0) requestAnimationFrame(() => { measure(); scrollTo({ top: holdY(i), behavior: 'instant' }); damped = holdY(i); });
  }
}
