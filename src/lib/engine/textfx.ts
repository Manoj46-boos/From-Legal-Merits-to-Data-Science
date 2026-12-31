/**
 * Overlay layer — karaoke captions (the transcript strip), the chapter card
 * (a parchment docket cover with an extruded brass numeral and a wax seal),
 * the corner lockup, the chapter label and the brass progress rail.
 */
import { clamp01, easeInOutSine, easeOutCubic, easeOutQuad, springTo } from './easing';
import { PALETTE, FONT_UI, FONT_DISPLAY, rgba, roundRect, setFont, setFontTracked, paper, seal, mixHex, softShadow } from './theme';
import { registerPill, registerFixed } from './collision';
import { captionDuplicatesHeadline, headlineOverlapRatio } from './scene-context';
import { extrude, sectionWipe, paperSheen } from './effects';
import { drawStageWorld } from './stage';

export interface CaptionWord { t: number; d: number; w: string }
export interface CaptionLine { start: number; end: number; words: CaptionWord[] }
export interface CaptionStyle { mode: 'karaoke' | 'simple' | 'off'; baseY?: number; maxRows?: number; maxWords?: number; dedup?: boolean }

// ── F-50: the caption-vs-headline dedup is BINARY ───────────────────────────
// The pill either shows at full alpha or stands down entirely. The only partial alpha it may
// ever carry is the ≤ DEDUP_FADE_MS cross-fade at a decision change — never a dissolve that is
// held for the life of a window (the F-50 defect: an overlap ratio in the 0.6–0.98 band parked
// the pill at 25–100 % alpha for as long as the window lasted, 3–5 s on several beats).
// The decision is replayed from the line's own word timings on every frame (no cross-frame
// state, so scrubbing is frame-exact): the caption window only moves at word onsets, so each
// spoken-word cursor is one epoch with a single overlap ratio.
const DEDUP_HIDE_ABOVE = 0.6;    // more than this share of the window already on screen = a duplicate (the design system's DEDUP_THRESHOLD)
const DEDUP_FADE_MS = 300;       // the cross-fade at a flip — the review's ceiling for any partial alpha
const DEDUP_MIN_HOLD_MS = 600;   // a state the window would hold for less than this is a blip, not a decision

/** 1 = the pill shows, 0 = it stands down, in between only inside the 300 ms cross-fade at a flip. */
function dedupAlpha(line: CaptionLine, lastSpoken: number, layoutFor: (ls: number) => CaptionWord[][], tMs: number): number {
  const words = line.words;
  const ratios: number[] = [];
  const wants = (ls: number): boolean => {
    const i = ls + 1;
    if (ratios[i] === undefined) {
      const ws = layoutFor(ls).flat();
      ratios[i] = ws.length ? headlineOverlapRatio(ws.map((wd) => wd.w)) : 0;
    }
    return ratios[i] > DEDUP_HIDE_ABOVE;
  };
  const startAt = (ls: number): number => (ls < 0 ? line.start : words[ls].t);
  const endAt = (ls: number): number => (ls + 1 < words.length ? words[ls + 1].t : line.end + 260);
  let hidden = wants(-1), flipAt = -Infinity;
  for (let ls = 0; ls <= lastSpoken; ls++) {
    const want = wants(ls);
    if (want === hidden) continue;
    // the candidate state has to hold: it is confirmed at the epoch where its planned span
    // reaches the minimum (a one-word dip back and forth is smoothed away, never shown)
    let hold = 0, k = ls;
    for (; k <= lastSpoken && wants(k) === want; k++) { hold += endAt(k) - startAt(k); if (hold >= DEDUP_MIN_HOLD_MS) break; }
    if (hold < DEDUP_MIN_HOLD_MS) continue;
    hidden = want; flipAt = startAt(k);
  }
  // a change inside the line's first fade window is the line's opening state, not a transition
  if (flipAt < line.start + DEDUP_FADE_MS) flipAt = -Infinity;
  const e = easeInOutSine(clamp01((tMs - flipAt) / DEDUP_FADE_MS));
  return hidden ? 1 - e : e;
}

