/**
 * interact.ts — the presenter's CONTACT VERBS (Chambers v2).
 *
 * The review's #1 character finding: the figure never touches the data. In v1 the
 * sprite is parked at a fixed x and its pointing arm points at empty space. This
 * module closes the loop:
 *
 *   handAt()            → where the pointing fingertip lands on screen (v2 loop
 *                         library hand anchors; a measured fallback for the v1 library)
 *   presenterPointsAt() → SOLVES the presenter's x so the fingertip lands `gap` px
 *                         beside a data element, draws the 3D loop + lip-sync, and
 *                         draws a brass leader from the fingertip to the element
 *   presenterTapsAt()   → the same, timed so the REACH loop's hold lands on a
 *                         chosen word onset (the hand arrives as the narrator says it)
 *
 * Anchors: public/loops3d/meta.json → loops[loop].anchors[frame].handL (px in the
 * 512×640 sprite), produced by scripts/loops3d/render_loops_v2.py.
 */
import { SceneCtx } from './scene-context';
import { PALETTE, rgba } from './theme';
import { subjectHalo } from './effects';
import { drawCounsel3d, drawMouth, drawCounselContactShadow, talkAt, visemeOf, loops3dMeta, loopFrameAt, placeCounsel, anchorScreen, Loop3dName } from './counsel3d';
import { activeWord } from './scenes-common';

/** v1 library fallback: fingertip offset from the mouth anchor, measured on the v1 `point` sprite. */
const V1_HAND_OFFSET: Partial<Record<Loop3dName, [number, number]>> = { point: [152, 142], reach: [152, 142], present: [112, 132], palms: [88, 150] };

/** Screen position of the pointing fingertip for a presenter standing at (x, ground) at time t. */
export function handAt(loop: Loop3dName, x: number, groundY: number, rig: number, t: number, faceDir: 'left' | 'right', seed = 3): { x: number; y: number } | null {
  const meta = loops3dMeta();
  const a = meta?.loops?.[loop]?.anchors?.[loopFrameAt(loop, t, seed)];
  const pl = placeCounsel(x, groundY, rig, faceDir);
  const hand = (a as Record<string, [number, number]> | undefined)?.handL ?? (a as Record<string, [number, number]> | undefined)?.handR;
  if (hand) return anchorScreen(pl, hand[0], hand[1]);
  const m = a?.mouth; const off = V1_HAND_OFFSET[loop];
  if (!m || !off) return null;
  return anchorScreen(pl, m[0] + off[0], m[1] + off[1]);
}

export interface PointOpts {
  target: { x: number; y: number };
  /** which side of the target the presenter stands on (he faces the target) */
  side?: 'left' | 'right';
  rig?: number; ground?: number;
  /** fingertip-to-target distance in px */
  gap?: number;
  pose?: Loop3dName;
  alpha?: number; halo?: number;
  leader?: boolean;
  /** ms (beat-local) when the hand should ARRIVE at the target — seeks the loop so its hold lands there */
  arriveAt?: number;
}

/** A brass leader from the fingertip to the element, with a landing dot and a slow pulse. */
export function leaderTo(ctx: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }, t: number, alpha = 1): void {
  const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 34;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = rgba(PALETTE.brass, 0.9); ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.setLineDash([10, 9]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.quadraticCurveTo(mx, my, to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  // CONTACT GLOW (review round 1, F-43): the element answers the touch — a soft gold pool under the landing point,
  // 64 px radius, breathing ±2 % on a slow (~4.8 s) cycle. Drawn before the dot so the dot stays crisp on top.
  const glowR = 64 * (1 + 0.02 * Math.sin(t / 760));
  const glow = ctx.createRadialGradient(to.x, to.y, 0, to.x, to.y, glowR);
  glow.addColorStop(0, rgba(PALETTE.goldDisplay, 0.28)); glow.addColorStop(1, rgba(PALETTE.goldDisplay, 0));
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(to.x, to.y, glowR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.goldDisplay; ctx.beginPath(); ctx.arc(to.x, to.y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.bgTop; ctx.beginPath(); ctx.arc(to.x, to.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.goldDisplay, 0.55); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(to.x, to.y, 18 + 5 * (0.5 + 0.5 * Math.sin(t / 420)), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export interface Contact { x: number; hand: { x: number; y: number }; target: { x: number; y: number } }

/** Draw the presenter pointing at `target` — his x is solved from the hand anchor, never hand-placed. */
export function presenterPointsAt(g: SceneCtx, o: PointOpts): Contact | null {
  const { ctx } = g;
  const rig = o.rig ?? 1.55, ground = o.ground ?? 716, side = o.side ?? 'left', gap = o.gap ?? 64;
  const pose = o.pose ?? 'point';
  const faceDir: 'left' | 'right' = side === 'left' ? 'right' : 'left';
  const loopT = o.arriveAt !== undefined ? g.t - o.arriveAt + 900 : g.t;   // the reach loop holds at 0.7–1.5 s
  const h0 = handAt(pose, 960, ground, rig, loopT, faceDir);
  if (!h0) return null;
  const wantX = side === 'left' ? o.target.x - gap : o.target.x + gap;
  const x = 960 + (wantX - h0.x);
  const hand = handAt(pose, x, ground, rig, loopT, faceDir)!;
  const alpha = o.alpha ?? 1;
  if ((o.halo ?? 0.8) !== 0) subjectHalo(ctx, x, ground - 150 * rig, 420 * (o.halo ?? 0.8), 0.9);
  drawCounselContactShadow(ctx, x, ground, rig, alpha);
  const talk = g.speaking ? talkAt(g.beatT, g.wordTimes) : 0;
  const res = drawCounsel3d(ctx, x, ground, loopT, { pose, rig, alpha, faceDir, seed: 3 });
  if (res.ok && res.mouth) drawMouth(ctx, res.mouth, { talk, viseme: visemeOf(activeWord(g)), flip: faceDir === 'left', smile: 0.25 });
  if (o.leader !== false) leaderTo(ctx, hand, o.target, g.t, alpha);
  return { x, hand, target: o.target };
}

/** The REACH loop timed to a word: the hand arrives on the word that names the element. */
export function presenterTapsAt(g: SceneCtx, o: Omit<PointOpts, 'pose' | 'arriveAt'> & { onWord?: number; arriveAt?: number }): Contact | null {
  const idx = o.onWord ?? Math.max(0, g.wordTimes.length - 1);
  const at = o.arriveAt ?? g.wordTimes[Math.min(idx, g.wordTimes.length - 1)] ?? 0;
  const pose: Loop3dName = loops3dMeta()?.loops?.reach ? 'reach' : 'point';   // v1 library: no reach sprites → point
  return presenterPointsAt(g, { ...o, pose, arriveAt: at });
}
