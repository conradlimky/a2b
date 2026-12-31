"""Hong Kong's landmarks. Names match `part` in src/city-packs/data/hongkong/landmarks.json."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from city import *
STONE = '#d9d3c6'; PALE = '#e6e1d6'; CREAM = '#f3ead8'; RED = '#c8402f'; SEA = '#4fb4f5'; BRONZE = '#8f8463'
lit = lambda c='#ffe3a3', e=.3: mat(c, .2, emit=e)
def flat(s, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), top=1):
    """A sharp 12-triangle box (kit.box is 108). loc is the centre of the base; top narrows the upper face."""
    w, d, h = s[0] / 2, s[1] / 2, s[2]; v = [(x * w * k, y * d * k, z * h) for z, k in ((0, 1), (1, top)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return add(mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), m, parent, loc, rot, smooth=False)
def prism(pts, z0, z1, m, parent, top=1, bot=1, loc=(0, 0, 0)):
    """An outline (anticlockwise from above) pulled up from z0 to z1."""
    n = len(pts); v = [(x * bot, y * bot, z0) for x, y in pts] + [(x * top, y * top, z1) for x, y in pts]
    return add(mesh(v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]), m, parent, loc, smooth=False)
def panes(w, d, z, h, cols, m, parent, gap=.04):
    """A row of windows on the front and back of something w wide and d deep."""
    v, f = [], []; ww = (w - gap) / cols - gap
    for s in (-1, 1):
        for i in range(cols): x = -w / 2 + gap + i * (ww + gap); y = s * (d / 2 + .004); k = len(v); v += [(x, y, z), (x + ww, y, z), (x + ww, y, z + h), (x, y, z + h)]; f.append((k, k + 1, k + 2, k + 3) if s < 0 else (k + 3, k + 2, k + 1, k))
    add(mesh(v, f), m, parent, smooth=False)
def tile(w, d, h, c, parent, loc, flare=.12, N=8):
    """city.roof at a tenth of the triangles (w must not be less than d)."""
    e = (w - d) * .8; v = []
    for j in range(N + 1):
        for i in range(N + 1): x, y = i / N * 2 - 1, j / N * 2 - 1; k = max(max(0, (abs(x) * w - e) / (w - e)), abs(y)); v.append((x * w / 2, y * d / 2, h * (1 - k) ** 1.35 + flare * (abs(x) * abs(y)) ** 3))
    o = add(mesh(v, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(N) for i in range(N)]), mat(c, .7), parent, loc); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = -1; o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(30)
def leafy(parent, loc, s=1, c='#2f8f5b'): g = group('t', loc, scale=s, parent=parent); cyl(.05, .4, '#7a4e2c', g, n=6); lathe([(.06, .3), (.3, .48), (.36, .75), (.26, 1.0), (.06, 1.12)], c, g, n=8, smooth=False)
def water(r, g): cyl(r, .025, mat(SEA, .2), g, n=24, e=.01); [flat((w, .03, .004), W, g, (x, y, .024)) for x, y, w in ((-.6, -.75, .3), (.5, -.85, .24), (.1, .8, .3), (-.75, .45, .2), (.8, .3, .22))]

def peakTower(g):
    """Victoria Peak: the wok-shaped Peak Tower on its green hilltop, the tram climbing up the front."""
    lathe([(1.12, 0), (1.02, .35), (.84, .7), (.66, .9), (.0, .9)], '#3f9a63', g, n=10, smooth=False); z = .9
    box((1.0, .58, .5), PALE, g, (0, 0, z), r=.03); panes(1.0, .58, z + .1, .12, 7, lit(), g); panes(1.0, .58, z + .3, .12, 7, lit(), g)
    hw, d, D, N = .88, .31, .4, 16; zw = z + .56; v = []; f = []; q = []; qf = []
    for i in range(N + 1):
        x = -hw + 2 * hw * i / N; u = (x / hw) ** 2; b = D * u; T = D + .07 + .07 * u * u; v += [(x, -d, b), (x, -d, T), (x, d, b), (x, d, T)]
        if 2 <= i <= N - 2: q += [(x, -d - .004, b + .35 * (T - b)), (x, -d - .004, b + .78 * (T - b)), (x, d + .004, b + .35 * (T - b)), (x, d + .004, b + .78 * (T - b))]
    for i in range(N): a = 4 * i; e = a + 4; f += [(a, e, e + 1, a + 1), (e + 2, a + 2, a + 3, e + 3), (a + 1, e + 1, e + 3, a + 3), (a + 2, e + 2, e, a)]
    for i in range(len(q) // 4 - 1): a = 4 * i; e = a + 4; qf += [(a, e, e + 1, a + 1), (e + 2, a + 2, a + 3, e + 3)]
    add(mesh(v, f + [(2, 0, 1, 3), (4 * N, 4 * N + 2, 4 * N + 3, 4 * N + 1)]), mat('#eef1f6', .3), g, (0, 0, zw), smooth=False); add(mesh(q, qf), lit('#9fd4f7', .3), g, (0, 0, zw), smooth=False)
    for x in (-.6, .6): [flat((.07, .07, D * (x / hw) ** 2 + .06), '#b9bfca', g, (x, y, z + .5)) for y in (-.2, .2)]
    flat((.5, .36, .03), '#b9bfca', g, (0, 0, zw + D + .07)); [flat((.5, .02, .06), W, g, (0, y, zw + D + .1)) for y in (-.18, .18)]
    S = ((1.1, .02), (1.0, .37), (.83, .71), (.68, .92))
    for x in (-.07, .07): tube([(x, -r * .951 - .03, h) for r, h in S], .018, '#5b6078', g, smooth=False)
    t = group('tram', (0, -.89 * .951 - .07, .59), (63, 0, 0), parent=g); box((.24, .4, .2), '#a62c22', t, r=.04); flat((.25, .3, .08), lit(), t, (0, 0, .09)); flat((.2, .36, .025), CREAM, t, (0, 0, .2))
    [leafy(g, p, s, c) for p, s, c in (((-.78, -.45, .3), .6, '#1f7a50'), ((.8, -.4, .28), .7, '#2f8f5b'), ((.55, -.68, .12), .5, '#1f7a50'), ((-.5, -.75, .1), .5, '#2f8f5b'), ((-.9, .3, .2), .7, '#2f8f5b'), ((.85, .45, .2), .6, '#1f7a50'))]
def bankOfChina(g):
    """Four three-sided glass shafts stepping up round a square, white cross-bracing, twin masts."""
    s = .4; z0 = .2; m = 2 * s; C = ((-s, -s), (s, -s), (s, s), (-s, s)); H = (z0 + 2 * m, z0 + 4 * m, z0 + 4.5 * m, z0 + 3 * m); rise = .4
    box((1.2, 1.2, z0), '#cfc8ba', g, r=.03); flat((.4, .02, .14), lit(), g, (0, -.601, .03))
    for i in range(4):
        (ax, ay), (bx, by) = C[i], C[(i + 1) % 4]; h = H[i]; c = mat(('#7fb4dc', '#6a9fcd')[i % 2], .15)
        me = mesh([(ax, ay, z0), (bx, by, z0), (0, 0, z0), (ax, ay, h), (bx, by, h), (0, 0, h + rise)], [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5), (2, 1, 0)]); add(me, c, g, smooth=False)
        add(mesh([(ax, ay, h), (bx, by, h), (0, 0, h + rise)], [(0, 1, 2)]), mat('#cfe6f7', .15), g, (0, 0, .002), smooth=False)
        o = 1.02; A = (ax * o, ay * o); B = (bx * o, by * o); tube([(*A, h), (*B, h)], .02, W, g, smooth=False)
        for start in (0, 1):
            z = z0; side = start; E = (A, B)
            while z < h - .01:
                nz = min(z + m, h); k = (nz - z) / m; p = E[side]; t = E[1 - side]; tube([(*p, z), (p[0] + (t[0] - p[0]) * k, p[1] + (t[1] - p[1]) * k, nz)], .02, W, g, smooth=False); side = 1 - side; z = nz
    for i in range(4): x, y = C[i]; tube([(x * 1.02, y * 1.02, z0), (x * 1.02, y * 1.02, max(H[i], H[i - 1]))], .024, W, g, smooth=False)
    for x in (-.1, .1): cyl(.022, .44, W, g, (x, .1, z0 + 4.5 * m + rise * .7), n=6)
def bigBuddha(g):
    """Tian Tan Buddha: the bronze seated figure on a lotus, on its three-tier altar at the top of the long stair."""
    lathe([(.98, 0), (.98, .18), (.8, .18), (.8, .36), (.63, .36), (.63, .54), (0, .54)], STONE, g, n=24, smooth=False)
    for r, z in ((.98, .18), (.8, .36), (.63, .54)): lathe([(r + .012, z - .05), (r + .012, z + .03)], PALE, g, n=24, smooth=False, caps=False)
    for k in range(6): flat((.44, .12, .09 * (k + 1)), PALE, g, (0, -1.17 + .11 * k, 0))
    B = mat(BRONZE, .45); L = mat('#c2b892', .45); z = .54
    lathe([(.45, 0), (.64, .1), (.8, .3), (.68, .32)], L, g, (0, 0, z), n=14, smooth=False); lathe([(.4, 0), (.56, .14), (.7, .37), (.58, .37)], L, g, (0, 0, z + .02), (0, 0, 360 / 28), n=14, smooth=False); z += .36
    ball(.5, B, g, (0, -.03, z + .17), (1.2, .9, .4)); t = lathe([(.4, 0), (.42, .2), (.36, .46), (.35, .6), (.28, .7), (.11, .77), (.1, .95)], B, g, (0, .04, z + .14), n=16); t.scale = (1, .72, 1)
    ball(.21, B, g, (0, .02, z + 1.25), (1, 1, 1.12)); ball(.1, B, g, (0, .04, z + 1.48)); [ball(.05, B, g, (x, .02, z + 1.2), (.6, 1, 2)) for x in (-.21, .21)]
    tube([(-.36, .04, z + .78), (-.52, -.08, z + .46), (-.44, -.36, z + .5), (-.4, -.38, z + .78)], .075, B, g); flat((.15, .05, .2), B, g, (-.4, -.4, z + .72))
    tube([(.36, .04, z + .78), (.52, -.06, z + .46), (.26, -.42, z + .33)], .075, B, g); flat((.2, .15, .05), B, g, (.2, -.44, z + .3))
    [leafy(g, p, .5, '#1f7a50') for p in ((-.95, -.75, 0), (.95, -.75, 0))]
def starFerry(g):
    """The green and white double-ended harbour ferry, two decks and one funnel."""
    water(1.25, g); s = group('s', (0, 0, .02), scale=1.1, parent=g); O = [(-1.0, 0), (-.72, -.3), (.72, -.3), (1.0, 0), (.72, .3), (-.72, .3)]; sc = lambda k, kx=None: [(x * (kx or k), y * k) for x, y in O]; G = '#1b6b4b'
    prism(O, 0, .36, G, s, bot=.86); prism(sc(1.04), .36, .41, W, s); prism(sc(.93), .41, .7, W, s); panes(1.3, .558, .47, .15, 9, lit('#ffe3a3', .2), s)
    prism(sc(.97), .7, .75, G, s); prism(sc(.88), .75, 1.03, W, s); panes(1.2, .528, .81, .15, 8, lit('#ffe3a3', .2), s); prism(sc(.95), 1.03, 1.08, '#dfe6f5', s)
    for x in (-.55, .55): box((.24, .28, .17), W, s, (x, 0, 1.08), r=.03); flat((.25, .2, .07), INK, s, (x, 0, 1.15)); flat((.3, .34, .025), G, s, (x, 0, 1.25))
    cyl(.12, .36, CREAM, s, (0, 0, 1.08), n=12); cyl(.125, .1, INK, s, (0, 0, 1.36), n=12); cyl(.015, .4, W, s, (-.25, 0, 1.08), n=6)
    [flat((.1, .025, .1), '#ff7a3c', s, (x, y, .55)) for x in (-.8, .8) for y in (-.13, .13)]
def clockTower(g):
    """Tsim Sha Tsui's red-brick and granite clock tower, with its little domed turret."""
    BR = '#b85a3e'; flat((1.5, 1.5, .03), STONE, g); flat((1.0, 1.0, .08), PALE, g, (0, 0, .03)); box((.7, .7, .36), STONE, g, (0, 0, .11), r=.03); flat((.52, .52, 1.6), BR, g, (0, 0, .47))
    for x in (-.235, .235): [flat((.1, .1, 1.6), PALE, g, (x, y, .47)) for y in (-.235, .235)]
    for a in (0, 90, 180, 270):
        s = group('f', rot=(0, 0, a), parent=g); [flat((.1, .02, .3), INK, s, (0, -.262, z)) for z in (.75, 1.25, 1.7)]; flat((.2, .03, .34), INK, s, (0, -.345, .11)) if a == 0 else None
        cyl(.19, .03, W, s, (0, -.29, 2.38), (90, 0, 0), n=16); cyl(.21, .02, INK, s, (0, -.285, 2.38), (90, 0, 0), n=16); flat((.025, .012, .14), INK, s, (0, -.325, 2.38)); flat((.11, .012, .025), INK, s, (.045, -.325, 2.37))
    flat((.64, .64, .07), PALE, g, (0, 0, 2.07)); flat((.58, .58, .5), CREAM, g, (0, 0, 2.14)); flat((.7, .7, .07), PALE, g, (0, 0, 2.64)); flat((.6, .6, .05), STONE, g, (0, 0, 2.71))
    lathe([(.2, 2.76), (.2, 3.0)], BR, g, n=8, smooth=False); lathe([(.215, 2.86), (.215, 2.92)], PALE, g, n=8, smooth=False, caps=False); lathe([(.25, 3.0), (.25, 3.04), (.2, 3.16), (.1, 3.27), (.02, 3.31)], '#7f9a94', g, n=8, smooth=False); cyl(.014, .3, METAL(), g, (0, 0, 3.3), n=6)
    for x, y, h in ((-.58, -.5, .8), (.58, -.45, .95)):
        tube([(x, y, 0), (x + .04, y, h * .5), (x, y, h)], .03, '#8a6a4a', g)
        for i in range(7): a = 2 * math.pi * i / 7; c, sn = math.cos(a), math.sin(a); add(mesh([(x - sn * .04, y + c * .04, h), (x + sn * .04, y - c * .04, h), (x + c * .2, y + sn * .2, h + .08), (x + c * .36, y + sn * .36, h - .1)], [(0, 1, 2), (1, 3, 2), (0, 2, 3)]), '#2f8f5b', g, smooth=False)
