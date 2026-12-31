"""
THE COUNSEL v2 — the channel's signature rigged 3D presenter, as loop libraries.

Blender 4.5 headless (Cycles CPU, transparent film, shadow catcher):
  blender -b --factory-startup --python scripts/loops3d/render_loops_v2.py -- [--loops reach,point] [--samples 32] [--quick] [--frames N] [--out DIR]

What v2 adds over v1 (all visible on screen):
  * 30 fps loops (the film's rate — no 24→30 pull-down judder), 2 s idle loops instead of 1 s
  * a REACH loop driven by analytic two-bone IK: the hand tracks a target — the basis for
    "the presenter points at / touches the data" compositing (counsel hand anchors below)
  * per-frame HAND and ELBOW anchors in meta.json (handL/handR/elbowL/elbowR) so the
    compositor can land the fingertip on a chart element and draw a leader line
  * eye blinks (the figure reads as alive), a brow raise on the point
  * a TIE bone chain with phase-lagged swing — overlap / follow-through on every gesture
  * lighting matched to the Chambers room: warm lamp key from the upper left (the film's
    lamp sits at 0.26 W, 0.18 H), cool steel fill from the right, evergreen bounce from
    the room, brass kicker — so the figure belongs to the room instead of being pasted on
  * a squash/stretch-friendly rest (hips location keyed on impacts)

Design: 7-head stylized proportions, tailored jacket with lapels/shirt/tie,
porcelain skin, sleek hair cap, glossy eyes, leather shoes.

Outputs (<out>/, default public/loops3d):
  <loop>/f####.png   512x640 RGBA, 30 fps
  meta.json          per-loop frame counts + per-frame head/mouth/hand/elbow anchors (px)
"""
import bpy, bmesh, math, json, os, sys, time
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view

# ── args ────────────────────────────────────────────────────────────────────
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default):
    return argv[argv.index(name) + 1] if name in argv else default
SAMPLES = int(arg('--samples', 48))
ONLY = arg('--loops', '')
QUICK = '--quick' in argv          # low-sample layout probe
MAXF = int(arg('--frames', 0))      # limit frames per loop (layout probe)
OUT_ROOT = arg('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'loops3d'))
OUT_ROOT = os.path.abspath(OUT_ROOT)
RES = (512, 640)
FPS = 30
# figure framing: the ~1.80m figure fills ~88% of the 640px frame
FIG_H_IN_FRAME = 574      # head-top → sole, px (measured alpha bbox)
FEET_Y_IN_FRAME = 626     # sole line, px (measured)

# ── scene reset ─────────────────────────────────────────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16 if QUICK else SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.08
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.max_bounces = 4
scene.cycles.transparent_max_bounces = 8
scene.render.resolution_x, scene.render.resolution_y = RES
scene.render.resolution_percentage = 100
scene.render.fps = FPS
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '8'
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = -0.62
scene.view_settings.gamma = 1.0
scene.render.threads_mode = 'AUTO'
scene.render.use_persistent_data = True

# ── materials ──────────────────────────────────────────────────────────────
def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_lin(h):
    h = h.lstrip('#')
    return tuple(srgb_to_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))

def mat(name, hexcol, rough=0.5, metallic=0.0, sheen=0.0, sss=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*hex_lin(hexcol), 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Specular IOR Level'].default_value = spec
    if sheen > 0:
        bsdf.inputs['Sheen Weight'].default_value = sheen
        bsdf.inputs['Sheen Roughness'].default_value = 0.5
    if sss > 0:
        bsdf.inputs['Subsurface Weight'].default_value = sss
        bsdf.inputs['Subsurface Radius'].default_value = (0.02, 0.009, 0.005)
        bsdf.inputs['Subsurface Scale'].default_value = 0.05
    return m

M_SKIN = mat('skin', '#EFE5CF', rough=0.52, sss=0.18, spec=0.45)
M_HAIR = mat('hair', '#241A15', rough=0.42, spec=0.55)
M_JACKET = mat('jacket', '#1F3A35', rough=0.66, sheen=0.35, spec=0.35)
M_TROUSER = mat('trouser', '#17211F', rough=0.72, sheen=0.25, spec=0.3)
M_SHIRT = mat('shirt', '#F1E8D4', rough=0.62, sheen=0.2, spec=0.35)
M_TIE = mat('tie', '#8E1F2B', rough=0.5, sheen=0.3, spec=0.4)
M_SHOE = mat('shoe', '#1B1310', rough=0.26, spec=0.6)
M_EYE = mat('eye', '#151B18', rough=0.18, spec=0.8)
M_BRASS = mat('brass', '#B8904A', rough=0.32, metallic=1.0)
M_PAPER = mat('paper', '#EFE3C8', rough=0.7, spec=0.3)
M_LAPEL = mat('lapel', '#182A26', rough=0.58, sheen=0.45, spec=0.4)

# ── mesh helpers ────────────────────────────────────────────────────────────
def link(obj):
    scene.collection.objects.link(obj)
    return obj

def set_mat(obj, m):
    obj.data.materials.append(m)

def smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True

def subsurf(obj, levels=2, render=2):
    mod = obj.modifiers.new('subsurf', 'SUBSURF')
    mod.levels = levels
    mod.render_levels = render
    return mod

def mesh_obj(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    return link(bpy.data.objects.new(name, me))

def uv_sphere(name, r=1.0, segs=40, rings=28):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))

def ellipsoid(name, loc, rx, ry, rz, segs=40, rings=28):
    o = uv_sphere(name, 1.0, segs, rings)
    o.location = loc
    o.scale = (rx, ry, rz)
    return o

