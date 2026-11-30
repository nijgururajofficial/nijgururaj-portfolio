import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/read.css';
import './styles/map.css';
import './styles/case.css';
import { detect, rememberView, type Mode } from './capabilities';
import { ScrollDirector } from './scroll/ScrollDirector';
import { Hud } from './ui/Hud';
import { initDrawers } from './ui/Drawer';
import { enhanceCases } from './ui/caseEnhance';
import { initContact } from './ui/contact';
import { refreshLayout, hudHeight } from './ui/layout';
import type { StageHandle } from './scene/api';

const html = document.documentElement;
const params = new URLSearchParams(location.search);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const caps = detect();
const sections = [...document.querySelectorAll<HTMLElement>('section.realm')];
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const veil = document.querySelector<HTMLElement>('.veil')!;
const notice = document.querySelector<HTMLElement>('.notice')!;
const director = new ScrollDirector(sections);
if (params.has('debug')) (window as unknown as { __director: ScrollDirector }).__director = director;

let mode: Mode = 'read';
let stage: StageHandle | null = null;
let stageBoot: Promise<StageHandle | null> | null = null;
let postersOk: Promise<boolean> | null = null;

const hud = new Hud(director, {
  onJump: jump,
  onToggleRead: () => void setMode(mode === 'read' ? caps.best : 'read', true),
});

initDrawers({
  onOpen: () => stage?.setPaused(true),
  onClose: () => stage?.setPaused(mode === 'read' || mode === 'poster'),
});
enhanceCases(document);
initContact();

function say(message: string) {
  notice.textContent = message;
  notice.hidden = false;
  setTimeout(() => (notice.hidden = true), 6000);
}

const postersAvailable = () =>
  (postersOk ??= fetch('/posters/r00-land.webp', { method: 'HEAD' }).then((r) => r.ok && (r.headers.get('content-type') ?? '').startsWith('image'), () => false));

function ensureStage(): Promise<StageHandle | null> {
  stageBoot ??= import('./scene/Stage')
    .then(({ createStage }) =>
      createStage({
        canvas,
        director,
        sections,
        tier: caps.tier,
        still: mode === 'still',
        debug: params.has('debug'),
        onReady: () => html.classList.add('stage-ready'),
        onDegrade: (reason) => {
          say(reason === 'context lost'
            ? 'The 3D view stopped, so the map now shows still images.'
            : 'Switched to still images for smoother scrolling.');
          void setMode('poster');
        },
        onRestore: () => {
          if (mode === 'poster' && caps.best !== 'poster') void setMode(caps.best);
        },
        onPartHover: (realm, part) => markPart(realm, part),
        onPartClick: (caseId) => {
          location.hash = `case-${caseId}`;
        },
      }),
    )
    .then((s) => (stage = s))
    .catch((err) => {
      console.warn('The map could not start; showing the read view instead.', err);
      void setMode('poster');
      return null;
    });
  return stageBoot;
}

function scrollToRealm(i: number) {
  if (i <= 0) return;
  const top = mode === 'read'
    ? sections[i].getBoundingClientRect().top + scrollY - hudHeight()
    : director.snapY(i);
  scrollTo({ top, behavior: 'instant' });
  director.cut();
}

async function setMode(next: Mode, remember = false): Promise<void> {
  if (next === 'poster' && !(await postersAvailable())) {
    next = 'read';
    hud.showToggle(caps.best !== 'poster');
  }
  const keep = director.current;
  mode = next;
  if (remember) rememberView(next === 'read' ? 'read' : 'map');
  html.classList.toggle('map', next !== 'read');
  html.classList.toggle('poster', next === 'poster');
  html.classList.toggle('still', next === 'still');
  hud.setReadPressed(next === 'read');
  refreshLayout();
  director.measure();
  scrollToRealm(keep);

  if (next === 'live' || next === 'still') {
    const s = await ensureStage();
    if (!s || mode !== next) return;
    s.setStill(next === 'still');
    s.relayout();
    s.setPaused(false);
  } else {
    stage?.setPaused(true);
  }
}

function focusCard(i: number) {
  const h = sections[i]?.querySelector<HTMLElement>('h1, h2');
  if (!h) return;
  h.setAttribute('tabindex', '-1');
  h.focus({ preventScroll: true });
}

function jump(i: number) {
  i = Math.max(0, Math.min(sections.length - 1, i));
  const top = director.snapY(i);
  const far = Math.abs(i - director.current) > 1;
  if (mode === 'live' && !far && !reduceMotion) {
    scrollTo({ top, behavior: 'smooth' });
    focusCard(i);
    return;
  }
  if (reduceMotion || mode !== 'live') {
    scrollTo({ top, behavior: 'instant' });
    director.cut();
    focusCard(i);
    return;
  }
  // distant realms: cut behind a short fade rather than flying over the whole map
  veil.classList.add('on');
  setTimeout(() => {
    scrollTo({ top, behavior: 'instant' });
    director.cut();
    focusCard(i);
    requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.remove('on')));
  }, 170);
}

/* numbered card lines and the matching parts of the 3D diagram light up together */
function markPart(realm: number, part: number | null) {
  sections[realm]?.querySelectorAll<HTMLElement>('[data-part]').forEach((el) => el.classList.toggle('hot', Number(el.dataset.part) === part));
}
sections.forEach((section, realm) => {
  section.querySelectorAll<HTMLElement>('[data-part]').forEach((el) => {
    const part = Number(el.dataset.part);
    el.addEventListener('pointerenter', () => stage?.highlight(realm, part));
    el.addEventListener('pointerleave', () => stage?.highlight(realm, null));
  });
});

/* posters crossfade with the current realm */
const pictures = [...document.querySelectorAll<HTMLElement>('.posters picture')];
director.onRealm((i) => pictures.forEach((p) => p.classList.toggle('on', Number(p.dataset.realm) === i)));

let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    refreshLayout();
    director.measure();
    stage?.relayout();
  }, 120);
});
document.fonts?.ready.then(() => {
  refreshLayout();
  director.measure();
  stage?.relayout();
});

hud.showToggle(true);
void setMode(caps.prefRead ? 'read' : caps.best).then(() => {
  const idx = sections.findIndex((s) => `#${s.id}` === location.hash);
  if (idx > 0 && mode !== 'read') scrollToRealm(idx);
});
