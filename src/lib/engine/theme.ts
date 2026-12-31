/**
 * THE CHAMBERS — design system for "How to Underwrite a Lawsuit".
 *
 * A deep evergreen room lit by one warm brass lamp (never black, never navy):
 * parchment documents are the hero material, brass hairlines carry the law,
 * oxblood marks risk, verdigris marks what is controlled, steel-blue marks
 * the machine. Typography: Cormorant Garamond (display), IBM Plex Sans (UI),
 * IBM Plex Mono (bill text / tabular data).
 *
 * Every colour, material and metric lives here; scenes only compose.
 */
import { settleSquash } from './easing';
import { registerRect, registerFixed, declareHostContact, collisionGuard, withoutTextCapture } from './collision';

export interface Palette {
  bgTop: string; bgBottom: string; bgSoft: string;
  ink: string; inkSoft: string; inkFaint: string;
  card: string; cardBorder: string;
  shadow: string; grid: string; track: string; sage: string;
  goldNumeral: string; gold: string; goldDeep: string; goldDisplay: string; goldInk: string; goldWash: string;
  up: string; upSoft: string; down: string; downSoft: string; upVivid: string; downVivid: string;
  inkDeep: string; muted: string; chipBg: string; white: string;
  paper: string; paperDeep: string; paperInk: string; paperInkSoft: string; paperLine: string; paperShadow: string;
  brass: string; brassDeep: string; steel: string; steelSoft: string; steelVivid: string; wax: string;
  evergreen: string; lamp: string;
}

export const PALETTE: Palette = {
  // the room — evergreen teal, lifted well off black
  bgTop: '#0D2A2F',
  bgBottom: '#17585A',
  bgSoft: '#10383C',
  // parchment ink on the dark room
  ink: '#F3EBD9',
  inkSoft: '#C4CCC0',
  inkFaint: '#869C94',
  // dark glass card + brass hairline
  card: '#0F3438',
  cardBorder: '#8A6A3C',
  shadow: '#04100F',
  grid: '#2D5C59',
  track: '#204946',
  sage: '#6F8C84',
  // brass — the law's metal
  goldNumeral: '#D4B06A',
  gold: '#B8904A',
  goldDeep: '#D7B672',
  goldDisplay: '#E4C782',
  goldInk: '#D7B672',
  goldWash: '#1A4A47',
  // semantic accents
  up: '#6FBF9A',   upSoft: '#1E4D45',   upVivid: '#7FD3AA',   // verdigris — controlled
  down: '#E07A68', downSoft: '#4A2A2A', downVivid: '#F08C78', // oxblood — risk
  inkDeep: '#FBF6E8',
  muted: '#5E7A72',
  chipBg: '#1B4546',
  white: '#EFE3C8',
  // parchment — the document material
  paper: '#EFE3C8',
  paperDeep: '#DECBA3',
  paperInk: '#15231F',
  paperInkSoft: '#44544C',
  paperLine: '#B7A47C',
  paperShadow: '#2A1C10',
  // the machine
  brass: '#B8904A',
  brassDeep: '#8A6A3C',
  steel: '#8DB4CF',
  steelSoft: '#1E3F4D',
  steelVivid: '#A9CDE6',
  wax: '#9A1F2B',
  evergreen: '#10383C',
  lamp: '#F0C27A',
};

export const TYPE_FLOOR = 28;
export const LABEL_FLOOR = 36;
export const READ_FLOOR = 26;

export function typeFloorWarn(site: string, size: number): void {
  if (process.env.NODE_ENV !== 'production' && typeof console !== 'undefined') {
    console.warn(`[theme] TYPE_FLOOR clamp at ${site}: text wanted <${size}px>`);
  }
}

export const FONT_DISPLAY = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
export const FONT_UI = '"IBM Plex Sans", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const FONT_MONO = '"IBM Plex Mono", "Courier New", monospace';

