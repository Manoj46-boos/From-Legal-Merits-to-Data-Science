/**
 * VFX library — the Chambers look.
 *
 * Depth: depthShift parallax, dofPass (reaction close-ups), lightRays (the
 * lamp's volumetric shafts), dustMotes.
 * Impact: scalePunch, shockwave (the gavel), impactRing, microShake, slamSmear.
 * Material: extrude (3D brass numerals/letters), paperSheen, glassShine,
 * inkBleed (stamps / redactions grow as ink), lensStreak.
 * Transitions: sectionWipe (the § sweep), pageTurn (a parchment sheet slides).
 * Finish: drawGrain (paper tooth), lightVignette.
 */
import { clamp01, easeOutCubic, easeInOutSine, hash01 } from './easing';
import { PALETTE, rgba, roundRect, offscreen, setFont, FONT_DISPLAY, FONT_MONO, setFontTracked, clearTracking, paper } from './theme';

export const camState = { dx: 0, dy: 0, scale: 1, exitCharP: 0, shakeX: 0, shakeY: 0 };
export const guardCamState = { dx: 0, dy: 0, scale: 1 };
export const BG_PARALLAX = 0.45;

/** Parallax for a depth plane: 1 = content plane, <1 background, >1 foreground. */
export function depthShift(depth: number): { dx: number; dy: number; scale: number } {
  const s = 1 + (camState.scale - 1) * depth;
  return { dx: camState.dx * (depth - 1), dy: camState.dy * (depth - 1), scale: s };
}
export function applyDepth(ctx: CanvasRenderingContext2D, d: { dx: number; dy: number; scale: number }, cx = 960, cy = 540): void {
  ctx.translate(cx + d.dx, cy + d.dy);
  ctx.scale(d.scale, d.scale);
  ctx.translate(-cx, -cy);
}

let grainTile: CanvasImageSource | null = null;
function grain(): CanvasImageSource {
  if (grainTile) return grainTile;
  const g = offscreen(256, 256);
  const img = g.createImageData(256, 256);
  let seed = 9137;
  for (let i = 0; i < img.data.length; i += 4) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const v = 96 + ((seed >>> 8) % 64);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainTile = g.canvas as unknown as CanvasImageSource;
  return grainTile;
}
/** Paper tooth over the frame — a drifting tile, never two identical frames. */
export function drawGrain(ctx: CanvasRenderingContext2D, W: number, H: number, alpha = 0.05, t = 0): void {
  const tile = grain();
  const ox = -((t * 7) % 256), oy = -((t * 11) % 256);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  for (let y = oy; y < H; y += 256) for (let x = ox; x < W; x += 256) ctx.drawImage(tile, x, y);
  ctx.restore();
}

export function lightVignette(ctx: CanvasRenderingContext2D, W: number, H: number, strength = 1): void {
  const g = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.42, W / 2, H * 0.5, H * 0.98);
  g.addColorStop(0, rgba(PALETTE.shadow, 0));
  g.addColorStop(1, rgba(PALETTE.shadow, 0.55 * strength));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Volumetric shafts from the lamp — soft, slow, composited as light. */
