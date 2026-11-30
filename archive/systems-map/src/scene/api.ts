import type { ScrollDirector } from '../scroll/ScrollDirector';
import type { Tier } from '../capabilities';

/** Type-only contract between main.ts and the lazily loaded Three.js stage. */
export interface StageOptions {
  canvas: HTMLCanvasElement;
  director: ScrollDirector;
  sections: HTMLElement[];
  tier: Tier;
  still: boolean;
  debug: boolean;
  onReady(): void;
  /** The governor or a lost context asks main.ts to fall back to posters. */
  onDegrade(reason: string): void;
  onRestore(): void;
  /** The pointer moved onto (or off) a numbered part of the diagram. */
  onPartHover(realm: number, part: number | null): void;
  /** A numbered part was clicked; open its case study. */
  onPartClick(caseId: string): void;
}

export interface StageHandle {
  setPaused(paused: boolean): void;
  setStill(still: boolean): void;
  relayout(): void;
  /** Light up a numbered part because its card line is hovered (null clears it). */
  highlight(realm: number, part: number | null): void;
  /**
   * Builds every realm now, frames realm i and renders one frame (used by the poster script).
   * `centred` ignores the card and frames the shot in the middle of the screen (for og.png).
   */
  renderStill(i: number, centred?: boolean): Promise<void>;
}
