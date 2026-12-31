#!/usr/bin/env python3
"""
kaggle_render.py — the whole pipeline on a free Kaggle session, then upload to Hugging Face.

    python kaggle_render.py loops     # 1. Blender 4.5 LTS → the v2 presenter loop library (GPU: Cycles CUDA)
    python kaggle_render.py room      # 1b. Blender → one true-perspective room plate per chapter tone (public/room/<tone>.png)
    python kaggle_render.py film      # 2. node-canvas + ffmpeg → the 37-min film, in resumable chunks, concatenated
    python kaggle_render.py upload    # 3. film.mp4 → a Hugging Face dataset repo (token from the HF_TOKEN env var — never in code)
    python kaggle_render.py all       # 1 → 2 → 3

Kaggle setup (no code edits):
  * New notebook → Settings → Accelerator: GPU T4 x2 for `loops` (Cycles CUDA); CPU for `film` is fine
    (the canvas renderer is CPU-bound: ~3.6 fps on 2 cores → ~5.2 h for 67,467 frames — under the 12 h cap).
  * Add-ons → Secrets → add secret  HF_TOKEN  = a Hugging Face write token, "Attach to notebook" ON.
    The secret arrives as the environment variable HF_TOKEN; huggingface_hub reads it automatically.
  * Internet: ON (npm install, Blender download, Edge TTS).
Everything else is configured by the constants below. The script fails loudly with the fix in the message.
"""
import os, sys, subprocess, shutil, time, json
from pathlib import Path

REPO = Path(os.environ.get('REPO_DIR', '/kaggle/working/From-Legal-Merits-to-Data-Science')).resolve()
WORK = Path(os.environ.get('KAGGLE_WORKING', '/kaggle/working')); OUT = WORK / 'out'; OUT.mkdir(parents=True, exist_ok=True)   # KAGGLE_WORKING lets the script be tested off-Kaggle
BLENDER_VER = os.environ.get('BLENDER_VER', '4.5.3')
BLENDER_URL = f'https://download.blender.org/release/Blender4.5/blender-{BLENDER_VER}-linux-x64.tar.xz'
HF_REPO = os.environ.get('HF_REPO', '')            # e.g. 'yourname/the-data-desk' — a dataset repo
FILM = OUT / 'How-to-Underwrite-a-Lawsuit-1080p30.mp4'
CHUNK_SECONDS = 300                                 # 5-min chunks; a crashed session loses at most one chunk

def run(cmd, cwd=None, check=True, env=None):
    print(f'$ {" ".join(str(c) for c in cmd)}', flush=True)
    return subprocess.run([str(c) for c in cmd], cwd=cwd, check=check, env={**os.environ, **(env or {})})

def die(msg, fix):
    print(f'\n[!] {msg}\n    FIX: {fix}\n', flush=True); sys.exit(2)

def step_loops(samples: int = 32):
    if not (REPO / 'scripts/loops3d/render_loops_v2.py').exists():
        die('render_loops_v2.py not found', 'copy upgrade/render_loops_v2.py into scripts/loops3d/ of the repo')
    bl = WORK / f'blender-{BLENDER_VER}-linux-x64' / 'blender'
    if not bl.exists():
        tgz = WORK / f'blender-{BLENDER_VER}-linux-x64.tar.xz'
        run(['curl', '-L', '--fail', '-o', tgz, BLENDER_URL])
        run(['tar', '-xJf', tgz, '-C', WORK])
    # Cycles on every CUDA GPU Kaggle gives us (falls back to CPU on a CPU session)
    patch = (f"import bpy\n"
             f"prefs = bpy.context.preferences.addons['cycles'].preferences\n"
             f"try:\n    prefs.compute_device_type = 'CUDA'; prefs.get_devices()\n"
             f"    for d in prefs.devices: d.use = (d.type == 'CUDA')\n"
             f"    bpy.context.scene.cycles.device = 'GPU'\nexcept Exception as e: print('CPU fallback:', e)\n")
    (WORK / '_gpu.py').write_text(patch)
    run([bl, '-b', '--factory-startup', '--python', WORK / '_gpu.py', '--python',
         REPO / 'scripts/loops3d/render_loops_v2.py', '--', '--samples', str(samples), '--out', REPO / 'public' / 'loops3d'])
    meta = json.loads((REPO / 'public' / 'loops3d' / 'meta.json').read_text())
    n = sum(v['frames'] for v in meta['loops'].values())
    print(f'[loops] {len(meta["loops"])} loops, {n} frames, fps {meta["fps"]}', flush=True)
    if n < 400: die('loop library looks incomplete', 're-run step_loops; check the Blender log above')

