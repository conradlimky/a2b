"""Taipei's landmarks. Names match `part` in src/city-packs/data/taipei/landmarks.json."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from city import *
STONE = '#d9d3c6'; CREAM = '#f3ead8'; SLATE = '#4a5568'; RED = '#c8402f'; GOLD = '#d9a81e'; GRASS = '#8ccf86'
lit = lambda c='#ffe3a3', e=.3: mat(c, .2, emit=e)
def flat(s, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), top=1):
    """A sharp 12-triangle box (kit.box is 108). loc is the centre of the base; top narrows (or widens) the upper face."""
    w, d, h = s[0] / 2, s[1] / 2, s[2]; v = [(x * w * k, y * d * k, z * h) for z, k in ((0, 1), (1, top)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return add(mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), m, parent, loc, rot, smooth=False)
def tile(w, d, h, c, parent, loc, flare=.12, N=6, ridge='#e9edf5'):
    """city.roof at a tenth of the triangles (w must not be less than d)."""
    e = (w - d) * .8; v = []
    for j in range(N + 1):
        for i in range(N + 1): x, y = i / N * 2 - 1, j / N * 2 - 1; k = max(max(0, (abs(x) * w - e) / (w - e)), abs(y)); v.append((x * w / 2, y * d / 2, h * (1 - k) ** 1.35 + flare * (abs(x) * abs(y)) ** 3))
    o = add(mesh(v, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(N) for i in range(N)]), mat(c, .7), parent, loc); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = -1; o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(30)
    if ridge and w > d * 1.2: flat(((w - d) * .85, .08, .07), ridge, parent, (loc[0], loc[1], loc[2] + h - .02))
def gable(w, d, h, c, parent, loc, rot=0):
    """A plain pitched roof, ridge along y (rot turns it)."""
    return add(mesh([(-w/2, -d/2, 0), (w/2, -d/2, 0), (0, -d/2, h), (-w/2, d/2, 0), (w/2, d/2, 0), (0, d/2, h)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]), c, parent, loc, (0, 0, rot), smooth=False)
def saddle(w, d, h, c, parent, loc, lift=.15, N=6, ridge=None):
    """A Taiwanese temple roof: two curved slopes, the ridge sweeping up at both ends like a swallow's tail."""
    v = [((i / N * 2 - 1) * w / 2, (j / N * 2 - 1) * d / 2, h * (1 - abs(j / N * 2 - 1)) ** 1.2 + lift * abs(i / N * 2 - 1) ** 2.5) for j in range(N + 1) for i in range(N + 1)]
    o = add(mesh(v, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(N) for i in range(N)]), mat(c, .7), parent, loc); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = -1; o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(30)
    if ridge: tube([(x * w / 2 * 1.07, 0, h + lift * abs(x) ** 2.5 * 1.3 + .02) for x in (-1, -.75, -.4, 0, .4, .75, 1)], .03, ridge, parent, loc, smooth=False)
def mound(r, h, parent, loc, c, seed=1, n=12, L=6, sq=.85):
    """A rounded wooded hill (city.peak is a sharp summit)."""
    rnd = random.Random(seed); v = []
    for j in range(L):
        t = j / L
        for i in range(n): a = 2 * math.pi * (i + .5 * (j % 2)) / n; k = r * (1 - t ** 2.2) ** .6 * (1 + rnd.uniform(-.09, .09)); v.append((k * math.cos(a), k * math.sin(a) * sq, h * t * (1 + rnd.uniform(-.05, .05))))
    v.append((0, 0, h * .97)); f = []
    for j in range(L - 1):
        for i in range(n): a, b, c_, d = j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i; f += [(a, b, d), (b, c_, d)]
    f += [((L-1)*n+i, (L-1)*n+(i+1)%n, L*n) for i in range(n)]; return add(mesh(v, f), mat(c, .9), parent, loc, smooth=False)
