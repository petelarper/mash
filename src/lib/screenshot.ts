import type { SimEngine } from '../engine';

/** Copy the engine's pixel buffer onto a new canvas, upscaled with nearest-neighbour. */
export function engineToCanvas(engine: SimEngine, scale: number): HTMLCanvasElement {
  const { width: w, height: h } = engine;
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  src.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(engine.pixels.slice().buffer), w, h), 0, 0);
  if (scale === 1) return src;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(w * scale));
  out.height = Math.max(1, Math.round(h * scale));
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out;
}

export function downloadScreenshot(engine: SimEngine, scale = 3): Promise<void> {
  const canvas = engineToCanvas(engine, scale);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('Could not encode PNG'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mash-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

/** Small PNG data URL for save-slot previews. */
export function thumbnail(engine: SimEngine, maxW = 120): string {
  return engineToCanvas(engine, Math.min(1, maxW / engine.width)).toDataURL('image/png');
}
