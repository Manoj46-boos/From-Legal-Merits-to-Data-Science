/**
 * The 2D fallback rig — the Counsel drawn in ink on the canvas.
 *
 * Used before the 3D loops load (first browser frames, cold tools) and by the
 * walk-in grammar the 3D walk loop cannot cover (the sprite travels, this rig
 * plants and keeps the contact verbs). Same design language as the 3D
 * presenter: deep-green suit, cream shirt, oxblood tie, porcelain head with a
 * sleek hair cap, bead eyes, Preston-Blair-lite visemes from the word timings.
 *
 * Angles: degrees from the DOWN axis, positive toward screen-right
 * (x = sin(a)·len, y = cos(a)·len). A pose is a small table of angles.
 */
import { PALETTE, rgba, roundRect } from './theme';
import { clamp01, hash01 } from './easing';
import { registerRect } from './collision';
import { visemeOf, talkAt } from './counsel3d';

export const COUNCIL_BIBLE = {
  name: 'The Counsel',
  proportionHeads: 7,
  outfit: ['evergreenSuit', 'creamShirt', 'oxbloodTie', 'brassPin'],
  gestures: ['present', 'point', 'count', 'grip', 'think', 'wave', 'palms', 'read'],
  contactLaw: 'every narrated datum gets a grip or a point within one sentence',
} as const;

const INK = '#15231F';
const SUIT = '#1F3A35';
const SUIT_DARK = '#172A26';
const SHIRT = '#F1E8D4';
const TIE = '#8E1F2B';
const SKIN = '#EFE5CF';
const HAIR = '#241A15';

export interface Pose {
  /** body lean (deg, + = toward screen-right), head tilt, head turn (−1..1 look) */
  lean: number; headTilt: number; look: number;
  /** [upper, lower] arm angles L (screen-right arm, the presenting arm) and R */
  armL: [number, number]; armR: [number, number];
  /** elbow lengths fold: hand open palm vs fist */
  fistL: boolean; fistR: boolean;
  /** [thigh, shin] leg angles */
  legL: [number, number]; legR: [number, number];
  bob: number; // px at rig 1
  smile: number;
}

export const POSES: Record<string, Pose> = {
  idle:    { lean: 0, headTilt: 0, look: 0.3, armL: [-12, -20], armR: [10, 14], fistL: false, fistR: false, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0.2 },
  present: { lean: 2, headTilt: -3, look: 0.6, armL: [-78, -100], armR: [10, 14], fistL: false, fistR: false, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0.3 },
  point:   { lean: 3, headTilt: -5, look: 0.9, armL: [-92, -112], armR: [10, 14], fistL: true, fistR: false, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0.1 },
  think:   { lean: -2, headTilt: 8, look: -0.2, armL: [-12, -20], armR: [-70, -150], fistL: false, fistR: true, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0.1 },
  wave:    { lean: -1, headTilt: -4, look: 0.5, armL: [-150, -170], armR: [10, 14], fistL: false, fistR: false, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0.6 },
  palms:   { lean: 0, headTilt: 0, look: 0, armL: [-60, -95], armR: [-60, -85], fistL: false, fistR: false, legL: [6, 2], legR: [-6, -2], bob: 2, smile: 0.3 },
  read:    { lean: 0, headTilt: 0, look: 0, armL: [-45, -150], armR: [-45, -130], fistL: true, fistR: true, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0 },
  cross:   { lean: 0, headTilt: -2, look: 0.2, armL: [-30, -150], armR: [-30, -120], fistL: true, fistR: true, legL: [6, 2], legR: [-6, -2], bob: 0, smile: 0 },
  shock:   { lean: -8, headTilt: -10, look: 0, armL: [-120, -140], armR: [-120, 140], fistL: false, fistR: false, legL: [12, 4], legR: [-12, -4], bob: -6, smile: 0 },
};

