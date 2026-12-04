import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/chrome.css';
import './styles/atlas.css';
import './styles/letter.css';
import { initContact } from './ui/contact';
import { initLetter } from './ui/letter';
import { initSound } from './ui/sound';
import { initTransitions, go, glide, initSettle } from './ui/motion';
import type { AtlasHandle, AtlasPick } from './atlas/Atlas';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sections = [...document.querySelectorAll<HTMLElement>('section[data-scene]')];
const cards = sections.map((s) => s.querySelector<HTMLElement>('.title-card')!);
const questions = sections.map((s) => s.querySelector<HTMLElement>('.chapter-q'));
const railLinks = [...document.querySelectorAll<HTMLAnchorElement>('.chapters a')];
const rail = document.querySelector<HTMLElement>('.chapters');
const railBar = document.querySelector<HTMLElement>('.chapters-bar');
const credits = document.querySelector<HTMLElement>('#credits')!;
const hud = document.querySelector<HTMLElement>('.hud');

initContact();
initTransitions();
let letterOpen = false;
const sound = initSound(sections, credits);
initLetter((open) => { letterOpen = open; sound.duck(open); });

if (root.classList.contains('gl')) startAtlas();

/** Wraps each word in a mask so titles can rise into place word by word. */
function splitWords(el: HTMLElement) {
  const words = (el.textContent ?? '').trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const mask = document.createElement('span');
    mask.className = 'w';
    mask.style.setProperty('--i', String(i));
    const inner = document.createElement('span');
    inner.textContent = w;
    mask.append(inner);
    el.append(mask, i < words.length - 1 ? ' ' : '');
  });
}