export type Tone = 'up' | 'down' | 'gold' | 'neutral';
export const TONE = (tone?: string): { main: string; soft: string; vivid?: string } => {
  switch (tone) {
    case 'up': return { main: PALETTE.up, soft: PALETTE.upSoft, vivid: PALETTE.upVivid };
    case 'down': return { main: PALETTE.down, soft: PALETTE.downSoft, vivid: PALETTE.downVivid };
    case 'gold': return { main: PALETTE.goldDisplay, soft: PALETTE.goldWash, vivid: PALETTE.goldDisplay };
    case 'neutral': return { main: PALETTE.steel, soft: PALETTE.steelSoft, vivid: PALETTE.steelVivid };
    case 'muted': return { main: PALETTE.sage, soft: rgba(PALETTE.sage, 0.16) };
    default: return { main: PALETTE.ink, soft: PALETTE.bgSoft };
  }
};

export const M = { marginX: 120, marginTop: 96, titleY: 150, sourceY: 1012, captionY: 952, chapterLabelY: 74 };
export const CAPTION_ZONE_TOP = 800;
export { CAPTION_CLEARANCE } from './collision';

export function rgba(hex: string, a: number): string {
  if (hex.startsWith('rgb')) return hex;
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
export function hexLerp(a: string, b: string, t: number): string {
  const pa = a.replace('#', ''), pb = b.replace('#', '');
  const ch = (i: number) => Math.round(parseInt(pa.slice(i, i + 2), 16) + (parseInt(pb.slice(i, i + 2), 16) - parseInt(pa.slice(i, i + 2), 16)) * t);
  return `#${ch(0).toString(16).padStart(2, '0')}${ch(2).toString(16).padStart(2, '0')}${ch(4).toString(16).padStart(2, '0')}`;
}
export const mixHex = (a: string, b: string, t: number): string => hexLerp(a, b, t);

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  if (w < 10 || h < 10) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.closePath(); return; }
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export type Ctx = CanvasRenderingContext2D;

/** The director stamps the frame time here so shared helpers (charts, bars) can animate without a `t` parameter. */
export const frameClock = { t: 0 };

/** Offscreen canvas that works in the browser and in node-canvas. */
export function offscreen(w: number, h: number): Ctx {
  const w2 = globalThis as unknown as { OffscreenCanvas?: new (w: number, h: number) => { getContext(k: string): Ctx }; document?: { createElement: (k: string) => any } };
  if (typeof w2.OffscreenCanvas === 'function') return new w2.OffscreenCanvas(w, h).getContext('2d');
  const c = w2.document!.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d') as Ctx;
}

// ── typography ─────────────────────────────────────────────────────────────
const DISPLAY_WEIGHTS = [600, 700];
function nearest(ws: number[], w: number): number { return ws.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)); }

export function setFont(ctx: Ctx, size: number, weight: 300 | 400 | 500 | 600 | 700 = 400, family = FONT_UI): void {
  const s = Math.max(size, 22);
  if (s !== size) typeFloorWarn('setFont', size);
  let w: number = weight;
  if (family === FONT_DISPLAY) w = nearest(DISPLAY_WEIGHTS, weight);
  else if (family === FONT_MONO) w = nearest([400, 500, 600], weight);
  else w = nearest([400, 500, 600, 700], weight);
  ctx.font = `${w} ${s}px ${family}`;
}
export function setFontItalic(ctx: Ctx, size: number, weight: 600 | 700 = 600): void {
  const s = Math.max(size, 22);
  ctx.font = `italic ${weight} ${s}px ${FONT_DISPLAY}`;
}
export function setFontTracked(ctx: Ctx, size: number, weight: 300 | 400 | 500 | 600 | 700 = 600, trackEm = 0.08, family = FONT_UI): void {
  setFont(ctx, size, weight, family);
  try { (ctx as Ctx & { letterSpacing?: string }).letterSpacing = `${(size * trackEm).toFixed(2)}px`; } catch { /* engine without letterSpacing */ }
}
export function clearTracking(ctx: Ctx): void {
  try { (ctx as Ctx & { letterSpacing?: string }).letterSpacing = '0px'; } catch { /* noop */ }
}
export function fitText(ctx: Ctx, text: string, x: number, y: number, maxW: number, size: number, weight: 300 | 400 | 500 | 600 | 700 = 400, family = FONT_UI, fill = PALETTE.ink): number {
  let s = size;
  setFont(ctx, s, weight, family);
  while (ctx.measureText(text).width > maxW && s > TYPE_FLOOR) { s -= 2; setFont(ctx, s, weight, family); }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  registerRect(`fitText:${text.slice(0, 18)}`, x, y - s, ctx.measureText(text).width, s * 1.2);
  return s;
}

