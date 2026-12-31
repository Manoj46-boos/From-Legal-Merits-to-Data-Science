/**
 * Statement scenes — the narrator's voice as typography on parchment:
 * bigText (the slam), quoteCard (the epigram).
 */
import { SceneCtx, declareOnScreenHeadline } from './scene-context';
import { PALETTE, rgba, setFont, setFontItalic, setFontTracked, FONT_DISPLAY, FONT_UI, paper, seal, mixHex } from './theme';
import { clamp01, easeOutCubic, easeInOutSine } from './easing';
import { room, land, src } from './scenes-common';
import { extrude, paperSheen, shockwave, sectionWipe, microShake } from './effects';
import { wrapText } from './charts';
import { registerRect } from './collision';

function statementFrame(g: SceneCtx, kicker: string, lines: string[], accent: string | null, opts: { italic?: boolean; size?: number; sheet?: boolean } = {}): void {
  const { ctx, W, H, t } = g;
  room(g, { plate: false, rays: true });
  const a = easeOutCubic(clamp01(t / 260));
  const sheet = { x: 160, y: 300, w: W - 320, h: 440 };
  ctx.save();
  ctx.globalAlpha = a;
  const shake = microShake(t, 0, 7);
  ctx.translate(shake.dx, shake.dy);
  ctx.translate(W / 2, sheet.y + sheet.h / 2);
  ctx.scale(1.06 - 0.06 * a, 1.06 - 0.06 * a);
  ctx.translate(-W / 2, -(sheet.y + sheet.h / 2));
  if (opts.sheet !== false) {
    paper(ctx, sheet.x, sheet.y, sheet.w, sheet.h, { r: 4, sheen: 1 });
    paperSheen(ctx, sheet.x, sheet.y, sheet.w, sheet.h, t, 180, 900, 0.3);
  }
  // a giant ghost § behind the type
  ctx.save();
  ctx.globalAlpha = 0.08 * a;
  setFont(ctx, 900, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.paperInk;
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText('§', sheet.x + sheet.w - 40, sheet.y + sheet.h / 2 + 60);
  ctx.restore();
  setFontTracked(ctx, 24, 600, 0.22);
  ctx.fillStyle = PALETTE.wax;
  ctx.fillText(kicker.toUpperCase(), sheet.x + 90, sheet.y + 78);
  ctx.fillStyle = rgba(PALETTE.paperInk, 0.35);
  ctx.fillRect(sheet.x + 90, sheet.y + 96, 2, sheet.h - 150);
  let yy = sheet.y + 190;
  const size = opts.size ?? 96;
  lines.forEach((ln, i) => {
    if (!ln) return;
    const la = easeOutCubic(clamp01((t - 120 - i * 180) / 420));
    ctx.save(); ctx.globalAlpha = la; ctx.translate(0, (1 - la) * 26);
    if (opts.italic) setFontItalic(ctx, size, 700); else setFont(ctx, size, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.paperInk;
    let ss = size;
    while (ctx.measureText(ln).width > sheet.w - 260 && ss > 44) { ss -= 2; if (opts.italic) setFontItalic(ctx, ss, 700); else setFont(ctx, ss, 700, FONT_DISPLAY); }
    ctx.fillText(ln, sheet.x + 150, yy);
    ctx.restore();
    yy += size * 1.12;
  });
  if (accent) {
    const la = easeOutCubic(clamp01((t - 120 - lines.length * 180) / 420));
    ctx.save(); ctx.globalAlpha = la; ctx.translate(0, (1 - la) * 26);
    if (opts.italic) setFontItalic(ctx, size, 700); else setFont(ctx, size, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.wax;
    ctx.fillText(accent, sheet.x + 150, yy);
    ctx.restore();
  }
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(sheet.x + 150, yy + 30, 280 * easeOutCubic(clamp01((t - 300) / 600)), 4);
  if (t > 420) seal(ctx, sheet.x + sheet.w - 150, sheet.y + sheet.h - 120, Math.min(56, 56 * clamp01((t - 420) / 240) * 1.6), { glyph: '§' });
  ctx.restore();
  // the gavel lands with the cut
  if (t < 420) shockwave(ctx, W / 2, sheet.y + sheet.h / 2, t, 60, 420, 0.55, PALETTE.brassDeep);
  declareOnScreenHeadline([...lines, accent ?? ''].filter(Boolean).join(' '));
  registerRect('statement-sheet', sheet.x, sheet.y, sheet.w, sheet.h);
  src(g, 0.75);
}

export function bigTextScene(g: SceneCtx): void {
  const lines = ((g.s.lines as string[]) ?? []).filter(Boolean);
  statementFrame(g, String(g.s.kicker ?? 'THE STATEMENT'), lines, (g.s.accent as string) ?? null, { size: Number(g.s.size ?? 96) });
}

export function quoteCardScene(g: SceneCtx): void {
  const lines = ((g.s.lines as string[]) ?? []).filter(Boolean);
  statementFrame(g, String(g.s.kicker ?? 'THE EPIGRAM'), lines, (g.s.accent as string) ?? null, { italic: true, size: 104 });
}
void wrapText; void sectionWipe; void easeInOutSine; void FONT_UI; void mixHex;
