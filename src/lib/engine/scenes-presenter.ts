/**
 * Presenter scenes: the editorial host beat, the two court-filing cards of the
 * cold open, the closing questions and the end screen.
 */
import { SceneCtx } from './scene-context';
import { PALETTE, rgba, setFont, setFontTracked, setFontItalic, FONT_DISPLAY, FONT_UI, FONT_MONO, paper, seal, stamp, mixHex, roundRect, softShadow } from './theme';
import { clamp01, easeOutCubic, easeInOutSine } from './easing';
import { room, presenter, title, land, stg, src, bullet, tag, GROUND, X_LEFT, RIG_MAIN } from './scenes-common';
import { wrapText, sourceTag } from './charts';
import { extrude, paperSheen, lightVignette, shockwave } from './effects';
import { registerRect } from './collision';
import { drawStageWorld } from './stage';

/** host — the presenter with a headline column (the editorial beat). */
export function hostScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  room(g, { stage: true });
  const gesture = (s.gesture as string) ?? 'present';
  presenter(g, { gesture, entrance: (s.entrance as 'walk' | 'none') ?? 'walk' });
  const x = 860;
  setFontTracked(ctx, 26, 600, 0.16);
  ctx.fillStyle = PALETTE.goldInk;
  ctx.globalAlpha = land(t, 700);
  ctx.fillText(String(s.kicker ?? '').toUpperCase(), x, 236);
  ctx.globalAlpha = 1;
  const lines = String(s.headline ?? '').split('\n');
  let yy = 318;
  const a = land(t, 820);
  setFont(ctx, 64, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  lines.forEach((ln, i) => {
    ctx.save(); ctx.globalAlpha = land(t, 820 + i * 120); ctx.translate(0, (1 - a) * 24);
    ctx.fillText(ln, x, yy + i * 78);
    ctx.restore();
  });
  yy += lines.length * 78 + 6;
  ctx.globalAlpha = land(t, 1100);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(x, yy, 220, 3);
  if (s.sub) {
    const sa = land(t, 1200);
    ctx.save(); ctx.globalAlpha = sa; ctx.translate(0, (1 - sa) * 14);
    setFont(ctx, 32, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, String(s.sub), 820, 32, 500).slice(0, 3).forEach((ln, i) => ctx.fillText(ln, x, yy + 54 + i * 42));
    ctx.restore();
  }
  const items = s.items as string[] | undefined;
  if (items) {
    items.forEach((it, i) => { const la = land(t, 1500 + i * 260); if (la > 0) bullet(ctx, it, x, yy + 170 + i * 52, { alpha: la }); });
  }
  ctx.globalAlpha = 1;
  // the headline block's box is sized by its widest line (never a fixed 900 px): it is a guard plate, so it must
  // contain every headline line, and no wider — the late-beat camera truck is ±~160 px
  ctx.save();
  setFont(ctx, 64, 700, FONT_DISPLAY);
  let blockW = Math.max(800, ...lines.map((ln) => ctx.measureText(ln).width));   // the headline lines, in their own font
  if (s.sub) for (const ln of wrapText(ctx, String(s.sub), 820, 32, 500)) blockW = Math.max(blockW, ctx.measureText(ln).width);   // the sub lines
  ctx.restore();
  registerRect('host-headline', x, 200, blockW + 16, yy - 200 + 60);
  src(g);
}