// ── materials ──────────────────────────────────────────────────────────────
let grainTile: CanvasImageSource | null = null;
function grainPattern(ctx: Ctx): CanvasPattern | null {
  if (!grainTile) {
    const g = offscreen(160, 160);
    const img = g.createImageData(160, 160);
    let seed = 7;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const v = 118 + ((seed >>> 8) % 70);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainTile = g.canvas as unknown as CanvasImageSource;
  }
  try { return ctx.createPattern(grainTile, 'repeat'); } catch { return null; }
}

/** Cheap layered soft shadow (no shadowBlur — identical in browser and node-canvas). */
export function softShadow(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, alpha = 0.5, dx = 12, dy = 14): void {   // lamp upper-left → shadow lower-right
  const layers = 4;
  for (let i = layers; i >= 1; i--) {
    const k = i / layers;
    ctx.fillStyle = rgba(PALETTE.paperShadow, alpha * 0.16 * (1 - k * 0.6));
    roundRect(ctx, x + dx * k * 0.6, y + dy * k, w + 8 * k, h + 10 * k, r + 4 * k);
    ctx.fill();
  }
}

export interface PaperOpts { r?: number; alpha?: number; shadow?: boolean; aged?: number; lines?: number; ruled?: boolean; settle?: { t: number; landT: number }; tone?: string; sheen?: number; register?: boolean }

/**
 * PARCHMENT — a sheet of cream paper laid on the dark desk. The film's hero
 * material: documents, term sheets, bill pages, the Two-Risk Grid.
 */
export function paper(ctx: Ctx, x: number, y: number, w: number, h: number, opts: PaperOpts = {}): void {
  const { r = 6, alpha = 1, shadow = true, aged = 0, settle, sheen = 0 } = opts;
  if (opts.register !== false) registerRect(`paper@${Math.round(x)},${Math.round(y)}`, x, y, w, h);   // a transition sheet is not a content plate
  ctx.save();
  ctx.globalAlpha = alpha;
  if (settle) {
    const sq = settleSquash(settle.t - settle.landT);
    if (sq.sy !== 1) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(sq.sx, sq.sy); ctx.translate(-(x + w / 2), -(y + h / 2)); }
  }
  if (shadow) softShadow(ctx, x, y, w, h, r, 0.75);
  const g = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
  g.addColorStop(0, PALETTE.paper);
  g.addColorStop(1, hexLerp(PALETTE.paper, PALETTE.paperDeep, 0.55 + aged * 0.4));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  if (sheen > 0) {
    const sg = ctx.createLinearGradient(x, y, x + w * 0.5, y + h * 0.8);
    sg.addColorStop(0, rgba('#FFFFFF', 0.16 * sheen));
    sg.addColorStop(1, rgba('#FFFFFF', 0));
    ctx.fillStyle = sg;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
  }
  // fibres
  const pat = grainPattern(ctx);
  if (pat) {
    ctx.globalAlpha = alpha * 0.13;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = pat;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
  }
  // the top hairline — a brass rule, the sheet's letterhead
  ctx.fillStyle = rgba(PALETTE.brass, 0.75);
  roundRect(ctx, x + 18, y + 18, Math.max(24, w - 36), 3, 1.5);
  ctx.fill();
  ctx.restore();
}

