"""Osaka's landmarks. Names match `part` in src/city-packs/data/osaka/landmarks.json."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from city import *
STONE = '#d9d3c6'; CREAM = '#f3ead8'; RED = '#e0452b'; GOLD = '#d9a81e'; JADE = '#3f9a82'; STEEL = '#e3e7ec'
lit = lambda c='#ffe3a3', e=.3: mat(c, .2, emit=e)
def flat(s, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), top=1):
    """A sharp 12-triangle box (kit.box is 108). loc is the centre of the base; top narrows the upper face."""
    w, d, h = s[0] / 2, s[1] / 2, s[2]; v = [(x * w * k, y * d * k, z * h) for z, k in ((0, 1), (1, top)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return add(mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), m, parent, loc, rot, smooth=False)
def tile(w, d, h, c, parent, loc, flare=.12, N=6):
    """city.roof at a tenth of the triangles (w must not be less than d)."""
    e = (w - d) * .8; v = []
    for j in range(N + 1):
        for i in range(N + 1): x, y = i / N * 2 - 1, j / N * 2 - 1; k = max(max(0, (abs(x) * w - e) / (w - e)), abs(y)); v.append((x * w / 2, y * d / 2, h * (1 - k) ** 1.35 + flare * (abs(x) * abs(y)) ** 3))
    o = add(mesh(v, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(N) for i in range(N)]), mat(c, .7), parent, loc); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = -1; o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(30)
def gable(w, d, h, m, parent, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A ridge roof: w along the ridge, d across it."""
    w, d = w / 2, d / 2; return add(mesh([(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0), (-w, 0, h), (w, 0, h)], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)]), m, parent, loc, rot, smooth=False)
def leafy(parent, loc, s=1, c='#2f8f5b'): g = group('t', loc, scale=s, parent=parent); cyl(.05, .4, '#7a4e2c', g, n=6); lathe([(.06, .3), (.3, .48), (.36, .75), (.26, 1.0), (.06, 1.12)], c, g, n=8, smooth=False)
def orb(r, m, parent, loc, squash=(1, 1, 1), n=8, k=4, smooth=False):
    """A low ball (kit.ball is 396 triangles). loc is the centre."""
    o = lathe([(max(.004, r * math.sin(math.pi * j / k)), -r * math.cos(math.pi * j / k)) for j in range(k + 1)], m, parent, loc, n=n, smooth=smooth, caps=False); o.scale = squash; return o
def shrub(parent, loc, c, s=1): g = group('b', loc, scale=s, parent=parent); cyl(.05, .35, '#7a4e2c', g, n=6); [orb(r, c, g, p) for r, p in ((.24, (0, 0, .5)), (.18, (.18, .03, .42)), (.17, (-.17, -.05, .44)))]

def osakaCastle(g):
    """The white keep with jade roofs and gold trim on its big stone wall."""
    flat((2.2, 2.0, .03), '#8ccf86', g); flat((1.75, 1.5, .55), '#b9b3a6', g, (0, .1, .03), top=.84); y = .1; K = '#f6f1e6'; D = '#2b2f3a'
    for (w, d, h, z), (rw, rd, rh) in zip(((1.25, 1.0, .44, .58), (1.0, .8, .4, 1.12), (.78, .62, .36, 1.62)), ((1.62, 1.36, .22), (1.34, 1.12, .22), (1.08, .9, .2))):
        flat((w, d, h), K, g, (0, y, z)); tile(rw, rd, rh, JADE, g, (0, y, z + h - .04), .1); [flat((.06, .02, .1), D, g, (x * w, y - d / 2 - .005, z + .16)) for x in (-.3, 0, .3)]
    gable(.5, .62, .26, JADE, g, (0, y - .5, 1.0), (0, 0, 90)); flat((.34, .02, .05), GOLD, g, (0, y - .76, 1.01))
    gable(.36, .44, .2, JADE, g, (0, y - .4, 1.5), (0, 0, 90)); flat((.24, .02, .04), GOLD, g, (0, y - .59, 1.51))
    flat((.56, .46, .34), D, g, (0, y, 2.06)); flat((.6, .5, .05), GOLD, g, (0, y, 2.14)); [flat((.1, .02, .1), GOLD, g, (x, y - .235, 2.24)) for x in (-.15, .15)]
    tile(.92, .78, .32, JADE, g, (0, y, 2.38), .1); flat((.3, .06, .05), JADE, g, (0, y, 2.67)); [flat((.05, .05, .12), GOLD, g, (x, y, 2.7), top=.4) for x in (-.14, .14)]
    [leafy(g, p, s, c) for p, s, c in (((-.95, -.7, .02), .6, '#2f8f5b'), ((.95, -.65, .02), .65, '#1f7a50'), ((-.98, .75, .02), .7, '#1f7a50'), ((.98, .8, .02), .6, '#2f8f5b'))]; [shrub(g, (x, -.82, .02), '#ff9ec4', .75) for x in (-.4, .45)]
