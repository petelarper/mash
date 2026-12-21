import { describe, expect, it } from 'vitest';
import { El, Engine, ELEMENTS, ELEMENT_BY_ID, PALETTE, REACTIONS, SCENES, type ElementId } from './index';

const run = (e: Engine, n: number) => {
  for (let i = 0; i < n; i++) e.step();
};
const fill = (e: Engine, x0: number, y0: number, x1: number, y1: number, id: ElementId) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) e.set(x, y, id);
};
const box = (e: Engine) => {
  fill(e, 0, e.height - 1, e.width - 1, e.height - 1, El.Wall);
  fill(e, 0, 0, 0, e.height - 1, El.Wall);
  fill(e, e.width - 1, 0, e.width - 1, e.height - 1, El.Wall);
};
const recorder = (e: Engine) => {
  const seen = new Set<string>();
  e.onReaction = (id) => seen.add(id);
  return seen;
};
const topOf = (e: Engine, x: number, id: ElementId) => {
  for (let y = 0; y < e.height; y++) if (e.get(x, y) === id) return y;
  return e.height;
};

describe('element tables', () => {
  it('covers every El id and the palette', () => {
    for (const id of Object.values(El)) expect(ELEMENT_BY_ID[id]?.id).toBe(id);
    expect(ELEMENTS.length).toBe(Object.keys(El).length);
    expect(PALETTE.solid.some((e) => e.id === El.Seed)).toBe(true);
    expect(PALETTE.chaos.map((e) => e.id)).toEqual(expect.arrayContaining([El.Faucet, El.Torch, El.BlackHole]));
    const visible = Object.values(PALETTE).flat().length;
    expect(visible).toBeGreaterThanOrEqual(20);
  });
  it('has 15+ unique reactions incl. required ids', () => {
    const ids = REACTIONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(15);
    for (const id of ['lava+water', 'fire+sand', 'water+seed', 'acid+stone', 'acid+wood', 'radiation+methane', 'nitrogen+water', 'fire+gunpowder'])
      expect(ids).toContain(id);
  });
});

describe('physics', () => {
  it('sand falls to the bottom', () => {
    const e = new Engine(20, 40);
    e.set(10, 5, El.Sand);
    run(e, 60);
    expect(e.get(10, 39)).toBe(El.Sand);
    expect(e.count(El.Sand)).toBe(1);
  });

  it('sand piles into a slope, not a tower', () => {
    const e = new Engine(40, 40);
    for (let i = 0; i < 300; i++) {
      e.set(20, 0, El.Sand);
      e.step();
    }
    run(e, 100);
    expect(topOf(e, 20, El.Sand)).toBeGreaterThan(20); // pile spread out
  });

  it('water levels out', () => {
    const e = new Engine(60, 40);
    box(e);
    fill(e, 1, 5, 8, 38, El.Water); // tall column on the left
    const before = e.count(El.Water);
    run(e, 600);
    expect(e.count(El.Water)).toBe(before);
    const heights: number[] = [];
    for (let x = 1; x < 59; x++) heights.push(topOf(e, x, El.Water));
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2);
  });

  it('oil floats on water', () => {
    const e = new Engine(30, 40);
    box(e);
    fill(e, 1, 28, 28, 38, El.Oil);
    fill(e, 1, 15, 28, 27, El.Water);
    run(e, 400);
    let oilY = 0, waterY = 0;
    for (let i = 0; i < e.cells.length; i++) {
      const y = Math.floor(i / e.width);
      if (e.cells[i] === El.Oil) oilY += y / e.count(El.Oil);
      if (e.cells[i] === El.Water) waterY += y / e.count(El.Water);
    }
    expect(oilY).toBeLessThan(waterY - 5);
  });

  it('gravity up makes sand rise', () => {
    const e = new Engine(20, 40);
    e.gravity = 'up';
    e.set(10, 30, El.Sand);
    run(e, 60);
    expect(e.get(10, 0)).toBe(El.Sand);
  });

  it('gases rise and fade', () => {
    const e = new Engine(40, 60);
    fill(e, 15, 50, 25, 55, El.Smoke);
    run(e, 20);
    let sumY = 0;
    for (let i = 0; i < e.cells.length; i++) if (e.cells[i] === El.Smoke) sumY += Math.floor(i / e.width);
    expect(sumY / e.count(El.Smoke)).toBeLessThan(45);
    run(e, 300);
    expect(e.count(El.Smoke)).toBe(0);
  });
});

