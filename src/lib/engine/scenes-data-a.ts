/**
 * Bespoke data scenes, part A — Acts I and II:
 *   flowDiagram · courtVsMarket · durationDemo (the hero payoff) · riskEngines ·
 *   marketRebound · memoVsTable · pwermTree · threeApproaches · accretionTrap ·
 *   diligenceBill · forecastWeather · stagedCapital · settledOnly
 * Every reveal keys on the sentence being spoken (g.sentenceIndex) so the
 * picture advances with the voice.
 */
import { SceneCtx } from './scene-context';
import { PALETTE, rgba, setFont, setFontTracked, setFontItalic, FONT_DISPLAY, FONT_UI, FONT_MONO, paper, seal, stamp, card, chip, mixHex, inkStroke, chipWidth } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, hash01 } from './easing';
import { room, land, src, tag, title, presenter, bullet, sidePresenter, X_LEFT } from './scenes-common';
import { wrapText, arrow, bar, gauge, lineChart, ledgerRow, fmtInt, fmtMoney } from './charts';
import { extrude, paperSheen, inkBleed, shockwave, lensStreak, glassShine } from './effects';
import { presenterTapsAt } from './interact';
import { registerRect } from './collision';

const MONO = FONT_MONO;
const D = PALETTE.down, U = PALETTE.up, S = PALETTE.steel, B = PALETTE.brass, W = PALETTE.wax;

/** a dark glass panel with a tracked-caps title and a brass hairline */
function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label?: string, tone?: 'up' | 'down' | 'neutral' | 'gold'): void {
  card(ctx, x, y, w, h, { r: 8, fill: '#0B2E33' });
  glassShine(ctx, x, y, w, h, 8, 0.06);
  if (label) {
    setFontTracked(ctx, 20, 600, 0.2);
    ctx.fillStyle = tone === 'down' ? D : tone === 'up' ? U : tone === 'neutral' ? S : PALETTE.goldInk;
    ctx.fillText(label.toUpperCase(), x + 28, y + 40);
  }
  registerRect(`panel@${Math.round(x)},${Math.round(y)}`, x, y, w, h);
}
function note(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, opts: { color?: string; size?: number; alpha?: number; italic?: boolean; maxW?: number } = {}): void {
  ctx.save(); ctx.globalAlpha = opts.alpha ?? 1;
  const size = opts.size ?? 28;
  if (opts.italic) setFontItalic(ctx, size, 700); else setFont(ctx, size, 600, FONT_UI);
  ctx.fillStyle = opts.color ?? PALETTE.inkSoft;
  wrapText(ctx, text, opts.maxW ?? 900, size, 600, opts.italic ? FONT_DISPLAY : FONT_UI).slice(0, 3).forEach((ln, i) => ctx.fillText(ln, x, y + i * (size + 10)));
  ctx.restore();
}
function pnode(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, title_: string, sub?: string, tone?: 'gold' | 'down' | 'up'): void {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 20);
  paper(ctx, x, y, w, h, { r: 6 });
  let ts = 30; setFont(ctx, ts, 700, FONT_DISPLAY);
  const tw = ctx.measureText(title_).width; if (tw > w - 56) { ts = Math.max(22, Math.floor(ts * (w - 56) / tw)); setFont(ctx, ts, 700, FONT_DISPLAY); }
  ctx.fillStyle = tone === 'down' ? W : PALETTE.paperInk;
  ctx.fillText(title_, x + 28, y + 48);
  if (sub) { setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.paperInkSoft; wrapText(ctx, sub, w - 56, 20, 500, MONO).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, x + 28, y + 84 + i * 26)); }
  ctx.restore();
  registerRect(`node:${title_.slice(0, 10)}`, x, y, w, h);
}
function tagAt(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, a: number, tone: 'up' | 'down' | 'gold' | 'neutral' = 'gold', size = 28): void { if (a > 0) tag(ctx, text, x, y, tone, { size, alpha: a }); }
/** F-36: the explicit "no figure quoted" caption under a schematic bar — the script gives no dollar value, so the bar says so. */
function unquantified(ctx: CanvasRenderingContext2D, x: number, y: number, alpha: number): void {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha; setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('not quantified — illustrative', x, y);
  ctx.restore();
}
const si = (g: SceneCtx, n: number): number => (g.sentenceIndex >= n ? easeOutCubic(clamp01(g.sentenceOnsetT / 600)) : 0);
/** Beat-clock onset of sentence n — the moment a presenterTapsAt hand should ARRIVE. (The interact helper's `onWord` indexes the beat's
 *  WORDS, not its sentences, so the sentence onset is passed explicitly through `arriveAt`.) The onset is remembered per beat once
 *  sentence n has started, so the gesture clock stays continuous for the rest of the beat; a scrub that lands past sentence n
 *  without ever rendering it falls back to 0 (the hand is simply long since arrived). */
const TAP_ONSETS = new Map<string, number>();
const sentenceOnset = (g: SceneCtx, n: number): number => {
  const key = `${String(g.beat.scene.sceneKey)}#${n}`;
  if (g.sentenceIndex === n) TAP_ONSETS.set(key, Math.max(0, g.beatT - g.sentenceOnsetT));
  return TAP_ONSETS.get(key) ?? 0;
};
const T = (t: number, t0: number, d = 600) => easeOutCubic(clamp01((t - t0) / d));