def step_room(samples: int = 32):
    """One still per chapter tone: the 3D set every scene is composited over (U-05)."""
    bl = WORK / f'blender-{BLENDER_VER}-linux-x64' / 'blender'
    if not bl.exists(): bl = shutil.which('blender')
    if not bl:
        die('blender not found', 'run step_loops first (it installs Blender 4.5), or install Blender and re-run')
    out = REPO / 'public' / 'room'
    out.mkdir(parents=True, exist_ok=True)
    for tone in ('gold', 'up', 'down', 'neutral'):
        still = out / f'{tone}.png'
        if still.exists():
            print(f'[room] {tone} already rendered — skipping', flush=True); continue
        run([bl, '-b', '--factory-startup', '--python', REPO / 'scripts/loops3d/room_plate.py', '--',
             '--tone', tone, '--move', 'hold', '--frames', '1', '--samples', str(samples), '--out', out])
        src = out / f'{tone}-hold' / 'f0001.png'
        if not src.exists(): die(f'room plate for {tone} missing', 'check the Blender log above')
        shutil.move(str(src), still)
        print(f'[room] {still}', flush=True)

def step_film():
    if not shutil.which('node'): run(['apt-get', 'install', '-y', 'nodejs', 'npm'])
    if not (REPO / 'node_modules' / 'canvas').exists():
        run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=REPO, env={'npm_config_loglevel': 'error'})
    if not (REPO / 'voice-cache').exists() or not any((REPO / 'voice-cache').glob('*.json')):
        run(['node', 'tools/render.mjs', '--voice', '--audio-only', '--out', str(OUT / 'mix.wav')], cwd=REPO)   # fetches TTS into voice-cache/
    total = float(subprocess.check_output(['node', '-e',
        "import('./tools/frame-dump.mjs').then(async m=>{const e=m.loadEngine({voice:true});console.log(e.tl.durationMs/1000)})"],
        cwd=REPO, text=True).decode().strip().splitlines()[-1])
    print(f'[film] {total:.1f} s', flush=True)
    parts = []
    t0 = 0.0
    while t0 < total:
        t1 = min(total, t0 + CHUNK_SECONDS); part = OUT / f'part-{int(t0):06d}.mp4'
        if not (part.exists() and (part.with_suffix('.done')).exists()):   # resumable: only chunks that finished are skipped
            run(['node', 'tools/render.mjs', '--use-voice', '--from', f'{t0:.3f}', '--to', f'{t1:.3f}', '--out', str(part),
                 '--preset', 'medium', '--crf', '18'], cwd=REPO, env={**os.environ, 'RENDER_PART_DONE': str(part.with_suffix('.done'))})
        parts.append(part); t0 = t1
    lst = OUT / 'parts.txt'; lst.write_text(''.join(f"file '{p}'\n" for p in parts))
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', FILM])
    dur = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', str(FILM)], text=True).strip()
    print(f'[film] wrote {FILM} ({dur} s)', flush=True)

def step_upload():
    if not FILM.exists(): die(f'{FILM.name} not rendered', 'run step_film first')
    if not os.environ.get('HF_TOKEN'): die('HF_TOKEN is not set', 'Kaggle → Add-ons → Secrets → add HF_TOKEN (a write token) and attach it to the notebook')
    if not HF_REPO: die('HF_REPO is not set', "set the environment variable HF_REPO='yourname/the-data-desk' (or edit the constant above)")
    from huggingface_hub import HfApi
    api = HfApi()                                   # reads HF_TOKEN from the environment — the token never appears in code
    api.create_repo(repo_id=HF_REPO, repo_type='dataset', exist_ok=True)
    api.upload_file(path_or_fileobj=str(FILM), path_in_repo=FILM.name, repo_id=HF_REPO, repo_type='dataset',
                    commit_message='Render: How to Underwrite a Lawsuit (1080p30)')
    print(f'[upload] https://huggingface.co/datasets/{HF_REPO}/blob/main/{FILM.name}', flush=True)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if not (REPO / 'package.json').exists():
        run(['git', 'clone', 'https://github.com/Manoj46-boos/From-Legal-Merits-to-Data-Science.git', REPO]) if not REPO.exists() else None
        if not (REPO / 'package.json').exists(): die(f'repo not found at {REPO}', 'clone it, or set REPO_DIR')
    t = time.time()
    if what in ('loops', 'all'): step_loops(int(os.environ.get('LOOP_SAMPLES', '32')))
    if what in ('room', 'all'): step_room(int(os.environ.get('ROOM_SAMPLES', '32')))
    if what in ('film', 'all'): step_film()
    if what in ('upload', 'all'): step_upload()
    print(f'[done] {what} in {(time.time() - t) / 60:.1f} min', flush=True)