def tsutenkaku(g):
    """Shinsekai's steel tower: splayed lattice legs, a box deck half way, a wide two-storey head with a mast."""
    Z = (0, .45, .95, 1.4, 1.85, 2.3); K = (.72, .5, .34, .31, .28, .26); C = ((1, 1), (-1, 1), (-1, -1), (1, -1))
    for i in range(5):
        za, zb, ka, kb = Z[i], Z[i + 1], K[i], K[i + 1]
        for n, (x, y) in enumerate(C):
            u, v = C[(n + 1) % 4]; tube([(x*ka, y*ka, za), (x*kb, y*kb, zb)], .06 - .008 * i, STEEL, g, smooth=False)
            tube([(x*ka, y*ka, za), (u*kb, v*kb, zb)], .024, STEEL, g, smooth=False); tube([(u*ka, v*ka, za), (x*kb, y*kb, zb)], .024, STEEL, g, smooth=False)
        tube([(x*kb, y*kb, zb) for x, y in C], .03, STEEL, g, smooth=False, closed=True)
    box((.9, .9, .16), '#f2efe8', g, (0, 0, .9), r=.03); flat((.92, .92, .05), lit(), g, (0, 0, .955)); box((.5, .5, .3), '#e6e1d6', g, r=.03); flat((.3, .52, .14), lit(), g, (0, 0, .06))
    flat((.07, .03, 1.1), lit('#ef2f86', 1), g, (0, -.34, 1.15)); flat((.03, .07, 1.1), lit('#4fb4f5', 1), g, (.34, 0, 1.15))
    cyl(.46, .34, '#f2efe8', g, (0, 0, 2.3), n=8); lathe([(.465, 2.4), (.465, 2.54)], lit(), g, n=8, caps=False); cyl(.52, .07, '#c9a227', g, (0, 0, 2.64), n=8); cyl(.4, .28, '#f2efe8', g, (0, 0, 2.71), n=8); lathe([(.405, 2.79), (.405, 2.91)], lit('#4fb4f5', .5), g, n=8, caps=False)
    lathe([(.42, 2.99), (.3, 3.1), (.12, 3.16)], '#c9a227', g, n=8, smooth=False); cyl(.035, .45, STEEL, g, (0, 0, 3.14), n=6); cyl(.02, .3, RED, g, (0, 0, 3.58), n=6)
def umedaSky(g):
    """Two glass towers joined at the top by a deck with a round hole in it: the Floating Garden."""
    G = mat('#8fb9dc', .12, .3); H = 2.9
    for x in (-.62, .62): box((.62, .8, H), G, g, (x, 0, 0), r=.03); windows(.62, .8, H, g, (x, 0, 0), '#e9f4ff', 14, 3, .07); [flat((.64, .82, .03), W, g, (x, 0, z)) for z in (.95, 1.9)]
    hw, hd, r, z0, z1 = 1.0, .62, .36, H, H + .42; ca = math.atan2(hd, hw); A = sorted({0, ca / 2, ca, (ca + math.pi / 2) / 2, math.pi / 2}); A = A + [math.pi - a for a in A[-2::-1]]; A = A + [math.pi + a for a in A[1:-1]] + [2 * math.pi - a for a in A[-2:0:-1]]; A = sorted(set(round(a, 6) for a in A)); n = len(A); v = []
    for a in A:
        c, s = math.cos(a), math.sin(a); k = 1 / max(abs(c) / hw, abs(s) / hd); v += [(r * c, r * s, z0), (k * c, k * s, z0), (r * c, r * s, z1), (k * c, k * s, z1)]
    f = []
    for i in range(n): a = 4 * i; b = 4 * ((i + 1) % n); f += [(a + 2, a + 3, b + 3, b + 2), (b, b + 1, a + 1, a), (a + 1, b + 1, b + 3, a + 3), (b, a, a + 2, b + 2)]
    add(mesh(v, f), mat('#dfe6ee', .3), g, smooth=False); lathe([(r - .004, z0 + .04), (r - .004, z1 - .04)], lit('#ffe3a3', .6), g, n=16, caps=False)
    lathe([(r + .06, z1 + .02), (r + .06, z1 + .1)], W, g, n=16, caps=False); flat((2.0, .02, .1), lit(), g, (0, -.625, z0 + .14))
    tube([(-.3, -.12, 2.15), (.24, -.12, H)], .035, W, g, smooth=False); tube([(.3, .12, 2.15), (-.24, .12, H)], .035, W, g, smooth=False); flat((.64, .16, .09), mat('#dfe6ee', .3), g, (0, 0, 1.55))
    flat((2.1, 1.2, .03), STONE, g); [leafy(g, (x, -.5, .02), .45) for x in (-.2, .2)]
