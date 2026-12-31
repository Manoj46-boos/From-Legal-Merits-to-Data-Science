#!/usr/bin/env node
/**
 * render.mjs — THE HEADLESS RENDER (Chambers engine, node-canvas + ffmpeg).
 *
 *   node tools/render.mjs --voice                         # fetch TTS (cached), render the film with audio
 *   node tools/render.mjs --voice --clip 0 8 --out preview/opening.mp4   # a few seconds, with audio
 *   node tools/render.mjs --audio-only --out mix.wav      # the full mix alone
 *   node tools/render.mjs --from 120 --to 300 --out part.mp4  # a chunk (video + audio for that span)
 *   node tools/render.mjs --voice --chunks 8 --out film.mp4    # resumable: 8 parts, each re-run only if missing, then joined
 *
 * Everything is deterministic: the timeline from the voice-cache sidecars
 * (Edge TTS word boundaries) or, without --voice, from the estimate model.
 * Video: every frame drawn by the engine → raw RGB → x264. Audio: the
 * pure-JS mixer (audio.ts) over the soundfont beds → 48k WAV → AAC.
 */
import path from 'node:path';
import fs from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas } from 'canvas';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const VOICE_DIR = path.join(REPO, 'voice-cache');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes(`--${n}`);

const { compileEngine, setupGlobals, buildManifest, loadEngine, OPTS, ENGINE_FILES } = await import('./frame-dump.mjs');
const FPS = 30, W = 1920, H = 1080;
const OUT = arg('out', 'film.mp4');

