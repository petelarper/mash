import { useCallback, useEffect, useRef, useState } from 'react';
import { El, ELEMENT_BY_ID, REACTIONS, SCENES, type Category, type ElementId, type Gravity, type SimEngine } from './engine';
import SimCanvas from './components/SimCanvas';
import Toolbar, { type PanelId } from './components/Toolbar';
import Palette, { ERASER } from './components/Palette';
import Toasts, { type Toast } from './components/Toasts';
import ScenesPanel from './components/ScenesPanel';
import SavesPanel from './components/SavesPanel';
import AlchemyPanel from './components/AlchemyPanel';
import ControlsPanel from './components/ControlsPanel';
import { loadDiscoveries, saveDiscoveries } from './lib/discoveries';
import { downloadScreenshot } from './lib/screenshot';
import { deleteSlot, isQuotaError, loadSlot, saveSlot } from './lib/storage';
import { hex } from './lib/color';
import type { SimControl } from './lib/sim';

const REACTION_BY_ID = new Map(REACTIONS.map((r) => [r.id, r]));
const GRAVITY_CYCLE: Record<Gravity, Gravity> = { down: 'up', up: 'zero', zero: 'down' };
const countFound = (s: Set<string>) => REACTIONS.reduce((n, r) => n + (s.has(r.id) ? 1 : 0), 0);

export default function App() {
  const ctrl = useRef<SimControl>({ engine: null, paused: false, stepOnce: false, element: El.Sand, brush: 4 });
  const discovered = useRef<Set<string>>(loadDiscoveries());

  const [paused, setPaused] = useState(false);
  const [gravity, setGravity] = useState<Gravity>('down');
  const [wind, setWind] = useState(0);
  const [brush, setBrush] = useState(4);
  const [element, setElement] = useState<ElementId>(El.Sand);
  const [category, setCategory] = useState<Category>('solid');
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [found, setFound] = useState(() => countFound(discovered.current));
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Keep the rAF loop's view of UI state in sync (no re-render on the loop side).
  ctrl.current.paused = paused;
  ctrl.current.element = element;
  ctrl.current.brush = brush;
  useEffect(() => {
    const e = ctrl.current.engine;
    if (e) {
      e.gravity = gravity;
      e.wind = wind;
    }
  }, [gravity, wind]);

  const toastId = useRef(0);
  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { ...t, id }].slice(-3));
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3500);
  }, []);

  const loadScene = useCallback((id: string) => {
    const engine = ctrl.current.engine;
    const scene = SCENES.find((s) => s.id === id);
    if (!engine || !scene) return;
    engine.clear();
    engine.gravity = scene.gravity;
    engine.wind = scene.wind;
    scene.build(engine);
    setGravity(scene.gravity);
    setWind(scene.wind);
    setPaused(false);
    setPanel(null);
  }, []);

  const onReady = useCallback(
    (engine: SimEngine) => {
      engine.gravity = gravity;
      engine.wind = wind;
      const set = discovered.current;
      engine.onReaction = (rid) => {
        if (set.has(rid)) return; // hot path: called per reaction occurrence
        set.add(rid);
        saveDiscoveries(set);
        setFound(countFound(set));
        const r = REACTION_BY_ID.get(rid);
        if (r) pushToast({ kind: 'discovery', title: r.name, body: r.description });
      };
      if (window.__mash) window.__mash.loadScene = loadScene;
    },
    [],
  );

  const step = useCallback(() => {
    if (ctrl.current.paused) ctrl.current.stepOnce = true;
  }, []);
  const clear = useCallback(() => ctrl.current.engine?.clear(), []);
  const screenshot = useCallback(() => {
    const e = ctrl.current.engine;
    if (e) downloadScreenshot(e).catch(() => pushToast({ kind: 'error', title: 'Screenshot failed' }));
  }, [pushToast]);
  const togglePanel = (p: PanelId) => setPanel((cur) => (cur === p ? null : p));

  const onSave = async (n: number) => {
    const e = ctrl.current.engine;
    if (!e) return false;
    try {
      await saveSlot(n, e);
      pushToast({ kind: 'info', title: `Saved to slot ${n + 1}` });
      return true;
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not save',
        body: isQuotaError(err) ? 'Browser storage is full — delete a slot and try again.' : String(err),
      });
      return false;
    }
  };
  const onLoad = async (n: number) => {
    const e = ctrl.current.engine;
    if (!e) return;
    try {
      if (await loadSlot(n, e)) {
        pushToast({ kind: 'info', title: `Loaded slot ${n + 1}` });
        setPanel(null);
      }
    } catch {
      pushToast({ kind: 'error', title: 'Could not load', body: 'That save looks corrupted.' });
    }
  };

  const resetDiscoveries = () => {
    discovered.current.clear();
    saveDiscoveries(discovered.current);
    setFound(0);
  };

  // Keyboard shortcuts (desktop).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range'))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === '.') step();
      else if (e.key === '[') setBrush((b) => Math.max(1, b - 1));
      else if (e.key === ']') setBrush((b) => Math.min(20, b + 1));
      else if (e.key === 'c' || e.key === 'C') clear();
      else if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, clear]);

  const selected = element === El.Empty ? ERASER : ELEMENT_BY_ID[element];

  return (
    <div className="flex h-full flex-col">
      <Toolbar
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onStep={step}
        gravity={gravity}
        onCycleGravity={() => setGravity((g) => GRAVITY_CYCLE[g])}
        wind={wind}
        onWind={setWind}
        brush={brush}
        onBrush={setBrush}
        onClear={clear}
        onScreenshot={screenshot}
        panel={panel}
        onPanel={togglePanel}
        discovered={found}
        totalReactions={REACTIONS.length}
      />

      <main className="relative min-h-0 flex-1">
        <SimCanvas ctrl={ctrl} onReady={onReady} />
        {selected && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-3">
            <div className="flex max-w-full items-center gap-2 truncate rounded-full border border-white/10 bg-black/55 px-3 py-1 text-xs text-white/75 backdrop-blur-md">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: hex(selected.color) }} />
              <span className="font-semibold text-white">{selected.name}</span>
              <span className="truncate text-white/60">{selected.hint}</span>
            </div>
          </div>
        )}
      </main>

      <Palette category={category} onCategory={setCategory} selected={element} onSelect={setElement} />

      {panel === 'scenes' && <ScenesPanel onLoad={loadScene} onClose={() => setPanel(null)} />}
      {panel === 'alchemy' && <AlchemyPanel discovered={discovered.current} onReset={resetDiscoveries} onClose={() => setPanel(null)} />}
      {panel === 'saves' && (
        <SavesPanel onSave={onSave} onLoad={onLoad} onDelete={deleteSlot} onClose={() => setPanel(null)} />
      )}
      {panel === 'controls' && (
        <ControlsPanel
          wind={wind}
          onWind={setWind}
          brush={brush}
          onBrush={setBrush}
          onClear={() => {
            clear();
            setPanel(null);
          }}
          onScreenshot={screenshot}
          onSaves={() => setPanel('saves')}
          onClose={() => setPanel(null)}
        />
      )}

      <Toasts toasts={toasts} />
    </div>
  );
}
