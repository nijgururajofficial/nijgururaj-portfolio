import type { Mesh } from 'three';
import { Diagram, box, store, frame } from '../kit/blocks';
import { C } from '../materials';
import type { Realm, RealmCtx } from './types';

/**
 * 02 · S3CURA. ① cameras stream RTSP into ② Linux edge devices (Docker, systemd), which
 * sync with ③ the cloud: an SQS queue feeding video-forensics workers and DynamoDB.
 * Viewers receive WebRTC/HLS (①), and OTA provisioning flows back to the devices (②).
 */
export function buildS3cura({ shared }: RealmCtx): Realm {
  const d = new Diagram(shared);

  const cams = d.piece({ part: 1, caseId: 's3cura', delay: 0 });
  const camZ = [-3.2, 0, 3.2];
  camZ.forEach((z) => {
    box(cams, 0.14, 0.7, 0.14, [-9.9, 0, z]);
    box(cams, 0.9, 0.55, 0.6, [-9.9, 0.7, z]);
    box(cams, 0.28, 0.28, 0.32, [-9.33, 0.83, z], 'accent');
  });
  d.tag('Cameras · RTSP in', [-9.9, 1.9, -3.2], { part: 1 });

  const edge = d.piece({ part: 2, caseId: 's3cura', delay: 0.1 });
  const devZ = [-2.2, 2.2];
  devZ.forEach((z) => {
    box(edge, 2.1, 1.0, 1.7, [-5.3, 0, z]);
    box(edge, 0.6, 0.5, 0.6, [-5.7, 1.0, z], 'accent');
    box(edge, 0.6, 0.5, 0.6, [-4.9, 1.0, z]);
  });
  d.tag('Edge devices · Docker · systemd', [-5.3, 2.0, 2.2], { part: 2 });
  d.tag('OTA provisioning', [-2.6, 2.1, 0], { minor: true });

  const cloud = d.piece({ part: 3, caseId: 's3cura', delay: 0.2 });
  frame(cloud, 9.0, 3.0, 10.4, [3.1, 0, 0]);
  box(cloud, 4.6, 0.22, 1.1, [2.0, 0, -2.6]);
  const msgs: Mesh[] = Array.from({ length: 5 }, (_, k) => box(cloud, 0.62, 0.36, 0.76, [0.2 + k * 0.9, 0.22, -2.6]));
  store(cloud, 0.9, 1.6, [6.1, 0, -2.6]);
  [1.6, 3.7].forEach((x) => box(cloud, 1.4, 1.1, 1.4, [x, 0, 2.4]));
  d.tag('Video forensics · cloud sync', [2.65, 2.0, 2.4], { part: 3 });
  d.tag('SQS', [2.0, 1.1, -2.6], { minor: true });
  d.tag('DynamoDB', [6.1, 2.2, -2.6], { minor: true });

  const view = d.piece({ part: 1, caseId: 's3cura', delay: 0.3 });
  [-2.3, 2.3].forEach((z) => {
    box(view, 0.14, 0.7, 0.14, [9.7, 0, z]);
    box(view, 2.0, 1.25, 0.12, [9.7, 0.7, z]);
    box(view, 1.8, 1.05, 0.02, [9.7, 0.8, z + 0.08], 'accent');
  });
  d.tag('WebRTC · HLS playback', [10.7, 2.3, -2.3], { part: 1, align: 'end' });

  // video in (orange), sync and jobs (cobalt), video out (orange), OTA back to the edge (cobalt)
  d.link([-9.2, 0.95, -3.2], [-6.35, 0.6, -2.2], { pulse: C.signal });
  d.link([-9.2, 0.95, 0], [-6.35, 0.6, -2.2], { pulse: C.signal });
  d.link([-9.2, 0.95, 3.2], [-6.35, 0.6, 2.2], { pulse: C.signal });
  devZ.forEach((z) => d.link([-4.25, 0.6, z], [-0.3, 0.35, -2.6], { pulse: C.accent }));
  d.link([1.6, 0.35, -2.05], [1.6, 0.4, 1.7], { straight: true, lift: 0, pulse: C.accent });
  d.link([3.0, 0.35, -2.05], [3.7, 0.4, 1.7], { pulse: C.accent });
  d.link([4.4, 0.5, 2.4], [6.1, 0.5, -1.7], { pulse: C.accent });
  [-2.3, 2.3].forEach((z) => d.link([7.6, 0.6, 0], [8.7, 0.8, z], { pulse: C.signal }));
  devZ.forEach((z) => d.link([-1.4, 1.5, 0], [-4.3, 1.5, z], { pulse: C.accent, count: 1, speed: 0.2 }));

  return {
    group: d.group,
    tags: d.tags,
    parts: d.parts,
    assemble: (a) => d.assemble(a),
    update(time) {
      msgs.forEach((m, k) => (m.position.x = -0.1 + ((((k / 5 + time * 0.08) % 1) + 1) % 1) * 4.2));
    },
  };
}