// ── flowDiagram — investor → claimant → case → proceeds ────────────────────
export function flowDiagramScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'What is actually being sold', 'Capital against the proceeds of a lawsuit.');
  const nodes = [['INVESTOR', 'the funder'], ['CLAIMANT / LAW FIRM', 'or the claim itself'], ['THE CASE', 'judges · juries · evidence'], ['PROCEEDS', 'cash — or nothing']];
  const y = 400, w = 300, h = 130, gap = 440;
  nodes.forEach((n, i) => pnode(ctx, 170 + i * gap, y, w, h, T(t, 200 + i * 220), n[0], n[1]));
  nodes.slice(0, -1).forEach((_, i) => {
    const ax0 = 170 + i * gap + w + 10, ax1 = 170 + (i + 1) * gap - 10, ay = y + 65;
    arrow(ctx, ax0, ay, ax1, ay, { color: PALETTE.goldDisplay, weight: 5, grow: T(t, 700 + i * 220) });
    coins(ctx, ax0, ax1, ay, t, 700 + i * 220 + 600 + 150, i);   // F-40: money starts moving once this arrow has fully grown
  });
  // NON-RECOURSE stamps across the middle arrow
  const st = si(g, 1);
  if (st > 0) {
    const k = Math.min(1, g.sentenceOnsetT / 120), sc = 1.5 - 0.5 * easeOutCubic(k);
    ctx.save(); ctx.translate(620, y + 230); ctx.rotate(-0.12); ctx.scale(sc, sc);
    stamp(ctx, 'NON-RECOURSE · LOSE → NOTHING REPAID', 0, 0, { size: 34, rot: 0, color: W, alpha: 0.95 * st });
    ctx.restore();
    if (g.sentenceOnsetT < 320) shockwave(ctx, 620, y + 230, g.sentenceOnsetT, 0, 320, 0.45, W);
  }
  tagAt(ctx, 'win → paid a multiple of capital', 1250, 560, si(g, 2), 'up');
  tagAt(ctx, 'lose → the funder gets nothing', 1250, 612, si(g, 3), 'down');
  const nch = si(g, 4);
  if (nch > 0) ['no borrower to chase', 'no collateral to seize', 'no restructuring'].forEach((c, i) => {
    ctx.save(); ctx.globalAlpha = easeOutCubic(clamp01((g.sentenceOnsetT - i * 260) / 500));
    setFont(ctx, 28, 600, FONT_UI); ctx.fillStyle = rgba(PALETTE.inkSoft, 0.8);
    ctx.fillText(c, 200 + i * 360, 738);
    ctx.strokeStyle = D; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(190 + i * 360, 728); ctx.lineTo(330 + i * 360 + 30 * i, 724); ctx.stroke();
    ctx.restore();
  });
  const ev = si(g, 5);
  if (ev > 0) {
    // converts into cash — or evaporates
    ctx.save(); ctx.globalAlpha = ev;
    setFont(ctx, 30, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.goldDisplay;
    ctx.fillText('INTO CASH', 1510, 342);
    ctx.fillStyle = rgba(D, 1);
    ctx.fillText('— OR IT EVAPORATES', 1510, 378);
    ctx.globalAlpha = ev * 0.5 * (0.6 + 0.4 * Math.sin(g.t / 300));
    ctx.fillStyle = rgba(D, 0.6);
    for (let i = 0; i < 9; i++) { const px = 1530 + i * 28, py = 560 - ((g.t / 40 + i * 37) % 90); ctx.beginPath(); ctx.arc(px, py, 3 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  src(g);
}
/** F-40: MONEY FLOW — brass coins travelling the shaft of one fully grown arrow (3 per arrow, looping every 1.6 s). Graphics, not
 *  text: they stay on the arrow line between the tail and the arrowhead — and no label in this diagram ever sits on a shaft. */
function coins(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, t: number, t0: number, seed = 0): void {
  const on = clamp01((t - t0) / 450);
  if (on <= 0) return;
  const N = 3, PERIOD = 1600, r = 7, xa = x0 + 12, xb = x1 - 26;
  ctx.save();
  for (let k = 0; k < N; k++) {
    const p = ((t - t0) / PERIOD + k / N + seed * 0.31) % 1;
    const a = on * clamp01(p / 0.14) * clamp01((1 - p) / 0.14);
    if (a <= 0.02) continue;
    const x = xa + (xb - xa) * p;
    ctx.globalAlpha = a * 0.18; ctx.fillStyle = PALETTE.goldDisplay; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.goldDisplay; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.brassDeep; ctx.lineWidth = 2; ctx.stroke();                       // the darker rim
    ctx.strokeStyle = rgba(PALETTE.brassDeep, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r - 2.6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = rgba(PALETTE.inkDeep, 0.6); ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.38, r * 0.26, 0, Math.PI * 2); ctx.fill();   // glint
  }
  ctx.restore();
}

// ── courtVsMarket — the court does not pause for earnings season ────────────
export function courtVsMarketScene(g: SceneCtx): void {
  const { ctx, t, W } = g;
  room(g);
  title(g, 'The sales pitch', 'A court does not pause for earnings season.');
  panel(ctx, 140, 320, 900, 430, 'THE INDEX');
  panel(ctx, 1100, 320, 680, 430, 'THE TRIAL CLOCK', 'gold');
  // F-35: a FIXED, hand-authored schematic path (no sine): irregular rises and dips, one peak, then the steep final drop into TODAY.
  // y is 0..1 with 1 = the top of the plot. It is a drawing, not a series — the axis caption says so.
  const INDEX_PATH = [0.52, 0.61, 0.57, 0.66, 0.73, 0.64, 0.69, 0.81, 0.74, 0.77, 0.63, 0.55, 0.30, 0.09];
  const pts = INDEX_PATH.map((y, i) => ({ x: i / (INDEX_PATH.length - 1), y }));
  lineChart(ctx, { x: 180, y: 380, w: 820, h: 300, points: pts, color: S, fill: S, draw: T(t, 300, 1600), grid: 2, startLabel: 'Q1', endLabel: 'TODAY', axisLabel: 'schematic index · illustrative' });
  // the two chips sit BESIDE the drawn curve (measured on the smoothed path): the first bump carries "earnings season" from above
  // (curve runs y 466–502 under the chip's x-span), the final drop carries "a bad quarter" from below-left (curve y ≥ 519 above it)
  tagAt(ctx, 'earnings season', 318, 394, si(g, 1), 'neutral', 24);
  tagAt(ctx, 'a bad quarter for the index', 520, 588, si(g, 2), 'down', 24);
  // the trial clock — a flat brass line, a gavel mark at the verdict
  ctx.fillStyle = rgba(PALETTE.ink, 0.35); ctx.fillRect(1140, 540, 700, 2);
  ctx.fillStyle = PALETTE.goldDisplay; ctx.fillRect(1140, 538, 700 * T(t, 500, 1800), 5);
  tagAt(ctx, 'the verdict ignores the market', 1180, 380, si(g, 3), 'gold', 26);
  const rho = si(g, 3);
  if (rho > 0) { extrude(ctx, 'ρ ≈ 0', 1440, 640, 96, { depth: 6, align: 'center', face: PALETTE.goldDisplay, side: PALETTE.brassDeep, alpha: rho }); note(ctx, 'structurally uncorrelated to public markets', 1180, 690, { alpha: rho, maxW: 600 }); }
  const book = si(g, 4);
  if (book > 0) {
    ctx.save(); ctx.globalAlpha = book;
    for (let k = 0; k < 5; k++) { ctx.strokeStyle = rgba(S, 0.55); ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= 30; i++) { const x = 200 + i * 26, yy = 420 + k * 30 + 18 * Math.sin(i * 0.5 + g.t / 900); if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); } ctx.stroke(); }
    ctx.restore();
    note(ctx, 'an allocator whose entire book rises and falls together', 140, 292, { alpha: book, maxW: 800 });   // between the headline's brass rule (y≈247) and the plate (y=320): at 246 the rule struck through the words; below the plate it entered the caption zone
  }
  tagAt(ctx, 'IT IS THE REASON THIS MARKET EXISTS', 1180, 740, si(g, 5), 'gold', 24);
  src(g);
}

// ── durationDemo — SAME CASE, TWO TIMELINES (the hero payoff) ───────────────
export function durationDemoScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g, { tone: 'neutral' });
  const yA = Number(g.s.yearA ?? 3), iA = Number(g.s.irrA ?? 44), yB = Number(g.s.yearB ?? 10), iB = Number(g.s.irrB ?? 20);
  title(g, 'What the brochure leaves out', 'One investment. Two timelines.', { maxW: 1000 });
  // the epigram strip — the episode's thesis, in one line
  const epi = si(g, 4);
  if (epi > 0) {
    const acc = easeOutCubic(clamp01((g.sentenceOnsetT - 1400) / 500));
    ctx.save(); ctx.globalAlpha = epi; ctx.translate(0, (1 - epi) * 16);
    paper(ctx, 480, 256, 880, 92, { r: 4 });   // 80 px narrower than before: the chips now anchor at 1740 (closing-truck margin) and the old 1440 edge ran under them
    setFontItalic(ctx, 30, 700); ctx.fillStyle = acc > 0 ? rgba(PALETTE.paperInk, 0.55) : PALETTE.paperInk;
    ctx.fillText('The verdict is not the risk that decides your outcome.', 510, 292);
    if (acc > 0) { ctx.globalAlpha = epi * acc; setFontItalic(ctx, 38, 700); ctx.fillStyle = W; ctx.fillText('The calendar is.', 510, 332); }
    ctx.restore();
  }
  const base = 720;
  ctx.fillStyle = rgba(PALETTE.ink, 0.4); ctx.fillRect(200, base, 1500, 2);
  for (let yr = 0; yr <= 10; yr++) { ctx.fillStyle = rgba(PALETTE.ink, 0.5); ctx.fillRect(200 + yr * 150, base - 8, 2, 16); setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.inkFaint; ctx.textAlign = 'center'; ctx.fillText(`Y${yr}`, 200 + yr * 150, base + 36); }
  ctx.textAlign = 'left';
  // the calendar marker travels from Y3 to Y10
  const drag = si(g, 2);
  const mx = 200 + (yA + (yB - yA) * drag) * 150;
  paper(ctx, mx - 44, 350, 88, 96, { r: 6, shadow: true });
  ctx.fillStyle = W; ctx.fillRect(mx - 44, 350, 88, 22);
  setFont(ctx, 24, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk; ctx.textAlign = 'center';
  ctx.fillText(`Y${Math.round(yA + (yB - yA) * drag)}`, mx, 412);
  ctx.textAlign = 'left';
  // two IRR panels — F-36: each bar carries an explicit "not quantified — illustrative" caption (the script quotes no dollar figure,
  // so neither bar may imply one). The bars were shortened to make room for it INSIDE the plate; the caption baseline (681) keeps the
  // guard's 14 px of clear plate below the text, the gauges lost 8 px of radius so the ring tops clear the panel titles.
  const fill = T(t, 400, 1200);
  const irrA = Math.round(iA * fill);
  const irrB = Math.round(iB * fill + (iA - iB) * (1 - drag) * fill);
  panel(ctx, 180, 470, 600, 230, 'RESOLVES IN YEAR 3', 'up');
  gauge(ctx, 312, 586, 58, irrA / 100, { color: U, text: `${irrA}%`, label: 'IRR — underwritten' });
  bar(ctx, { x: 470, y: 566, w: 190, h: 92, grow: 0.62, color: PALETTE.goldDisplay, track: true, value: '$ recovered', alpha: 1 });
  unquantified(ctx, 470, 681, fill);
  panel(ctx, 1140, 470, 600, 230, 'SAME CASE — RESOLVES IN YEAR 10', 'down');   // the plate ends at 1740, not 1800: the beat's closing truck (+≈106 px) threw the 1800 edge 22 px off-frame
  gauge(ctx, 1260, 586, 58, irrB / 100, { color: D, text: `${irrB}%`, label: 'IRR — same win' });
  bar(ctx, { x: 1420, y: 566, w: 200, h: 92, grow: 0.5 + 0.5 * drag, color: PALETTE.goldDisplay, track: true, value: '$ — LARGER', alpha: 1 });
  unquantified(ctx, 1420, 681, fill);
  // U-04 contact verb: the host stands in the aisle between the two plates and taps the YEAR-10 gauge as the narration reaches
  // "the annual return still collapses to twenty percent" (sentence 3). With the v1 loop library the fingertip sits 88 px right of
  // the body at rig 1.35, so the body solves to x≈980 (guard band 855–1105: clear of both plates) and the brass leader bridges the
  // last 134 px to the ring's left edge — it enters the plate BELOW the panel title, never across its words.
  const tap = si(g, 3);
  if (tap > 0) presenterTapsAt(g, { target: { x: 1202, y: 586 }, side: 'left', rig: 1.35, gap: 134, arriveAt: sentenceOnset(g, 3), alpha: tap });
  const chipW = (s: string): number => { setFont(ctx, 22, 600, FONT_UI); return ctx.measureText(s).width + 40 + 22 * 0.9 + 10; };   // the same arithmetic chip() uses, so the right edge lands on 1740 — inside the frame under the beat's closing truck
  tagAt(ctx, 'SAME WIN · MORE MONEY', 1740 - chipW('SAME WIN · MORE MONEY'), 256, si(g, 3), 'gold', 22);
  tagAt(ctx, 'HALF THE RETURN', 1740 - chipW('HALF THE RETURN'), 306, si(g, 3), 'down', 22);
  setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.inkFaint;
  ctx.fillText('Illustrative example — Legal Funding Journal duration-risk series, Part 1', 200, 790);
  src(g, 0.8);
}

