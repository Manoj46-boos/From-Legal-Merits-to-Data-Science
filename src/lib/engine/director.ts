/**
 * The Director — draws any frame of the film at time t.
 *
 * Scene registry, scene-group persistence (beats sharing a sceneKey, capped at
 * 6s/8s so no tableau outstays its welcome), the camera (operator grammar:
 * whip-truck on cuts, one hero move per chapter, exit rotation, sentence
 * heartbeat), the cut treatments (gavel slam for statements; punch / page-turn
 * / ink-veil rotating for everything else), chapter cards, captions, lockup,
 * progress rail, dust, grain and the global fades.
 */
import { clamp01, easeInQuad, easeInOutSine, easeOutCubic, hash01, hashStr } from './easing';
import { PALETTE, paintBg, rgba, FONT_DISPLAY, setFont, setFontTracked } from './theme';
import { wrapText } from './charts';
import { camState, guardCamState, drawGrain, lightVignette, dofPass, depthShift, scalePunch, impactRing, shockwave, pageTurn, sectionWipe, paperSheen } from './effects';
import { drawParticles, emitterKindFor } from './particles';
import { drawCaptions, drawChapterCard, drawWatermark, drawChapterLabel, drawProgressBar } from './textfx';
import { Timeline, beatAt } from './timeline';
import { SceneCtx, SceneDrawer, REACTIONS, reactionAt, resetHeadlineDedup } from './scene-context';
import { frameClock } from './theme';
import { collisionGuard, resetGuard, setGuardCamera, setGuardOverlay, collectViolations, registeredAreaFraction, withoutTextCapture, framePapers } from './collision';
import { resetFigureRegistry } from './scale-law';
import { setFrameContext, resetOccupancy, familyOf } from './composition';
import { resetPropLedger, resetPropDraws } from './scene-props';
import { drawStageWorld } from './stage';
import { extrude } from './effects';
import { SCENES } from './scenes';

export interface RenderOptions {
  captions: 'karaoke' | 'simple' | 'off';
  channelName: string;
  nextVideoTitle: string;
  watermark: boolean;
  progressBar: boolean;
}

/** The chapter colour journey: brass docket → verdigris asset → steel machine → oxblood swamp → brass marble → oxblood adversary → verdigris protocol → brass chambers. */
export const CHAPTER_TONES: Array<'up' | 'down' | 'gold' | 'neutral'> = ['gold', 'up', 'neutral', 'down', 'gold', 'down', 'up', 'gold'];

interface Group { startMs: number; endMs: number; beatIdx: number }

export function computeGroups(tl: Timeline): Group[] {
  const groups: Group[] = [];
  const STILL_CAP_MS = 6000, DATA_CAP_MS = 8000;
  const STILL_TYPES = new Set(['bigText', 'quoteCard', 'filingCards']);
  const capFor = (type?: string): number => (type && STILL_TYPES.has(type) ? STILL_CAP_MS : DATA_CAP_MS);
  let i = 0;
  while (i < tl.beats.length) {
    const key = tl.beats[i].beat.scene.sceneKey;
    let end = i;
    while (end + 1 < tl.beats.length && tl.beats[end + 1].beat.scene.sceneKey === key) end++;
    const noCap = tl.beats.slice(i, end + 1).some((b) => (b.beat.scene as { opening?: boolean }).opening === true);
    const SCENE_CAP = capFor(tl.beats[i].beat.scene.type);
    const seams: number[] = [];
    for (let b = i; b <= end; b++) {
      const beat = tl.beats[b];
      seams.push(beat.startMs);
      if (beat.endMs - beat.startMs > SCENE_CAP) for (const s of beat.sentences.slice(1)) seams.push(s.startMs);
    }
    const runStart = seams[0], runEnd = tl.beats[end].endMs;
    if (noCap) { groups.push({ startMs: runStart, endMs: runEnd, beatIdx: i }); i = end + 1; continue; }
    let gFrom = runStart;
    while (gFrom < runEnd) {
      let gTo = gFrom;
      for (const cand of seams) if (cand > gFrom && cand - gFrom <= SCENE_CAP) gTo = cand;
      if (runEnd - gFrom <= SCENE_CAP) gTo = runEnd;
      if (gTo <= gFrom) gTo = runEnd;
      groups.push({ startMs: gFrom, endMs: gTo, beatIdx: i });
      gFrom = gTo;
    }
    i = end + 1;
  }
  return groups;
}

