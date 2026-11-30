import { mindhubDiagram, s3curaDiagram } from '../lib/sketch';
import { rawPlot, foldPlot } from '../lib/tess';
import { drawKerrPlot } from '../lib/kerr';

const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Fills the diagrams, light-curve plots and Kerr plates inside case studies. */
export function enhanceCases(root: ParentNode = document): void {
  root.querySelectorAll('svg[data-diagram="mindhub"]').forEach((s) => (s.innerHTML = mindhubDiagram()));
  root.querySelectorAll('svg[data-diagram="s3cura"]').forEach((s) => (s.innerHTML = s3curaDiagram()));
  root.querySelectorAll('svg[data-lc="raw"]').forEach((s) => (s.innerHTML = rawPlot()));
  root.querySelectorAll('svg[data-lc="fold"]').forEach((s) => (s.innerHTML = foldPlot()));

  root.querySelectorAll<HTMLElement>('.kerr-fig').forEach((fig) => {
    const cv = fig.querySelector<HTMLCanvasElement>('canvas');
    const input = fig.querySelector<HTMLInputElement>('input[type="range"]');
    const out = fig.querySelector<HTMLOutputElement>('output');
    if (!cv || !input) return;
    const colors = { ink: '#07080a', soft: cssVar('--muted'), mark: cssVar('--accent') };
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
