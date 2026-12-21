import { El, type Category, type ElementDef } from './types';

export const ELEMENTS: ElementDef[] = [
  { id: El.Empty, key: 'empty', name: 'Eraser', category: 'internal', state: 'empty', color: 0x0b0b12, density: 0, hint: 'Erases anything, even walls' },
  { id: El.Wall, key: 'wall', name: 'Wall', category: 'chaos', state: 'static', color: 0x6b6f7a, density: 100, hint: 'Indestructible — survives explosions & black holes' },
  // Solids
  { id: El.Sand, key: 'sand', name: 'Sand', category: 'solid', state: 'powder', color: 0xe8c872, density: 1.6, hint: 'Fire or Lava heat → Glass' },
  { id: El.Stone, key: 'stone', name: 'Stone', category: 'solid', state: 'static', color: 0x8a8d96, density: 2.6, hint: 'Acid dissolves it; extreme heat melts it to Lava' },
  { id: El.Wood, key: 'wood', name: 'Wood', category: 'solid', state: 'static', color: 0x8b5a2b, density: 0.7, hint: 'Burns with Fire; Acid eats it' },
  { id: El.Glass, key: 'glass', name: 'Glass', category: 'solid', state: 'static', color: 0xa8e6f0, density: 2.5, hint: 'Acid-proof — perfect for beakers' },
  { id: El.Ice, key: 'ice', name: 'Ice', category: 'solid', state: 'static', color: 0xbfe9ff, density: 0.92, hint: 'Melts into Water above 0°' },
  { id: El.Gunpowder, key: 'gunpowder', name: 'Gunpowder', category: 'solid', state: 'powder', color: 0x4a4a55, density: 1.4, hint: 'Explodes with Fire or heat' },
  { id: El.Seed, key: 'seed', name: 'Seed', category: 'solid', state: 'powder', color: 0xc9a36b, density: 1.2, hint: 'Add Water → grows branching Plants' },
  { id: El.Plant, key: 'plant', name: 'Plant', category: 'internal', state: 'static', color: 0x3ccf4e, density: 0.9, hint: 'Drinks Water to grow; flammable' },
  { id: El.C4, key: 'c4', name: 'C4', category: 'solid', state: 'static', color: 0xe8dfb8, density: 1.7, hint: 'Huge blast when touched by Fire/Plasma' },
  { id: El.Uranium, key: 'uranium', name: 'Uranium', category: 'solid', state: 'powder', color: 0x7dff3a, density: 19, hint: 'Emits radiation that ignites Methane' },
  // Liquids
  { id: El.Water, key: 'water', name: 'Water', category: 'liquid', state: 'liquid', color: 0x2f7cf6, density: 1.0, hint: 'Lava → Stone + Steam; grows Seeds' },
  { id: El.Oil, key: 'oil', name: 'Oil', category: 'liquid', state: 'liquid', color: 0x6b4520, density: 0.85, hint: 'Floats on Water; very flammable' },
  { id: El.Lava, key: 'lava', name: 'Lava', category: 'liquid', state: 'liquid', color: 0xff5a1f, density: 3.0, hint: 'Water → Stone + Steam; ignites everything' },
  { id: El.Acid, key: 'acid', name: 'Acid', category: 'liquid', state: 'liquid', color: 0xa6ff00, density: 1.2, hint: 'Dissolves Stone, Wood, Plants (not Glass)' },
  { id: El.LiquidNitrogen, key: 'nitrogen', name: 'Liquid N₂', category: 'liquid', state: 'liquid', color: 0x9fd8ff, density: 0.81, hint: 'Freezes Water into Ice; quenches Lava' },
  // Gases / energy
  { id: El.Fire, key: 'fire', name: 'Fire', category: 'gas', state: 'energy', color: 0xff7a1a, density: 0.05, hint: 'Ignites flammables; Sand → Glass' },
  { id: El.Smoke, key: 'smoke', name: 'Smoke', category: 'gas', state: 'gas', color: 0x5e5e66, density: 0.08, hint: 'Rises and fades away' },
  { id: El.Steam, key: 'steam', name: 'Steam', category: 'gas', state: 'gas', color: 0xd8e4ee, density: 0.06, hint: 'Condenses back to Water when cool' },
  { id: El.Methane, key: 'methane', name: 'Methane', category: 'gas', state: 'gas', color: 0x8fae6a, density: 0.03, hint: 'Explosive gas — sparks or radiation set it off' },
  { id: El.Plasma, key: 'plasma', name: 'Plasma', category: 'gas', state: 'energy', color: 0xff4dff, density: 0.01, hint: '3000° chaos — ignites and melts anything' },
  // Spawners
  { id: El.Faucet, key: 'faucet', name: 'Faucet', category: 'chaos', state: 'static', color: 0x4fa3c7, density: 100, hint: 'Endlessly pours Water' },
  { id: El.Torch, key: 'torch', name: 'Torch', category: 'chaos', state: 'static', color: 0xffb347, density: 100, hint: 'Endless Fire source' },
  { id: El.BlackHole, key: 'blackhole', name: 'Black Hole', category: 'chaos', state: 'static', color: 0x2a0a3a, density: 100, hint: 'Pulls in and devours everything' },
  // Internal particles
  { id: El.Radiation, key: 'radiation', name: 'Radiation', category: 'internal', state: 'energy', color: 0x9dff6a, density: 0, hint: 'Straight-flying particle from Uranium' },
  { id: El.Ember, key: 'ember', name: 'Ember', category: 'internal', state: 'powder', color: 0xff9a3c, density: 1.5, hint: 'Falling hot spark' },
];

export const ELEMENT_BY_ID: ElementDef[] = [];
for (const e of ELEMENTS) ELEMENT_BY_ID[e.id] = e;

const pick = (cat: Category) => ELEMENTS.filter((e) => e.category === cat);
export const PALETTE: Record<Category, ElementDef[]> = {
  solid: pick('solid'),
  liquid: pick('liquid'),
  gas: pick('gas'),
  chaos: pick('chaos'),
};
