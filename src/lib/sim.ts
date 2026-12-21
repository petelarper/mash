import type { ElementId, SimEngine } from '../engine';

/** Mutable state shared between React and the rAF loop (read every frame, never triggers renders). */
export interface SimControl {
  engine: SimEngine | null;
  paused: boolean;
  stepOnce: boolean;
  element: ElementId;
  brush: number;
}

const MAX_CELLS = 400 * 260;

/** Pick a grid size that covers a w×h CSS-pixel area at ~3-4 px per cell, capped for performance. */
export function chooseGrid(w: number, h: number): { gw: number; gh: number } {
  const mobile = Math.min(w, h) < 640;
  let cell = mobile ? 3 : 4;
  let gw = Math.max(32, Math.floor(w / cell));
  let gh = Math.max(32, Math.floor(h / cell));
  if (gw * gh > MAX_CELLS) {
    cell *= Math.sqrt((gw * gh) / MAX_CELLS);
    gw = Math.floor(w / cell);
    gh = Math.floor(h / cell);
  }
  return { gw, gh };
}
