import { useEffect, useRef, type MutableRefObject } from 'react';
import { El, Engine, type SimEngine } from '../engine';
import { chooseGrid, type SimControl } from '../lib/sim';

interface Props {
  ctrl: MutableRefObject<SimControl>;
  onReady: (engine: SimEngine) => void;
}

declare global {
  interface Window {
    __mash?: {
      engine: SimEngine;
      fps(): number;
      frames: number;
      loadScene?: (id: string) => void;
    };
  }
}

export default function SimCanvas({ ctrl, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const rect = wrapRef.current!.getBoundingClientRect();
    const { gw, gh } = chooseGrid(rect.width, rect.height);
    const engine = new Engine(gw, gh);
    canvas.width = gw;
    canvas.height = gh;
    const ctx = canvas.getContext('2d')!;
    const image = new ImageData(new Uint8ClampedArray(engine.pixels.buffer as ArrayBuffer, engine.pixels.byteOffset, gw * gh * 4), gw, gh);

    // ---- input ----
    let painting = false;
    let erase = false;
    let lastX = 0;
    let lastY = 0;
    const toGrid = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [
        Math.floor(((e.clientX - r.left) / r.width) * gw),
        Math.floor(((e.clientY - r.top) / r.height) * gh),
      ];
    };
    const tool = () => (erase ? El.Empty : ctrl.current.element);
    const strokeTo = (x: number, y: number) => {
      engine.paintLine(lastX, lastY, x, y, ctrl.current.brush, tool());
      lastX = x;
      lastY = y;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      painting = true;
      erase = e.button === 2;
      [lastX, lastY] = toGrid(e);
      engine.paint(lastX, lastY, ctrl.current.brush, tool());
    };
    const move = (e: PointerEvent) => {
      if (!painting) return;
      const events = e.getCoalescedEvents?.() ?? [];
      for (const ce of events.length ? events : [e]) strokeTo(...toGrid(ce));
    };
    const up = (e: PointerEvent) => {
      painting = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    const noMenu = (e: Event) => e.preventDefault();
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', noMenu);

    // ---- loop ----
    let raf = 0;
    let fps = 0;
    let windowFrames = 0;
    let windowStart = performance.now();
    const api = { engine, fps: () => fps, frames: 0 };
    window.__mash = { ...window.__mash, ...api };
    ctrl.current.engine = engine;
    onReadyRef.current(engine);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const c = ctrl.current;
      if (painting) engine.paint(lastX, lastY, c.brush, tool()); // keep pouring while held still
      if (!c.paused || c.stepOnce) {
        engine.step();
        c.stepOnce = false;
      }
      engine.render();
      ctx.putImageData(image, 0, 0);

      window.__mash!.frames++;
      windowFrames++;
      if (now - windowStart >= 500) {
        fps = (windowFrames * 1000) / (now - windowStart);
        windowFrames = 0;
        windowStart = now;
        if (fpsRef.current) fpsRef.current.textContent = `${Math.round(fps)} fps`;
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('contextmenu', noMenu);
      engine.onReaction = null;
      if (ctrl.current.engine === engine) ctrl.current.engine = null;
    };
  }, [ctrl]);

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden bg-[#07070b]">
      <canvas ref={canvasRef} className="sim block h-full w-full cursor-crosshair" />
      <div
        ref={fpsRef}
        className="pointer-events-none absolute right-2 top-2 rounded-md bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-white/60"
      >
        -- fps
      </div>
    </div>
  );
}