let cachedTimeline: Timeline | null = null;
let cachedGroups: Group[] = [];
export function groupsFor(tl: Timeline): Group[] {
  if (cachedTimeline !== tl) { cachedGroups = computeGroups(tl); cachedTimeline = tl; }
  return cachedGroups;
}
function groupAt(tl: Timeline, tMs: number): Group | null {
  const gs = groupsFor(tl);
  let lo = 0, hi = gs.length - 1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; const g = gs[mid]; if (tMs < g.startMs) hi = mid - 1; else if (tMs >= g.endMs) lo = mid + 1; else return g; }
  return gs.length ? gs[Math.min(gs.length - 1, Math.max(0, lo))] : null;
}

interface FlatSentence { lineId: string; startMs: number; endMs: number }
let cachedSentTl: Timeline | null = null, cachedSentences: FlatSentence[] = [];
function sentencesFor(tl: Timeline): FlatSentence[] {
  if (cachedSentTl !== tl) {
    cachedSentences = [];
    for (const b of tl.beats) for (const s of b.sentences) cachedSentences.push({ lineId: s.lineId, startMs: s.startMs, endMs: s.startMs + s.audioDurMs });
    cachedSentTl = tl;
  }
  return cachedSentences;
}

export const sceneRenderErrors: { scene: string; message: string }[] = [];

/** ONE hero camera gesture per chapter. */
const HERO_MOVES: Record<number, { scene: string; move: 'pullback' | 'push' | 'truck'; amt: number }> = {
  0: { scene: 'termSheet', move: 'push', amt: 0.05 },
  1: { scene: 'durationDemo', move: 'truck', amt: 45 },
  2: { scene: 'pwermTree', move: 'push', amt: 0.035 },
  3: { scene: 'twoDoors', move: 'truck', amt: -40 },
  4: { scene: 'billPage', move: 'push', amt: 0.035 },
  5: { scene: 'counts', move: 'truck', amt: 40 },
  6: { scene: 'twoRiskGrid', move: 'push', amt: 0.03 },
  7: { scene: 'termSheet', move: 'pullback', amt: 0.06 },
};

