/**
 * Bespoke data scenes, part B — Acts III–VI:
 *   twoDoors · adverseSelection · settlementFloor · scarOrObituary ·
 *   twoWayDiligence · stateMap · consolidation · counts · survives ·
 *   narrowVerdict · protocol · twoRiskGrid (the artifact)
 */
import { SceneCtx, declareOnScreenHeadline } from './scene-context';
import { PALETTE, rgba, roundRect, setFont, setFontTracked, setFontItalic, FONT_DISPLAY, FONT_UI, FONT_MONO, paper, seal, stamp, card, chip, chipWidth, mixHex, inkStroke } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, hash01 } from './easing';
import { room, land, src, tag, title, presenter, bullet, sidePresenter, X_LEFT } from './scenes-common';
import { wrapText, arrow, bar, lineChart, ledgerRow, headline } from './charts';
import { extrude, paperSheen, inkBleed, shockwave, glassShine } from './effects';
import { registerRect } from './collision';
import { presenterTapsAt } from './interact';

const MONO = FONT_MONO;
const D = PALETTE.down, U = PALETTE.up, S = PALETTE.steel, W = PALETTE.wax;

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label?: string, tone?: 'up' | 'down' | 'neutral' | 'gold'): void {
  card(ctx, x, y, w, h, { r: 8, fill: '#0B2E33' });
  glassShine(ctx, x, y, w, h, 8, 0.06);
  if (label) { setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = tone === 'down' ? D : tone === 'up' ? U : tone === 'neutral' ? S : PALETTE.goldInk; ctx.fillText(label.toUpperCase(), x + 28, y + 40); }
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
  setFont(ctx, 30, 700, FONT_DISPLAY);
  ctx.fillStyle = tone === 'down' ? W : PALETTE.paperInk;
  ctx.fillText(title_, x + 28, y + 48);
  if (sub) { setFont(ctx, 22, 500, MONO); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(sub, x + 28, y + 84); }
  ctx.restore();
  registerRect(`node:${title_.slice(0, 10)}`, x, y, w, h);
}
function tagAt(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, a: number, tone: 'up' | 'down' | 'gold' | 'neutral' = 'gold', size = 28): void { if (a > 0) tag(ctx, text, x, y, tone, { size, alpha: a }); }
/** F-39: the key to a dot field — swatch + 22px label pairs on one baseline (room ink, so it reads on the dark plates). Returns the x after the last item. */
function legendRow(ctx: CanvasRenderingContext2D, x: number, y: number, items: Array<[string, string]>, alpha: number): number {
  if (alpha <= 0) return x;
  ctx.save(); ctx.globalAlpha = alpha;
  let xx = x;
  for (const [col, label] of items) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(xx + 8, y - 8, 8, 0, Math.PI * 2); ctx.fill();
    setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.ink; ctx.fillText(label, xx + 26, y);
    xx += 26 + ctx.measureText(label).width + 40;
  }
  ctx.restore();
  return xx;
}
const si = (g: SceneCtx, n: number): number => (g.sentenceIndex >= n ? easeOutCubic(clamp01(g.sentenceOnsetT / 600)) : 0);
const T = (t: number, t0: number, d = 600) => easeOutCubic(clamp01((t - t0) / d));

/** a door: parchment slab with an arched top; `light` lights the opening */
function door(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, light: number, color: string, t: number): void {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 40);
  const r = w / 2;
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.3 * light * (0.75 + 0.25 * Math.sin(t / 700));
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + 16, y + h); ctx.lineTo(x + 16, y + r); ctx.arc(x + r, y + r, r - 16, Math.PI, 0); ctx.lineTo(x + w - 16, y + h); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 10; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.stroke();
  ctx.fillStyle = rgba(PALETTE.bgTop, 0.6); ctx.beginPath(); ctx.moveTo(x + 5, y + h); ctx.lineTo(x + 5, y + r); ctx.arc(x + r, y + r, r - 5, Math.PI, 0); ctx.lineTo(x + w - 5, y + h); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ── twoDoors — FUND vs DIRECT (the door that opens onto a swamp) ───────────
