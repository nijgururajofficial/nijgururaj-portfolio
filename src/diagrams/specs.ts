import type { DSpec } from './engine';

/** MindHub: the request path through the AI platform, numbered to match the card. */
const mindhub: DSpec = {
  cols: 5,
  rows: 4,
  groups: [{ label: 'AWS · ECS Fargate', nodes: ['api', 'gw', 'search'] }],
  nodes: [
    { id: 'client', label: 'Client', sub: 'web · mobile', col: 0, row: 1.5 },
    { id: 'auth', label: 'Auth', sub: 'entitlements', col: 1, row: 1.5, part: 4 },
    { id: 'api', label: 'FastAPI', sub: 'async', col: 2, row: 1.5, part: 1 },
    { id: 'gw', label: 'AI gateway', sub: 'SSE streaming', col: 3, row: 1.5, part: 2, accent: true },
    { id: 'openai', label: 'OpenAI', col: 4, row: 0, part: 2, small: true },
    { id: 'gemini', label: 'Gemini', col: 4, row: 1, part: 2, small: true },
    { id: 'anthropic', label: 'Anthropic', col: 4, row: 2, part: 2, small: true },
    { id: 'bedrock', label: 'Bedrock', col: 4, row: 3, part: 2, small: true },
    { id: 'search', label: 'OpenSearch', sub: 'BM25 + HNSW', col: 2, row: 3.05, part: 3, shape: 'db' },
    { id: 'stripe', label: 'Stripe', sub: 'billing', col: 1, row: 3.05, part: 4 },
    { id: 'ci', label: 'Terraform', sub: 'ECR · Actions', col: 2, row: 0, part: 1 },
  ],
  edges: [
    { from: 'client', to: 'auth', flow: 'both' },
    { from: 'auth', to: 'api', flow: 'both' },
    { from: 'api', to: 'gw', flow: 'both' },
    { from: 'gw', to: 'openai', flow: 'both' },
    { from: 'gw', to: 'gemini', flow: 'both' },
    { from: 'gw', to: 'anthropic', flow: 'both' },
    { from: 'gw', to: 'bedrock', flow: 'both' },
    { from: 'api', to: 'search', flow: 'req' },
    { from: 'auth', to: 'stripe', flow: 'req' },
    { from: 'ci', to: 'api', flow: 'ctl' },
  ],
};

/** S3CURA: video in from cameras, through the edge fleet, into cloud pipelines and out to viewers. */
const s3cura: DSpec = {
  cols: 5,
  rows: 4,
  groups: [{ label: 'Cloud', nodes: ['sqs', 'forensics', 'dynamo', 'play', 'ota'] }],
  nodes: [
    { id: 'cam1', label: 'Camera', col: 0, row: 0.6, part: 1, small: true },
    { id: 'cam2', label: 'Camera', col: 0, row: 1.6, part: 1, small: true },
    { id: 'cam3', label: 'Camera', col: 0, row: 2.6, part: 1, small: true },
    { id: 'edge1', label: 'Edge device', sub: 'Docker · systemd', col: 1, row: 1.1, part: 2 },
    { id: 'edge2', label: 'Edge device', sub: 'Docker · systemd', col: 1, row: 2.3, part: 2 },
    { id: 'play', label: 'Playback', sub: 'WebRTC · HLS', col: 3, row: 0.35, part: 1, accent: true },
    { id: 'sqs', label: 'SQS', sub: 'event queue', col: 2, row: 1.7, part: 3, shape: 'queue' },
    { id: 'forensics', label: 'Forensics', sub: 'async workers', col: 3, row: 1.7, part: 3 },
    { id: 'dynamo', label: 'DynamoDB', sub: 'sync state', col: 3, row: 3.0, part: 3, shape: 'db' },
    { id: 'ota', label: 'Provisioning', sub: 'OTA deploys', col: 2, row: 3.0, part: 2 },
    { id: 'viewer', label: 'Viewers', sub: 'browsers', col: 4, row: 0.35, part: 1 },
  ],
  edges: [
    { from: 'cam1', to: 'edge1', flow: 'data' },
    { from: 'cam2', to: 'edge1', flow: 'data' },
    { from: 'cam3', to: 'edge2', flow: 'data' },
    { from: 'edge1', to: 'play', flow: 'data' },
    { from: 'play', to: 'viewer', flow: 'data' },
    { from: 'edge1', to: 'sqs', flow: 'req' },
    { from: 'edge2', to: 'sqs', flow: 'req' },
    { from: 'sqs', to: 'forensics', flow: 'req' },
    { from: 'forensics', to: 'dynamo', flow: 'req' },
    { from: 'ota', to: 'edge2', flow: 'ctl' },
  ],
};

/** Enterprise RAG: one question, two kinds of source, one grounded answer. */
const rag: DSpec = {
  cols: 4,
  rows: 3,
  nodes: [
    { id: 'q', label: 'Question', col: 0, row: 1 },
    { id: 'ret', label: 'Retrieval', col: 1, row: 1, accent: true },
    { id: 'sql', label: 'SQL', col: 2, row: 0, shape: 'db' },
    { id: 'docs', label: 'Docs', col: 2, row: 2, shape: 'doc' },
    { id: 'ans', label: 'Answer', col: 3, row: 1 },
  ],
  edges: [
    { from: 'q', to: 'ret', flow: 'req' },
    { from: 'ret', to: 'sql', flow: 'both' },
    { from: 'ret', to: 'docs', flow: 'both' },
    { from: 'ret', to: 'ans', flow: 'data' },
  ],
};

/** Financial news signals: articles through an Airflow pipeline into a fine-tuned transformer. */
const signals: DSpec = {
  cols: 4,
  rows: 3,
  nodes: [
    { id: 'art', label: 'Articles', col: 0, row: 1, shape: 'doc' },
    { id: 'dag', label: 'Airflow', col: 1, row: 1 },
    { id: 'model', label: 'Model', col: 2, row: 1, accent: true },
    { id: 'ev', label: 'Events', col: 3, row: 1 },
    { id: 'ml', label: 'MLflow', col: 2, row: 2.15 },
    { id: 'tune', label: 'Fine-tune', col: 2, row: -0.15 },
  ],
  edges: [
    { from: 'art', to: 'dag', flow: 'data' },
    { from: 'dag', to: 'model', flow: 'data' },
    { from: 'model', to: 'ev', flow: 'data' },
    { from: 'tune', to: 'model', flow: 'ctl' },
    { from: 'model', to: 'ml', flow: 'ctl' },
  ],
};

export const SPECS: Record<string, DSpec> = { mindhub, s3cura, rag, signals };