def junk(g):
    """A harbour junk under three red batten sails."""
    water(1.2, g); X = (-1.0, -.72, -.3, .2, .6, .92); Bm = (.05, .2, .3, .32, .28, .22); K = (.24, .1, .04, .04, .1, .22); T = (.58, .44, .38, .4, .52, .74); v = []; f = [(0, 3, 2, 1)]
    for x, b, k, t in zip(X, Bm, K, T): v += [(x, -b * .55, k), (x, b * .55, k), (x, b, t), (x, -b, t)]
    for i in range(len(X) - 1): a = 4 * i; e = a + 4; f += [(a, a + 1, e + 1, e), (a + 1, a + 2, e + 2, e + 1), (a + 2, a + 3, e + 3, e + 2), (a + 3, a, e, e + 3)]
    add(mesh(v, f + [(e, e + 1, e + 2, e + 3)]), '#6b4226', g, smooth=False); box((.4, .46, .22), '#c98b52', g, (.66, 0, .56), r=.03); flat((.44, .5, .03), '#6b4226', g, (.66, 0, .78)); flat((.9, .4, .02), '#c98b52', g, (-.1, 0, .385))
    for y in (-1, 1): tube([(x, y * (b + .01), t - .05) for x, b, t in zip(X, Bm, T)], .022, '#ffd23f', g, smooth=False)
    edge = lambda q: .85 + .15 * q / .55 if q < .55 else 1 - .3 * (q - .55) / .37
    for mx, zb, w, h in ((.02, .5, .8, 1.75), (-.62, .55, .52, 1.15), (.74, .88, .4, .95)):
        cyl(.03, zb + h + .08 - .38, '#5a3a22', g, (mx, 0, .38), n=6); o = add(mesh([(mx + px * w, .04, zb + pz * h) for px, pz in ((-.15, .05), (.85, 0), (1.0, .55), (.7, .92), (-.1, 1.0))], [(0, 1, 2, 3, 4)]), mat(RED, .7), g, smooth=False); sd = o.modifiers.new('s', 'SOLIDIFY'); sd.thickness = .03; sd.offset = 0
        for i in range(1, 6): q = i / 6; tube([(mx - .13 * w, .04, zb + (.05 + .95 * q) * h), (mx + edge(.92 * q) * w, .04, zb + .92 * q * h)], .022, '#8a241b', g, smooth=False)
