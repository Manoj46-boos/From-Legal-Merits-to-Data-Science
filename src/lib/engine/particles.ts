/**
 * World atmosphere: dust in the lamp light (the Chambers' only emitter).
 * Pure functions of (t, camState) — scrub-safe, capped particle count.
 */
import { PALETTE, rgba } from './theme';
import { hash01 } from './easing';
import { camState } from './effects';

export const PARTICLE_CAP = 90;
export type EmitterKind = 'dust' | 'none';

/** Statement frames (pure typography) get none; everything else gets dust. */
export function emitterKindFor(sceneType: string): EmitterKind {
  if (sceneType === 'bigText' || sceneType === 'stampCard' || sceneType === 'chapterCard' || sceneType === 'endScreen') return 'none';
  return 'dust';
}

const MOTES = Array.from({ length: PARTICLE_CAP }, (_, i) => ({
  x: hash01(i * 1.37 + 0.2), y: hash01(i * 2.11 + 0.7), r: 0.8 + hash01(i * 3.3) * 2.0,
  sp: 0.3 + hash01(i * 5.7) * 0.7, ph: hash01(i * 9.1) * 6.28, drift: hash01(i * 4.3) - 0.5,
}));

export function drawParticles(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, kind: EmitterKind, seed = 0): void {
  if (kind === 'none') return;
  const px = camState.dx * 0.35, py = camState.dy * 0.35;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const m of MOTES) {
    const yy = ((m.y + t * 0.000011 * m.sp + seed * 0.013) % 1);
    const xx = ((m.x + m.drift * t * 0.000004 + Math.sin(t / 3600 + m.ph) * 0.006) % 1 + 1) % 1;
    // the cone of light from the lamp (upper-left) down to the desk
    const inLight = xx < 0.72 && xx > (0.1 + yy * 0.3 - 0.25) && yy < 0.7;
    const x = W * xx + px, y = H * yy + py;
    ctx.globalAlpha = (inLight ? 0.55 : 0.16) * Math.sin(yy * Math.PI) * (0.45 + 0.55 * Math.sin(t / 1300 + m.ph));
    ctx.fillStyle = PALETTE.lamp;
    ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
void rgba;