/** filingCards — two plain title cards set like court filings (the cold open). */
export function filingCardsScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  const cards = (g.s.cards as string[]) ?? [];
  room(g, { stage: true, plate: false });
  const specs = [
    { x: 190, y: 250, w: 660, h: 380, rot: -0.02, head: 'THE PLAINTIFF' },
    { x: 880, y: 290, w: 680, h: 380, rot: 0.018, head: 'THE INVESTOR' },
  ];
  cards.forEach((text, i) => {
    const appear = i === 0 ? 150 : (g.sentenceIndex >= 1 ? g.sentenceOnsetT : -1);
    if (appear < 0) return;
    const p = easeOutCubic(clamp01((t - appear) / 620));
    const sp = specs[i];
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(sp.x + sp.w / 2, sp.y + sp.h / 2 + (1 - p) * 90);
    ctx.rotate(sp.rot + (1 - p) * 0.05);
    ctx.translate(-(sp.x + sp.w / 2), -(sp.y + sp.h / 2));
    paper(ctx, sp.x, sp.y, sp.w, sp.h, { r: 3, sheen: 0.7 });
    setFontTracked(ctx, 22, 600, 0.24);
    ctx.fillStyle = PALETTE.paperInkSoft;
    ctx.fillText(`FILING · ${String(i + 1).padStart(2, '0')} · ${sp.head}`, sp.x + 48, sp.y + 62);
    ctx.fillStyle = rgba(PALETTE.paperInk, 0.35);
    ctx.fillRect(sp.x + 48, sp.y + 80, sp.w - 96, 2);
    setFont(ctx, 58, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.paperInk;
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (ctx.measureText(nx).width > sp.w - 120 && cur) { lines.push(cur); cur = w; } else cur = nx; }
    if (cur) lines.push(cur);
    lines.forEach((ln, li) => ctx.fillText(ln, sp.x + 48, sp.y + 190 + li * 66));
    setFont(ctx, 20, 500, FONT_MONO);
    ctx.fillStyle = PALETTE.paperInkSoft;
    wrapText(ctx, 'BURFORD–SYSCO · HARVARD NEGOTIATION LAW REVIEW (2020)', sp.w - 120, 20, 500, FONT_MONO).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, sp.x + 48, sp.y + sp.h - 64 + li * 26));
    ctx.restore();
    // FILED stamp slams in
    const st = t - appear - 520;
    if (st >= 0) {
      const k = Math.min(1, st / 120);
      const sc = 1.6 - 0.6 * easeOutCubic(k);
      ctx.save();
      ctx.translate(sp.x + sp.w - 118, sp.y + 38); ctx.scale(sc, sc); ctx.rotate(-0.14);
      stamp(ctx, 'FILED', 0, 0, { size: 40, rot: 0, color: PALETTE.wax, alpha: 0.9 * k });
      ctx.restore();
      if (st < 300) shockwave(ctx, sp.x + sp.w - 118, sp.y + 38, st, 0, 300, 0.4, PALETTE.wax);
    }
    paperSheen(ctx, sp.x, sp.y, sp.w, sp.h, t, appear + 300, 800, 0.35);
    registerRect(`filing-${i}`, sp.x, sp.y, sp.w, sp.h);
  });
  if (cards.length === 0) { setFont(ctx, 40, 600, FONT_UI); ctx.fillStyle = PALETTE.ink; ctx.fillText('The filings', 860, 520); }
  src(g, 0.8);
}

/** commentPrompt — the two closing questions, as docket items on a sheet. */
export function commentPromptScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  room(g, { stage: true });
  presenter(g, { x: 400, rig: 2.0, gesture: 'palms', entrance: 'walk' });
  title(g, 'Before you go', 'Two questions. Answerable only by you.', { x: 760, y: 150, size: 54, maxW: 1040 });
  const sheet = { x: 760, y: 330, w: 1040, h: 420 };
  const a = land(t, 500);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30);
  paper(ctx, sheet.x, sheet.y, sheet.w, sheet.h, { r: 4 });
  const q = (i: number, label: string, text: string, sub: string, appear: number): void => {
    const la = land(t, appear);
    if (la <= 0) return;
    ctx.save(); ctx.globalAlpha = la; ctx.translate((1 - la) * 40, 0);
    const y = sheet.y + 70 + i * 180;
    seal(ctx, sheet.x + 70, y + 10, 30, { glyph: String(i + 1), color: i === 0 ? PALETTE.wax : PALETTE.brassDeep });
    setFont(ctx, 34, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText(text, sheet.x + 130, y + 10);
    setFont(ctx, 26, 500, FONT_UI);
    ctx.fillStyle = PALETTE.paperInkSoft;
    wrapText(ctx, sub, sheet.w - 180, 26, 500).slice(0, 2).forEach((ln, li) => ctx.fillText(ln, sheet.x + 130, y + 48 + li * 32));
    setFontTracked(ctx, 20, 600, 0.2);
    ctx.fillStyle = PALETTE.brassDeep;
    ctx.fillText(label, sheet.x + 130, y - 36);
    ctx.restore();
    registerRect(`q${i}`, sheet.x + 40, y - 60, sheet.w - 80, 160);
  };
  const at = (idx: number): number => (g.sentenceIndex >= idx ? g.sentenceOnsetT : -1);
  q(0, 'THE TRADE-OFF', String(s.q1 ?? ''), String(s.q1sub ?? ''), 700);
  q(1, 'YOUR OWN DOCUMENTS', String(s.q2 ?? ''), String(s.q2sub ?? ''), at(2) < 0 ? -1 : 300 + at(2));
  // the comment chip — positioned, never commanded
  const ca = at(3) < 0 ? 0 : land(t, 200 + at(3));
  if (ca > 0) { ctx.globalAlpha = ca; tag(ctx, 'Name it in the comments', sheet.x + 130, sheet.y + sheet.h - 82, 'gold', { onPaper: true, size: 28 }); }
  ctx.restore();
  src(g, 0.7);
}