function startAtlas() {
  cards.forEach((c) => c.querySelector<HTMLElement>('.tc-title') && splitWords(c.querySelector<HTMLElement>('.tc-title')!));
  questions.forEach((q) => q?.querySelector<HTMLElement>('span') && splitWords(q.querySelector<HTMLElement>('span')!));

  /* ---------- layout ---------- */
  let tops: number[] = [], spans: number[] = [], vh = innerHeight, creditsTop = 0;
  const boxes: { left: number; right: number; height: number }[] = [];
  const measure = () => {
    vh = innerHeight;
    sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      tops[i] = r.top + scrollY;
      spans[i] = Math.max(1, r.height - vh * 0.4);
      cards[i].style.setProperty('--card-h', `${cards[i].offsetHeight}px`);
      const cr = cards[i].getBoundingClientRect();
      boxes[i] = { left: cr.left, right: cr.right, height: cards[i].offsetHeight };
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
    damped = reducedMotion ? target : damped + (target - damped) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(target - damped) < 0.3) damped = target;
  };

  /* ---------- title cards and the chapter rail ---------- */
  const local = (i: number, y: number) => Math.min(1, Math.max(0, (y - tops[i]) / spans[i]));
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const shown: number[] = cards.map(() => -1);
  const asked: number[] = cards.map(() => -1);
  const dirs: number[] = cards.map(() => 0);
  const qDirs: number[] = cards.map(() => 0);
  let current = -1;
  // the name rises in once the fonts are ready, then the prologue hands over to the scroll
  let intro = reducedMotion ? 1 : 0, introAt = 0;
  void document.fonts.ready.then(() => (introAt = performance.now() + 250));
  const setDir = (el: HTMLElement, store: number[], i: number, d: number) => {
    if (store[i] !== d) { store[i] = d; el.style.setProperty('--dir', String(d)); }
  };
  const updateUi = (now: number) => {
    if (intro < 1 && introAt) intro = 1 - (1 - Math.min(1, Math.max(0, (now - introAt) / 1900))) ** 3;
    const y = damped;
    sections.forEach((_, i) => {
      const t = local(i, y);
      const last = i === sections.length - 1;
      let show: number;
      // the card lands as the camera settles, and leaves upward before the next flight
      if (i === 0) show = Math.min(intro, 1 - smooth(0.42, 0.7, t));
      else if (last) show = smooth(0.3, 0.46, t);
      else show = smooth(0.3, 0.46, t) * (1 - smooth(0.76, 0.88, t));
      if (y < tops[i] - 1 || (y > tops[i] + spans[i] + vh && !last)) show = 0;
      setDir(cards[i], dirs, i, i === 0 ? (intro < 1 ? 1 : -1) : t < 0.62 ? 1 : -1);
      // the question plays while the camera is still high in the air; the answer lands with it
      const qEl = questions[i];
      if (qEl) {
        const ask = y < tops[i] - 1 ? 0 : smooth(0.01, 0.07, t) * (1 - smooth(0.2, 0.27, t));
        const a = Math.round(ask * 1000) / 1000;
        if (a !== asked[i]) { asked[i] = a; qEl.style.setProperty('--q', String(a)); }
        setDir(qEl, qDirs, i, t < 0.14 ? 1 : -1);
      }
      const q = Math.round(show * 1000) / 1000;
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
    railBar?.style.setProperty('--p', String(Math.min(1, Math.max(0, y / Math.max(1, creditsTop - vh)))));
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
    if (w / h >= 1) return cards[i].classList.contains('right') ? [b.left / 2, h / 2] : [(b.right + w) / 2, h / 2];
    const sheetTop = h - 86 - b.height;
    return [w / 2, Math.max(70, (64 + sheetTop) / 2 + 10)];
  };

  /* ---------- machines as doors: hover to outline, click to open the case study ---------- */
  const hint = document.querySelector<HTMLElement>('.atlas-hint');
  let mouse: { x: number; y: number } | null = null;
  let pointerKind = 'mouse', hovered: AtlasPick | null = null, armed: string | null = null, tick = 0;
  const passThrough = (el: Element | null) =>
    !!el?.closest('a, button, input, textarea, dialog, .hud, .chapters, .credits, .foot, .title-card[data-visible]');
  const setHover = (p: AtlasPick | null, x = 0, y = 0, touch = false) => {
    if (p?.href !== hovered?.href) atlas?.highlight(p?.href ?? null);
    hovered = p;
    root.classList.toggle('over-machine', !!p && !touch);
    if (!hint) return;
    hint.classList.toggle('on', !!p);
    if (p) {
      hint.textContent = touch ? `Tap again to open the ${p.label}` : `Open the ${p.label} →`;
      hint.style.setProperty('--hx', `${Math.min(x, innerWidth - hint.offsetWidth - 24)}px`);
      hint.style.setProperty('--hy', `${Math.min(y, innerHeight - 60)}px`);
    }
  };
  addEventListener('pointermove', (e) => {
    pointerKind = e.pointerType;
    mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; setHover(null); });
  addEventListener('pointerdown', (e) => (pointerKind = e.pointerType), { passive: true });
  addEventListener('click', (e) => {
    if (!atlas || letterOpen || passThrough(e.target as Element)) return;
    const p = atlas.pick(e.clientX, e.clientY);
    if (!p) { if (armed) { armed = null; setHover(null); } return; }
    // on touch the first tap shows what it is, the second opens it
    if (pointerKind !== 'mouse' && armed !== p.href) { armed = p.href; setHover(p, e.clientX, e.clientY, true); return; }
    go(p.href);
  });
  const hover = () => {
    if (!atlas || !mouse || letterOpen) { if (hovered && !armed) setHover(null); return; }
    const p = passThrough(document.elementFromPoint(mouse.x, mouse.y)) ? null : atlas.pick(mouse.x, mouse.y);
    setHover(p, mouse.x, mouse.y);
  };

  const loop = (now: number) => {
    requestAnimationFrame(loop);
    step(now);
    updateUi(now);
    if (tick++ % 3 === 0) hover();
    // once the credits cover the screen, or a letter is open, the map has nothing to show
    atlas?.setPaused(scrollY > creditsTop + 2 || letterOpen);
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

  // Each chapter rests where its camera has landed and its card is fully in: the shot to settle on.
  const holdY = (i: number) => tops[i] + spans[i] * (i === 0 ? 0 : i === sections.length - 1 ? 0.62 : 0.68);
  // Distant jumps fade through night rather than racing the camera across the whole map.
  const cut = document.createElement('div');
  cut.className = 'cut';
  cut.setAttribute('aria-hidden', 'true');
  document.body.append(cut);
  const cutTo = (y: number) => {
    if (reducedMotion) { scrollTo({ top: y, behavior: 'instant' }); damped = y; return; }
    cut.classList.add('on');
    setTimeout(() => {
      scrollTo({ top: y, behavior: 'instant' });
      damped = y;
      requestAnimationFrame(() => cut.classList.remove('on'));
    }, 380);
  };
  const jumpTo = (i: number) => {
    if (Math.abs(i - current) > 1) cutTo(holdY(i));
    else void glide(holdY(i));
  };
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    const id = a.getAttribute('href')!.slice(1);
    const i = sections.findIndex((s) => s.id === id);
    if (i < 0 && id !== 'credits') return;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (i < 0) cutTo(creditsTop);
      else jumpTo(i);
      history.replaceState(null, '', `#${id}`);
    });
  });
  // "Skip the journey" goes straight to the credits, and takes keyboard focus with it.
  document.querySelectorAll<HTMLElement>('[data-skip]').forEach((b) => b.addEventListener('click', () => {
    cutTo(creditsTop);
    const h = document.getElementById('cr-h');
    h?.setAttribute('tabindex', '-1');
    setTimeout(() => h?.focus({ preventScroll: true }), 420);
  }));
  // When scrolling stops near a chapter's resting shot, glide the last stretch onto it.
  initSettle(
    () => sections.slice(1).map((_, k) => holdY(k + 1)),
    () => vh * 0.42,
    () => !letterOpen && scrollY < creditsTop - vh * 0.5,
  );
  // Tabbing into a card that is faded out brings its chapter on screen.
  cards.forEach((c, i) => c.addEventListener('focusin', () => {
    if (shown[i] < 0.5) { scrollTo({ top: holdY(i), behavior: 'instant' }); damped = holdY(i); }
  }));
  if (location.hash) {
    const i = sections.findIndex((s) => `#${s.id}` === location.hash);
    if (i > 0) requestAnimationFrame(() => { measure(); scrollTo({ top: holdY(i), behavior: 'instant' }); damped = holdY(i); });
  }
}
