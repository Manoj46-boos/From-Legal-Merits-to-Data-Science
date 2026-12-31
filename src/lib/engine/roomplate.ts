/**
 * roomplate.ts — the 3D Chambers set as the film's background layer (U-05 / F-01 / F-24).
 *
 * scripts/loops3d/room_plate.py renders one true-perspective still per chapter tone to
 * public/room/<tone>.png (evergreen walls, three arched windows glowing with the tone, a desk
 * whose top edge meets the presenter's ground line). room() draws it under every scene with a
 * slow parallax and a veil that keeps ink legible — so the film is never a flat gradient and
 * never black. When a plate is missing the flat paintBg path is used unchanged.
 */
export type RoomTone = 'up' | 'down' | 'gold' | 'neutral';
const TONES: RoomTone[] = ['up', 'down', 'gold', 'neutral'];
type Img = unknown;
const isNode = typeof process !== 'undefined' && !!(process as { versions?: { node?: string } }).versions?.node;
function nodeRequire(mod: string): unknown { try { return typeof require === 'function' ? require(mod) : null; } catch { return null; } }

const cache = new Map<string, Img | null>();
let loading: Promise<void> | null = null;

export function roomPlatePath(tone: RoomTone): string {
  if (isNode) {
    try {
      const dir = (typeof __dirname === 'string') ? __dirname : null;
      const pth = nodeRequire('path') as { resolve(...s: string[]): string } | null;
      if (pth) return dir ? pth.resolve(dir, '..', 'public', 'room', `${tone}.png`) : pth.resolve(process.cwd(), 'public', 'room', `${tone}.png`);
    } catch { /* cwd-relative */ }
    return `public/room/${tone}.png`;
  }
  return `/room/${tone}.png`;
}

/** Async preload (node-canvas loadImage / browser Image). Missing plates resolve to null — the flat path stays. */
export function preloadRoomPlates(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    const loadImage: ((p: string) => Promise<Img>) | null = (() => {
      if (isNode) { try { const cm = nodeRequire('canvas') as { loadImage?: (p: string) => Promise<Img> } | null; return cm?.loadImage ?? null; } catch { return null; } }
      if (typeof Image !== 'undefined') return (p) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = p; });
      return null;
    })();
    for (const tone of TONES) {
      const p = roomPlatePath(tone);
      if (isNode) { const fs = nodeRequire('fs') as { existsSync(p: string): boolean } | null; if (fs && !fs.existsSync(p)) { cache.set(tone, null); continue; } }
      try { cache.set(tone, loadImage ? await loadImage(p) : null); } catch { cache.set(tone, null); }
    }
  })();
  return loading;
}

export function roomPlate(tone: string): Img | null { return cache.get((TONES as string[]).includes(tone) ? tone : 'gold') ?? null; }
export function roomPlatesReady(): number { let n = 0; for (const v of cache.values()) if (v) n++; return n; }