export function twoDoorsScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'down' });
  title(g, 'Direct-to-case', 'Two doors.');
  const fund = T(t, 300), direct = T(t, 700);
  door(ctx, 220, 280, 540, 500, fund, 0.4 * (1 + Math.sin(g.t / 900) * 0.1), U, t);
  door(ctx, 1060, 280, 540, 500, direct, 0.9, D, t);
  if (fund > 0) {
    ctx.save(); ctx.globalAlpha = fund;
    setFont(ctx, 56, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.textAlign = 'center';
    ctx.fillText('THE FUND', 490, 420);
    setFontTracked(ctx, 22, 600, 0.16); ctx.fillStyle = U; ctx.fillText('NET RETURNS · DIVERSIFIED · LOCKED', 490, 460);
    ctx.restore();
  }
  if (direct > 0) {
    ctx.save(); ctx.globalAlpha = direct;
    setFont(ctx, 56, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.textAlign = 'center';
    ctx.fillText('DIRECT', 1330, 420);
    extrude(ctx, '30%+ IRR', 1330, 530, 72, { depth: 6, align: 'center', face: PALETTE.goldDisplay, side: PALETTE.brassDeep, alpha: direct });
    ctx.restore();
    // the swamp — elegant reeds and water lines, never cartoon
    ctx.save(); ctx.globalAlpha = direct * 0.9; ctx.strokeStyle = rgba(D, 0.7); ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const x = 1110 + i * 66; const hgt = 70 + (i % 3) * 30; ctx.beginPath(); ctx.moveTo(x, 760); ctx.quadraticCurveTo(x + 10 + Math.sin(g.t / 800 + i) * 8, 760 - hgt * 0.6, x + 6, 760 - hgt); ctx.stroke(); }
    ctx.strokeStyle = rgba(PALETTE.ink, 0.35); ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const x = 1090 + i * 60, y = 770 + k * 14 + Math.sin(i * 1.3 + g.t / 500 + k) * 3; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
  }
  tagAt(ctx, 'private-credit-like returns', 300, 640, si(g, 2), 'up', 22);
  tagAt(ctx, '19% of 2024 commitments carried contingent-risk insurance', 1000, 640, si(g, 3), 'gold', 22);
  tagAt(ctx, 'A NASCENT SECONDARY TRADE — “SOMETIMES.”', 1000, 700, si(g, 4), 'neutral', 22);
  // U-04 contact verb: the aisle between the doors (x 765–1000) is the one clear column in this scene. At rig 1.1 the figure's
  // band spans x 783–987 — 18px off the FUND door, 13px off the chips — and his fingertip lands `gap` short of the DIRECT
  // door's frame at the height of its headline IRR. He arrives on sentence 1 ("the headline numbers are seductive").
  presenterTapsAt(g, { target: { x: 1058, y: 512 }, side: 'left', rig: 1.1, gap: 136, onWord: 2, alpha: si(g, 1) });
  src(g);
}

// ── adverseSelection — the case has already been somewhere else first ──────
export function adverseSelectionScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'down' });
  const years = Number(s.years ?? 20), inst = Number(s.institutions ?? 7);
  title(g, 'Adverse selection', 'The case that reaches your desk has already been somewhere else.');
  // the pass-along: a folder travelling desk to desk, fingerprints left on it
  const desks = ['ORIGINATOR', 'FUND A', 'FUND B', 'FUND C', 'YOUR DESK'];
  const row = si(g, 6);
  desks.forEach((d, i) => {
    const a = T(t, 300 + i * 160) * 0.5 + row * 0.5 * T(t, 300 + i * 160);
    if (a <= 0) return;
    const x = 160 + i * 330, y = 614;   // F-36: 10px lower — the taller HBS plate (to y=600) keeps clear of the desk row
    ctx.save(); ctx.globalAlpha = a;
    paper(ctx, x, y, 280, 70, { r: 4, aged: 0.5 });
    setFontTracked(ctx, 22, 600, 0.16); ctx.fillStyle = i === 4 ? W : PALETTE.paperInk; ctx.fillText(d, x + 24, y + 44);
    if (i < 4) { arrow(ctx, x + 290, y + 35, x + 318, y + 35, { color: D, weight: 3, grow: row }); for (let k = 0; k < i + 1; k++) { ctx.fillStyle = rgba(D, 0.5); ctx.beginPath(); ctx.arc(x + 200 + (k % 2) * 26, y + 40 + Math.floor(k / 2) * 20, 9, 0, Math.PI * 2); ctx.fill(); } }
    ctx.restore();
  });
  tagAt(ctx, '“WHO PASSED ON THIS, AND WHY?”', 1800 - chipWidth(ctx, '“WHO PASSED ON THIS, AND WHY?”', { size: 22, iconDot: true }), 560, si(g, 7), 'gold', 22);
  // the HBS study — co-invest vs solo
  const study = si(g, 2);
  if (study > 0) {
    ctx.save(); ctx.globalAlpha = study; ctx.translate(0, (1 - study) * 20);
    // F-36: the plate grows to 300 so it can say, in words, what the bars cannot: the study gives direction, not magnitude
    panel(ctx, 150, 300, 760, 300, 'HARVARD BUSINESS SCHOOL — DIRECT PE INVESTING', 'neutral');
    setFont(ctx, 40, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.fillText(`${years} years · ${inst} large institutions`, 180, 384);
    setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, 'deals chosen by the institutions themselves, alongside their fund commitments', 700, 22, 500, FONT_UI).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, 180, 412 + li * 26));
    // two rows: co-invest (offered) underperformed · solo (own digging) outperformed
    const co = si(g, 3), so = si(g, 4);
    ledgerRow(ctx, 170, 470, 720, 'Co-invest — offered', 38, 100, { grow: co, color: D, valueText: 'UNDERPERFORMED', onPaper: false, rowH: 30 });
    ledgerRow(ctx, 170, 522, 720, 'Solo — own digging', 70, 100, { grow: so, color: U, valueText: 'OUTPERFORMED', onPaper: false, rowH: 30 });
    // F-36: the script quotes no numbers — bar lengths are illustrative, and the caption says so (22px UI, inkSoft, 21px clear of the plate's foot)
    setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText('not quantified — HBS study gives direction only, not magnitudes', 180, 574);
    ctx.restore();
  }
  tagAt(ctx, 'DEALS MADE AVAILABLE ARE THE ONES PROFESSIONALS WOULD RATHER SHARE', 150, 712, si(g, 5), 'down', 22);
  tagAt(ctx, 'THE PLAINTIFF\'S LAWYERS KNOW THINGS YOU DO NOT', 960, 300, si(g, 1), 'neutral', 22);
  src(g);
}

