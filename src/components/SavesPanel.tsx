import { useState, type ReactNode } from 'react';
import { Save, Download, Trash2, ImageOff } from 'lucide-react';
import { SLOT_COUNT, readSlot, type SlotMeta } from '../lib/storage';
import { Sheet } from './ui';

const readAll = () => Array.from({ length: SLOT_COUNT }, (_, i) => readSlot(i));

export default function SavesPanel({
  onSave,
  onLoad,
  onDelete,
  onClose,
}: {
  onSave: (n: number) => Promise<boolean>;
  onLoad: (n: number) => Promise<void>;
  onDelete: (n: number) => void;
  onClose: () => void;
}) {
  const [slots, setSlots] = useState<(SlotMeta | null)[]>(readAll);
  const [busy, setBusy] = useState<number | null>(null);
  const refresh = () => setSlots(readAll());

  const run = async (n: number, fn: () => Promise<unknown> | void) => {
    setBusy(n);
    try {
      await fn();
    } finally {
      setBusy(null);
      refresh();
    }
  };

  return (
    <Sheet title="Save Slots" icon={<Save size={18} />} onClose={onClose}>
      <p className="mb-3 text-xs text-white/50">Worlds are compressed and kept in this browser.</p>
      <ul className="flex flex-col gap-2">
        {slots.map((meta, n) => (
          <li key={n} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
            <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/60 ring-1 ring-white/10">
              {meta ? (
                <img src={meta.thumbnail} alt={`Slot ${n + 1} preview`} className="h-full w-full object-contain [image-rendering:pixelated]" />
              ) : (
                <ImageOff size={18} className="text-white/20" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-white">Slot {n + 1}</div>
              <div className="truncate text-xs text-white/45">
                {meta ? new Date(meta.savedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Empty'}
              </div>
            </div>
            <div className="flex gap-1">
              <SlotBtn label="Save" disabled={busy !== null} onClick={() => run(n, () => onSave(n))}>
                <Save size={16} />
              </SlotBtn>
              <SlotBtn label="Load" disabled={!meta || busy !== null} onClick={() => run(n, () => onLoad(n))}>
                <Download size={16} />
              </SlotBtn>
              <SlotBtn label="Delete" disabled={!meta || busy !== null} onClick={() => run(n, () => onDelete(n))}>
                <Trash2 size={16} />
              </SlotBtn>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function SlotBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={`${label} slot`}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-white/80 hover:bg-white/10 disabled:opacity-25"
    >
      {children}
    </button>
  );
}
