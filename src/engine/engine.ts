import { El, type ElementId, type Gravity, type SimEngine } from './types';
import { ELEMENTS } from './elements';

// ---- element ids as plain numbers (hot loop friendly) ----
const EMPTY = El.Empty, WALL = El.Wall, SAND = El.Sand, STONE = El.Stone, WOOD = El.Wood, GLASS = El.Glass,
  ICE = El.Ice, GUNPOWDER = El.Gunpowder, SEED = El.Seed, PLANT = El.Plant, C4 = El.C4, URANIUM = El.Uranium,
  WATER = El.Water, OIL = El.Oil, LAVA = El.Lava, ACID = El.Acid, LN2 = El.LiquidNitrogen, FIRE = El.Fire,
  SMOKE = El.Smoke, STEAM = El.Steam, METHANE = El.Methane, PLASMA = El.Plasma, FAUCET = El.Faucet,
  TORCH = El.Torch, BLACKHOLE = El.BlackHole, RADIATION = El.Radiation, EMBER = El.Ember;

// ---- per-element physics tables ----
const N = 32;
const S_EMPTY = 0, S_STATIC = 1, S_POWDER = 2, S_LIQUID = 3, S_GAS = 4, S_ENERGY = 5;
const STATE_CODE = { empty: S_EMPTY, static: S_STATIC, powder: S_POWDER, liquid: S_LIQUID, gas: S_GAS, energy: S_ENERGY };
const STATE = new Uint8Array(N);
const DENS = new Float32Array(N);
const COND = new Float32Array(N); // heat conductivity (pairwise min)
const RELAX = new Float32Array(N).fill(0.003); // drift toward ambient
const FLAM = new Float32Array(N); // chance to ignite on flame contact
const IGNITE_T = new Float32Array(N).fill(1e9); // auto-ignition temperature
const DISP = new Uint8Array(N); // liquid horizontal dispersion per step
const INIT_T = new Float32Array(N).fill(20);
const NO_GLOW = new Uint8Array(N);
const COLOR = new Uint32Array(N);
for (const d of ELEMENTS) {
  STATE[d.id] = STATE_CODE[d.state];
  DENS[d.id] = d.density;
  COLOR[d.id] = d.color;
}
const tbl = (t: Float32Array | Uint8Array, v: Record<number, number>) => {
  for (const k in v) t[+k] = v[k];
};
tbl(COND, {
  [EMPTY]: 0.02, [SAND]: 0.06, [STONE]: 0.08, [WOOD]: 0.04, [GLASS]: 0.08, [ICE]: 0.12, [GUNPOWDER]: 0.06,
  [SEED]: 0.04, [PLANT]: 0.05, [C4]: 0.05, [URANIUM]: 0.1, [WATER]: 0.12, [OIL]: 0.06, [LAVA]: 0.08, [ACID]: 0.1,
  [LN2]: 0.15, [FIRE]: 0.15, [SMOKE]: 0.02, [STEAM]: 0.05, [METHANE]: 0.03, [PLASMA]: 0.2, [TORCH]: 0.15, [EMBER]: 0.15,
});
tbl(RELAX, { [EMPTY]: 0.25, [SMOKE]: 0.015, [STEAM]: 0.015, [METHANE]: 0.015, [WALL]: 0 });
tbl(FLAM, { [WOOD]: 0.08, [OIL]: 0.4, [GUNPOWDER]: 1, [C4]: 1, [METHANE]: 1, [PLANT]: 0.15, [SEED]: 0.2 });
tbl(IGNITE_T, { [WOOD]: 280, [OIL]: 220, [GUNPOWDER]: 150, [C4]: 400, [SEED]: 250, [PLANT]: 250, [METHANE]: 200 });
tbl(DISP, { [WATER]: 5, [OIL]: 3, [LAVA]: 2, [ACID]: 4, [LN2]: 6 });
tbl(INIT_T, { [LAVA]: 1200, [FIRE]: 800, [PLASMA]: 3000, [ICE]: -30, [LN2]: -196, [STEAM]: 120, [TORCH]: 900, [EMBER]: 700, [URANIUM]: 40 });
tbl(NO_GLOW, { [EMPTY]: 1, [FIRE]: 1, [PLASMA]: 1, [LAVA]: 1, [EMBER]: 1, [TORCH]: 1, [RADIATION]: 1, [SMOKE]: 1, [STEAM]: 1 });

