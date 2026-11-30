import { Diagram, box, store, layer } from '../kit/blocks';
import { C } from '../materials';
import type { Realm, RealmCtx } from './types';

/**
 * 00 · Overview. The hero card says "AI platforms, distributed systems & cloud
 * infrastructure", so the scene is exactly that stack: three layers, bottom to top.
 */
export function buildOverview({ shared }: RealmCtx): Realm {
  const d = new Diagram(shared);

  const infra = d.piece({ delay: 0, depth: 3 });
  layer(infra, 11, 7, [0, 0.7, 0]);
  [-3.6, -1.2, 1.2, 3.6].forEach((x) => box(infra, 1.0, 0.7, 1.0, [x, 0.73, -1.5]));
  store(infra, 0.6, 0.9, [-2.0, 0.73, 1.8]);
  store(infra, 0.6, 0.9, [2.0, 0.73, 1.8]);

  const dist = d.piece({ delay: 0.15, depth: 3 });
  layer(dist, 11, 7, [0, 3.0, 0]);
  const ring: [number, number, number][] = Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    return [Math.cos(a) * 3.4, 3.03, Math.sin(a) * 2.2];
  });
  ring.forEach((p) => box(dist, 0.7, 0.55, 0.7, p));

  const ai = d.piece({ delay: 0.3, depth: 3 });
  layer(ai, 11, 7, [0, 5.3, 0], true);
  box(ai, 2.2, 0.9, 1.8, [0, 5.33, 0], 'accent');
  const providers: [number, number][] = [[-3.6, -1.8], [3.6, -1.8], [-3.6, 1.8], [3.6, 1.8]];
  providers.forEach(([x, z]) => box(ai, 0.9, 0.5, 0.9, [x, 5.33, z]));

  ring.forEach((p, k) => {
    const q = ring[(k + 1) % ring.length];
    d.link([p[0], 3.3, p[2]], [q[0], 3.3, q[2]], { straight: true, lift: 0.15, pulse: C.accent, count: 1, speed: 0.3 });
  });
  [[-3.6, -1.5, 0], [3.6, -1.5, 2], [-2.0, 1.8, 3], [2.0, 1.8, 5]].forEach(([x, z, k]) => {
    const r = ring[k];
    d.link([x, 1.45, z], [r[0], 3.03, r[2]], { straight: true, lift: 0, pulse: C.signal, count: 1, speed: 0.45 });
  });
  [1, 4].forEach((k) => {
    const r = ring[k];
    d.link([r[0], 3.58, r[2]], [0, 5.33, 0], { straight: true, lift: 0, pulse: C.signal, count: 1, speed: 0.45 });
  });
  providers.forEach(([x, z]) => d.link([0, 5.7, 0], [x, 5.6, z], { straight: true, lift: 0.1, pulse: C.accent, count: 1, speed: 0.35 }));

  d.tag('AI platforms', [5.6, 5.4, 3.5], { align: 'end' });
  d.tag('Distributed systems', [5.6, 3.1, 3.5], { align: 'end' });
  d.tag('Cloud infrastructure', [5.6, 0.8, 3.5], { align: 'end' });

  return {
    group: d.group,
    tags: d.tags,
    parts: d.parts,
    assemble() { /* the overview builds itself on load, not on scroll */ },
    update(time) {
      d.assemble(Math.min(1, time / 2.2));
      d.group.rotation.y = Math.sin(time * 0.12) * 0.16;
    },
  };
}
