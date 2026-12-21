import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function IconButton({
  label,
  onClick,
  children,
  active,
  disabled,
  className = '',
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`relative flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl px-2 transition-colors disabled:opacity-30 ${
        active ? 'bg-orange-500/20 text-orange-300' : 'text-white/80 hover:bg-white/10 active:bg-white/15'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
  className = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  display: string;
  className?: string;
}) {
  return (
    <label className={`flex items-center gap-2 text-xs text-white/60 ${className}`}>
      <span className="w-10 shrink-0">{label}</span>
      <input
        type="range"
        className="slider min-w-0 flex-1"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="w-9 shrink-0 text-right font-mono tabular-nums text-white/80">{display}</span>
    </label>
  );
}

/** Bottom sheet on mobile, floating popover (top-right) on desktop. */
export function Sheet({ title, icon, onClose, children }: { title: string; icon: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pointer-events-none absolute inset-0 bg-black/40 md:bg-transparent" />
      <div
        role="dialog"
        aria-label={title}
        className="animate-sheet-in absolute inset-x-0 bottom-0 flex max-h-[78vh] flex-col rounded-t-3xl border border-white/10 bg-neutral-900/90 pb-[env(safe-area-inset-bottom)] shadow-2xl backdrop-blur-xl md:inset-x-auto md:bottom-auto md:right-3 md:top-16 md:max-h-[calc(100vh-5rem)] md:w-[380px] md:rounded-2xl"
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 md:hidden" />
        <div className="flex items-center gap-2 px-4 pb-2 pt-3">
          <span className="text-orange-300">{icon}</span>
          <h2 className="flex-1 text-sm font-semibold tracking-wide text-white">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
        <div className="no-scrollbar overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  );
}