def capsule(name, p0, p1, r0, r1, segs=32, rings=20):
    """Tapered capsule from p0 (radius r0) to p1 (radius r1)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    L = d.length
    o = uv_sphere(name, 1.0, segs, rings)
    me = o.data
    for v in me.vertices:
        z = v.co.z
        t = (z + 1) / 2
        r = r0 + (r1 - r0) * t
        x, y = v.co.x * r, v.co.y * r
        zz = (z * r1 + L / 2) if z >= 0 else (z * r0 - L / 2)
        v.co = Vector((x, y, zz))
    me.update()
    # orient +Z onto the segment, origin at the midpoint
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = q
    o.location = (p0 + p1) / 2
    return o

def loft(name, profiles, segs=24):
    """Closed loft through (z, rx, ry) rings → a smooth tube; caps at both ends."""
    verts, faces = [], []
    n = len(profiles)
    for (z, rx, ry) in profiles:
        for i in range(segs):
            a = 2 * math.pi * i / segs
            verts.append((rx * math.cos(a), ry * math.sin(a), z))
    for r in range(n - 1):
        for i in range(segs):
            a = r * segs + i
            b = r * segs + (i + 1) % segs
            c = (r + 1) * segs + (i + 1) % segs
            d = (r + 1) * segs + i
            faces.append((a, b, c, d))
    bot = len(verts); verts.append((0, 0, profiles[0][0]))
    top = len(verts); verts.append((0, 0, profiles[-1][0]))
    for i in range(segs):
        faces.append((bot, (i + 1) % segs, i))
        k = (n - 1) * segs
        faces.append((top, k + i, k + (i + 1) % segs))
    return mesh_obj(name, verts, faces)

def box(name, loc, size, rot=(0, 0, 0), bevel=0.0, segments=4):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me))
    for v in me.vertices:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o.location = loc
    o.rotation_euler = Euler([math.radians(a) for a in rot])
    if bevel > 0:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'NONE'
        # give the bevelled box enough geometry to stay smooth
        sub = o.modifiers.new('sub', 'SUBSURF')
        sub.subdivision_type = 'SIMPLE'
        sub.levels = 2
        sub.render_levels = 2
    return o

def prism(name, pts_front, thickness, mat_):
    """A flat polygon extruded by `thickness` along +Y (front at pts_front)."""
    verts = list(pts_front) + [(x, y + thickness, z) for (x, y, z) in pts_front]
    n = len(pts_front)
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        faces.append((i, (i + 1) % n, n + (i + 1) % n, n + i))
    o = mesh_obj(name, verts, faces)
    set_mat(o, mat_)
    return o

# ── the body (rest pose, faces −Y) ──────────────────────────────────────────
parts = []  # (object, bone, weight_fn or None)

def part(obj, bone, m, wf=None, sub=2):
    set_mat(obj, m)
    smooth(obj)
    if sub > 0:
        subsurf(obj, sub, sub)
    parts.append((obj, bone, wf))
    return obj

def smoothstep(e):
    e = max(0.0, min(1.0, e))
    return e * e * (3 - 2 * e)

def joint_blend(r, other):
    """Weight fn for a capsule's START hemisphere: the cap that sits inside
    the parent segment stays with the parent bone, so a bent joint folds as a
    smooth taper instead of a ball joint."""
    return lambda z: (smoothstep((z + r * 0.85) / (r * 1.7)), other)

# head: egg with a tapered chin
head = uv_sphere('head', 1.0, 48, 36)
for v in head.data.vertices:
    z = v.co.z
    taper = 1.0 - 0.22 * max(0.0, -z) ** 1.6      # narrows toward the chin
    back = 1.0 + 0.06 * max(0.0, v.co.y)         # slightly fuller at the back
    v.co = Vector((v.co.x * 0.098 * taper, v.co.y * 0.112 * back * (0.9 + 0.1 * taper), z * 0.135))
head.location = (0, 0, 1.655)
part(head, 'head', M_SKIN, sub=2)

# hair cap — the head's own ellipsoid scaled up, cut along a tilted hairline
hair = uv_sphere('hair', 1.0, 48, 36)
for v in hair.data.vertices:
    z = v.co.z
    taper = 1.0 - 0.22 * max(0.0, -z) ** 1.6
    v.co = Vector((v.co.x * 0.098 * taper, v.co.y * 0.112 * (0.9 + 0.1 * taper), z * 0.135))
bm = bmesh.new(); bm.from_mesh(hair.data)
kill = []
for f in bm.faces:
    c = f.calc_center_median()
    # hairline: high on the face (−y), low at the nape (+y)
    t = (c.y / 0.112 + 1) / 2
    zl = 0.065 - 0.155 * (t ** 1.2)
    if c.z < zl:
        kill.append(f)
bmesh.ops.delete(bm, geom=kill, context='FACES')
bm.to_mesh(hair.data); bm.free()
hair.location = (0, 0.004, 1.657)
hair.scale = (1.045, 1.06, 1.05)
set_mat(hair, M_HAIR); smooth(hair)
sol = hair.modifiers.new('solid', 'SOLIDIFY'); sol.thickness = 0.012; sol.offset = 1.0
subsurf(hair, 2, 2)
parts.append((hair, 'head', None))

# eyes + brows
for sx in (-1, 1):
    e = uv_sphere('eye', 1.0, 24, 16)
    e.scale = (0.013, 0.006, 0.013)
    e.location = (sx * 0.036, -0.1035, 1.6665)
    set_mat(e, M_EYE); smooth(e)
    parts.append((e, 'head', None))
    b = box('brow', (sx * 0.038, -0.1005, 1.6905), (0.034, 0.008, 0.0075), rot=(0, sx * -6, 0), bevel=0.003)
    set_mat(b, M_HAIR); smooth(b)
    parts.append((b, 'head', None))

# neck
neck = capsule('neck', (0, 0, 1.44), (0, 0, 1.58), 0.046, 0.040, segs=28, rings=16)
part(neck, 'neck', M_SKIN, sub=2)

# torso — tailored jacket
torso = loft('torso', [
    (0.92, 0.185, 0.112), (0.98, 0.178, 0.108), (1.08, 0.163, 0.100),
    (1.20, 0.178, 0.108), (1.30, 0.196, 0.118), (1.40, 0.212, 0.112),
    (1.44, 0.218, 0.100), (1.47, 0.175, 0.086), (1.49, 0.105, 0.072), (1.50, 0.062, 0.058),
], segs=32)
def torso_w(z):
    return max(0.0, min(1.0, (z - 1.12) / 0.22))
part(torso, 'spine', M_JACKET, wf=lambda z: (1.0 - torso_w(z), 'chest'), sub=2)

# pelvis (trousers)
pelvis = loft('pelvis', [
    (0.78, 0.150, 0.095), (0.84, 0.172, 0.104), (0.92, 0.180, 0.108), (0.97, 0.172, 0.104),
], segs=28)
part(pelvis, 'hips', M_TROUSER, sub=2)

# shirt V + collar + tie + lapels + pocket square + brass pin
part(prism('shirtV', [(-0.058, -0.112, 1.478), (0.058, -0.112, 1.478), (0, -0.128, 1.20)], 0.02, M_SHIRT), 'chest', M_SHIRT)
def tie_w(z):
    return smoothstep((z - 1.30) / 0.06)   # 1 at the knot (tie1), 0 at the tip (tie2)
part(prism('tie', [(-0.016, -0.132, 1.44), (0.016, -0.132, 1.44), (0.012, -0.134, 1.21), (-0.012, -0.134, 1.21)], 0.012, M_TIE), 'tie1', M_TIE, wf=lambda z: (tie_w(z), 'tie2'))
part(box('tieKnot', (0, -0.128, 1.462), (0.036, 0.016, 0.04), rot=(0, 0, 0), bevel=0.006), 'chest', M_TIE)
for sx in (-1, 1):
    lp = box('lapel', (sx * 0.060, -0.118, 1.345), (0.042, 0.014, 0.30), rot=(0, sx * 11, 0), bevel=0.004)
    part(lp, 'chest', M_LAPEL)
    col = prism('collar', [(sx * 0.012, -0.101, 1.505), (sx * 0.078, -0.096, 1.495), (sx * 0.052, -0.120, 1.428), (sx * 0.012, -0.118, 1.438)], 0.012, M_SHIRT)
    part(col, 'chest', M_SHIRT)
part(prism('pocket', [(-0.150, -0.113, 1.30), (-0.118, -0.116, 1.30), (-0.134, -0.120, 1.335)], 0.012, M_SHIRT), 'chest', M_SHIRT)
pin = uv_sphere('pin', 1.0, 16, 10); pin.scale = (0.006, 0.006, 0.006); pin.location = (0.088, -0.118, 1.40)
part(pin, 'chest', M_BRASS, sub=1)

# shoulders + arms (sleeves), cuffs, hands
def limb_set(sx, tag):
    sh = Vector((sx * 0.212, 0, 1.40))
    el = Vector((sx * 0.23, 0, 1.13))
    wr = Vector((sx * 0.245, -0.01, 0.87))
    cap = ellipsoid('shoulder', sh, 0.056, 0.056, 0.054)
    part(cap, 'upper_arm.' + tag, M_JACKET, sub=2)
    part(capsule('upper', sh, el, 0.052, 0.046), 'upper_arm.' + tag, M_JACKET, sub=2)
    part(capsule('fore', el, wr, 0.040, 0.034), 'forearm.' + tag, M_JACKET, wf=joint_blend(0.040, 'upper_arm.' + tag), sub=2)
    # shirt cuff at the wrist
    cf = capsule('cuff', wr + Vector((0, 0, 0.035)), wr + Vector((0, 0, 0.005)), 0.036, 0.033, segs=24, rings=12)
    part(cf, 'forearm.' + tag, M_SHIRT, sub=1)
    hnd = ellipsoid('hand', (0, 0, 0), 0.036, 0.016, 0.052, segs=28, rings=18)
    hnd.location = wr + Vector((sx * 0.004, -0.005, -0.058))
    part(hnd, 'hand.' + tag, M_SKIN, sub=2)
    th = capsule('thumb', hnd.location + Vector((-sx * 0.030, -0.012, 0.015)), hnd.location + Vector((-sx * 0.040, -0.016, -0.012)), 0.009, 0.007, segs=12, rings=8)
    part(th, 'hand.' + tag, M_SKIN, sub=1)
    return sh, el, wr
L = limb_set(1, 'L')
R = limb_set(-1, 'R')

# legs + shoes
def leg_set(sx, tag):
    hip = Vector((sx * 0.09, 0, 0.95))
    knee = Vector((sx * 0.088, 0, 0.50))
    ank = Vector((sx * 0.088, 0, 0.08))
    part(capsule('thigh', hip, knee, 0.082, 0.064), 'thigh.' + tag, M_TROUSER, sub=2)
    part(capsule('shin', knee, ank, 0.060, 0.044), 'shin.' + tag, M_TROUSER, wf=joint_blend(0.060, 'thigh.' + tag), sub=2)
    kn = ellipsoid('knee', knee, 0.062, 0.060, 0.058, segs=24, rings=16)
    part(kn, 'shin.' + tag, M_TROUSER, sub=1)
    sh = box('shoe', (sx * 0.088, -0.055, 0.034), (0.094, 0.25, 0.066), bevel=0.028, segments=6)
    part(sh, 'foot.' + tag, M_SHOE, sub=0)
    return hip, knee, ank
LL = leg_set(1, 'L')
RL = leg_set(-1, 'R')

# the document the READ loop holds (parented to the chest, between the hands)
doc = box('doc', (0, -0.24, 1.26), (0.22, 0.004, 0.30), rot=(-28, 0, 0), bevel=0.002)
set_mat(doc, M_PAPER); smooth(doc)
parts.append((doc, 'chest', None))
# two hairlines of "text" on the document (thin dark boxes) so it reads as a page
for i in range(9):
    ln = box('docline', (0, -0.0, 1.26 + 0.12 - i * 0.028), (0.15 if i % 4 else 0.10, 0.0015, 0.006), bevel=0.0)
    ln.rotation_euler = Euler((math.radians(-28), 0, 0))
    # offset along the page normal
    nrm = Vector((0, -math.cos(math.radians(28)), -math.sin(math.radians(-28)) * 0 + math.sin(math.radians(28)) * -1)).normalized()
    ln.location = Vector((0, -0.24, 1.26)) + Vector((0, 0.0, 0.12 - i * 0.028))
    ln.location += Vector((0, -0.0025 * math.cos(math.radians(28)), 0.0025 * math.sin(math.radians(28))))
    set_mat(ln, M_TROUSER)
    parts.append((ln, 'chest', None))

# ── armature ─────────────────────────────────────────────────────────────────
def bone_defs():
    return [
        ('hips', (0, 0, 0.95), (0, 0, 1.10), None),
        ('spine', (0, 0, 1.10), (0, 0, 1.32), 'hips'),
        ('chest', (0, 0, 1.32), (0, 0, 1.50), 'spine'),
        ('neck', (0, 0, 1.50), (0, 0, 1.58), 'chest'),
        ('head', (0, 0, 1.58), (0, 0, 1.80), 'neck'),
        ('upper_arm.L', L[0], L[1], 'chest'), ('forearm.L', L[1], L[2], 'upper_arm.L'),
        ('hand.L', L[2], (L[2].x, L[2].y - 0.02, L[2].z - 0.10), 'forearm.L'),
        ('upper_arm.R', R[0], R[1], 'chest'), ('forearm.R', R[1], R[2], 'upper_arm.R'),
        ('hand.R', R[2], (R[2].x, R[2].y - 0.02, R[2].z - 0.10), 'forearm.R'),
        ('thigh.L', LL[0], LL[1], 'hips'), ('shin.L', LL[1], LL[2], 'thigh.L'),
        ('foot.L', LL[2], (LL[2].x, LL[2].y - 0.14, 0.02), 'shin.L'),
        ('thigh.R', RL[0], RL[1], 'hips'), ('shin.R', RL[1], RL[2], 'thigh.R'),
        ('foot.R', RL[2], (RL[2].x, RL[2].y - 0.14, 0.02), 'shin.R'),
        # v2: the tie as a 2-bone chain off the chest — overlap / follow-through
        ('tie1', (0, -0.134, 1.44), (0, -0.134, 1.33), 'chest'),
        ('tie2', (0, -0.134, 1.33), (0, -0.134, 1.21), 'tie1'),
    ]
arm_data = bpy.data.armatures.new('counsel_rig')
arm = link(bpy.data.objects.new('counsel_rig', arm_data))
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
for name, h, t, parent in bone_defs():
    b = eb.new(name)
    b.head, b.tail = Vector(h), Vector(t)
    b.roll = 0.0
    if parent:
        b.parent = eb[parent]
        b.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')
arm.show_in_front = True

# skin: every part is rigidly (or smoothly, by a z-weight fn) bound to its bone
for obj, bone, wf in parts:
    vg = obj.vertex_groups.new(name=bone)
    if wf is None:
        vg.add([v.index for v in obj.data.vertices], 1.0, 'REPLACE')
    else:
        other = None
        vg2 = None
        for v in obj.data.vertices:
            w, ob = wf(v.co.z)
            if ob and ob != other:
                other = ob
                vg2 = obj.vertex_groups.new(name=other)
            if w > 0:
                vg.add([v.index], w, 'REPLACE')
            if w < 1 and vg2 is not None:
                vg2.add([v.index], 1 - w, 'REPLACE')
    mod = obj.modifiers.new('arm', 'ARMATURE')
    mod.object = arm
    obj.parent = arm

# the ground: shadow catcher (soft contact shadow with real alpha)
ground = box('ground', (0, 0, -0.004), (12, 12, 0.004), bevel=0.0)
ground.is_shadow_catcher = True
ground.visible_shadow = True

# ── camera + lights ─────────────────────────────────────────────────────────
cam_data = bpy.data.cameras.new('cam')
cam_data.lens = 100
cam_data.sensor_fit = 'VERTICAL'
cam_data.sensor_height = 45
cam_data.dof.use_dof = False
cam = link(bpy.data.objects.new('cam', cam_data))
cam.location = (0.62, -4.55, 0.93)
tgt = Vector((0, 0, 0.95))
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

def area(name, loc, target, size, power, color, size_y=None):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = power
    ld.color = color
    ld.size = size
    if size_y:
        ld.shape = 'RECTANGLE'; ld.size_y = size_y
    o = link(bpy.data.objects.new(name, ld))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
# the room: the film's lamp is upper-left (0.26 W, 0.18 H) and warm brass; the right edge is cool steel.
area('key', (-2.1, -1.6, 2.6), (0, 0, 1.25), 1.6, 300, (1.0, 0.84, 0.66))          # the lamp
area('fill', (2.4, -1.9, 1.4), (0, 0, 1.1), 2.6, 60, (0.62, 0.78, 1.0))            # steel from the right
area('rim', (1.2, 1.8, 2.4), (0, 0, 1.45), 0.8, 520, (0.80, 0.92, 1.0), size_y=2.0)
area('kicker', (-1.6, 1.6, 2.0), (0, 0, 1.4), 0.8, 300, (1.0, 0.78, 0.52))
area('bounce', (0.3, -1.2, -0.2), (0, 0, 1.0), 2.0, 18, (1.0, 0.86, 0.70))        # the desk's warm bounce
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (*hex_lin('#10383C'), 1)                              # evergreen room bounce
bg.inputs[1].default_value = 0.08

# ── pose helpers (degrees; rest = A-pose) ────────────────────────────────────
def P(bone, x=0.0, y=0.0, z=0.0):
    return (bone, (x, y, z))

def clear_pose():
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)

def key_pose(frame, keys, loc=None):
    scene.frame_set(frame)
    for bone, (x, y, z) in keys:
        pb = arm.pose.bones[bone]
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((math.radians(x), math.radians(y), math.radians(z)))
        pb.keyframe_insert('rotation_euler', frame=frame)
    if loc:
        for bone, (dx, dy, dz) in loc:
            pb = arm.pose.bones[bone]
            pb.location = (dx, dy, dz)
            pb.keyframe_insert('location', frame=frame)

def _all_fcurves():
    ad = arm.animation_data
    fc = []
    try:
        for layer in ad.action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    fc.extend(cb.fcurves)
    except Exception:
        fc = list(ad.action.fcurves)
    return fc

def finish_curves():
    ad = arm.animation_data
    if not ad or not ad.action:
        return
        # Blender 4.4+ slotted actions: fcurves live in channelbags
    fcurves = []
    try:
        for layer in ad.action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    fcurves.extend(cb.fcurves)
    except Exception:
        fcurves = list(ad.action.fcurves)
    for fc in fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'

def new_action(name):
    clear_pose()
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    clear_pose()
    arm.animation_data_create()
    arm.animation_data.action = a
        # Blender 4.4+ needs a slot assignment for the action to drive the object
    try:
        if hasattr(a, 'slots') and len(a.slots) == 0:
            a.slots.new(id_type='OBJECT', name='counsel')
        if hasattr(a, 'slots') and len(a.slots) > 0 and hasattr(arm.animation_data, 'action_slot'):
            arm.animation_data.action_slot = a.slots[0]
    except Exception:
        pass
    return a

def pose(bone, x=0.0, y=0.0, z=0.0):
    pb = arm.pose.bones[bone]
    pb.rotation_mode = 'XYZ'
    pb.rotation_euler = Euler((math.radians(x), math.radians(y), math.radians(z)))

# reference anchors in head-bone local space (rest pose)
scene.frame_set(1)
clear_pose()
bpy.context.view_layer.update()
pb_head = arm.pose.bones['head']
def to_local(p):
    return pb_head.matrix.inverted() @ Vector(p)
pb_hL = arm.pose.bones['hand.L']; pb_hR = arm.pose.bones['hand.R']
pb_eL = arm.pose.bones['forearm.L']; pb_eR = arm.pose.bones['forearm.R']
def hand_pt(side):
    # the fingertip: 0.05 m beyond the wrist along the hand bone
    pb = arm.pose.bones['hand.' + side]
    return arm.matrix_world @ (pb.head + (pb.tail - pb.head) * 1.25)
def elbow_pt(side):
    pb = arm.pose.bones['forearm.' + side]
    return arm.matrix_world @ pb.head
ANCH = {
    'head': to_local((0, 0, 1.655)),
    'mouth': to_local((0, -0.1085, 1.612)),
    'chin': to_local((0, -0.04, 1.535)),
    'top': to_local((0, 0, 1.795)),
    'eyeL': to_local((0.036, -0.104, 1.6665)),
    'eyeR': to_local((-0.036, -0.104, 1.6665)),
}

def dirv(swing, abduct, side=1):
    """Unit direction for a limb that hangs DOWN at rest. swing<0 = forward
    (toward −Y), abduct>0 = outward (toward +X for the L side)."""
    a = math.radians(swing); b = math.radians(-abduct * side)
    v = Vector((0, math.sin(a), -math.cos(a)))
    return Vector((math.cos(a) * 0 + v.x * math.cos(b) + v.z * math.sin(b), v.y, -v.x * math.sin(b) + v.z * math.cos(b))).normalized()

def aim(bone, d, twist=0.0):
    """Point a pose bone along armature-space direction d (its head stays)."""
    pb = arm.pose.bones[bone]
    bpy.context.view_layer.update()
    head = pb.head.copy()
    q = Vector((0, 1, 0)).rotation_difference(Vector(d).normalized())
    m = q.to_matrix().to_4x4()
    if twist:
        m = m @ Euler((0, math.radians(twist), 0)).to_matrix().to_4x4()
    m.translation = head
    pb.matrix = m
    bpy.context.view_layer.update()

def ik_arm(side, target, pole=(0, -1, 0.2), twist=0.0):
    """Analytic two-bone IK: place the hand at `target` (armature space) by aiming the
    upper arm at a solved elbow and the forearm at the target. `pole` is the direction the
    elbow bends toward. Returns the reachable target actually hit."""
    up, fo, hd = f'upper_arm.{side}', f'forearm.{side}', f'hand.{side}'
    bpy.context.view_layer.update()
    S = arm.pose.bones[up].head.copy()
    L1 = arm.pose.bones[up].length; L2 = arm.pose.bones[fo].length
    T = Vector(target); d = T - S; dist = min(d.length, L1 + L2 - 1e-4)
    dirT = d.normalized()
    # the elbow: law of cosines in the plane (S, T, pole)
    a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(0.0, L1 * L1 - a * a))
    pv = Vector(pole); n = (dirT.cross(pv)).normalized(); pv2 = n.cross(dirT).normalized()
    E = S + dirT * a + pv2 * h
    aim(up, E - S, twist); aim(fo, (S + dirT * dist) - E, 0.0); aim(hd, dirT, twist)
    bpy.context.view_layer.update()
    return S + dirT * dist

def key_ik(frame, sides, eulers=None, loc=None):
    """sides: {'L': (target, pole)} — key IK-solved arms + eulers + locations at `frame`."""
    scene.frame_set(frame)
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    for side, (tgt, pole) in sides.items():
        ik_arm(side, tgt, pole)
        for b in (f'upper_arm.{side}', f'forearm.{side}', f'hand.{side}'):
            arm.pose.bones[b].keyframe_insert('rotation_quaternion', frame=frame)
    for bone, (x, y, z) in (eulers or {}).items():
        pb = arm.pose.bones[bone]; pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((math.radians(x), math.radians(y), math.radians(z)))
        pb.keyframe_insert('rotation_euler', frame=frame)
    for bone, (dx, dy, dz) in (loc or {}).items():
        pb = arm.pose.bones[bone]; pb.location = (dx, dy, dz); pb.keyframe_insert('location', frame=frame)

def key_aims(frame, aims, eulers=None, loc=None):
    """aims: {bone: (swing, abduct, side, twist)}; eulers: {bone: (x,y,z)}."""
    scene.frame_set(frame)
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    for bone, (sw, ab, side, tw) in aims.items():
        aim(bone, dirv(sw, ab, side), tw)
        arm.pose.bones[bone].keyframe_insert('rotation_quaternion', frame=frame)
    for bone, (x, y, z) in (eulers or {}).items():
        pb = arm.pose.bones[bone]
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((math.radians(x), math.radians(y), math.radians(z)))
        pb.keyframe_insert('rotation_euler', frame=frame)
    for bone, (dx, dy, dz) in (loc or {}).items():
        pb = arm.pose.bones[bone]
        pb.location = (dx, dy, dz)
        pb.keyframe_insert('location', frame=frame)

def rest_aims(sideL=1, sideR=-1, swing=-6, abduct=8, foreSwing=-16, foreAbduct=6):
    return {'upper_arm.L': (swing, abduct, 1, 0), 'forearm.L': (foreSwing, foreAbduct, 1, 0), 'hand.L': (foreSwing - 6, foreAbduct, 1, 0),
            'upper_arm.R': (swing, abduct, -1, 0), 'forearm.R': (foreSwing, foreAbduct, -1, 0), 'hand.R': (foreSwing - 6, foreAbduct, -1, 0),
            'thigh.L': (0, 3, 1, 0), 'shin.L': (0, 3, 1, 0), 'thigh.R': (0, 3, -1, 0), 'shin.R': (0, 3, -1, 0)}


# ── loops ───────────────────────────────────────────────────────────────────
LOOPS = {}
def loop(name, frames):
    def deco(fn):
        LOOPS[name] = (frames, fn)
        return fn
    return deco
@loop('probe', 10)
def anim_probe():
    tests = [
        ('upper_arm.L', (0, 40, 1, 0)), ('upper_arm.L', (-40, 0, 1, 0)), ('upper_arm.L', (0, -40, 1, 0)), ('upper_arm.L', (40, 0, 1, 0)),
        ('forearm.L', (-60, 0, 1, 0)), ('forearm.L', (0, 40, 1, 0)), ('forearm.L', (0, -40, 1, 0)), ('forearm.L', (60, 0, 1, 0)),
    ]
    for i, (bone, spec) in enumerate(tests, start=1):
        a = rest_aims(); a[bone] = spec
        key_aims(i, a, eulers={'spine': (1.5, 0, 0), 'neck': (-2, 0, 0), 'head': (1, 0, 0)})
    key_aims(9, rest_aims(), eulers={'spine': (1.5, 0, 0), 'head': (1, 25, 0)})
    key_aims(10, rest_aims(), eulers={'spine': (1.5, 0, 0), 'head': (1, 0, 25)})


def sin01(f, period, phase=0.0):     # 0..1 sine over the loop
    return 0.5 - 0.5 * math.cos(2 * math.pi * ((f - 1) / period + phase))

def sgn(f, period, phase=0.0):       # −1..1 sine
    return math.sin(2 * math.pi * ((f - 1) / period + phase))

EYES = [o for o in bpy.data.objects if o.name.startswith('eye')]
def key_blink(frame, closed):
    for e in EYES:
        e.scale = (0.013, 0.006, 0.0025 if closed else 0.013)
        e.keyframe_insert('scale', frame=frame)

def blinks(n, period=75, length=3):
    # blink frames: every `period` frames (2.5 s at 30 fps), `length` frames long, offset per loop length
    out = []; f = 20 + (n % 7)
    while f < n:
        out.extend(range(f, f + length)); f += period
    return out

def rest_keys(breath=0.0):
    keys = [P('spine', x=1.5 + breath * 0.4), P('neck', x=-2.0), P('head', x=1.0 - breath * 0.5),
            P('upper_arm.L', x=-4, z=-7), P('forearm.L', x=-12),
            P('upper_arm.R', x=-4, z=7), P('forearm.R', x=-12)]
    return keys

def U(f, n):  # phase 0..1 over an n-frame loop (frame 1 = 0)
    return ((f - 1) % n) / n

def wave1(f, n, ph=0.0):  # −1..1 sine
    return math.sin(2 * math.pi * (U(f, n) + ph))

def limb(side, us, ua, fs, fa, ht=0):
    """aims for one arm: upper (swing, abduct), forearm (swing, abduct), hand twist."""
    return {f'upper_arm.{side}': (us, ua, 1 if side == 'L' else -1, 0),
            f'forearm.{side}': (fs, fa, 1 if side == 'L' else -1, 0),
            f'hand.{side}': (fs - 8, fa, 1 if side == 'L' else -1, ht)}

def rest_arm(side):
    return limb(side, -6, 8, -16, 6)

def body(x=1.5, hy=0, hz=0, cy=0, cz=0, nx=-2, ny=0, nz=0, hdx=1, hdy=0, hdz=0, swing=0.0):
    # v2: the tie lags the chest by a phase — follow-through
    return {'spine': (x, hy, hz), 'chest': (0, cy, cz), 'neck': (nx, ny, nz), 'head': (hdx, hdy, hdz),
            'tie1': (6 + swing * 18, 0, -swing * 6), 'tie2': (4 + swing * 26, 0, -swing * 9)}

def legs(tl, bl, tr, br):
    """thigh swings + knee bends (deg): shin = thigh + bend (bend>0 = knee flexed)."""
    return {'thigh.L': (tl, 2, 1, 0), 'shin.L': (tl + bl, 2, 1, 0),
            'thigh.R': (tr, 2, -1, 0), 'shin.R': (tr + br, 2, -1, 0)}

@loop('walk', 30)
def anim_walk():
    for f in (1, 4, 8, 11, 15, 18, 22, 25, 29, 31):
        u = U(f, 30); c = math.cos(2 * math.pi * u)
        tl, tr = -27 * c, 27 * c
        def bend(th, off):
            uu = (u + off) % 1
            return (6 + 50 * math.sin(math.pi * (uu - 0.5) / 0.5) ** 1.3) if uu >= 0.5 else (4 + 7 * math.sin(2 * math.pi * uu))
        a = {**legs(tl, bend(tl, 0.0), tr, bend(tr, 0.5)),
             **limb('L', 6 + 20 * c, 8, 6 + 20 * c - 26, 6), **limb('R', 6 - 20 * c, 8, 6 - 20 * c - 26, 6)}
        key_aims(f, a, eulers=body(x=4, hy=6 * c, hz=2.5 * c, cy=-6 * c, ny=-4 * c, hdy=3 * c, hdx=0),
                 loc={'hips': (0, 0, -0.016 * abs(c))})

@loop('present', 60)
def anim_present():
    for f in range(1, 62, 5):
        b = wave1(f, 60)
        a = {**rest_arm('R'), **limb('L', -58 + 4 * b, 30 + 3 * b, -88, 20 + 7 * b, 20), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=1.5 + 0.6 * b, hz=-2, cy=-4, hdy=-10, hdx=1 + 1.6 * b, hdz=2),
                 loc={'hips': (0.006 * b, 0, 0.003 * b)})

@loop('point', 60)
def anim_point():
    for f in range(1, 62, 5):
        w = 3 * wave1(f, 60)
        a = {**rest_arm('R'), **limb('L', -72, 52 + w, -96, 44 + w, 30), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=0.5, cy=-8, hdy=-14, hdx=-2, hz=-3))

@loop('think', 60)
def anim_think():
    for f in range(1, 62, 5):
        b = wave1(f, 60)
        a = {**rest_arm('L'), **limb('R', -48, 10, -128, -28, 40), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=0.5, cy=6, hdx=-6 + 1.5 * b, hdy=8, hdz=-6))

@loop('wave', 45)
def anim_wave():
    for f in range(1, 46, 3):
        w = 26 * wave1(f, 15)
        a = {**rest_arm('R'), **limb('L', -8, 138, -10, 138 + w, 10), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=0.5, hdy=-6, hdx=-3, hz=2))

@loop('read', 60)
def anim_read():
    for f in range(1, 61, 8):
        b = wave1(f, 60)
        a = {**limb('L', -42, 12, -108, -18, 60), **limb('R', -42, 12, -108, -18, -60), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=4 + b, nx=14, hdx=20 + 2 * b))

@loop('palms', 60)
def anim_palms():
    for f in range(1, 62, 5):
        b = wave1(f, 60)
        a = {**limb('L', -28, 46, -70, 36, 70), **limb('R', -28, 46, -70, 36, -70), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=-1 + 0.5 * b, hdx=-2, hz=0), loc={'hips': (0, 0, 0.005 * b)})

@loop('crossarms', 60)
def anim_cross():
    for f in range(1, 62, 5):
        b = wave1(f, 60)
        a = {**limb('L', -24, 30, -54, -78, 60), **limb('R', -16, 30, -26, -78, -60), **legs(0, 3, 0, 3)}
        key_aims(f, a, eulers=body(x=1 + 0.5 * b, hdx=-1 + 0.6 * b, hdz=-4))

@loop('shock', 30)
def anim_shock():
    base = rest_aims()
    key_aims(1, base, eulers=body())
    hit = {**limb('L', -40, 68, -105, 25, 40), **limb('R', -40, 68, -105, 25, -40), **legs(0, 3, 0, 3)}
    key_aims(4, hit, eulers=body(x=-9, cy=0, nx=-10, hdx=-14), loc={'hips': (0, 0.03, 0)})
    key_aims(10, hit, eulers=body(x=-7, nx=-8, hdx=-11), loc={'hips': (0, 0.025, 0)})
    key_aims(30, hit, eulers=body(x=-7, nx=-8, hdx=-11), loc={'hips': (0, 0.025, 0)})

def clamp01(x): return max(0.0, min(1.0, x))

@loop('reach', 60)
def anim_reach():
    """v2: the hand TRACKS a target — rest → reach out to the right at chest height → hold
    (with a small correction, as if tapping a chart element) → return. Two-bone IK."""
    for f in range(1, 62, 3):
        u = U(f, 60)
        # the reach envelope: out over 0.35, hold with a tap at 0.55, back by 0.9
        if u < 0.35: k = smoothstep(u / 0.35)
        elif u < 0.75: k = 1.0
        else: k = 1.0 - smoothstep((u - 0.75) / 0.15)
        tap = 0.03 * math.sin(math.pi * clamp01((u - 0.5) / 0.12)) if 0.5 <= u <= 0.62 else 0.0
        tgt = (0.62 * k, -0.30 - 0.12 * k - tap, 1.22 + 0.10 * k)
        key_ik(f, {'L': (tgt, (0.6, -0.6, -0.5))},
               eulers={**body(x=1.5 + 2.5 * k, cy=-10 * k, hdy=-16 * k, hdx=-2 * k, swing=k),
                       **{b: (0, 0, 0) for b in ('upper_arm.R', 'forearm.R', 'hand.R')}},
               loc={'hips': (0.02 * k, 0, -0.004 * k)})
        arm.pose.bones['upper_arm.R'].rotation_mode = 'XYZ'
        rest = rest_arm('R')
        for b, (sw, ab, sd, tw) in rest.items():
            aim(b, dirv(sw, ab, sd), tw); arm.pose.bones[b].keyframe_insert('rotation_quaternion', frame=f)

# ── render ──────────────────────────────────────────────────────────────────
def frame_paths(loop, i):
    d = os.path.join(OUT_ROOT, loop)
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, f'f{i:04d}.png')

def set_cycles_frames(n):
    for fc in arm.animation_data.action.fcurves if hasattr(arm.animation_data.action, 'fcurves') else []:
        pass

def project(pworld):
    co = world_to_camera_view(scene, cam, pworld)
    return [round(co.x * RES[0], 2), round((1 - co.y) * RES[1], 2)]

meta = {'fps': FPS, 'w': RES[0], 'h': RES[1], 'figH': FIG_H_IN_FRAME, 'feetY': FEET_Y_IN_FRAME,
        'loops': {}}
# F-55: merge, never clobber — a run that renders one loop keeps every other loop's anchors
_meta_path = os.path.join(OUT_ROOT, 'meta.json')
if os.path.exists(_meta_path):
    try:
        with open(_meta_path) as _fh: _prev = json.load(_fh)
        if isinstance(_prev.get('loops'), dict): meta['loops'].update(_prev['loops'])
    except Exception as _e: print('meta merge skipped:', _e)
order = [n for n in ['probe', 'walk', 'present', 'point', 'think', 'wave', 'read', 'palms', 'crossarms', 'shock', 'reach'] if (not ONLY or n in ONLY.split(','))]
t0 = time.time()
for name in order:
    frames, fn = LOOPS[name]
    act = new_action(name)
    fn()
    for bf in blinks(frames): key_blink(bf, True)
    for bf in sorted(set(blinks(frames)) | {b - 1 for b in blinks(frames)} | {max(b) + 1 for b in [blinks(frames)] if b}): key_blink(bf, False)
    finish_curves()
    if name == 'probe':
        for fc in _all_fcurves():
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'
    doc.hide_render = name != 'read'
    for o in bpy.data.objects:
        if o.name.startswith('docline'):
            o.hide_render = name != 'read'
    anchors = []
    nF = min(frames, MAXF) if MAXF else frames
    for i in range(1, nF + 1):
        scene.frame_set(i)
        bpy.context.view_layer.update()
        pb = arm.pose.bones['head']
        anchors.append({k: project(arm.matrix_world @ pb.matrix @ Vector(v)) for k, v in ANCH.items()})
        anchors[-1].update({'handL': project(hand_pt('L')), 'handR': project(hand_pt('R')), 'elbowL': project(elbow_pt('L')), 'elbowR': project(elbow_pt('R'))})
        scene.render.filepath = frame_paths(name, i)
        bpy.ops.render.render(write_still=True)
        print(f'[{name}] {i}/{frames}  t={time.time() - t0:.0f}s', flush=True)
    meta['loops'][name] = {'frames': frames, 'loopable': name != 'shock', 'anchors': anchors}

with open(os.path.join(OUT_ROOT, 'meta.json'), 'w') as fh:
    json.dump(meta, fh)
print('DONE', flush=True)
