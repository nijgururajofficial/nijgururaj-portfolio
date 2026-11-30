import { Group, Mesh, TorusGeometry, Vector3, BoxGeometry, CylinderGeometry } from 'three';
import { HexField, GearTrain, Timeline, Embers, lathe, cyl, pipe, rivets, gearGeometry, clamp01 } from '../kit';
import { SITES } from '../world';
import type { Site, SiteCtx } from './types';

/**
 * MindHub, the inference citadel. A FastAPI keep unscrews out of the map; a rotating gateway
 * ring reaches out to four provider towers, and their answers stream back as embers. A vault
 * of rotating cages holds the search index, and a portcullis gate guards entry and billing.
 */
export function buildMindHub({ mats, mapTex }: SiteCtx): Site {
  const s = SITES.mindhub;
  const group = new Group();
  group.position.set(s.x, s.h, s.z);
  const tl = new Timeline();
  const PIT = -2.3;

  const field = new HexField(s.x, s.z, -0.17, s.pit + 0.7, mapTex, mats.tile);
  group.add(field.group);

  // the keep: four turned sections that unscrew upward out of the pit
  const keep = new Group();
  group.add(keep);
  const sections: [number, [number, number][], keyof typeof mats][] = [
    [0, [[0, 0], [2.3, 0], [2.3, 0.35], [2.0, 0.5], [1.9, 1.6], [2.08, 1.75], [2.08, 1.95], [0, 1.95]], 'iron'],
    [1.95, [[0, 0], [1.72, 0], [1.72, 0.2], [1.52, 0.32], [1.46, 1.8], [1.62, 1.95], [1.62, 2.1], [0, 2.1]], 'brassWorn'],
    [4.05, [[0, 0], [1.28, 0], [1.16, 0.16], [1.1, 1.5], [1.32, 1.66], [1.32, 1.82], [0, 1.82]], 'iron'],
    [5.87, [[0, 0], [0.95, 0], [1.25, 0.4], [1.25, 0.62], [0.62, 0.84], [0.28, 1.7], [0.05, 2.6], [0, 2.6]], 'brass'],
  ];
  sections.forEach(([y, prof, mat], i) => {
    const part = lathe(prof, mats[mat], 56);
    part.position.y = y;
    const band = new Mesh(new TorusGeometry(prof[1][0] * 1.02, 0.07, 10, 64), mats.brass);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.12;
    part.add(band, rivets(prof[1][0] * 0.98, 0.32, 18, mats.gold, 0.055));
    keep.add(part);
    tl.rise(part, 0.3 + i * 0.08, 0.52 + i * 0.08, y - PIT + 2.4, 0.5);
  });
  const lampTop = new Mesh(new CylinderGeometry(0.12, 0.12, 0.5, 16), mats.lamp);
  lampTop.position.y = 8.6;
  keep.add(lampTop);
  tl.grow(lampTop, 0.86, 0.94);

  // floor gears turning around the keep
  const train = new GearTrain();
  const crown = { teeth: 40, module: 0.2, thickness: 0.28, spokes: 8 };
  const side = { teeth: 16, module: 0.2, thickness: 0.28, spokes: 5 };
  train.add(crown, mats.brass, -1, 0, 0.18);
  train.add(side, mats.copper, 0, 0, 0.18);
  train.add(side, mats.copper, 0, Math.PI, 0.18);
  train.add({ teeth: 10, module: 0.2, thickness: 0.28 }, mats.brass, 1, -0.9, 0.18);
  group.add(train.group);
  train.meshes.forEach((m, i) => tl.rise(m, 0.24 + i * 0.03, 0.44 + i * 0.03, 2.6));

  // the gateway ring and its four arms
  const gateway = new Group();
  gateway.position.y = 4.7;
  const ring = new Mesh(new TorusGeometry(2.7, 0.14, 14, 96), mats.gold);
  ring.rotation.x = Math.PI / 2;
  const ring2 = new Mesh(new TorusGeometry(2.45, 0.05, 8, 96), mats.copper);
  ring2.rotation.x = Math.PI / 2;
  gateway.add(ring, ring2);
  keep.add(gateway);
  tl.grow(gateway, 0.66, 0.8);

  // providers: four towers with spinning gear heads and a lamp
  const providers = ['OpenAI', 'Gemini', 'Anthropic', 'Bedrock'];
  const heads: Mesh[] = [];
  const streams = [];
  const provTags = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const px = Math.cos(a) * 6.4, pz = Math.sin(a) * 6.4;
    const t = new Group();
    t.position.set(px, 0, pz);
    t.add(lathe([[0, 0], [0.75, 0], [0.75, 0.2], [0.55, 0.3], [0.48, 2.8], [0.62, 2.95], [0.62, 3.1], [0, 3.1]], mats.iron, 32));
    const head = new Mesh(gearGeometry({ teeth: 12, module: 0.16, thickness: 0.18 }), mats.brass);
    head.position.y = 3.25;
    const lamp = new Mesh(new CylinderGeometry(0.1, 0.16, 0.42, 12), mats.lamp);
    lamp.position.y = 3.55;
    t.add(head, lamp);
    heads.push(head);
    group.add(t);
    tl.rise(t, 0.46 + k * 0.05, 0.68 + k * 0.05, 5.5, 0.25);
    const arm = pipe([new Vector3(px, 3.3, pz), new Vector3(px * 0.7, 4.6, pz * 0.7), new Vector3(Math.cos(a) * 2.8, 4.75, Math.sin(a) * 2.8)], 0.08, mats.copper);
    group.add(arm.mesh);
    tl.add(0.74 + k * 0.025, 0.86 + k * 0.025, (v) => { arm.mesh.visible = v > 0.02; arm.mesh.scale.setScalar(Math.max(0.001, v)); arm.mesh.position.set(px * (1 - v), 3.3 * (1 - v), pz * (1 - v)); });
    streams.push(arm.curve);
    provTags.push({ label: providers[k], at: new Vector3(px, 4.2, pz), small: true });
  }
  const embers = new Embers(streams, 7, 0xffa25c, 0.42, 0.22); // provider → gateway: answers streaming home
  group.add(embers.points);

  // the vault: rotating cages around the search index
  const vault = new Group();
  vault.position.set(0, 0, -7.0);
  vault.add(cyl(0.85, 2.2, mats.ironDark, 32));
  const cages = [0, 1].map((i) => {
    const c = new Mesh(new TorusGeometry(1.25 - i * 0.18, 0.06, 8, 64), i ? mats.copper : mats.brass);
    c.position.y = 1.5;
    vault.add(c);
    return c;
  });
  const cap = lathe([[0, 0], [1.0, 0], [0.4, 0.5], [0, 0.6]], mats.brass, 32);
  cap.position.y = 2.2;
  vault.add(cap);
  group.add(vault);
  tl.rise(vault, 0.44, 0.66, 4.6, 0.25);

  // the gate: two posts and a portcullis that lifts at the end
  const gate = new Group();
  gate.position.set(0, 0, 7.2);
  for (const sx of [-1.3, 1.3]) {
    const post = cyl(0.3, 2.9, mats.iron, 16);
    post.position.x = sx;
    gate.add(post);
  }
  const lintel = new Mesh(new BoxGeometry(3.2, 0.42, 0.6), mats.brassWorn);
  lintel.position.y = 3.0;
  lintel.castShadow = true;
  const portcullis = new Group();
  for (let i = -3; i <= 3; i++) {
    const bar = new Mesh(new BoxGeometry(0.08, 2.4, 0.08), mats.ironDark);
    bar.position.set(i * 0.33, 1.3, 0);
    portcullis.add(bar);
  }
  gate.add(lintel, portcullis);
  group.add(gate);
  tl.rise(gate, 0.5, 0.72, 4.8);
  tl.add(0.86, 0.97, (k) => (portcullis.position.y = k * 1.7));

  tl.add(0, 0.42, (k) => field.apply(k), (x) => x);

  let built = 0;
  return {
    group,
    tags: [
      { label: 'FastAPI keep', at: new Vector3(0, 7.4, 0) },
      { label: 'AI gateway', at: new Vector3(-2.7, 5.2, 0) },
      { label: 'OpenSearch vault', at: new Vector3(0, 3.4, -7.0) },
      { label: 'Auth & billing gate', at: new Vector3(0, 3.7, 7.2) },
      ...provTags,
    ],
    assemble(t) {
      built = clamp01((t - 0.85) / 0.15);
      tl.apply(t);
    },
    update(time, b) {
      const k = Math.min(b, built);
      train.update(time * 0.35 * k);
      gateway.rotation.y = time * 0.25 * k;
      heads.forEach((h, i) => (h.rotation.y = time * (0.9 + i * 0.1) * k));
      cages[0].rotation.set(Math.PI / 2 + Math.sin(time * 0.4) * 0.5 * k, time * 0.6 * k, 0);
      cages[1].rotation.set(time * 0.5 * k, 0, Math.PI / 2);
      embers.update(time, k);
    },
  };
}