describe('reactions', () => {
  it('fire + gunpowder explodes', () => {
    const e = new Engine(60, 60);
    box(e);
    const seen = recorder(e);
    fill(e, 20, 40, 40, 58, El.Gunpowder);
    run(e, 100); // let the pile settle
    const before = e.count(El.Gunpowder);
    e.paint(30, topOf(e, 30, El.Gunpowder) - 2, 2, El.Fire);
    run(e, 60);
    expect(seen.has('fire+gunpowder')).toBe(true);
    expect(e.count(El.Gunpowder)).toBeLessThan(before * 0.3);
    expect(e.count(El.Fire) + e.count(El.Smoke) + e.count(El.Ember)).toBeGreaterThan(0);
  });

  it('water + lava creates stone and steam', () => {
    const e = new Engine(40, 40);
    box(e);
    const seen = recorder(e);
    fill(e, 1, 30, 38, 38, El.Water);
    fill(e, 15, 20, 25, 25, El.Lava);
    let steam = 0;
    for (let i = 0; i < 40; i++) {
      e.step();
      steam = Math.max(steam, e.count(El.Steam));
    }
    expect(seen.has('lava+water')).toBe(true);
    expect(e.count(El.Stone)).toBeGreaterThan(0);
    expect(steam).toBeGreaterThan(0);
  });

  it('fire turns sand into glass', () => {
    const e = new Engine(30, 30);
    box(e);
    const seen = recorder(e);
    fill(e, 1, 20, 28, 28, El.Sand);
    fill(e, 10, 19, 20, 19, El.Torch);
    run(e, 200);
    expect(seen.has('fire+sand')).toBe(true);
    expect(e.count(El.Glass)).toBeGreaterThan(0);
  });

  it('liquid nitrogen freezes water into ice', () => {
    const e = new Engine(30, 30);
    box(e);
    const seen = recorder(e);
    fill(e, 1, 20, 28, 28, El.Water);
    fill(e, 5, 15, 25, 19, El.LiquidNitrogen);
    run(e, 60);
    expect(seen.has('nitrogen+water')).toBe(true);
    expect(e.count(El.Ice)).toBeGreaterThan(10);
  });

  it('seed + water grows a plant', () => {
    const e = new Engine(40, 60);
    box(e);
    const seen = recorder(e);
    fill(e, 1, 55, 38, 58, El.Water);
    fill(e, 18, 50, 22, 50, El.Seed);
    run(e, 400);
    expect(seen.has('water+seed')).toBe(true);
    expect(e.count(El.Plant)).toBeGreaterThan(20);
    expect(topOf(e, 20, El.Plant) < 50 || [...Array(38).keys()].some((x) => topOf(e, x + 1, El.Plant) < 45)).toBe(true);
  });

  it('acid dissolves stone but not glass', () => {
    const e = new Engine(30, 40);
    const seen = recorder(e);
    fill(e, 0, 39, 29, 39, El.Glass);
    fill(e, 0, 0, 0, 38, El.Glass);
    fill(e, 29, 0, 29, 38, El.Glass);
    fill(e, 1, 30, 28, 38, El.Stone);
    const stone = e.count(El.Stone), glass = e.count(El.Glass);
    fill(e, 1, 10, 28, 20, El.Acid);
    run(e, 400);
    expect(seen.has('acid+stone')).toBe(true);
    expect(e.count(El.Stone)).toBeLessThan(stone * 0.7);
    expect(e.count(El.Glass)).toBe(glass);
  });

  it('uranium radiation ignites methane', () => {
    const e = new Engine(40, 40);
    const seen = recorder(e);
    fill(e, 18, 18, 22, 22, El.Uranium);
    e.gravity = 'zero';
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 40; x++) if ((x < 12 || x > 28 || y < 12 || y > 28) && e.get(x, y) === El.Empty) e.set(x, y, El.Methane);
    run(e, 400);
    expect(seen.has('radiation+methane')).toBe(true);
  });

  it('C4 explodes from fire, black hole consumes', () => {
    const e = new Engine(60, 60);
    const seen = recorder(e);
    fill(e, 25, 50, 35, 55, El.C4);
    e.set(30, 49, El.Fire);
    fill(e, 5, 5, 6, 6, El.BlackHole);
    fill(e, 5, 2, 10, 3, El.Sand);
    run(e, 30);
    expect(seen.has('fire+c4')).toBe(true);
    expect(seen.has('blackhole')).toBe(true);
    expect(e.count(El.C4)).toBe(0);
  });
});

