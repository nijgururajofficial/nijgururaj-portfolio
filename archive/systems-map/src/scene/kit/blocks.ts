import {
  Group, Mesh, BoxGeometry, CylinderGeometry, EdgesGeometry, LineSegments, LineBasicMaterial, LineDashedMaterial,
  LineLoop, BufferGeometry, MeshStandardMaterial, Color, Vector3, type Object3D,
} from 'three';
import { C } from '../materials';
import { conduit, type Shared } from './conduit';
import { part, applyRise, localT, type Part } from './parts';
import type { TagDef, RealmPart } from '../realms/types';

export type Tone = 'base' | 'accent' | 'store' | 'ghost';
type V3 = [number, number, number];

const ACCENT = new Color(C.accent);

const bodyMat = (tone: Tone) =>
  new MeshStandardMaterial({
    color: tone === 'accent' ? C.bodyAccent : tone === 'store' ? C.store : tone === 'ghost' ? C.accent : C.body,
    roughness: 0.62,
    metalness: 0.15,
    emissive: C.accent,
    emissiveIntensity: tone === 'accent' ? 0.12 : 0,
    transparent: tone === 'ghost',
    opacity: tone === 'ghost' ? 0.08 : 1,
    depthWrite: tone !== 'ghost',
  });
const edgeColor = (tone: Tone) => (tone === 'accent' ? C.accent : tone === 'ghost' ? C.line : C.line);

/**
 * One element of a diagram: solid bodies outlined with crisp 1px edges, the same
 * language as the cards' borders. setHot() lights the whole piece in cobalt.
 */
export class Piece {
  readonly group = new Group();
  readonly hit: Object3D[] = [];
  private bodies: { m: MeshStandardMaterial; base: number }[] = [];
  private lines: { m: LineBasicMaterial; base: Color }[] = [];
  private level = 0;

  addMesh(mesh: Mesh, tone: Tone, threshold = 20): Mesh {
    const m = mesh.material as MeshStandardMaterial;
    this.bodies.push({ m, base: m.emissiveIntensity });
    const edges = new LineSegments(new EdgesGeometry(mesh.geometry, threshold), new LineBasicMaterial({ color: edgeColor(tone) }));
    edges.raycast = () => undefined;
    mesh.add(edges);
    this.lines.push({ m: edges.material as LineBasicMaterial, base: new Color(edgeColor(tone)) });
    this.group.add(mesh);
    if (tone !== 'ghost') this.hit.push(mesh);
    return mesh;
  }

  addLine(line: LineSegments | LineLoop, color: number): void {
    const m = line.material as LineBasicMaterial;
    this.lines.push({ m, base: new Color(color) });
    line.raycast = () => undefined;
    if (!line.parent) this.group.add(line);
  }

  setHot(h: number): void {
    if (Math.abs(h - this.level) < 0.002) return;
    this.level = h;
    this.bodies.forEach(({ m, base }) => (m.emissiveIntensity = base + h * 0.5));
    this.lines.forEach(({ m, base }) => m.color.copy(base).lerp(ACCENT, h));
  }
}

/* ---------- shapes (positions are the bottom-centre of the shape) ---------- */

export function box(p: Piece, w: number, h: number, d: number, at: V3, tone: Tone = 'base'): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), bodyMat(tone));
  m.position.set(at[0], at[1] + h / 2, at[2]);
  return p.addMesh(m, tone);
}

function circle(r: number, y: number, color: number): LineLoop {
  const pts: Vector3[] = [];
  for (let i = 0; i < 64; i++) pts.push(new Vector3(Math.cos((i / 64) * Math.PI * 2) * r, y, Math.sin((i / 64) * Math.PI * 2) * r));
  return new LineLoop(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color }));
}

/** A data store: the classic database cylinder, with ring lines. */
export function store(p: Piece, r: number, h: number, at: V3, rings = 2): Mesh {
  const m = new Mesh(new CylinderGeometry(r, r, h, 48), bodyMat('store'));
  m.position.set(at[0], at[1] + h / 2, at[2]);
  p.addMesh(m, 'store', 30);
  for (let k = 1; k <= rings; k++) {
    const c = circle(r * 1.004, -h / 2 + (h * k) / (rings + 1), C.line);
    m.add(c);
    p.addLine(c, C.line);
  }
  return m;
}