def leafy(parent, loc, s=1, c='#2f8f5b'): g = group('t', loc, scale=s, parent=parent); cyl(.05, .4, '#7a4e2c', g, n=6); lathe([(.06, .3), (.3, .48), (.36, .75), (.26, 1.0), (.06, 1.12)], c, g, n=8, smooth=False)
def rock(parent, loc, r, h, c='#9a9aa8', n=5, rot=0): lathe([(r * .8, 0), (r, h * .45), (r * .6, h), (r * .2, h * 1.08)], c, parent, loc, (0, 0, rot), n=n, smooth=False)

def taipei101(g):
    """Eight flaring tiers stacked like bamboo on a tapered foot, coins on the waist, a spire."""
    G = mat('#4fae9e', .2); T = '#dff3ee'; flat((1.5, 1.3, .03), STONE, g); box((1.25, 1.0, .32), '#dfe6ea', g, (0, 0, .03), r=.03); flat((1.0, .02, .14), lit(), g, (0, -.505, .12)); flat((.02, .8, .14), lit(), g, (-.63, 0, .12)); flat((.02, .8, .14), lit(), g, (.63, 0, .12))
    flat((.76, .76, .85), G, g, (0, 0, .35), top=.78)
    for a in (0, 90, 180, 270): s, c = math.sin(math.radians(a)), math.cos(math.radians(a)); cyl(.075, .03, GOLD, g, (.3 * s, -.3 * c, 1.02), (90, 0, a), n=10)
    for i in range(8): z = 1.2 + i * .29; flat((.5, .5, .27), G, g, (0, 0, z), top=1.28); flat((.67, .67, .025), T, g, (0, 0, z + .265)); flat((.3, .52, .05), lit('#fff3b0', .25), g, (0, 0, z + .02)); flat((.52, .3, .05), lit('#fff3b0', .25), g, (0, 0, z + .02))
    flat((.44, .44, .16), G, g, (0, 0, 3.52)); flat((.46, .46, .02), T, g, (0, 0, 3.68)); flat((.3, .3, .16), G, g, (0, 0, 3.7)); flat((.2, .2, .1), T, g, (0, 0, 3.86)); cyl(.045, .4, METAL(), g, (0, 0, 3.96), n=8); cyl(.02, .2, METAL(), g, (0, 0, 4.36), n=6)
def chiangKaiShek(g):
    """The white memorial hall with its blue eight-sided roof, up a long flight of steps."""
    B = '#2b4fa3'; Wh = '#f6f4ee'; y = .12; flat((2.2, 2.2, .03), STONE, g); box((1.9, 1.7, .2), Wh, g, (0, y, .03), r=.02); box((1.6, 1.4, .2), Wh, g, (0, y, .23), r=.02)
    for i in range(5): flat((.62, .15, .08 * (i + 1)), '#e6e1d6', g, (0, -1.02 + i * .13, .03))
    for x in (-.36, .36): flat((.08, .62, .46), Wh, g, (x, -.78, .03))
    box((1.1, 1.1, .95), Wh, g, (0, y, .43), r=.02); flat((.36, .02, .62), '#2a2f55', g, (0, y - .555, .43), top=.72); flat((.44, .02, .05), GOLD, g, (0, y - .56, 1.08)); flat((1.14, 1.14, .05), B, g, (0, y, 1.28))
    L = lambda p, c, n=8: lathe(p, c, g, (0, y, 0), (0, 0, 22.5), n=n, smooth=False)
    L([(1.0, 1.36), (.92, 1.43), (.6, 1.62)], B); L([(.58, 1.6), (.58, 1.8)], Wh); L([(.86, 1.78), (.76, 1.85), (.44, 2.04), (.22, 2.3), (.07, 2.5)], B); L([(.07, 2.5), (.1, 2.56), (.02, 2.74)], GOLD)
    [leafy(g, (x, yy, .02), .55, '#1f7a50') for x in (-.92, .92) for yy in (-.9, -.55)]
