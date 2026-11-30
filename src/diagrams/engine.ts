import { animate, prefersReducedMotion } from '../gl/core';

export type Shape = 'box' | 'db' | 'doc' | 'queue';
export type Flow = 'req' | 'data' | 'both' | 'ctl';

export interface DNode { id: string; label: string; sub?: string; col: number; row: number; part?: number; accent?: boolean; small?: boolean; shape?: Shape }
export interface DEdge { from: string; to: string; flow: Flow }
export interface DGroup { label: string; nodes: string[] }
export interface DSpec { cols: number; rows: number; nodes: DNode[]; edges: DEdge[]; groups?: DGroup[] }

const NS = 'http://www.w3.org/2000/svg';
const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
};

interface Geo { cw: number; rh: number; pad: number; w: number; h: number; sw: number; sh: number; label: number; sub: boolean }
const GEO: Record<'full' | 'compact', Geo> = {
  full: { cw: 136, rh: 84, pad: 22, w: 116, h: 56, sw: 96, sh: 40, label: 15.5, sub: true },
  compact: { cw: 108, rh: 72, pad: 16, w: 92, h: 44, sw: 92, sh: 44, label: 15, sub: false },
};

type Pt = [number, number];

/** Polyline with rounded corners. */
function rounded(pts: Pt[], r = 10): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const ax = x - ((x - px) / l1) * rr, ay = y - ((y - py) / l1) * rr;
    const bx = x + ((nx - x) / l2) * rr, by = y + ((ny - y) / l2) * rr;
    d += ` L${ax.toFixed(1)} ${ay.toFixed(1)} Q${x} ${y} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return `${d} L${lx} ${ly}`;
}

const FLOW = {
  req: { color: '#e2c48c', speed: 115 },
  data: { color: '#ff9a52', speed: 140 },
  ctl: { color: '#9e8f75', speed: 40 },
} as const;

interface Packet { path: SVGPathElement; len: number; dir: 1 | -1; speed: number; offset: number; core: SVGCircleElement; halo: SVGCircleElement }

/**
 * An animated system diagram. Nodes sit on a grid; edges are routed orthogonally with
 * rounded corners; packets of light travel along edges (blue requests, orange data).
 * focus(part) dims everything but one numbered part, matching the card's numbered points.
 */
export class FlowDiagram {
  readonly svg: SVGSVGElement;
  onHover?: (part: number | null) => void;
  private packets: Packet[] = [];
  private nodeEls = new Map<string, SVGGElement>();
  private edgeEls: { e: DEdge; path: SVGPathElement }[] = [];
  private spec: DSpec;

  constructor(host: HTMLElement, spec: DSpec, compact = false) {
    this.spec = spec;
    const g = GEO[compact ? 'compact' : 'full'];
    const W = spec.cols * g.cw + g.pad * 2, H = spec.rows * g.rh + g.pad * 2;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: `dg${compact ? ' compact' : ''}`, 'aria-hidden': 'true' });
    this.svg = svg;
    const uid = Math.random().toString(36).slice(2, 7);
    const defs = el('defs', {}, svg);
    const grad = el('linearGradient', { id: `f${uid}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#1d1610' }, grad);
    el('stop', { offset: 1, 'stop-color': '#130e0a' }, grad);
    const agrad = el('linearGradient', { id: `a${uid}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#3a2a16' }, agrad);
    el('stop', { offset: 1, 'stop-color': '#21170c' }, agrad);
    const blur = el('filter', { id: `b${uid}`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: 7 }, blur);

    const pos = new Map<string, { x: number; y: number; w: number; h: number }>();
    for (const n of spec.nodes) {
      const w = n.small ? g.sw : g.w, h = n.small ? g.sh : g.h;
      pos.set(n.id, { x: g.pad + n.col * g.cw + g.cw / 2, y: g.pad + n.row * g.rh + g.rh / 2, w, h });
    }

    const groups = el('g', { class: 'groups' }, svg);
    for (const gr of spec.groups ?? []) {
      const ps = gr.nodes.map((id) => pos.get(id)!);
      const x0 = Math.min(...ps.map((p) => p.x - p.w / 2)) - 14, x1 = Math.max(...ps.map((p) => p.x + p.w / 2)) + 14;
      const y0 = Math.min(...ps.map((p) => p.y - p.h / 2)) - 14, y1 = Math.max(...ps.map((p) => p.y + p.h / 2)) + 28;
      const gg = el('g', { class: 'group' }, groups);
      el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 16 }, gg);
      const t = el('text', { x: x1 - 14, y: y1 - 10, 'text-anchor': 'end' }, gg);
      t.textContent = gr.label.toUpperCase();
    }

    const edges = el('g', { class: 'edges' }, svg);
    const packets = el('g', { class: 'packets' }, svg);
    for (const e of spec.edges) {
      const A = pos.get(e.from)!, B = pos.get(e.to)!;
      const dx = B.x - A.x, dy = B.y - A.y;
      let pts: Pt[];
      if (Math.abs(dx) > g.cw * 0.5) {
        const s: Pt = [A.x + Math.sign(dx) * A.w / 2, A.y], t: Pt = [B.x - Math.sign(dx) * B.w / 2, B.y];
        const mx = (s[0] + t[0]) / 2;
        pts = Math.abs(s[1] - t[1]) < 1 ? [s, t] : [s, [mx, s[1]], [mx, t[1]], t];
      } else {
        const s: Pt = [A.x, A.y + Math.sign(dy) * A.h / 2], t: Pt = [B.x, B.y - Math.sign(dy) * B.h / 2];
        const my = (s[1] + t[1]) / 2;
        pts = Math.abs(s[0] - t[0]) < 1 ? [s, t] : [s, [s[0], my], [t[0], my], t];
      }
      const path = el('path', { d: rounded(pts), class: `edge ${e.flow}` }, edges);
      this.edgeEls.push({ e, path });
      const len = path.getTotalLength();
      const add = (flow: 'req' | 'data' | 'ctl', dir: 1 | -1, n: number) => {
        for (let k = 0; k < n; k++) {
          const halo = el('circle', { r: 5.5, fill: FLOW[flow].color, opacity: 0.18 }, packets);
          const core = el('circle', { r: 2.4, fill: FLOW[flow].color }, packets);
          this.packets.push({ path, len, dir, speed: FLOW[flow].speed * (0.85 + Math.random() * 0.3), offset: (k + Math.random() * 0.5) / n, core, halo });
        }
      };
      const n = Math.max(1, Math.round(len / 150));
      if (e.flow === 'both') { add('req', 1, n); add('data', -1, n); }
      else add(e.flow, 1, e.flow === 'ctl' ? 1 : n);
    }

    const nodes = el('g', { class: 'nodes' }, svg);
    for (const n of spec.nodes) {
      const p = pos.get(n.id)!;
      const x0 = p.x - p.w / 2, y0 = p.y - p.h / 2;
      const ng = el('g', { class: `node${n.accent ? ' accent' : ''}`, 'data-id': n.id, ...(n.part ? { 'data-part': n.part } : {}) }, nodes);
      el('rect', { class: 'halo', x: x0, y: y0, width: p.w, height: p.h, rx: 12, filter: `url(#b${uid})` }, ng);
      el('rect', { class: 'body', x: x0, y: y0, width: p.w, height: p.h, rx: 12, fill: `url(#${n.accent ? 'a' : 'f'}${uid})` }, ng);
      const glyph = n.shape ?? 'box';
      if (glyph === 'db') el('path', { class: 'glyph', d: `M${x0 + 10} ${y0 + 11} Q${p.x} ${y0 + 20} ${x0 + p.w - 10} ${y0 + 11}` }, ng);
      if (glyph === 'doc') el('path', { class: 'glyph', d: `M${x0 + p.w - 16} ${y0} V${y0 + 12} H${x0 + p.w}` }, ng);
      if (glyph === 'queue') for (let q = 0; q < 3; q++) el('rect', { class: 'glyph-fill', x: x0 + 9 + q * 5, y: p.y - 7, width: 2.5, height: 14, rx: 1 }, ng);
      const hasSub = g.sub && n.sub && !n.small;
      const label = el('text', { class: 'label', x: p.x, y: hasSub ? p.y - 2 : p.y + 5.5, 'text-anchor': 'middle', 'font-size': n.small ? g.label - 1.5 : g.label }, ng);
      label.textContent = n.label;
      if (hasSub) {
        const sub = el('text', { class: 'sub', x: p.x, y: p.y + 15, 'text-anchor': 'middle' }, ng);
        sub.textContent = n.sub!;
      }
      if (n.part && !n.small) {
        const b = el('g', { class: 'badge' }, ng);
        el('circle', { cx: x0 + 2, cy: y0 + 2, r: 9.5 }, b);
        const t = el('text', { x: x0 + 2, y: y0 + 5.6, 'text-anchor': 'middle' }, b);
        t.textContent = String(n.part);
      }
      if (n.part) {
        ng.addEventListener('pointerenter', () => { this.focus(n.part!); this.onHover?.(n.part!); });
        ng.addEventListener('pointerleave', () => { this.focus(null); this.onHover?.(null); });
      }
      this.nodeEls.set(n.id, ng);
    }

    host.appendChild(svg);
    if (prefersReducedMotion()) {
      packets.remove();
    } else {
      animate(host, (time) => this.tick(time));
    }
  }

  private tick(time: number): void {
    for (const p of this.packets) {
      const u = (((time * p.speed) / p.len + p.offset) % 1 + 1) % 1;
      const pt = p.path.getPointAtLength((p.dir === 1 ? u : 1 - u) * p.len);
      const fade = Math.min(1, u * 8, (1 - u) * 8);
      p.core.setAttribute('cx', pt.x.toFixed(1));
      p.core.setAttribute('cy', pt.y.toFixed(1));
      p.core.setAttribute('opacity', fade.toFixed(2));
      p.halo.setAttribute('cx', pt.x.toFixed(1));
      p.halo.setAttribute('cy', pt.y.toFixed(1));
      p.halo.setAttribute('opacity', (0.18 * fade).toFixed(2));
    }
  }

  /** Dims everything except the nodes of one numbered part and the edges touching them. */
  focus(part: number | null): void {
    if (part === null) {
      this.svg.removeAttribute('data-focus');
      this.nodeEls.forEach((g) => g.classList.remove('on'));
      this.edgeEls.forEach(({ path }) => path.classList.remove('on'));
      return;
    }
    this.svg.setAttribute('data-focus', String(part));
    const on = new Set(this.spec.nodes.filter((n) => n.part === part).map((n) => n.id));
    this.nodeEls.forEach((g, id) => g.classList.toggle('on', on.has(id)));
    this.edgeEls.forEach(({ e, path }) => path.classList.toggle('on', on.has(e.from) || on.has(e.to)));
  }
}