/** A dark glass card with a brass hairline (chips, panels on the room). */
export function card(ctx: Ctx, x: number, y: number, w: number, h: number, opts: { r?: number; alpha?: number; border?: boolean; glow?: string; tint?: string; settle?: { t: number; landT: number }; fill?: string } = {}): void {
  const { r = 10, alpha = 1, border = true, fill = PALETTE.card, settle } = opts;
  registerRect(`card@${Math.round(x)},${Math.round(y)}`, x, y, w, h);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (settle) {
    const sq = settleSquash(settle.t - settle.landT);
    if (sq.sy !== 1) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(sq.sx, sq.sy); ctx.translate(-(x + w / 2), -(y + h / 2)); }
  }
  ctx.fillStyle = rgba(PALETTE.shadow, 0.35);
  roundRect(ctx, x - 5, y + 8, w, h, r);
  ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, hexLerp(fill, '#FFFFFF', 0.05));
  g.addColorStop(1, hexLerp(fill, '#000000', 0.12));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  if (border) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(PALETTE.brass, 0.55);
    roundRect(ctx, x, y, w, h, r);
    ctx.stroke();
  }
  ctx.restore();
}

export function chip(ctx: Ctx, text: string, x: number, y: number, opts: { size?: number; padX?: number; padY?: number; bg?: string; fg?: string; border?: string; weight?: 300 | 400 | 500 | 600 | 700; alpha?: number; iconDot?: string; family?: string; settle?: { t: number; landT: number }; onPaper?: boolean } = {}): number {
  const { size = 34, padX = 20, padY = 12, weight = 600, alpha = 1, iconDot, family = FONT_UI, onPaper = false, settle } = opts;
  const bg = opts.bg ?? (onPaper ? PALETTE.paperInk : PALETTE.chipBg);
  const fg = opts.fg ?? (onPaper ? PALETTE.paper : PALETTE.ink);
  const border = opts.border ?? (onPaper ? 'rgba(0,0,0,0)' : rgba(PALETTE.brass, 0.45));
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, size, weight, family);
  const tw = ctx.measureText(text).width;
  const dotW = iconDot ? size * 0.9 + 10 : 0;
  const w = tw + padX * 2 + dotW;
  const h = size + padY * 2;
  registerRect(`chip:${text.slice(0, 14)}`, x, y, w, h);
  if (settle) {
    const sq = settleSquash(settle.t - settle.landT);
    if (sq.sy !== 1) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(sq.sx, sq.sy); ctx.translate(-(x + w / 2), -(y + h / 2)); }
  }
  if (!onPaper) { ctx.fillStyle = rgba(PALETTE.shadow, 0.3); roundRect(ctx, x - 4, y + 6, w, h, h / 2); ctx.fill(); }
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (border && border !== 'rgba(0,0,0,0)') { ctx.lineWidth = 2; ctx.strokeStyle = border; roundRect(ctx, x, y, w, h, h / 2); ctx.stroke(); }
  if (iconDot) { ctx.fillStyle = iconDot; ctx.beginPath(); ctx.arc(x + padX + size * 0.45, y + h / 2, size * 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = fg;
  ctx.fillText(text, x + padX + dotW, y + h / 2 + size * 0.36);
  ctx.restore();
  return w;
}

export function chipWidth(ctx: Ctx, text: string, opts: { size?: number; padX?: number; iconDot?: boolean } = {}): number {
  const { size = 34, padX = 20, iconDot } = opts;
  setFont(ctx, size, 600);
  return ctx.measureText(text).width + padX * 2 + (iconDot ? size * 0.9 + 10 : 0);
}

/** A WAX SEAL — 3D embossed disc in sealing-wax red or brass, with a glyph. */
export function seal(ctx: Ctx, x: number, y: number, r: number, opts: { color?: string; glyph?: string; alpha?: number; scale?: number } = {}): void {
  const { color = PALETTE.wax, glyph = '§', alpha = 1, scale = 1 } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = rgba(PALETTE.paperShadow, 0.45);
  ctx.beginPath(); ctx.arc(2, r * 0.12, r * 1.02, 0, Math.PI * 2); ctx.fill();
  const base = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  base.addColorStop(0, hexLerp(color, '#FFFFFF', 0.35));
  base.addColorStop(0.55, color);
  base.addColorStop(1, hexLerp(color, '#000000', 0.45));
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  // the impressed ring + glyph
  ctx.strokeStyle = rgba('#000000', 0.35); ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba('#FFFFFF', 0.22); ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  setFont(ctx, r * 1.25, 700, FONT_DISPLAY);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba('#000000', 0.45);
  withoutTextCapture(ctx, () => ctx.fillText(glyph, r * 0.04, r * 0.1));
  ctx.fillStyle = hexLerp(color, '#FFFFFF', 0.42);
  withoutTextCapture(ctx, () => ctx.fillText(glyph, 0, r * 0.06));
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  // specular
  const sp = ctx.createRadialGradient(-r * 0.4, -r * 0.5, 0, -r * 0.4, -r * 0.5, r * 0.5);
  sp.addColorStop(0, rgba('#FFFFFF', 0.35)); sp.addColorStop(1, rgba('#FFFFFF', 0));
  ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** A rubber STAMP — inked text in a ruled box, slightly rotated, grainy. */
export function stamp(ctx: Ctx, text: string, x: number, y: number, opts: { size?: number; rot?: number; color?: string; alpha?: number; box?: boolean; family?: string; weight?: 600 | 700; track?: number } = {}): { w: number; h: number } {
  const { size = 44, rot = -0.08, color = PALETTE.wax, alpha = 0.92, box = true, family = FONT_UI, weight = 700, track = 0.1 } = opts;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  setFontTracked(ctx, size, weight, track, family);
  const tw = ctx.measureText(text).width;
  const h = size * 1.75;
  const w = tw + size * 1.2;
  if (box) { ctx.lineWidth = Math.max(3, size * 0.1); ctx.strokeStyle = color; roundRect(ctx, -w / 2, -h / 2, w, h, 6); ctx.stroke(); }
  ctx.fillStyle = color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, size * 0.04);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  // ink gaps
  const pat = grainPattern(ctx);
  if (pat) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = pat;
    ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.fill();
  }
  ctx.restore();
  return { w, h };
}

