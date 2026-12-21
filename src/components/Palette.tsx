import { Eraser, Mountain, Droplets, Wind, Zap } from 'lucide-react';
import { El, PALETTE, type Category, type ElementDef, type ElementId } from '../engine';
import { hex } from '../lib/color';

export const ERASER: ElementDef = {
  id: El.Empty,
  key: 'eraser',
  name: 'Eraser',
  category: 'chaos',
  state: 'empty',
  color: 0x3f3f46,
  density: 0,
  hint: 'Wipes anything it touches (right-click erases too)',
};

const TABS: { id: Category; label: string; icon: typeof Mountain }[] = [
  { id: 'solid', label: 'Solids', icon: Mountain },
  { id: 'liquid', label: 'Liquids', icon: Droplets },
  { id: 'gas', label: 'Gases', icon: Wind },
  { id: 'chaos', label: 'Chaos', icon: Zap },
];

export const elementsFor = (cat: Category): ElementDef[] => (cat === 'chaos' ? [...PALETTE.chaos, ERASER] : PALETTE[cat]);

export default function Palette({
  category,
  onCategory,
  selected,
  onSelect,
}: {
  category: Category;
  onCategory: (c: Category) => void;
  selected: ElementId;
  onSelect: (id: ElementId) => void;
}) {
  return (
    <div className="border-t border-white/10 bg-neutral-950/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="flex gap-1 px-2 pt-2" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={category === id}
            onClick={() => onCategory(id)}
            className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors md:flex-none md:px-4 ${
              category === id ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-2 py-2">
        {elementsFor(category).map((el) => {
          const active = el.id === selected;
          return (
            <button
              key={el.key}
              type="button"
              title={el.hint}
              aria-pressed={active}
              onClick={() => onSelect(el.id)}
              className={`flex h-12 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm transition-all ${
                active
                  ? 'border-orange-400/70 bg-orange-500/15 text-white shadow-[0_0_16px_-4px_rgba(251,146,60,0.7)]'
                  : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              {el.id === El.Empty ? (
                <Eraser size={18} className="text-white/70" />
              ) : (
                <span
                  className="h-5 w-5 rounded-md ring-1 ring-inset ring-white/25"
                  style={{ background: hex(el.color), boxShadow: active ? `0 0 10px ${hex(el.color)}` : undefined }}
                />
              )}
              <span className="whitespace-nowrap">{el.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
