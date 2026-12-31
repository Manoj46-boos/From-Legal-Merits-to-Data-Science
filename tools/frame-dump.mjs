#!/usr/bin/env node
/**
 * frame-dump — render ONE frame of the film headlessly (node-canvas), for
 * visual checks before a full render.
 *
 *   node tools/frame-dump.mjs --scene durationDemo --frac 0.7 --out f.png [--feed]
 *   node tools/frame-dump.mjs --at 120000 --out f.png
 *   node tools/frame-dump.mjs --sheet --out-dir preview/         (every scene, three frames: fracs 0.3 / 0.55 / 0.8)
 *
 * --voice: use ./voice-cache mp3 durations (render-kaggle --with-voice) instead
 *          of the deterministic word-duration estimate.
 * --guard: enable the collision guard and print violations (exit 1 if any).
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, registerFont } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes(`--${n}`);

export const ENGINE_FILES = [
  'theme', 'easing', 'effects', 'stage', 'particles', 'counsel3d', 'counsel2d', 'interact', 'roomplate', 'charts', 'textfx',
  'collision', 'composition', 'scene-context', 'scene-props', 'scale-law', 'perception', 'analytics',
  'scenes-common', 'scenes-presenter', 'scenes-statement', 'scenes-docs', 'scenes-data-a', 'scenes-data-b', 'scenes',
  'script-data', 'pipeline-helpers', 'pipeline', 'timeline', 'director', 'beds', 'score', 'audio',
];
export function compileEngine() {
  const files = ENGINE_FILES.map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts')).filter((f) => fs.existsSync(f));
  const stale = !fs.existsSync(path.join(BUILD, 'director.js')) || files.some((f) => fs.statSync(f).mtimeMs > fs.statSync(path.join(BUILD, 'director.js')).mtimeMs);
  if (stale) {
    execSync([path.join(REPO, 'node_modules/.bin/tsc'), ...files, '--outDir', BUILD, '--module', 'commonjs', '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
  }
}
export function registerFonts() {
  for (const [f, family, weight, style] of [
    ['CormorantGaramond-600.ttf', 'Cormorant Garamond', 600], ['CormorantGaramond-700.ttf', 'Cormorant Garamond', 700],
    ['CormorantGaramond-Italic-600.ttf', 'Cormorant Garamond', 600, 'italic'], ['CormorantGaramond-Italic-700.ttf', 'Cormorant Garamond', 700, 'italic'],
    ['IBMPlexSans-400.ttf', 'IBM Plex Sans', 400], ['IBMPlexSans-500.ttf', 'IBM Plex Sans', 500], ['IBMPlexSans-600.ttf', 'IBM Plex Sans', 600], ['IBMPlexSans-700.ttf', 'IBM Plex Sans', 700],
    ['IBMPlexMono-Regular.ttf', 'IBM Plex Mono', 400], ['IBMPlexMono-Medium.ttf', 'IBM Plex Mono', 500], ['IBMPlexMono-SemiBold.ttf', 'IBM Plex Mono', 600],
  ]) registerFont(path.join(REPO, 'public', 'fonts', f), style ? { family, weight: String(weight), style } : { family, weight: String(weight) });
  globalThis.document = { createElement: () => createCanvas(192, 192) };
  globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };
  if (typeof globalThis.letterSpacing === 'undefined') globalThis.letterSpacing = undefined;
}
export function setupGlobals() { registerFonts(); }

/** Deterministic word-duration estimate (the voice-free timeline). */
export function estWords(text) {
  const out = []; let t = 0;
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const d = Math.min(650, 190 + w.length * 34);
    out.push({ t: Math.round(t), d: Math.round(d), w });
    t += d + 55;
  }
  return { words: out, durMs: Math.round(t) };
}
export function buildManifest(SCRIPT, { voice = false, voiceDir = path.join(REPO, 'voice-cache') } = {}) {
  const manifest = { lines: {} };
  const { splitSentences } = require(path.join(BUILD, 'easing.js'));
  SCRIPT.forEach((chapter, ci) => chapter.beats.forEach((beat, bi) => {
    splitSentences(beat.vo).forEach((text, si) => {
      if (!text.trim()) return;
      const key = `${chapter.voiceKeyCi ?? ci}-${bi}-${si}`;
      if (voice) {
        const side = path.join(voiceDir, `${key}.json`);
        if (fs.existsSync(side)) { const j = JSON.parse(fs.readFileSync(side, 'utf-8')); if (Array.isArray(j.words) && j.words.length && j.durationMs) { manifest.lines[key] = { key: `s-${key}`, durationMs: j.durationMs, words: j.words }; return; } }
      }
      const { words, durMs } = estWords(text);
      manifest.lines[key] = { key: `s-${key}`, durationMs: durMs, words };
    });
  }));
  return manifest;
}
export function loadEngine({ voice = false } = {}) {
  compileEngine();
  setupGlobals();
  const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
  const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
  const { drawFrame } = require(path.join(BUILD, 'director.js'));
  const guard = require(path.join(BUILD, 'collision.js'));
  const { preloadLoops3d } = require(path.join(BUILD, 'counsel3d.js'));
  const manifest = buildManifest(SCRIPT, { voice });
  const tl = buildTimeline(manifest, 30);
  return { SCRIPT, tl, drawFrame, guard, preloadLoops3d, manifest };
}
export const OPTS = { captions: 'karaoke', channelName: 'The Data Desk', nextVideoTitle: 'Your Return Is a Court Date', watermark: true, progressBar: true };

