import type { Mesh } from 'three';
import { Diagram, box, store, sheets } from '../kit/blocks';
import { C } from '../materials';
import type { Realm, RealmCtx } from './types';

/**
 * 03 · Selected systems. Left, ① the enterprise RAG system: a question goes to hybrid
 * retrieval, which draws on SQL data and documents to form an answer. Right, ② the signal
 * pipeline: articles through an Airflow DAG into a fine-tuned transformer that emits events,
 * tracked in MLflow.
 */
export function buildSystems({ shared }: RealmCtx): Realm {
  const d = new Diagram(shared);

  const rag = d.piece({ part: 1, caseId: 'rag', delay: 0 });
  box(rag, 1.6, 0.8, 1.2, [-10.8, 0, 0]);
  box(rag, 2.0, 1.3, 2.0, [-7.0, 0, 0], 'accent');
  store(rag, 0.85, 1.3, [-7.0, 0, -3.8]);
  sheets(rag, 6, 1.5, 1.9, [-7.0, 0, 3.7]);
  box(rag, 1.6, 0.8, 1.2, [-3.2, 0, 0]);
  d.tag('Hybrid retrieval', [-7.0, 2.0, 0], { part: 1 });
  d.tag('Question', [-10.8, 1.4, 0], { minor: true });
  d.tag('SQL data', [-7.0, 2.0, -3.8], { minor: true });
  d.tag('Documents', [-7.0, 1.3, 3.7], { minor: true });
  d.tag('Answer', [-3.2, 1.4, 0], { minor: true });
  d.link([-10.0, 0.45, 0], [-8.0, 0.45, 0], { pulse: C.accent });
  d.link([-7.0, 0.4, -2.95], [-7.0, 0.4, -1.0], { straight: true, lift: 0, pulse: C.signal });
  d.link([-7.0, 0.4, 2.75], [-7.0, 0.4, 1.0], { straight: true, lift: 0, pulse: C.signal });
  d.link([-6.0, 0.45, 0], [-4.0, 0.45, 0], { pulse: C.signal });

  const sig = d.piece({ part: 2, caseId: 'signals', delay: 0.15 });
  sheets(sig, 5, 1.3, 1.6, [1.6, 0, 0]);
  const dag: [number, number][] = [[4.3, -1.6], [4.3, 1.6], [6.2, 0]];
  dag.forEach(([x, z]) => box(sig, 0.9, 0.6, 0.9, [x, 0, z]));
  box(sig, 1.9, 1.3, 1.9, [8.8, 0, 0], 'accent');
  box(sig, 1.7, 0.55, 1.1, [8.8, 0, -4.0]);
  const bars: Mesh[] = [-1.2, -0.4, 0.4, 1.2].map((z) => box(sig, 0.18, 1, 0.18, [11.4, 0, z]));
  d.tag('Fine-tuned transformer', [8.8, 2.0, 0], { part: 2 });
  d.tag('Financial articles', [1.6, 1.1, 0], { minor: true });
  d.tag('Airflow DAG', [5.2, 1.2, -1.6], { minor: true });
  d.tag('MLflow', [8.8, 1.1, -4.0], { minor: true });
  d.tag('Events', [11.6, 2.0, 0], { minor: true, align: 'end' });
  d.link([2.25, 0.4, 0], [3.85, 0.3, -1.6], { pulse: C.accent });
  d.link([2.25, 0.4, 0], [3.85, 0.3, 1.6], { pulse: C.accent });
  d.link([4.75, 0.3, -1.6], [5.75, 0.3, 0], { pulse: C.accent });
  d.link([4.75, 0.3, 1.6], [5.75, 0.3, 0], { pulse: C.accent });
  d.link([6.65, 0.4, 0], [7.85, 0.5, 0], { pulse: C.signal });
  d.link([9.75, 0.5, 0], [11.3, 0.5, 0], { pulse: C.signal });
  d.link([8.8, 0.35, -1.0], [8.8, 0.3, -3.45], { straight: true, lift: 0, pulse: C.muted, count: 1, speed: 0.2 });

  return {
    group: d.group,
    tags: d.tags,
    parts: d.parts,
    assemble: (a) => d.assemble(a),
    update(time) {
      bars.forEach((b, k) => {
        const h = 0.4 + 1.1 * (0.5 + 0.5 * Math.sin(time * (0.7 + k * 0.23) + k * 1.7));
        b.scale.y = h;
        b.position.y = h / 2;
      });
    },
  };
}