def wongTaiSin(g):
    """Wong Tai Sin Temple's main altar: red pillars, a double gold roof, the incense urn out front."""
    GOLD = '#e9a820'; D = '#a62c22'; s = group('s', (0, .12, 0), scale=.86, parent=g); flat((2.5, 2.0, .03), STONE, s, (0, -.12, 0)); box((2.2, 1.3, .14), PALE, s, (0, 0, .03), r=.02)
    for k in range(3): flat((.7, .1, .045 * (3 - k)), STONE, s, (0, -.7 - .1 * k, .03))
    z = .17; box((1.6, .8, .75), RED, s, (0, .05, z), r=.02); panes(1.6, .8, z + .12, .42, 5, lit('#ffd98a', .25), s, .1)
    for x in (-.95, -.57, -.19, .19, .57, .95):
        for y in (-.5, .55): cyl(.06, .78, D, s, (x, y, z), n=8)
    flat((2.1, 1.25, .1), '#0f9d76', s, (0, 0, z + .78)); flat((2.14, 1.29, .04), GOLD, s, (0, 0, z + .82)); tile(2.7, 1.8, .5, GOLD, s, (0, 0, z + .9), .16)
    flat((1.3, .7, .3), RED, s, (0, 0, z + 1.18)); flat((1.36, .76, .07), '#1f7fd6', s, (0, 0, z + 1.42)); tile(1.95, 1.3, .52, GOLD, s, (0, 0, z + 1.5), .14); flat((.9, .08, .1), '#0f9d76', s, (0, 0, z + 1.98)); ball(.07, GOLD, s, (0, 0, z + 2.12)); [flat((.09, .1, .2), '#0f9d76', s, (x, 0, z + 1.96), top=.5) for x in (-.48, .48)]
    for x in (-.38, .38): tube([(x, -.6, z + .78), (x, -.6, z + .6)], .01, INK, s, smooth=False); lathe([(.03, 0), (.08, .04), (.08, .13), (.03, .17)], lit('#e0452b', .5), s, (x, -.6, z + .45), n=8, smooth=False)
    lathe([(.1, 0), (.07, .08), (.17, .16), (.2, .3), (.16, .33)], mat('#8a7a4a', .3, 1), g, (0, -.92, .03), n=10, smooth=False); [cyl(.01, .16, '#e0452b', g, (x, -.92, .34), n=5) for x in (-.06, 0, .06)]
