import { SlidersHorizontal, Trash2, Camera, Save } from 'lucide-react';
import { Sheet, Slider } from './ui';
import { windLabel } from './Toolbar';
import type { ReactNode } from 'react';

/** Mobile-only sheet holding the secondary controls. */
export default function ControlsPanel(p: {
  wind: number;
  onWind: (v: number) => void;
  brush: number;
  onBrush: (v: number) => void;
  onClear: () => void;
  onScreenshot: () => void;
  onSaves: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Controls" icon={<SlidersHorizontal size={18} />} onClose={p.onClose}>
      <div className="flex flex-col gap-5 py-2">
        <Slider label="Brush" value={p.brush} min={1} max={20} step={1} onChange={p.onBrush} display={String(p.brush)} />
        <Slider label="Wind" value={p.wind} min={-1} max={1} step={0.1} onChange={p.onWind} display={windLabel(p.wind)} />
        <div className="grid grid-cols-3 gap-2">
          <Big icon={<Trash2 size={20} />} label="Clear" onClick={p.onClear} />
          <Big icon={<Camera size={20} />} label="Screenshot" onClick={p.onScreenshot} />
          <Big icon={<Save size={20} />} label="Saves" onClick={p.onSaves} />
        </div>
      </div>
    </Sheet>
  );
}

function Big({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border border-white/10 bg-white/5 text-xs text-white/75 active:bg-white/10"
    >
      {icon}
      {label}
    </button>
  );
}