// ── settlementFloor — the free lottery ticket ──────────────────────────────
export function settlementFloorScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  const J = Number(s.judgment ?? 50), F = Number(s.floor ?? 10), E = Number(s.ev ?? 8);
  room(g, { tone: 'down' });
  title(g, 'The contract itself', 'A guarantee that inverts the incentives.');
  const x = 220, y = 300, w = 520, h = 420;
  panel(ctx, x, y, w, h, 'THE CASE — POTENTIAL JUDGMENT $' + J + 'M', 'neutral');
  // value scale
  ctx.fillStyle = rgba(PALETTE.ink, 0.12); ctx.fillRect(x + 60, y + 360, w - 120, 18);
  bar(ctx, { x: x + 60, y: y + 160, w: w - 120, h: 200, grow: (J / 50) * T(t, 300, 900), color: S, track: true, alpha: 1 });
  // the floor line
  const fl = si(g, 2);
  if (fl > 0) { ctx.strokeStyle = PALETTE.goldDisplay; ctx.lineWidth = 5; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(x + 60, y + 360 - 200 * (F / 50)); ctx.lineTo(x + 60 + (w - 120) * fl, y + 360 - 200 * (F / 50)); ctx.stroke(); ctx.setLineDash([]); setFont(ctx, 24, 700, MONO); ctx.fillStyle = PALETTE.paperInk; ctx.textAlign = 'right'; ctx.fillText(`FLOOR $${F}M — either way`, x + w - 72, y + 360 - 200 * (F / 50) - 18); ctx.textAlign = 'left'; }
  // expected value falls
  const ev = si(g, 3);
  if (ev > 0) { ctx.strokeStyle = D; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 60, y + 360 - 200 * (J / 50)); ctx.lineTo(x + 60, y + 360 - 200 * ((J + (E - J) * ev) / 50)); ctx.stroke(); ctx.fillStyle = D; ctx.fillRect(x + 44, y + 360 - 200 * ((J + (E - J) * ev) / 50) - 4, 32, 8); setFont(ctx, 22, 600, MONO); ctx.fillStyle = PALETTE.paperInk; ctx.textAlign = 'right'; ctx.textAlign = 'left'; ctx.fillText(`EV falls to $${E}M`, x + 84, y + 360 - 200 * ((J + (E - J) * ev) / 50) + 28); }
  // two paths
  const px = 860, pw = 880;
  panel(ctx, px, 300, pw, 190, 'A RATIONAL PLAINTIFF SETTLES', 'up');
  arrow(ctx, px + 60, 470, px + pw - 60, 470, { color: rgba(U, 0.6), weight: 4, grow: T(t, 900), head: 16 });
  setFont(ctx, 30, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.fillText(`settle for ≈ $${E}M`, px + 60, 410);
  const trial = si(g, 5);
  panel(ctx, px, 530, pw, 200, 'THIS PLAINTIFF WILL NOT — TRIAL IS A FREE LOTTERY TICKET', 'down');
  if (trial > 0) {
    ctx.save(); ctx.globalAlpha = trial;
    setFont(ctx, 32, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.fillText(`trial pays $${F}M either way`, px + 60, 600);
    setFont(ctx, 24, 500, FONT_UI); ctx.fillStyle = D;
    wrapText(ctx, `free for the plaintiff · paid for by you, the funder — owner of the entire downside`, pw - 120, 24, 500, FONT_UI).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, px + 60, 634 + li * 28));
    arrow(ctx, px + 60, 690, px + pw - 60, 690, { color: D, weight: 5, grow: trial, head: 18 });
    ctx.restore();
  }
  const st = si(g, 7);
  if (st > 0) { ctx.save(); ctx.translate(1560, 215); ctx.rotate(-0.1); stamp(ctx, 'MORAL HAZARD', 0, 0, { size: 40, rot: 0, color: W, alpha: st }); ctx.restore(); }
  tagAt(ctx, 'WRITTEN INTO THE CONTRACT AT SIGNING', 150, 748, si(g, 7), 'gold', 22);
  src(g);
}