export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const L = (x: number, y: number) => x + (y - x) * t;
  const A = (p: Pose['armL'], q: Pose['armL']) => [L(p[0], q[0]), L(p[1], q[1])] as [number, number];
  return { lean: L(a.lean, b.lean), headTilt: L(a.headTilt, b.headTilt), look: L(a.look, b.look), armL: A(a.armL, b.armL), armR: A(a.armR, b.armR), fistL: t < 0.5 ? a.fistL : b.fistL, fistR: t < 0.5 ? a.fistR : b.fistR, legL: A(a.legL, b.legL), legR: A(a.legR, b.legR), bob: L(a.bob, b.bob), smile: L(a.smile, b.smile) };
}

/** The talk cycle: small pose rotations per sentence, accent pulses per word. */
export function poseAt(t: number, g: { gesture?: string; speaking?: boolean; wordTimes?: number[]; seed?: number; sentenceIndex?: number }): Pose {
  const base = POSES[g.gesture ?? 'idle'] ?? POSES.idle;
  if (!g.speaking) return base;
  const k = (g.seed ?? 0) + (g.sentenceIndex ?? 0);
  const w = hash01(k * 7.7 + 1.3);
  const sway = Math.sin(t / 1600 + k) * 2.5;
  const accent = Math.max(0, ...((g.wordTimes ?? []).slice(-3).map((wt) => 1 - Math.abs((t - wt) - 60) / 140)));
  const p: Pose = { ...base, lean: base.lean + sway, headTilt: base.headTilt + Math.sin(t / 1100 + k) * 2, bob: base.bob + Math.abs(Math.sin(t / 1500 + k)) * -1.5 };
  if (w > 0.5) p.armL = [base.armL[0] + 6 * accent, base.armL[1] - 10 * accent];
  else p.armR = [base.armR[0] - 5 * accent, base.armR[1] + 8 * accent];
  return p;
}

/** Walk-in: x from x0 to x1 over dur ms with the stride phase. */
export function walkIn(t: number, x0: number, x1: number, dur: number, settle: Pose): { x: number; phase: number; pose: Pose } {
  const p = clamp01(t / dur);
  const e = 1 - Math.pow(1 - p, 3);
  const x = x0 + (x1 - x0) * e;
  const phase = (t / 620) % 1;
  const s = Math.sin(phase * Math.PI * 2);
  if (p >= 1) return { x, phase, pose: settle };
  return { x, phase, pose: { ...settle, lean: 6, legL: [26 * s, Math.max(0, -s) * 40], legR: [-26 * s, Math.max(0, s) * 40], armL: [settle.armL[0] + 18 * s, settle.armL[1]], armR: [settle.armR[0] - 18 * s, settle.armR[1]], bob: -2 * Math.abs(Math.cos(phase * Math.PI * 2)), headTilt: -2 } };
}