export function rule(ctx: Ctx, x: number, y: number, w: number, color = PALETTE.brass, weight = 2, grow = 1): void {
  if (grow <= 0) return;
  registerRect(`rule@${Math.round(x)},${Math.round(y)}`, x, y, Math.max(2, w * grow), Math.max(2, weight));
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * grow, y); ctx.stroke();
  ctx.restore();
}

export function hairline(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color = rgba(PALETTE.brass, 0.6), weight = 2, dash?: number[]): void {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

export function glowBlob(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.6, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

export function deskRule(ctx: Ctx, x: number, y: number, w: number, grow = 1, alpha = 1): void {
  if (grow <= 0) return;
  registerRect(`deskRule@${Math.round(x)},${Math.round(y)}`, x, y, Math.max(2, w * grow), 4);
  declareHostContact(`deskRule@${Math.round(x)},${Math.round(y)}`);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = rgba(PALETTE.ink, 0.5);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * grow, y); ctx.stroke();
  ctx.restore();
}

// ── value planes (kept for the composition system) ────────────────────────
export type ValuePlane = 'card' | 'room' | 'desk';
export function valuePlaneFor(chapterIdx: number): ValuePlane { return (['paper', 'card', 'desk'] as const)[((chapterIdx % 3) + 3) % 3] as ValuePlane; }
export function roomFill(tone: string): string { const tn = TONE(tone); return mixHex(tn.soft, tn.main, 0.35); }
export function toneRoom(ctx: Ctx, x: number, y: number, w: number, h: number, tone: string, opts: { ruleX?: number; ruleY?: number; ruleW?: number; ruleH?: number; grow?: number; alpha?: number; heroMaterial?: boolean } = {}): void {
  const { ruleX = x + 34, ruleY = y + 26, ruleW = 64, ruleH = 6, grow = 1, alpha = 1, heroMaterial = false } = opts;
  registerRect(`toneRoom@${Math.round(x)},${Math.round(y)}`, x, y, w, h);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (heroMaterial) { ctx.fillStyle = rgba(PALETTE.shadow, 0.34); roundRect(ctx, x - 6, y + 12, w, h, 10); ctx.fill(); }
  ctx.fillStyle = roomFill(tone);
  roundRect(ctx, x, y, w, h, heroMaterial ? 10 : 3);
  ctx.fill();
  if (heroMaterial) { ctx.strokeStyle = rgba(PALETTE.brass, 0.55); ctx.lineWidth = 2.5; roundRect(ctx, x, y, w, h, 10); ctx.stroke(); }
  ctx.fillStyle = PALETTE.goldDisplay;
  if (grow > 0) roundRect(ctx, ruleX, ruleY, Math.max(2, ruleW * grow), ruleH, ruleH / 2);
  ctx.fill();
  ctx.restore();
}

// ── the room ───────────────────────────────────────────────────────────────
export type RoomLook = 'studio' | 'lab';
let roomLook: RoomLook = 'studio';
export function setRoomLook(look: RoomLook): void { roomLook = look; }
export function roomLookNow(): RoomLook { return roomLook; }
export const LAB_PLATE = '#0B2A33';
export function roomInk(): { ink: string; inkSoft: string; inkFaint: string } {
  if (roomLook !== 'lab') return { ink: PALETTE.ink, inkSoft: PALETTE.inkSoft, inkFaint: PALETTE.inkFaint };
  return { ink: '#F0F3EE', inkSoft: 'rgba(240,243,238,0.80)', inkFaint: 'rgba(240,243,238,0.52)' };
}
export const LINE_WEIGHTS = { hairline: 1.5, rule: 3, chart: 8, headContour: 4.5 } as const;

let washChapter = 0;
let roomFamily: string | null = null;
export function setWashChapter(i: number): void { washChapter = i; }
export function setRoomFamily(f: string | null): void { roomFamily = f; }
export function getRoomFamily(): string | null { return roomFamily; }
export function chapterFamily(chapterIdx: number): string | null { return ['docket', 'asset', 'machine', 'swamp', 'marble', 'adversary', 'protocol', 'chambers'][chapterIdx] ?? null; }

/**
 * paintBg — the evergreen room. One warm lamp from the upper left, a cool
 * edge from the right, a desk horizon at 0.66H with a brass edge line. The
 * tone wash tints the lamp light per chapter. Clean gradients only — no mud.
 */
export function paintBg(ctx: Ctx, W: number, H: number, t = 0, tone?: string): void {
  const tn = TONE(tone);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.bgTop);
  g.addColorStop(0.62, PALETTE.bgSoft);
  g.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(-160, -160, W + 320, H + 320);   // overscan: the camera trucks and pulls, and must never expose bare canvas
  // the lamp — warm, breathing slowly, slightly left of centre
  const lx = W * 0.26 + Math.sin(t / 955) * 18;     // 6 s sway
  const ly = H * 0.18 + Math.cos(t / 1273) * 10;    // 8 s sway
  const lamp = ctx.createRadialGradient(lx, ly, 0, lx, ly, W * 0.62);
  const breath = 1 + 0.3 * Math.sin(t / 955);      // 6 s breath
  lamp.addColorStop(0, rgba(PALETTE.lamp, 0.16 * breath));
  lamp.addColorStop(0.45, rgba(PALETTE.lamp, 0.05 * breath));
  lamp.addColorStop(1, rgba(PALETTE.lamp, 0));
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
  // the chapter tone rides the lamp's spill
  if (tone) {
    const tg = ctx.createRadialGradient(W * 0.72, H * 0.42, 0, W * 0.72, H * 0.42, W * 0.6);
    tg.addColorStop(0, rgba(tn.main, roomLook === 'lab' ? 0.13 : 0.10));
    tg.addColorStop(1, rgba(tn.main, 0));
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, W, H);
  }
  // cool edge light from the right
  const cool = ctx.createLinearGradient(W, 0, W * 0.45, 0);
  cool.addColorStop(0, rgba(PALETTE.steel, 0.07));
  cool.addColorStop(1, rgba(PALETTE.steel, 0));
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);
  // the desk horizon
  const hy = H * 0.66;
  const floor = ctx.createLinearGradient(0, hy, 0, H);
  floor.addColorStop(0, hexLerp(PALETTE.bgBottom, PALETTE.bgTop, 0.35));
  floor.addColorStop(1, hexLerp(PALETTE.bgBottom, PALETTE.bgTop, 0.75));
  ctx.fillStyle = floor;
  ctx.fillRect(0, hy, W, H - hy);
  ctx.fillStyle = rgba(PALETTE.brass, 0.28);
  ctx.fillRect(0, hy - 1, W, 2);
  const sheen = ctx.createLinearGradient(0, hy, 0, hy + 60);
  sheen.addColorStop(0, rgba('#FFFFFF', 0.05));
  sheen.addColorStop(1, rgba('#FFFFFF', 0));
  ctx.fillStyle = sheen;
  ctx.fillRect(0, hy, W, 60);
}

