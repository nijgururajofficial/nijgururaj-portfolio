/** Small SVG helpers for the architecture sketches in the MindHub and S3CURA case studies. */

const box = (x: number, y: number, w: number, h: number, t1: string, t2?: string) =>
  `<rect class="bx" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>` +
  `<rect class="bx2" x="${x + 1.5}" y="${y - 1.2}" width="${w - 1}" height="${h + 1.8}" rx="4" transform="rotate(-.7 ${x + w / 2} ${y + h / 2})"/>` +
  (t2
    ? `<text class="t1" x="${x + w / 2}" y="${y + h / 2 - 1}" text-anchor="middle">${t1}</text><text class="t2" x="${x + w / 2}" y="${y + h / 2 + 17}" text-anchor="middle">${t2}</text>`
    : `<text class="t1" x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle">${t1}</text>`);

const arrowDef = (id: string) =>
  `<defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8" fill="none" stroke="currentColor" stroke-width="1.3"/></marker></defs>`;

const ln = (d: string, id: string, extra = '') => `<path class="ln ${extra}" d="${d}" marker-end="url(#${id})"/>`;
const label = (x: number, y: number, txt: string, cls = 't2', anchor = 'middle') =>
  `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${txt}</text>`;

export function mindhubDiagram(): string {
  const id = 'ah-mh';
  let s = arrowDef(id);
  s += box(4, 78, 58, 34, 'client');
  s += ln('M62 95L84 95', id);
  s += box(86, 64, 112, 62, 'FastAPI', 'async · Fargate');
  s += ln('M198 95L222 95', id);
  s += box(224, 64, 96, 62, 'AI gateway', 'streaming');
  ([['OpenAI', 30], ['Gemini', 72], ['Anthropic', 114], ['Bedrock', 156]] as const).forEach(([n, y]) => {
    s += ln(`M320 95L346 ${y - 5}`, id) + label(350, y, n, 't1', 'start');
  });
  s += ln('M142 126L142 148', id);
  s += box(72, 150, 140, 42, 'OpenSearch', 'BM25 + HNSW');
  s += ln('M186 126L244 148', id);
  s += box(232, 150, 92, 42, 'Stripe', 'billing');
  return s;
}

export function s3curaDiagram(): string {
  const id = 'ah-s3';
  let s = arrowDef(id);
  s += box(4, 80, 62, 34, 'camera');
  s += ln('M66 97L94 97', id) + label(80, 89, 'RTSP');
  s += box(96, 64, 122, 66, 'edge device', 'Docker · systemd');
  s += ln('M218 97L248 97', id) + label(233, 89, 'sync');
  s += box(250, 64, 104, 66, 'cloud', 'SQS · DynamoDB');
  s += ln('M354 97L378 97', id);
  s += box(380, 80, 56, 34, 'viewer');
  s += label(436, 134, 'WebRTC · HLS', 't2', 'end');
  s += ln('M300 62C282 16 186 16 162 60', id, 'dash') + label(231, 16, 'OTA updates · provisioning', 't2 ta');
  s += ln('M302 130L302 150', id);
  s += box(244, 152, 116, 40, 'video forensics');
  return s;
}