export function drawCaptions(ctx: CanvasRenderingContext2D, W: number, H: number, tMs: number, lines: CaptionLine[], style: CaptionStyle): void {
  if (style.mode === 'off' || !lines.length) return;
  let active: CaptionLine | null = null, prev: CaptionLine | null = null;
  for (const l of lines) { if (tMs >= l.start) { prev = active; active = l; } }
  if (!active) return;
  let next: CaptionLine | null = null;
  for (const l of lines) { if (l.start > active.start) { next = l; break; } }
  const seamGap = next ? next.start - (active.end + 260) : Infinity;
  const holdThroughSeam = seamGap <= 300;
  const succTail = holdThroughSeam && next ? next.start + 120 : undefined;
  if (tMs > (succTail ?? active.end + 260)) return;
  const ROLL_MS = 120;
  const seamT = tMs - active.start;
  const prevHold = prev ? active.start - (prev.end + 260) <= 300 : false;
  const elder = prev && (prevHold || prev.end + 260 > active.start - 60) ? prev : null;
  const showElder = elder !== null && seamT < ROLL_MS;

  const renderLine = (line: CaptionLine, primary: boolean, rollEnv = 1, succHoldMs?: number): void => {
    const words = line.words;
    const maxRows = Math.max(1, Math.min(2, style.maxRows ?? 2));
    const maxWords = Math.max(3, style.maxWords ?? 8);
    const fontSize = 46;
    const maxW = Math.min(W - 460, W * 0.66);
    setFont(ctx, fontSize, 600, FONT_UI);
    const spaceW = ctx.measureText(' ').width;
    let lastSpoken = -1;
    for (let i = 0; i < words.length; i++) if (tMs >= words[i].t) lastSpoken = i;
    const measure = (ws: CaptionWord[]): number => ws.reduce((n, wd) => n + ctx.measureText(wd.w).width + spaceW, 0) - (ws.length ? spaceW : 0);
    /** The caption window for a given spoken-word cursor. A pure function of the word timings
     *  (the window only moves at word onsets), so the dedup below can replay the line's earlier
     *  windows without any cross-frame state. */
    const layoutFor = (ls: number): CaptionWord[][] => {
      let winStart = words.length <= maxWords ? 0 : Math.max(0, Math.min(ls - 2, words.length - maxWords));
      let winEnd = Math.min(words.length, winStart + maxWords);
      if (ls >= 0 && winEnd <= ls) { winStart = Math.max(0, ls - 1); winEnd = Math.min(words.length, winStart + maxWords); }
      let winWords = words.slice(winStart, winEnd);
      const rows: CaptionWord[][] = [];
      if (maxRows === 1) {
        while (winWords.length && measure(winWords) > maxW && winWords.length > Math.min(3, ls - winStart + 1)) winWords = winWords.slice(0, -1);
        if (winWords.length) rows.push(winWords);
        return rows;
      }
      const total = measure(winWords);
      if (total <= maxW) { rows.push(winWords); return rows; }
      const breaks: number[] = [];
      winWords.forEach((wd, i) => { if (i < winWords.length - 1 && /[,;:.!?—–”)%]$/.test(wd.w)) breaks.push(i + 1); });
      let best = -1, bestScore = Infinity;
      for (const b of breaks) {
        const w1 = measure(winWords.slice(0, b)), w2 = total - w1 - spaceW;
        if (w1 <= maxW && w2 <= maxW) { const score = Math.abs(w1 - total / 2); if (score < bestScore) { bestScore = score; best = b; } }
      }
      if (best > 0) { rows.push(winWords.slice(0, best), winWords.slice(best)); return rows; }
      const r0: CaptionWord[] = [], r1: CaptionWord[] = [];
      let cur = 0;
      for (const wd of winWords) {
        const ww = ctx.measureText(wd.w).width;
        if ((cur === 0 ? measure(r0) : measure(r1)) + ww > maxW && (cur === 0 ? r0.length : r1.length) > 0) { if (cur === 1) break; cur = 1; }
        (cur === 0 ? r0 : r1).push(wd);
      }
      for (const r of [r0, r1]) if (r.length) rows.push(r);
      return rows;
    };
    const rows = layoutFor(lastSpoken);
    if (!rows.length) return;
    let dedupFade = 1;
    if (primary && style.dedup) {
      dedupFade = dedupAlpha(line, lastSpoken, layoutFor, tMs);
      if (dedupFade <= 0) return;   // a duplicate of the on-screen headline: the pill stands down entirely
    }
    const rowH = fontSize + 22;
    const totalH = rows.length * rowH + 24;
    const baseY = style.baseY ?? H - 112;
    const widest = Math.max(...rows.map((r) => measure(r)));
    const fadeOutEnd = succHoldMs !== undefined ? succHoldMs : line.end + 260;
    const fadeIn = easeInOutSine(clamp01((tMs - line.start) / 120));
    const fadeOut = 1 - easeInOutSine(clamp01((tMs - line.end) / Math.max(1, fadeOutEnd - line.end)));
    let termFade = 1;
    if (succHoldMs === undefined && lastSpoken >= 0 && lastSpoken === words.length - 1 && words[lastSpoken] && /[.!?\u2026]$/.test(words[lastSpoken].w)) {
      const wEnd = words[lastSpoken].t + words[lastSpoken].d + 200;
      termFade = 1 - easeInOutSine(clamp01((tMs - wEnd) / 260));
    }
    const fade = Math.min(fadeIn, fadeOut, termFade);
    const enterE = springTo(0, 1, Math.min(Math.max(tMs - line.start, 0), 420), 200, 24);
    const enterDy = (1 - enterE) * 14;
    if (primary) registerPill(W / 2 - widest / 2 - 34, baseY - totalH + 4, widest + 68, totalH);
    const drawDy = enterDy + (1 - rollEnv) * 14;
    ctx.save();
    const px = W / 2 - widest / 2 - 34;
    const py = baseY - totalH + 4;
    ctx.globalAlpha = fade * dedupFade * rollEnv;
    ctx.translate(0, drawDy);
    // the transcript strip — dark evergreen glass, brass top rule, square corners
    ctx.fillStyle = rgba(PALETTE.shadow, 0.35);
    roundRect(ctx, px - 5, py + 7, widest + 68, totalH, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(7,26,28,0.90)';
    roundRect(ctx, px, py, widest + 68, totalH, 6);
    ctx.fill();
    ctx.fillStyle = rgba(PALETTE.brass, 0.7);
    roundRect(ctx, px + 18, py, widest + 32, 3, 1.5);
    ctx.fill();
    setFont(ctx, 24, 700, FONT_DISPLAY);
    ctx.fillStyle = rgba(PALETTE.goldDisplay, 0.8);
    ctx.fillText('§', px + 16, py + totalH / 2 + 9);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fade * dedupFade * rollEnv;
    ctx.translate(0, drawDy);
    ctx.textBaseline = 'middle';
    setFont(ctx, fontSize, 600, FONT_UI);
    let gWord = 0;
    rows.forEach((row, ri) => {
      const last = ri === rows.length - 1;
      const rowW = measure(row);
      let x = W / 2 - rowW / 2;
      const y = py + 22 + ri * rowH + fontSize / 2;
      for (const w of row) {
        const wIn = primary && seamT < ROLL_MS + 80 ? clamp01((seamT - gWord * 8) / 55) : 1;
        gWord++;
        ctx.globalAlpha = fade * dedupFade * rollEnv * wIn;
        const spoken = tMs >= w.t;
        const activeW = spoken && tMs <= w.t + w.d + 90;
        const since = tMs - w.t;
        if (spoken) { ctx.fillStyle = PALETTE.ink; ctx.fillText(w.w, x, y); }
        else { ctx.fillStyle = rgba(PALETTE.ink, 0.62); ctx.fillText(w.w, x, y); }
        if ((style.mode === 'karaoke') && activeW) {
          const ww = ctx.measureText(w.w).width;
          const sweep = clamp01((tMs - w.t) / Math.max(w.d, 80));
          // the active word: a brass baseline sweep + a 4% lift
          ctx.save();
          ctx.translate(x + ww / 2, y); ctx.scale(1 + 0.04 * Math.sin(clamp01(since / 260) * Math.PI), 1 + 0.04 * Math.sin(clamp01(since / 260) * Math.PI)); ctx.translate(-(x + ww / 2), -y);
          ctx.fillStyle = PALETTE.goldInk;
          ctx.fillText(w.w, x, y);
          ctx.restore();
          ctx.fillStyle = PALETTE.goldDisplay;
          roundRect(ctx, x - 2, y + fontSize * 0.62, (ww + 4) * easeOutQuad(sweep), 6, 3);
          ctx.fill();
        }
        x += ctx.measureText(w.w).width + spaceW;
      }
      void last;
    });
    ctx.restore();
  };
  if (showElder && elder) renderLine(elder, false, 1 - easeOutCubic(clamp01(seamT / ROLL_MS)));
  renderLine(active, true, 1, succTail);
}