// ── scarOrObituary — portfolio vs position ────────────────────────────────
export function scarOrObituaryScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g, { tone: 'down' });
  title(g, 'The arithmetic of concentration', 'A scar, or an obituary.');
  const d1 = si(g, 1);
  if (d1 > 0) { pnode(ctx, 150, 300, 420, 120, d1, 'DILIGENCE', 'verifies documents'); pnode(ctx, 640, 300, 480, 120, d1, 'THE PEOPLE WHO MADE THEM', 'integrity — cannot be verified', 'down'); }
  const fund = si(g, 2), single = si(g, 3);
  panel(ctx, 150, 470, 760, 240, 'A DIVERSIFIED FUND — ABSORBS IT AS A SCAR', 'up');
  if (fund > 0) {
    // F-39: 48 cases, one of them the fraud — rows lifted 4px so the key fits under the field, 15px clear of the plate's foot
    for (let i = 0; i < 48; i++) { const x = 190 + (i % 12) * 58, y = 526 + Math.floor(i / 12) * 40; ctx.fillStyle = i === 20 ? D : rgba(S, 0.8); ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); }
    legendRow(ctx, 190, 688, [[rgba(S, 0.8), 'one case in the fund'], [D, 'the fraud — one of 48']], fund);
  }
  panel(ctx, 980, 470, 760, 260, 'A SINGLE-CASE DIRECT INVESTOR — ABSORBS IT AS AN OBITUARY', 'down');
  if (single > 0) {
    ctx.save(); ctx.globalAlpha = single;
    ctx.fillStyle = D; ctx.beginPath(); ctx.arc(1100, 560, 26, 0, Math.PI * 2); ctx.fill();
    setFont(ctx, 40, 700, FONT_DISPLAY); ctx.fillStyle = D; ctx.fillText('ONE VERDICT', 1160, 575);
    lineChart(ctx, { x: 1020, y: 600, w: 680, h: 100, points: [{ x: 0, y: 0.6 }, { x: 0.4, y: 0.5 }, { x: 0.6, y: 0.05 }, { x: 1, y: 0.02 }], color: D, fill: D, draw: single, baseline: false });
    ctx.restore();
  }
  // sweep fix: the chips sat at y=760 and rode the closing push into the caption-clearance band — 736 keeps their foot 34px clear at rest
  ['ADVERSE SELECTION', 'MORAL HAZARD', 'FRAUD'].forEach((f, i) => tagAt(ctx, f, 160 + i * 320, 720, si(g, 4), 'down', 22));
  tagAt(ctx, 'SURVIVABLE IN A PORTFOLIO', 1200, 720, si(g, 4), 'up', 22);
  src(g);
}

// ── twoWayDiligence — the scrutiny runs in both directions ────────────────
export function twoWayDiligenceScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'One more practical trap', 'The scrutiny runs in both directions.');
  pnode(ctx, 160, 330, 360, 120, T(t, 200), 'THE FUNDER', 'committed capital');
  pnode(ctx, 1400, 330, 360, 120, T(t, 300), 'THE CLAIMANT', 'a half-funded lawsuit');
  // capital tank draining
  const run = si(g, 1);
  ctx.fillStyle = rgba(PALETTE.ink, 0.12); roundRect(ctx, 560, 360, 760, 24, 12); ctx.fill();
  ctx.fillStyle = PALETTE.goldDisplay; roundRect(ctx, 560, 360, 760 * (1 - 0.55 * run), 24, 12); ctx.fill();
  tagAt(ctx, 'RUNS OUT OF COMMITTED CAPITAL MID-CASE', 560, 300, si(g, 1), 'down', 22);
  tagAt(ctx, 'THE CLAIMANT IS STRANDED', 560, 410, si(g, 2), 'gold', 22);
  arrow(ctx, 760, 560, 1160, 560, { color: PALETTE.goldDisplay, weight: 5, grow: T(t, 900), head: 18 });
  setFont(ctx, 24, 600, FONT_UI); ctx.fillStyle = PALETTE.ink; ctx.fillText('the funder diligences the case', 760, 540);
  const back = si(g, 3);
  if (back > 0) {
    arrow(ctx, 1160, 660, 760, 660, { color: U, weight: 5, grow: back, head: 18 });
    setFont(ctx, 24, 600, FONT_UI); ctx.fillStyle = U; ctx.fillText('the funded party diligences the funder', 760, 700);
    ['TRACK RECORD', 'SOURCES OF CAPITAL', 'RESERVES'].forEach((c, i) => tagAt(ctx, c, 760 + i * 300, 720, easeOutCubic(clamp01((g.sentenceOnsetT - 400 - i * 200) / 500)), 'up', 22));
  }
  const deck = si(g, 4);
  if (deck > 0) { ctx.save(); ctx.globalAlpha = deck; paper(ctx, 760, 180, 760, 70, { r: 4 }); setFont(ctx, 26, 600, FONT_UI); ctx.fillStyle = PALETTE.paperInk; ctx.fillText('MOST PITCH DECKS POINT IT IN ONE', 790, 226); ctx.strokeStyle = D; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(770, 215); ctx.lineTo(1510, 230); ctx.stroke(); ctx.restore(); }
  // U-04 contact verb: the floor under THE FUNDER (x 150–740, below y 460) is empty all beat. Rig 0.9 keeps the figure's
  // band (x 359–526, y 479–713) 29px under the card and left of every chip; his fingertip lands `gap` short of the capital
  // tank's left end, arriving on sentence 1 — the same cue that starts the tank draining.
  presenterTapsAt(g, { target: { x: 556, y: 374 }, side: 'left', rig: 0.9, gap: 55, onWord: 2, alpha: si(g, 1) });
  src(g);
}

