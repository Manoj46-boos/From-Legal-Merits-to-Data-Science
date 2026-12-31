/**
 * THE COUNSEL — the 3D presenter, composited into the canvas film.
 *
 * assets: public/loops3d/<loop>/f####.png (512×640 RGBA, Cycles, transparent
 * film + shadow catcher) and public/loops3d/meta.json (frame counts + per-frame
 * head/mouth anchors in frame pixels). The compositor:
 *   - draws the sprite on the film's ground line at the scene's rig scale,
 *   - lip-syncs a 2D mouth onto the 3D head from the word timings (the loops
 *     are rendered without a mouth on purpose — the viseme must follow THIS
 *     narration, not a baked one),
 *   - nods on word onsets, mirrors for the facing direction,
 *   - registers the body band with the collision guard,
 *   - falls back cleanly (returns false) so counsel2d can draw instead.
 */
import { PALETTE, rgba, setFont, offscreen } from './theme';
import { registerRect } from './collision';
import { preloadRoomPlates } from './roomplate';

export const LOOPS3D_NAMES = ['walk', 'present', 'point', 'think', 'wave', 'read', 'palms', 'crossarms', 'shock', 'reach'] as const;
export type Loop3dName = typeof LOOPS3D_NAMES[number];
const LOOP_FPS_FALLBACK = 24;
/** fallbacks until meta.json loads (final render: 24 / 18 frames) */
const FALLBACK_FRAMES: Record<Loop3dName, number> = { walk: 30, present: 60, point: 60, think: 60, wave: 45, read: 60, palms: 60, crossarms: 60, shock: 30, reach: 60 };
const FRAME_W = 512, FRAME_H = 640;
const FALLBACK_FIG_H = 574, FALLBACK_FEET_Y = 626;

const isNode = typeof process !== 'undefined' && !!(process as { versions?: { node?: string } }).versions?.node;
function nodeRequire(mod: string): unknown { try { return typeof require === 'function' ? require(mod) : null; } catch { return null; } }

type Img = unknown;
type Anchor = Record<'head' | 'mouth' | 'chin' | 'top' | 'eyeL' | 'eyeR', [number, number]>;
interface LoopMeta { frames: number; loopable: boolean; anchors: Anchor[] }
interface Meta { fps: number; w: number; h: number; figH: number; feetY: number; loops: Record<string, LoopMeta> }

const cache = new Map<string, Img | null>();
let meta: Meta | null = null;
let loading: Promise<void> | null = null;
let canvasFactory: (() => { c: HTMLCanvasElement | import('canvas').Canvas; ctx: CanvasRenderingContext2D }) | null = null;
export function setCanvasFactory(f: typeof canvasFactory): void { canvasFactory = f; }

function assetPath(loop: Loop3dName, i: number): string {
  const f = `f${String(i + 1).padStart(4, '0')}.png`;   // files are 1-based (f0001…), indices 0-based — index 0 is frame 1
  if (isNode) {
    try {
      const dir = (typeof __dirname === 'string') ? __dirname : null;
      if (dir) { const pth = nodeRequire('path') as { resolve(...s: string[]): string } | null; if (pth) return pth.resolve(dir, '..', 'public', 'loops3d', loop, f); }
    } catch { /* cwd-relative */ }
    const pth = nodeRequire('path') as { resolve(...s: string[]): string } | null;
    return pth ? pth.resolve(process.cwd(), 'public', 'loops3d', loop, f) : `public/loops3d/${loop}/${f}`;
  }
  return `/loops3d/${loop}/${f}`;
}
function metaPath(): string {
  if (isNode) {
    try {
      const dir = (typeof __dirname === 'string') ? __dirname : null;
      if (dir) { const pth = nodeRequire('path') as { resolve(...s: string[]): string } | null; if (pth) return pth.resolve(dir, '..', 'public', 'loops3d', 'meta.json'); }
    } catch { /* cwd-relative */ }
    const pth = nodeRequire('path') as { resolve(...s: string[]): string } | null;
    return pth ? pth.resolve(process.cwd(), 'public', 'loops3d', 'meta.json') : 'public/loops3d/meta.json';
  }
  return '/loops3d/meta.json';
}

export function frameCount(loop: Loop3dName): number { return meta?.loops[loop]?.frames ?? FALLBACK_FRAMES[loop]; }
export function loops3dReady(): number { let n = 0; for (const v of cache.values()) if (v) n++; return n; }
export function loops3dMeta(): Meta | null { return meta; }