/** The chapter card — a parchment docket cover on the desk. */
export function drawChapterCard(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number, dur: number,
  index: number, title: string, act: string, tone: 'up' | 'down' | 'gold' | 'neutral' = 'gold', totalChapters = 8
): void {
  const p = clamp01(t / 280);
  const out = clamp01((t - (dur - 420)) / 420);
  const a = Math.min(1, p * 1.4) * (1 - easeInOutSine(out));
  ctx.save();
  ctx.globalAlpha = a;
  // the room, deeper
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, mixHex(PALETTE.bgTop, PALETTE.evergreen, 0.3));
  bg.addColorStop(1, mixHex(PALETTE.bgBottom, PALETTE.evergreen, 0.5));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawStageWorld(ctx, W, H, t, null, tone);
  // the sheet lands with a slight settle + a tilt
  const land = easeOutCubic(clamp01(t / 520));
  const sw = 1180, sh = 620, sx = (W - sw) / 2, sy = (H - sh) / 2 + 10 + (1 - land) * 40;
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.012 + (1 - land) * 0.03);
  ctx.scale(0.96 + 0.04 * land, 0.96 + 0.04 * land);
  ctx.translate(-W / 2, -H / 2);
  paper(ctx, sx, sy, sw, sh, { r: 4, sheen: 0.6 });
  paperSheen(ctx, sx, sy, sw, sh, t, 900, 700, 0.25);
  // the docket header
  setFontTracked(ctx, 24, 600, 0.2, FONT_UI);
  ctx.fillStyle = PALETTE.paperInkSoft;
  ctx.fillText('IN THE MATTER OF  ·  LITIGATION FINANCE', sx + 70, sy + 72);
  setFont(ctx, 24, 500, FONT_UI); ctx.textAlign = 'right';
  ctx.fillText(`${String(index).padStart(2, '0')} / ${String(totalChapters).padStart(2, '0')}`, sx + sw - 70, sy + 72);
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(PALETTE.paperInk, 0.35);
  ctx.fillRect(sx + 70, sy + 92, sw - 140, 2);
  // extruded brass numeral + ACT kicker
  extrude(ctx, String(index).padStart(2, '0'), sx + 70, sy + 330, 240, { depth: 9, align: 'left', face: PALETTE.brassDeep, side: mixHex(PALETTE.brassDeep, '#000000', 0.45) });
  kickerAct(ctx, act, sx + 70 + 330, sy + 236);
  // title — serif, bottle ink, up to 2 lines
  setFont(ctx, 74, 700, FONT_DISPLAY);
  const words = title.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (ctx.measureText(nx).width > 720 && cur) { lines.push(cur); cur = w; } else cur = nx; }
  if (cur) lines.push(cur);
  ctx.fillStyle = PALETTE.paperInk;
  lines.forEach((ln, i) => ctx.fillText(ln, sx + 70 + 330, sy + 300 + i * 78));
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(sx + 70 + 330, sy + 300 + lines.length * 78 + 6, 260, 4);
  // the wax seal stamps in at ~520ms
  const sp = clamp01((t - 520) / 240);
  if (sp > 0) {
    const sq = 1 + 0.35 * (1 - easeOutCubic(sp));
    seal(ctx, sx + sw - 150, sy + sh - 150, 62 * Math.min(1, sp * 1.6), { color: tone === 'down' ? PALETTE.wax : PALETTE.wax, scale: sq });
  }
  // docket rail — every act, this one sealed
  const ry = sy + sh - 76, rx0 = sx + 70, rx1 = sx + sw - 260;
  ctx.fillStyle = rgba(PALETTE.paperInk, 0.3);
  ctx.fillRect(rx0, ry, rx1 - rx0, 2);
  for (let i = 1; i <= totalChapters; i++) {
    const x = rx0 + ((i - 0.5) / totalChapters) * (rx1 - rx0);
    if (i <= index) { ctx.fillStyle = i === index ? PALETTE.wax : PALETTE.brass; } else ctx.fillStyle = rgba(PALETTE.paperInk, 0.3);
    ctx.beginPath(); ctx.arc(x, ry + 1, i === index ? 9 : 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // the § sweep behind the sheet
  sectionWipe(ctx, W, H, t * 0.5, 300, 0.35);
}

export function kickerAct(ctx: CanvasRenderingContext2D, act: string, x: number, y: number): void {
  setFontTracked(ctx, 26, 600, 0.22, FONT_UI);
  ctx.fillStyle = PALETTE.wax;
  ctx.fillText(act.toUpperCase(), x, y);
}

/** Corner lockup: brass § + channel name in tracked caps. */
export function drawWatermark(ctx: CanvasRenderingContext2D, _W: number, channelName: string, alpha = 0.85): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, 54, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.goldDisplay;
  ctx.fillText('§', 58, 72);
  setFontTracked(ctx, 30, 600, 0.14);
  ctx.fillStyle = rgba(PALETTE.ink, 0.9);
  const wn = channelName.toUpperCase();
  ctx.fillText(wn, 96, 68);
  const tw = ctx.measureText(wn).width;
  ctx.restore();
  registerFixed('watermark', 44, 26, 110 + tw, 48);
}