def dotonbori(g):
    """The canal at night: a bridge, a tour boat, bright signboards and the tall oval wheel on a shopfront."""
    flat((2.2, 2.0, .03), '#3a3d4d', g); flat((2.2, .55, .012), mat('#1f7fd6', .2), g, (0, -.3, .03)); [flat((2.2, .14, .05), STONE, g, (0, y, .03)) for y in (-.64, .04)]
    flat((.42, .9, .06), '#e6e1d6', g, (.1, -.3, .13)); [flat((.03, .9, .1), W, g, (x, -.3, .19)) for x in (-.1, .3)]; [flat((.42, .1, .1), '#e6e1d6', g, (.1, y, .03)) for y in (-.7, .1)]
    box((.42, .16, .09), '#ffd23f', g, (-.6, -.32, .045), r=.03); flat((.26, .12, .06), W, g, (-.62, -.32, .13)); flat((.3, .14, .015), RED, g, (-.62, -.32, .19))
    y = .6; B = ((-.82, .5, 1.35, '#f2efe8'), (-.3, .46, 1.0, '#ffd9c2'), (.22, .52, 1.6, '#dfe6f5'), (.78, .56, 1.15, '#f3ead8'))
    for x, w, h, c in B: box((w, .6, h), c, g, (x, y, .03), r=.03)
    f = y - .31; tube([(-.82 + .17 * math.cos(a), f - .03, .8 + .5 * math.sin(a)) for a in [2 * math.pi * i / 14 for i in range(14)]], .028, '#ffd23f', g, smooth=False, closed=True); [flat((.07, .05, .07), lit(c, 1), g, (-.82 + .17 * math.cos(a), f - .04, .765 + .5 * math.sin(a))) for a, c in zip([2 * math.pi * i / 6 + .3 for i in range(6)], ('#ef2f86', '#4fb4f5', '#ffe3a3') * 2)]
    flat((.36, .02, .3), lit('#ef2f86', 1), g, (-.3, f, .6)); flat((.36, .02, .16), lit('#ffd23f', 1), g, (-.3, f, .3)); flat((.44, .02, .8), lit('#4fb4f5', 1), g, (.22, f, .7)); flat((.3, .025, .3), lit('#ffffff', 1), g, (.22, f, .95)); flat((.44, .02, .3), lit('#e0452b', 1), g, (.22, f, .28))
    flat((.46, .02, .22), lit('#ffd23f', 1), g, (.78, f, .8)); flat((.2, .02, .34), lit('#0f9d76', 1), g, (.66, f, .3)); flat((.2, .02, .34), lit('#ef2f86', 1), g, (.92, f, .3)); flat((.07, .12, .7), lit('#e0452b', 1), g, (1.02, f - .06, .35))
    for x in (-.95, -.35, .55, .95): cyl(.012, .3, INK, g, (x, -.62, .08), n=6); orb(.05, lit('#ffb36b', 1), g, (x, -.62, .42), n=6)