/** Async preload (node-canvas loadImage / browser Image). Missing assets resolve to null entries. */
export function preloadLoops3d(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    // meta
    try {
      if (isNode) {
        const fs = nodeRequire('fs') as { readFileSync(p: string, enc: string): string } | null;
        if (fs) { try { meta = JSON.parse(fs.readFileSync(metaPath(), 'utf-8')); } catch { meta = null; } }
      } else if (typeof fetch !== 'undefined') {
        try { const r = await fetch(metaPath()); if (r.ok) meta = (await r.json()) as Meta; } catch { meta = null; }
      }
    } catch { meta = null; }
    const loadImage: ((p: string) => Promise<Img>) | null = (() => {
      if (isNode) { try { const cm = nodeRequire('canvas') as { loadImage?: (p: string) => Promise<Img> } | null; return cm?.loadImage ?? null; } catch { return null; } }
      if (typeof Image !== 'undefined') return (p) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = p; });
      return null;
    })();
    if (!loadImage) return;
    const jobs: Promise<void>[] = [];
    for (const loop of LOOPS3D_NAMES) {
      const n = frameCount(loop);
      for (let i = 0; i < n + (meta?.loops[loop]?.loopable ?? true ? 1 : 0); i++) {
        const p = assetPath(loop, i);
        jobs.push((async () => {
          if (isNode) {
            const fs = nodeRequire('fs') as { existsSync(p: string): boolean } | null;
            if (fs && !fs.existsSync(p)) { cache.set(p, null); return; }
          }
          try { cache.set(p, await loadImage(p)); } catch { cache.set(p, null); }
        })());
      }
    }
    await Promise.all(jobs);
    await preloadRoomPlates();   // the room plates load with the sprite library (every render entry point awaits this)
  })();
  return loading;
}

export interface Counsel3dOpts {
  pose: Loop3dName;
  rig: number;
  alpha?: number;
  faceDir?: 'left' | 'right';
  seed?: number;
  /** ms to freeze the loop at (scenes that need a held frame) */
  freezeAt?: number;
  /** ground-contact shadow strength multiplier */
  shadow?: number;
  /** no sprite — just measure */
  measureOnly?: boolean;
}

const FIG_TARGET = 260; // px tall at rig 1 — the film's scale law

export function counselScale(rig: number): number {
  const figH = meta?.figH ?? FALLBACK_FIG_H;
  return (FIG_TARGET * rig) / figH;
}

/** the frame index the loop clock plays at time t (ms) */
export function loopFrameAt(loop: Loop3dName, t: number, seed = 0): number {
  const n = frameCount(loop);
  const loopable = meta?.loops[loop]?.loopable ?? loop !== 'shock';
  const f = Math.floor((t / 1000) * (meta?.fps ?? LOOP_FPS_FALLBACK) + (seed % 7));
  return loopable ? ((f % n) + n) % n : Math.min(n - 1, Math.max(0, f));
}

export interface Placed { dx: number; dy: number; s: number; flip: boolean }

export function placeCounsel(x: number, groundY: number, rig: number, faceDir: 'left' | 'right'): Placed {
  const s = counselScale(rig);
  const feet = meta?.feetY ?? FALLBACK_FEET_Y;
  const flip = faceDir === 'left';
  return { dx: x - (FRAME_W / 2) * s, dy: groundY - feet * s, s, flip };
}

/** frame px → screen px under a placement */
export function anchorScreen(p: Placed, ax: number, ay: number): { x: number; y: number } {
  const lx = p.flip ? FRAME_W - ax : ax;
  return { x: lx * p.s + p.dx, y: ay * p.s + p.dy };
}