// ── stateMap — the states go further ──────────────────────────────────────
export function stateMapScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'gold' });
  title(g, 'The states are going further', 'Florida caps the economics.');
  // FL — the cap, as an inequality on a statute sheet
  const fl = T(t, 300);
  ctx.save(); ctx.globalAlpha = fl; ctx.translate(0, (1 - fl) * 30);
  paper(ctx, 150, 320, 820, 440, { r: 4 });
  setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft;
  wrapText(ctx, 'FLORIDA · LITIGATION INVESTMENT SAFEGUARDS AND TRANSPARENCY ACT', 740, 22, 600).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, 180, 362 + li * 24));
  setFont(ctx, 22, 500, MONO); ctx.fillStyle = PALETTE.paperInkSoft;
  wrapText(ctx, `§ ${s.cap ?? '69.105'}(2) · 2026-session filing — provisions described, not asserted as enacted`, 740, 22, 500, MONO).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, 180, 414 + li * 26));
  const cap = si(g, 2);
  if (cap > 0) { extrude(ctx, 'FUNDER  ≤  PLAINTIFF\'S NET', 560, 548, 56, { depth: 5, align: 'center', face: PALETTE.brassDeep, side: '#5A3F1E', alpha: cap }); note(ctx, 'total recovery cannot exceed the plaintiff\'s net recovery after attorney fees and costs', 180, 604, { alpha: cap, color: PALETTE.paperInk, size: 24, maxW: 760 }); }
  const no = si(g, 3);
  if (no > 0) { ctx.fillStyle = rgba(PALETTE.paperInk, 0.08); ctx.fillRect(180, 650, 760, 60); setFont(ctx, 26, 700, FONT_UI); ctx.fillStyle = W; ctx.fillText('NO ASSIGNMENT · NO SECURITIZATION', 200, 690); ctx.strokeStyle = W; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(190, 680); ctx.lineTo(190 + 560 * no, 680); ctx.stroke(); }
  ctx.restore();
  const others: Array<[string, string, string]> = [['GEORGIA SB 69', 'registration', 'bars foreign-affiliated funders'], ['OHIO HB 105', 'registration', 'post-case disclosure'], ['N. CAROLINA HB 315', 'bans outcome-based', 'funding of lawsuit costs']];
  // sweep fix: 740 wide rode the end-of-beat truck 15px past the right bound — 700 keeps the cards ≥ 25px inside it
  others.forEach((o, i) => { const a = si(g, 4) * easeOutCubic(clamp01((g.sentenceOnsetT - i * 400) / 500)); if (a <= 0) return; const y = 320 + i * 130; ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0); paper(ctx, 1030, y, 700, 110, { r: 4 }); setFont(ctx, 34, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk; ctx.fillText(o[0], 1060, y + 48); setFont(ctx, 24, 600, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(`${o[1]} · ${o[2]}`, 1060, y + 86); ctx.restore(); });
  tagAt(ctx, 'HIGH-RISK, MODEST-RECOVERY CASES BECOME UNFUNDABLE', 1030, 740, si(g, 5), 'down', 22);
  tagAt(ctx, 'THE EXIT DOOR CLOSES — THE CONTRACT CANNOT BE SOLD', 1030, 180, si(g, 6), 'gold', 22);
  src(g, 0.7);
}

// ── consolidation — fewer, larger managers ────────────────────────────────
export function consolidationScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g, { tone: 'gold' });
  title(g, 'The second-order effect', 'Fewer, larger managers. More concentrated capital.');
  const wave = si(g, 1);
  // many small dots → compliance cost wave → fewer, larger
  for (let i = 0; i < 60; i++) { const x = 200 + (i % 15) * 100, y = 340 + Math.floor(i / 15) * 90; const k = hash01(i * 3.7); const big = wave > 0 && k > 0.6; const alive = wave > 0 ? (k > 0.35 ? 1 : 1 - wave) : 1; if (alive <= 0) continue; ctx.fillStyle = big ? PALETTE.goldDisplay : rgba(S, 0.75 * alive); ctx.beginPath(); ctx.arc(x, y, big ? 14 + 10 * wave : 7, 0, Math.PI * 2); ctx.fill(); }
  // v2 contact verb: the hand arrives on "fewer, larger managers" and taps the consolidated dots
  presenterTapsAt(g, { target: { x: 1326, y: 512 }, side: 'right', rig: 1.45, gap: 170, onWord: 3, alpha: wave });
  if (wave > 0) { ctx.fillStyle = rgba(D, 0.7 * wave); ctx.fillRect(200, 320, 1400 * wave, 6); setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = D; ctx.fillText('COMPLIANCE COST — FALLS HARDEST ON SMALL FUNDERS', 200, 308); }
  // F-39: the key to the field — keyed to the wave, because only once it lands do dots leave and others grow (ends x≈1420, clear of the presenter's band)
  legendRow(ctx, 860, 308, [[rgba(S, 0.75), 'small funder'], [rgba(S, 0.3), 'leaves the field'], [PALETTE.goldDisplay, 'larger manager']], wave);
  const cut = si(g, 3);
  tagAt(ctx, 'A NARROWER FIELD OF MANAGERS — A COST TO YOU', 200, 660, cut, 'down', 22);
  tagAt(ctx, 'LEGITIMIZES THE ASSET CLASS — UNLOCKS LARGER INSTITUTIONAL POOLS', 200, 716, si(g, 4), 'up', 22);
  src(g);
}

