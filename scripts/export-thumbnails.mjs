#!/usr/bin/env node
/** export-thumbnails.mjs — the three Chambers poster variants → public/thumbnails/*.png (1280×720). */
import path from 'node:path'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { createCanvas } from 'canvas';
const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { compileEngine, setupGlobals } = await import(path.join(REPO, 'tools/frame-dump.mjs'));
compileEngine(); setupGlobals();
fs.mkdirSync(path.join(REPO, 'public/thumbnails'), { recursive: true });
for (const v of [0, 1, 2]) {
  const c = createCanvas(1280, 720); const ctx = c.getContext('2d');
  require(path.join(REPO, '.render-check-build/thumbnail.js')).drawThumbnail(ctx, 1280, 720, v);
  fs.writeFileSync(path.join(REPO, 'public/thumbnails/thumb-' + 'ABC'[v] + '-1280x720.png'), c.toBuffer('image/png'));
  console.log('wrote thumb-' + 'ABC'[v]);
}
process.exit(0);
