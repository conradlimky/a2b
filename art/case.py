"""The suitcase and what sits in it. Pictures (map, phone, tag, passport) are drawn by the app on '@' surfaces."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
METAL = lambda: mat('#d8dade', .28, 1); BLACK = lambda: mat('#17181f', .55); INK = '#14163a'
W, D, H = 5.0, 6.8, 1.3
def shell(w, d, h, c, parent, corner=.62, edge=.26, th=.08):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, (v.co.z + .5) * h))
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * .9], offset=corner, segments=6, profile=.5, affect='EDGES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.co.z > h * .99 for v in f.verts)], context='FACES_ONLY')
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(v.co.z < .001 for v in e.verts)], offset=edge, segments=4, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new('shell'); bm.to_mesh(me); bm.free(); o = add(me, mat(c, .32), parent); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = th; s.offset = -1
def rim(w, d, z, r, m, parent, corner=.62):
    p = []
    for cx, cy, a0 in ((w/2-corner, d/2-corner, 0), (-w/2+corner, d/2-corner, 90), (-w/2+corner, -d/2+corner, 180), (w/2-corner, -d/2+corner, 270)):
        for i in range(6): a = math.radians(a0 + 90 * i / 5); p.append((cx + corner * math.cos(a), cy + corner * math.sin(a), z))
    tube(p, r, m, parent, smooth=False, closed=True)
def half(g):
    """One half lying open side up, base at z 0."""
    shell(W, D, H, 'tint', g); shell(W - .2, D - .2, H - .12, 'tint2', group('in', (0, 0, .1), parent=g), corner=.55); rim(W - .06, D - .06, H, .085, BLACK(), g)
    n = 7
    for i in range(n): x = (i - (n - 1) / 2) * (W - 1.0) / n; box(((W - 1.0) / n * .56, D - .95, .14), mat('tint', .32), g, (x, 0, -.06), r=.05, corner=.1)
    for x in (-W / 2 + .55, W / 2 - .55): e = group('wh', (x, -D / 2 - .1, H * .5), parent=g); box((.42, .3, .42), BLACK(), e, (0, 0, -.21), r=.08); cyl(.24, .16, BLACK(), e, (-.17, -.26, 0), (0, 90, 0)); cyl(.24, .16, BLACK(), e, (.03, -.26, 0), (0, 90, 0)); cyl(.1, .4, METAL(), e, (-.2, -.26, 0), (0, 90, 0))
def case():
    g = part('case'); half(g)
    for y in (-2.2, 0, 2.2): cyl(.09, .8, METAL(), g, (-W / 2 - .02, y - .4, H), (-90, 0, 0), n=12)
    tube([(-.75, D / 2 - .02, H), (-.7, D / 2 + .3, H), (.7, D / 2 + .3, H), (.75, D / 2 - .02, H)], .11, BLACK(), g)
    pull = part('pull', (0, D / 2 - 1.5, .0), parent=g)
    for x in (-.8, .8): box((.14, 1.55, .14), METAL(), pull, (x, .77, .3), r=.03)
    box((1.95, .3, .34), BLACK(), pull, (0, 1.6, .2), r=.1)
    for i, y in enumerate((-1.3, 1.3)): box((.1, .55, .5), METAL(), part(f'latch{i}', (W / 2 + .05, y, H - .25), parent=g), r=.03)
    # the lid is hinged on the left: 0° closed, turn it 180° about the long edge to lay it open
    lid = part('lid', (-W / 2, 0, H), parent=g); half(group('up', (W / 2, 0, H), (0, 180, 0), parent=lid)); return g
def tag():
    g = part('tag'); box((1.12, 1.72, .05), 'tint', g, r=.01, corner=.16); card(1.0, 1.6, '@label', g, (0, 0, .03), t=.03, corner=.13); cyl(.1, .03, BLACK(), g, (0, .62, .06)); tube([(0, .62, .07), (.1, 1.0, .25), (.05, 1.35, .15), (-.05, 1.0, .02), (0, .62, .0)], .035, INK, g); return g
def phone():
    g = part('phone'); box((.86, 1.7, .11), mat('#20222e', .3), g, r=.03, corner=.16); card(.78, 1.6, '@screen', g, (0, 0, .1), t=.01, corner=.13, side='#111111'); box((.04, .3, .05), METAL(), g, (.44, .3, .03), r=.01); return g
def passport():
    g = part('passport')
    for x, y, a, c in ((.34, .42, 14, '#ffffff'), (.12, .5, 5, '#ffd9e6')): t = group('t', (x, y, 0), (0, 0, a), parent=g); box((1.76, .8, .03), c, t, r=.005, corner=.06); box((.9, .1, .01), INK, t, (-.2, .16, .03), r=.002); box((.6, .07, .01), '#8c93b8', t, (-.35, -.02, .03), r=.002); [box((.03 + .03 * (i % 3), .5, .01), INK, t, (.42 + i * .085, 0, .03), r=.001) for i in range(5)]
    box((1.02, 1.42, .1), '#f4efe2', g, (0, 0, .05), r=.01, corner=.06); box((1.06, 1.46, .03), mat('#c8283c', .5), g, (0, 0, .15), r=.01, corner=.1); y = mat('#ffd23f', .3); tube([(.26 * math.cos(a), .26 * math.sin(a) + .15, .185) for a in [2 * math.pi * i / 20 for i in range(20)]], .018, y, g, closed=True)
    tube([(.11 * math.cos(a), .26 * math.sin(a) + .15, .185) for a in [2 * math.pi * i / 14 for i in range(14)]], .014, y, g, closed=True); box((.5, .035, .012), y, g, (0, .13, .18), r=.004); box((.62, .07, .012), y, g, (0, -.38, .18), r=.004); return g
def wallet():
    g = part('wallet'); L = mat('#8a4a24', .6)
    for i, (y, c, a) in enumerate(((.46, '#7fc79b', 5), (.34, '#ffd98a', -3))): t = group('n', (0, y, .1 + i * .05), (0, 0, a), parent=g); box((1.5, .7, .025), c, t, r=.004); box((1.36, .56, .004), '#ffffff', t, (0, 0, .025), r=.001); box((1.3, .5, .006), c, t, (0, 0, .026), r=.001); cyl(.13, .008, '#ffffff', t, (0, .1, .03))
    box((1.4, 1.0, .13), L, g, r=.05, corner=.1); box((1.4, 1.0, .11), L, g, (0, -.02, .2), (2, 0, 0), r=.05, corner=.1); box((.34, .3, .05), mat('#ffd23f', .3), g, (.58, -.05, .3), r=.02, corner=.05)
    for x, y, r in ((.95, -.42, .2), (1.2, -.05, .16), (1.0, -.38, .2)): cyl(r, .06, mat('#ffd23f', .28, 1), g, (x, y, .0 if r != .2 or x < .97 else .07)); 
    return g
def umbrella():
    g = part('umbrella'); u = group('u', (0, -1.9, .3), (-90, 0, 0), parent=g); prof = [(.03, 0), (.05, .15), (.2, .5), (.27, 1.4), (.25, 2.4), (.1, 2.9), (.07, 3.0)]; n = 40; v = []
    for r, z in prof:
        for i in range(n): a = 2 * math.pi * i / n; k = r * (1 + .16 * math.sin(8 * a + z * 1.2)); v.append((k * math.cos(a), k * math.sin(a), z))
    add(mesh(v, [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(len(prof)-1) for i in range(n)]), mat('#1f7fd6', .6), u)
    cyl(.045, .8, METAL(), u, (0, 0, 2.9)); cyl(.285, .16, '#ffd23f', u, (0, 0, 1.6)); tube([(0, 0, 3.4), (0, 0, 3.8), (.05, 0, 4.1), (.38, 0, 4.22), (.52, 0, 3.9), (.5, 0, 3.75)], .085, mat('#d9a15c', .45), u); return g
def camera():
    g = part('camera'); B = mat('#f6f1e6', .4); box((2.0, .7, 1.45), B, g, (0, 0, 0), r=.12, corner=.22); box((2.02, .72, .2), mat('#14163a', .4), g, (0, 0, .62), r=.02, corner=.22); box((1.3, .2, .1), INK, g, (0, -.3, .06), r=.03)
    for r, h, c in ((.5, .22, mat('#20222e', .4)), (.4, .34, METAL()), (.33, .36, mat('#14163a', .12)), (.17, .375, mat('#5b86ff', .1))): cyl(r, h, c, g, (0, -.33, .72), (90, 0, 0))
    for i, c in enumerate(('#ef2f86', '#ffd23f', '#27b38a', '#1f7fd6')): box((.06, .02, .42), c, g, (-.88 + i * .065, -.35, .84), r=.004)
    box((.42, .1, .24), mat('#ffffff', .2, emit=.3), g, (.66, -.33, 1.12), r=.03); box((.3, .08, .2), mat('#14163a', .15), g, (-.6, -.33, 1.14), r=.03); cyl(.13, .1, mat('#e0452b', .3), g, (.68, 0, 1.44))
    p = group('p', (0, -.62, .07), (0, 0, 0), parent=g); box((1.15, .9, .03), '#ffffff', p, r=.005); box((.95, .62, .01), mat('#4fb4f5', .3), p, (0, .06, .03), r=.002); box((.95, .24, .012), mat('#27b38a', .3), p, (0, -.13, .031), r=.002); return g
def board():
    """Clipboard: every checklist."""
    g = part('board'); box((1.5, 2.0, .07), mat('#c98b52', .6), g, r=.02, corner=.12); box((1.28, 1.7, .03), '#ffffff', g, (0, -.08, .07), r=.004); box((.62, .26, .12), METAL(), g, (0, .88, .07), r=.04)
    for i in range(4):
        y = .5 - i * .34; box((.17, .17, .015), INK, g, (-.45, y, .1), r=.004); box((.12, .12, .018), '#27b38a' if i < 2 else '#ffffff', g, (-.45, y, .1), r=.003); box(((.72, .56, .66, .4)[i], .07, .012), '#8c93b8', g, (-.27 + (.72, .56, .66, .4)[i] / 2, y, .1), r=.003)
    cyl(.05, 1.25, mat('#ffd23f', .4), g, (.62, -.62, .14), (-90, 0, 8), n=10); return g
def bag():
    """Paper shopping bag: the shopping list."""
    g = part('bag'); box((1.2, .62, 1.4), mat('#ffd23f', .7), g, r=.02); box((1.1, .54, .03), mat('#a86a00', .9), g, (0, 0, 1.38), r=.002)
    for y in (-.2, .2): tube([(-.28, y, 1.36), (-.24, y, 1.8), (.24, y, 1.8), (.28, y, 1.36)], .04, INK, g)
    box((.5, .02, .5), mat('#ef2f86', .5), g, (0, -.315, .42), r=.004, corner=0)
    for x, c, h in ((-.25, '#27b38a', .32), (.2, '#ff7a3c', .22)): box((.42, .4, .3), c, g, (x, 0, 1.3 + h - .3 + .05), r=.05)
    return g
def pad():
    """The board in the lid that the flat things lie on."""
    g = part('pad'); box((W - .5, D - .5, .3), 'tint', g, r=.1, corner=.5); return g
def cube(name, w, d, h):
    """Packing cube, colour set by the app; its flap is hinged at the back."""
    g = part(name); shell(w, d, h * .9, 'tint', g, corner=.3, edge=.14, th=.05); rim(w - .04, d - .04, h * .9, .045, mat('#14163a', .5), g, .3); tube([(-.4, -d/2 + .03, h*.45), (-.36, -d/2 - .2, h*.5), (.36, -d/2 - .2, h*.5), (.4, -d/2 + .03, h*.45)], .055, mat('#14163a', .7), g)
    f = part(name + 'Flap', (0, d / 2 - .04, h * .9), parent=g); soft((w - .04, d - .08, .16), mat('tint', .8), f, (0, -d / 2 + .04, -.02), puff=.5, lumps=.03, seed=3); box((w - .7, d - .8, .02), mat('#14163a', .9), f, (0, -d / 2 + .04, .19), r=.004, corner=.15); card(.9, .9, '@label', f, (0, -d / 2 + .04, .21), t=.02, corner=.12); return g
def backpack():
    """Hand luggage: a small backpack standing open, so what's in it looks out of the top."""
    g = part('backpack'); shell(2.0, 1.3, 2.1, 'tint', g, corner=.4, edge=.3, th=.07); rim(1.98, 1.28, 2.1, .07, mat('#14163a', .5), g, .4); box((1.8, 1.1, .06), mat('#14163a', .9), g, (0, 0, 1.35), r=.01, corner=.3)
    soft((1.5, .45, 1.05), mat('tint2', .7), g, (0, -.78, .2), puff=.25, lumps=.02, seed=2); box((1.2, .05, .07), mat('#ffd23f', .4), g, (0, -1.02, 1.02), r=.02)
    for x in (-.55, .55): tube([(x, .62, 2.0), (x * 1.1, 1.0, 1.7), (x * 1.15, 1.02, .9), (x, .64, .3)], .1, mat('#14163a', .7), g)
    tube([(-.3, .6, 2.08), (-.26, .7, 2.5), (.26, .7, 2.5), (.3, .6, 2.08)], .07, mat('#14163a', .6), g); return g
