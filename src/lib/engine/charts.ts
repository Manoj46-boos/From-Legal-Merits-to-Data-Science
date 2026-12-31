/**
 * Chart + typography primitives for the Chambers scenes. Every bespoke scene
 * composes these: draw-on line charts, bars, gauges, parchment stat cards,
 * the headline block (kicker + serif title + brass rule), source tags.
 */
import { PALETTE, rgba, roundRect, setFont, setFontTracked, FONT_DISPLAY, FONT_UI, FONT_MONO, paper, chip, rule, TYPE_FLOOR, frameClock } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, easeOutQuad, hash01 } from './easing';
import { registerRect } from './collision';
import { dustMotes } from './effects';

export const chartDebug: Record<string, unknown> = {};

export interface Pt { x: number; y: number }

/** ms-eased draw-on progress for a chart */
export function drawOn(t: number, t0 = 0, dur = 1400): number { return easeOutCubic(clamp01((t - t0) / dur)); }

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: 300 | 400 | 500 | 600 | 700 = 400, family = FONT_UI): string[] {
  setFont(ctx, size, weight, family);
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Paragraph on a baseline grid. Returns the y after the last line. */
export function paragraph(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, lh: number, color: string, weight: 300 | 400 | 500 | 600 | 700 = 400, family = FONT_UI, maxLines = 99): number {
  const lines = wrapText(ctx, text, maxW, size, weight, family).slice(0, maxLines);
  ctx.fillStyle = color;
  setFont(ctx, size, weight, family);
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lh));
  return y + lines.length * lh;
}

/** The headline block: tracked kicker in brass, serif title, brass rule under. */
export function headline(ctx: CanvasRenderingContext2D, x: number, y: number, kicker: string | null, title: string | string[], opts: { size?: number; maxW?: number; color?: string; kickerColor?: string; ruleColor?: string; grow?: number; align?: 'left' | 'center'; alpha?: number; titleFamily?: string } = {}): number {
  const { size = 66, maxW = 980, color = PALETTE.ink, kickerColor = PALETTE.goldInk, grow = 1, align = 'left', alpha = 1, titleFamily = FONT_DISPLAY } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  let yy = y;
  if (kicker) {
    setFontTracked(ctx, 28, 600, 0.16);
    ctx.fillStyle = kickerColor;
    const kw = ctx.measureText(kicker.toUpperCase()).width;
    ctx.fillText(kicker.toUpperCase(), align === 'center' ? x - kw / 2 : x, yy);
    yy += 26;
  }
  const lines = Array.isArray(title) ? title : [title];
  let s = size;
  setFont(ctx, s, 700, titleFamily);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > maxW) { s = Math.max(40, Math.floor((size * maxW) / widest)); setFont(ctx, s, 700, titleFamily); }
  ctx.fillStyle = color;
  const lh = s * 1.08;
  lines.forEach((ln, i) => {
    const lx = align === 'center' ? x - ctx.measureText(ln).width / 2 : x;
    ctx.fillText(ln, lx, yy + s * 0.86 + i * lh);
  });
  const top = yy;
  yy += lines.length * lh + 10;
  rule(ctx, align === 'center' ? x - 120 : x, yy, 240, opts.ruleColor ?? PALETTE.brass, 3, grow);
  ctx.restore();
  return yy + 26;
}

export function kicker(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = PALETTE.goldInk, size = 26, alpha = 1): number {
  ctx.save(); ctx.globalAlpha = alpha;
  setFontTracked(ctx, size, 600, 0.16);
  ctx.fillStyle = color;
  const w = ctx.measureText(text.toUpperCase()).width;
  ctx.fillText(text.toUpperCase(), x, y);
  ctx.restore();
  return w;
}

/** Source citation — bottom-left, IBM Plex Mono, brass tick. The script's [SRC] lines. */
export function sourceTag(ctx: CanvasRenderingContext2D, text: string, W: number, H: number, opts: { alpha?: number; y?: number; onPaper?: boolean } = {}): void {
  const { alpha = 0.9, y = H - 46, onPaper = false } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, 24, 500, FONT_MONO);
  ctx.fillStyle = onPaper ? PALETTE.paperInkSoft : rgba(PALETTE.inkSoft, 0.85);
  const maxW = W - 240;
  let s = text;
  if (ctx.measureText(s).width > maxW) { while (s.length > 10 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); s += '…'; }
  ctx.fillText(s, 120 + 26, y);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(120, y - 18, 12, 3);
  registerRect(`source:${s.slice(0, 14)}`, 120, y - 22, ctx.measureText(s).width + 30, 30);
  ctx.restore();
}