// ── riskEngines — binary outcome vs duration ───────────────────────────────
export function riskEnginesScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'Two risk engines', 'Every clause in this story tames one of them.');
  const e1 = si(g, 1), e2 = si(g, 2);
  panel(ctx, 150, 330, 780, 400, 'ENGINE 1 — BINARY OUTCOME RISK', 'down');
  panel(ctx, 990, 330, 780, 400, 'ENGINE 2 — DURATION RISK', 'neutral');
  if (e1 > 0) {
    ctx.save(); ctx.globalAlpha = e1;
    extrude(ctx, 'WIN', 400, 500, 96, { depth: 6, align: 'center', face: PALETTE.goldDisplay, side: PALETTE.brassDeep });
    setFont(ctx, 34, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.textAlign = 'center';
    ctx.fillText('× multiply', 400, 560);
    extrude(ctx, 'LOSE', 680, 500, 96, { depth: 6, align: 'center', face: D, side: '#5A1E1E' });
    ctx.fillText('→ zero', 680, 560); ctx.textAlign = 'left';
    ctx.restore();
  }
  if (e2 > 0) {
    ctx.save(); ctx.globalAlpha = e2;
    lineChart(ctx, { x: 1060, y: 420, w: 640, h: 220, points: Array.from({ length: 11 }, (_, i) => ({ x: i / 10, y: 0.95 - i * 0.07 })), color: S, fill: S, draw: e2, dashed: false, startLabel: 'Y0', endLabel: 'Y10', axisLabel: 'every extra year quietly taxes the return' });
    ctx.restore();
  }
  tagAt(ctx, 'MARKETING UNDERWRITES THE FIRST', 180, 748, si(g, 3), 'gold', 24);
  tagAt(ctx, 'SPREADSHEETS DIE ON THE SECOND', 1020, 748, si(g, 3), 'down', 24);
  tagAt(ctx, 'KEEP BOTH IN VIEW', 1360, 150, si(g, 4), 'up', 26);
  src(g);
}