async function main() {
  const { tl, drawFrame, guard, preloadLoops3d } = loadEngine({ voice: flag('voice') });
  await preloadLoops3d();
  if (flag('guard')) guard.collisionGuard.enabled = true;
  const canvas = createCanvas(1920, 1080);
  const ctx = canvas.getContext('2d');
  if (flag('guard')) guard.installTextCapture(ctx);
  const render = (t, out) => {
    drawFrame(ctx, tl, t, OPTS);
    fs.writeFileSync(out, canvas.toBuffer('image/png'));
    if (flag('feed')) { const c2 = createCanvas(320, 180); c2.getContext('2d').drawImage(canvas, 0, 0, 320, 180); fs.writeFileSync(out.replace(/\.png$/, '-feed320.png'), c2.toBuffer('image/png')); }
    if (guard.collisionGuard.enabled) { const v = guard.collectViolations() ?? []; console.log(`violations: ${v.length}`); for (const x of v.slice(0, 20)) console.log('  ', x.kind ?? '', x.id ?? '', x.with ?? ''); }
    console.log('saved', out);
  };
  if (flag('sheet')) {
    const dir = arg('out-dir', 'preview'); fs.mkdirSync(dir, { recursive: true });
    const seen = new Set();
    for (const b of tl.beats) {
      const type = b.beat.scene.type;
      if (seen.has(type) || !b.sentences.length) continue;
      seen.add(type);
      // F-54: three samples per scene — one frame per scene sampled past collisions that only exist early or late in a beat
      for (const f of [0.3, 0.55, 0.8]) {
        const mid = b.startMs + (b.endMs - b.startMs) * f;
        render(mid, path.join(dir, f === 0.55 ? `sheet-${type}.png` : `sheet-${type}-f${String(Math.round(f * 100)).padStart(3, '0')}.png`));
      }
    }
    console.log(`timeline: ${(tl.durationMs / 60000).toFixed(1)} min, ${tl.beats.length} beats`);
    return;
  }
  const scene = arg('scene');
  let t = Number(arg('at', -1));
  if (scene) {
    const nth = Number(arg('nth', 0));
    const beats = tl.beats.filter((b) => b.beat.scene.sceneKey === scene || b.beat.scene.type === scene);
    const b = beats[nth] ?? beats[0];
    if (!b) { console.error('no beat for', scene); process.exit(1); }
    t = b.startMs + (b.endMs - b.startMs) * Number(arg('frac', 0.5));
  }
  if (t < 0) { console.error('give --scene or --at'); process.exit(1); }
  render(t, arg('out', 'frame.png'));
  console.log(`timeline: ${(tl.durationMs / 60000).toFixed(1)} min, ${tl.beats.length} beats`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