/** Draw the 3D presenter. Returns the mouth anchor in screen px (or null when nothing drew). */
export function drawCounsel3d(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  t: number,
  opts: Counsel3dOpts
): { ok: boolean; mouth?: { x: number; y: number; head: number; yaw?: number } } {
  const loop = opts.pose;
  const n = frameCount(loop);
  const fi = opts.freezeAt !== undefined ? loopFrameAt(loop, opts.freezeAt, opts.seed) : loopFrameAt(loop, t, opts.seed);
  const p = assetPath(loop, fi);
  const img = cache.get(p);
  const p0 = meta?.loops[loop]?.anchors?.[fi];
  if (!img || !p0) return { ok: false };
  const pl = placeCounsel(x, groundY, opts.rig, opts.faceDir ?? 'right');
  const w = FRAME_W * pl.s, h = FRAME_H * pl.s;
  const wide = loop === 'present' || loop === 'point' || loop === 'wave' || loop === 'palms' || loop === 'shock';
  const bx = wide ? 0.10 : 0.22, bw = wide ? 0.80 : 0.52;
  const band = { x: pl.dx + bx * w, y: pl.dy + 0.07 * h, w: bw * w, h: 0.9 * h };
  if (!opts.measureOnly) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha ?? 1));
    // LIGHT WRAP + ROOM TINT: the sprite passes through a scratch layer — a blurred brass silhouette
    // (the key light spilling around the shoulders), the sprite itself, then an evergreen wash confined
    // to its pixels — so the figure sits IN the room instead of being pasted on it.
    const spr = offscreen(FRAME_W, FRAME_H);
    spr.clearRect(0, 0, FRAME_W, FRAME_H);
    spr.save();
    // (review round 1, F-41/F-46: the halo read as a sticker outline — alpha 0.6 → 0.32, blur 16 → 11)
    spr.shadowColor = rgba(PALETTE.lamp, 0.32); spr.shadowBlur = 11; spr.shadowOffsetX = FRAME_W * 2;
    spr.drawImage(img as CanvasImageSource, -FRAME_W * 2, 0);
    spr.restore();
    spr.drawImage(img as CanvasImageSource, 0, 0);
    spr.globalCompositeOperation = 'source-atop';
    spr.fillStyle = 'rgba(16,56,60,0.085)';
    spr.fillRect(0, 0, FRAME_W, FRAME_H);
    spr.globalCompositeOperation = 'source-over';
    if (pl.flip) {
      ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0);
      ctx.drawImage(spr.canvas as CanvasImageSource, x - (FRAME_W / 2) * pl.s, pl.dy, w, h);
    } else {
      ctx.drawImage(spr.canvas as CanvasImageSource, pl.dx, pl.dy, w, h);
    }
    ctx.restore();
    registerRect(`counsel3d@${Math.round(x)},${Math.round(groundY)}`, band.x, band.y, band.w, band.h, 'host');   // v2: the figure is a HOST — host-vs-content applies
  }
  const m = anchorScreen(pl, p0.mouth[0], p0.mouth[1]);
  const tp = anchorScreen(pl, p0.top[0], p0.top[1]);
  const ch = anchorScreen(pl, p0.chin[0], p0.chin[1]);
  const a0 = meta?.loops?.present?.anchors?.[0];
  const dx0 = a0 ? a0.mouth[0] - a0.head[0] : 0;
  const yaw = Math.max(-1, Math.min(1, (p0.mouth[0] - p0.head[0] - dx0) / 10)) * (pl.flip ? -1 : 1);   // −1 facing screen-left … +1 screen-right
  return { ok: true, mouth: { x: m.x, y: m.y, head: Math.max(10, (ch.y - tp.y) * 0.5), yaw } };
}

/** Preston-Blair-lite viseme from the active word's first letter. */
export function visemeOf(word: string | undefined): 'A' | 'B' | 'C' | 'D' | 'E' | 'X' {
  const c = (word ?? '')[0]?.toLowerCase() ?? '';
  if ('bmp'.includes(c)) return 'A';
  if ('kgctsza'.includes(c)) return 'B';
  if ('efiy'.includes(c)) return 'C';
  if ('fv'.includes(c)) return 'D';
  if ('ou'.includes(c)) return 'E';
  return 'X';
}

/** Talk envelope 0..1 from beat-local word onsets (rise fast / fall slow). */
export function talkAt(t: number, wordTimes: number[]): number {
  let open = 0, lastEnd = -1e9;
  for (const wt of wordTimes) {
    const a = t - wt;
    if (a >= -30 && a <= 320) open = Math.max(open, Math.sin(Math.PI * Math.min(1, Math.max(0, a) / 300)));
    if (wt + 260 <= t) lastEnd = Math.max(lastEnd, wt + 260);
    if (wt > t + 320) break;
  }
  if (open === 0 && lastEnd > -1e8) { const d = t - lastEnd; if (d >= 0 && d < 200) open = (1 - d / 200) * 0.5; }
  return open;
}

