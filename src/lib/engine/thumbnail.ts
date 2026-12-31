/**
 * Thumbnails — the Chambers poster system, three concepts for YouTube
 * Test & Compare (1280×720). Each is legible at the 320 px feed size: one
 * hero object, four words or fewer, the § brand.
 *   A  THE CLAUSE     the term sheet close-up, the consent clause marked
 *   B  THE NUMBER     $18,000,000,000 and the cracked seal
 *   C  THE TWO RISKS  the counsel points at the verdict / the calendar
 */
import { PALETTE, rgba, setFont, setFontTracked, setFontItalic, FONT_DISPLAY, FONT_UI, FONT_MONO, paper, seal, mixHex, softShadow, roundRect, inkStroke } from './theme';
import { extrude, lightVignette, drawGrain } from './effects';
import { drawChapterRoom } from './theme';
import { drawCounsel2d, POSES } from './counsel2d';

export type ThumbVariant = 0 | 1 | 2;

function plate(ctx: CanvasRenderingContext2D, W: number, H: number, tone: string): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.bgTop);
  g.addColorStop(1, mixHex(PALETTE.bgBottom, PALETTE.evergreen, 0.5));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  drawChapterRoom(ctx, W, H, null, tone);
  const lamp = ctx.createRadialGradient(W * 0.3, H * 0.2, 0, W * 0.3, H * 0.2, W * 0.7);
  lamp.addColorStop(0, rgba(PALETTE.lamp, 0.2));
  lamp.addColorStop(1, rgba(PALETTE.lamp, 0));
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
}

function brand(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  setFont(ctx, 40, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.goldDisplay;
  ctx.fillText('§', x, y);
  setFontTracked(ctx, 22, 600, 0.14);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('THE DATA DESK', x + 34, y - 4);
}

function title(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, maxW: number): number {
  let s = size;
  setFont(ctx, s, 700, FONT_DISPLAY);
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    let nx = cur ? cur + ' ' + w : w;
    while (ctx.measureText(nx).width > maxW && s > 36) { s -= 2; setFont(ctx, s, 700, FONT_DISPLAY); }
    if (ctx.measureText(nx).width > maxW && cur) { lines.push(cur); cur = w; } else cur = nx;
  }
  if (cur) lines.push(cur);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(PALETTE.evergreen, 0.9);
  ctx.lineWidth = Math.max(4, s * 0.16);
  ctx.fillStyle = PALETTE.ink;
  lines.forEach((ln, i) => {
    ctx.strokeText(ln, x, y + i * s * 1.02);
    ctx.fillText(ln, x, y + i * s * 1.02);
  });
  return y + lines.length * s * 1.02;
}

