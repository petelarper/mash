// Shared contract between the simulation engine and the UI.
// Element IDs are stored in a Uint8Array grid, so they must stay < 256 and stable
// (save slots persist raw IDs).

export const El = {
  Empty: 0,
  Wall: 1, // indestructible boundary/eraser-proof wall
  // Solids
  Sand: 2,
  Stone: 3,
  Wood: 4,
  Glass: 5,
  Ice: 6,
  Gunpowder: 7,
  Seed: 8,
  Plant: 9,
  C4: 10,
  Uranium: 11,
  // Liquids
  Water: 12,
  Oil: 13,
  Lava: 14,
  Acid: 15,
  LiquidNitrogen: 16,
  // Gases / energy
  Fire: 17,
  Smoke: 18,
  Steam: 19,
  Methane: 20,
  Plasma: 21,
  // Spawners / chaos
  Faucet: 22,
  Torch: 23,
  BlackHole: 24,
  // Internal particles
  Radiation: 25,
  Ember: 26,
} as const;

export type ElementId = (typeof El)[keyof typeof El];

export type Category = 'solid' | 'liquid' | 'gas' | 'chaos';
export type StateOfMatter = 'empty' | 'static' | 'powder' | 'liquid' | 'gas' | 'energy';

export interface ElementDef {
  id: ElementId;
  key: string; // stable lowercase key, e.g. 'sand'
  name: string; // display name
  category: Category | 'internal'; // 'internal' = hidden from palette (Empty, Radiation, Ember, Plant)
  state: StateOfMatter;
  color: number; // base colour 0xRRGGBB
  density: number; // used for sinking/floating swaps
  hint: string; // short reaction hint shown in palette, e.g. "Melts into Glass with Fire"
}

export interface ReactionDef {
  id: string; // stable key, e.g. 'lava+water'
  name: string; // e.g. "Obsidian Forge"
  description: string; // e.g. "Lava + Water → Stone + Steam"
}

export type Gravity = 'down' | 'up' | 'zero';

export interface SceneDef {
  id: string; // 'volcano' | 'acid-lab' | 'bunker' | 'zero-g-plasma'
  name: string;
  description: string;
  gravity: Gravity;
  wind: number;
  build: (engine: SimEngine) => void; // paints the scene into a cleared engine
}

/** Public API of the simulation engine (implemented by `Engine` in engine.ts). */
export interface SimEngine {
  readonly width: number;
  readonly height: number;
  /** element id per cell, index = y * width + x */
  readonly cells: Uint8Array;
  /** temperature per cell (°C-ish, ambient 20) */
  readonly temp: Float32Array;
  /** RGBA pixel buffer (little-endian ABGR as Uint32) ready for `new ImageData(new Uint8ClampedArray(pixels.buffer), w, h)` */
  readonly pixels: Uint32Array;
  frame: number;
  gravity: Gravity;
  /** -1 (left) .. 1 (right) */
  wind: number;
  /** Called once per reaction occurrence with ReactionDef.id (UI dedupes for discovery). */
  onReaction: ((reactionId: string) => void) | null;

  step(): void;
  render(): void;
  get(x: number, y: number): ElementId;
  set(x: number, y: number, id: ElementId): void;
  /** Paint a filled circle. Powders/liquids are painted with ~50% density for a natural look; Empty erases. */
  paint(cx: number, cy: number, radius: number, id: ElementId): void;
  /** Interpolated stroke between two points (no gaps on fast swipes). */
  paintLine(x0: number, y0: number, x1: number, y1: number, radius: number, id: ElementId): void;
  clear(): void;
  /** Count cells of an element (handy for tests/UI). */
  count(id: ElementId): number;
  /** Raw snapshot: cells followed by quantised temperature; exact format is engine-defined. */
  serialize(): Uint8Array;
  deserialize(data: Uint8Array): void;
}