function camera(ctx: CanvasRenderingContext2D, gt: number, groupDur: number, sceneType: string, chapterIdx: number, groupIdx: number,
  sceneKey: string, isFinalGroup: boolean, runT: number, runDur: number, isRunEnd: boolean, isRunStart: boolean, sentPulse: number, tone: string, sentIdx = 0, sentT = 0, sentDur = 0): void {
  const p = clamp01(gt / Math.max(1, groupDur));
  const isStatement = sceneType === 'bigText' || sceneType === 'quoteCard';
  const isStatementCut = isStatement || sceneType === 'filingCards';
  let camScale: number;
  if (isStatement) {
    const rel = easeInOutSine(clamp01((runT - 500) / Math.max(1, Math.min(3600, runDur - 500))));
    camScale = 0.965 + 0.075 * rel;
  } else if (sceneType === 'host' || sceneType === 'commentPrompt' || sceneType === 'endScreen') {
    camScale = 1.0 + 0.035 * easeInOutSine(p);
  } else {
    camScale = 0.985 + 0.06 * easeInOutSine(p);
  }
  if (isStatement && runT > 500 && runT < 1200) camScale *= 1 - 0.02 * Math.sin(((runT - 500) / 700) * Math.PI);
  const driftK = isStatement ? 0.15 : 0.5;
  let camX = Math.sin(gt / 1430) * 30 * driftK;     // 9 s float, ±15 px
  let camY = Math.cos(gt / 1900) * 16 * driftK;     // 12 s float, ±8 px
  // SENTENCE GRAMMAR (retention pacing): every sentence onset earns its own camera move — a truck toward the
  // new idea, a push onto it, or a pull back with a counter-truck — eased over 1.4 s and held until the next sentence.
  if (!isStatement && sentT < 60000) {
    const k = easeInOutSine(clamp01(sentT / 1400)) + 0.05 * Math.max(0, sentT - 1400) / 1000;   // then ~2 px/s onward (layouts keep 80–120 px margins; the beat's exit move adds more)
    const kind = ((sentIdx % 3) + 3) % 3;
    if (kind === 0) camX += 40 * k;
    else if (kind === 1) camScale *= 1 + 0.032 * Math.min(k, 1.35);
    else { camX -= 26 * k; camScale *= 1 - 0.012 * Math.min(k, 1.35); }   // leftward truck 40 → 26 px (review round 1: with the group push it took the x=120 headline off-frame)
    // a long sentence (or a long pause after one) gets further moves at 7 s and 13 s, so no framing holds past ~13 s
    camScale *= 1 + 0.02 * easeInOutSine(clamp01((sentT - 7000) / 1400));
    camX += 24 * easeInOutSine(clamp01((sentT - 13000) / 1400));
  }
  camScale *= 1 + 0.008 * sentPulse;
  camY -= 3 * sentPulse;
  if (gt < 300 && isRunStart) {
    const dir = groupIdx % 2 === 0 ? 1 : -1;
    camX += dir * 80 * (1 - easeOutCubic(clamp01(gt / 300)));
  }
  let roll = 0;
  const hero = HERO_MOVES[chapterIdx];
  if (hero && hero.scene === sceneType) {
    const e = easeInOutSine(p);
    if (hero.move === 'pullback') camScale -= hero.amt * e;
    else if (hero.move === 'push') camScale += hero.amt * e;
    else { camX += hero.amt * (e - 0.5); roll = 0.2 * (Math.PI / 180) * Math.sin(Math.PI * e); }
  }
  if (groupDur >= 9000) {
    const reP = clamp01((gt - groupDur * 0.5) / 2400);
    if (reP > 0) {
      const dir = hash01(groupIdx * 13.7 + sceneKey.length * 3.1) > 0.5 ? 1 : -1;
      camX += dir * 16 * easeOutCubic(reP);
      camScale *= 1 + 0.008 * easeOutCubic(reP);
    }
  }
  const rP = reactionAt(sceneKey, gt, groupDur);
  const prX = camX, prY = camY, prS = camScale;
  if (rP > 0) {
    const spec = REACTIONS[sceneKey];
    const rs = 1 + spec.amp * rP;
    camX = camX * rs + (960 - spec.px) * (rs - 1);
    camY = camY * rs + (540 - spec.py) * (rs - 1);
    camScale *= rs;
  }
  let charExit = 0;
  if (groupDur > 1400 && !isFinalGroup && isRunEnd) {
    const exitP = clamp01((gt - (groupDur - 420)) / 420);
    const exitStyle = (groupIdx % 4 + 4) % 4;
    if (exitP > 0) {
      const e = Math.pow(exitP, 1.5);
      if (exitStyle === 0) { camX -= 26 * easeInQuad(exitP); camScale *= 1 - 0.012 * exitP; }
      else if (exitStyle === 1) camScale *= 1 - 0.02 * e;
      if (exitStyle === 3) { charExit = e; camX -= 26 * easeInQuad(exitP); camScale *= 1 - 0.012 * exitP; }
    }
  }
  // a push must not lift the headline into the corner lockup: hold y≈150 in place
  if (camScale > 1.08) camY += 390 * camScale - 424;
  // FRAME-EDGE CLAMP (review round 1, F-54): every leftward term summed — the third-sentence truck, the float, the
  // re-frame, the exit truck — may not carry the frame more than 60 px left, and never so far that the layouts' 120 px
  // left margin (the headline) leaves the frame. Design x = 120 lands at 960 + camX − 840·camScale on screen, so the
  // bound tightens with the zoom: −60 while camScale ≤ 1.119, rising to ≈ +26 at 1.16 (a −60 truck at 1.10 still put
  // the pwermTree headline 18 px off-frame, measured 7:15–7:17). Keeps x = 120 at ≥ 10 px inside the frame.
  camX = Math.max(camX, -60, 840 * camScale - 950);
  camState.exitCharP = charExit;
  camState.dx = camX * camScale; camState.dy = camY * camScale; camState.scale = camScale;
  guardCamState.dx = rP > 0 ? prX : camX; guardCamState.dy = rP > 0 ? prY : camY; guardCamState.scale = rP > 0 ? prS : camScale;
  if (camScale > 1.25) camScale = 1.25;
  ctx.translate(960 + camX, 540 + camY);
  ctx.scale(camScale, camScale);
  ctx.translate(-960, -540);
  if (roll !== 0) { ctx.translate(960, 540); ctx.rotate(roll); ctx.translate(-960, -540); }
  void depthShift; void tone;
}

function chapterEntry(ctx: CanvasRenderingContext2D, W: number, H: number, gt: number): void {
  if (gt < 0 || gt > 520) return;
  sectionWipe(ctx, W, H, gt * 0.6, 320, 0.5);
}