export function drawChapterLabel(ctx: CanvasRenderingContext2D, W: number, label: string, t: number, showFor = 5200): void {
  if (t > showFor) return;
  const aIn = clamp01(t / 400), aOut = 1 - clamp01((t - (showFor - 500)) / 500);
  const a = aIn * aOut;
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a * 0.9;
  setFontTracked(ctx, 26, 600, 0.14);
  const tw = ctx.measureText(label.toUpperCase()).width;
  const x = W - 96 - tw - 40;
  ctx.fillStyle = 'rgba(7,26,28,0.88)';
  roundRect(ctx, x, 44, tw + 44, 44, 6);
  ctx.fill();
  ctx.fillStyle = rgba(PALETTE.brass, 0.6);
  roundRect(ctx, x + 10, 44, tw + 24, 2, 1);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(label.toUpperCase(), x + 22, 74);
  ctx.restore();
}

export function drawProgressBar(ctx: CanvasRenderingContext2D, W: number, H: number, progress: number, chapterFracs: number[]): void {
  const y = H - 8;
  ctx.save();
  ctx.fillStyle = rgba(PALETTE.shadow, 0.55);
  ctx.fillRect(0, y, W, 8);
  ctx.fillStyle = rgba(PALETTE.brass, 0.35);
  ctx.fillRect(0, y + 3, W, 2);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(0, y + 2, W * clamp01(progress), 4);
  for (const f of chapterFracs) { ctx.fillStyle = PALETTE.paper; ctx.beginPath(); ctx.arc(f * W, y + 4, 3.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

export { softShadow };
void captionDuplicatesHeadline;
