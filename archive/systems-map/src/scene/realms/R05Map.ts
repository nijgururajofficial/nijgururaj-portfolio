import { Group, Vector3 } from 'three';
import { conduit } from '../kit/conduit';
import { C } from '../materials';
import { LAYOUT, BOARD_TOP } from './layout';
import type { Realm, RealmCtx } from './types';

/** 05 · Everything on one map: one loop linking the four boards, and each board named. */
export function buildMap({ shared, layout }: RealmCtx): Realm {
  const group = new Group();
  const origin = new Vector3(layout.x, 0, layout.z);
  const stops = [1, 2, 3, 4].map((i) => new Vector3(LAYOUT[i].x, BOARD_TOP + 6, LAYOUT[i].z).sub(origin));
  const loop = conduit(stops, shared, { radius: 0.12, base: C.lineSoft, pulse: C.signal, speed: 0.05, count: 8, closed: true });
  group.add(loop.mesh);

  const names = ['00 Overview', '01 MindHub', '02 S3CURA', '03 Selected systems', '04 Explorations'];
  return {
    group,
    tags: names.map((label, i) => ({ label, at: new Vector3(LAYOUT[i].x, BOARD_TOP + (i ? 7.4 : 8.2), LAYOUT[i].z).sub(origin) })),
    parts: [],
    assemble(a) {
      loop.material.uniforms.uDraw.value = a;
      loop.mesh.visible = a > 0.001;
    },
    update() {},
  };
}
