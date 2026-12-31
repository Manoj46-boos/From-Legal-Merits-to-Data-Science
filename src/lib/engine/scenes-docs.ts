/**
 * Document scenes — the Chambers' hero material is paper:
 *   termSheet   — the cold-open contract with the consent clause highlighted
 *   standoff    — the alignment: plaintiff wants out, the money wants in deeper
 *   stringsBoard— the running "file that under strings" docket board
 *   billPage    — S.3826 / H.R.2675 as a bill page, lines lit as they are read
 *   sealCrack   — the $18B judgment whose court seal cracks (the reversal)
 *   threeThings — structure · calendar · verification
 */
import { SceneCtx, declareOnScreenHeadline } from './scene-context';
import { PALETTE, rgba, setFont, setFontTracked, setFontItalic, FONT_DISPLAY, FONT_UI, FONT_MONO, paper, seal, stamp, mixHex, inkStroke, roundRect } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, hash01 } from './easing';
import { room, land, src, tag, presenter, bullet, title, X_LEFT } from './scenes-common';
import { wrapText, arrow, headline, billLine } from './charts';
import { paperSheen, extrude, inkBleed, shockwave, lensStreak, glassShine, dustMotes } from './effects';
import { registerRect } from './collision';
import { drawStageWorld } from './stage';

const MONO = FONT_MONO;
const h0 = (): number => 480;

function sheetPerspective(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tilt = -0.012, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(tilt);
  ctx.translate(-(x + w / 2), -(y + h / 2));
  paper(ctx, x, y, w, h, { r: 3, sheen: 1 });
  ctx.restore();
}

// ── termSheet ───────────────────────────────────────────────────────────────
const CLAUSES = [
  ['1', 'COMMITMENT', 'Funder funds litigation expenses up to $140,000,000.'],
  ['2', 'RECOVERY', 'Funder receives a multiple of funded capital from any recovery.'],
  ['3', 'NON-RECOURSE', 'No claim against Claimant beyond the proceeds.'],
  ['4', 'SETTLEMENT', 'No settlement without the Funder\'s prior written consent.'],
  ['5', 'DURATION', 'Continues until final resolution, judgment or settlement.'],
  ['6', 'ASSIGNMENT', 'Assignable only with both parties\' consent.'],
];

