import { FlaskConical, AlertTriangle, CheckCircle2 } from 'lucide-react';

export interface Toast {
  id: number;
  kind: 'discovery' | 'error' | 'info';
  title: string;
  body?: string;
}

export default function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[3.75rem] z-50 flex flex-col items-center gap-2 px-3">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`animate-toast-in flex w-full max-md:[&:nth-last-child(n+3)]:hidden max-w-sm items-start gap-2.5 rounded-xl border px-3 py-2 md:gap-3 md:rounded-2xl md:px-4 md:py-3 shadow-2xl backdrop-blur-xl ${
            t.kind === 'discovery'
              ? 'border-orange-400/40 bg-neutral-900/85 bg-gradient-to-br from-orange-500/20 to-fuchsia-600/15'
              : t.kind === 'error'
                ? 'border-red-400/40 bg-red-950/70'
                : 'border-white/15 bg-neutral-900/80'
          }`}
        >
          <span className="mt-0.5 shrink-0">
            {t.kind === 'discovery' ? (
              <FlaskConical size={18} className="text-orange-300" />
            ) : t.kind === 'error' ? (
              <AlertTriangle size={18} className="text-red-300" />
            ) : (
              <CheckCircle2 size={18} className="text-emerald-300" />
            )}
          </span>
          <div className="min-w-0">
            {t.kind === 'discovery' && (
              <div className="hidden text-[10px] font-semibold uppercase tracking-widest text-orange-200/80 md:block">New reaction discovered!</div>
            )}
            <div className="text-[13px] font-semibold leading-tight text-white md:text-sm">
              {t.kind === 'discovery' && <span className="text-orange-300 md:hidden">New reaction: </span>}
              {t.title}
            </div>
            {t.body && <div className="text-xs text-white/70">{t.body}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