// ── marketRebound — $2.3B → $2.8B, 346 deals, 39 funders ────────────────────
export function marketReboundScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'up' });
  const y22 = Number(s.y2022 ?? 3.3), y24 = Number(s.y2024 ?? 2.3), y25 = Number(s.y2025 ?? 2.8);
  title(g, 'The market', 'Two lean years, then a rebound.');
  const base = 700, hMax = 360, max = 3.5;
  ctx.fillStyle = rgba(PALETTE.ink, 0.4); ctx.fillRect(180, base, 900, 2);
  const bars: Array<[string, number, number, string, 'neutral' | 'down' | 'up']> = [['2022 peak', y22, 400, '≈ 30% above 2024', 'neutral'], ['2024', y24, 900, '−16%', 'down'], ['2025', y25, 1500, '+23%', 'up']];
  bars.forEach(([lab, v, t0, sub, tone], i) => {
    const a = T(t, t0, 900);
    if (a <= 0) return;
    const col = tone === 'down' ? D : tone === 'up' ? U : rgba(PALETTE.ink, 0.75);
    bar(ctx, { x: 240 + i * 300, y: base - hMax, w: 150, h: hMax, grow: (v / max) * a, color: col, track: true, value: v >= 1e9 ? fmtMoney(v) : `$${v.toFixed(1)}B`, label: lab, alpha: 1 });
    ctx.save(); ctx.globalAlpha = a; setFont(ctx, 24, 600, FONT_UI); ctx.fillStyle = tone === 'down' ? D : tone === 'up' ? U : PALETTE.inkSoft; ctx.textAlign = 'center'; ctx.fillText(sub, 315 + i * 300, base + 76); ctx.textAlign = 'left'; ctx.restore();
  });
  const s2 = si(g, 2);
  // U-04 contact verb: the host stands to the RIGHT of the bars and taps the 2025 bar's top as "2025 reversed it" is spoken (sentence 2).
  // The stat cards narrowed to 440 px (1300–1740) so his guard band (x ≤ 1288 at this rig) never plates them.
  const tap = s2;
  if (tap > 0) presenterTapsAt(g, { target: { x: 1012, y: 400 }, side: 'right', rig: 1.3, gap: 70, arriveAt: sentenceOnset(g, 2), alpha: tap });
  if (s2 > 0) {
    ctx.save(); ctx.globalAlpha = s2; ctx.translate(0, (1 - s2) * 20);
    pnode(ctx, 1300, 380, 440, 120, 1, '346', 'transactions in 2025');
    pnode(ctx, 1300, 520, 440, 120, easeOutCubic(clamp01((g.sentenceOnsetT - 300) / 600)), '39', 'active funders — U.S. commercial market');
    ctx.restore();
  }
  tagAt(ctx, 'THE CAPITAL IS BACK', 1180, 180, si(g, 3), 'gold', 28);
  setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.inkFaint;
  ctx.textAlign = 'right';
  wrapText(ctx, 'New commitments, U.S. commercial litigation finance — Westfleet Advisors, The Westfleet Insider (2025); 2024 report via PR Newswire (2025)', 980, 20, 500, MONO).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, 1740, 262 + li * 26));
  ctx.textAlign = 'left';
  src(g, 0.7);
}