export function termSheetScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  const ret = s.mode === 'return';
  room(g, { stage: true, plate: false, rays: true });
  // the counsel reads the sheet — the 3D presenter stands at the left, the page at the right
  presenter(g, { x: 265, rig: 1.6, pose: 'read', gesture: 'read', entrance: 'fade', faceDir: 'right', seed: 3, halo: 0.5 });
  const sh = { x: 520, y: 150, w: 1320, h: 620 };
  // the page LANDS — drops from above with a settle, the shadow arriving first
  const drop = easeOutCubic(clamp01(t / 620));
  const settle = Math.sin(clamp01((t - 620) / 360) * Math.PI) * 0.006;
  const a = clamp01(t / 220);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(sh.x + sh.w / 2, sh.y + sh.h / 2 + (1 - drop) * -90);
  ctx.rotate((1 - drop) * 0.03 + settle);
  ctx.scale(1.03 - 0.03 * drop, 1.03 - 0.03 * drop);
  ctx.translate(-(sh.x + sh.w / 2), -(sh.y + sh.h / 2));
  ctx.fillStyle = rgba(PALETTE.shadow, 0.42 * drop);
  roundRect(ctx, sh.x + 18, sh.y + 26, sh.w, sh.h, 4); ctx.fill();
  sheetPerspective(ctx, sh.x, sh.y, sh.w, sh.h, -0.012);
  // letterhead
  setFontTracked(ctx, 22, 600, 0.22);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('FUNDING AGREEMENT · TERM SHEET · SUMMARY OF TERMS', sh.x + 90, sh.y + 70);
  ctx.textAlign = 'right';
  setFont(ctx, 22, 500, MONO);
  ctx.fillText('SYSCO CORPORATION  v.  BURFORD CAPITAL', sh.x + sh.w - 90, sh.y + 70);
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.paperInk, 0.35);
  ctx.fillRect(sh.x + 90, sh.y + 90, sh.w - 180, 2);
  // the clauses
  CLAUSES.forEach((c, i) => {
    const y = sh.y + 150 + i * 74;
    const hi = i === 3;
    const la = easeOutCubic(clamp01((t - 300 - i * 110) / 500));
    ctx.save();
    ctx.globalAlpha = la * (ret && !hi && t > 900 ? 0.42 : 1);
    setFont(ctx, 22, 600, MONO);
    ctx.fillStyle = PALETTE.brassDeep;
    ctx.fillText(c[0].padStart(2, '0'), sh.x + 90, y);
    setFontTracked(ctx, 20, 600, 0.18);
    ctx.fillStyle = hi ? PALETTE.wax : PALETTE.paperInkSoft;
    ctx.fillText(c[1], sh.x + 130, y);
    setFont(ctx, 25, 500, MONO);
    ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText(c[2], sh.x + 340, y);
    ctx.restore();
    if (hi) {
      // the clause highlighted — oxblood ink bleeding under the line, a brass bracket at the margin
      const grow = easeOutCubic(clamp01((t - 1500) / 900));
      if (grow > 0) {
        ctx.save();
        // a marker band behind the clause (growing left → right), then a brush underline
        ctx.fillStyle = rgba(PALETTE.wax, 0.14 * grow);
        ctx.fillRect(sh.x + 326, y - 26, 880 * grow, 38);
        ctx.strokeStyle = rgba(PALETTE.wax, 0.85);
        ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath();
        const x1 = sh.x + 330 + 860 * grow;
        ctx.moveTo(sh.x + 330, y + 14);
        ctx.quadraticCurveTo(sh.x + 330 + 430 * grow, y + 18, x1, y + 12);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = PALETTE.brass;
        ctx.fillRect(sh.x + 72, sh.y + 118, 6 * grow, 60);
        ctx.fillRect(sh.x + 72, sh.y + 118, 24 * grow, 6);
        ctx.fillRect(sh.x + 72, sh.y + 172, 24 * grow, 6);
      }
      // the two signatures that own the stop
      if (ret) {
        const sa = easeOutCubic(clamp01((t - 1400) / 600));
        if (sa > 0) {
          ctx.save(); ctx.globalAlpha = sa;
          inkStroke(ctx, [[sh.x + 330, y + 26], [sh.x + 330, y + 120], [sh.x + 160, y + 150]], PALETTE.brassDeep, 3, sa, [8, 8]);
          inkStroke(ctx, [[sh.x + 1300, y + 26], [sh.x + 1300, y + 120], [sh.x + 1480, y + 150]], PALETTE.brassDeep, 3, sa, [8, 8]);
          setFontTracked(ctx, 20, 600, 0.16);
          ctx.fillStyle = PALETTE.paperInk;
          ctx.fillText('CLAIMANT — WANTS OUT', sh.x + 90, y + 178);
          ctx.textAlign = 'right';
          ctx.fillText('FUNDER — WANTS IN DEEPER', sh.x + sh.w - 90, y + 178);
          ctx.textAlign = 'left';
          ctx.restore();
        }
      }
    }
    registerRect(`clause-${i}`, sh.x + 80, y - 24, sh.w - 160, 48);
  });
  // amount chip + seal
  const ca = easeOutCubic(clamp01((t - 500) / 500));
  if (ca > 0) { ctx.save(); ctx.globalAlpha = ca; tag(ctx, String(s.amount ?? '$140M COMMITTED'), sh.x + 90, sh.y + sh.h - 86, 'gold', { onPaper: true, size: 26 }); ctx.restore(); }
  if (t > 1100) seal(ctx, sh.x + sh.w - 150, sh.y + sh.h - 92, Math.min(54, 54 * clamp01((t - 1100) / 240) * 1.6), { glyph: '§' });
  // "the decision to stop belonged to two people at once"
  if (ret) {
    const ta = easeOutCubic(clamp01((t - 2200) / 600));
    if (ta > 0) {
      ctx.save(); ctx.globalAlpha = ta; ctx.translate(0, (1 - ta) * 16);
      setFontItalic(ctx, 40, 700);
      ctx.fillStyle = PALETTE.wax;
      ctx.fillText('The decision to stop belonged to two people at once.', sh.x + 330, sh.y + 560);
      ctx.restore();
    }
  }
  paperSheen(ctx, sh.x, sh.y, sh.w, sh.h, t, 400, 900, 0.3);
  ctx.restore();
  src(g, 0.8);
}

