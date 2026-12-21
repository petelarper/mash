import { El, type ElementId, type SceneDef, type SimEngine } from './types';

// Small drawing helpers (solid fills, unlike the 50%-density brush).
const rect = (e: SimEngine, x0: number, y0: number, x1: number, y1: number, id: ElementId, onlyEmpty = false) => {
  for (let y = Math.round(y0); y <= Math.round(y1); y++)
    for (let x = Math.round(x0); x <= Math.round(x1); x++) if (!onlyEmpty || e.get(x, y) === El.Empty) e.set(x, y, id);
};
const disc = (e: SimEngine, cx: number, cy: number, r: number, id: ElementId, density = 1, onlyEmpty = false) => {
  const R = Math.ceil(r);
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = Math.round(cx + dx), y = Math.round(cy + dy);
      if (onlyEmpty && e.get(x, y) !== El.Empty) continue;
      // deterministic dithering so scenes look the same every time
      if (density < 1 && ((x * 7919 + y * 104729) % 100) / 100 >= density) continue;
      e.set(x, y, id);
    }
};

export const SCENES: SceneDef[] = [
  {
    id: 'volcano',
    name: 'Volcano Island',
    description: 'A stone volcano erupts into the sea — lava meets water, gunpowder pockets blow.',
    gravity: 'down',
    wind: 0.1,
    build(e) {
      e.gravity = 'down';
      e.wind = 0.1;
      const W = e.width, H = e.height, cx = W / 2;
      const peak = H * 0.38, base = H - 1, half = W * 0.3, sea = H * 0.7;
      rect(e, 0, H - 4, W - 1, H - 1, El.Sand);
      // cone
      for (let y = Math.round(peak); y <= base; y++) {
        const hw = ((y - peak) / (base - peak)) * half + 3;
        rect(e, cx - hw, y, cx + hw, y, El.Stone);
      }
      // magma chamber + vent + crater lava
      const chamberY = H * 0.8, cr = Math.max(4, W * 0.07);
      disc(e, cx, chamberY, cr, El.Lava);
      rect(e, cx - 2, peak, cx + 2, chamberY, El.Lava);
      disc(e, cx, peak - 2, Math.max(3, W * 0.035), El.Lava);
      rect(e, cx - 2, chamberY + cr - 1, cx + 2, chamberY + cr, El.Torch);
      // gunpowder pockets near the vent
      disc(e, cx - W * 0.07, H * 0.55, Math.max(2, W * 0.018), El.Gunpowder);
      disc(e, cx + W * 0.08, H * 0.62, Math.max(2, W * 0.018), El.Gunpowder);
      // seeds on the slopes
      for (let k = -1; k <= 1; k += 2) disc(e, cx + k * W * 0.15, H * 0.55, 2, El.Seed, 1, true);
      // the sea
      rect(e, 0, sea, W - 1, H - 5, El.Water, true);
    },
  },
  {
    id: 'acid-lab',
    name: 'Acid Lab',
    description: 'Leaky glass beakers drip acid onto wooden shelves and stone blocks.',
    gravity: 'down',
    wind: 0,
    build(e) {
      e.gravity = 'down';
      e.wind = 0;
      const W = e.width, H = e.height;
      rect(e, 0, H - 3, W - 1, H - 1, El.Stone);
      // shelves
      const shelves = [H * 0.35, H * 0.62];
      for (const sy of shelves) rect(e, W * 0.08, sy, W * 0.92, sy + 2, El.Wood);
      // stone blocks on shelves & floor
      rect(e, W * 0.15, shelves[1] - 10, W * 0.27, shelves[1] - 1, El.Stone);
      rect(e, W * 0.6, H - 14, W * 0.75, H - 4, El.Stone);
      rect(e, W * 0.4, H - 20, W * 0.45, H - 4, El.Wood);
      // beakers (glass U with a pin-hole) full of acid
      const beaker = (x0: number, y0: number, bw: number, bh: number, hole: boolean) => {
        rect(e, x0, y0, x0, y0 + bh, El.Glass);
        rect(e, x0 + bw, y0, x0 + bw, y0 + bh, El.Glass);
        rect(e, x0, y0 + bh, x0 + bw, y0 + bh, El.Glass);
        rect(e, x0 + 1, y0 + 2, x0 + bw - 1, y0 + bh - 1, El.Acid);
        if (hole) e.set(Math.round(x0 + bw / 2), Math.round(y0 + bh), El.Empty);
      };
      const bw = Math.max(8, W * 0.08), bh = Math.max(8, H * 0.1);
      beaker(W * 0.15, shelves[0] - bh - 1, bw, bh, true);
      beaker(W * 0.45, shelves[0] - bh - 1, bw, bh, true);
      beaker(W * 0.7, H * 0.05, bw, bh, true);
      beaker(W * 0.75, shelves[1] - bh - 1, bw, bh, false);
      // acid spill already eating through the top shelf
      disc(e, W * 0.6, shelves[0] - 3, 3, El.Acid, 1, true);
      // planter tray under a faucet
      rect(e, W * 0.3, shelves[1] - 4, W * 0.42, shelves[1] - 1, El.Glass);
      rect(e, W * 0.31, shelves[1] - 4, W * 0.41, shelves[1] - 2, El.Seed);
      rect(e, W * 0.35, shelves[0] + 6, W * 0.37, shelves[0] + 7, El.Faucet);
      // oil flask by a torch on the floor
      rect(e, W * 0.05, H - 10, W * 0.12, H - 4, El.Oil, true);
      e.set(Math.round(W * 0.14), H - 4, El.Torch);
    },
  },
  {
    id: 'bunker',
    name: 'Underground Bunker',
    description: 'A lit fuse, C4, gunpowder, a methane pocket and leaking uranium deep underground.',
    gravity: 'down',
    wind: 0,
    build(e) {
      e.gravity = 'down';
      e.wind = 0;
      const W = e.width, H = e.height;
      const surface = Math.round(H * 0.2);
      // strata
      for (let y = surface; y < H; y++) rect(e, 0, y, W - 1, y, Math.floor((y - surface) / 8) % 3 === 1 ? El.Sand : El.Stone);
      // water reservoir above ground
      rect(e, W * 0.05, surface - 10, W * 0.05, surface - 1, El.Stone);
      rect(e, W * 0.3, surface - 10, W * 0.3, surface - 1, El.Stone);
      rect(e, W * 0.05 + 1, surface - 9, W * 0.3 - 1, surface - 1, El.Water);
      // bunker room
      const rx0 = W * 0.3, rx1 = W * 0.7, ry0 = H * 0.5, ry1 = H * 0.75;
      rect(e, rx0, ry0, rx1, ry1, El.Wood);
      rect(e, rx0 + 2, ry0 + 2, rx1 - 2, ry1 - 2, El.Empty);
      for (let x = rx0 + 12; x < rx1 - 4; x += 14) rect(e, x, ry0 + 2, x + 1, ry1 - 2, El.Wood);
      rect(e, rx0 + 4, ry1 - 8, rx0 + 10, ry1 - 3, El.C4);
      rect(e, rx1 - 12, ry1 - 6, rx1 - 4, ry1 - 3, El.Gunpowder);
      rect(e, rx0 + 16, ry1 - 4, rx1 - 16, ry1 - 3, El.Gunpowder);
      // fuse tunnel: torch at the surface, gunpowder trail down to the room
      const fx = Math.round(W * 0.5);
      rect(e, fx - 1, surface, fx + 1, ry0 + 1, El.Empty);
      rect(e, fx - 1, surface, fx + 1, ry0 + 1, El.Gunpowder);
      rect(e, fx - 1, surface - 1, fx + 1, surface - 1, El.Torch);
      // methane cavern with a uranium vein
      const mx = W * 0.85, my = H * 0.45, mr = Math.max(5, W * 0.08);
      disc(e, mx, my, mr, El.Empty);
      disc(e, mx, my, mr - 1, El.Methane);
      disc(e, mx, my + mr - 2, 1.5, El.Uranium);
      // oil sump
      disc(e, W * 0.15, H * 0.85, Math.max(4, W * 0.05), El.Oil);
    },
  },
  {
    id: 'zero-g-plasma',
    name: 'Zero-G Plasma',
    description: 'Weightless plasma sparks drift into a methane cloud, water globes and ice.',
    gravity: 'zero',
    wind: 0,
    build(e) {
      e.gravity = 'zero';
      e.wind = 0;
      const W = e.width, H = e.height, s = Math.min(W, H);
      disc(e, W * 0.3, H * 0.45, s * 0.2, El.Methane, 0.7);
      disc(e, W * 0.72, H * 0.3, s * 0.1, El.Water);
      disc(e, W * 0.78, H * 0.72, s * 0.08, El.Water);
      disc(e, W * 0.55, H * 0.78, s * 0.06, El.Ice);
      disc(e, W * 0.12, H * 0.82, s * 0.05, El.Gunpowder);
      disc(e, W * 0.88, H * 0.12, s * 0.04, El.Uranium);
      disc(e, W * 0.6, H * 0.15, s * 0.05, El.Oil);
      for (const [px, py] of [[0.5, 0.45], [0.48, 0.6], [0.3, 0.12], [0.15, 0.6], [0.65, 0.55]])
        disc(e, W * px, H * py, Math.max(2, s * 0.03), El.Plasma, 1, true);
      rect(e, W * 0.45, H * 0.05, W * 0.47, H * 0.07, El.Torch);
      disc(e, W * 0.9, H * 0.5, 1, El.BlackHole);
    },
  },
];