function taper(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, color: string): void {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
  ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
  ctx.arc(x1, y1, w1, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
  ctx.lineTo(x0 - nx * w0, y0 - ny * w0);
  ctx.arc(x0, y0, w0, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
  ctx.closePath();
  ctx.fill();
}

/**
 * Draw the Counsel at (cx, groundY) at rig scale. Units: rig 1 ≈ 260px tall.
 */
export function drawCounsel2d(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  scale: number,
  t: number,
  r: { pose: Pose; alpha?: number; flip?: boolean; shadow?: number; talk?: number; wordTexts?: string[]; wordTimes?: number[]; beatT?: number; nod?: number }
): { mouth: { x: number; y: number; head: number } } {
  const s = scale;
  const p = r.pose;
  const alpha = r.alpha ?? 1;
  if (alpha <= 0.001) return { mouth: { x: cx, y: groundY - 230 * s, head: 10 * s } };
  const P = (x: number, y: number): [number, number] => [cx + x * s * (r.flip ? -1 : 1), groundY + y * s];
  // ground shadow
  if ((r.shadow ?? 1) > 0) {
    ctx.save(); ctx.globalAlpha = 0.5 * alpha * (r.shadow ?? 1);
    ctx.fillStyle = rgba(PALETTE.shadow, 0.9);
    ctx.beginPath(); ctx.ellipse(cx, groundY + 2 * s, 46 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const bob = p.bob * s;
  const hipY = -112 + p.bob, lean = p.lean;
  const [hx, hy] = P(lean * 0.5, hipY);
  const [sx, sy] = P(lean * 1.4, -190 + p.bob);       // shoulder centre
  const [nx, ny] = P(lean * 1.9, -214 + p.bob);        // neck
  // legs
  const leg = (side: [number, number], dx: number, far: boolean): void => {
    const [hx0, hy0] = P(dx, hipY);
    const kx = hx0 + Math.sin((side[0] * Math.PI) / 180) * 62 * s, ky = hy0 + Math.cos((side[0] * Math.PI) / 180) * 62 * s;
    const a2 = (side[0] + side[1]) * Math.PI / 180;
    const fx = kx + Math.sin(a2) * 60 * s, fy = ky + Math.cos(a2) * 60 * s;
    const col = far ? SUIT_DARK : SUIT;
    taper(ctx, hx0, hy0, kx, ky, 13 * s, 10 * s, col);
    taper(ctx, kx, ky, fx, fy, 10 * s, 7 * s, col);
    // shoe
    ctx.fillStyle = far ? '#120C0A' : '#1B1310';
    ctx.beginPath(); ctx.ellipse(fx + 7 * s * (r.flip ? -1 : 1), fy + 3 * s, 15 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
    void bob;
  };
  leg(p.legR, -8, true);
  leg(p.legL, 8, false);
  // torso — jacket
  const [shx0, shy0] = P(-32 + lean * 1.4, -196 + p.bob), [shx1, shy1] = P(32 + lean * 1.4, -196 + p.bob);
  const [hpx0, hpy0] = P(-24 + lean * 0.5, -104 + p.bob), [hpx1, hpy1] = P(24 + lean * 0.5, -104 + p.bob);
  ctx.fillStyle = SUIT;
  ctx.beginPath(); ctx.moveTo(shx0, shy0); ctx.lineTo(shx1, shy1); ctx.lineTo(hpx1, hpy1); ctx.lineTo(hpx0, hpy0); ctx.closePath(); ctx.fill();
  // shirt V + tie + lapels
  ctx.fillStyle = SHIRT;
  ctx.beginPath(); ctx.moveTo(nx - 9 * s, ny + 4 * s); ctx.lineTo(nx + 9 * s, ny + 4 * s); ctx.lineTo(sx, sy + 34 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = TIE;
  roundRect(ctx, sx - 3.5 * s, ny + 6 * s, 7 * s, 40 * s, 2 * s); ctx.fill();
  ctx.fillStyle = SUIT_DARK;
  ctx.beginPath(); ctx.moveTo(shx0 + 4 * s, shy0 + 2 * s); ctx.lineTo(nx - 8 * s, ny + 2 * s); ctx.lineTo(sx - 4 * s, sy + 44 * s); ctx.lineTo(hpx0 + 8 * s, hpy0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(shx1 - 4 * s, shy1 + 2 * s); ctx.lineTo(nx + 8 * s, ny + 2 * s); ctx.lineTo(sx + 4 * s, sy + 44 * s); ctx.lineTo(hpx1 - 8 * s, hpy1); ctx.closePath(); ctx.fill();
  // pocket square + brass pin
  ctx.fillStyle = SHIRT; ctx.beginPath(); ctx.moveTo(sx + 16 * s, sy + 20 * s); ctx.lineTo(sx + 24 * s, sy + 20 * s); ctx.lineTo(sx + 20 * s, sy + 27 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.brass; ctx.beginPath(); ctx.arc(sx - 17 * s, sy + 16 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
  // arms
  const arm = (a: [number, number], side: number, far: boolean, fist: boolean): [number, number] => {
    const [s0x, s0y] = P(side * 30 + lean * 1.4, -188 + p.bob);
    const ex = s0x + Math.sin((a[0] * Math.PI) / 180) * 40 * s * (r.flip ? -1 : 1), ey = s0y + Math.cos((a[0] * Math.PI) / 180) * 40 * s;
    const a2 = a[1] * Math.PI / 180;
    const wx = ex + Math.sin(a2) * 38 * s * (r.flip ? -1 : 1), wy = ey + Math.cos(a2) * 38 * s;
    const col = far ? SUIT_DARK : SUIT;
    taper(ctx, s0x, s0y, ex, ey, 9 * s, 7.5 * s, col);
    taper(ctx, ex, ey, wx, wy, 7.5 * s, 5.5 * s, col);
    // cuff + hand
    ctx.fillStyle = SHIRT; ctx.beginPath(); ctx.arc(wx, wy, 5.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(wx + (wx - ex) * 0.16, wy + (wy - ey) * 0.16, fist ? 6.5 * s : 7 * s, 0, Math.PI * 2); ctx.fill();
    return [wx, wy];
  };
  arm(p.armR, -1, true, p.fistR);
  // neck + head
  taper(ctx, nx, ny + 6 * s, nx, ny - 4 * s, 5 * s, 5 * s, SKIN);
  const headR = 22 * s;
  const hcx = nx + Math.sin((p.headTilt * Math.PI) / 180) * 10 * s + p.look * 3 * s;
  const hcy = ny - headR - 6 * s;
  const hrx = headR * 0.9, hry = headR * 1.12;
  ctx.fillStyle = SKIN;
  ctx.beginPath(); ctx.ellipse(hcx, hcy, hrx, hry, 0, 0, Math.PI * 2); ctx.fill();
  // hair cap
  ctx.fillStyle = HAIR;
  ctx.beginPath(); ctx.ellipse(hcx, hcy - hry * 0.42, hrx * 1.04, hry * 0.68, 0, Math.PI, 0); ctx.fill();
  // eyes + brows
  const look = p.look * 4 * s * (r.flip ? -1 : 1);
  for (const sd of [-1, 1]) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hcx + sd * 7.5 * s + look, hcy - 2 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = HAIR; ctx.lineWidth = 1.8 * s; ctx.beginPath(); ctx.moveTo(hcx + sd * 11 * s + look, hcy - 8 * s); ctx.lineTo(hcx + sd * 4 * s + look, hcy - 9 * s); ctx.stroke();
  }
  arm(p.armL, 1, false, p.fistL);
  ctx.restore();
  const mouth = { x: hcx + look, y: hcy + hry * 0.42, head: hrx };
  // mouth (viseme)
  const talk = r.talk ?? (r.wordTimes ? talkAt(r.beatT ?? t, r.wordTimes) : 0);
  const word = r.wordTexts && r.wordTimes ? r.wordTexts[r.wordTimes.reduce((bi, wt, i) => (wt <= (r.beatT ?? t) && wt > (r.wordTimes![bi] ?? -1) ? i : bi), 0)] : undefined;
  const v = visemeOf(word);
  const w = hrx * 0.7 * (v === 'C' || v === 'E' ? 1.1 : 1), h = Math.max(1.2, hrx * 0.55 * talk);
  ctx.save(); ctx.globalAlpha = alpha;
  if (talk > 0.08) { ctx.fillStyle = 'rgba(74,26,22,0.92)'; ctx.beginPath(); ctx.ellipse(mouth.x, mouth.y, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.strokeStyle = 'rgba(90,42,34,0.9)'; ctx.lineWidth = Math.max(1.2, 1.6 * s); ctx.beginPath(); ctx.moveTo(mouth.x - w / 2, mouth.y - p.smile * 2 * s); ctx.quadraticCurveTo(mouth.x, mouth.y + p.smile * 2 * s, mouth.x + w / 2, mouth.y - p.smile * 2 * s); ctx.stroke(); }
  ctx.restore();
  registerRect('counsel2d', cx - 44 * s, groundY - 250 * s, 88 * s, 250 * s);
  return { mouth: { x: mouth.x, y: mouth.y, head: hrx } };
}
