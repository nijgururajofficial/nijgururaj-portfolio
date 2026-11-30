export type Mode = 'read' | 'live' | 'still' | 'poster';
export type Tier = 1 | 2;

export interface Caps {
  /** The richest mode this device should get. */
  best: Exclude<Mode, 'read'>;
  tier: Tier;
  /** The visitor asked for the read view (?view=read, a remembered choice, or Save-Data). */
  prefRead: boolean;
  reason: string;
}

interface NetworkInformationLike { saveData?: boolean }

function saveData(): boolean {
  const c = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  return Boolean(c?.saveData);
}

function probeWebGL(): { ok: boolean; reason: string } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return { ok: false, reason: 'no WebGL2 without a major performance caveat' };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)) {
      return { ok: false, reason: `software renderer: ${renderer}` };
    }
    return { ok: true, reason: renderer || 'webgl2' };
  } catch {
    return { ok: false, reason: 'WebGL probe threw' };
  }
}

export function detect(): Caps {
  const q = new URLSearchParams(location.search);
  const force = q.get('tier');
  const prefRead = document.documentElement.dataset.pref === 'read' || (q.get('view') !== 'map' && saveData());
  const coarse = matchMedia('(pointer: coarse)').matches;
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4;
  const tier: Tier = coarse || fewCores ? 1 : 2;

  if (force === '1' || force === '2') return { best: 'live', tier: Number(force) as Tier, prefRead, reason: 'forced tier' };
  if (force === 'poster') return { best: 'poster', tier, prefRead, reason: 'forced poster' };
  if (force === 'still') return { best: 'still', tier, prefRead, reason: 'forced still' };

  const gl = probeWebGL();
  if (!gl.ok) return { best: 'poster', tier: 1, prefRead, reason: gl.reason };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return { best: 'still', tier, prefRead, reason: 'reduced motion' };
  return { best: 'live', tier, prefRead, reason: gl.reason };
}

export function rememberView(view: 'read' | 'map'): void {
  try {
    localStorage.setItem('guru-view', view);
  } catch {
    /* storage unavailable: the choice lasts for this visit only */
  }
}