/** endScreen — the channel plate: brand, next, the grid, the farewell. */
export function endScreenScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  paintEndRoom(ctx, W, H, t);
  const a = easeOutCubic(clamp01(t / 900));
  ctx.save(); ctx.globalAlpha = a;
  // brand
  extrude(ctx, '§', W / 2 - 10, 300 + (1 - a) * 30, 240, { depth: 12, face: PALETTE.goldDisplay, side: PALETTE.brassDeep, tilt: 0.5 });
  setFont(ctx, 84, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(g.channelName, W / 2, 440);
  setFontTracked(ctx, 24, 600, 0.22);
  ctx.fillStyle = PALETTE.goldInk;
  ctx.fillText('HOW TO UNDERWRITE A LAWSUIT', W / 2, 486);
  ctx.textAlign = 'left';
  ctx.restore();
  // next card
  const nx = 520, ny = 560, nw = 760, nh = 150;
  ctx.save(); ctx.globalAlpha = land(t, 600);
  paper(ctx, nx, ny, nw, nh, { r: 6 });
  setFontTracked(ctx, 20, 600, 0.22);
  ctx.fillStyle = PALETTE.wax;
  ctx.fillText('WATCH NEXT', nx + 40, ny + 46);
  setFont(ctx, 40, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.paperInk;
  ctx.fillText(g.nextVideoTitle || 'The next episode', nx + 40, ny + 100);
  ctx.restore();
  // F-51 — the SUBSCRIBE pill. The slot under the card is taken by the Two-Risk Grid line (y≈760) and
  // the caption band starts at y≈752, so the pill sits in the free left column, level with the card.
  const subA = land(t, 1100);
  if (subA > 0) subscribePill(ctx, nx - 370, ny + nh / 2, t, subA);
  ctx.save(); ctx.globalAlpha = land(t, 900);
  setFont(ctx, 26, 500, FONT_UI);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('The Two-Risk Grid — printable, one page — is linked in the description.', nx, ny + nh + 50);
  setFont(ctx, 22, 500, FONT_MONO);
  ctx.fillStyle = rgba(PALETTE.inkFaint, 0.9);
  ctx.fillText('Educational content only — not investment, legal or tax advice.', nx, H - 60);
  ctx.restore();
  presenter(g, { x: 1500, rig: 2.0, gesture: 'wave', entrance: 'fade', seed: 1, halo: 0.6 });
  void lightVignette; void setFontItalic; void easeInOutSine; void stg; void sourceTag; void X_LEFT; void RIG_MAIN; void GROUND; void mixHex;
}

function paintEndRoom(ctx: CanvasRenderingContext2D, W: number, H: number, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mixHex(PALETTE.bgTop, '#000000', 0.15));
  g.addColorStop(1, mixHex(PALETTE.bgBottom, PALETTE.bgTop, 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  drawStageWorld(ctx, W, H, t, null, 'gold');
  const lamp = ctx.createRadialGradient(W * 0.5, H * 0.3, 0, W * 0.5, H * 0.3, W * 0.55);
  lamp.addColorStop(0, rgba(PALETTE.lamp, 0.14)); lamp.addColorStop(1, rgba(PALETTE.lamp, 0));
  ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);
}

// ── F-51: the SUBSCRIBE pill — a brass button with a bell, breathing slowly ────────────────────
const SUBSCRIBE_PILL = { w: 300, h: 60, periodMs: 2400, breath: 0.06 };

/** A bell drawn as shapes (dome, flaring flanks, lip, clapper) — never an emoji glyph. */
function drawBell(ctx: CanvasRenderingContext2D, cx: number, cy: number, ink: string): void {
  ctx.save();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(cx - 3.4, cy - 10);
  ctx.bezierCurveTo(cx - 3.4, cy - 13.6, cx + 3.4, cy - 13.6, cx + 3.4, cy - 10);   // the dome
  ctx.bezierCurveTo(cx + 4.0, cy - 4.0, cx + 7.0, cy - 0.5, cx + 10.0, cy + 4.0);    // the right flank flares to the lip
  ctx.lineTo(cx - 10.0, cy + 4.0);
  ctx.bezierCurveTo(cx - 7.0, cy - 0.5, cx - 4.0, cy - 4.0, cx - 3.4, cy - 10);     // the left flank
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, cx - 11.5, cy + 3.2, 23, 3.4, 1.7);                                // the lip
  ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy + 9.8, 2.7, 0, Math.PI * 2); ctx.fill();           // the clapper
  ctx.restore();
}