def kaiyukan(g):
    """The aquarium: a blue block under a red one, glass prisms on the roof, and a whale shark out front."""
    flat((2.1, 1.9, .03), STONE, g); y = .25; box((1.6, 1.15, .62), '#1f7fd6', g, (0, y, .03), r=.03); box((1.6, 1.15, .62), RED, g, (0, y, .65), r=.03); flat((1.62, 1.17, .04), W, g, (0, y, .63))
    v, f = [], []
    for i in range(10): x = -.72 + i * .16; z = .86 + .09 * math.sin(i * 1.4); k = len(v); v += [(x, y - .58, z), (x + .11, y - .58, z + .05), (x, y - .58, z + .1), (x - .05, y - .58, z + .05)]; f.append((k, k + 1, k + 2, k + 3))
    add(mesh(v, f), W, g, smooth=False); flat((.3, .02, .34), INK, g, (0, y - .58, .03)); [flat((.2, .02, .16), lit('#4fb4f5', .6), g, (x, y - .58, .3)) for x in (-.55, -.3, .3, .55)]
    G = mat('#a8dcf0', .12, .3); [flat((.66, .8, .62), G, g, (x, y, 1.27), top=.45) for x in (-.4, .4)]; flat((.2, .5, .3), W, g, (0, y, 1.27))
    cyl(.5, .05, mat('#4fb4f5', .2), g, (.1, -.6, .03), n=14); s = group('s', (.1, -.6, .3), (0, 0, 14), 1.35, g); B = '#7f9fc4'
    lathe([(.01, 0), (.09, .06), (.12, .25), (.1, .5), (.04, .78), (.01, .85)], B, s, (-.42, 0, 0), (0, 90, 0), n=8); flat((.03, .3, .14), B, s, (.44, 0, -.07), top=.5); flat((.12, .03, .14), B, s, (.08, 0, .1), top=.3); [flat((.12, .14, .025), B, s, (-.1, sy * .16, -.03)) for sy in (-1, 1)]
    flat((.5, .16, .02), W, s, (-.05, 0, -.125)); [leafy(g, p, .5) for p in ((-.9, -.7, .02), (.92, -.72, .02))]
def abenoHarukas(g):
    """Japan's tall glass tower in three stacked steps, each set a little to one side."""
    G = mat('#9cc4e4', .12, .3); flat((1.5, 1.3, .03), STONE, g); z = .03
    for w, d, h, x, fl, cols in ((1.25, 1.0, 1.4, 0, 6, 6), (1.0, .88, 1.4, -.1, 6, 5), (.78, .76, 1.35, .08, 6, 4)):
        box((w, d, h), G, g, (x, 0, z), r=.03); windows(w, d, h, g, (x, 0, z), '#e9f4ff', fl, cols, .07); windows(d, w, h, group('s', (x, 0, z), (0, 0, 90), parent=g), (0, 0, 0), '#e9f4ff', fl, max(3, cols - 1), .07); flat((w + .03, d + .03, .04), W, g, (x, 0, z + h - .02)); z += h
    flat((1.1, .02, .22), lit(), g, (0, -.505, .1)); [flat(s, mat('#dcecf8', .2), g, p) for s, p in (((.78, .02, .16), (.08, -.37, z)), ((.78, .02, .16), (.08, .37, z)), ((.02, .76, .16), (-.3, 0, z)), ((.02, .76, .16), (.46, 0, z)))]; flat((.3, .3, .03), '#5fbf6a', g, (.08, 0, z + .02))
    flat((.2, .5, .05), '#5fbf6a', g, (.45, 0, 1.45)); flat((.16, .5, .05), '#5fbf6a', g, (-.5, 0, 2.85))