const DX = new Int8Array([-1, 0, 1, -1, 1, -1, 0, 1]);
const DY = new Int8Array([-1, -1, -1, 0, 0, 1, 1, 1]);

// ---- colour lookup tables (ABGR) ----
const abgr = (r: number, g: number, b: number) =>
  ((255 << 24) | (Math.max(0, Math.min(255, b | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, r | 0))) >>> 0;
const LUT = new Uint32Array(N * 16);
for (let id = 0; id < N; id++) {
  const c = COLOR[id], r = c >> 16, g = (c >> 8) & 255, b = c & 255;
  const v = STATE[id] === S_LIQUID ? 0.08 : id === EMPTY ? 0 : 0.22;
  for (let k = 0; k < 16; k++) {
    const f = 1 - v / 2 + (v * k) / 15;
    LUT[id * 16 + k] = abgr(r * f, g * f, b * f);
  }
}
const grad = (stops: number[][]) => {
  const out = new Uint32Array(16);
  for (let k = 0; k < 16; k++) {
    const t = (k / 15) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(t)), f = t - i;
    const a = stops[i], b = stops[i + 1];
    out[k] = abgr(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
  }
  return out;
};
const FIRE_LUT = grad([[110, 15, 5], [230, 60, 10], [255, 140, 20], [255, 210, 70], [255, 250, 200]]);
const PLASMA_LUT = grad([[120, 40, 255], [255, 60, 255], [255, 170, 255], [120, 240, 255], [255, 255, 255]]);
const BG = LUT[0];

const MAGIC0 = 0x4d, MAGIC1 = 0x53, VERSION = 1, HEADER = 8;

export class Engine implements SimEngine {
  readonly width: number;
  readonly height: number;
  readonly cells: Uint8Array;
  readonly temp: Float32Array;
  readonly pixels: Uint32Array;
  /** lifetime / growth counter per cell */
  readonly life: Uint8Array;
  /** extra per-cell data (radiation direction) */
  readonly aux: Uint8Array;
  /** stable per-cell colour noise */
  readonly shade: Uint8Array;
  private stamp: Uint8Array;
  private tick = 1;
  private g = 1;
  private rng: number;
  frame = 0;
  gravity: Gravity = 'down';
  wind = 0;
  onReaction: ((reactionId: string) => void) | null = null;

  constructor(width: number, height: number, seed = 1) {
    this.width = width | 0;
    this.height = height | 0;
    const n = this.width * this.height;
    this.cells = new Uint8Array(n);
    this.temp = new Float32Array(n).fill(20);
    this.pixels = new Uint32Array(n).fill(BG);
    this.life = new Uint8Array(n);
    this.aux = new Uint8Array(n);
    this.shade = new Uint8Array(n);
    this.stamp = new Uint8Array(n);
    this.rng = seed >>> 0 || 0x9e3779b9;
  }

  // ---- PRNG (xorshift32) ----
  private r(): number {
    let x = this.rng;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rng = x >>> 0;
    return this.rng;
  }
  private chance(p: number): boolean {
    return (this.r() & 0xffff) < p * 65536;
  }

  private emit(id: string) {
    if (this.onReaction) this.onReaction(id);
  }

  // ---- cell primitives ----
  private put(i: number, id: number) {
    this.cells[i] = id;
    this.temp[i] = INIT_T[id];
    const r = this.r();
    this.shade[i] = r & 255;
    this.aux[i] = id === RADIATION ? (r >>> 8) & 7 : 0;
    let l = 0;
    const rr = r >>> 12;
    switch (id) {
      case FIRE: l = 15 + (rr % 25); break;
      case SMOKE: l = 70 + (rr % 80); break;
      case STEAM: l = 150 + (rr % 100); break;
      case PLASMA: l = 12 + (rr % 25); break;
      case RADIATION: l = 50 + (rr % 50); break;
      case EMBER: l = 25 + (rr % 40); break;
    }
    this.life[i] = l;
    this.stamp[i] = this.tick;
  }

  private swap(i: number, j: number) {
    const c = this.cells, t = this.temp, l = this.life, a = this.aux, s = this.shade;
    let v = c[i]; c[i] = c[j]; c[j] = v;
    let f = t[i]; t[i] = t[j]; t[j] = f;
    v = l[i]; l[i] = l[j]; l[j] = v;
    v = a[i]; a[i] = a[j]; a[j] = v;
    v = s[i]; s[i] = s[j]; s[j] = v;
    this.stamp[i] = this.stamp[j] = this.tick;
  }

  /** random 8-neighbour index or -1 */
  private nb(x: number, y: number): number {
    const d = this.r() & 7, nx = x + DX[d], ny = y + DY[d];
    if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) return -1;
    return ny * this.width + nx;
  }

  private canFall(c: number, j: number): boolean {
    const t = this.cells[j];
    if (t === EMPTY) return true;
    const s = STATE[t];
    if (s === S_GAS || s === S_ENERGY) return true;
    return s === S_LIQUID && DENS[c] > DENS[t] && this.chance(0.5);
  }

  // ---- public API ----
  get(x: number, y: number): ElementId {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return WALL;
    return this.cells[y * this.width + x] as ElementId;
  }

  set(x: number, y: number, id: ElementId) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.put(y * this.width + x, id);
    this.stamp[y * this.width + x] = 0;
  }

  paint(cx: number, cy: number, radius: number, id: ElementId) {
    const r = Math.max(0, radius), R = Math.ceil(r), r2 = r * r + r * 0.5;
    const st = STATE[id], sparse = st === S_POWDER || st === S_LIQUID || st === S_GAS || st === S_ENERGY;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -R; dy <= R; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= this.height) continue;
      for (let dx = -R; dx <= R; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= this.width || dx * dx + dy * dy > r2) continue;
        const i = y * this.width + x;
        if (id === EMPTY) {
          if (this.cells[i] !== EMPTY) this.put(i, EMPTY);
          continue;
        }
        if (this.cells[i] !== EMPTY || (sparse && R > 0 && (this.r() & 1))) continue;
        this.put(i, id);
        this.stamp[i] = 0;
      }
    }
  }

  paintLine(x0: number, y0: number, x1: number, y1: number, radius: number, id: ElementId) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius / 2)));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      this.paint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, id);
    }
  }

  clear() {
    this.cells.fill(0);
    this.temp.fill(20);
    this.life.fill(0);
    this.aux.fill(0);
    this.stamp.fill(0);
    this.pixels.fill(BG);
  }

  count(id: ElementId): number {
    let n = 0;
    const c = this.cells;
    for (let i = 0; i < c.length; i++) if (c[i] === id) n++;
    return n;
  }

  /** Blast: destroys non-Wall cells within `radius`, heats & flings everything in the shockwave ring. */
  explode(cx: number, cy: number, radius: number) {
    const w = this.width, h = this.height, cells = this.cells, T = this.temp;
    const outer = radius * 1.8, R = Math.ceil(outer), r2 = radius * radius, R2 = outer * outer;
    for (let dy = -R; dy <= R; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -R; dx <= R; dx++) {
        const x = cx + dx, d2 = dx * dx + dy * dy;
        if (x < 0 || x >= w || d2 > R2) continue;
        const j = y * w + x, t = cells[j];
        if (t === WALL || t === BLACKHOLE) continue;
        if (d2 <= r2) {
          const roll = this.r() & 255;
          this.put(j, roll < 110 ? FIRE : roll < 150 ? SMOKE : roll < 172 ? EMBER : EMPTY);
          if (T[j] < 900) T[j] = 900;
        } else if (t !== EMPTY) {
          if (T[j] < 450) T[j] = 450;
          const s = STATE[t];
          if ((s === S_POWDER || s === S_LIQUID) && this.chance(0.5)) {
            const d = Math.sqrt(d2), k = 1 + (this.r() % Math.max(1, radius | 0));
            const tx = x + Math.round((dx / d) * k), ty = y + Math.round((dy / d) * k);
            if (tx >= 0 && ty >= 0 && tx < w && ty < h && cells[ty * w + tx] === EMPTY) this.swap(j, ty * w + tx);
          }
        }
      }
    }
  }

  private ignite(j: number, reason?: string) {
    const t = this.cells[j], w = this.width, x = j % w, y = (j - x) / w;
    if (reason) this.emit(reason);
    switch (t) {
      case GUNPOWDER: this.emit('fire+gunpowder'); this.explode(x, y, 4); return;
      case C4: this.emit('fire+c4'); this.explode(x, y, 10); return;
      case METHANE: this.emit('fire+methane'); this.explode(x, y, 2); this.put(j, FIRE); this.temp[j] = 1000; return;
      case WOOD: this.emit('fire+wood'); break;
      case OIL: this.emit('fire+oil'); break;
      case PLANT: case SEED: this.emit('fire+plant'); break;
    }
    this.put(j, FIRE);
    if (t === WOOD) this.life[j] += 30; // wood burns longer
  }

  /** contact-ignite a random neighbour if flammable */
  private hotContact(x: number, y: number, scale: number, reason?: string) {
    const j = this.nb(x, y);
    if (j < 0) return;
    const f = FLAM[this.cells[j]];
    if (f > 0 && this.chance(f * scale)) this.ignite(j, reason);
  }

  // ---- movement ----
  private drift(i: number, x: number, y: number) {
    const j = this.nb(x, y);
    if (j >= 0 && this.cells[j] === EMPTY) this.swap(i, j);
  }

  private powder(i: number, x: number, y: number, c: number) {
    const g = this.g, w = this.width;
    if (g === 0) {
      if (this.chance(0.04)) this.drift(i, x, y);
      return;
    }
    const ny = y + g;
    if (ny < 0 || ny >= this.height) return;
    const row = ny * w;
    if (this.wind !== 0 && this.chance(Math.abs(this.wind) * 0.3)) {
      const nx = x + (this.wind > 0 ? 1 : -1);
      if (nx >= 0 && nx < w && this.canFall(c, row + nx)) return this.swap(i, row + nx);
    }
    if (this.canFall(c, row + x)) return this.swap(i, row + x);
    let d = this.r() & 1 ? 1 : -1;
    for (let k = 0; k < 2; k++, d = -d) {
      const nx = x + d;
      if (nx >= 0 && nx < w && STATE[this.cells[i + d]] !== S_STATIC && this.canFall(c, row + nx)) return this.swap(i, row + nx);
    }
  }

  private liquid(i: number, x: number, y: number, c: number) {
    const g = this.g, w = this.width, cells = this.cells;
    if (g === 0) {
      if (this.chance(0.08)) this.drift(i, x, y);
      return;
    }
    const ny = y + g, inY = ny >= 0 && ny < this.height, row = ny * w;
    if (inY) {
      if (this.canFall(c, row + x)) return this.swap(i, row + x);
      let d = this.r() & 1 ? 1 : -1;
      for (let k = 0; k < 2; k++, d = -d) {
        const nx = x + d;
        if (nx >= 0 && nx < w && STATE[cells[i + d]] !== S_STATIC && this.canFall(c, row + nx)) return this.swap(i, row + nx);
      }
    }
    const d = this.wind !== 0 && this.chance(Math.abs(this.wind) * 0.5) ? (this.wind > 0 ? 1 : -1) : this.r() & 1 ? 1 : -1;
    const disp = DISP[c], base = y * w;
    let tx = x;
    for (let k = 1; k <= disp; k++) {
      const nx = x + d * k;
      if (nx < 0 || nx >= w || cells[base + nx] !== EMPTY) break;
      tx = nx;
      if (inY && cells[row + nx] === EMPTY) break; // found a drop
    }
    if (tx !== x) this.swap(i, base + tx);
  }

  private gas(i: number, x: number, y: number, c: number, moveChance: number) {
    if (!this.chance(moveChance)) return;
    const g = this.g, w = this.width, cells = this.cells;
    let dx = (this.r() % 3) - 1;
    if (this.wind !== 0 && this.chance(Math.abs(this.wind) * 0.8)) dx = this.wind > 0 ? 1 : -1;
    if (g === 0) {
      const nx = x + dx;
      if (dx !== 0 && nx >= 0 && nx < w && cells[i + dx] === EMPTY && this.chance(0.5)) return this.swap(i, i + dx);
      return this.drift(i, x, y);
    }
    const ny = y - g, nx = x + dx;
    if (ny >= 0 && ny < this.height && nx >= 0 && nx < w) {
      const j = ny * w + nx, t = cells[j];
      if (t === EMPTY || (STATE[t] === S_GAS && DENS[t] > DENS[c] && this.chance(0.3))) return this.swap(i, j);
    }
    const sx = x + (dx !== 0 ? dx : this.r() & 1 ? 1 : -1);
    if (sx >= 0 && sx < w && cells[y * w + sx] === EMPTY) this.swap(i, y * w + sx);
  }

  /** returns true if the cell expired */
  private age(i: number): boolean {
    const l = this.life[i];
    if (l <= 1) return true;
    this.life[i] = l - 1;
    return false;
  }

  // ---- simulation ----
  step() {
    this.frame++;
    if (++this.tick > 255) {
      this.tick = 1;
      this.stamp.fill(0);
    }
    this.g = this.gravity === 'down' ? 1 : this.gravity === 'up' ? -1 : 0;
    this.heat();
    const w = this.width, h = this.height, cells = this.cells, stamp = this.stamp, tick = this.tick;
    const ltr = (this.frame & 1) === 0;
    const topDown = this.g < 0 || (this.g === 0 && (this.frame & 2) === 0);
    for (let k = 0; k < h; k++) {
      const y = topDown ? k : h - 1 - k, row = y * w;
      for (let m = 0; m < w; m++) {
        const x = ltr ? m : w - 1 - m, i = row + x, c = cells[i];
        if (c === EMPTY || c === WALL || c === GLASS || stamp[i] === tick) continue;
        this.update(i, x, y, c);
      }
    }
  }

  private heat() {
    const w = this.width, h = this.height, cells = this.cells, T = this.temp;
    for (let y = 0; y < h; y++) {
      const row = y * w, lastRow = y === h - 1;
      for (let x = 0; x < w; x++) {
        const i = row + x, c = cells[i], ci = COND[c];
        if (ci === 0) continue;
        let ti = T[i];
        if (x + 1 < w) {
          const cj = COND[cells[i + 1]], k = ci < cj ? ci : cj;
          if (k > 0) {
            const d = (T[i + 1] - ti) * k;
            ti += d;
            T[i + 1] -= d;
          }
        }
        if (!lastRow) {
          const j = i + w, cj = COND[cells[j]], k = ci < cj ? ci : cj;
          if (k > 0) {
            const d = (T[j] - ti) * k;
            ti += d;
            T[j] -= d;
          }
        }
        T[i] = ti + (20 - ti) * RELAX[c];
      }
    }
  }

  private update(i: number, x: number, y: number, c: number) {
    const T = this.temp, cells = this.cells;
    switch (c) {
      case SAND:
        if (T[i] > 1000 && this.chance(0.05)) {
          cells[i] = GLASS;
          this.emit('fire+sand');
          return;
        }
        return this.powder(i, x, y, c);
      case GUNPOWDER:
        if (T[i] > IGNITE_T[c]) return this.ignite(i);
        return this.powder(i, x, y, c);
      case SEED: {
        const j = this.nb(x, y);
        if (j >= 0 && cells[j] === WATER) {
          this.put(j, EMPTY);
          this.put(i, PLANT);
          this.life[i] = 25 + (this.r() % 30);
          this.emit('water+seed');
          return;
        }
        if (T[i] > IGNITE_T[c]) return this.ignite(i);
        return this.powder(i, x, y, c);
      }
      case URANIUM: {
        T[i] += (80 - T[i]) * 0.02;
        if (this.chance(0.006)) {
          const d = this.r() & 7, nx = x + DX[d], ny = y + DY[d];
          if (nx >= 0 && ny >= 0 && nx < this.width && ny < this.height) {
            const j = ny * this.width + nx;
            if (cells[j] === EMPTY) {
              this.put(j, RADIATION);
              this.aux[j] = d;
            } else if (cells[j] === METHANE) this.ignite(j, 'radiation+methane');
          }
        }
        return this.powder(i, x, y, c);
      }
      case EMBER: {
        if (this.age(i)) return this.put(i, this.chance(0.4) ? FIRE : this.chance(0.5) ? SMOKE : EMPTY);
        if (T[i] < 600) T[i] = 600;
        const j = this.nb(x, y);
        if (j >= 0) {
          const t = cells[j];
          if (t === WATER) return this.put(i, STEAM);
          if (FLAM[t] > 0 && this.chance(FLAM[t] * 0.5)) this.ignite(j);
        }
        if (this.chance(0.7)) this.powder(i, x, y, c);
        return;
      }
      case STONE:
        if (T[i] > 1100 && this.chance(0.002)) {
          this.put(i, LAVA);
          this.emit('heat+stone');
        }
        return;
      case WOOD:
        if (T[i] > IGNITE_T[c] && this.chance(0.04)) this.ignite(i);
        return;
      case C4:
        if (T[i] > IGNITE_T[c]) this.ignite(i);
        return;
      case ICE:
        if (T[i] > 0 && this.chance(0.03)) {
          this.put(i, WATER);
          T[i] = 2;
          this.emit('heat+ice');
        }
        return;
      case PLANT:
        return this.plant(i, x, y);
      case WATER:
        if (T[i] > 100) {
          this.put(i, STEAM);
          this.emit('heat+water');
          return;
        }
        if (T[i] < -2 && this.chance(0.05)) {
          this.put(i, ICE);
          T[i] = -5;
          return;
        }
        return this.liquid(i, x, y, c);
      case OIL:
        if (T[i] > IGNITE_T[c]) return this.ignite(i);
        return this.liquid(i, x, y, c);
      case LAVA: {
        T[i] += (1200 - T[i]) * 0.05;
        const j = this.nb(x, y);
        if (j >= 0) {
          const t = cells[j];
          if (t === WATER && this.chance(0.5)) {
            this.put(i, STONE);
            T[i] = 500;
            this.put(j, STEAM);
            this.emit('lava+water');
            return;
          }
          if (FLAM[t] > 0 && this.chance(FLAM[t] * 0.5)) this.ignite(j);
        }
        if (this.chance(0.6)) this.liquid(i, x, y, c);
        return;
      }
      case ACID: {
        const j = this.nb(x, y);
        if (j >= 0 && this.chance(0.08)) {
          const t = cells[j];
          if (t === STONE || t === WOOD || t === PLANT || t === SEED || t === SAND || t === ICE) {
            this.put(j, this.chance(0.3) ? SMOKE : EMPTY);
            if (t === STONE) this.emit('acid+stone');
            else if (t === WOOD) this.emit('acid+wood');
            else if (t === PLANT || t === SEED) this.emit('acid+plant');
            if (this.chance(0.3)) return this.put(i, EMPTY);
          }
        }
        return this.liquid(i, x, y, c);
      }
      case LN2: {
        T[i] = -196;
        const j = this.nb(x, y);
        if (j >= 0) {
          const t = cells[j];
          if (t === WATER) {
            this.put(j, ICE);
            T[j] = -100;
            this.emit('nitrogen+water');
            if (this.chance(0.15)) return this.put(i, EMPTY);
          } else if (t === LAVA) {
            this.put(j, STONE);
            T[j] = 200;
            this.emit('nitrogen+lava');
            return this.put(i, SMOKE);
          } else if (t === FIRE || t === PLASMA) {
            this.put(j, EMPTY);
            return this.put(i, EMPTY);
          } else if (t === EMPTY ? this.chance(0.002) : T[j] > 40 && this.chance(0.1)) {
            return this.put(i, EMPTY); // boils off
          }
        }
        return this.liquid(i, x, y, c);
      }
      case FIRE: {
        if (this.age(i)) return this.put(i, this.chance(0.35) ? SMOKE : EMPTY);
        if (T[i] < 800) T[i] = 800;
        for (let k = 0; k < 2; k++) {
          const j = this.nb(x, y);
          if (j < 0) continue;
          const t = cells[j];
          if (t === WATER) {
            this.put(i, EMPTY);
            if (this.chance(0.5)) this.put(j, STEAM);
            this.emit('water+fire');
            return;
          }
          if (t === SAND && this.chance(0.04)) {
            cells[j] = GLASS;
            this.emit('fire+sand');
          } else if (FLAM[t] > 0 && this.chance(FLAM[t])) {
            this.ignite(j);
            if (cells[i] !== FIRE) return; // consumed by a blast
          }
        }
        return this.gas(i, x, y, c, 0.4);
      }
      case SMOKE:
        if (this.age(i)) return this.put(i, EMPTY);
        return this.gas(i, x, y, c, 0.8);
      case STEAM:
        if (this.age(i)) return this.put(i, this.chance(0.15) ? WATER : EMPTY);
        if (T[i] < 50 && this.chance(0.01)) {
          this.put(i, WATER);
          this.emit('steam+cold');
          return;
        }
        return this.gas(i, x, y, c, 0.8);
      case METHANE: {
        const j = this.nb(x, y);
        if (T[i] > IGNITE_T[c]) return this.ignite(i);
        if (j >= 0) {
          const t = cells[j];
          if (t === FIRE || t === PLASMA || t === LAVA || t === EMBER || t === TORCH) return this.ignite(i);
        }
        return this.gas(i, x, y, c, 0.6);
      }
      case PLASMA: {
        if (this.age(i)) return this.put(i, this.chance(0.2) ? FIRE : EMPTY);
        T[i] = 3000;
        const j = this.nb(x, y);
        if (j >= 0) {
          const t = cells[j];
          if (FLAM[t] > 0) {
            this.ignite(j, 'plasma+anything');
            if (cells[i] !== PLASMA) return;
          } else if (t !== EMPTY && t !== WALL && t !== PLASMA && t !== FIRE && t !== BLACKHOLE && t !== RADIATION) {
            T[j] += 300;
            this.emit('plasma+anything');
          }
        }
        if (this.chance(0.9)) this.drift(i, x, y);
        return;
      }
      case FAUCET:
        if (this.chance(0.3)) this.spawnNear(x, y, this.g, WATER);
        return;
      case TORCH:
        T[i] = 900;
        if (this.chance(0.6)) this.spawnNear(x, y, -this.g, FIRE);
        if (this.g !== 0 && this.chance(0.2)) this.pump(x, y, -this.g);
        {
          const j = this.nb(x, y);
          if (j >= 0 && cells[j] === SAND && this.chance(0.03)) {
            cells[j] = GLASS;
            this.emit('fire+sand');
          }
        }
        this.hotContact(x, y, 1);
        return;
      case BLACKHOLE:
        return this.blackHole(x, y);
      case RADIATION:
        return this.radiation(i, x, y);
    }
  }

  /** volcanic pressure: a Torch under a lava column pushes fresh lava out of its top */
  private pump(x: number, y: number, dy: number) {
    const w = this.width, cells = this.cells;
    let yy = y + dy;
    if (yy < 0 || yy >= this.height || cells[yy * w + x] !== LAVA) return;
    while (yy >= 0 && yy < this.height && cells[yy * w + x] === LAVA) yy += dy;
    if (yy < 0 || yy >= this.height) return;
    const j = yy * w + x, s = STATE[cells[j]];
    if (cells[j] === EMPTY || s === S_GAS || s === S_ENERGY) this.put(j, LAVA);
  }

  /** spawn `id` into an empty cell in direction dy (0 = any direction) */
  private spawnNear(x: number, y: number, dy: number, id: number) {
    let nx: number, ny: number;
    if (dy === 0) {
      const d = this.r() & 7;
      nx = x + DX[d];
      ny = y + DY[d];
    } else {
      nx = x + (this.r() % 3) - 1;
      ny = y + dy;
    }
    if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) return;
    const j = ny * this.width + nx;
    if (this.cells[j] === EMPTY) this.put(j, id);
  }

  private plant(i: number, x: number, y: number) {
    const cells = this.cells, life = this.life, w = this.width;
    if (this.temp[i] > IGNITE_T[PLANT]) return this.ignite(i);
    // drink adjacent water to keep growing
    const j = this.nb(x, y);
    if (j >= 0 && cells[j] === WATER && this.chance(0.2)) {
      this.put(j, EMPTY);
      if (life[i] < 30) life[i] += 6;
    }
    const l = life[i];
    if (l === 0 || !this.chance(0.15)) return;
    const up = this.g === 0 ? (this.r() & 1 ? 1 : -1) : -this.g;
    const grow = (dx: number, dy: number, budget: number) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= this.height) return false;
      const k = ny * w + nx, t = cells[k];
      if (t !== EMPTY && t !== WATER) return false;
      this.put(k, PLANT);
      life[k] = budget;
      return true;
    };
    const dx = (this.r() % 3) - 1;
    if (grow(dx, up, l - 1)) {
      if (l > 6 && this.chance(0.12)) grow(dx === 0 ? (this.r() & 1 ? 1 : -1) : -dx, 0, l >> 1); // branch
      life[i] = 0;
    } else if (this.chance(0.05)) life[i] = 0; // stuck: stop
  }

  private blackHole(x: number, y: number) {
    const w = this.width, h = this.height, cells = this.cells;
    let ate = false;
    for (let dy = -2; dy <= 2; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= w || dx * dx + dy * dy > 5) continue;
        const j = yy * w + xx, t = cells[j];
        if (t !== EMPTY && t !== WALL && t !== BLACKHOLE) {
          this.put(j, EMPTY);
          ate = true;
        }
      }
    }
    if (ate) this.emit('blackhole');
    // gravitational pull: nudge a few random nearby particles one step inward
    for (let k = 0; k < 4; k++) {
      const ox = (this.r() % 25) - 12, oy = (this.r() % 25) - 12;
      const px = x + ox, py = y + oy;
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const j = py * w + px, s = STATE[cells[j]];
      if (s < S_POWDER) continue;
      const tx = px - Math.sign(ox), ty = py - Math.sign(oy), t = ty * w + tx;
      if (cells[t] === EMPTY) this.swap(j, t);
    }
  }

  private radiation(i: number, x: number, y: number) {
    if (this.age(i)) return this.put(i, EMPTY);
    const w = this.width, h = this.height, cells = this.cells, d = this.aux[i];
    let cur = i, cx = x, cy = y;
    for (let k = 0; k < 2; k++) {
      const nx = cx + DX[d], ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return this.put(cur, EMPTY);
      const j = ny * w + nx, t = cells[j];
      if (t === EMPTY || t === SMOKE || t === STEAM || t === WATER) {
        this.swap(cur, j);
        cur = j;
        cx = nx;
        cy = ny;
      } else if (t === METHANE) {
        this.put(cur, EMPTY);
        return this.ignite(j, 'radiation+methane');
      } else {
        if (t !== WALL) this.temp[j] += 40;
        return this.put(cur, EMPTY);
      }
    }
  }

  // ---- rendering ----
  render() {
    const cells = this.cells, px = this.pixels, T = this.temp, shade = this.shade, life = this.life, n = cells.length;
    const f = this.frame;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (c === EMPTY) {
        px[i] = BG;
        continue;
      }
      const hsh = Math.imul(i ^ (f << 15), 0x9e3779b1) >>> 28; // 0..15 flicker
      let col: number;
      if (c === FIRE) {
        let k = (life[i] >> 1) + (hsh & 3) - 1;
        col = FIRE_LUT[k < 0 ? 0 : k > 15 ? 15 : k];
      } else if (c === PLASMA) col = PLASMA_LUT[hsh];
      else if (c === RADIATION || c === EMBER) col = LUT[(c << 4) | (hsh | 8)];
      else if (c === LAVA) col = LUT[(c << 4) | (((shade[i] >> 4) + (f >> 3)) & 15)];
      else col = LUT[(c << 4) | (shade[i] >> 4)];
      const t = T[i];
      if (t > 450 && !NO_GLOW[c]) {
        const a = t > 1650 ? 0.75 : ((t - 450) / 1200) * 0.75;
        const r = col & 255, g = (col >> 8) & 255, b = (col >> 16) & 255;
        col = abgr(r + (255 - r) * a, g + (90 - g) * a, b + (20 - b) * a);
      } else if (t < -60 && !NO_GLOW[c] && c !== LN2) {
        const r = col & 255, g = (col >> 8) & 255, b = (col >> 16) & 255;
        col = abgr(r + (190 - r) * 0.3, g + (235 - g) * 0.3, b + (255 - b) * 0.3);
      }
      px[i] = col;
    }
  }

  // ---- persistence ----
  serialize(): Uint8Array {
    const n = this.cells.length, out = new Uint8Array(HEADER + n * 4);
    const dv = new DataView(out.buffer);
    out[0] = MAGIC0; out[1] = MAGIC1; out[2] = VERSION;
    dv.setUint16(4, this.width, true);
    dv.setUint16(6, this.height, true);
    out.set(this.cells, HEADER);
    out.set(this.life, HEADER + n);
    const off = HEADER + n * 2, T = this.temp;
    for (let i = 0; i < n; i++) dv.setInt16(off + i * 2, Math.max(-32768, Math.min(32767, Math.round(T[i]))), true);
    return out;
  }

  deserialize(data: Uint8Array) {
    if (data.length < HEADER || data[0] !== MAGIC0 || data[1] !== MAGIC1 || data[2] !== VERSION) throw new Error('Invalid mash snapshot');
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const sw = dv.getUint16(4, true), sh = dv.getUint16(6, true), sn = sw * sh;
    if (data.length < HEADER + sn * 4) throw new Error('Truncated mash snapshot');
    const w = this.width, h = this.height, tOff = HEADER + sn * 2;
    this.clear();
    for (let y = 0; y < h; y++) {
      const sy = sh === h ? y : Math.min(sh - 1, Math.floor((y * sh) / h));
      for (let x = 0; x < w; x++) {
        const sx = sw === w ? x : Math.min(sw - 1, Math.floor((x * sw) / w));
        const s = sy * sw + sx, i = y * w + x;
        const id = data[HEADER + s];
        this.cells[i] = id < N && (id === EMPTY || STATE[id] !== S_EMPTY) ? id : EMPTY;
        this.life[i] = data[HEADER + sn + s];
        this.temp[i] = dv.getInt16(tOff + s * 2, true);
        this.shade[i] = this.r() & 255;
        this.aux[i] = this.cells[i] === RADIATION ? this.r() & 7 : 0;
      }
    }
  }
}