/** Stat card on parchment: big serif numeral + label (+ optional note). */
export function statCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, opts: { big: string; label: string; note?: string; tone?: 'up' | 'down' | 'gold' | 'neutral'; alpha?: number; bigSize?: number; onDark?: boolean; settle?: { t: number; landT: number } }): void {
  const { alpha = 1, bigSize = 96, onDark = false } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (onDark) {
    ctx.fillStyle = rgba(PALETTE.card, 0.92);
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.brass, 0.5); ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  } else paper(ctx, x, y, w, h, { settle: opts.settle });
  const ink = onDark ? PALETTE.ink : PALETTE.paperInk;
  const inkSoft = onDark ? PALETTE.inkSoft : PALETTE.paperInkSoft;
  const accent = opts.tone === 'down' ? PALETTE.down : opts.tone === 'up' ? PALETTE.up : opts.tone === 'neutral' ? PALETTE.steel : (onDark ? PALETTE.goldDisplay : PALETTE.wax);
  setFont(ctx, bigSize, 700, FONT_DISPLAY);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let bs = bigSize;
  while (ctx.measureText(opts.big).width > w - 40 && bs > 40) { bs -= 4; setFont(ctx, bs, 700, FONT_DISPLAY); }
  ctx.fillText(opts.big, x + w / 2, y + h * (opts.note ? 0.40 : 0.46));
  ctx.fillStyle = accent;
  roundRect(ctx, x + w / 2 - 40, y + h * (opts.note ? 0.60 : 0.64), 80, 4, 2); ctx.fill();
  setFont(ctx, 30, 600, FONT_UI);
  ctx.fillStyle = ink;
  const lines = wrapText(ctx, opts.label, w - 48, 30, 600, FONT_UI).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, x + w / 2, y + h * (opts.note ? 0.72 : 0.76) + i * 34));
  if (opts.note) {
    setFont(ctx, 24, 500, FONT_MONO);
    ctx.fillStyle = inkSoft;
    ctx.fillText(opts.note.slice(0, 48), x + w / 2, y + h - 22);
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/** Count-up: eased number between t0 and t0+dur. */
export function countUp(t: number, t0: number, dur: number, to: number, from = 0): number {
  return from + (to - from) * easeOutCubic(clamp01((t - t0) / dur));
}
export const fmtInt = (v: number): string => Math.round(v).toLocaleString('en-US');
export const fmtPct = (v: number, d = 0): string => `${v >= 0 ? '' : '−'}${Math.abs(v).toFixed(d)}%`;
export const fmtMoney = (v: number): string => v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(0)}M` : `$${fmtInt(v)}`;

export interface LineChartOpts {
  x: number; y: number; w: number; h: number;
  points: Pt[];              // 0..1 normalized (y up)
  color?: string; fill?: string; weight?: number;
  draw?: number;             // 0..1 draw-on
  baseline?: boolean; grid?: number; gridColor?: string;
  axisLabel?: string; dashed?: boolean; glow?: number;
  startLabel?: string; endLabel?: string; labelColor?: string;
  onPaper?: boolean; smooth?: boolean;
}
/** Draw-on line chart (no axes clutter: one rule, one grid, one series). */
export function lineChart(ctx: CanvasRenderingContext2D, o: LineChartOpts): { end: Pt } {
  const { color = PALETTE.steel, weight = 7, draw = 1, baseline = true, grid = 0, dashed = false, onPaper = false } = o;
  const ink = onPaper ? PALETTE.paperInk : PALETTE.ink;
  const inkSoft = onPaper ? PALETTE.paperInkSoft : PALETTE.inkFaint;
  ctx.save();
  if (baseline) { ctx.fillStyle = rgba(onPaper ? PALETTE.paperInk : PALETTE.ink, 0.5); ctx.fillRect(o.x, o.y + o.h, o.w, 2); }
  for (let i = 1; i <= grid; i++) {
    const yy = o.y + (o.h * i) / (grid + 1);
    ctx.strokeStyle = rgba(inkSoft, 0.35); ctx.lineWidth = 1.5; ctx.setLineDash([4, 10]);
    ctx.beginPath(); ctx.moveTo(o.x, yy); ctx.lineTo(o.x + o.w, yy); ctx.stroke(); ctx.setLineDash([]);
  }
  const pts = o.points.map((p) => ({ x: o.x + p.x * o.w, y: o.y + o.h - p.y * o.h }));
  const n = Math.max(2, pts.length * draw + 1);
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (o.smooth !== false && pts.length > 3) {
      for (let i = 1; i < pts.length - 1; i++) {
        const xc = (pts[i].x + pts[i + 1].x) / 2, yc = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    } else for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  };
  if (o.fill && draw > 0.05) {
    ctx.save(); ctx.beginPath(); ctx.rect(o.x, o.y - 10, o.w * Math.min(1, draw * 1.05), o.h + 12); ctx.clip();
    path();
    ctx.lineTo(pts[pts.length - 1].x, o.y + o.h); ctx.lineTo(pts[0].x, o.y + o.h); ctx.closePath();
    const g = ctx.createLinearGradient(0, o.y, 0, o.y + o.h);
    g.addColorStop(0, rgba(o.fill, 0.32)); g.addColorStop(1, rgba(o.fill, 0));
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(o.x - 20, o.y - 20, o.w * Math.min(1, draw * 1.05) + 20, o.h + 40); ctx.clip();
  if (dashed) ctx.setLineDash([14, 12]);
  ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  path(); ctx.stroke();
  ctx.restore();
  const end = pts[Math.min(pts.length - 1, Math.floor(n) - 1)];
  if (draw >= 1 && pts.length > 1) {   // LIVING CHART: a pulse rides the finished line (4 s period)
    const idx = ((frameClock.t / 4000) % 1) * (pts.length - 1), i0 = Math.floor(idx), i1 = Math.min(pts.length - 1, i0 + 1), fr = idx - i0;
    const px = pts[i0].x + (pts[i1].x - pts[i0].x) * fr, py = pts[i0].y + (pts[i1].y - pts[i0].y) * fr;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(color, 0.55); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 13 + 4 * Math.sin(frameClock.t / 300), 0, Math.PI * 2); ctx.stroke();
  }
  if (draw >= 1) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(end.x, end.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = onPaper ? PALETTE.paper : PALETTE.bgTop; ctx.beginPath(); ctx.arc(end.x, end.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  setFont(ctx, 26, 600, FONT_MONO);
  ctx.fillStyle = ink;
  if (o.startLabel) { ctx.fillText(o.startLabel, o.x - 10, o.y + o.h + 36); }
  if (o.endLabel) { ctx.textAlign = 'right'; ctx.fillText(o.endLabel, o.x + o.w + 10, o.y + o.h + 36); ctx.textAlign = 'left'; }
  if (o.axisLabel) {
    // the caption shares the start/end baseline and must fit the gap between them (shrink, then stack)
    const baseY = o.y + o.h + 36;
    const gapL = o.x - 10 + (o.startLabel ? ctx.measureText(o.startLabel).width + 16 : 16);
    ctx.textAlign = 'right'; const gapR = o.x + o.w + 10 - (o.endLabel ? ctx.measureText(o.endLabel).width + 16 : 16); ctx.textAlign = 'left';
    const gap = Math.max(60, gapR - gapL);
    let size = 26; setFont(ctx, size, 600, FONT_MONO);
    let aw = ctx.measureText(o.axisLabel).width;
    if (aw > gap) { size = Math.max(18, Math.floor(size * gap / aw)); setFont(ctx, size, 600, FONT_MONO); aw = ctx.measureText(o.axisLabel).width; }
    ctx.textAlign = 'center'; ctx.fillStyle = rgba(ink, 0.8);
    if (aw <= gap) ctx.fillText(o.axisLabel, (gapL + gapR) / 2, baseY);
    else wrapText(ctx, o.axisLabel, gap, size, 600, FONT_MONO).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, (gapL + gapR) / 2, baseY + 26 + i * size));
    ctx.textAlign = 'left';
  }
  ctx.restore();
  return { end };
}

export interface BarOpts { x: number; y: number; w: number; h: number; grow?: number; color?: string; onPaper?: boolean; label?: string; value?: string; alpha?: number; track?: boolean; glow?: number }
export function bar(ctx: CanvasRenderingContext2D, o: BarOpts): void {
  const g = o.grow ?? 1;
  const ink = o.onPaper ? PALETTE.paperInk : PALETTE.ink;
  ctx.save(); ctx.globalAlpha = o.alpha ?? 1;
  if (o.track) { ctx.fillStyle = rgba(o.onPaper ? PALETTE.paperInk : PALETTE.ink, 0.08); roundRect(ctx, o.x, o.y, o.w, o.h, 4); ctx.fill(); }
  const hh = o.h * g;
  const col = o.color ?? PALETTE.steel;
  const grd = ctx.createLinearGradient(0, o.y + o.h - hh, 0, o.y + o.h);
  grd.addColorStop(0, col); grd.addColorStop(1, rgba(col, 0.7));
  ctx.fillStyle = grd;
  roundRect(ctx, o.x, o.y + o.h - hh, o.w, hh, 4); ctx.fill();
  if (hh > 8 && g > 0.98) {   // LIVING CHART: a soft light band climbs the filled bar (3.2 s), so a finished chart keeps moving
    ctx.save(); roundRect(ctx, o.x, o.y + o.h - hh, o.w, hh, 4); ctx.clip();
    const ph = (frameClock.t / 3200 + ((o.x % 7) / 7)) % 1, by = o.y + o.h + 40 - ph * (hh + 80);
    const sg = ctx.createLinearGradient(0, by - 40, 0, by + 40);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.16)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(o.x, by - 40, o.w, 80); ctx.restore();
  }
  if (o.glow) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.18 * o.glow; ctx.fillStyle = col; roundRect(ctx, o.x - 8, o.y + o.h - hh - 8, o.w + 16, hh + 8, 10); ctx.fill(); }
  if (o.value) { setFont(ctx, 34, 600, FONT_MONO); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(o.value, o.x + o.w / 2, o.y + o.h - hh - 14); ctx.textAlign = 'left'; }
  if (o.label) { setFont(ctx, 28, 600, FONT_UI); ctx.fillStyle = ink; ctx.textAlign = 'center'; const lines = wrapText(ctx, o.label, o.w + 40, 28, 600).slice(0, 2); lines.forEach((ln, i) => ctx.fillText(ln, o.x + o.w / 2, o.y + o.h + 38 + i * 30)); ctx.textAlign = 'left'; }
  ctx.restore();
}

/** Horizontal value bar with a left label and right number — the ledger row. */
export function ledgerRow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, label: string, value: number, maxValue: number, opts: { grow?: number; color?: string; valueText?: string; valueSize?: number; onPaper?: boolean; rowH?: number; sub?: string } = {}): void {
  const { grow = 1, color = PALETTE.steel, onPaper = false, rowH = 44 } = opts;
  const ink = onPaper ? PALETTE.paperInk : PALETTE.ink;
  const soft = onPaper ? PALETTE.paperInkSoft : PALETTE.inkSoft;
  ctx.save();
  setFont(ctx, 30, 600, FONT_UI); ctx.fillStyle = ink; ctx.textAlign = 'right';
  const lw = 300;
  const lines = wrapText(ctx, label, lw, 30, 600).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, x + lw, y + 10 + i * 32));
  ctx.textAlign = 'left';
  const bx = x + lw + 24, bw = w - lw - 24 - 150;
  ctx.fillStyle = rgba(ink, 0.08); roundRect(ctx, bx, y - 12, bw, rowH, 4); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, bx, y - 12, Math.max(2, bw * (value / maxValue) * grow), rowH, 4); ctx.fill();
  setFont(ctx, opts.valueSize ?? (opts.valueText ? 26 : 38), 600, FONT_MONO); ctx.fillStyle = ink; ctx.textAlign = 'right';
  ctx.fillText(opts.valueText ?? fmtInt(value), x + w, y + (opts.valueText ? 20 : 24));
  if (opts.sub) { setFont(ctx, 22, 500, FONT_MONO); ctx.fillStyle = soft; ctx.fillText(opts.sub, x + w, y + 50); }
  ctx.textAlign = 'left';
  ctx.restore();
}

/** Arrow — the diagram's verb. */
export function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, opts: { color?: string; weight?: number; grow?: number; head?: number; dash?: number[]; alpha?: number; curve?: number } = {}): void {
  const { color = PALETTE.ink, weight = 4, grow = 1, head = 16, alpha = 1, curve = 0 } = opts;
  if (grow <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = 'round';
  if (opts.dash) ctx.setLineDash(opts.dash);
  const mx = (x0 + x1) / 2 - (y1 - y0) * curve, my = (y0 + y1) / 2 + (x1 - x0) * curve;
  const at = (p: number): Pt => { const u = 1 - p; return { x: u * u * x0 + 2 * u * p * mx + p * p * x1, y: u * u * y0 + 2 * u * p * my + p * p * y1 }; };
  ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let i = 1; i <= 24; i++) { const q = at((i / 24) * grow); ctx.lineTo(q.x, q.y); }
  ctx.stroke();
  if (grow > 0.92) {
    const q = at(grow), q2 = at(Math.max(0, grow - 0.08));
    const a = Math.atan2(q.y - q2.y, q.x - q2.x);
    ctx.setLineDash([]); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - Math.cos(a - 0.45) * head, q.y - Math.sin(a - 0.45) * head); ctx.lineTo(q.x - Math.cos(a + 0.45) * head, q.y - Math.sin(a + 0.45) * head); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function gauge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, value: number, opts: { color?: string; track?: string; label?: string; text?: string; onPaper?: boolean; width?: number; alpha?: number } = {}): void {
  const { color = PALETTE.steel, onPaper = false, width = 18 } = opts;
  const ink = onPaper ? PALETTE.paperInk : PALETTE.ink;
  ctx.save(); ctx.globalAlpha = opts.alpha ?? 1;
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(ink, 0.14); ctx.lineWidth = width;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * clamp01(value)); ctx.stroke();
  setFont(ctx, r * 0.6, 700, FONT_DISPLAY); ctx.fillStyle = ink; ctx.textAlign = 'center';
  ctx.fillText(opts.text ?? `${Math.round(value * 100)}%`, cx, cy + r * 0.32);
  if (opts.label) { setFont(ctx, 26, 600, FONT_UI); ctx.fillStyle = rgba(ink, 0.8); ctx.fillText(opts.label, cx, cy + r + 34); }
  ctx.textAlign = 'left';
  ctx.restore();
}

/** A paper chip of mono text — bill text lines, labels on documents. */
export function billLine(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, opts: { size?: number; color?: string; alpha?: number; weight?: 400 | 500 | 600; mark?: string; markColor?: string } = {}): number {
  const { size = 28, color = PALETTE.paperInk, alpha = 1, weight = 400 } = opts;
  ctx.save(); ctx.globalAlpha = alpha;
  setFont(ctx, size, weight, FONT_MONO);
  let xx = x;
  if (opts.mark) {
    setFontTracked(ctx, size - 4, 600, 0.1, FONT_UI);
    ctx.fillStyle = opts.markColor ?? PALETTE.wax;
    ctx.fillText(opts.mark, xx, y);
    xx += ctx.measureText(opts.mark).width + 14;
    setFont(ctx, size, weight, FONT_MONO);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, xx, y);
  ctx.restore();
  return xx;
}

export function tag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tone: 'up' | 'down' | 'gold' | 'neutral' = 'gold', opts: { size?: number; onPaper?: boolean; alpha?: number } = {}): number {
  const col = tone === 'up' ? PALETTE.up : tone === 'down' ? PALETTE.down : tone === 'neutral' ? PALETTE.steel : PALETTE.brass;
  return chip(ctx, text, x, y, { size: opts.size ?? 30, bg: opts.onPaper ? rgba(col, 0.14) : rgba(col, 0.16), fg: opts.onPaper ? PALETTE.paperInk : PALETTE.ink, border: rgba(col, 0.7), weight: 600, alpha: opts.alpha, iconDot: col });
}

/** Dots on a timeline (durations of cases) — the duration visual. */
export function durationDots(ctx: CanvasRenderingContext2D, pts: Array<{ at: number; color?: string; r?: number; label?: string }>, x: number, y: number, w: number, maxAt: number, appear: number): void {
  pts.forEach((p, i) => {
    if (i / pts.length > appear) return;
    const px = x + (p.at / maxAt) * w;
    ctx.fillStyle = p.color ?? PALETTE.steel;
    ctx.beginPath(); ctx.arc(px, y, p.r ?? 9, 0, Math.PI * 2); ctx.fill();
  });
}

export const parseNumericLabel = (s: string): { prefix: string; value: number; suffix: string; decimals: number } | null => {
  const m = s.match(/^([−\-+$€£]?)\s*([\d,.]+)\s*([%xkMB]*)$/u);
  if (!m) return null;
  return { prefix: m[1], value: parseFloat(m[2].replace(/,/g, '')), suffix: m[3], decimals: (m[2].split('.')[1] ?? '').length };
};
export const formatNumericLabel = (p: { prefix: string; suffix: string; decimals: number }, v: number): string => `${p.prefix}${v.toLocaleString('en-US', { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals })}${p.suffix}`;

/** A quiet dust layer for scenes that want atmosphere under their content. */
export function sceneDust(ctx: CanvasRenderingContext2D, W: number, H: number, t: number): void { dustMotes(ctx, W, H, t, 0.18, 0.66, 0.35); }
void hash01; void easeInOutSine; void easeOutQuad; void TYPE_FLOOR;