export function lightRays(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, x = 0.22, opts: { intensity?: number; warm?: number; angle?: number } = {}): void {
  const { intensity = 1, warm = 1, angle = 0.42 } = opts;
  const ox = W * x;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) {
    const ph = i * 1.7;
    const wob = Math.sin(t / 1400 + ph) * 0.08;      // 9 s shimmer
    const spread = 0.1 + i * 0.075 + wob * 0.4;
    const a = (0.028 + 0.02 * Math.sin(t / 800 + ph)) * intensity * (1 - i * 0.14);   // 5 s shimmer
    const g = ctx.createLinearGradient(ox, 0, ox + W * angle, H);
    g.addColorStop(0, rgba(PALETTE.lamp, a * warm));
    g.addColorStop(0.5, rgba(PALETTE.lamp, a * 0.5 * warm));
    g.addColorStop(1, rgba(PALETTE.lamp, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ox - 20 - i * 30, -40);
    ctx.lineTo(ox + 20 + i * 30, -40);
    ctx.lineTo(ox + W * angle * 1.6 + W * spread * 3, H + 40);
    ctx.lineTo(ox + W * angle * 1.6 - W * spread * 1.4, H + 40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Depth-of-field for reaction close-ups: blurred world, sharp disc on the subject. */
export function dofPass(ctx: CanvasRenderingContext2D, W: number, H: number, strength: number, disc: { x: number; y: number; r: number }): void {
  if (strength <= 0.01) return;
  const small = offscreen(Math.max(8, Math.round(W / 10)), Math.max(8, Math.round(H / 10)));
  small.drawImage(ctx.canvas, 0, 0, small.canvas.width, small.canvas.height);
  ctx.save();
  ctx.globalAlpha = clamp01(strength) * 0.9;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small.canvas, 0, 0, W, H);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(disc.x, disc.y, disc.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(ctx.canvas, 0, 0);
  ctx.restore();
}

export function subjectHalo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(PALETTE.lamp, 0.10 * a));
  g.addColorStop(0.6, rgba(PALETTE.lamp, 0.04 * a));
  g.addColorStop(1, rgba(PALETTE.lamp, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// ── entrances / impacts ─────────────────────────────────────────────────────
export function slideUp(t: number, dur = 620, dist = 46): { dy: number; a: number } {
  const p = clamp01(t / dur);
  const e = easeOutCubic(p);
  return { dy: (1 - e) * dist, a: e };
}
export function entranceOffset(t: number, i: number, dur = 520, stagger = 70, dist = 36): { dy: number; a: number } {
  return slideUp(t - i * stagger, dur, dist);
}
export function popIn(t: number, dur = 560): { s: number; a: number } {
  const p = clamp01(t / dur);
  const back = 1 + 0.18 * Math.sin(Math.min(1, p * 1.15) * Math.PI) * (1 - p);
  return { s: 0.86 + 0.14 * easeOutCubic(p) * back, a: easeOutCubic(p) };
}
export function scalePunch(age: number, dur = 200, amp = 0.035): number {
  if (age < 0 || age > dur) return 1;
  return 1 + amp * Math.sin((1 - age / dur) * Math.PI * 0.5) * (1 - age / dur);
}
export function microShake(t: number, t0: number, amp = 6): { dx: number; dy: number } {
  const age = t - t0;
  if (age < 0 || age > 420) return { dx: 0, dy: 0 };
  const decay = 1 - age / 420;
  return { dx: Math.sin(age * 0.09) * amp * decay, dy: Math.cos(age * 0.11) * amp * 0.6 * decay };
}
export function impactRing(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, t0: number, life = 380, amp = 1, color = PALETTE.brass): void {
  const age = t - t0;
  if (age < 0 || age > life) return;
  const p = easeOutCubic(age / life);
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.7;
  ctx.strokeStyle = color;
  ctx.lineWidth = 10 * (1 - p) + 1;
  ctx.beginPath(); ctx.ellipse(x, y, 40 + 360 * p * amp, 12 + 110 * p * amp, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
/** The gavel: a heavy shockwave ring + radial fracture lines + a flash. */
export function shockwave(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, t0: number, life = 520, strength = 1, color = PALETTE.brassDeep): void {
  const age = t - t0;
  if (age < 0 || age > life) return;
  const p = age / life;
  const e = easeOutCubic(p);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = (1 - p) * 0.5 * strength;
  ctx.strokeStyle = color;
  ctx.lineWidth = 22 * (1 - p) + 2;
  ctx.beginPath(); ctx.arc(x, y, 60 + 520 * e, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = (1 - p) * 0.25 * strength;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(x, y, 30 + 380 * e, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = hash01(i * 7.3 + 1) * Math.PI * 2;
    const r0 = 80 + 300 * e, r1 = r0 + 120 * (1 - p);
    ctx.globalAlpha = (1 - p) * 0.35 * strength;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke();
  }
  if (age < 90) {
    ctx.globalAlpha = (1 - age / 90) * 0.18 * strength;
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(0, 0, 1920, 1080);
  }
  ctx.restore();
}
export function slamSmear(ctx: CanvasRenderingContext2D, draw: () => void, age: number, dir = 1): void {
  if (age < 0 || age > 140) return;
  const k = 1 - age / 140;
  ctx.save();
  ctx.globalAlpha = 0.35 * k;
  ctx.translate(dir * 26 * k, 0);
  try { draw(); } catch { /* decorative */ }
  ctx.restore();
}

// ── materials ────────────────────────────────────────────────────────────────
/** F-33: the extrusions share one vanishing point — every side face is the glyphs scaled about
 *  it, so the side edges are rays through this point instead of parallel offsets. */
const EXTRUDE_VP = { x: 960, y: 300 };
/** Extruded display text: a 3D block of brass with a lit face. */
export function extrude(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, opts: { depth?: number; face?: string; side?: string; family?: string; weight?: 600 | 700; align?: CanvasTextAlign; alpha?: number; tilt?: number } = {}): void {
  const { depth = 10, face = PALETTE.goldDisplay, side = PALETTE.brassDeep, family = FONT_DISPLAY, weight = 700, align = 'center', alpha = 1, tilt = 0.45 } = opts;
  (ctx as unknown as { __suppressText?: boolean }).__suppressText = true;   // one numeral, drawn N times — register once
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = align;
  setFont(ctx, size, weight, family);
  for (let i = depth; i >= 1; i--) {
    const k = i / depth;
    ctx.fillStyle = side;
    ctx.globalAlpha = alpha * (0.55 + 0.45 * (1 - k));
    // F-33: depth step i is the glyphs scaled about the vanishing point by (1 + 0.006 × i), on top
    // of the old offset — the far edge of every stroke runs along a ray from the vanishing point,
    // so the side faces converge instead of reading as a flat copy-shifted shadow
    ctx.save();
    ctx.translate(EXTRUDE_VP.x - i * tilt, EXTRUDE_VP.y - i * 0.75);
    const s = 1 + 0.006 * i;
    ctx.scale(s, s);
    ctx.translate(-EXTRUDE_VP.x, -EXTRUDE_VP.y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = face;
  (ctx as unknown as { __suppressText?: boolean }).__suppressText = false;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
  ctx.restore();
}
export function paperSheen(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, t0: number, dur = 700, alpha = 0.22): void {
  const age = t - t0;
  if (age < 0 || age > dur) return;
  const p = easeOutCubic(age / dur);
  const sx = x - w * 0.5 + p * w * 1.6;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(sx - 160, y, sx + 160, y + h);
  g.addColorStop(0, rgba('#FFFFFF', 0));
  g.addColorStop(0.5, rgba('#FFFFFF', alpha));
  g.addColorStop(1, rgba('#FFFFFF', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}
export function glassShine(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, alpha = 0.08): void {
  const g = ctx.createLinearGradient(x, y, x, y + h * 0.4);
  g.addColorStop(0, rgba('#FFFFFF', alpha));
  g.addColorStop(1, rgba('#FFFFFF', 0));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}
/** Ink bleeding from a seed: a wobbly filled blob that grows with `grow`. */
export function inkBleed(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, grow: number, seed: number, color = PALETTE.wax, alpha = 0.9): void {
  if (grow <= 0) return;
  const g = clamp01(grow);
  const cx = x + w / 2, cy = y + h / 2;
  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, g * 2);
  ctx.fillStyle = color;
  ctx.beginPath();
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const jitter = 1 + 0.12 * (hash01(seed + i * 3.1) - 0.5) * (1 - g * 0.6);
    const rx = (w / 2) * g * jitter, ry = (h / 2) * g * jitter;
    const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
export function lensStreak(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, alpha = 0.25, color = PALETTE.paper): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createLinearGradient(x - len, y, x + len, y);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.5, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - len, y - 2, len * 2, 4);
  ctx.globalAlpha = 0.4;
  ctx.fillRect(x - len * 0.4, y - 6, len * 0.8, 12);
  ctx.restore();
}
export function softBloom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = PALETTE.lamp, alpha = 0.25): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// ── transitions ─────────────────────────────────────────────────────────────
/**
 * sectionWipe — the § sweep: a giant brass section-sign crosses the frame
 * behind a soft evergreen veil. Replaces the letterform wipes of earlier
 * episodes; this is the law's own glyph.
 */
export function sectionWipe(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, dur = 620, alpha = 0.55): void {
  if (t < 0 || t > dur) return;
  const p = easeOutCubic(t / dur);
  ctx.save();
  ctx.globalAlpha = alpha * Math.sin(p * Math.PI);
  setFont(ctx, 1400, 700, FONT_DISPLAY);
  ctx.fillStyle = rgba(PALETTE.goldDisplay, 0.16);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  (ctx as unknown as { __suppressText?: boolean }).__suppressText = true;   // decorative
  ctx.fillText('§', -300 + p * (W + 600), H * 0.52);
  (ctx as unknown as { __suppressText?: boolean }).__suppressText = false;
  ctx.globalAlpha = alpha * 0.5 * Math.sin(p * Math.PI);
  ctx.fillStyle = rgba(PALETTE.bgTop, 0.6);
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.restore();
}
/** pageTurn — a parchment sheet slides across, carrying the cut. */
export function pageTurn(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, dur = 420, dir = 1): void {
  if (t < 0 || t > dur) return;
  const p = easeInOutSine(t / dur);
  const x = dir > 0 ? -W * 0.5 + p * W * 1.5 : W * 1.5 - p * W * 1.5;
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(dir * 0.012);
  paper(ctx, 0, -40, W * 0.5, H + 80, { shadow: true, register: false });
  ctx.restore();
}
export function kWipe(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, dur = 620): void { sectionWipe(ctx, W, H, t, dur); }

// ── dust in the lamp light ──────────────────────────────────────────────────
const motes = Array.from({ length: 72 }, (_, i) => ({
  x: hash01(i * 1.37 + 0.2), y: hash01(i * 2.11 + 0.7), r: 1.6 + hash01(i * 3.3) * 3.2, sp: 0.4 + hash01(i * 5.7) * 0.9, ph: hash01(i * 9.1) * 6.28,
}));
export function dustMotes(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, x0 = 0.2, x1 = 0.62, alpha = 0.5): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const m of motes) {
    const yy = ((m.y + t * 0.000018 * m.sp) % 1);
    const xx = m.x + Math.sin(t / 1300 + m.ph) * 0.012;
    const x = W * (x0 + (x1 - x0) * xx), y = H * yy;
    const fade = Math.sin(yy * Math.PI);
    ctx.globalAlpha = alpha * 0.5 * fade * (0.5 + 0.5 * Math.sin(t / 477 + m.ph));   // 3 s twinkle
    ctx.fillStyle = PALETTE.lamp;
    ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
export function sparkles(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, n = 7, radius = 120, color = PALETTE.goldDisplay, alpha = 0.8): void {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = hash01(i * 7.7) * Math.PI * 2, r = radius * (0.4 + 0.6 * hash01(i * 3.1));
    const tw = Math.max(0, Math.sin(t / 400 + i * 1.3));
    if (tw < 0.2) continue;
    ctx.globalAlpha = alpha * (tw - 0.2);
    ctx.fillStyle = color;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.6, s = 5 * tw;
    ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.3, py); ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.3, py); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
export function track(ctx: CanvasRenderingContext2D, size: number, em = 0.08): void { setFontTracked(ctx, size, 600, em); }
void FONT_MONO; void clearTracking;