describe('engine', () => {
  it('is deterministic for the same seed and actions', () => {
    const make = () => {
      const e = new Engine(80, 60, 42);
      e.paintLine(5, 5, 70, 20, 4, El.Sand);
      e.paint(40, 40, 6, El.Water);
      e.paint(20, 50, 3, El.Fire);
      e.paint(60, 50, 4, El.Gunpowder);
      run(e, 150);
      return e;
    };
    const a = make(), b = make();
    expect(Buffer.from(a.cells).equals(Buffer.from(b.cells))).toBe(true);
    expect(a.temp).toEqual(b.temp);
  });

  it('serialize / deserialize round-trips', () => {
    const a = new Engine(50, 40, 7);
    SCENES[0].build(a);
    run(a, 30);
    const data = a.serialize();
    const b = new Engine(50, 40, 99);
    b.deserialize(data);
    expect(Buffer.from(b.cells).equals(Buffer.from(a.cells))).toBe(true);
    for (let i = 0; i < a.temp.length; i++) expect(Math.abs(b.temp[i] - a.temp[i])).toBeLessThanOrEqual(0.5);
    // different size rescales instead of throwing
    const c = new Engine(100, 80);
    c.deserialize(data);
    expect(c.count(El.Stone)).toBeGreaterThan(a.count(El.Stone) * 3);
    expect(() => c.deserialize(new Uint8Array([1, 2, 3]))).toThrow();
  });

  it('paint fills circles; eraser removes walls; paintLine has no gaps', () => {
    const e = new Engine(100, 50);
    e.paint(20, 20, 5, El.Wall);
    expect(e.count(El.Wall)).toBeGreaterThan(70);
    e.paint(20, 20, 6, El.Empty);
    expect(e.count(El.Wall)).toBe(0);
    e.paintLine(2, 10, 97, 40, 1, El.Stone);
    for (let x = 3; x < 97; x++) {
      let hit = false;
      for (let y = 0; y < 50; y++) if (e.get(x, y) === El.Stone) hit = true;
      expect(hit).toBe(true);
    }
    // non-empty paint does not overwrite existing cells
    e.paint(50, 25, 10, El.Water);
    expect(e.count(El.Stone)).toBeGreaterThan(90);
  });

  it('render fills opaque pixels', () => {
    const e = new Engine(32, 32);
    SCENES[0].build(e);
    e.step();
    e.render();
    for (let i = 0; i < e.pixels.length; i++) expect(e.pixels[i] >>> 24).toBe(255);
  });

  it.each(SCENES.map((s) => [s.id, s] as const))('scene %s builds and runs 100 frames', (_id, scene) => {
    for (const [w, h] of [[320, 200], [160, 240]]) {
      const e = new Engine(w, h);
      scene.build(e);
      expect(e.gravity).toBe(scene.gravity);
      const filled = e.cells.length - e.count(El.Empty);
      expect(filled).toBeGreaterThan(50);
      const before = e.serialize();
      run(e, 100);
      e.render();
      expect(Buffer.from(e.serialize()).equals(Buffer.from(before))).toBe(false);
    }
  });

  it('scene ids match the contract', () => {
    expect(SCENES.map((s) => s.id)).toEqual(['volcano', 'acid-lab', 'bunker', 'zero-g-plasma']);
  });

  it('performance: 320x200 heavy load', () => {
    const e = new Engine(320, 200, 3);
    const mix: ElementId[] = [El.Sand, El.Water, El.Oil, El.Stone, El.Lava, El.Smoke, El.Wood, El.Acid, El.Fire, El.Seed];
    for (let y = 100; y < 200; y++) for (let x = 0; x < 320; x++) e.set(x, y, mix[((x >> 3) + (y >> 3)) % mix.length]);
    run(e, 5); // warm-up
    const t0 = performance.now();
    for (let i = 0; i < 60; i++) {
      e.step();
      e.render();
    }
    const ms = (performance.now() - t0) / 60;
    console.log(`perf: ${ms.toFixed(2)} ms per step+render @320x200`);
    expect(ms * 60).toBeLessThan(3000);
  });
});