// ── standoff — the alignment ───────────────────────────────────────────────
export function standoffScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  room(g, { stage: true });
  const cx = 1000, cy = 420;
  // the case node
  const a = easeOutCubic(clamp01(t / 500));
  ctx.save(); ctx.globalAlpha = a;
  paper(ctx, cx - 200, cy - 110, 400, 220, { r: 6 });
  setFontTracked(ctx, 20, 600, 0.22);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('THE ANTITRUST CASES', cx - 160, cy - 60);
  setFont(ctx, 56, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.paperInk;
  ctx.fillText('$140M funded', cx - 160, cy);
  setFont(ctx, 24, 500, MONO);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('Sysco × Burford', cx - 160, cy + 42);
  ctx.restore();
  // two arrows: out vs deeper
  const a1 = easeOutCubic(clamp01((t - 1100) / 700));
  if (a1 > 0) {
    arrow(ctx, cx - 220, cy, cx - 430, cy, { color: PALETTE.goldDisplay, weight: 6, grow: a1, head: 22 });
    ctx.globalAlpha = a1; ctx.textAlign = 'right';
    setFont(ctx, 32, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink;
    ctx.fillText('THE PLAINTIFF WANTS OUT', cx - 450, cy - 50);
    setFont(ctx, 20, 600, FONT_UI); ctx.fillStyle = PALETTE.goldInk;
    ctx.fillText('SETTLE — A QUICK, SMALL EXIT', cx - 450, cy - 16);
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  const a2 = easeOutCubic(clamp01((t - 1900) / 700));
  if (a2 > 0) {
    arrow(ctx, cx + 220, cy, cx + 430, cy, { color: PALETTE.down, weight: 6, grow: a2, head: 22 });
    ctx.globalAlpha = a2;
    ctx.textAlign = 'right';
    setFont(ctx, 32, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.ink; ctx.fillText('THE MONEY WANTS IN DEEPER', cx + 800, cy - 50);
    setFont(ctx, 20, 600, FONT_UI); ctx.fillStyle = PALETTE.down;
    ctx.fillText('SUE TO KEEP THE LAWSUITS ALIVE', cx + 800, cy - 16);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  // the promises (the three questions the episode answers)
  const items = ['Why that clause exists', 'What it costs', 'Does it belong in your portfolio?'];
  if (s.promises) {
    items.forEach((it, i) => {
      const la = easeOutCubic(clamp01((t - 3000 - i * 420) / 600));
      if (la <= 0) return;
      ctx.save(); ctx.globalAlpha = la; ctx.translate((1 - la) * 30, 0);
      const x = 180 + i * 540, y = 660;
      paper(ctx, x, y, 500, 86, { r: 4 });
      setFont(ctx, 34, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.wax;
      ctx.fillText(String(i + 1).padStart(2, '0'), x + 28, y + 54);
      setFont(ctx, 26, 600, FONT_UI); ctx.fillStyle = PALETTE.paperInk;
      ctx.fillText(it, x + 90, y + 52);
      ctx.restore();
    });
  }
  title(g, 'The standoff', 'One contract. Two owners of the exit.', { x: 120, y: 136, size: 50, maxW: 1700 });
  src(g, 0.6);
}

// ── stringsBoard — file that under strings ──────────────────────────────────
export function stringsBoardScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  room(g, { stage: false });
  const items = (s.items as string[]) ?? [];
  const bx = 360, by = 190, bw = 1500, bh = 560;
  const a = easeOutCubic(clamp01(t / 500));
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30);
  // the board — dark green felt in a brass frame
  ctx.fillStyle = rgba(PALETTE.shadow, 0.4); ctx.fillRect(bx - 8, by + 12, bw, bh);
  ctx.fillStyle = '#0A2428'; ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 10; ctx.strokeRect(bx - 5, by - 5, bw + 10, bh + 10);
  glassShine(ctx, bx, by, bw, bh, 0, 0.05);
  setFontTracked(ctx, 28, 600, 0.3);
  ctx.fillStyle = PALETTE.goldInk;
  ctx.fillText('STRINGS', bx + 40, by + 56);
  setFont(ctx, 22, 500, FONT_UI); ctx.fillStyle = PALETTE.inkFaint;
  ctx.fillText('filed as we go — returned to at the close', bx + 200, by + 56);
  ctx.restore();
  items.forEach((it, i) => {
    const la = easeOutCubic(clamp01((t - 600 - i * 300) / 600));
    if (la <= 0) return;
    const x = bx + 60 + i * 470, y = by + 110 + (i % 2) * 30, w = 420, h = 200;
    ctx.save(); ctx.globalAlpha = la; ctx.translate(0, (1 - la) * 60);
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate((hash01(i * 7.1) - 0.5) * 0.08); ctx.translate(-(x + w / 2), -(y + h / 2));
    paper(ctx, x, y, w, h, { r: 2 });
    seal(ctx, x + w / 2, y + 22, 13, { color: PALETTE.wax, glyph: '' });
    setFont(ctx, 26, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk;
    wrapText(ctx, it, w - 60, 26, 700, FONT_DISPLAY).slice(0, 4).forEach((ln, li) => ctx.fillText(ln, x + 30, y + 80 + li * 34));
    ctx.restore();
  });
  if (s.market) {
    const ma = easeOutCubic(clamp01((t - 900) / 600));
    ctx.save(); ctx.globalAlpha = ma;
    paper(ctx, 1260, 560, 560, 130, { r: 3 });
    setFont(ctx, 26, 600, FONT_MONO); ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText('AUM (Westfleet Insider)', 1290, 600);
    setFont(ctx, 44, 700, FONT_MONO); ctx.fillStyle = PALETTE.wax;
    ctx.fillText('——— not published', 1290, 660);
    ctx.restore();
  }
  title(g, 'One small detail', 'File that under strings.', { x: 120, y: 136, size: 50, maxW: 1700 });
  src(g, 0.75);
}

// ── billPage — the referee's documents ──────────────────────────────────────
export function billPageScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  room(g, { stage: true });
  presenter(g, { x: X_LEFT, rig: 2.0, gesture: 'read', entrance: 'walk', seed: 5 });
  const px = 760, py = 118, pw = 1040, ph = 660;
  const a = easeOutCubic(clamp01(t / 500));
  ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 60, 0);
  paper(ctx, px, py, pw, ph, { r: 3, sheen: 1 });
  setFontTracked(ctx, 20, 600, 0.22);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText(String(s.congress ?? ''), px + 60, py + 58);
  ctx.textAlign = 'right';
  ctx.fillText(String(s.bill ?? '').toUpperCase(), px + pw - 60, py + 58);
  ctx.textAlign = 'left';
  setFont(ctx, 50, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.paperInk;
  const name = String(s.name ?? '');
  const lines = wrapText(ctx, name, pw - 120, 50, 700, FONT_DISPLAY).slice(0, 2);
  lines.forEach((ln, i) => ctx.fillText(ln, px + 60, py + 112 + i * 54));
  setFont(ctx, 22, 500, MONO);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText(String(s.introduced ?? ''), px + 60, py + 112 + lines.length * 54 + 16);
  ctx.fillStyle = rgba(PALETTE.paperInk, 0.35);
  ctx.fillRect(px + 60, py + 112 + lines.length * 54 + 34, pw - 120, 2);
  // provisions — lit as read
  const provisions = (s.lines as string[]) ?? [];
  const startIdx = Number(s.startIdx ?? 2), span = Number(s.span ?? 4);
  const lit = Math.max(0, Math.min(provisions.length, Math.round((g.sentenceIndex - startIdx) * provisions.length / span)));
  provisions.forEach((ln, i) => {
    const y = py + 272 + i * 47;
    const on = i < lit;
    if (on) { ctx.save(); ctx.globalAlpha = 0.85; inkBleed(ctx, px + 50, y + 8, pw - 100, 34, 1, 40 + i, PALETTE.goldDisplay, 0.32); ctx.restore(); }
    setFont(ctx, 22, 600, FONT_UI);
    ctx.fillStyle = on ? PALETTE.wax : rgba(PALETTE.paperInkSoft, 0.7);
    ctx.fillText(String(i + 1).padStart(2, '0'), px + 60, y);
    setFont(ctx, 23, 500, MONO);
    ctx.fillStyle = on ? PALETTE.paperInk : rgba(PALETTE.paperInk, 0.55);
    ctx.fillText(ln.length > 58 ? ln.slice(0, 56) + '…' : ln, px + 110, y);
    registerRect(`prov-${i}`, px + 50, y - 22, pw - 100, 36);
  });
  // the plain-English strip
  const plain = String(s.plain ?? '');
  const si = g.sentenceIndex;
  const plainAt = si >= startIdx + span ? Math.max(0, g.sentenceOnsetT) : -1;
  if (plainAt >= 0) {
    const la = easeOutCubic(clamp01(plainAt / 500));
    ctx.save(); ctx.globalAlpha = la; ctx.translate(0, (1 - la) * 20);
    ctx.fillStyle = rgba(PALETTE.wax, 0.1);
    ctx.fillRect(px + 50, py + ph - 118, pw - 100, 104);
    ctx.fillStyle = PALETTE.wax; ctx.fillRect(px + 50, py + ph - 118, 6, 104);
    setFontItalic(ctx, 28, 700); ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText('In plain English:', px + 80, py + ph - 86);
    setFont(ctx, 25, 600, FONT_UI);
    wrapText(ctx, plain, pw - 170, 25, 600).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, px + 80, py + ph - 54 + i * 32));
    ctx.restore();
  }
  // the consent-clause callout (S.3826 only) — "aimed at your hands"
  if (s.bill === 'S. 3826' && si >= startIdx + span + 1) {
    const la = easeOutCubic(clamp01(g.sentenceOnsetT / 500));
    ctx.save(); ctx.globalAlpha = la;
    seal(ctx, px + pw - 110, py + ph - 88, 34 * la, { glyph: '§' });
    ctx.restore();
  }
  paperSheen(ctx, px, py, pw, ph, t, 400, 900, 0.3);
  ctx.restore();
  registerRect('bill-page', px, py, pw, ph);
  src(g, 0.8);
}

// ── sealCrack — the $18B judgment that was worth zero ───────────────────────
export function sealCrackScene(g: SceneCtx): void {
  const { ctx, W, H, t, s } = g;
  room(g, { stage: true, plate: true, tone: 'down' });
  const sh = { x: 420, y: 150, w: 1080, h: 600 };
  const a = easeOutCubic(clamp01(t / 500));
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30);
  sheetPerspective(ctx, sh.x, sh.y, sh.w, sh.h, 0.01);
  setFontTracked(ctx, 22, 600, 0.28);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('JUDGMENT · FINAL ORDER', sh.x + 90, sh.y + 70);
  setFont(ctx, 22, 500, MONO); ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('YEAR AND JURISDICTION NOT STATED', sh.x + sh.w - 90, sh.y + 70);
  ctx.textAlign = 'left';
  setFontTracked(ctx, 24, 600, 0.2); ctx.fillStyle = PALETTE.paperInk;
  ctx.fillText('THE FUNDER HELD A CLAIM ON A RECOVERY OF', sh.x + 90, sh.y + 160);
  // the number — counts up on "eighteen billion"
  const amount = easeOutCubic(clamp01((t - 700) / 1400));
  const n = Math.round(18e9 * amount);
  const num = '$' + n.toLocaleString('en-US');
  setFont(ctx, 128, 700, FONT_DISPLAY);
  let ss = 128; while (ctx.measureText(num).width > sh.w - 180 && ss > 60) { ss -= 2; setFont(ctx, ss, 700, FONT_DISPLAY); }
  ctx.fillStyle = PALETTE.paperInk;
  ctx.fillText(num, sh.x + 90, sh.y + 300);
  // the court seal
  const truth = g.sentenceIndex >= 4;
  const released = g.sentenceIndex >= 7;
  seal(ctx, sh.x + sh.w - 160, sh.y + h0() , 76, { glyph: '§', color: truth ? mixHex(PALETTE.wax, '#000000', 0.15) : PALETTE.wax });
  if (truth) {
    // the seal cracks — three fracture lines, the shards part
    const cp = easeOutCubic(clamp01(g.sentenceOnsetT / 600));
    ctx.save(); ctx.strokeStyle = rgba('#1A0A08', 0.9); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sh.x + sh.w - 160 - 76, sh.y + 480 - 10); ctx.lineTo(sh.x + sh.w - 160 - 20, sh.y + 480 + 6); ctx.lineTo(sh.x + sh.w - 160 + 30, sh.y + 480 - 30 * cp); ctx.lineTo(sh.x + sh.w - 160 + 76, sh.y + 480 - 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sh.x + sh.w - 160 - 10, sh.y + 480 - 76); ctx.lineTo(sh.x + sh.w - 160 + 4, sh.y + 480 + 20); ctx.lineTo(sh.x + sh.w - 160 - 30, sh.y + 480 + 76); ctx.stroke();
    ctx.restore();
    setFontTracked(ctx, 22, 600, 0.2); ctx.fillStyle = PALETTE.wax;
    const facts = ['GHOSTWRITTEN BY PLAINTIFF\'S COUNSEL', 'JUDGE BRIBED', 'A FABRICATION WITH A COURT SEAL'];
    facts.forEach((f, i) => { const la = easeOutCubic(clamp01((g.sentenceOnsetT - i * 900) / 500)); if (la > 0) { ctx.save(); ctx.globalAlpha = la; ctx.fillStyle = PALETTE.wax; ctx.fillText(f, sh.x + 90, sh.y + 400 + i * 40); ctx.restore(); } });
  }
  if (released) {
    // a single clean line strikes the number; $0 RECOVERED stamps in
    const sp = easeOutCubic(clamp01(g.sentenceOnsetT / 360));
    ctx.save(); ctx.strokeStyle = PALETTE.wax; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sh.x + 80, sh.y + 272); ctx.lineTo(sh.x + 80 + (ctx.measureText(num).width + 20) * sp, sh.y + 266); ctx.stroke(); ctx.restore();
    const st = g.sentenceOnsetT - 300;
    if (st > 0) {
      const k = Math.min(1, st / 140); const sc = 1.5 - 0.5 * easeOutCubic(k);
      ctx.save(); ctx.translate(sh.x + 620, sh.y + 500); ctx.scale(sc, sc); ctx.rotate(-0.08);
      stamp(ctx, '$0 RECOVERED', 0, 0, { size: 64, rot: 0, color: PALETTE.wax, alpha: 0.92 * k, family: FONT_DISPLAY, weight: 700 });
      ctx.restore();
      if (st < 320) shockwave(ctx, sh.x + 620, sh.y + 500, st, 0, 320, 0.5, PALETTE.wax);
    }
  }
  setFont(ctx, 22, 500, MONO); ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('Burford Capital — the largest publicly listed litigation funder — released all of its recovery rights.', sh.x + 90, sh.y + 560);
  paperSheen(ctx, sh.x, sh.y, sh.w, sh.h, t, 300, 800, 0.2);
  ctx.restore();
  registerRect('judgment-sheet', sh.x, sh.y, sh.w, sh.h);
  src(g, 0.8);
}

