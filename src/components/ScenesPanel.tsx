import { Sparkles, ArrowDown, ArrowUp, Orbit } from 'lucide-react';
import { SCENES } from '../engine';
import { Sheet } from './ui';

const ACCENT: Record<string, string> = {
  volcano: 'from-orange-600/40 to-red-900/40',
  'acid-lab': 'from-lime-500/30 to-emerald-900/40',
  bunker: 'from-stone-500/30 to-amber-900/30',
  'zero-g-plasma': 'from-fuchsia-500/40 to-indigo-900/40',
};

export default function ScenesPanel({ onLoad, onClose }: { onLoad: (id: string) => void; onClose: () => void }) {
  return (
    <Sheet title="Scenes" icon={<Sparkles size={18} />} onClose={onClose}>
      <p className="mb-3 text-xs text-white/50">One tap clears the canvas and drops you into the chaos.</p>
      <div className="grid grid-cols-2 gap-2">
        {SCENES.map((s) => {
          const G = s.gravity === 'down' ? ArrowDown : s.gravity === 'up' ? ArrowUp : Orbit;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onLoad(s.id)}
              className={`flex min-h-28 flex-col items-start gap-1 rounded-2xl border border-white/10 bg-gradient-to-br p-3 text-left transition-transform hover:border-white/25 active:scale-[0.97] ${
                ACCENT[s.id] ?? 'from-white/10 to-white/5'
              }`}
            >
              <span className="flex w-full items-center justify-between text-sm font-semibold text-white">
                {s.name}
                <G size={14} className="text-white/50" />
              </span>
              <span className="text-xs leading-snug text-white/65">{s.description}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