def grandHotel(g):
    """The Grand Hotel: a tall red block under a golden palace roof."""
    Y = '#e8a92c'; y = .15; flat((2.3, 1.5, .03), GRASS, g); box((2.1, .95, .28), CREAM, g, (0, y - .05, .03), r=.02); [flat((.07, .04, .26), RED, g, (x, y - .53, .04)) for x in (-.95, -.68, -.41, .41, .68, .95)]
    box((1.8, .62, 1.3), RED, g, (0, y, .31), r=.02); windows(1.8, .62, 1.3, g, (0, y, .31), '#ffe3a3', 8, 12, .07); [flat((1.84, .66, .03), CREAM, g, (0, y, z)) for z in (.62, .96, 1.3)]
    flat((1.9, .7, .06), '#2e9a78', g, (0, y, 1.61)); tile(2.4, 1.15, .3, Y, g, (0, y, 1.67), .16, 6, RED); flat((1.35, .45, .24), RED, g, (0, y, 1.8)); [flat((.07, .02, .12), lit(), g, (x, y - .23, 1.9)) for x in (-.5, -.3, -.1, .1, .3, .5)]
    tile(1.9, .88, .44, Y, g, (0, y, 2.03), .18, 6, RED); flat((.7, .3, .36), RED, g, (0, -.52, .03)); flat((.3, .02, .26), INK, g, (0, -.675, .03)); tile(1.0, .52, .2, Y, g, (0, -.52, .39), .08, 4, RED)
    [leafy(g, (x, -.5, .02), .5) for x in (-.95, -.6, .6, .95)]
def longshan(g):
    """Longshan Temple: the three-door front hall and the main hall behind, orange roofs with swallowtail ridges."""
    s = group('s', scale=1.1, parent=g); Og = '#e2703a'; Gn = '#1f8a6c'; D = '#a62c22'; St = '#b9b3a6'; y = -.55; flat((2.1, 2.0, .03), STONE, s)
    for x in (-.66, .66): flat((.6, .4, .4), St, s, (x, y, .03)); flat((.2, .02, .28), D, s, (x, y - .205, .03)); gable(.4, .6, .12, St, s, (x, y, .43), 90); saddle(.76, .66, .24, Og, s, (x, y, .43), .1, 4, Gn)
    flat((.86, .44, .55), St, s, (0, y, .03)); [flat((.18, .02, .36), D, s, (x, y - .225, .03)) for x in (-.26, 0, .26)]; [cyl(.035, .55, '#8a8f99', s, (x, y - .27, .03), n=6) for x in (-.4, -.13, .13, .4)]
    gable(.44, .86, .17, St, s, (0, y, .58), 90); saddle(1.2, .8, .32, Og, s, (0, y, .58), .2, 6, Gn); lathe([(.04, .92), (.075, .99), (.02, 1.08)], GOLD, s, (0, y, 0), n=6, smooth=False)
    [flat((.05, .03, .07), lit('#ffd23f', .8), s, (x, y - .3, .44)) for x in (-.3, -.15, 0, .15, .3)]
    lathe([(.06, .03), (.1, .1), (.12, .2), (.04, .24), (.15, .3), (.02, .42)], GOLD, s, (0, -.02, 0), n=8, smooth=False)
    y = .5; flat((1.5, .9, .12), '#cfc8ba', s, (0, y, .03)); flat((1.15, .58, .5), D, s, (0, y, .15)); [flat((.16, .02, .3), lit(), s, (x, y - .295, .2)) for x in (-.36, 0, .36)]; [cyl(.035, .5, '#8a8f99', s, (x, y - .36, .15), n=6) for x in (-.6, -.2, .2, .6)]
    tile(1.8, 1.15, .3, Og, s, (0, y, .63), .2, 6, None); flat((.9, .42, .24), D, s, (0, y, .82)); gable(.42, .9, .2, D, s, (0, y, 1.06), 90); saddle(1.46, .9, .36, Og, s, (0, y, 1.04), .28, 6, Gn); lathe([(.05, 1.42), (.09, 1.5), (.02, 1.62)], GOLD, s, (0, y, 0), n=6, smooth=False)