// ── memoVsTable — the memo fades, the scenario table sums to 100% ──────────
export function memoVsTableScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g, { tone: 'neutral' });
  title(g, 'Two generations', 'From "strong case" to a number somebody can be wrong about.');
  const fade = 1 - si(g, 3);
  ctx.save(); ctx.globalAlpha = T(t, 200) * (0.35 + 0.65 * fade);
  paper(ctx, 160, 330, 620, 420, { r: 4 });
  setFontTracked(ctx, 20, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText('MEMORANDUM · THE FIRST GENERATION', 200, 378);
  setFontItalic(ctx, 48, 700); ctx.fillStyle = PALETTE.paperInk;
  ctx.fillText('“Strong case.', 200, 470); ctx.fillText('Good odds.”', 200, 530);
  setFont(ctx, 24, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft;
  wrapText(ctx, 'read the pleadings · judge the merits · call it strong or weak', 540, 24, 500, FONT_UI).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, 200, 588 + li * 30));
  if (fade < 0.99) { ctx.strokeStyle = W; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(190, 500); ctx.lineTo(740, 500); ctx.stroke(); }
  ctx.restore();
  const ta = T(t, 900);
  ctx.save(); ctx.globalAlpha = ta; ctx.translate(0, (1 - ta) * 30);
  paper(ctx, 880, 330, 880, 420, { r: 4 });
  setFontTracked(ctx, 20, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText('SCENARIO TABLE · THE CURRENT GENERATION', 920, 378);
  const rows: Array<[string, number]> = [['Settlement — high', 25], ['Settlement — mid', 30], ['Favorable ruling', 20], ['Unfavorable ruling', 10], ['Appeal', 10], ['Total loss', 5]];
  rows.forEach((r, i) => {
    const ra = T(t, 1100 + i * 180);
    const y = 420 + i * 46;
    ledgerRow(ctx, 920, y, 700, r[0], r[1], 100, { grow: ra, color: i === 5 ? D : S, valueText: `${r[1]}%`, onPaper: true, rowH: 24 });
  });
  ctx.fillStyle = PALETTE.brass; ctx.fillRect(920, 700, 700, 2);
  const sum = si(g, 4);
  if (sum > 0) { setFont(ctx, 34, 700, FONT_MONO); ctx.fillStyle = PALETTE.paperInk; ctx.textAlign = 'right'; ctx.fillText('Σ p = 100%', 1620, 738); ctx.textAlign = 'left'; }
  ctx.restore();
  tagAt(ctx, 'no borrower cash flows — a future court event', 160, 292, si(g, 3), 'down', 24);   // above the paper it names — at the foot it sat in the caption's clearance
  tagAt(ctx, 'THE MACHINE PRICES THE EVENT', 880, 292, si(g, 4), 'neutral', 24);
  src(g);
}

// ── pwermTree — every plausible ending, weighted ────────────────────────────
export function pwermTreeScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g, { tone: 'neutral' });
  title(g, 'The tool, borrowed from venture capital', ['A probability-weighted', 'expected return model.']);
  const rx = 260, ry = 560;
  pnode(ctx, rx - 120, ry - 60, 240, 120, T(t, 200), 'PWERM', 'the claim');
  const branches: Array<[string, number, string, string]> = [
    ['Settlement — high', 22, '$48M', '0.22 × 48'], ['Settlement — low', 28, '$22M', '0.28 × 22'], ['Favorable ruling', 14, '$120M', '0.14 × 120'],
    ['Unfavorable ruling', 18, '$4M', '0.18 × 4'], ['Appeal', 10, '$31M', '0.10 × 31'], ['Total loss', 8, '$0', '0.08 × 0'],
  ];
  const bx = 980, bh = 88;
  branches.forEach((b, i) => {
    const a = T(t, 500 + i * 260);
    if (a <= 0) return;
    const y = 330 + i * 66;
    arrow(ctx, rx + 120, ry, bx - 10, y + 22, { color: rgba(S, 0.7), weight: 3, grow: a, head: 12, curve: 0.1 });
    panel(ctx, bx, y - 10, 760, 58, undefined);
    setFont(ctx, 26, 600, FONT_UI); ctx.fillStyle = PALETTE.ink; ctx.fillText(b[0], bx + 24, y + 27);
    const wa = T(t, 2600 + i * 180);
    setFont(ctx, 26, 600, MONO); ctx.fillStyle = S; ctx.fillText(`p = ${(b[1] / 100).toFixed(2)}`, bx + 330, y + 27);
    ctx.save(); ctx.globalAlpha = wa; setFont(ctx, 24, 500, MONO); ctx.fillStyle = PALETTE.inkSoft; ctx.fillText(b[2], bx + 540, y + 27); ctx.restore();
    ctx.save(); ctx.globalAlpha = wa; setFont(ctx, 22, 500, MONO); ctx.fillStyle = PALETTE.inkFaint; ctx.fillText(b[3], bx + 620, y + 27); ctx.restore();
  });
  const sum = si(g, 2);
  if (sum > 0) { tag(ctx, 'Σ p = 100% — the probabilities must sum to one', 980, 718, 'neutral', { size: 26, alpha: sum }); }
  const ev = si(g, 3);
  if (ev > 0) {
    ctx.save(); ctx.globalAlpha = ev; ctx.translate(0, (1 - ev) * 20);
    paper(ctx, 150, 640, 760, 96, { r: 4 });
    setFont(ctx, 26, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText('EXPECTED VALUE', 180, 684); setFont(ctx, 24, 500, MONO); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText('Σ p × cash, before discounting', 180, 716);
    const evM = branches.reduce((acc, b) => acc + (b[1] / 100) * Number(b[2].replace(/[^0-9.]/g, '')), 0);
    setFont(ctx, 40, 700, FONT_DISPLAY); ctx.fillStyle = W; ctx.textAlign = 'right'; ctx.fillText(`= $${evM.toFixed(1)}M`, 880, 718); ctx.textAlign = 'left';
    ctx.restore();
  }
  tagAt(ctx, 'A WEIGHTED AVERAGE OF FUTURES', 1000, 170, si(g, 4), 'gold', 24);
  tagAt(ctx, '“STRONG CASE” → A NUMBER, NOT A STORY', 1000, 218, si(g, 5), 'neutral', 24);
  tagAt(ctx, 'A NUMBER SOMEBODY CAN BE WRONG ABOUT', 1000, 266, si(g, 6), 'up', 24);
  src(g);
}