def sky100(g):
    """International Commerce Centre: the tall glass shaft with a crown of four wall panels and flared skirts at its foot."""
    GL = mat('#7fa9cb', .15); PN = mat('#a9cbe6', .15); H = 4.05; flat((1.3, 1.3, .03), STONE, g); flat((.84, .84, H), GL, g, (0, 0, .03), top=.84)
    for a in (0, 90, 180, 270):
        s = group('f', rot=(0, 0, a), parent=g); v = [(-.33, -.435, .03), (.33, -.435, .03), (.28, -.365, H + .03), (-.28, -.365, H + .03), (-.28, -.33, H + .33), (.28, -.33, H + .33), (-.33, -.4, .03), (.33, -.4, .03), (.28, -.31, H + .33), (-.28, -.31, H + .33)]
        add(mesh(v, [(0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 8, 9), (1, 7, 8, 5, 2), (6, 0, 3, 4, 9)]), PN, s, smooth=False)
        add(mesh([(-.5, -.62, .03), (.5, -.62, .03), (.36, -.43, .5), (-.36, -.43, .5), (-.36, -.4, .03), (.36, -.4, .03)], [(0, 1, 2, 3), (1, 5, 2), (4, 0, 3)]), mat('#cfe2f2', .15), s, smooth=False)
        q = []; qf = []
        for j in range(12): z = .7 + j * .27; k = .435 - .07 * z / H + .004; x = .33 - .05 * z / H - .03; n = len(q); q += [(-x, -k, z), (x, -k, z), (x, -k, z + .025), (-x, -k, z + .025)]; qf.append((n, n + 1, n + 2, n + 3))
        add(mesh(q, qf), W, s, smooth=False); z = 3.42; k = .435 - .07 * z / H + .006; add(mesh([(-.27, -k, z), (.27, -k, z), (.27, -k + .002, z + .1), (-.27, -k + .002, z + .1)], [(0, 1, 2, 3)]), lit('#ffe3a3', .5), s, smooth=False)
    flat((.5, .5, .1), '#5b6078', g, (0, 0, H + .03))

reset()
ship([P(f.__name__, f) for f in (peakTower, bankOfChina, bigBuddha, starFerry, clockTower, junk, wongTaiSin, sky100)], sys.argv[-1] + '/cities/hongkong.glb')
