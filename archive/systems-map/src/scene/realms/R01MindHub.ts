import { Diagram, box, store, frame } from '../kit/blocks';
import { C } from '../materials';
import type { Realm, RealmCtx } from './types';

/**
 * 01 · MindHub. The card's four numbered lines, built as the platform's request path:
 * client → ④ auth gate → ① FastAPI on ECS Fargate → ② AI gateway → four providers,
 * with ③ OpenSearch and ④ Stripe beside it. Cobalt pulses are requests, orange is streaming.
 */
export function buildMindHub({ shared }: RealmCtx): Realm {
  const d = new Diagram(shared);
  const Z = 1.2; // the main request path

  const client = d.piece({ delay: 0 });
  box(client, 1.4, 0.9, 1.4, [-9.8, 0, Z]);
  d.tag('Client', [-9.8, 1.5, Z], { minor: true });

  const gate = d.piece({ part: 4, caseId: 'mindhub', delay: 0.08 });
  box(gate, 0.24, 1.9, 0.24, [-6.6, 0, Z - 1.1]);
  box(gate, 0.24, 1.9, 0.24, [-6.6, 0, Z + 1.1]);
  box(gate, 0.24, 0.24, 2.44, [-6.6, 1.9, Z]);
  box(gate, 0.5, 0.5, 0.5, [-6.6, 0.6, Z], 'accent');
  const stripe = d.piece({ part: 4, caseId: 'mindhub', delay: 0.12 });
  box(stripe, 1.8, 0.8, 1.3, [-6.6, 0, -3.9]);
  d.tag('Auth · entitlements', [-6.6, 2.7, Z], { part: 4 });
  d.tag('Stripe billing', [-6.6, 1.4, -3.9], { minor: true });

  const api = d.piece({ part: 1, caseId: 'mindhub', delay: 0.16 });
  frame(api, 5.0, 2.4, 3.4, [-2, 0, Z]);
  [-3.4, -2, -0.6].forEach((x) => box(api, 1.05, 1.3, 2.4, [x, 0, Z]));
  const ci = d.piece({ part: 1, caseId: 'mindhub', delay: 0.2 });
  box(ci, 2.6, 0.45, 1.0, [-2, 0, 5.1]);
  d.tag('FastAPI · ECS Fargate', [-2, 3.0, Z], { part: 1 });
  d.tag('Terraform · ECR · GitHub Actions', [-2, 0.9, 5.1], { minor: true });

  const gw = d.piece({ part: 2, caseId: 'mindhub', delay: 0.26 });
  box(gw, 2.2, 1.5, 2.4, [3.0, 0, Z], 'accent');
  const providers: [string, number][] = [['OpenAI', -3.1], ['Gemini', -1.0], ['Anthropic', 1.1], ['Bedrock', 3.2]];
  providers.forEach(([, z]) => box(gw, 1.7, 0.8, 1.2, [8.4, 0, z]));
  d.tag('AI gateway · streaming', [3.0, 2.2, Z], { part: 2 });
  providers.forEach(([n, z]) => d.tag(n, [8.4, 1.25, z], { minor: true }));

  const search = d.piece({ part: 3, caseId: 'mindhub', delay: 0.32 });
  store(search, 0.95, 1.7, [-2, 0, -4.3], 2);
  d.tag('OpenSearch · BM25 + HNSW', [-2, 2.4, -4.3], { part: 3 });

  // requests travel right (cobalt)
  d.link([-9.1, 0.45, Z], [-6.8, 0.45, Z], { pulse: C.accent });
  d.link([-6.4, 0.45, Z], [-4.5, 0.45, Z], { pulse: C.accent });
  d.link([0.5, 0.55, Z], [1.9, 0.55, Z], { pulse: C.accent });
  d.link([-2, 0.45, Z - 1.7], [-2, 0.45, -3.35], { straight: true, lift: 0, pulse: C.accent });
  d.link([-6.6, 0.45, Z - 1.25], [-6.6, 0.45, -3.25], { straight: true, lift: 0, pulse: C.accent });
  d.link([-2, 0.3, 4.6], [-2, 0.3, Z + 1.7], { straight: true, lift: 0, pulse: C.muted, count: 1, speed: 0.2 });
  // providers stream tokens back to the gateway, and the gateway streams them to the client (orange)
  providers.forEach(([, z]) => d.link([4.1, 0.5, Z], [7.55, 0.4, z], { dir: -1, pulse: C.signal, speed: 0.45 }));
  d.link([2.2, 1.5, Z], [-9.6, 0.9, Z], { straight: true, lift: 3.2, pulse: C.signal, count: 4, speed: 0.4 });

  return {
    group: d.group,
    tags: d.tags,
    parts: d.parts,
    assemble: (a) => d.assemble(a),
    update() {},
  };
}