/** The tone plate: a soft, full-width wash of the chapter tone behind content. */
export function scenePlate(ctx: Ctx, W: number, H: number, tone: Tone = 'neutral', strength = 0.95, _family: string | null = null, _opts: Record<string, unknown> = {}): void {
  const tn = TONE(tone);
  ctx.save();
  ctx.globalAlpha = 0.22 * strength;
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, W * 0.7);
  g.addColorStop(0, tn.soft);
  g.addColorStop(1, rgba(tn.soft, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** The fixed furniture rail under the watermark: chapter family, brass hairline. */
export function drawRoomRail(ctx: Ctx, W: number, _H: number, family: string, _channel: string): void {
  ctx.save();
  ctx.fillStyle = rgba(PALETTE.brass, 0.35);
  ctx.fillRect(60, 92, 180, 2);
  setFontTracked(ctx, 24, 600, 0.22);
  ctx.fillStyle = rgba(PALETTE.inkSoft, 0.85);
  ctx.fillText(family.toUpperCase(), 60, 124);
  registerFixed('roomrail', 50, 90, 260, 44);
  ctx.restore();
}

/** Back-wall architecture: three arched windows glowing with the tone. Parallax by depthShift. */
export function drawChapterRoom(ctx: Ctx, W: number, H: number, family: string | null, tone?: string): void {
  const tn = TONE(tone ?? 'gold');
  ctx.save();
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 3; i++) {
    const cx = W * (0.17 + i * 0.33);
    const top = H * 0.11, bot = H * 0.62, w = W * 0.12;
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, rgba(tn.main, 0.16));
    g.addColorStop(1, rgba(tn.main, 0.03));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, bot);
    ctx.lineTo(cx - w / 2, top + w / 2);
    ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(cx + w / 2, bot);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.brass, 0.22);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = rgba(PALETTE.brass, 0.14);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, top + 2); ctx.lineTo(cx, bot); ctx.moveTo(cx - w / 2, top + w / 2); ctx.lineTo(cx + w / 2, top + w / 2); ctx.stroke();
  }
  if (family) {
    setFontTracked(ctx, 22, 600, 0.2);
    ctx.fillStyle = rgba(PALETTE.inkSoft, 0.5);
    ctx.fillText('THE CHAMBERS', W - 96 - 220, H * 0.66 - 18);
  }
  ctx.restore();
}

export function inkStroke(ctx: Ctx, pts: Array<[number, number]>, color = PALETTE.paperInk, weight = 4, grow = 1, dash?: number[]): void {
  if (grow <= 0 || pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (dash) ctx.setLineDash(dash);
  const total = pts.length - 1;
  const upto = total * grow;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= Math.floor(upto); i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (upto % 1 > 0 && Math.floor(upto) + 1 < pts.length) {
    const a = pts[Math.floor(upto)], b = pts[Math.floor(upto) + 1], f = upto % 1;
    ctx.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawTextStack(): void { /* retired harness helper (kept as a no-op for old tools) */ }
export function collectTextStackLints(): Array<{ id: string; size: number; pitch: number }> { return []; }

/** Keep the guard import alive (the harness reads collisionGuard.enabled). */
export const guardEnabled = (): boolean => collisionGuard.enabled;
