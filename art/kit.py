"""Modelling kit for the app's 3D objects. 1 unit = 10 cm, Z is up, +Y goes away from the reader."""
import bpy, bmesh, math, os, random
from mathutils import Vector
M = {}
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
def mat(c, rough=.6, metal=0, bump=0, bscale=8, coat=0, emit=0):
    """A colour ('#rrggbb'), or a name the app fills in: 'tint', 'tint2' (its colour) or '@screen' (a drawn picture)."""
    k = (c, rough, metal, coat, emit)
    if k not in M:
        m = bpy.data.materials.new(c); M[k] = m; m['c'] = c
        m['kind'] = c[1:] if c[0] == '@' else c if c in ('tint', 'tint2') else 'metal' if metal else 'glow' if emit else 'gloss' if rough < .35 or coat else 'matte'
    return M[k]
def group(name='g', loc=(0, 0, 0), rot=(0, 0, 0), scale=1, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); e.location = loc; e.rotation_euler = [math.radians(a) for a in rot]
    e.scale = (scale,) * 3 if not isinstance(scale, (tuple, list)) else scale; e.parent = parent; return e
def add(me, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, bevel=0, seg=2):
    o = bpy.data.objects.new(me.name, me); bpy.context.collection.objects.link(o); o.parent = parent; o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    me.materials.append(m if not isinstance(m, str) else mat(m))
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(35)
    if smooth:
        for p in me.polygons: p.use_smooth = True
        if bevel: w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    return o
def mesh(v, f, name='m'):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); return me
def box(s, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), r=.06, corner=0, seg=2):
    """loc is the centre of the base. corner rounds the upright edges."""
    w, d, h = s; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, (v.co.z + .5) * h))
    if corner: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * .9], offset=corner, segments=5, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free()
    return add(me, m, parent, loc, rot, True, min(r, min(s) * .49), seg)
def soft(s, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), puff=.18, seed=1, lumps=.05):
    """A stuffed fabric block: subdivided, puffed, slightly uneven."""
    w, d, h = s; rnd = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
    ph = [rnd.random() * 6 for _ in range(6)]
    for v in bm.verts:
        x, y, z = v.co * 2; n = 5; k = (abs(x) ** n + abs(y) ** n + abs(z) ** n) ** (1 / n); x, y, z = x / k, y / k, z / k
        q = 1 + lumps * (math.sin(x * 4 + ph[0]) * math.cos(y * 5 + ph[1]) + .6 * math.sin(y * 9 + ph[2] + x * 3))
        v.co = Vector((x * w / 2, y * d / 2, (z * (q if z > 0 else 1) * (1 + puff * (1 - x * x) * (1 - y * y) * (z > 0)) + 1) * h / 2))
    me = bpy.data.meshes.new('soft'); bm.to_mesh(me); bm.free(); return add(me, m, parent, loc, rot)
def lathe(prof, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), n=28, smooth=True, bevel=0, caps=True):
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in prof for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)]
    if caps: f += [tuple(range(n))[::-1], tuple((len(prof) - 1) * n + i for i in range(n))]
    o = add(mesh(v, f), m, parent, loc, rot, smooth)
    if smooth: e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(40)
    return o
def cyl(r, h, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), e=.03, n=24):
    e = min(e, r * .4, h * .4); return lathe([(r - e, 0), (r - e * .3, e * .3), (r, e), (r, h - e), (r - e * .3, h - e * .3), (r - e, h)], m, parent, loc, rot, n)
