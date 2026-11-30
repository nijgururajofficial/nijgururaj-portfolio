import { PlaneGeometry, Mesh, MeshStandardMaterial, Color, Shape, ExtrudeGeometry, EdgesGeometry, LineSegments, LineBasicMaterial, Group } from 'three';
import { C, type Mats } from './materials';
import { LAYOUT, BOARD_TOP } from './realms/layout';

/**
 * The console floor: a graphite plane with a precise minor/major grid that fades out
 * with distance, plus one raised board per realm, outlined like the cards.
 */
export function createFloor(mats: Mats) {
  const uniforms = {
    uMinor: { value: new Color(0x1a1e26) },
    uMajor: { value: new Color(0x2b313c) },
    uGlow: { value: 0 },
  };
  const material = new MeshStandardMaterial({ color: C.floor, roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uMinor, uMajor;\nuniform float uGlow;\nvarying vec3 vWorld;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 g = vWorld.xz;
        vec2 fw = fwidth(g);
        vec2 minorD = abs(fract(g - 0.5) - 0.5) / max(fw, vec2(1e-4));
        vec2 majorD = abs(fract(g / 5.0 - 0.5) - 0.5) * 5.0 / max(fw, vec2(1e-4));
        float minorL = 1.0 - min(min(minorD.x, minorD.y), 1.0);
        float majorL = 1.0 - min(min(majorD.x, majorD.y), 1.0);
        float fade = 1.0 - smoothstep(60.0, 120.0, length(vWorld.xz - vec2(4.0, -12.0)));
        float lod = 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
        totalEmissiveRadiance += (uMinor * minorL * lod * 0.9 + uMajor * majorL * (1.0 + uGlow * 0.6)) * fade;`,
      );
  };
  const floor = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), material);
  floor.receiveShadow = true;

  const boards = new Group();
  LAYOUT.forEach((e) => {
    if (!e.board) return;
    const [w, d] = e.board;
    const r = 0.6;
    const s = new Shape();
    s.moveTo(-w / 2 + r, -d / 2);
    s.lineTo(w / 2 - r, -d / 2);
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    s.lineTo(w / 2, d / 2 - r);
    s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
    s.lineTo(-w / 2 + r, d / 2);
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    s.lineTo(-w / 2, -d / 2 + r);
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    const geo = new ExtrudeGeometry(s, { depth: BOARD_TOP, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2);
    const board = new Mesh(geo, mats.board);
    board.position.set(e.x, 0, e.z);
    board.receiveShadow = true;
    board.castShadow = true;
    const edges = new LineSegments(new EdgesGeometry(geo, 30), new LineBasicMaterial({ color: C.lineSoft }));
    edges.raycast = () => undefined;
    board.add(edges);
    boards.add(board);
  });

  return { floor, boards, uniforms };
}