def palaceMuseum(g):
    """The National Palace Museum: pale walls and green roofs on terraces against a wooded hill."""
    Wl = '#ecdfb6'; Gr = '#2f9079'; Og = '#e0703a'; y = -.2; flat((2.3, 2.1, .03), GRASS, g); mound(.9, 1.8, g, (0, .5, 0), '#3f9a63', 7, sq=.58)
    flat((2.1, 1.0, .14), STONE, g, (0, -.45, .03)); flat((1.85, .8, .12), '#e6e1d6', g, (0, -.35, .17)); [flat((.5, .12, .065 * (i + 1)), W, g, (0, -1.0 + i * .1, .03)) for i in range(4)]; flat((.64, .02, .05), W, g, (-.6, -.74, .29)); flat((.64, .02, .05), W, g, (.6, -.74, .29))
    flat((1.7, .42, .42), Wl, g, (0, y + .05, .29)); flat((1.74, .46, .04), Og, g, (0, y + .05, .68)); tile(1.95, .62, .16, Gr, g, (0, y + .05, .72), .05, 4, GOLD); [flat((.09, .02, .16), lit(), g, (x, y - .165, .42)) for x in (-.56, -.44, .44, .56)]
    flat((.62, .5, .7), Wl, g, (0, y, .29)); flat((.66, .54, .04), Og, g, (0, y, .96)); tile(1.0, .84, .32, Gr, g, (0, y, 1.0), .12, 6, None); flat((.3, .26, .14), Wl, g, (0, y, 1.2)); tile(.56, .5, .22, Gr, g, (0, y, 1.33), .08, 4, None); cyl(.02, .1, GOLD, g, (0, y, 1.54), n=6)
    [flat((.11, .02, .3), '#3a2a22', g, (x, y - .255, .29), top=.75) for x in (-.17, 0, .17)]
    for x in (-.8, .8): flat((.4, .5, .56), Wl, g, (x, y, .29)); flat((.44, .54, .04), Og, g, (x, y, .82)); tile(.74, .74, .28, Gr, g, (x, y, .86), .1, 4, None); flat((.12, .02, .2), lit(), g, (x, y - .255, .5))
    [leafy(g, p, s, '#1f7a50') for p, s in (((-.95, .55, .02), .7), ((.95, .5, .02), .75), ((-.62, .78, .02), .6), ((.6, .82, .02), .6))]
def redHouse(g):
    """The Red House in Ximending: an eight-sided red-brick hall with a cross-shaped one behind."""
    s = group('s', scale=1.15, parent=g); Bk = '#b5533c'; y = -.38; flat((1.75, 2.05, .03), STONE, s, (0, .02, 0)); L = lambda p, c, caps=True: lathe(p, c, s, (0, y, 0), (0, 0, 22.5), n=8, smooth=False, caps=caps)
    L([(.62, .03), (.62, .9)], Bk); L([(.635, .42), (.635, .47)], CREAM, False); L([(.65, .86), (.65, .93)], CREAM); L([(.72, .92), (.4, 1.22), (.3, 1.25)], SLATE); L([(.2, 1.24), (.2, 1.4)], CREAM); L([(.28, 1.39), (.03, 1.62)], SLATE); cyl(.015, .14, GOLD, s, (0, y, 1.6), n=6)
    for a in (-90, -45, 0, 45, 90):
        sn, cs = math.sin(math.radians(a)), math.cos(math.radians(a)); p = lambda z, k=.578: (k * sn, y - k * cs, z)
        flat((.2, .02, .3), CREAM, s, p(.5), (0, 0, a)); flat((.14, .03, .24), lit(), s, p(.53), (0, 0, a))
        if a: flat((.2, .02, .26), CREAM, s, p(.1), (0, 0, a)); flat((.14, .03, .2), lit(), s, p(.13), (0, 0, a))
    flat((.26, .03, .34), INK, s, (0, y - .578, .03), top=.8); gable(.34, .16, .1, CREAM, s, (0, y - .6, .93))
    flat((.56, 1.0, .6), Bk, s, (0, .5, .03)); gable(.64, 1.04, .26, SLATE, s, (0, .5, .63)); flat((1.5, .5, .55), Bk, s, (0, .62, .03)); gable(.58, 1.56, .24, SLATE, s, (0, .62, .58), 90); flat((1.52, .52, .04), CREAM, s, (0, .62, .3))
    [flat((.02, .14, .2), lit(), s, (sx * .76, .62, .2)) for sx in (-1, 1)]; [flat((.1, .02, .18), lit(), s, (x, .365, .2)) for x in (-.6, -.42, .42, .6)]
