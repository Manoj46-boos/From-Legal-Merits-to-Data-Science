"""
room_plate.py — THE CHAMBERS AS A REAL 3D SET (Blender 4.5, Cycles CPU/GPU, headless).

The review's finding: the film's "room" is two gradients and a horizontal line; nothing in the
film has perspective, a cast shadow or a real camera. This script builds the room the design
system describes — evergreen walls, three arched windows glowing with the chapter tone, a
walnut desk with a brass edge, one warm brass lamp with a volumetric cone, dust in the light —
and renders 1920×1080 plates the canvas engine composites its parchment and data onto.

    blender -b --factory-startup --python scripts/loops3d/room_plate.py -- [--tone gold|up|down|neutral] [--move push|truck|pull|hold] [--frames 90] [--samples 48] [--out public/room]

Output: public/room/<tone>-<move>/f####.png (1920×1080, 30 fps) — play it as the room layer
under a scene instead of paintBg()+drawStageWorld(). The camera move is a real dolly/truck:
parallax, perspective and the lamp's falloff come for free.

Palette = theme.ts (Chambers). Free tools only; no assets to download.
"""
import bpy, bmesh, math, sys, os, time
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(n, d): return argv[argv.index(n) + 1] if n in argv else d
TONE = arg('--tone', 'gold'); MOVE = arg('--move', 'push'); NFR = int(arg('--frames', '90'))
SAMPLES = int(arg('--samples', '48')); OUT = os.path.abspath(arg('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'room')))
RES = (1920, 1080); FPS = 30
TONES = {  # theme.ts TONE() — the window glow per chapter
    'gold': '#D7B672', 'up': '#6FBF9A', 'down': '#E07A68', 'neutral': '#8DB4CF',
}

def lin(h):
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True; scene.cycles.denoiser = 'OPENIMAGEDENOISE'; scene.cycles.max_bounces = 6
scene.render.resolution_x, scene.render.resolution_y = RES; scene.render.fps = FPS
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGB'
for vt in ('AgX', 'Filmic', 'Standard'):          # Blender 4.x ships AgX; older builds Filmic
    try: scene.view_settings.view_transform = vt; break
    except Exception: pass
for lk in ('AgX - Medium High Contrast', 'None'):
    try: scene.view_settings.look = lk; break
    except Exception: pass
scene.view_settings.exposure = 0.0
try: prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'CUDA'; prefs.get_devices(); [setattr(d, 'use', d.type == 'CUDA') for d in prefs.devices]; scene.cycles.device = 'GPU'
except Exception: pass

def mat(name, col, rough=0.5, metal=0.0, emit=None, emit_str=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*lin(emit), 1); b.inputs['Emission Strength'].default_value = emit_str
    return m

M_WALL = mat('wall', '#10383C', 0.85, 0.0, '#1A5A5E', 0.35); M_FLOOR = mat('floor', '#0B262A', 0.55)   # the wall never reads black: a whisper of evergreen self-light
M_WOOD = mat('walnut', '#3A2416', 0.42); M_BRASS = mat('brass', '#B8904A', 0.3, 1.0)
M_GLOW = mat('window', TONES.get(TONE, TONES['gold']), 0.9, 0.0, TONES.get(TONE, TONES['gold']), 1.1)
M_LEATHER = mat('blotter', '#05181A', 0.8)

def box(name, loc, size, m, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.location = loc
    for v in me.vertices: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel > 0:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 3
    o.data.materials.append(m); return o

# ── the room: 6 m wide, floor at z=0, back wall at y=+2.6 ───────────────────────
box('floor', (0, 0, -0.02), (8, 7, 0.04), M_FLOOR)
box('wall', (0, 2.6, 1.5), (8, 0.1, 3.0), M_WALL)
box('wainscot', (0, 2.52, 0.95), (8, 0.06, 0.05), M_WOOD, 0.01)
box('baseboard', (0, 2.53, 0.06), (8, 0.07, 0.12), M_WOOD, 0.01)
# three arched windows glowing with the chapter tone, brass frames
for i, cx in enumerate((-1.9, 0.0, 1.9)):
    w, h, r = 0.9, 1.6, 0.45
    bm = bmesh.new()
    verts = [bm.verts.new((cx - w / 2, 2.54, 1.0)), bm.verts.new((cx + w / 2, 2.54, 1.0)), bm.verts.new((cx + w / 2, 2.54, 1.0 + h))]
    for k in range(1, 12):
        a = math.pi * k / 12; verts.append(bm.verts.new((cx + r * math.cos(a), 2.54, 1.0 + h + r * math.sin(a))))
    verts.append(bm.verts.new((cx - w / 2, 2.54, 1.0 + h)))
    bm.faces.new(verts); me = bpy.data.meshes.new('win'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('window', me); scene.collection.objects.link(o); o.data.materials.append(M_GLOW)
    box('mullionV', (cx, 2.55, 1.0 + h / 2), (0.03, 0.03, h), M_BRASS); box('mullionH', (cx, 2.55, 1.0 + h), (w, 0.03, 0.03), M_BRASS)
    box('sill', (cx, 2.5, 1.0), (w + 0.1, 0.12, 0.05), M_WOOD, 0.01)
# the desk (foreground ledge the presenter stands behind) with a brass edge and a leather blotter
box('desk', (0, -0.6, 0.72), (3.2, 1.1, 0.06), M_WOOD, 0.012)
box('deskEdge', (0, -1.15, 0.74), (3.2, 0.03, 0.03), M_BRASS)
box('blotter', (0, -0.55, 0.755), (1.4, 0.7, 0.006), M_LEATHER)
for sx in (-1.4, 1.4): box('leg', (sx, -0.6, 0.35), (0.08, 0.9, 0.7), M_WOOD)
# the lamp: a brass stem + shade on the desk's left, warm, with a volumetric cone
box('lampBase', (-1.25, -0.5, 0.77), (0.16, 0.16, 0.03), M_BRASS, 0.01)
box('lampStem', (-1.25, -0.5, 1.02), (0.025, 0.025, 0.5), M_BRASS)
shade = bpy.data.objects.new('shade', bpy.data.meshes.new('shade')); scene.collection.objects.link(shade)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.18, radius2=0.09, depth=0.16); bm.to_mesh(shade.data); bm.free()
shade.location = (-1.25, -0.5, 1.3); shade.data.materials.append(M_BRASS)
ld = bpy.data.lights.new('lamp', 'POINT'); ld.energy = 90; ld.color = (1.0, 0.78, 0.52); ld.shadow_soft_size = 0.08
lamp = bpy.data.objects.new('lamp', ld); scene.collection.objects.link(lamp); lamp.location = (-1.25, -0.5, 1.24)
# the window light (cool, the chapter tone) as an area light just inside the windows
wd = bpy.data.lights.new('winlight', 'AREA'); wd.energy = 70; wd.color = lin(TONES.get(TONE, TONES['gold'])); wd.size = 3.0; wd.shape = 'RECTANGLE'; wd.size_y = 1.2
win = bpy.data.objects.new('winlight', wd); scene.collection.objects.link(win); win.location = (0, 2.3, 1.9); win.rotation_euler = Euler((math.radians(-70), 0, 0))
# a soft evergreen fill from the camera side so the wall reads as evergreen, never black
fd = bpy.data.lights.new('fill', 'AREA'); fd.energy = 260; fd.color = lin('#BFE3D6'); fd.size = 5.0
fill = bpy.data.objects.new('fill', fd); scene.collection.objects.link(fill); fill.location = (0.5, -1.8, 2.6); fill.rotation_euler = Euler((math.radians(-35), 0, 0))   # aimed at the wall
# volumetric haze so the lamp draws a cone and the windows draw shafts
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (*lin('#0D2A2F'), 1); world.node_tree.nodes['Background'].inputs[1].default_value = 0.25
vol = mat('haze', '#FFFFFF', 1.0); vol.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.09
box('haze', (0, 0.6, 1.5), (8, 4.2, 3.0), vol)

# ── the camera: one real move per plate ────────────────────────────────────────
cd = bpy.data.cameras.new('cam'); cd.lens = 35; cd.sensor_width = 36; cd.dof.use_dof = True; cd.dof.focus_distance = 4.6; cd.dof.aperture_fstop = 5.6
cam = bpy.data.objects.new('cam', cd); scene.collection.objects.link(cam); scene.camera = cam
cam.location = (0.0, -4.3, 1.55); tgt = Vector((0, 0.8, 1.25)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
def key(f, loc, aim):
    scene.frame_set(f); cam.location = loc; cam.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
A, B = (0.0, -4.3, 1.55), None
if MOVE == 'push':   key(1, (0.0, -4.6, 1.58), tgt); key(NFR, (0.0, -3.9, 1.50), tgt)        # dolly in
elif MOVE == 'pull': key(1, (0.0, -3.9, 1.50), tgt); key(NFR, (0.0, -4.7, 1.58), tgt)        # dolly out
elif MOVE == 'truck': key(1, (-0.7, -4.2, 1.55), tgt); key(NFR, (0.7, -4.2, 1.55), tgt)      # lateral — parallax on the desk edge
else: key(1, A, tgt); key(NFR, A, tgt)
for fc in cam.animation_data.action.fcurves:
    for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'

# ── render ─────────────────────────────────────────────────────────────────────
d = os.path.join(OUT, f'{TONE}-{MOVE}'); os.makedirs(d, exist_ok=True); t0 = time.time()
for i in range(1, NFR + 1):
    scene.frame_set(i); scene.render.filepath = os.path.join(d, f'f{i:04d}.png'); bpy.ops.render.render(write_still=True)
    if i == 1 or i % 15 == 0: print(f'[room {TONE}-{MOVE}] {i}/{NFR} t={time.time() - t0:.0f}s', flush=True)
print('DONE', flush=True)