// ── threeApproaches — cost · market · income ───────────────────────────────
export function threeApproachesScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'The valuation toolkit', 'Two doors close. One takes the asset seriously.');
  const doors: Array<[string, string, string, 'down' | 'down' | 'up', number]> = [
    ['COST APPROACH', 'what was spent', 'not what a claim is worth', 'down', 1],
    ['MARKET APPROACH', 'needs comparables', 'and a liquid secondary market', 'down', 2],
    ['INCOME APPROACH', 'DCF over probability-', 'weighted scenarios', 'up', 3],
  ];
  doors.forEach((d, i) => {
    const a = T(t, 300 + i * 500);
    if (a <= 0) return;
    const x = 160 + i * 560, y = 330, w = 500, h = 380;
    const closes = si(g, d[4]);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 40);
    // a door — parchment with an arched top, lit from behind
    ctx.fillStyle = rgba(d[3] === 'up' ? U : PALETTE.ink, 0.08); ctx.fillRect(x + 30, y + 40, w - 60, h - 80);
    paper(ctx, x, y, w, h, { r: 6 });
    setFontTracked(ctx, 20, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(d[0], x + 36, y + 52);
    setFont(ctx, 38, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText(d[1], x + 36, y + 130); ctx.fillText(d[2], x + 36, y + 178);
    if (d[3] === 'down' && closes > 0) {
      ctx.globalAlpha = a * closes;
      ctx.strokeStyle = D; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 40, y + 220); ctx.lineTo(x + w - 40, y + 330); ctx.moveTo(x + w - 40, y + 220); ctx.lineTo(x + 40, y + 330); ctx.stroke();
      ctx.globalAlpha = a;
      ctx.fillStyle = rgba(PALETTE.paperInk, 0.55 * closes); ctx.fillRect(x, y, w, h);
    } else if (d[3] === 'up') {
      const lit = si(g, 3);
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.25 * lit * (0.7 + 0.3 * Math.sin(g.t / 700));
      ctx.fillStyle = U; ctx.fillRect(x + 30, y + 40, w - 60, h - 80); ctx.restore();
      if (lit > 0) { seal(ctx, x + w - 80, y + h - 70, 34 * lit, { glyph: '✓', color: PALETTE.brassDeep }); }
    }
    ctx.restore();
    registerRect(`door-${i}`, x, y, w, h);
  });
  src(g);
}

// ── accretionTrap — phantom accretion vs the calibrated haircut ────────────
export function accretionTrapScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'neutral' });
  title(g, 'A trap inside the model', 'Profit that reflects the clock rather than the case.');
  const trap = T(t, 300, 1400);
  panel(ctx, 140, 330, 760, 405, 'PHANTOM ACCRETION — fair value drifts up with time', 'down');
  lineChart(ctx, { x: 190, y: 400, w: 660, h: 230, points: Array.from({ length: 13 }, (_, i) => ({ x: i / 12, y: 0.25 + i * 0.055 })), color: rgba(S, 0.9), dashed: true, draw: trap, startLabel: 'inception', endLabel: 'time passes', axisLabel: 'discounted at the deal\'s own implied return' });
  tagAt(ctx, 'PROFIT WITH NO NEW INFORMATION', 150, 296, si(g, 1), 'down', 24);
  const fix = si(g, 2);
  if (fix > 0) {
    ctx.save(); ctx.globalAlpha = fix; ctx.translate((1 - fix) * 40, 0);
    // the plate ends at 1720 (it was 1780): the beat's closing truck (+≈127 px at 1.046×) threw the old right edge 35 px off-frame
    panel(ctx, 940, 330, 780, 405, 'THE FIX — BURFORD\'S REVISED METHODOLOGY', 'up');
    tag(ctx, `cost of capital ${Number(s.rate ?? 8)}%`, 960, 390, 'neutral', { size: 26, iconDot: true });
    tag(ctx, 'a fixed litigation discount', 1245, 390, 'gold', { size: 26 });
    // the value bolted to the price paid
    ctx.fillStyle = rgba(PALETTE.ink, 0.4); ctx.fillRect(970, 640, 680, 2);
    lineChart(ctx, { x: 970, y: 440, w: 680, h: 170, points: Array.from({ length: 9 }, (_, i) => ({ x: i / 8, y: 0.5 + 0.004 * i })), color: U, draw: fix, startLabel: 'inception', endLabel: 'every future mark' });   // the note below the chart carries this sentence; as a stacked axis caption it ran into it
    ctx.fillStyle = PALETTE.brass; ctx.beginPath(); ctx.arc(970, 525, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.brassDeep; ctx.beginPath(); ctx.arc(970, 525, 8, 0, Math.PI * 2); ctx.fill();
    note(ctx, 'calibrated so the value at inception equals exactly the capital deployed', 940, 706, { alpha: fix, size: 22, maxW: 760 });
    ctx.restore();
  }
  tagAt(ctx, 'TIME ALONE CANNOT MANUFACTURE PROFIT', 940, 296, si(g, 5), 'up', 24);
  tagAt(ctx, 'THE CLAUSE THAT LETS YOU TRUST THE STATEMENT', 1720 - chipWidth(ctx, 'THE CLAUSE THAT LETS YOU TRUST THE STATEMENT', { size: 22, iconDot: true }), 150, si(g, 6), 'gold', 22);   // right edge 1720: at 1800 the closing truck pushed it 38 px off-frame
  src(g);
}

// ── diligenceBill — $100k and a fiscal quarter for one serious look ────────
export function diligenceBillScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g);
  title(g, 'The industry\'s strangest problem', 'The price of a serious look at one case.');
  const egg = T(t, 300);
  if (egg > 0) {
    ctx.save(); ctx.globalAlpha = egg;
    pnode(ctx, 150, 330, 440, 130, 1, 'NEEDS THE REPORTS', 'to prove it is fundable');
    pnode(ctx, 150, 560, 440, 130, 1, 'CANNOT AFFORD THEM', 'the claimant needing funding');
    arrow(ctx, 380, 470, 380, 550, { color: D, weight: 4, grow: T(t, 700), head: 14, dash: [8, 8] });
    arrow(ctx, 600, 540, 600, 470, { color: D, weight: 4, grow: T(t, 900), head: 14, curve: -0.8, dash: [8, 8] });
    ctx.restore();
    tagAt(ctx, 'A CHICKEN-AND-EGG PROBLEM', 160, 710, si(g, 1), 'down', 24);
  }
  const pay = si(g, 2);
  if (pay > 0) tag(ctx, 'elite funders pay for the expert reports — before committing capital', 660, 300, 'up', { size: 24, alpha: pay });
  const k = Number(s.cost ?? 100);
  const cnt = si(g, 3);
  if (cnt > 0) {
    ctx.save(); ctx.globalAlpha = cnt; ctx.translate(0, (1 - cnt) * 20);
    panel(ctx, 660, 360, 560, 332, 'ONE OPPORTUNITY · ONE SERIOUS LOOK', 'gold');
    extrude(ctx, `$${Math.round(k * cnt)}k`, 940, 514, 130, { depth: 8, align: 'center', face: PALETTE.goldDisplay, side: PALETTE.brassDeep });
    setFont(ctx, 26, 600, FONT_UI); ctx.fillStyle = PALETTE.inkSoft; ctx.textAlign = 'center';
    ctx.fillText('reportedly spent evaluating a single case', 940, 572); ctx.textAlign = 'left';
    // the fiscal quarter — 3 calendar months lit
    for (let m = 0; m < 3; m++) { ctx.fillStyle = m < 3 * cnt ? PALETTE.brassDeep : rgba(PALETTE.ink, 0.2); ctx.fillRect(730 + m * 150, 606, 120, 26); }
    setFont(ctx, 24, 600, FONT_MONO); ctx.fillStyle = PALETTE.ink; ctx.fillText(`${s.days ?? '60–90'} days · a fiscal quarter`, 730, 670);
    ctx.restore();
  }
  tagAt(ctx, 'A LUXURY CAR AND A FISCAL QUARTER', 1260, 360, si(g, 4), 'gold', 24);
  const aft = si(g, 5);
  if (aft > 0) {
    ctx.save(); ctx.globalAlpha = aft;
    paper(ctx, 1260, 420, 500, 240, { r: 6 });
    setFont(ctx, 32, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk; ctx.fillText('Underwritten in an afternoon?', 1300, 480);
    ctx.strokeStyle = W; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(1290, 500); ctx.lineTo(1720, 520); ctx.stroke();
    setFontItalic(ctx, 34, 700); ctx.fillStyle = W; ctx.fillText('That is what their diligence is worth.', 1300, 600);
    ctx.restore();
  }
  src(g);
}