def elephantMountain(g):
    """Elephant Mountain: the green hill with its stair trail, the boulders at the top and someone on them."""
    h = 1.7; r = .95; cyl(1.12, .03, GRASS, g, n=18); mound(r, h, g, (0, .1, 0), '#3f9a63', 11, 14); mound(.5, .75, g, (.55, -.35, 0), '#55b27a', 6, 10, 4)
    pts = []
    for i in range(10): t = .02 + i * .09; a = math.radians(-105 + (15 if i % 2 else -15)); k = r * (1 - t ** 2.2) ** .6 * 1.09 + .03; pts.append((k * math.cos(a), k * .85 * math.sin(a) + .1, h * t + .02))
    tube(pts, .04, CREAM, g, smooth=False)
    for (x, y, z), rr, hh, rot in (((0, .1, 1.6), .22, .34, 0), ((-.27, 0, 1.46), .18, .26, 30), ((.26, .2, 1.46), .17, .25, 50), ((.06, -.2, 1.4), .16, .22, 15)): rock(g, (x, y, z), rr, hh, '#a3a3b0', 5, rot)
    lathe([(.035, 0), (.045, .09), (.022, .15), (.036, .17), (.036, .21), (.012, .24)], '#ef2f86', g, (0, .1, 1.95), n=6, smooth=False)
    flat((.42, .3, .04), '#9a6a3a', g, (.5, -.5, .8)); tube([(.3, -.64, .83), (.3, -.64, .95), (.7, -.64, .95), (.7, -.64, .83)], .014, '#7a4e2c', g, smooth=False)
    [leafy(g, p, s, c) for p, s, c in (((-.95, -.3, .02), .6, '#1f7a50'), ((.98, .25, .02), .6, '#2f8f5b'), ((-.85, .6, .02), .6, '#2f8f5b'), ((.25, -1.0, .02), .45, '#1f7a50'), ((-.5, -.95, .02), .45, '#2f8f5b'))]
def jiufen(g):
    """Jiufen: teahouses stepping up both sides of a steep stone stairway, red lanterns under every eave."""
    Lm = mat('#e0452b', .2, emit=.6); flat((2.1, 2.0, .03), GRASS, g); mound(.95, 2.0, g, (0, .66, 0), '#3f9a63', 5, sq=.36)
    for i in range(12): flat((.32, .13, .03 + i * .095), '#cfc8ba', g, (0, -.9 + i * .125, .03))
    for i in range(4):
        y = -.68 + i * .4; z = .03 + i * .3
        for sx in (-1, 1):
            w = .78 - i * .06; x = sx * (.18 + w / 2); c = ('#6b4423', '#f3ead8', '#8a5a33', '#6b4423')[(i + (sx > 0)) % 4]
            if i: flat((w, .4, i * .3), '#b9b3a6', g, (x, y, .03))
            flat((w * .94, .36, .3), c, g, (x, y, z)); flat((w * .6, .02, .13), lit(), g, (x, y - .185, z + .09)); gable(.52, w + .1, .15, '#3a3d4d', g, (x, y, z + .3), 90); flat((w + .06, .1, .02), '#3a3d4d', g, (x, y - .25, z + .27))
            [lathe([(.012, 0), (.04, .03), (.012, .08)], Lm, g, (x + u * w * .32, y - .27, z + .17), n=5, smooth=False) for u in (-1, 0, 1)]
    [leafy(g, p, s, '#1f7a50') for p, s in (((-.9, .7, .02), .6), ((.92, .72, .02), .65))]

reset()
ship([P(f.__name__, f) for f in (taipei101, chiangKaiShek, grandHotel, longshan, palaceMuseum, redHouse, elephantMountain, jiufen)], sys.argv[-1] + '/cities/taipei.glb')
