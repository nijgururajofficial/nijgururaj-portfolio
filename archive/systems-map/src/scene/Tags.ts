import { Vector3, type Camera } from 'three';
import type { Region } from '../ui/layout';

interface Item {
  realm: number; part?: number; world: Vector3; minor: boolean; end: boolean;
  node: HTMLElement; on: boolean; hot: boolean; w: number;
}

const v = new Vector3();
const overlaps = (a: Region, b: Region) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * HTML labels pinned to world points, styled like the cards' chips. A numbered tag shows
 * the same badge as its card line, so the two read as one figure.
 */
export class Tags {
  private items: Item[] = [];
  private root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  add(realm: number, label: string, world: Vector3, minor = false, part?: number, align: 'start' | 'end' = 'start'): void {
    const node = document.createElement('span');
    node.className = minor ? 'tag minor' : 'tag';
    if (part) {
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(part);
      node.appendChild(num);
    }
    node.appendChild(document.createTextNode(label));
    this.root.appendChild(node);
    this.items.push({ realm, part, world, minor, end: align === 'end', node, on: false, hot: false, w: 0 });
  }

  setHot(realm: number, part: number | null): void {
    for (const t of this.items) {
      const hot = part !== null && t.realm === realm && t.part === part;
      if (hot !== t.hot) {
        t.hot = hot;
        t.node.classList.toggle('hot', hot);
      }
    }
  }

  update(camera: Camera, vw: number, vh: number, weights: number[], blocked: Region[], portrait: boolean): void {
    const placed: Region[] = [];
    // numbered tags claim space first, then names, then minor labels
    const ordered = [...this.items].sort((a, b) => Number(!a.part) - Number(!b.part) || Number(a.minor) - Number(b.minor));
    for (const t of ordered) {
      let on = weights[t.realm] > 0.7 && !(t.minor && portrait);
      let x = 0, y = 0;
      if (on) {
        v.copy(t.world).project(camera);
        on = v.z < 1 && v.z > -1;
        x = (v.x * 0.5 + 0.5) * vw;
        y = (-v.y * 0.5 + 0.5) * vh;
        if (!t.w) t.w = t.node.offsetWidth || 120; // measured once; the tag is laid out even while hidden
        if (t.end) x -= t.w;
        const r = { x0: x - 4, y0: y - 12, x1: x + t.w + 4, y1: y + 12 };
        on = on && r.x0 > 8 && r.x1 < vw - 8 && r.y0 > 0 && r.y1 < vh - 8;
        on = on && !blocked.some((b) => overlaps(r, b)) && !placed.some((p) => overlaps(r, p));
        if (on) placed.push(r);
      }
      if (on) t.node.style.transform = `translate3d(${x.toFixed(1)}px, ${(y - 10).toFixed(1)}px, 0)`;
      if (on !== t.on) {
        t.on = on;
        t.node.classList.toggle('on', on);
      }
    }
  }

  hideAll(): void {
    this.items.forEach((t) => {
      t.on = false;
      t.node.classList.remove('on');
    });
  }
}
