/**
 * Shared scene staging: the frame (room + plate + lamp), the headline block,
 * the presenter composite (3D loop → 2D fallback) with lip-sync and entrance
 * grammar, entrance envelopes and sentence-keyed reveals.
 */
import { SceneCtx, REACTIONS, declareOnScreenHeadline } from './scene-context';
import { paintBg, scenePlate, PALETTE, rgba, setFont, FONT_DISPLAY, FONT_UI, chip } from './theme';
import { clamp01, easeOutCubic } from './easing';
import { drawCounsel3d, drawMouth, talkAt, visemeOf, drawCounselContactShadow, Loop3dName } from './counsel3d';
import { drawCounsel2d, POSES, blendPose, walkIn, Pose } from './counsel2d';
import { lightRays, subjectHalo } from './effects';
import { drawStageWorld } from './stage';
import { headline, sourceTag, wrapText } from './charts';

export const GROUND = 716;          // the presenter's floor line (caption zone starts at 800)
export const RIG_MAIN = 2.2;       // main presenter scale (≈572px tall)
export const RIG_SIDE = 1.55;      // side presenter (≈400px tall)
export const X_LEFT = 470, X_RIGHT = 1450;

/** The room for a frame: background, tone plate, lamp shafts, stage. */
export function room(g: SceneCtx, opts: { stage?: boolean; rays?: boolean; tone?: 'up' | 'down' | 'gold' | 'neutral'; plate?: boolean } = {}): void {
  const { ctx, W, H } = g;
  paintBg(ctx, W, H, g.t, g.chapterTone);
  if (opts.plate !== false) scenePlate(ctx, W, H, opts.tone ?? (g.chapterTone as 'up' | 'down' | 'gold' | 'neutral') ?? 'gold', 0.9);
  if (opts.rays !== false) lightRays(ctx, W, H, g.t, 0.22, { intensity: 0.9 });
  if (opts.stage) drawStageWorld(ctx, W, H, g.t, null, g.chapterTone);
}

/** Top-left title block. Returns the y after the block. */
export function title(g: SceneCtx, kicker: string | null, text: string | string[], opts: { x?: number; y?: number; size?: number; maxW?: number; grow?: number; alpha?: number; align?: 'left' | 'center' } = {}): number {
  const y = headline(g.ctx, opts.x ?? 120, opts.y ?? 148, kicker, text, { size: opts.size ?? 58, maxW: opts.maxW ?? 900, grow: opts.grow ?? easeOutCubic(clamp01(g.t / 900)), alpha: opts.alpha ?? 1, align: opts.align ?? 'left' });
  declareOnScreenHeadline(Array.isArray(text) ? text.join(' ') : text);
  return y;
}

export function land(t: number, t0: number, dur = 600): number { return easeOutCubic(clamp01((t - t0) / dur)); }
export function stg(i: number, gap = 90, base = 200): number { return base + i * gap; }

/** Active word for the viseme (beat-local clocks). */
export function activeWord(g: SceneCtx): string | undefined {
  const bt = g.beatT;
  let idx = -1;
  for (let i = 0; i < g.wordTimes.length; i++) if (g.wordTimes[i] <= bt) idx = i; else break;
  return idx >= 0 ? g.wordTexts[idx] : undefined;
}

export interface PresenterOpts {
  x?: number; ground?: number; rig?: number;
  pose?: Loop3dName; gesture?: string;
  entrance?: 'walk' | 'none' | 'fade';
  faceDir?: 'left' | 'right';
  alpha?: number;
  nod?: number;
  seed?: number;
  halo?: number;
  freezeAt?: number;
}

/** The gesture loop per presenter gesture name. */
export const GESTURE_LOOP: Record<string, Loop3dName> = { present: 'present', point: 'point', think: 'think', wave: 'wave', read: 'read', palms: 'palms', cross: 'crossarms', shock: 'shock', idle: 'present' };
export const GESTURE_POSE: Record<string, string> = { present: 'present', point: 'point', think: 'think', wave: 'wave', read: 'read', palms: 'palms', cross: 'cross', shock: 'shock', idle: 'idle' };

/**
 * The presenter: halo, contact shadow, 3D loop (or 2D fallback), lip-sync.
 * Returns the mouth anchor (or null when nothing drew).
 */