def ball(r, m, parent=None, loc=(0, 0, 0), squash=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=r); me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); o = add(me, m, parent, loc); o.scale = squash; return o
def tube(pts, r, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, closed=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 1; c.use_fill_caps = True; s = c.splines.new('NURBS' if smooth else 'POLY'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_endpoint_u = not closed; s.use_cyclic_u = closed; s.order_u = 3; s.resolution_u = 5
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m if not isinstance(m, str) else mat(m)); o.parent = parent; o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return o
def card(w, d, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), t=.03, corner=0, side='#ffffff'):
    """Flat printed thing lying face up, picture on top."""
    if corner: box((w, d, t), side, parent, loc, rot, r=.008, corner=corner)
    else: box((w, d, t), side, parent, loc, rot, r=.005)
    n = 5; c = min(corner, min(w, d) / 2) * .96; pts = []
    for cx, cy, a0 in ((w/2-c, d/2-c, 0), (-w/2+c, d/2-c, 90), (-w/2+c, -d/2+c, 180), (w/2-c, -d/2+c, 270)):
        for i in range(n + 1 if c else 1): a = math.radians(a0 + 90 * i / n); pts.append((cx + c * math.cos(a), cy + c * math.sin(a), t + .003))
    me = mesh(pts, [tuple(range(len(pts)))]); uv = me.uv_layers.new()
    for i, l in enumerate(me.loops): p = pts[l.vertex_index]; uv.data[i].uv = (p[0] / w + .5, p[1] / d + .5)
    return add(me, m, parent, loc, rot, False)

def part(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    """A group the app can find by name and move on its own."""
    g = group(name, loc, rot, parent=parent); g['part'] = name; return g
def shared(kind):
    n = 'x_' + kind; m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = {'gloss': .22, 'metal': .3, 'glow': .3}.get(kind, .72); b.inputs['Metallic'].default_value = float(kind == 'metal')
    return m
def bake(root):
    """Merge a group's meshes into one, colours as vertex colours, keeping its named parts as children."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); inv = root.matrix_world.inverted(); got = []; kids = []
    def walk(o):
        for c in o.children:
            if c.get('part'): kids.append(c); continue
            if c.type in ('MESH', 'CURVE'):
                me = bpy.data.meshes.new_from_object(c.evaluated_get(dg), depsgraph=dg); me.transform(inv @ c.matrix_world)
                src = [m or mat('#ffffff') for m in me.materials] or [mat('#ffffff')]; kinds = []
                for m in src: kinds.append(m['kind']) if m['kind'] not in kinds else None
                at = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); idx = []
                for p in me.polygons:
                    m = src[min(p.material_index, len(src) - 1)]; col = (*lin(m['c']), 1) if m['c'][0] == '#' else (1, 1, 1, 1); idx.append(kinds.index(m['kind']))
                    for l in p.loop_indices: at.data[l].color = col
                me.materials.clear(); [me.materials.append(shared(k)) for k in kinds]
                for p, i in zip(me.polygons, idx): p.material_index = i
                if not me.uv_layers: me.uv_layers.new(name='UVMap')
                else: me.uv_layers[0].name = 'UVMap'
                n = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(n); got.append(n)
            walk(c)
    walk(root); base = root.get('part'); rel = root.matrix_local.copy(); children = [bake(k) for k in kids]
    if got:
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in got]; bpy.context.view_layer.objects.active = got[0]
        if len(got) > 1: bpy.ops.object.join()
        out = bpy.context.view_layer.objects.active
    else: out = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(out)
    out['name'] = base; out.matrix_local = rel
    for c in children: c.parent = out
    return out
def ship(roots, path):
    """Write the parts to one .glb."""
    outs = [bake(r) for r in roots]; keep = set()
    def hold(o): keep.add(o.name); [hold(c) for c in o.children]
    for o in outs: hold(o)
    for o in list(bpy.data.objects):
        if o.name not in keep: bpy.data.objects.remove(o)
    for o in list(bpy.data.objects): o.name = 'tmp'
    for o in list(bpy.data.objects):
        o.name = o['name']
        if o.type == 'MESH': o.data.name = o['name']
        for k in list(o.keys()): del o[k]
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_vertex_color='ACTIVE', export_animations=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=12, export_draco_normal_quantization=8, export_draco_texcoord_quantization=10, export_draco_color_quantization=8)
    print('SHIP', os.path.basename(path), os.path.getsize(path) // 1024, 'KB', sum(tris.values()), 'triangles', len(tris), 'parts'); print(sorted(tris.items(), key=lambda t: -t[1])[:8])
