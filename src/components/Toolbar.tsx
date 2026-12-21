import {
  Play,
  Pause,
  StepForward,
  ArrowDown,
  ArrowUp,
  Orbit,
  Trash2,
  Camera,
  Save,
  Sparkles,
  FlaskConical,
  SlidersHorizontal,
} from 'lucide-react';
import type { Gravity } from '../engine';
import { IconButton, Slider } from './ui';

export type PanelId = 'scenes' | 'saves' | 'alchemy' | 'controls';

export interface ToolbarProps {
  paused: boolean;
  onTogglePause: () => void;
  onStep: () => void;
  gravity: Gravity;
  onCycleGravity: () => void;
  wind: number;
  onWind: (v: number) => void;
  brush: number;
  onBrush: (v: number) => void;
  onClear: () => void;
  onScreenshot: () => void;
  panel: PanelId | null;
  onPanel: (p: PanelId) => void;
  discovered: number;
  totalReactions: number;
}

const GRAVITY_ICON = { down: ArrowDown, up: ArrowUp, zero: Orbit } as const;
const GRAVITY_LABEL = { down: 'Down', up: 'Up', zero: 'Zero-G' } as const;

export const windLabel = (w: number) => (w === 0 ? '0' : (w > 0 ? '→' : '←') + Math.abs(w).toFixed(1));

export default function Toolbar(p: ToolbarProps) {
  const G = GRAVITY_ICON[p.gravity];
  return (
    <header className="relative z-30 flex h-14 items-center gap-1 border-b border-white/10 bg-neutral-950/80 px-2 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mr-1 flex items-baseline gap-1 pl-1 pr-2">
        <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-fuchsia-500 bg-clip-text text-xl font-black tracking-tight text-transparent">
          mash
        </span>
      </div>

      <IconButton label={p.paused ? 'Play (Space)' : 'Pause (Space)'} onClick={p.onTogglePause} active={p.paused}>
        {p.paused ? <Play size={18} /> : <Pause size={18} />}
      </IconButton>
      <IconButton label="Step frame (.)" onClick={p.onStep} disabled={!p.paused}>
        <StepForward size={18} />
      </IconButton>
      <IconButton label={`Gravity: ${GRAVITY_LABEL[p.gravity]}`} onClick={p.onCycleGravity}>
        <G size={18} />
        <span className="ml-1 hidden w-12 text-left text-xs lg:inline">{GRAVITY_LABEL[p.gravity]}</span>
      </IconButton>

      {/* Desktop inline controls */}
      <div className="ml-3 hidden items-center gap-4 md:flex">
        <Slider label="Wind" value={p.wind} min={-1} max={1} step={0.1} onChange={p.onWind} display={windLabel(p.wind)} className="w-44" />
        <Slider label="Brush" value={p.brush} min={1} max={20} step={1} onChange={p.onBrush} display={String(p.brush)} className="w-44" />
      </div>

      <div className="flex-1" />

      <div className="hidden items-center gap-1 md:flex">
        <IconButton label="Clear canvas (C)" onClick={p.onClear}>
          <Trash2 size={18} />
        </IconButton>
        <IconButton label="Download PNG screenshot" onClick={p.onScreenshot}>
          <Camera size={18} />
        </IconButton>
        <IconButton label="Save slots" onClick={() => p.onPanel('saves')} active={p.panel === 'saves'}>
          <Save size={18} />
        </IconButton>
        <div className="mx-1 h-6 w-px bg-white/10" />
      </div>

      <IconButton label="Scenes" onClick={() => p.onPanel('scenes')} active={p.panel === 'scenes'}>
        <Sparkles size={18} />
        <span className="ml-1.5 hidden text-xs md:inline">Scenes</span>
      </IconButton>
      <IconButton label="Alchemy book" onClick={() => p.onPanel('alchemy')} active={p.panel === 'alchemy'}>
        <FlaskConical size={18} />
        <span className="ml-1 font-mono text-[11px] tabular-nums text-white/70">
          {p.discovered}/{p.totalReactions}
        </span>
      </IconButton>
      <IconButton label="More controls" onClick={() => p.onPanel('controls')} active={p.panel === 'controls'} className="md:hidden">
        <SlidersHorizontal size={18} />
      </IconButton>
    </header>
  );
}