// ── counts — THE CASE AGAINST, five counts held on screen ────────────────
export function countsScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { stage: true, tone: 'down' });
  presenter(g, { x: 420, rig: 1.9, gesture: 'cross', entrance: 'walk', seed: 2, halo: 0.7 });
  const n = Number(s.n ?? 1), notes = (s.notes as string[]) ?? [];
  const x = 760, y = 150, w = 960, h = 600;   // sweep fix: 1010 wide rode the chapter-5 hero truck 35px past the right bound on count 1/3/5
  const a = T(t, 100, 500);
  ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 60, 0);
  paper(ctx, x, y, w, h, { r: 4, sheen: 1 });
  setFontTracked(ctx, 22, 600, 0.26); ctx.fillStyle = W; ctx.fillText('THE CASE AGAINST', x + 60, y + 62);
  extrude(ctx, ['I', 'II', 'III', 'IV', 'V'][n - 1] ?? 'I', x + w - 110, y + 110, 72, { depth: 5, align: 'center', face: PALETTE.brassDeep, side: '#5A3F1E' });
  setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(`COUNT ${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][n - 1] ?? 'ONE'} OF FIVE`, x + 60, y + 104);
  setFont(ctx, 56, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.paperInk;
  const titleLines = wrapText(ctx, String(s.title ?? ''), w - 140, 56, 700, FONT_DISPLAY).slice(0, 2);
  titleLines.forEach((ln, i) => ctx.fillText(ln, x + 60, y + 170 + i * 60));
  ctx.fillStyle = W; ctx.fillRect(x + 60, y + 170 + titleLines.length * 60 + 4, 200, 4);
  notes.forEach((nt, i) => { const na = easeOutCubic(clamp01((t - 700 - i * 500) / 600)); if (na <= 0) return; ctx.save(); ctx.globalAlpha = na; ctx.translate((1 - na) * 24, 0); bullet(ctx, nt, x + 60, y + 330 + i * 66, { maxW: w - 140, size: 28, alpha: 1 }); ctx.restore(); });
  for (let i = 1; i <= 5; i++) { ctx.fillStyle = i <= n ? W : rgba(PALETTE.paperInk, 0.25); ctx.beginPath(); ctx.arc(x + 60 + (i - 1) * 30, y + h - 36, i === n ? 9 : 6, 0, Math.PI * 2); ctx.fill(); }
  paperSheen(ctx, x, y, w, h, t, 300, 800, 0.3);
  ctx.restore();
  declareOnScreenHeadline(String(s.title ?? ''));
  registerRect('counts-sheet', x, y, w, h);
  src(g, 0.8);
}

// ── survives — what survives the case against ────────────────────────────
export function survivesScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g, { tone: 'up' });
  title(g, 'The answer', 'That is the case against. Here is what survives it.');
  const items: Array<[string, string, 'up' | 'gold' | 'neutral' | 'down', string]> = [
    ['Courts run through crashes', 'the binary engine really is uncorrelated at the verdict level', 'up', 'VERDICT'],
    ['JPI fixes a date certain', 'an open-ended wait becomes a bounded one — 19% of 2024 commitments already carried insurance', 'gold', 'JPI'],
    ['Calibrated marks, accepted', 'Burford\'s methodology accepted by its auditors and the SEC staff — opacity engineered down, not up', 'neutral', 'MARKS'],
    ['The solo finding', 'investors who resolved the information problem themselves outperformed', 'up', 'SOLO'],
  ];
  items.forEach((it, i) => {
    const a = si(g, 1) * easeOutCubic(clamp01((g.sentenceOnsetT - i * 1100) / 600));
    if (a <= 0) return;
    const y = 330 + i * 100;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0);
    paper(ctx, 150, y, 1620, 84, { r: 4 });
    seal(ctx, 210, y + 42, 28, { glyph: '✓', color: it[2] === 'up' ? PALETTE.brassDeep : PALETTE.brassDeep });
    setFont(ctx, 34, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk; ctx.fillText(it[0], 260, y + 50);
    setFont(ctx, 24, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(it[1], 640, y + 48);
    ctx.restore();
  });
  tagAt(ctx, 'THE EDGE CAN BE EARNED — IT CANNOT BE BOUGHT OFF A PITCH DECK', 150, 236, si(g, 4), 'gold', 24);   // below the headline row
  src(g);
}

// ── narrowVerdict — the verdict is narrower than either side's marketing ──
export function narrowVerdictScene(g: SceneCtx): void {
  const { ctx, t } = g;
  room(g);
  title(g, 'The narrow verdict', 'Narrower than either side\'s marketing.');
  const rows: Array<[string, string, 'up' | 'down' | 'neutral' | 'gold', string]> = [
    ['UNCORRELATED', 'at the verdict', 'up', ''],
    ['PARTIALLY CORRELATED', 'at the collection — and at the mark', 'down', ''],
    ['STRUCTURALLY ADVERSE-SELECTED', 'at the deal flow', 'down', ''],
    ['POLITICALLY REFLEXIVE', 'at the rules', 'gold', ''],
  ];
  rows.forEach((r, i) => {
    const a = T(t, 300 + i * 220);
    if (a <= 0) return;
    const y = 330 + i * 90;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0);
    paper(ctx, 150, y, 1620, 72, { r: 4 });
    ctx.fillStyle = r[2] === 'up' ? U : r[2] === 'down' ? D : PALETTE.goldDisplay; ctx.fillRect(150, y, 8, 72);
    setFontTracked(ctx, 30, 700, 0.08); ctx.fillStyle = PALETTE.paperInk; ctx.fillText(r[0], 190, y + 48);
    setFontItalic(ctx, 32, 700); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(r[1], 760, y + 48);
    ctx.restore();
  });
  const way = si(g, 5);
  if (way > 0) { ctx.save(); ctx.globalAlpha = way; ctx.translate(0, (1 - way) * 20); panel(ctx, 150, 700, 1620, 70, undefined); setFont(ctx, 30, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.fillText('The only rational way in: an allocator with a verification protocol — not a believer with a wire transfer.', 180, 745); ctx.restore(); }
  tagAt(ctx, 'SHORTER THAN YOU THINK', 1800 - chipWidth(ctx, 'SHORTER THAN YOU THINK', { size: 22, iconDot: true }), 180, si(g, 6), 'gold', 22);
  src(g);
}