def sticker(name):
    g = part(name); w = mat('#ffffff', .4)
    if name == 'stickSun': cyl(.62, .02, w, g); cyl(.53, .03, '#ffd23f', g); [box((.07, .13, .035), '#ff7a3c', g, (.4 * math.cos(a), .4 * math.sin(a), 0), (0, 0, math.degrees(a) - 90), r=.004) for a in [i * math.pi / 4 for i in range(8)]]; cyl(.24, .036, '#ff7a3c', g)
    if name == 'stickPeak': cyl(.7, .02, w, g); cyl(.62, .03, '#3b2f86', g); add(mesh([(-.5, -.3, .035), (.5, -.3, .035), (.05, .4, .035)], [(0, 1, 2)]), mat('#a9b2ff'), g, smooth=False); add(mesh([(-.11, .15, .04), (.17, .2, .04), (.05, .4, .04)], [(0, 1, 2)]), w, g, smooth=False)
    if name == 'stickBar': box((1.7, .62, .02), w, g, corner=.15, r=.005); box((1.56, .48, .03), INK, g, corner=.1, r=.005); [cyl(.13, .04, c, g, (-.56 + i * .28, 0, 0)) for i, c in enumerate(['#f0702c', '#1f7fd6', '#ef2f86', '#0f9d76', '#d9a81e'])]
    if name == 'stickHeart':
        p = [(.62 * (16 * math.sin(a) ** 3) / 17, .62 * (13 * math.cos(a) - 5 * math.cos(2*a) - 2 * math.cos(3*a) - math.cos(4*a)) / 17) for a in [2 * math.pi * i / 40 for i in range(40)]]
        for k, c, z in ((1.18, w, .02), (1, mat('#ef2f86', .4), .03)): o = add(mesh([(x * k, y * k, z) for x, y in p], [tuple(range(40))[::-1]]), c, g, smooth=False)
    return g
reset()
ship([case(), tag(), phone(), passport(), wallet(), umbrella(), camera(), board(), bag(), pad(), cube('cube', 2.2, 2.9, 1.0), backpack(), *[sticker(n) for n in ('stickSun', 'stickPeak', 'stickBar', 'stickHeart')]], sys.argv[-1] + '/case.glb')
