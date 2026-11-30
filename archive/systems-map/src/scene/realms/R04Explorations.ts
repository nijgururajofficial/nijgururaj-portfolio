import {
  Mesh, PlaneGeometry, MeshStandardMaterial, CanvasTexture, SRGBColorSpace, Shape, ExtrudeGeometry, TorusGeometry, Vector3,
} from 'three';
import { Diagram, box } from '../kit/blocks';
import { C } from '../materials';
import { drawScreen } from '../../lib/tess';
import { centredShadow } from '../../lib/kerr';
import type { Realm, RealmCtx } from './types';

const tex = (canvas: HTMLCanvasElement) => {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/**
 * 04 · Explorations. ① a TESS console showing the light curve, over the 25-target batch
 * with the validated planet lit; ② the Kerr shadow cut from the true a = 0.9 outline;
 * ③ the ethics question on a slab.
 */
export function buildExplorations({ shared, mats, az }: RealmCtx): Realm {
  const d = new Diagram(shared);
  const normal = new Vector3(Math.sin(az), 0, Math.cos(az));
  const facing = (m: Mesh, at: [number, number, number], push = 0) => {
    m.position.set(at[0], at[1], at[2]).addScaledVector(normal, push);
    m.rotation.y = az;
    return m;
  };

  /* ① TESS */
  const tess = d.piece({ part: 1, caseId: 'tess', delay: 0 });
  box(tess, 0.14, 0.9, 0.14, [-5.8, 0, -1.2]);
  facing(box(tess, 3.6, 2.2, 0.12, [-5.8, 0.9, -1.2]), [-5.8, 2.0, -1.2]);
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024;
  screenCanvas.height = 600;
  const sc = screenCanvas.getContext('2d');
  if (sc) drawScreen(sc, 1024, 600, { bg: '#0f1115', ink: '#e6e8ec', mark: '#ff7a45', rule: '#2a2f3a', label: '#9aa1ad' });
  const screenTex = tex(screenCanvas);
  const screen = new Mesh(new PlaneGeometry(3.4, 2.0), new MeshStandardMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.85, roughness: 0.9 }));
  tess.group.add(facing(screen, [-5.8, 2.0, -1.2], 0.07));
  tess.hit.push(screen);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      box(tess, 0.3, 0.06, 0.3, [-5.8 + (i - 2) * 0.42, 0, 2.6 + (j - 2) * 0.42], i === 1 && j === 3 ? 'accent' : 'base');
    }
  }
  d.tag('TESS · BLS transit search', [-5.8, 3.6, -1.2], { part: 1 });
  d.tag('25 targets · one known planet', [-5.8, 0.5, 3.9], { minor: true });

  /* ② Kerr */
  const kerr = d.piece({ part: 2, caseId: 'kerr', delay: 0.12 });
  box(kerr, 0.14, 1.8, 0.14, [0.4, 0, -0.8]);
  const shape = new Shape();
  centredShadow(0.9, 90).forEach(([x, y], i) => (i ? shape.lineTo(x * 0.21, y * 0.21) : shape.moveTo(x * 0.21, y * 0.21)));
  const lensGeo = new ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  lensGeo.translate(0, 0, -0.05);
  const lens = new Mesh(lensGeo, mats.ink);
  kerr.addMesh(facing(lens, [0.4, 3.0, -0.8]), 'store');
  const ring = new Mesh(new TorusGeometry(1.32, 0.035, 10, 120), mats.accentGlow);
  kerr.group.add(facing(ring, [0.4, 3.0, -0.8]));
  const disks = [1.7, 2.1].map((r) => {
    const t = new Mesh(new TorusGeometry(r, 0.02, 6, 140), mats.muted);
    t.position.set(0.4, 3.0, -0.8);
    t.rotation.set(Math.PI / 2 - 0.22, az, 0, 'YXZ');
    kerr.group.add(t);
    return t;
  });
  box(kerr, 1.5, 0.7, 1.1, [3.1, 0, 2.0]);
  d.tag('Kerr renderer', [0.4, 4.8, -0.8], { part: 2 });
  d.tag('Taichi → Apple Metal GPU', [3.1, 1.2, 2.0], { minor: true });
  d.link([2.35, 0.4, 2.0], [0.4, 0.3, -0.65], { pulse: C.accent, count: 1, speed: 0.3 });

  /* ③ ethics */
  const ethics = d.piece({ part: 3, delay: 0.24 });
  box(ethics, 2.9, 0.25, 0.7, [6.3, 0, 0.8]);
  const slab = facing(box(ethics, 2.7, 1.6, 0.14, [6.3, 0.25, 0.8]), [6.3, 1.05, 0.8]);
  const textCanvas = document.createElement('canvas');
  textCanvas.width = 1024;
  textCanvas.height = 600;
  const textTex = tex(textCanvas);
  const drawText = () => {
    const g = textCanvas.getContext('2d');
    if (!g) return;
    g.fillStyle = '#171a20';
    g.fillRect(0, 0, 1024, 600);
    g.fillStyle = '#9aa1ad';
    g.font = '500 34px "JetBrains Mono Variable", monospace';
    g.fillText('[ ethics ]', 70, 110);
    g.fillStyle = '#e6e8ec';
    g.font = 'italic 300 70px "Fraunces Variable", Georgia, serif';
    ['What do we owe', 'the people who use', 'what we build?'].forEach((line, i) => g.fillText(line, 70, 235 + i * 94));
    g.fillStyle = '#4c7dff';
    g.fillRect(70, 500, 540, 5);
    textTex.needsUpdate = true;
  };
  drawText();
  document.fonts?.load('italic 300 70px "Fraunces Variable"').then(drawText, () => undefined);
  const text = new Mesh(new PlaneGeometry(2.55, 1.5), new MeshStandardMaterial({ map: textTex, emissive: 0xffffff, emissiveMap: textTex, emissiveIntensity: 0.6, roughness: 0.9 }));
  ethics.group.add(facing(text, [slab.position.x, 1.05, slab.position.z], 0.0));
  text.position.addScaledVector(normal, 0.075);
  ethics.hit.push(text);
  d.tag('[ ethics ]', [6.3, 2.6, 0.8], { part: 3 });

  return {
    group: d.group,
    tags: d.tags,
    parts: d.parts,
    assemble: (a) => d.assemble(a),
    update(time) {
      disks.forEach((t, k) => (t.rotation.z = time * (0.25 - k * 0.08)));
    },
  };
}