// ── forecastWeather — duration forecast like a weather system ──────────────
export function forecastWeatherScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'neutral' });
  const venues = (s.venues as string[]) ?? ['D. Del.', 'S.D.N.Y.', 'N.D. Cal.', 'Harris Cty'];
  title(g, 'The machine is being automated', 'Duration, forecast like a weather system.');
  // the database — a field of resolved matters lighting up
  const field = T(t, 300, 1200);
  ctx.save(); ctx.globalAlpha = field;
  for (let i = 0; i < 120; i++) { const x = 160 + (i % 20) * 22, y = 330 + Math.floor(i / 20) * 22; ctx.fillStyle = (i / 120) < field ? rgba(S, 0.7) : rgba(PALETTE.ink, 0.15); ctx.fillRect(x, y, 10, 10); }
  ctx.restore();
  note(ctx, 'resolved matters — by jurisdiction, judge, case type and filing history', 160, 480, { alpha: si(g, 1), size: 24, maxW: 520 });
  // the weather system — iso-lines swirl behind the forecasts
  const wth = si(g, 5);
  ctx.save(); ctx.globalAlpha = 0.35 + 0.4 * wth;
  for (let k = 0; k < 6; k++) { ctx.strokeStyle = rgba(S, 0.35); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; const r = 60 + k * 46 + 14 * Math.sin(a * 3 + g.t / 900 + k); const x = 1180 + Math.cos(a) * r * 1.6, y = 540 + Math.sin(a) * r * 0.55; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.restore();
  // venue forecasts — brass bands on a days axis
  const bands = [540, 610, 700, 430], widths = [240, 290, 320, 210];
  venues.forEach((v, i) => {
    const a = si(g, 3) * easeOutCubic(clamp01((g.sentenceOnsetT - i * 240) / 600));
    if (a <= 0) return;
    const y = 360 + i * 76;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0);
    setFont(ctx, 28, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.fillText(v, 720, y + 30);
    ctx.fillStyle = rgba(PALETTE.ink, 0.12); ctx.fillRect(900, y, 840, 34);
    ctx.fillStyle = PALETTE.goldDisplay; ctx.fillRect(900 + bands[i] * 0.28 * a, y, widths[i] * a, 34);
    setFont(ctx, 22, 600, MONO); ctx.fillStyle = PALETTE.ink; ctx.fillText(`${bands[i]}–${bands[i] + widths[i]} days`, 900 + bands[i] * 0.28 + widths[i] * a + 16, y + 24);
    ctx.restore();
  });
  ctx.fillStyle = rgba(PALETTE.ink, 0.5); ctx.fillRect(900, 690, 840, 2);
  setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.inkFaint; ctx.fillText('0', 900, 720); ctx.textAlign = 'right'; ctx.fillText('≈ 1,100 days', 1740, 720); ctx.textAlign = 'left';
  tagAt(ctx, 'COURT RECORDS → AN ALGORITHM (LEGALIST)', 720, 236, si(g, 4), 'neutral', 24);   // below the headline row (it landed on the headline)
  tagAt(ctx, 'NOT GUESSED LIKE A MOOD', 720, 760, si(g, 5), 'gold', 24);
  setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.inkFaint; ctx.textAlign = 'right';
  wrapText(ctx, 'Illustrative forecast bands per venue — Criterica Intelligence platform documentation', 980, 20, 500, MONO).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, 1740, 316 + li * 26)); ctx.textAlign = 'left';   // under the chip, right-aligned (at the foot it ran off the frame and into the caption zone)
  src(g, 0.7);
}