/** A stack of thin sheets: documents, articles, messages. */
export function sheets(p: Piece, n: number, w: number, d: number, at: V3, gap = 0.12, tone: Tone = 'base'): Mesh[] {
  return Array.from({ length: n }, (_, k) => box(p, w, 0.05, d, [at[0] + (k % 2) * 0.05, at[1] + k * gap, at[2]], tone));
}

/** A dashed boundary (a cluster, a cloud account): edges only. */
export function frame(p: Piece, w: number, h: number, d: number, at: V3): LineSegments {
  const line = new LineSegments(new EdgesGeometry(new BoxGeometry(w, h, d)), new LineDashedMaterial({ color: C.line, dashSize: 0.28, gapSize: 0.18 }));
  line.computeLineDistances();
  line.position.set(at[0], at[1] + h / 2, at[2]);
  p.addLine(line, C.line);
  return line;
}

/** A thin translucent layer with an outline. */
export function layer(p: Piece, w: number, d: number, at: V3, accent = false): Mesh {
  const m = new Mesh(new BoxGeometry(w, 0.06, d), bodyMat('ghost'));
  m.position.set(at[0], at[1], at[2]);
  p.addMesh(m, accent ? 'accent' : 'ghost');
  return m;
}

/* ---------- a diagram: pieces that rise, links that draw on, tags, numbered parts ---------- */

export interface LinkOpts { y?: number; dir?: 1 | -1; pulse?: number; speed?: number; count?: number; straight?: boolean; lift?: number; radius?: number }

export class Diagram {
  readonly group = new Group();
  readonly parts: RealmPart[] = [];
  readonly tags: TagDef[] = [];
  private rises: Part[] = [];
  private links: ReturnType<typeof conduit>[] = [];
  private shared: Shared;

  constructor(shared: Shared) {
    this.shared = shared;
  }

  /** A new piece. Give it a part number to tie it to a numbered line on the card. */
  piece(o: { part?: number; caseId?: string; delay?: number; depth?: number } = {}): Piece {
    const p = new Piece();
    this.group.add(p.group);
    this.rises.push(part(p.group, o.depth ?? 2.4, o.delay ?? 0.1));
    if (o.part) {
      const existing = this.parts.find((x) => x.id === o.part);
      if (existing) existing.pieces.push(p);
      else this.parts.push({ id: o.part, caseId: o.caseId, pieces: [p] });
    }
    return p;
  }

  /** A link between two points, routed like a circuit trace unless `straight`. Pulses show data moving. */
  link(a: V3, b: V3, o: LinkOpts = {}) {
    const y = o.y ?? Math.max(a[1], b[1]);
    const A = new Vector3(...a), B = new Vector3(...b);
    const pts = o.straight || (Math.abs(a[0] - b[0]) < 0.05 || Math.abs(a[2] - b[2]) < 0.05)
      ? [A, A.clone().lerp(B, 0.5).setY(y + (o.lift ?? (o.straight ? 0.6 : 0))), B]
      : (() => {
          const mx = (a[0] + b[0]) / 2;
          return [A, new Vector3(mx, y, a[2]), new Vector3(mx, y, b[2]), B];
        })();
    const c = conduit(pts, this.shared, {
      radius: o.radius ?? 0.035,
      base: C.lineSoft,
      pulse: o.pulse ?? C.signal,
      speed: o.speed ?? 0.35,
      count: o.count ?? 2,
      dir: o.dir ?? 1,
    });
    this.group.add(c.mesh);
    this.links.push(c);
    return c;
  }

  tag(label: string, at: V3, o: { part?: number; minor?: boolean; align?: 'start' | 'end' } = {}): void {
    this.tags.push({ label, at: new Vector3(...at), part: o.part, minor: o.minor, align: o.align });
  }

  assemble(a: number): void {
    applyRise(this.rises, a);
    const draw = localT(a, 0.55, 0.45);
    this.links.forEach((l) => {
      l.material.uniforms.uDraw.value = draw;
      l.mesh.visible = draw > 0.001;
    });
  }
}