export function drawThumbnail(ctx: CanvasRenderingContext2D, W: number, H: number, variant: ThumbVariant = 0): void {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (variant === 0) {
    // A — THE CLAUSE: the term sheet, the consent clause marked in oxblood
    plate(ctx, W, H, 'gold');
    ctx.save();
    ctx.translate(W * 0.63, H * 0.42);
    ctx.rotate(-0.05);
    const sw = 700, sh = 430, sx = -sw / 2, sy = -sh / 2;
    ctx.fillStyle = rgba(PALETTE.shadow, 0.5);
    roundRect(ctx, sx + 14, sy + 18, sw, sh, 4); ctx.fill();
    paper(ctx, sx, sy, sw, sh, { r: 3, sheen: 0.8, aged: 0.6 });
    setFontTracked(ctx, 18, 600, 0.2); ctx.fillStyle = PALETTE.paperInkSoft;
    ctx.fillText('FUNDING AGREEMENT · SUMMARY OF TERMS', sx + 48, sy + 56);
    const rows: Array<[string, string]> = [
      ['01  COMMITMENT', 'funds the litigation expenses'],
      ['02  RECOVERY', 'a multiple of funded capital'],
      ['03  NON-RECOURSE', 'the claimant owes nothing'],
      ['04  SETTLEMENT', 'needs the funder\u2019s consent'],
      ['05  DURATION', 'until final resolution'],
    ];
    rows.forEach((r, i) => {
      const y = sy + 112 + i * 60;
      const hi = i === 3;
      setFont(ctx, 21, 600, FONT_MONO);
      if (hi) { ctx.fillStyle = rgba(PALETTE.wax, 0.16); ctx.fillRect(sx + 36, y - 28, sw - 72, 42); }
      ctx.fillStyle = hi ? PALETTE.wax : PALETTE.paperInkSoft;
      ctx.fillText(r[0], sx + 44, y);
      setFont(ctx, 20, 500, FONT_MONO);
      ctx.fillStyle = hi ? PALETTE.wax : PALETTE.paperInk;
      ctx.fillText(r[1], sx + 280, y);
    });
    seal(ctx, sx + sw - 80, sy + sh - 70, 42, { glyph: '§' });
    ctx.restore();
    brand(ctx, 48, 64);
    title(ctx, 'How to Underwrite a Lawsuit', 48, H - 110, 80, 1180);
    setFontTracked(ctx, 18, 600, 0.24); ctx.fillStyle = PALETTE.goldInk;
    ctx.fillText('THE CLAUSE THAT DECIDES WHO OWNS THE EXIT', 50, H - 28);
  } else if (variant === 1) {
    // B — THE NUMBER: $18,000,000,000 and the cracked seal
    plate(ctx, W, H, 'down');
    brand(ctx, 48, 64);
    extrude(ctx, '$18,000,000,000', 48, H * 0.5, 104, { depth: 10, align: 'left', face: PALETTE.goldDisplay, side: PALETTE.brassDeep });
    setFontTracked(ctx, 22, 600, 0.22); ctx.fillStyle = PALETTE.ink;
    ctx.fillText('GHOSTWRITTEN BY PLAINTIFF\u2019S COUNSEL', 52, H * 0.5 + 60);
    ctx.fillStyle = PALETTE.wax;
    ctx.fillRect(52, H * 0.5 + 76, 420, 4);
    // the seal, struck through
    ctx.save();
    ctx.translate(W - 170, H * 0.46);
    seal(ctx, 0, 0, 96, { glyph: '§' });
    inkStroke(ctx, [[-120, 60], [120, -60]], PALETTE.wax, 9, 1, [10, 10]);
    ctx.restore();
    title(ctx, 'A Verdict Is Not a Number', 48, H - 96, 72, 1000);
    setFontTracked(ctx, 18, 600, 0.24); ctx.fillStyle = PALETTE.goldInk;
    ctx.fillText('HOW TO UNDERWRITE A LAWSUIT', 50, H - 28);
  } else {
    // C — THE TWO RISKS: the counsel points at the two things that decide a return
    plate(ctx, W, H, 'up');
    title(ctx, 'Two Risks. One IRR.', 48, 150, 92, 620);
    setFontTracked(ctx, 20, 600, 0.24); ctx.fillStyle = PALETTE.goldInk;
    ctx.fillText('THE VERDICT \u00b7 THE CALENDAR', 50, 200);
    // the sheet with the two columns
    ctx.save();
    ctx.translate(W * 0.66, H * 0.56);
    ctx.rotate(0.025);
    const sw = 560, sh = 300, sx = -sw / 2, sy = -sh / 2;
    ctx.fillStyle = rgba(PALETTE.shadow, 0.5);
    roundRect(ctx, sx + 14, sy + 18, sw, sh, 4); ctx.fill();
    paper(ctx, sx, sy, sw, sh, { r: 3, sheen: 0.8 });
    const col = (i: number, head: string, line1: string, line2: string): void => {
      const x = sx + 36 + i * 250;
      setFontTracked(ctx, 20, 600, 0.18); ctx.fillStyle = i === 0 ? PALETTE.wax : PALETTE.brassDeep;
      ctx.fillText(head, x, sy + 64);
      setFont(ctx, 19, 600, FONT_MONO); ctx.fillStyle = PALETTE.paperInk;
      ctx.fillText(line1, x, sy + 116);
      ctx.fillText(line2, x, sy + 152);
      ctx.fillStyle = rgba(PALETTE.paperInk, 0.3); ctx.fillRect(x, sy + 190, 200, 2);
    };
    col(0, 'RIDES ON', 'one verdict', 'zero or a multiple');
    col(1, 'RESOLVES IN', 'a date, or none', 'no date, no exit');
    ctx.restore();
    drawCounsel2d(ctx, 230, H - 34, 1.8, 0, { pose: POSES.point, flip: false, shadow: 1, wordTexts: [], wordTimes: [], beatT: 0 });
    setFontTracked(ctx, 18, 600, 0.24); ctx.fillStyle = PALETTE.goldInk;
    ctx.fillText('HOW TO UNDERWRITE A LAWSUIT \u00b7 THE DATA DESK', 50, H - 28);
  }
  drawGrain(ctx, W, H, 0.05, 0);
  lightVignette(ctx, W, H, 0.3);
  ctx.restore();
}

export { softShadow, setFontItalic, FONT_UI };
