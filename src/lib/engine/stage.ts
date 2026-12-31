/**
 * The stage — the Chambers room's architecture in depth planes:
 *   back wall  (depth 0.5): three arched windows glowing with the chapter tone
 *   the desk   (depth 1.25): the foreground ledge the presenter stands behind
 * drawStageWorld paints all of it for a frame; scenes paint paintBg() first.
 */
import { PALETTE, rgba, drawChapterRoom, roundRect } from './theme';
import { applyDepth, depthShift } from './effects';
import { camState } from './effects';

export function drawStageWorld(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, family: string | null = null, tone?: string): void {
  // back wall
  ctx.save();
  applyDepth(ctx, depthShift(0.55));
  drawChapterRoom(ctx, W, H, family, tone);
  // a wainscot rail on the back wall
  ctx.fillStyle = rgba(PALETTE.brass, 0.16);
  ctx.fillRect(-80, H * 0.63, W + 160, 2);
  ctx.restore();
  // the desk ledge
  ctx.save();
  applyDepth(ctx, depthShift(1.22));
  const y = H * 0.66;
  const g = ctx.createLinearGradient(0, y, 0, H + 40);
  g.addColorStop(0, '#1B5E5E');
  g.addColorStop(0.08, '#12464A');
  g.addColorStop(1, '#0B262A');
  ctx.fillStyle = g;
  ctx.fillRect(-120, y, W + 240, H + 80);
  ctx.fillStyle = rgba(PALETTE.brass, 0.45);
  ctx.fillRect(-120, y - 1, W + 240, 3);
  // the lamp's reflection on the desk
  const lx = W * (0.26 + Math.sin(t / 9000) * 0.01) - camState.dx * 0.2;
  const rg = ctx.createRadialGradient(lx, y + 20, 0, lx, y + 20, 420);
  rg.addColorStop(0, rgba(PALETTE.lamp, 0.10));
  rg.addColorStop(1, rgba(PALETTE.lamp, 0));
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.ellipse(lx, y + 24, 420, 30, 0, 0, Math.PI * 2); ctx.fill();
  // the desk's leather blotter — a whisper, never a panel
  const bl = ctx.createLinearGradient(0, y + 30, 0, y + 120);
  bl.addColorStop(0, rgba('#05181A', 0.28)); bl.addColorStop(1, rgba('#05181A', 0));
  ctx.fillStyle = bl;
  roundRect(ctx, W * 0.22, y + 30, W * 0.56, 90, 10);
  ctx.fill();
  ctx.restore();
}
