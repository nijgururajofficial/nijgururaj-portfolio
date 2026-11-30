/** Layout measurements shared by CSS (custom properties) and the WebGL framing. */
import { LAYOUT } from '../scene/realms/layout';

export const isPortrait = () => innerWidth / innerHeight < 1.1;

export function hudHeight(): number {
  return document.querySelector<HTMLElement>('.hud')?.offsetHeight ?? 64;
}

export interface Region { x0: number; y0: number; x1: number; y1: number }

const EDGE = 24; // minimum distance from the left edge of the screen
const RAIL_ZONE = 150; // the right edge is kept for the realm rail and its labels
const GAP = 48; // space between a card and its monument

interface Composition { cardLeft: number; box: Region }

/**
 * Landscape layout: a card and its diagram are placed as one group, centred in the
 * space left of the rail. The diagram's box is as tall as the screen allows, shaped like
 * the diagram, and sits right beside the card, so wide screens don't open a dead gap.
 */
function composition(section: HTMLElement, card: HTMLElement): Composition {
  const vw = innerWidth, vh = innerHeight, hud = hudHeight();
  const w = card.offsetWidth;
  const top = hud + 8, bottom = vh - 16;
  const usable = vw - RAIL_ZONE - EDGE;
  // the box takes the diagram's own proportions: wide, flat diagrams get a wide box
  const ext = LAYOUT[Number(section.dataset.realm)]?.ext ?? [1, 1];
  const size = Math.max(220, Math.min((bottom - top) * (ext[0] / ext[1]), usable - w - GAP));
  const start = EDGE + Math.max(0, (usable - (w + GAP + size)) / 2);
  return section.dataset.side === 'right'
    ? { cardLeft: start + size + GAP, box: { x0: start, x1: start + size, y0: top, y1: bottom } }
    : { cardLeft: start, box: { x0: start + w + GAP, x1: start + w + GAP + size, y0: top, y1: bottom } };
}

/**
 * Positions the cards for the current mode and screen shape:
 * - landscape map: card and monument centred together (inline margins set here);
 * - portrait map: each card is a bottom sheet that never takes more than half the screen.
 */
export function refreshLayout(): void {
  const root = document.documentElement;
  root.style.setProperty('--hud-h', `${hudHeight()}px`);
  const vh = innerHeight;
  const map = root.classList.contains('map');
  const portrait = isPortrait();
  document.querySelectorAll<HTMLElement>('section.realm').forEach((section) => {
    const card = section.querySelector<HTMLElement>('.realm-card');
    if (!card) return;
    card.style.removeProperty('--sheet-top');
    card.style.removeProperty('margin-left');
    card.style.removeProperty('margin-right');
    if (!map) return;
    if (portrait) {
      const h = Math.min(card.scrollHeight, vh * 0.5);
      card.style.setProperty('--sheet-top', `${Math.round(Math.max(vh * 0.5, vh - h - 10))}px`);
      return;
    }
    const { cardLeft } = composition(section, card);
    const s = section.getBoundingClientRect();
    const padL = parseFloat(getComputedStyle(section).paddingLeft) || 0;
    card.style.marginLeft = `${Math.round(cardLeft - s.left - padL)}px`;
    card.style.marginRight = '0px';
  });
}

/** The part of the screen a realm's monument may use while its card is held. */
export function freeRegion(section: HTMLElement): Region {
  const vw = innerWidth, vh = innerHeight;
  const hud = hudHeight();
  const card = section.querySelector<HTMLElement>('.realm-card');
  const last = section.classList.contains('realm-last');
  if (isPortrait()) {
    if (last && card) {
      // the last card scrolls in normally: keep the map above where it sits at the start of the hold
      const topAtHold = card.offsetTop - 0.18 * section.offsetHeight;
      return { x0: 12, x1: vw - 12, y0: hud + 52, y1: Math.max(hud + 172, Math.min(vh - 16, topAtHold - 12)) };
    }
    const sheetTop = card ? parseFloat(card.style.getPropertyValue('--sheet-top')) || vh * 0.52 : vh * 0.52;
    return { x0: 12, x1: vw - 12, y0: hud + 52, y1: sheetTop - 12 };
  }
  if (!card) return { x0: EDGE, x1: vw - RAIL_ZONE, y0: hud + 8, y1: vh - 16 };
  return composition(section, card).box;
}