// ── threeThings — structure · calendar · verification ──────────────────────
export function threeThingsScene(g: SceneCtx): void {
  const { ctx, W, H, t } = g;
  room(g, { stage: true });
  const cols = [
    { k: 'STRUCTURE', d: 'protects the principal', mark: '§' },
    { k: 'CALENDAR', d: 'bounds the wait', mark: '▤' },
    { k: 'VERIFICATION', d: 'proves the numbers', mark: '✓' },
  ];
  const q = String(g.beat.vo ?? '');
  void q;
  cols.forEach((c, i) => {
    const la = easeOutCubic(clamp01((t - 500 - i * 260) / 600));
    if (la <= 0) return;
    const x = 160 + i * 550, y = 300, w = 500, h = 280;
    ctx.save(); ctx.globalAlpha = la; ctx.translate(0, (1 - la) * 40);
    paper(ctx, x, y, w, h, { r: 6 });
    seal(ctx, x + 70, y + 90, 42, { glyph: c.mark, color: i === 1 ? PALETTE.brassDeep : PALETTE.wax });
    setFont(ctx, 48, 700, FONT_DISPLAY); ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText(c.k, x + 140, y + 105);
    ctx.fillStyle = PALETTE.brass; ctx.fillRect(x + 140, y + 128, 160 * la, 3);
    setFont(ctx, 30, 600, FONT_UI); ctx.fillStyle = PALETTE.paperInk;
    ctx.fillText(c.d, x + 140, y + 176);
    setFontItalic(ctx, 28, 700); ctx.fillStyle = PALETTE.paperInkSoft;
    ctx.fillText('purchased together', x + 140, y + 216);
    ctx.restore();
    registerRect(`three-${i}`, x, y, w, h);
  });
  // the failures — every one a story about a skipped column
  const si = g.sentenceIndex;
  if (si >= 3) {
    const fails = ['THE SETTLEMENT FLOOR', 'THE $18B MIRAGE', 'THE BILL ON CAPITOL HILL'];
    fails.forEach((f, i) => {
      const la = easeOutCubic(clamp01((g.sentenceOnsetT - 400 - i * 260) / 600));
      if (la <= 0) return;
      const x = 160 + i * 550, y = 620;
      ctx.save(); ctx.globalAlpha = la; ctx.translate(0, (1 - la) * 24);
      ctx.fillStyle = rgba(PALETTE.down, 0.16); ctx.fillRect(x, y, 500, 70);
      ctx.fillStyle = PALETTE.down; ctx.fillRect(x, y, 6, 70);
      setFontTracked(ctx, 24, 600, 0.16); ctx.fillStyle = PALETTE.ink;
      ctx.fillText(f, x + 28, y + 44);
      setFontTracked(ctx, 20, 600, 0.2); ctx.fillStyle = PALETTE.down;
      ctx.fillText('— SKIPPED', x + 380, y + 44);
      ctx.restore();
    });
  }
  headline(ctx, 120, 136, 'THE SPINE ANSWER', 'Three things, purchased together.', { size: 54, maxW: 1680 });
  declareOnScreenHeadline('Three things, purchased together.');
  src(g, 0.6);
}

void wrapText; void bullet; void arrow; void billLine; void lensStreak; void dustMotes; void easeInOutSine; void X_LEFT; void drawStageWorld;
