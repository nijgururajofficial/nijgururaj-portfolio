import { rawPlot, foldPlot } from '../lib/tess';
import { drawKerrPlot } from '../lib/kerr';

/** Fills the light-curve plots and the interactive Kerr shadow plate on case pages. */
export function enhanceCases(root: ParentNode = document): void {
  root.querySelectorAll('svg[data-lc="raw"]').forEach((s) => (s.innerHTML = rawPlot()));
  root.querySelectorAll('svg[data-lc="fold"]').forEach((s) => (s.innerHTML = foldPlot()));

  root.querySelectorAll<HTMLElement>('.kerr-fig').forEach((fig) => {
    const cv = fig.querySelector<HTMLCanvasElement>('canvas');
    const input = fig.querySelector<HTMLInputElement>('input[type="range"]');
    const out = fig.querySelector<HTMLOutputElement>('output');
    if (!cv || !input) return;
    const colors = { ink: '#120e0a', soft: '#9e8f75', mark: '#e2c48c' };
    const draw = () => {
      const a = Number(input.value);
      drawKerrPlot(cv, a, colors);
      if (out) out.textContent = a.toFixed(2);
    };
    input.addEventListener('input', draw);
    new ResizeObserver(draw).observe(cv);
    document.fonts?.ready.then(draw);
  });
}