// ── 0. chunked mode (F-57/F-44): a parent that farms the span out to child renders ──
// Each part is a complete mp4 (video + audio for its span) marked done by a sidecar
// `.done` file, so an interrupted run re-renders only what is missing. Kaggle's 12 h
// cap is met by re-invoking this command: finished parts are never redone.
if (flag('chunks')) {
  const n = Math.max(1, Math.round(Number(arg('chunks', '4'))));
  compileEngine(); setupGlobals();
  const { tl: tl0 } = loadEngine({ voice: flag('voice') || flag('use-voice') });
  const total = tl0.durationMs / 1000;
  const start = Number(arg('from', 0)), end = Math.min(total, Number(arg('to', total)));   // --from/--to bound the whole span
  const base = OUT.replace(/\.(mp4|mov)$/i, '');
  const parts = Array.from({ length: n }, (_, i) => Math.round((start + (end - start) * i / n) * FPS) / FPS).concat([Math.round(end * FPS) / FPS]);
  const files = [];
  for (let i = 0; i < n; i++) {
    const pf = `${base}.part${String(i + 1).padStart(2, '0')}.mp4`, done = pf + '.done';
    files.push(pf);
    if (fs.existsSync(done) && fs.existsSync(pf)) { console.log(`[chunks] part ${i + 1}/${n} already rendered — skipping`); continue; }
    const pass = process.argv.slice(2).filter((a, k, arr) => a !== '--chunks' && arr[k - 1] !== '--chunks' && a !== '--from' && a !== '--to' && arr[k - 1] !== '--from' && arr[k - 1] !== '--to' && a !== '--out' && arr[k - 1] !== '--out');
    console.log(`[chunks] rendering part ${i + 1}/${n}: ${parts[i]}–${parts[i + 1]} s → ${pf}`);
    const code = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...pass, '--from', String(parts[i]), '--to', String(parts[i + 1]), '--out', pf], { stdio: 'inherit' }).status ?? 1;
    if (code !== 0) { console.error(`[chunks] part ${i + 1} failed (exit ${code}) — fix and re-run; finished parts are kept`); process.exit(code); }
    fs.writeFileSync(done, new Date().toISOString());
  }
  const list = path.join(path.dirname(path.resolve(OUT)), `${path.basename(base)}.parts.txt`);
  fs.writeFileSync(list, files.map((f) => `file '${path.resolve(f).replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  const joined = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
  if (joined.status !== 0) { console.error('[chunks] concat failed'); process.exit(joined.status ?? 1); }
  console.log(`[chunks] joined ${n} parts → ${OUT}`);
  process.exit(0);
}
const VOICE_NAME = arg('voice', process.env.VOICE_NAME || 'en-GB-RyanNeural');
const VOICE_RATE = Number(arg('rate', -6));

// ── 1. the engine ───────────────────────────────────────────────────────────
compileEngine();
setupGlobals();
// BUILD STAMP (F-56): which engine produced this file — a hash over every engine source + this tool
const engineHash = createHash('sha1');
for (const f of [...ENGINE_FILES, 'render.mjs']) { const p = f === 'render.mjs' ? fileURLToPath(import.meta.url) : path.join(REPO, 'src', 'lib', 'engine', f + '.ts'); if (fs.existsSync(p)) engineHash.update(fs.readFileSync(p)); }
const STAMP = { engine: engineHash.digest('hex').slice(0, 12), builtAt: new Date().toISOString(), node: process.version, fps: FPS, size: [W, H] };
fs.writeFileSync(path.join(BUILD, 'stamp.json'), JSON.stringify(STAMP, null, 1));
console.log(`[build] engine ${STAMP.engine} · ${STAMP.node} · ${W}×${H}@${FPS}`);
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { VO_STYLE_DELTAS } = require(path.join(BUILD, 'pipeline.js'));

// ── 2. voice cache (Edge TTS, word boundaries → sidecar JSON) ───────────────
async function fetchVoiceCache() {
  const lines = [];
  for (let ci = 0; ci < SCRIPT.length; ci++) {
    const chapter = SCRIPT[ci];
    const keyCi = Number.isFinite(chapter.voiceKeyCi) ? chapter.voiceKeyCi : ci;
    for (let bi = 0; bi < chapter.beats.length; bi++) {
      const beat = chapter.beats[bi];
      const style = VO_STYLE_DELTAS[beat.voStyle ?? 'neutral'] ?? VO_STYLE_DELTAS.neutral;
      splitSentences(beat.vo ?? '').forEach((text, si) => {
        if (!text.trim()) return;
        lines.push({ key: `${keyCi}-${bi}-${si}`, text, voice: beat.voice ?? VOICE_NAME, rate: VOICE_RATE + (style?.rate ?? 0), pitch: style?.pitch ?? 0 });
      });
    }
  }
  const todo = lines.filter((l) => !fs.existsSync(path.join(VOICE_DIR, `${l.key}.json`)) || !fs.existsSync(path.join(VOICE_DIR, `${l.key}.mp3`)));
  if (!todo.length) { console.log(`[voice] cache complete (${lines.length} lines)`); return lines; }
  const { EdgeTTS } = await import('@andresaya/edge-tts');
  console.log(`[voice] fetching ${todo.length}/${lines.length} sentences (${VOICE_NAME}, rate ${VOICE_RATE})…`);
  let done = 0, failed = 0, cursor = 0;
  const RETRY_DELAYS = [2000, 8000, 30000];
  async function worker() {
    const tts = new EdgeTTS({ timeout: 90000 });
    while (cursor < todo.length) {
      const l = todo[cursor++];
      let r = null;
      for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
        try {
          r = await tts.generate(l.text, l.voice, { rate: l.rate, pitch: l.pitch, volume: 0, outputFormat: 'audio-24khz-96kbitrate-mono-mp3' });
          break;
        } catch (e) {
          if (attempt === RETRY_DELAYS.length) { r = null; break; }
          await new Promise((res) => setTimeout(res, RETRY_DELAYS[attempt]));
        }
      }
      if (r) {
        try {
          const audio = Buffer.from(r.audio);
          if (audio.length < 512) throw new Error('audio too small');
          fs.mkdirSync(VOICE_DIR, { recursive: true });
          fs.writeFileSync(path.join(VOICE_DIR, `${l.key}.mp3`), audio);
          // Edge's durations are in 100-ns units (boundaries) and seconds (total).
          const words = (r.wordBoundaries || []).map((wb) => ({ t: Math.round(wb.offset / 10000), d: Math.round(wb.duration / 10000), w: String(wb.text ?? '') }));
          const last = words[words.length - 1];
          const probed = probeDur(path.join(VOICE_DIR, `${l.key}.mp3`));
          const durationMs = Math.max(Math.round((r.duration ?? 0) * 1000), probed, last ? last.t + last.d + 120 : 0);
          fs.writeFileSync(path.join(VOICE_DIR, `${l.key}.json`), JSON.stringify({ durationMs, voice: l.voice, rate: l.rate, pitch: l.pitch, words }));
        } catch { failed++; }
      } else failed++;
      done++;
      if (done % 25 === 0) console.log(`[voice] ${done}/${todo.length}`);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  console.log(`[voice] cached ${done - failed}/${todo.length} new lines (${failed} failed)`);
  return lines;
}

/** ms duration of an audio file (ffprobe). */
function probeDur(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { maxBuffer: 1 << 24 });
  const n = Number(String(r.stdout ?? '').trim());
  return Number.isFinite(n) ? n * 1000 : 0;
}
/** decode an audio file to mono float32 at 48k. */
function decodeF32(file) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-f', 'f32le', '-ar', '48000', '-ac', '1', 'pipe:1'], { maxBuffer: 1 << 30 });
  const buf = r.stdout ?? Buffer.alloc(0);
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
}

// ── 3. node shims for the mixer (AudioBuffer / AudioContext / beds) ──────────
function fakeBuffer(data, sampleRate = 48000) {
  return { length: data.length, numberOfChannels: 1, sampleRate, duration: data.length / sampleRate, getChannelData: () => data };
}
globalThis.AudioContext = class { sampleRate = 48000; currentTime = 0; createBuffer(ch, len, sr) {
  const chans = Array.from({ length: ch }, () => new Float32Array(len));
  return { length: len, numberOfChannels: ch, sampleRate: sr, duration: len / sr, getChannelData: (i) => chans[i] ?? chans[0] };
} };
globalThis.__mixAudioCtx = new globalThis.AudioContext({ sampleRate: 48000 });

function writeWav(file, L, R, rate = 48000) {
  const frames = Math.min(L.length, R.length);
  const pcm = Buffer.alloc(frames * 4);
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    pcm.writeInt16LE(Math.round(l * 32767), i * 4);
    pcm.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
  }
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write('WAVE', 8);
  hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
  hdr.writeUInt32LE(rate, 24); hdr.writeUInt32LE(rate * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36); hdr.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([hdr, pcm]));
}

// ── 4. run ───────────────────────────────────────────────────────────────────
const t0 = Date.now();
if (flag('voice')) await fetchVoiceCache();
const voice = flag('voice') || flag('use-voice');
const { tl, drawFrame, guard, preloadLoops3d } = loadEngine({ voice });
await preloadLoops3d();
if (!flag('no-guard')) guard.collisionGuard.enabled = false; // the render never lints; use frame-dump --guard
const durSec = tl.durationMs / 1000;
console.log(`[timeline] ${durSec.toFixed(1)} s · ${tl.beats.length} beats · ${tl.chapters.length} chapters`);
const fromSec = Number(arg('from', 0)), toSec = Math.min(durSec, Number(arg('to', durSec)));

// the mix (full length), then cut to the span
const { renderMix } = require(path.join(BUILD, 'audio.js'));
const beds = require(path.join(BUILD, 'beds.js'));
beds.setBedLoader(async (name) => { const p = path.join(REPO, 'public', 'beds', `${name}.wav`); return fs.existsSync(p) ? new Uint8Array(fs.readFileSync(p)) : null; });
const voBuffers = new Map();
if (voice) {
  for (const [key] of Object.entries(buildManifest(SCRIPT, { voice: true }).lines)) {
    const mp3 = path.join(VOICE_DIR, `${key}.mp3`);
    if (fs.existsSync(mp3)) voBuffers.set(key, fakeBuffer(decodeF32(mp3).slice()));
  }
  console.log(`[mix] ${voBuffers.size} voiced lines`);
}
const mix = await renderMix({ timeline: tl, voBuffers, bgmVolume: 0.55, voVolume: 1.0, onProgress: (f, l) => { if (f % 0.25 < 0.02) console.log(`[mix] ${(f * 100).toFixed(0)}% ${l}`); } });
const mL = mix.getChannelData(0), mR = mix.getChannelData(1);
const a0 = Math.round(fromSec * 48000), a1 = Math.min(mL.length, Math.round(toSec * 48000));
const wavPath = OUT.replace(/\.(mp4|mov)$/i, '') + '.wav';
if (flag('full-audio') || (!flag('clip') && fromSec === 0 && toSec === durSec)) writeWav(wavPath, mL, mR);
else writeWav(wavPath, mL.subarray(a0, a1), mR.subarray(a0, a1));
console.log(`[mix] wrote ${wavPath} (${((a1 - a0) / 48000).toFixed(1)} s)`);

if (flag('audio-only')) { console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0); }

// video → ffmpeg rawvideo (through a FIFO — a named pipe reads as a regular
// file, so short writes never split a frame) → x264; audio muxed from the wav
fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
const f0 = Math.round(fromSec * FPS), f1 = Math.round(toSec * FPS);
const fifoDir = fs.mkdtempSync('/tmp/render-');
const fifo = path.join(fifoDir, 'frames.bgra');
spawnSync('mkfifo', [fifo]);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-stats',
  '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${W}x${H}`, '-r', String(FPS), '-i', fifo,
  '-i', wavPath,
  '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-preset', arg('preset', 'medium'), '-crf', arg('crf', '18'), '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
  OUT], { stdio: ['ignore', 'inherit', 'inherit'] });
const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exit ${c}`)))));
const fd = fs.openSync(fifo, 'w'); // blocks until ffmpeg opens the read end
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
const writeAll = (buf) => { let off = 0; while (off < buf.length) off += fs.writeSync(fd, buf, off, buf.length - off); };
for (let f = f0; f < f1; f++) {
  drawFrame(ctx, tl, (f / FPS) * 1000, OPTS);
  writeAll(canvas.toBuffer('raw'));
  if ((f - f0) % 300 === 0) console.log(`[video] ${((f - f0) / FPS).toFixed(0)} / ${(f1 - f0) / FPS} s  (elapsed ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
fs.closeSync(fd);
await ffDone;
try { fs.unlinkSync(fifo); fs.rmdirSync(fifoDir); } catch {}
if (process.env.RENDER_PART_DONE) fs.writeFileSync(process.env.RENDER_PART_DONE, new Date().toISOString());   // the resumable-chunk marker
console.log(`[done] ${OUT}  in ${((Date.now() - t0) / 1000).toFixed(0)} s  · engine ${STAMP.engine}`);
process.exit(0);