// ── protocol — the allocator's protocol builds line by line ───────────────
export function protocolScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { tone: 'up' });
  const step = Number(s.step ?? 1);
  title(g, 'The allocator\'s protocol', ['Refuse the stated IRR.', 'Underwrite the building.', 'Read the three clauses.'][step - 1] ?? 'The protocol.');
  if (s.doors) {
    (['LP INTEREST · A DEDICATED FUND', 'A DIRECT CASE POSITION', 'THE NASCENT SECONDARY MARKET']).forEach((d, i) => { const a = T(t, 200 + i * 200); if (a <= 0) return; paper(ctx, 150 + i * 560, 250, 520, 64, { r: 4, alpha: a }); setFontTracked(ctx, 22, 600, 0.14); ctx.fillStyle = PALETTE.paperInk; ctx.fillText(d, 180 + i * 560, 290); });
  }
  const rows: Record<number, Array<[string, string, string]>> = {
    1: [
      ['DO NOT ACCEPT A STATED IRR', 'reconstruct performance from audited financials', '1'],
      ['NET IRR — after fees and carry', 'the only number that describes what investors actually earned', '2'],
      ['DPI — distributions to paid-in capital', 'paper gains do not pay capital calls', '3'],
      ['PME — the Kaplan-Schoar method', 'did the manager beat a passive index you could have bought without the lockup?', '4'],
    ],
    2: [
      ['THE ILPA QUESTIONNAIRE — 21 SECTIONS', 'administration · custody · compliance · cybersecurity · governance — a veto, not a score', '1'],
      ['INDEPENDENT ADMINISTRATOR AND AUDITOR', 'collateral in segregated accounts at a reputable custodian · PCAOB-registered auditor', '2'],
      ['FORM ADV · BROKERCHECK · SANCTIONS LIST', 'pull them; check them', '3'],
      ['UNDERWRITE THE BUILDING THE CASES LIVE IN', 'the investor who skips this loses money to a bad envelope, not a bad verdict', '4'],
    ],
    3: [
      ['KEY PERSON — ANY SINGLE PARTNER BELOW 80% OF TIME', 'a weak version waits for three rooms to burn', '1'],
      ['CLAWBACK — EXCESS CARRY RETURNS TO YOU', 'early wins followed by losses', '2'],
      ['STRIKE THE TAX-HAIRCUT REDUCTION', 'wherever it appears', '3'],
      ['THE REFERENCE CALL — WOULD YOU COMMIT AGAIN?', 'existing investors, no manager on the line: the answer, and the pause before it', '4'],
    ],
  };
  const list = rows[step] ?? rows[1];
  list.forEach((r, i) => {
    const a = easeOutCubic(clamp01((t - 600 - i * 800) / 600));
    if (a <= 0) return;
    const y = 360 + i * 94;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 40, 0);
    paper(ctx, 150, y, 1620, 84, { r: 4 });
    seal(ctx, 210, y + 42, 28, { glyph: r[2], color: PALETTE.brassDeep });
    setFont(ctx, 30, 700, FONT_UI); ctx.fillStyle = PALETTE.paperInk; ctx.fillText(r[0], 260, y + 44);
    setFont(ctx, 24, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft; ctx.fillText(r[1], 260, y + 76);
    ctx.restore();
    registerRect(`proto-${i}`, 150, y, 1620, 84);
  });
  if (step === 1) tagAt(ctx, 'GROSS > 20% WITH DPI < 1.0× — THE TRACK RECORD IS STILL A HYPOTHESIS', 150, 734, si(g, 5), 'down', 22);   // clear of the caption's clearance band
  if (step === 3) tagAt(ctx, 'THE HIGHEST-SIGNAL STEP, AND THE CHEAPEST', 1800 - chipWidth(ctx, 'THE HIGHEST-SIGNAL STEP, AND THE CHEAPEST', { size: 22, iconDot: true }), 180, si(g, 4), 'gold', 22);
  src(g, 0.8);
}

