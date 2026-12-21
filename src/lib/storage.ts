import { Engine, type ElementId, type SimEngine } from '../engine';
import { thumbnail } from './screenshot';

export const SLOT_COUNT = 4;
const slotKey = (n: number) => `mash.slot.${n}`;

export interface SlotMeta {
  savedAt: number;
  w: number;
  h: number;
  thumbnail: string;
}
interface SlotRecord extends SlotMeta {
  codec: 'deflate' | 'rle';
  data: string; // base64
}

// ---------- base64 ----------
function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// ---------- RLE fallback: pairs of (runLength 1..255, value) ----------
export function rleEncode(src: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < src.length; ) {
    const v = src[i];
    let n = 1;
    while (n < 255 && i + n < src.length && src[i + n] === v) n++;
    out.push(n, v);
    i += n;
  }
  return Uint8Array.from(out);
}
export function rleDecode(src: Uint8Array): Uint8Array {
  let len = 0;
  for (let i = 0; i < src.length; i += 2) len += src[i];
  const out = new Uint8Array(len);
  let o = 0;
  for (let i = 0; i < src.length; i += 2) {
    out.fill(src[i + 1], o, o + src[i]);
    o += src[i];
  }
  return out;
}

// ---------- deflate via CompressionStream ----------
const hasStreams = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const buf = await new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(buf);
}

// ---------- public API ----------
export function readSlot(n: number): SlotMeta | null {
  try {
    const raw = localStorage.getItem(slotKey(n));
    if (!raw) return null;
    const { savedAt, w, h, thumbnail } = JSON.parse(raw) as SlotRecord;
    return { savedAt, w, h, thumbnail };
  } catch {
    return null;
  }
}

export async function saveSlot(n: number, engine: SimEngine): Promise<SlotMeta> {
  const raw = engine.serialize();
  let codec: SlotRecord['codec'] = 'rle';
  let packed: Uint8Array;
  if (hasStreams) {
    try {
      packed = await pipe(raw, new CompressionStream('deflate-raw'));
      codec = 'deflate';
    } catch {
      packed = rleEncode(raw);
    }
  } else packed = rleEncode(raw);
  const meta: SlotMeta = { savedAt: Date.now(), w: engine.width, h: engine.height, thumbnail: thumbnail(engine) };
  const record: SlotRecord = { ...meta, codec, data: toBase64(packed) };
  localStorage.setItem(slotKey(n), JSON.stringify(record)); // may throw QuotaExceededError
  return meta;
}

export async function loadSlot(n: number, engine: SimEngine): Promise<boolean> {
  const raw = localStorage.getItem(slotKey(n));
  if (!raw) return false;
  const rec = JSON.parse(raw) as SlotRecord;
  const packed = fromBase64(rec.data);
  const data = rec.codec === 'deflate' ? await pipe(packed, new DecompressionStream('deflate-raw')) : rleDecode(packed);

  if (rec.w === engine.width && rec.h === engine.height) {
    engine.deserialize(data);
    return true;
  }
  // Saved on a different screen size: decode at the original size, then resample the cells.
  const tmp = new Engine(rec.w, rec.h);
  tmp.deserialize(data);
  engine.clear();
  for (let y = 0; y < engine.height; y++) {
    const sy = Math.min(rec.h - 1, Math.floor((y * rec.h) / engine.height));
    for (let x = 0; x < engine.width; x++) {
      const id = tmp.cells[sy * rec.w + Math.min(rec.w - 1, Math.floor((x * rec.w) / engine.width))];
      if (id !== 0) engine.set(x, y, id as ElementId);
    }
  }
  return true;
}

export function deleteSlot(n: number) {
  localStorage.removeItem(slotKey(n));
}

export function isQuotaError(e: unknown): boolean {
  return e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
}