export function presenter(g: SceneCtx, o: PresenterOpts = {}): { x: number; mouth: { x: number; y: number; head: number } | null; walking: boolean } {
  const { ctx, t } = g;
  const x0 = o.x ?? X_LEFT;
  const ground = o.ground ?? GROUND;
  const rig = o.rig ?? RIG_MAIN;
  const gesture = o.gesture ?? 'present';
  const faceDir = o.faceDir ?? 'right';
  const entrance = o.entrance ?? 'none';
  const seed = o.seed ?? 3;
  let x = x0, alpha = o.alpha ?? 1, walking = false, pose: Loop3dName = GESTURE_LOOP[gesture] ?? 'present', loopT = t;
  if (entrance === 'walk') {
    const w = walkIn(t, x0 - 560 * (faceDir === 'right' ? 1 : -1), x0, 1600, POSES.idle);
    x = w.x;
    if (t < 1600) { walking = true; pose = 'walk'; loopT = t + 400; }
  } else if (entrance === 'fade') alpha *= easeOutCubic(clamp01(t / 500));
  if (o.halo !== 0) subjectHalo(ctx, x, ground - 300 * rig * 0.5, 420 * (o.halo ?? 1), 0.9);
  drawCounselContactShadow(ctx, x, ground, rig, alpha);
  const nod = (o.nod ?? 0) + (g.speaking ? Math.max(0, ...g.wordTimes.map((wt) => 1 - Math.abs(g.beatT - wt - 70) / 150)) * 0.6 : 0);
  ctx.save();
  ctx.translate(0, nod * 3);
  const talk = g.speaking ? talkAt(g.beatT, g.wordTimes) : 0;
  const res = drawCounsel3d(ctx, x, ground, loopT, { pose, rig, alpha, faceDir, seed, freezeAt: o.freezeAt });
  let mouth: { x: number; y: number; head: number } | null = null;
  if (res.ok && res.mouth) {
    mouth = res.mouth;
    drawMouth(ctx, res.mouth, { talk, viseme: visemeOf(activeWord(g)), flip: faceDir === 'left', smile: gesture === 'wave' || gesture === 'present' ? 0.6 : 0.15 });
  } else {
    const w = walking ? walkIn(t, x0 - 560, x0, 1600, POSES[GESTURE_POSE[gesture] ?? 'idle'] ?? POSES.idle) : null;
    const base = POSES[GESTURE_POSE[gesture] ?? 'idle'] ?? POSES.idle;
    const p: Pose = w ? w.pose : blendPose(POSES.idle, base, 1);
    mouth = drawCounsel2d(ctx, x, ground, rig, t, { pose: p, alpha, flip: faceDir === 'left', talk, wordTexts: g.wordTexts, wordTimes: g.wordTimes, beatT: g.beatT }).mouth;
  }
  ctx.restore();
  return { x, mouth, walking };
}

/** Side presenter: a smaller figure at the right edge pointing at the data. */
export function sidePresenter(g: SceneCtx, o: PresenterOpts = {}): ReturnType<typeof presenter> {
  return presenter(g, { x: X_RIGHT, rig: RIG_SIDE, gesture: 'point', ...o });
}

/** A small wax-seal bullet list on parchment — the "count" rows. */
export function bullet(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, opts: { color?: string; size?: number; maxW?: number; alpha?: number; mark?: string } = {}): number {
  const { color = PALETTE.paperInk, size = 30, maxW = 800, alpha = 1, mark = '§' } = opts;
  ctx.save(); ctx.globalAlpha = alpha;
  setFont(ctx, size - 4, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.wax;
  ctx.fillText(mark, x, y);
  setFont(ctx, size, 500, FONT_UI);
  ctx.fillStyle = color;
  const lines = wrapText(ctx, text, maxW, size, 500);
  lines.forEach((ln, i) => ctx.fillText(ln, x + 34, y + i * (size + 12)));
  ctx.restore();
  return y + lines.length * (size + 12);
}

export function tag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tone: 'up' | 'down' | 'gold' | 'neutral' = 'gold', opts: { size?: number; onPaper?: boolean; alpha?: number; iconDot?: boolean } = {}): number {
  const col = tone === 'up' ? PALETTE.up : tone === 'down' ? PALETTE.down : tone === 'neutral' ? PALETTE.steel : PALETTE.brass;
  return chip(ctx, text, x, y, { size: opts.size ?? 28, bg: opts.onPaper ? rgba(col, 0.16) : rgba(col, 0.18), fg: opts.onPaper ? PALETTE.paperInk : PALETTE.ink, border: rgba(col, 0.75), weight: 600, alpha: opts.alpha, iconDot: opts.iconDot === false ? undefined : col });
}

/** The source line for a beat (the script's [SRC] citation). */
export function src(g: SceneCtx, alpha = 0.9): void {
  const s = (g.beat as { src?: string }).src;
  if (s) sourceTag(g.ctx, s, g.W, g.H, { alpha });
}

/** Register a reaction take per scene key (camera push toward the presenter's chest). */
REACTIONS['c2-question'] = { atFrac: 0.5, durMs: 1400, amp: 0.12, px: X_LEFT, py: 470 };
REACTIONS['c3-temptation'] = { atFrac: 0.55, durMs: 1400, amp: 0.12, px: X_LEFT, py: 470 };
REACTIONS['c4-referee'] = { atFrac: 0.5, durMs: 1400, amp: 0.12, px: X_LEFT, py: 470 };
REACTIONS['c5-floor'] = { atFrac: 0.5, durMs: 1400, amp: 0.12, px: X_LEFT, py: 470 };