// ── stagedCapital — structure first, returns second ────────────────────────
export function stagedCapitalScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'A philosophy worth stealing', 'Structure first, returns second.');
  const s1 = si(g, 1);
  if (s1 > 0) {
    ctx.save(); ctx.globalAlpha = s1;
    paper(ctx, 150, 330, 420, 170, { r: 6 });
    setFontTracked(ctx, 20, 600, 0.2); ctx.fillStyle = U; ctx.fillText('FIRST', 180, 372);
    setFont(ctx, 46, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk; ctx.fillText('STRUCTURE', 180, 430);
    setFont(ctx, 21, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText('security interests · legal opinions', 180, 468);
    paper(ctx, 150, 540, 420, 170, { r: 6 });
    setFontTracked(ctx, 20, 600, 0.2); ctx.fillStyle = PALETTE.inkFaint; ctx.fillText('SECOND', 180, 582);
    setFont(ctx, 46, 700, FONT_DISPLAY); ctx.fillStyle = rgba(PALETTE.paperInk, 0.55); ctx.fillText('RETURNS', 180, 640);
    setFont(ctx, 21, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText('headline yield — after the structure', 180, 678);
    ctx.restore();
  }
  tagAt(ctx, 'PASSES ON ATTRACTIVE RATES IF THE STRUCTURE IS WEAK', 640, 320, si(g, 3), 'gold', 22);
  // capital released in stages against milestones
  const st = si(g, 4);
  const stages: Array<[string, string, number]> = [['FILING', 'T1', 0], ['DISCOVERY', 'T2', 1], ['TRIAL DATE', 'T3', 2]];
  const stop = st;
  stages.forEach((sg, i) => {
    const a = T(t, 600 + i * 300);
    if (a <= 0) return;
    const x = 640 + i * 380, y = 420;
    ctx.fillStyle = rgba(PALETTE.ink, 0.14); roundRectFill(ctx, x, y, 300, 70, 8);
    const release = i === 2 && stop > 0.5 ? 0 : a;
    ctx.fillStyle = i === 2 && stop > 0.5 ? rgba(D, 0.5) : PALETTE.goldDisplay;
    roundRectFill(ctx, x, y, 300 * release, 70, 8);
    setFontTracked(ctx, 20, 600, 0.18); ctx.fillStyle = i === 2 && stop > 0.5 ? D : PALETTE.ink; ctx.fillText(String(sg[0]), x + 20, y + 28);
    setFont(ctx, 30, 700, FONT_DISPLAY); ctx.fillStyle = i === 2 && stop > 0.5 ? D : PALETTE.paperInk; ctx.fillText(String(sg[1]), x + 20, y + 60);
    if (i < 2) arrow(ctx, x + 310, y + 35, x + 370, y + 35, { color: PALETTE.goldDisplay, weight: 4, grow: a });
    if (i === 2 && stop > 0.5) { ctx.strokeStyle = D; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 120, y + 15); ctx.lineTo(x + 180, y + 55); ctx.moveTo(x + 180, y + 15); ctx.lineTo(x + 120, y + 55); ctx.stroke(); }
  });
  tagAt(ctx, 'A CASE THAT WEAKENS MID-FLIGHT STOPS CONSUMING MONEY', 640, 520, stop, 'down', 24);
  tagAt(ctx, 'THE FUNDER CONTROLS HOW MUCH CAPITAL STANDS IN THE ROOM', 640, 600, si(g, 5), 'up', 24);
  src(g);
}
function roundRectFill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill(); }

// ── settledOnly — the 30-month average excludes the cases that hurt you ──
export function settledOnlyScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'A correction', 'How the thirty-month average is built.');
  const x0 = 200, x1 = 1760, y = 560, maxM = 130;
  const mx = (m: number) => x0 + (m / maxM) * (x1 - x0);
  ctx.fillStyle = rgba(PALETTE.ink, 0.4); ctx.fillRect(x0, y, x1 - x0, 2);
  for (let m = 0; m <= 120; m += 12) { ctx.fillStyle = rgba(PALETTE.ink, 0.5); ctx.fillRect(mx(m), y - 8, 2, 16); setFont(ctx, 20, 500, MONO); ctx.fillStyle = PALETTE.inkFaint; ctx.textAlign = 'center'; ctx.fillText(`${m}m`, mx(m), y + 36); }
  ctx.textAlign = 'left';
  // settled cases — clustered
  const settled = [18, 21, 24, 26, 28, 29, 30, 31, 32, 33, 35, 38, 42, 46];
  const running = [60, 74, 90, 120];
  const field = T(t, 300, 900);
  settled.forEach((m, i) => { const a = clamp01(field * settled.length - i); if (a <= 0) return; ctx.fillStyle = S; ctx.beginPath(); ctx.arc(mx(m), y - 40 - (i % 3) * 18, 9, 0, Math.PI * 2 * a); ctx.fill(); });
  running.forEach((m, i) => { const a = si(g, 3) * clamp01((g.sentenceOnsetT - i * 220) / 500); if (a <= 0) return; ctx.fillStyle = rgba(PALETTE.ink, 0.25); ctx.beginPath(); ctx.arc(mx(m), y - 40 - (i % 2) * 18, 9, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = D; ctx.lineWidth = 3; ctx.globalAlpha = a; ctx.stroke(); ctx.globalAlpha = 1; });
  // the average — settled cases only
  const avg = si(g, 1);
  if (avg > 0) { ctx.strokeStyle = PALETTE.goldDisplay; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(mx(30), y - 110 * avg); ctx.lineTo(mx(30), y + 20); ctx.stroke(); tag(ctx, 'AVERAGE 30+ MONTHS', mx(30) + 16, y - 140, 'gold', { size: 26, alpha: avg }); }
  const only = si(g, 2);
  if (only > 0) { ctx.fillStyle = rgba(S, 0.12); ctx.fillRect(mx(12), y - 110, (mx(50) - mx(12)) * only, 90); note(ctx, 'calculated on settled cases only', mx(12), y + 80, { alpha: only, color: S, size: 24 }); }
  const excl = si(g, 3);
  if (excl > 0) {
    ctx.save(); ctx.globalAlpha = excl;
    ctx.strokeStyle = D; ctx.lineWidth = 2; ctx.setLineDash([10, 10]); ctx.strokeRect(mx(52), y - 110, x1 - mx(52), 90); ctx.setLineDash([]);
    note(ctx, 'the five-year grinds and ten-year tails — excluded by construction', mx(56), y + 80, { color: D, size: 24, maxW: 600 });
    arrow(ctx, mx(90), y - 150, mx(34), y - 150, { color: D, weight: 3, grow: excl, head: 14, dash: [6, 8] });
    note(ctx, 'precisely the cases that drag a portfolio\'s return', mx(58), y - 180, { color: D, size: 24, maxW: 520 });
    ctx.restore();
  }
  const longer = si(g, 4);
  if (longer > 0) { ctx.save(); ctx.globalAlpha = longer; ctx.strokeStyle = W; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(mx(30), y + 130); ctx.lineTo(mx(30) + (mx(78) - mx(30)) * longer, y + 130); ctx.stroke(); ctx.setLineDash([]); setFontItalic(ctx, 30, 700); ctx.fillStyle = W; ctx.fillText('the true average of a funder\'s book is longer — no figure quoted, none invented', mx(12), y + 180); ctx.restore(); }
  tagAt(ctx, 'REMEMBER WHICH CASES WERE LEFT OUT — THE ONES STILL COSTING YOU', 200, 236, si(g, 5), 'down', 24);   // below the headline row
  src(g);
}

void fmtInt; void fmtMoney; void ledgerRow; void lensStreak; void paperSheen; void inkBleed; void chip; void presenter; void sidePresenter; void X_LEFT; void B; void U; void hash01; void easeInOutSine; void mixHex; void inkStroke; void bullet; void land; void D;
