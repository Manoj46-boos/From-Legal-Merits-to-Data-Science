#!/usr/bin/env node
/**
 * qa-sweep — render EVERY beat at three fractions with the collision guard and automatic
 * text capture on, and report every violation grouped by beat and kind.
 *
 *   node tools/qa-sweep.mjs [--voice] [--fracs 0.3,0.55,0.8] [--out qa-sweep.json] [--kinds text,host,...]
 *
 * Exit 1 when any violation remains. This is the render gate the review asked for: the
 * one-frame-per-scene sheet sampled past every collision that shipped.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes(`--${n}`);

const { loadEngine } = await import('./frame-dump.mjs');
const { tl, drawFrame, preloadLoops3d } = loadEngine({ voice: flag('voice') || flag('use-voice') });   // compiles first
await preloadLoops3d();
const guard = require(path.join(BUILD, 'collision.js'));                                              // then load the fresh build
const loops3d = require(path.join(BUILD, 'counsel3d.js'));
guard.collisionGuard.enabled = true;
const fracs = String(arg('fracs', '0.3,0.55,0.8')).split(',').map(Number);
const canvas = createCanvas(1920, 1080); const ctx = canvas.getContext('2d');
guard.installTextCapture(ctx);

const issues = []; const frames = [];
const fmt = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const early = String(arg('early', '')).split(',').map(Number);   // --early 2000,200: also sample start+200 … start+2000 ms (the walk-in window)
// `early` marks the dense walk-in window samples (start+200 … start+2200 ms), where entrances fly in from off-frame by design
const sampleAt = (b) => [
  ...fracs.map((f) => ({ t: b.startMs + (b.endMs - b.startMs) * f, early: false })),
  ...(early.length === 2 && early[0] > 0 ? Array.from({ length: Math.floor(early[0] / early[1]) }, (_, i) => ({ t: b.startMs + (i + 1) * early[1], early: true })) : []),
];
for (const b of tl.beats) for (const s of sampleAt(b)) {
  const t = s.t;
  drawFrame(ctx, tl, t, { captions: 'karaoke', channelName: 'The Data Desk', nextVideoTitle: 'Your Return Is a Court Date', watermark: true, progressBar: true });
  frames.push(t);
  const f = (t - b.startMs) / (b.endMs - b.startMs);
  for (const v of guard.collectViolations()) issues.push({ beat: b.beat.scene.sceneKey, type: b.beat.scene.sceneType ?? b.beat.scene.type, t: fmt(t), frac: +f.toFixed(3), early: s.early, kind: v.kind, a: v.id, at: `@${Math.round(v.rect.x)},${Math.round(v.rect.y)}`, vs: `${Math.round(v.pill.x)},${Math.round(v.pill.y)} ${Math.round(v.pill.w)}x${Math.round(v.pill.h)}`, depth: v.depth, b: String(v.pill.id ?? '') });
}
// persistence: a defect must be on screen at >= 2 of the sample points; a hit seen once is an entrance/exit flight —
// EXCEPT reading text or a chip crossing the frame edge at a regular fraction sample (review round 1, F-54: the pwermTree
// headline clipped at 7:15 was seen at ONE sample and discarded as transient): a clipped word is a shipped defect at ANY
// sample count. The dense early window keeps the 2-sample rule: its 200 ms spacing means "≥ 2" is "on screen ≥ 200 ms",
// and a designed entrance (the cold-open filing card's 420 ms slam-in) is off-frame for under 100 ms while visible.
const key = (i) => `${i.beat}|${i.a}|${i.b}|${i.kind}`;
const seen = {}; for (const i of issues) { const k = key(i); (seen[k] = seen[k] || []).push(i); }
const lastF = Math.max(...fracs);
const textEdge = (i) => i.kind === 'edge' && !i.early && /^(txt|chip):/.test(String(i.a ?? ''));
const isPersistent = (g) => g.length >= Math.min(2, fracs.length) || g.some((i) => i.frac === lastF) || g.some(textEdge);
const persistent = Object.values(seen).filter(isPersistent).map((g) => ({ ...g[0], hits: g.length, fracs: g.map((i) => i.frac).join('/') }));
const transient = Object.values(seen).filter((g) => !isPersistent(g));
const meta = loops3d.loops3dMeta();
const assetFps = meta?.fps ?? 24;
if (assetFps !== 30) persistent.push({ beat: '*', type: 'assets', t: '*', frac: 0, kind: 'assetFps', a: `loops3d meta fps = ${assetFps} (film is 30)`, depth: 0, hits: 1, fracs: '' });

const byKind = {}; const byBeat = {};
for (const i of persistent) { byKind[i.kind] = (byKind[i.kind] || 0) + 1; byBeat[i.beat] = (byBeat[i.beat] || 0) + 1; }
const out = { frames: frames.length, issues: persistent.length, transient: transient.length, byKind, byBeat, assetFps, issues_detail: persistent, transient_detail: transient.map((g) => ({ ...g[0], hits: g.length })) };
fs.writeFileSync(arg('out', 'qa-sweep.json'), JSON.stringify(out, null, 1));
console.log(`[qa-sweep] ${frames.length} frames · ${persistent.length} persistent violations · ${transient.length} transient (seen once) · asset fps ${assetFps}`);
console.log('by kind:', JSON.stringify(byKind));
const show = Object.entries(byBeat).sort((a, b) => b[1] - a[1]).slice(0, Number(arg('top', 14)));
console.log('by beat:', show.map(([k, n]) => `${k} ${n}`).join(' · '));
for (const i of persistent.slice(0, Number(arg('detail', 40)))) console.log(`  ${String(i.t ?? '').padEnd(6)} ${String(i.beat ?? '').padEnd(15)} ${String(i.type ?? '').padEnd(14)} ${String(i.kind).padEnd(17)} ${String(i.a).slice(0, 36).padEnd(36)} ${String(i.at ?? "").padEnd(11)} vs ${i.vs ?? ""} d=${i.depth}`);
process.exit(persistent.length ? 1 : 0);