export interface MouthOpts { talk: number; viseme: 'A' | 'B' | 'C' | 'D' | 'E' | 'X'; flip: boolean; smile?: number }

/** The mouth, drawn on the 3D head. Width follows the head's on-screen radius. */
export function drawMouth(ctx: CanvasRenderingContext2D, m: { x: number; y: number; head: number; yaw?: number }, o: MouthOpts): void {
  const u = m.head;                       // head radius px
  const yaw = Math.max(-1, Math.min(1, m.yaw ?? 0));   // head turn from the anchors: the lips ride the turning face and narrow with it
  const w = u * 0.36 * (o.viseme === 'C' || o.viseme === 'E' ? 1.08 : 1) * (1 - 0.28 * Math.abs(yaw));
  const cx = m.x + yaw * u * 0.07;
  const open = o.talk * (o.viseme === 'A' ? 0.1 : o.viseme === 'B' ? 0.42 : o.viseme === 'E' ? 0.8 : 0.62);
  const h = Math.max(1.4, u * 0.30 * open);
  const smile = (o.smile ?? 0) * u * 0.05;
  ctx.save();
  ctx.lineCap = 'round';
  if (open > 0.06) {
    // an open mouth is a LENS — shallow upper lip, full lower lip — shaded top to bottom, with a teeth glint and a tongue shade
    const g = ctx.createLinearGradient(0, m.y - h / 2, 0, m.y + h / 2);
    g.addColorStop(0, 'rgba(56,18,16,0.95)'); g.addColorStop(0.55, 'rgba(98,34,30,0.95)'); g.addColorStop(1, 'rgba(156,74,66,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, m.y - smile * 0.4);
    ctx.quadraticCurveTo(cx, m.y - h * 0.55 - smile * 0.2, cx + w / 2, m.y - smile * 0.4);
    ctx.quadraticCurveTo(cx + w * 0.05 * yaw, m.y + h * 0.6, cx - w / 2, m.y - smile * 0.4);
    ctx.closePath(); ctx.fill();
    if (open > 0.35) { ctx.fillStyle = 'rgba(240,228,214,0.6)'; ctx.beginPath(); ctx.ellipse(cx, m.y - h * 0.3, w * 0.34, h * 0.13, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(176,90,84,0.5)'; ctx.beginPath(); ctx.ellipse(cx, m.y + h * 0.27, w * 0.3, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(76,32,28,0.9)'; ctx.lineWidth = Math.max(1.2, u * 0.05); ctx.stroke();
  } else {
    // closed: the lip seam in shadow, the lower lip catching the upper-left key light
    ctx.strokeStyle = 'rgba(84,36,32,0.92)';
    ctx.lineWidth = Math.max(1.4, u * 0.075);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, m.y - smile);
    ctx.quadraticCurveTo(cx, m.y + smile + u * 0.02, cx + w / 2, m.y - smile);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,238,226,0.3)'; ctx.lineWidth = Math.max(1, u * 0.05);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, m.y + u * 0.055 - smile * 0.5);
    ctx.quadraticCurveTo(cx - w * 0.05, m.y + u * 0.09, cx + w * 0.2, m.y + u * 0.05 - smile * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** The film's ground-contact shadow (the 3D render already carries a soft shadow; this is the tight core). */
export function drawCounselContactShadow(ctx: CanvasRenderingContext2D, x: number, groundY: number, rig: number, alpha: number): void {
  ctx.save();
  ctx.fillStyle = rgba(PALETTE.shadow, 0.42 * alpha);
  ctx.beginPath(); ctx.ellipse(x, groundY + 2, 30 * rig, 6 * rig, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  void counselScale(rig);
}

/** Guard band for the body (tight to the figure; the present/point arms extend right). */
export function counselBand(loop: Loop3dName, x: number, groundY: number, rig: number): { x: number; y: number; w: number; h: number } {
  const pl = placeCounsel(x, groundY, rig, 'right');
  const wide = loop === 'present' || loop === 'point' || loop === 'wave' || loop === 'palms' || loop === 'shock';
  const w = (wide ? 360 : 230) * pl.s;
  const h = 600 * pl.s;
  return { x: x - w / 2, y: groundY - 600 * pl.s, w, h };
}

export { FIG_TARGET, setFont };