def sumiyoshiTaisha(g):
    """The steep red drum bridge over its pond, and a shrine hall with a straight roof and crossed finials."""
    flat((2.2, 2.0, .03), '#8ccf86', g); cyl(1.0, .012, mat('#4fb4f5', .2), g, (0, -.42, .03), n=16).scale = (1, .5, 1); N = 16; L = .85; d = .2; yb = -.42; v = []; f = []
    top = lambda x: .1 + .62 * max(0, 1 - (x / L) ** 2) ** .7
    X = [-L + 2 * L * i / N for i in range(N + 1)]
    for x in X: t = top(x); v += [(x, -d, max(0, t - .1)), (x, -d, t), (x, d, max(0, t - .1)), (x, d, t)]
    for i in range(N): a = 4 * i; e = a + 4; f += [(a, e, e + 1, a + 1), (e + 2, a + 2, a + 3, e + 3), (a + 1, e + 1, e + 3, a + 3), (a + 2, e + 2, e, a)]
    add(mesh(v, f + [(2, 0, 1, 3), (4 * N, 4 * N + 2, 4 * N + 3, 4 * N + 1)]), '#c8402f', g, (0, yb, .03), smooth=False)
    for sy in (-1, 1):
        tube([(x, yb + sy * (d - .02), top(x) + .17) for x in X[::2]], .022, RED, g, smooth=False); [cyl(.02, .2, RED, g, (x, yb + sy * (d - .02), top(x)), n=6) for x in X[::4]]
    [cyl(.035, .3, '#b9b3a6', g, (x, yb + sy * .12, .03), n=6) for x in (-.4, .4) for sy in (-1, 1)]
    y = .58; flat((1.2, .75, .06), STONE, g, (0, y, .03)); flat((.95, .55, .5), W, g, (0, y, .09)); [flat((.05, .57, .52), RED, g, (x, y, .09)) for x in (-.46, -.16, .16, .46)]; flat((.97, .57, .05), RED, g, (0, y, .55)); flat((.24, .02, .36), '#8a5a33', g, (0, y - .28, .09))
    gable(.62, 1.2, .42, '#4a3550', g, (0, y, .6), (0, 0, 90)); flat((.08, .68, .05), GOLD, g, (0, y, 1.0))
    for sy in (-1, 1): [flat((.035, .035, .3), GOLD, g, (0, y + sy * .3, .95), (0, a, 0)) for a in (32, -32)]
    for x in (-.9, .9): cyl(.03, .26, '#b9b3a6', g, (x, .1, .03), n=6); flat((.12, .12, .1), '#b9b3a6', g, (x, .1, .29)); flat((.08, .08, .07), lit(e=1), g, (x, .1, .3)); flat((.16, .16, .05), '#b9b3a6', g, (x, .1, .38), top=.3)
    [leafy(g, p, s, c) for p, s, c in (((-.92, .7, .02), .8, '#1f7a50'), ((.92, .72, .02), .75, '#2f8f5b'), ((-.95, -.85, .02), .5, '#2f8f5b'))]
def universalStudios(g):
    """The park's entrance: a big turning globe over a fountain, with the gate arch behind."""
    cyl(.95, .04, STONE, g, n=20); cyl(.7, .1, '#e6e1d6', g, (0, -.1, .03), n=16); cyl(.62, .03, mat('#4fb4f5', .2), g, (0, -.1, .12), n=16); lathe([(.2, .13), (.12, .3), (.16, .42)], '#e6e1d6', g, (0, -.1, 0), n=10, smooth=False)
    orb(.52, mat('#1f7fd6', .3), g, (0, -.1, .93), n=14, k=8, smooth=True); s = group('s', (0, -.1, .93), (0, 18, 0), parent=g); R = .535
    tube([(R * math.cos(a), R * math.sin(a), 0) for a in [2 * math.pi * i / 14 for i in range(14)]], .022, GOLD, s, smooth=False, closed=True)
    for rz in (0, 60, 120): tube([(R * math.cos(a), 0, R * math.sin(a)) for a in [2 * math.pi * i / 14 for i in range(14)]], .016, GOLD, group('m', rot=(0, 0, rz), parent=s), smooth=False, closed=True)
    [orb(r, '#5fbf6a', s, p, q) for r, p, q in ((.2, (-.1, -.42, .12), (1, .5, 1.1)), (.16, (.3, -.36, -.14), (1, .5, 1.2)), (.15, (-.36, .3, .1), (1, .6, 1)))]
    y = .72; [box((.26, .26, 1.0), CREAM, g, (x, y, .03), r=.03) for x in (-.72, .72)]; [flat((.3, .3, .06), RED, g, (x, y, 1.03)) for x in (-.72, .72)]; [flat((.1, .02, .5), lit(e=.6), g, (x, y - .135, .3)) for x in (-.72, .72)]
    tube([(.72 * math.cos(a), y, 1.06 + .42 * math.sin(a)) for a in [math.pi * i / 8 for i in range(9)]], .07, CREAM, g, smooth=False); [cyl(.012, .22, W, g, (x, y, 1.09), n=6) for x in (-.72, .72)]; [flat((.14, .01, .09), c, g, (x + .07, y, 1.22)) for x, c in ((-.72, RED), (.72, '#ffd23f'))]
    [shrub(g, (x, .3, .02), '#2f8f5b', .6) for x in (-.8, .8)]

reset()
ship([P(f.__name__, f) for f in (osakaCastle, tsutenkaku, umedaSky, dotonbori, kaiyukan, abenoHarukas, sumiyoshiTaisha, universalStudios)], sys.argv[-1] + '/cities/osaka.glb')