// ── twoRiskGrid — THE ARTIFACT ────────────────────────────────────────────
export function twoRiskGridScene(g: SceneCtx): void {
  const { ctx, t, s } = g;
  room(g, { stage: false, plate: true, tone: 'gold' });
  const x = 240, y = 160, w = 1440, h = 630;
  const a = T(t, 200, 700);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30 + 60 * (1 - a));
  paper(ctx, x, y, w, h, { r: 4, sheen: 1 });
  setFontTracked(ctx, 22, 600, 0.26); ctx.fillStyle = PALETTE.paperInk;
  ctx.fillText('THE TWO-RISK GRID', x + 60, y + 58);
  setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft; ctx.textAlign = 'right';
  ctx.fillText('place any deal you have been offered · structure · number · walk-away', x + w - 60, y + 58); ctx.textAlign = 'left';
  // axes
  const gx = x + 310, gy = y + 100, gw = w - 370, gh = h - 160;
  const ax = T(t, 500, 900);
  ctx.fillStyle = rgba(PALETTE.paperInk, 0.6);
  ctx.fillRect(gx, gy + gh / 2, gw * ax, 2); ctx.fillRect(gx + gw / 2, gy, 2, gh * ax);
  ctx.globalAlpha = ax;
  setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('POOLED ACROSS MANY CASES', gx, gy - 12); ctx.textAlign = 'right'; ctx.fillText('RIDES ON A SINGLE VERDICT', gx + gw, gy - 12); ctx.textAlign = 'left';
  ctx.textAlign = 'right'; ctx.fillText('BOUNDED · a date certain', gx - 18, gy + 30); ctx.fillText('OPEN-ENDED · no date', gx - 18, gy + gh - 4); ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  // the quadrants
  const quads: Array<[string, string, string, string, 'up' | 'down' | 'gold' | 'neutral', number]> = [
    ['THE CREDIT LANE', 'diversified lending to law firms', 'DEMAND: the net IRR and the distributions', 'WALK AWAY: gross-only marketing', 'up', 0],
    ['THE FLAGSHIP FUND', 'pooled, open-ended', 'DEMAND: the calibration policy behind the marks · a real key-person trigger', 'WALK AWAY: values that accrete with the clock', 'gold', 1],
    ['THE INSURED POSITION', 'single case · JPI with a date certain · capital staged against milestones', 'DEMAND: the date and the insurer\'s name', 'WALK AWAY: no date, no insurer — you own the tail', 'neutral', 2],
    ['THE $18B QUADRANT', 'single case · open-ended — where the $18B judgment lived', 'DEMAND: the hundred-thousand-dollar look', 'WALK AWAY: can\'t fund the look → can\'t hold it', 'down', 3],
  ];
  const order = [0, 1, 2, 3]; // spoken order: pooled-bounded, pooled-open, single-bounded, single-open
  quads.forEach((q) => {
    const col = q[5] % 2, row = q[5] < 2 ? 0 : 1;
    const qx = gx + col * (gw / 2) + 16, qy = gy + row * (gh / 2) + 16, qw = gw / 2 - 32, qh = gh / 2 - 32;
    const lit = s.fill || s.hold ? si(g, q[5] + 1) : 0;
    const base = T(t, 900 + q[5] * 160);
    ctx.save(); ctx.globalAlpha = base;
    ctx.fillStyle = lit > 0 ? rgba(q[4] === 'up' ? U : q[4] === 'down' ? D : q[4] === 'neutral' ? S : PALETTE.brassDeep, 0.1 * lit + 0.03) : rgba(PALETTE.paperInk, 0.03);
    ctx.fillRect(qx, qy, qw, qh);
    ctx.strokeStyle = rgba(PALETTE.brassDeep, 0.5); ctx.lineWidth = 2; ctx.strokeRect(qx, qy, qw, qh);
    setFontTracked(ctx, 22, 600, 0.16); ctx.fillStyle = q[4] === 'up' ? '#2E7D6B' : q[4] === 'down' ? W : q[4] === 'neutral' ? '#2D5F79' : PALETTE.brassDeep; ctx.fillText(q[0], qx + 20, qy + 30);
    setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.paperInkSoft;
    wrapText(ctx, q[1], qw - 40, 22, 500).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, qx + 20, qy + 56 + i * 24));
    setFont(ctx, 22, 600, FONT_UI); ctx.fillStyle = PALETTE.paperInk;
    wrapText(ctx, q[2], qw - 40, 22, 600).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, qx + 20, qy + 108 + i * 25));
    setFont(ctx, 22, 600, FONT_UI); ctx.fillStyle = W;
    wrapText(ctx, q[3], qw - 40, 22, 600).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, qx + 20, qy + 166 + i * 25));
    if (lit > 0) { ctx.globalAlpha = base * lit; ctx.fillStyle = q[4] === 'up' ? U : q[4] === 'down' ? D : q[4] === 'neutral' ? S : PALETTE.brass; ctx.fillRect(qx, qy, qw, 6); }
    ctx.restore();
    registerRect(`quad-${q[5]}`, qx, qy, qw, qh);
  });
  // the save trigger — positioned, never commanded
  const hold = s.hold ? T(t, 300) : 0;
  if (hold > 0) {
    seal(ctx, x + w - 64, y + h + 8, 52 * hold, { glyph: '§' });
    setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = PALETTE.brassDeep; ctx.globalAlpha = hold; ctx.fillText('PRINTABLE · ONE PAGE · IN THE DESCRIPTION', x + 60, y + h - 36);
    paperSheen(ctx, x, y, w, h, t, 600, 1000, 0.3);
  }
  ctx.restore();
  declareOnScreenHeadline('The Two-Risk Grid');
  src(g, 0.75);
}

void chip; void land; void sidePresenter; void X_LEFT; void inkStroke; void mixHex; void ledgerRow; void headline; void easeInOutSine; void inkBleed; void shockwave;