/** Draw one complete frame at absolute time tMs (design grid 1920×1080). */
export function drawFrame(ctx: CanvasRenderingContext2D, tl: Timeline, tMs: number, opts: RenderOptions): void {
  const W = 1920, H = 1080;
  const t = clamp01(tMs / Math.max(1, tl.durationMs)) * tl.durationMs;
  ctx.save();
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const sx = ctx.canvas.width / 1920, sy = ctx.canvas.height / 1080;
  ctx.fillStyle = PALETTE.bgTop;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.scale(sx, sy);
  resetGuard(`t=${Math.round(t)}ms`);
  frameClock.t = t;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = PALETTE.bgBottom; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
  resetFigureRegistry(); resetOccupancy(); resetPropLedger(); resetPropDraws(); resetHeadlineDedup();
  const beat = beatAt(tl, t);
  const group = groupAt(tl, t);
  if (!beat || !group) { ctx.restore(); ctx.restore(); ctx.save(); paintBg(ctx, 1920, 1080, t); ctx.restore(); return; }
  const gt = t - group.startMs;
  const groupDur = Math.max(1, group.endMs - group.startMs);
  const bt = t - beat.startMs;
  const beatDur = Math.max(1, beat.endMs - beat.startMs);
  const sceneType = beat.beat.scene.type as string;
  setFrameContext({ W, H, sceneKey: beat.beat.scene.sceneKey ?? sceneType, sceneType, family: familyOf(sceneType), t });
  const chapterTone = CHAPTER_TONES[Math.min(beat.origChapter, CHAPTER_TONES.length - 1)];
  const wordTimes: number[] = [], wordTexts: string[] = [];
  let speaking = false;
  for (const s of beat.sentences) {
    const sLocal = s.startMs - beat.startMs;
    if (bt >= sLocal - 60 && bt <= sLocal + s.audioDurMs + 200) speaking = true;
    for (const w of s.words) { const wt = sLocal + w.t; if (wt >= bt - 2000 && wt <= bt + 400) { wordTimes.push(wt); wordTexts.push(w.w); } if (wt > bt + 400) break; }
  }
  const flat = sentencesFor(tl);
  let sIdx = -1;
  for (let i = 0; i < flat.length; i++) { if (flat[i].startMs <= t) sIdx = i; else break; }
  const activeSent = sIdx >= 0 ? flat[sIdx] : null;
  let sentPulse = 0;
  for (const s of flat) { const bellT = 1 - Math.abs(s.endMs - t) / 260; if (bellT > 0) sentPulse = Math.max(sentPulse, Math.sin(Math.PI * clamp01(bellT))); }
  let sentenceOnsets = 0;
  for (const s of beat.sentences) if (t >= s.startMs) sentenceOnsets++;
  const sentenceIndex = Math.max(0, sentenceOnsets - 1);
  const sentenceOnsetT = activeSent ? Math.max(0, bt - (activeSent.startMs - beat.startMs)) : bt;
  const groupFirstBeat = tl.beats[group.beatIdx];
  const sceneProps: Record<string, any> = groupFirstBeat && groupFirstBeat !== beat ? { ...groupFirstBeat.beat.scene, ...beat.beat.scene } : beat.beat.scene;
  const allGroups = groupsFor(tl);
  const groupIdx = allGroups.indexOf(group);
  const runGroups = allGroups.filter((gr) => gr.beatIdx === group.beatIdx);
  const runT = runGroups.length ? t - runGroups[0].startMs : gt;
  const runDur = runGroups.length ? Math.max(1, runGroups[runGroups.length - 1].endMs - runGroups[0].startMs) : groupDur;
  const isRunStart = runGroups.length === 0 || runGroups[0] === group;
  const isRunEnd = runGroups.length === 0 || runGroups[runGroups.length - 1] === group;
  const g: SceneCtx = {
    ctx, W, H, beatT: bt, t: bt, sceneT: bt + (beat.startMs - groupFirstBeat.startMs), d: groupDur, p: clamp01(gt / groupDur), beatP: clamp01(bt / beatDur),
    s: sceneProps, beat: beat.beat, speaking, wordTimes, wordTexts, gWordTimes: wordTimes.map((wt) => wt + (beat.startMs - group.startMs)),
    sentenceId: activeSent?.lineId, prevSentenceId: sIdx >= 1 ? flat[sIdx - 1].lineId : undefined,
    sentenceT: activeSent ? t - activeSent.startMs : undefined, sentenceDurMs: activeSent ? activeSent.endMs - activeSent.startMs : undefined,
    runT, runDur, stageT: runT, sentenceIndex, sentenceOnsetT,
    channelName: opts.channelName, nextVideoTitle: opts.nextVideoTitle, chapterTone: chapterTone, chapterIdx: beat.origChapter,
  };
  ctx.save();
  camera(ctx, gt, groupDur, sceneType, beat.chapter, groupIdx, beat.beat.scene.sceneKey, groupIdx === allGroups.length - 1, runT, runDur, isRunEnd, isRunStart, sentPulse, chapterTone, sentenceIndex, sentenceOnsetT, activeSent ? activeSent.endMs - activeSent.startMs : 0);
  const isStatementCut = sceneType === 'bigText' || sceneType === 'quoteCard';
  const treat: 'slam' | 'punch' | 'page' | 'ink' = isStatementCut ? 'slam' : (['punch', 'page', 'ink'] as const)[((groupIdx % 3) + 3) % 3];
  const punchAmp = isStatementCut && isRunStart ? 0.075 : 0.045;
  const punch = treat === 'slam' || treat === 'punch' ? scalePunch(gt, isStatementCut ? 240 : 200, punchAmp) : 1;
  if (punch !== 1) { ctx.translate(960, 540); ctx.scale(punch, punch); ctx.translate(-960, -540); }
  if (treat === 'ink' && gt < 220) {
    const ip = easeOutCubic(gt / 220);
    ctx.fillStyle = rgba(PALETTE.bgTop, 0.55 * (1 - ip));
    ctx.fillRect(-96, -96, 1920 + 192, 1080 + 192);
  }
  // re-hooks at 30/60/90% + the 90s pattern interrupt
  for (const mk of [0.3, 0.6, 0.9]) {
    const age = tMs - tl.durationMs * mk;
    if (age >= 0 && age < 360) { const hp = 1 + 0.016 * Math.sin((age / 360) * Math.PI); ctx.translate(960, 540); ctx.scale(hp, hp); ctx.translate(-960, -540); break; }
  }
  {
    const PERIOD = 90000, mark = Math.round(tMs / PERIOD) * PERIOD, ageI = tMs - mark;
    if (mark > 0 && ageI >= 0 && ageI < 400) { const ip = ageI / 400; const hpI = 1 + 0.014 * Math.sin(ip * Math.PI); ctx.translate(960, 540); ctx.scale(hpI, hpI); ctx.translate(-960, -540); }
  }
  // sentence nod + word pulse
  if (activeSent) {
    const nod = Math.sin(clamp01((t - activeSent.startMs) / 240) * Math.PI);
    let pulse = 0;
    for (let i = wordTimes.length - 1; i >= 0; i--) { const age = bt - wordTimes[i]; if (age >= 0 && age < 200 && wordTexts[i].length >= 3) { pulse = Math.sin((age / 200) * Math.PI); break; } if (age >= 200) break; }
    if (nod > 0.001 || pulse > 0.001) { const dir = sIdx % 2 === 0 ? 1 : -1; ctx.translate(960 + dir * 8 * nod, 540); ctx.scale(1 + 0.003 * nod + 0.004 * pulse, 1 + 0.003 * nod + 0.004 * pulse); ctx.translate(-960, -540); }
  }
  if (collisionGuard.enabled) collisionGuard.outerMatrix = ctx.getTransform();   // v2: the camera matrix text capture strips
  const drawer = SCENES[sceneType] ?? SCENES.host;
  // LIVING LIGHT: a soft sweep crosses every sheet every ~6–8 s, staggered per sheet, so no paper sits still between sentences
  for (const p of framePapers) { if (p.w < 240 || p.h < 80) continue; const period = 6400 + (Math.round(p.x) % 5) * 420; const ph = (t + p.x * 2.7 + p.y * 1.3) % period; if (ph < 1100) paperSheen(ctx, p.x, p.y, p.w, p.h, t, t - ph, 1100, p.soft ? 0.06 : 0.085); }
  const inChapterCard = tl.chapterCards.some((c) => t >= c.startMs && t < c.endMs);
  try {
    g.chapterTone = chapterTone;
    if (inChapterCard) paintBg(ctx, 1920, 1080, gt, chapterTone);
    else drawer(g);
  } catch (err) {
    const sceneId = `ch${beat.chapter + 1}·${sceneType}@${(t / 1000).toFixed(1)}s`;
    if (!sceneRenderErrors.some((e) => e.scene === sceneId)) { const msg = err instanceof Error ? err.message : String(err); sceneRenderErrors.push({ scene: sceneId, message: msg }); console.warn(`[director] scene render error (${sceneId}):`, msg); }
    let recovered = false;
    try { g.chapterTone = chapterTone; if (inChapterCard) paintBg(ctx, 1920, 1080, gt, chapterTone); else drawer(g); recovered = true; } catch { /* interstitial */ }
    if (!recovered) {
      paintBg(ctx, 1920, 1080, gt, chapterTone);
      const fallback = ((beat.beat as { vo?: string }).vo || '').split(/(?<=[.?!])\s+/)[0] || 'THE PICTURE CONTINUES';
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      setFont(ctx, 60, 700, FONT_DISPLAY);
      const fl = wrapText(ctx, fallback, 1480, 60, 700, FONT_DISPLAY);
      fl.forEach((ln, li) => ctx.fillText(ln, 960, 470 + li * 78));
      ctx.restore();
    }
  }
  if (emitterKindFor(sceneType) !== 'none' && !inChapterCard) drawParticles(ctx, 1920, 1080, t, 'dust', beat.chapter * 13 + 7);
  ctx.restore();
  // reaction close-up: DOF + veil, composited in screen space
  let reactionNow = 0;
  {
    const rP = reactionAt(beat.beat.scene.sceneKey, gt, groupDur);
    if (rP > 0.04) {
      const spec = REACTIONS[beat.beat.scene.sceneKey];
      const sc = camState.scale, camXs = camState.dx / sc, camYs = camState.dy / sc;
      const cx = 960 + camXs + sc * ((spec?.px ?? 960) - 960), cy = 540 + camYs + sc * ((spec?.py ?? 540) - 140 - 540);
      dofPass(ctx, W, H, rP * 0.45, { x: cx, y: cy, r: 620 * sc });
      const veil = ctx.createRadialGradient(cx, cy, 340 * sc, cx, cy, 1250 * sc);
      veil.addColorStop(0, 'rgba(4,16,15,0)'); veil.addColorStop(1, rgba(PALETTE.shadow, 0.28 * rP));
      ctx.fillStyle = veil; ctx.fillRect(0, 0, W, H);
    }
    reactionNow = rP;
  }
  // exit / enter veils — chapter boundaries only; the K-wipe sibling (§ sweep) closes
  {
    const nextG = allGroups[groupIdx + 1];
    const isChapterBoundary = !nextG || (tl.beats[nextG.beatIdx]?.chapter !== beat.chapter);
    const exitStyle = ((groupIdx % 3) + 3) % 3;
    let veil = 0;
    if (groupDur > 1400 && isRunEnd) {
      const exitP = clamp01((gt - (groupDur - 420)) / 420);
      const cap = reactionNow > 0.04 ? 0 : isChapterBoundary ? 0.42 : exitStyle === 2 ? 0.3 : 0;
      veil = Math.max(veil, cap * Math.pow(exitP, 1.6));
      if (exitStyle === 2 && exitP > 0 && reactionNow <= 0.04 && isRunEnd && !isChapterBoundary) sectionWipe(ctx, W, H, exitP * 420 * 1.6, 300, 0.45);
      if (exitStyle === 2 && exitP > 0 && isChapterBoundary) sectionWipe(ctx, W, H, exitP * 420 * 1.6, 300, 0.6);
    }
    if (treat === 'page' && gt < 420 && isRunStart) pageTurn(ctx, W, H, gt, 420, groupIdx % 2 === 0 ? 1 : -1);
    const enterP = clamp01(gt / 140);
    veil = Math.max(veil, 0.12 * (1 - enterP));
    if (veil > 0.004) { ctx.save(); ctx.globalAlpha = veil; ctx.fillStyle = PALETTE.bgTop; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
  {
    const firstBeatOfChapter = tl.beats.find((b) => b.chapter === beat.chapter);
    if (firstBeatOfChapter && group.beatIdx === tl.beats.indexOf(firstBeatOfChapter)) chapterEntry(ctx, W, H, gt);
  }
  if (collisionGuard.enabled) setGuardCamera(guardCamState.dx, guardCamState.dy, guardCamState.scale);
  for (const cc of tl.chapterCards) {
    if (t >= cc.startMs && t < cc.endMs) {
      setGuardOverlay(true);
      drawChapterCard(ctx, W, H, t - cc.startMs, cc.endMs - cc.startMs, cc.index + 1, cc.title, cc.act, CHAPTER_TONES[Math.min(tl.beats.find((b) => b.chapter === cc.chapter)?.origChapter ?? cc.chapter, CHAPTER_TONES.length - 1)], tl.chapters.length);
    }
  }
  {
    const chIdx = tl.chapters.findIndex((c) => t >= c.startMs && t < c.endMs);
    if (chIdx >= 0) {
      const chT = t - tl.chapters[chIdx].startMs;
      const inCard = tl.chapterCards.some((c) => t >= c.startMs && t < c.endMs);
      if (!inCard && chT < 5200 && chIdx > 0) drawChapterLabel(ctx, W, `${tl.chapters[chIdx].act} · ${tl.chapters[chIdx].title}`, chT);
    }
  }
  // the opening stinger — the brand plate holds while the first scene settles under it
  if (t < 1500) {
    const sa = 1 - clamp01((t - 850) / 650);
    ctx.save();
    ctx.globalAlpha = sa;
    ctx.fillStyle = PALETTE.bgTop;
    ctx.fillRect(0, 0, W, H);
    drawStageWorld(ctx, W, H, t, null, 'gold');
    const lamp = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.42);
    lamp.addColorStop(0, rgba(PALETTE.lamp, 0.16)); lamp.addColorStop(1, rgba(PALETTE.lamp, 0));
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);
    const pe = easeOutCubic(clamp01(t / 500));
    extrude(ctx, '§', W / 2 + 10, H / 2 + 60 + (1 - pe) * 30, 260, { depth: 14, face: PALETTE.goldDisplay, side: PALETTE.brassDeep, tilt: 0.5, alpha: pe });
    ctx.globalAlpha = sa * clamp01((t - 300) / 500);
    setFontTracked(ctx, 30, 600, 0.3); ctx.fillStyle = PALETTE.ink; ctx.textAlign = 'center';
    ctx.fillText(String(opts.channelName ?? '').toUpperCase(), W / 2, H / 2 + 150);
    ctx.fillStyle = rgba(PALETTE.brass, 0.9);
    ctx.fillRect(W / 2 - 180 * pe, H / 2 + 172, 360 * pe, 3);
    setFontTracked(ctx, 22, 600, 0.26); ctx.fillStyle = PALETTE.goldInk;
    ctx.fillText('HOW TO UNDERWRITE A LAWSUIT', W / 2, H / 2 + 214);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  const oneRow = !isStatementCut && sceneType !== 'filingCards';
  withoutTextCapture(ctx, () => drawCaptions(ctx, W, H, t, tl.captionLines, { mode: opts.captions, maxRows: oneRow ? 1 : 2, maxWords: oneRow ? 6 : 8, dedup: true }));
  const chromeA = registeredAreaFraction(1920, 1080) < 0.18 ? 0.5 : 1;
  if (opts.watermark && sceneType !== 'endScreen') { ctx.save(); if (chromeA < 1) ctx.globalAlpha = chromeA; withoutTextCapture(ctx, () => drawWatermark(ctx, W, opts.channelName)); ctx.restore(); }
  if (opts.progressBar) { ctx.save(); if (chromeA < 1) ctx.globalAlpha = chromeA; drawProgressBar(ctx, W, H, t / tl.durationMs, tl.chapters.slice(1).map((c) => c.startMs / tl.durationMs)); ctx.restore(); }
  if (collisionGuard.enabled) collectViolations();
  drawGrain(ctx, W, H, isStatementCut ? 0.04 : 0.055, t);
  lightVignette(ctx, W, H, sceneType === 'endScreen' ? 0.3 : 0.22);
  const fadeIn = 1 - clamp01(t / 320);
  const fadeOut = clamp01((t - (tl.durationMs - 1100)) / 1100);
  const veil = Math.max(fadeIn, fadeOut);
  if (veil > 0.001) {
    const brandPlate = fadeIn > 0.5;
    ctx.fillStyle = rgba(PALETTE.bgTop, brandPlate ? 1 : veil);
    ctx.fillRect(0, 0, W, H);
    if (brandPlate) extrude(ctx, '§', W / 2, H / 2 + 80, 300, { depth: 14, face: PALETTE.goldDisplay, side: PALETTE.brassDeep, tilt: 0.5 });
  }
  if (treat === 'slam' && gt < 420 && isRunStart) shockwave(ctx, 960, 520, gt, 40, 420, 0.5, PALETTE.brassDeep);
  if (treat === 'punch' && gt < 320 && isRunStart) impactRing(ctx, 960, 540, gt, 0, 320, 1.2, PALETTE.brass);
  ctx.restore();
  ctx.restore();
  void drawStageWorld; void easeOutCubic; void hashStr;
}

/** Draws the studio's idle frame before a timeline exists. */
export function drawIdleFrame(ctx: CanvasRenderingContext2D, tMs: number, channelName: string): void {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  camState.dx = 0; camState.dy = 0; camState.scale = 1;
  ctx.save(); ctx.scale(W / 1920, H / 1080);
  paintBg(ctx, 1920, 1080, tMs, 'gold');
  drawStageWorld(ctx, 1920, 1080, tMs, null, 'gold');
  ctx.textAlign = 'center';
  extrude(ctx, '§', 960, 360, 200, { depth: 12, face: PALETTE.goldDisplay, side: PALETTE.brassDeep });
  setFont(ctx, 76, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('How to Underwrite a Lawsuit', 960, 540);
  setFont(ctx, 34, 600);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('structure · calendar · verification — how a court case becomes an institutional asset', 960, 600);
  setFont(ctx, 30, 600);
  ctx.fillStyle = PALETTE.goldInk;
  ctx.fillText(channelName.toUpperCase() + ' · THE CHAMBERS', 960, 940);
  ctx.restore();
}

// ── lints (retention walker + anchor rotation) ──────────────────────────────
const CHARACTER_LED = new Set(['host', 'endScreen', 'commentPrompt', 'quoteCard']);
const STATEMENT_LED = new Set(['bigText', 'quoteCard']);
export interface AnchorViolation { sceneKey: string; sceneType: string; kind: 'anchor' | 'pattern'; runLen: number }
export interface RetentionGap { fromMs: number; toMs: number; sceneKey: string }

export function retentionGaps(tl: Timeline, maxGapMs = 2500): RetentionGap[] {
  const events: number[] = [0, tl.durationMs];
  for (const b of tl.beats) events.push(b.startMs);
  for (const c of tl.chapterCards) { events.push(c.startMs); events.push(c.endMs); }
  for (const g of computeGroups(tl)) events.push(g.startMs);
  for (const b of tl.beats) for (const s of b.sentences) { events.push(s.startMs); for (const w of s.words) if (w.w.length >= 3) events.push(s.startMs + w.t); }
  events.sort((a, b) => a - b);
  const out: RetentionGap[] = [];
  const lastBeat = tl.beats[tl.beats.length - 1];
  for (let i = 1; i < events.length; i++) {
    if (events[i] - events[i - 1] > maxGapMs) {
      const mid = (events[i - 1] + events[i]) / 2;
      if (lastBeat && mid >= lastBeat.startMs) continue;
      const b = tl.beats.find((x) => mid >= x.startMs && mid < x.endMs);
      out.push({ fromMs: events[i - 1], toMs: events[i], sceneKey: String((b?.beat.scene as { sceneKey?: string })?.sceneKey ?? 'film') });
    }
  }
  return out;
}

export function anchorRotationViolations(tl: Timeline): AnchorViolation[] {
  const out: AnchorViolation[] = [];
  type Run = { key: string; type: string; len: number };
  const runs: Run[] = [];
  for (const b of tl.beats) {
    const s = b.beat.scene as { sceneKey?: string; type: string };
    const key = s.sceneKey ?? s.type;
    const last = runs[runs.length - 1];
    if (last && last.key === key) last.len += 1; else runs.push({ key, type: s.type, len: 1 });
  }
  const cls = (r: Run): 'character' | 'data' | 'statement' => STATEMENT_LED.has(r.type) ? 'statement' : CHARACTER_LED.has(r.type) ? 'character' : 'data';
  let i = 0;
  while (i < runs.length) {
    let j = i; while (j + 1 < runs.length && cls(runs[j + 1]) === cls(runs[i])) j++;
    if (j - i + 1 > 2) out.push({ sceneKey: runs[i].key, sceneType: runs[i].type, kind: 'anchor', runLen: j - i + 1 });
    let k = i; while (k + 1 < runs.length && runs[k + 1].type === runs[i].type) k++;
    if (k - i + 1 > 2) out.push({ sceneKey: runs[i].key, sceneType: runs[i].type, kind: 'pattern', runLen: k - i + 1 });
    i = Math.max(j, k) + 1;
  }
  return out;
}

export function interruptTimes(tl: Timeline): number[] { const o: number[] = []; for (let m = 90000; m < tl.durationMs - 2000; m += 90000) o.push(m); return o; }