/**
 * Draws the pill with its left edge at `x`, vertically centred on `cy`. It breathes between
 * 1.00× and 1.06× about its own centre on a 2.4 s period (a pure function of `t`, so a scrub
 * is frame-exact), carries a layered soft shadow, and registers its plate with the guard —
 * the 'SUBSCRIBE' label is captured by the automatic text capture like every other word.
 */
function subscribePill(ctx: CanvasRenderingContext2D, x: number, cy: number, t: number, alpha: number): void {
  const { w, h, periodMs, breath } = SUBSCRIBE_PILL;
  const breathe = 1 + breath * 0.5 * (1 - Math.cos((t / periodMs) * Math.PI * 2));
  const s = breathe * (0.94 + 0.06 * alpha);
  const cx = x + w / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy + (1 - alpha) * 12);
  ctx.scale(s, s);
  const hw = w / 2, hh = h / 2;
  softShadow(ctx, -hw, -hh, w, h, hh, 1.15, 0, 7);                 // a soft drop shadow, offset straight down
  const body = ctx.createLinearGradient(0, -hh, 0, hh);            // brass: lit from the lamp above, deeper at the foot
  body.addColorStop(0, mixHex(PALETTE.goldDisplay, '#FFFFFF', 0.16));
  body.addColorStop(0.5, PALETTE.goldDisplay);
  body.addColorStop(1, mixHex(PALETTE.goldDisplay, PALETTE.brassDeep, 0.32));
  ctx.fillStyle = body;
  roundRect(ctx, -hw, -hh, w, h, hh);
  ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(PALETTE.brassDeep, 0.6);
  ctx.stroke();
  const sheen = ctx.createLinearGradient(0, -hh + 2, 0, 2);        // the top-half specular
  sheen.addColorStop(0, rgba('#FFFFFF', 0.3)); sheen.addColorStop(1, rgba('#FFFFFF', 0));
  ctx.fillStyle = sheen;
  roundRect(ctx, -hw + 3, -hh + 3, w - 6, hh - 3, (hh - 3) / 2);
  ctx.fill();
  // bell + label, centred as one group
  const ink = PALETTE.paperInk;
  setFontTracked(ctx, 26, 600, 0.14);
  const tw = ctx.measureText('SUBSCRIBE').width;
  const bellW = 22, gap = 12;
  const x0 = -(bellW + gap + tw) / 2;
  drawBell(ctx, x0 + bellW / 2, -2, ink);
  ctx.fillStyle = ink;
  ctx.fillText('SUBSCRIBE', x0 + bellW + gap, 9);                  // alphabetic baseline ≈ optical centre for 26 px caps
  ctx.restore();
  registerRect('subscribe-pill', cx - (hw + 6) * s, cy + (1 - alpha) * 12 - (hh + 6) * s, (w + 12) * s, (h + 12) * s);
}
