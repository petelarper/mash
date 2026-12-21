import { FlaskConical, Lock, RotateCcw } from 'lucide-react';
import { REACTIONS } from '../engine';
import { Sheet } from './ui';

export default function AlchemyPanel({
  discovered,
  onReset,
  onClose,
}: {
  discovered: ReadonlySet<string>;
  onReset: () => void;
  onClose: () => void;
}) {
  const found = REACTIONS.filter((r) => discovered.has(r.id)).length;
  return (
    <Sheet title="Alchemy Book" icon={<FlaskConical size={18} />} onClose={onClose}>
      <div className="mb-3 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-400 to-fuchsia-500 transition-all"
            style={{ width: `${(found / Math.max(1, REACTIONS.length)) * 100}%` }}
          />
        </div>
        <span className="font-mono text-xs text-white/70">
          {found}/{REACTIONS.length}
        </span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {REACTIONS.map((r) => {
          const ok = discovered.has(r.id);
          return (
            <li
              key={r.id}
              className={`flex items-start gap-3 rounded-xl border px-3 py-2 ${
                ok ? 'border-orange-400/25 bg-orange-500/10' : 'border-white/5 bg-white/[0.03]'
              }`}
            >
              {ok ? (
                <FlaskConical size={16} className="mt-0.5 shrink-0 text-orange-300" />
              ) : (
                <Lock size={16} className="mt-0.5 shrink-0 text-white/25" />
              )}
              <div className="min-w-0">
                <div className={`text-sm font-medium ${ok ? 'text-white' : 'text-white/30'}`}>{ok ? r.name : '???'}</div>
                <div className={`text-xs ${ok ? 'text-white/60' : 'text-white/20'}`}>{ok ? r.description : 'Undiscovered reaction'}</div>
              </div>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onReset}
        className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 text-xs text-white/60 hover:bg-white/5"
      >
        <RotateCcw size={14} /> Reset discoveries
      </button>
    </Sheet>
  );
}
