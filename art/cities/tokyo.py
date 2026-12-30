"""Tokyo's landmarks. Names match `part` in src/city-packs/data/tokyo/landmarks.json."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from city import *
O = '#ff5a2a'; STONE = '#d9d3c6'; CREAM = '#f3ead8'; SLATE = '#4a5568'; RED = '#c8402f'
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
    if w > d * 1.2: flat(((w - d) * .85, .08, .07), '#e9edf5', parent, (loc[0], loc[1], loc[2] + h - .02))
def leafy(parent, loc, s=1, c='#2f8f5b'): g = group('t', loc, scale=s, parent=parent); cyl(.05, .4, '#7a4e2c', g, n=6); lathe([(.06, .3), (.3, .48), (.36, .75), (.26, 1.0), (.06, 1.12)], c, g, n=8, smooth=False)

def tokyoTower(g):
    """Orange and white lattice on four splayed legs, two decks."""
    g = group('s', scale=.86, parent=g); H = 3.5; R = lambda t: .9 * (1 - t) ** 1.8 + .07; T = (0, .1, .21, .33, .45, .58, .71, .85, 1); C = ((1, 1), (-1, 1), (-1, -1), (1, -1))
    for i, (a, b) in enumerate(zip(T, T[1:])):
        c = W if i % 2 else O; ka, kb = R(a), R(b)
        for n, (x, y) in enumerate(C):
            u, v = C[(n + 1) % 4]; tube([(x*ka, y*ka, H*a), (x*kb, y*kb, H*b)], .065 - .03 * a, c, g, smooth=False)
            if i < 6: tube([(x*ka, y*ka, H*a), (u*kb, v*kb, H*b)], .028, c, g, smooth=False); tube([(u*ka, v*ka, H*a), (x*kb, y*kb, H*b)], .028, c, g, smooth=False)
        tube([(x*kb, y*kb, H*b) for x, y in C], .035, c, g, smooth=False, closed=True)
    box((.8, .8, .3), '#e6e1d6', g, r=.03); flat((.6, .82, .1), lit(), g, (0, 0, .1))
    box((.95, .95, .26), W, g, (0, 0, 1.48), r=.03); flat((.97, .97, .08), lit(), g, (0, 0, 1.57)); box((.46, .46, .2), W, g, (0, 0, 2.4), r=.03); flat((.48, .48, .06), lit(), g, (0, 0, 2.47))
    cyl(.05, .46, W, g, (0, 0, 3.5), n=8); cyl(.032, .4, O, g, (0, 0, 3.95), n=8)
def skytree(g):
    """Three-cornered foot turning round on the way up, two saucer decks, a long mast."""
    n = 12; C = '#cfdcee'; tri = lambda a: .5 / math.cos(a % (2 * math.pi / 3) - math.pi / 3); Z = (0, .4, .8, 1.2, 1.6, 2.05, 2.5)
    def ring(z, k=1):
        s = min(1, z / 1.6); r = .6 - .16 * z
        return [(k * r * ((1 - s) * tri(a) + s * .72) * math.sin(a), -k * r * ((1 - s) * tri(a) + s * .72) * math.cos(a), z) for a in [2 * math.pi * i / n for i in range(n)]]
    add(mesh([p for z in Z for p in ring(z)], [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(len(Z) - 1) for i in range(n)] + [tuple(range(n))[::-1]]), mat(C, .5), g, smooth=False)
    for z in Z[1:-1:2]: tube(ring(z, 1.03), .022, W, g, smooth=False, closed=True)
    for i in (0, 4, 8): tube([ring(z, 1.04)[i] for z in Z], .035, W, g, smooth=False)
    for i in range(0, n, 2):
        for way in (1, -1): tube([ring(z, 1.03)[(i + way * j) % n] for j, z in enumerate(Z)], .014, W, g, smooth=False)
    for z, r in ((2.45, 1), (3.2, .74)):
        lathe([(.15 * r, z), (.36 * r, z + .17 * r), (.37 * r, z + .35 * r), (.3 * r, z + .41 * r), (.13 * r, z + .45 * r)], mat('#eef2f8', .5), g, n=16); lathe([(.376 * r, z + .21 * r), (.376 * r, z + .31 * r)], lit('#4fb4f5', .4), g, n=16, caps=False)
    cyl(.12, .4, C, g, (0, 0, 2.86), n=10); cyl(.085, .7, W, g, (0, 0, 3.5), n=10); cyl(.04, .36, W, g, (0, 0, 4.19), n=8)
def sensoji(g):
    """Kaminarimon: the red gate with the giant lantern, and the five-storey pagoda behind it."""
    s = group('s', (0, -.28, 0), scale=.8, parent=g); D = '#a62c22'; flat((2.5, 1.0, .03), STONE, s)
    for x in (-.95, -.38, .38, .95):
        for y in (-.32, .32): cyl(.075, 1.0, D, s, (x, y, .03), n=6)
    for x in (-.665, .665): box((.5, .56, .8), RED, s, (x, 0, .03), r=.02); flat((.4, .02, .5), '#1f5a4a', s, (x, -.29, .2))
    box((2.15, .8, .13), RED, s, (0, 0, 1.0), r=.02); flat((2.25, .9, .07), CREAM, s, (0, 0, 1.13)); tile(2.9, 1.6, .62, SLATE, s, (0, 0, 1.2), .16, 8)
    lathe([(.1, .36), (.23, .46), (.27, .68), (.23, .9), (.1, .98)], mat('#e0452b', .5), s, (0, -.12, 0), n=12); [cyl(r, h, c, s, (0, -.12, z), n=12) for r, h, c, z in ((.13, .06, INK, .32), (.13, .06, INK, .96), (.15, .03, '#d9a81e', .3))]
    p = group('p', (.85, 1.0, 0), parent=s); flat((.8, .8, .06), STONE, p)
    for i in range(5): w = .5 - i * .045; z = .06 + i * .4; flat((w, w, .26), RED, p, (0, 0, z)); tile(w + .5, w + .5, .2, SLATE, p, (0, 0, z + .24), .08, 4)
    cyl(.02, .45, '#d9a81e', p, (0, 0, 2.05), n=6)
def meijiJingu(g):
    """The great plain-wood torii in its forest."""
    cyl(1.12, .03, '#e6e1d6', g, n=20); B = '#9a6a3a'; y = -.4
    for x in (-.65, .65): lathe([(.13, 0), (.1, 1.95)], B, g, (x, y, 0), n=10)
    box((1.75, .12, .16), B, g, (0, y, 1.42), r=.02); tube([(-1.02, y, 2.02), (0, y, 1.93), (1.02, y, 2.02)], .1, B, g); tube([(-1.06, y, 2.16), (0, y, 2.07), (1.06, y, 2.16)], .075, '#6b4423', g)
    [cyl(.045, .02, '#d9a81e', g, (x, y - .095, 1.99), (90, 0, 0), n=8) for x in (-.4, 0, .4)]
    for (x, y, s), c in zip(((-.42, .68, 1.4), (.42, .7, 1.5), (-.72, .2, 1.15), (.74, .22, 1.2), (-.92, -.25, .8), (.9, -.2, .85), (0, .95, 1.0)), ('#2f8f5b', '#1f7a50', '#3f9a63') * 3): leafy(g, (x, y, .02), s, c)
def tokyoStation(g):
    """The long red-brick Marunouchi front: a dome at each end, a gable in the middle."""
    B = '#b5533c'; flat((2.8, 1.3, .03), STONE, g, (0, -.1, 0)); box((2.6, .5, .62), B, g, (0, .15, .03), r=.02); windows(2.6, .5, .62, g, (0, .15, .03), '#ffe3a3', 2, 18, .06)
    flat((2.62, .52, .035), CREAM, g, (0, .15, .335)); flat((2.66, .56, .04), CREAM, g, (0, .15, .63)); w, d, h = 1.3, .25, .2
    add(mesh([(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0), (-w + d, 0, h), (w - d, 0, h)], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)]), SLATE, g, (0, .15, .67), smooth=False)
    for x in (-.95, .95):
        box((.62, .68, .78), B, g, (x, .1, .03), r=.02, corner=.12); flat((.68, .74, .04), CREAM, g, (x, .1, .81)); lathe([(.33, .85), (.31, 1.0), (.22, 1.14), (.08, 1.22), (.02, 1.24)], SLATE, g, (x, .1, 0), n=8, smooth=False); cyl(.015, .14, '#d9a81e', g, (x, .1, 1.23), n=6)
        [flat((.09, .02, .16), lit(), g, (x + u, -.245, z)) for u in (-.15, 0, .15) for z in (.19, .5)]
    box((.56, .66, .74), B, g, (0, .1, .03), r=.02); add(mesh([(-.3, -.35, .77), (.3, -.35, .77), (0, -.35, 1.02), (-.3, .35, .77), (.3, .35, .77), (0, .35, 1.02)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]), SLATE, g, (0, .1, 0), smooth=False)
    flat((.2, .02, .3), INK, g, (0, -.235, .03)); flat((.44, .16, .03), CREAM, g, (0, -.3, .36)); [flat((.09, .02, .16), lit(), g, (u, -.235, .5)) for u in (-.15, 0, .15)]
    [leafy(g, (x, -.55, .02), .45) for x in (-1.15, -.5, .5, 1.15)]
def shibuyaCrossing(g):
    """The scramble: zebra stripes every way at once, people mid-crossing, screens on the buildings behind."""
    flat((2.2, 2.2, .03), '#3a3d4d', g); v, f = [], []
    def band(a, b, n=7, wd=.2):
        (ax, ay), (bx, by) = a, b; L = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / L, (by - ay) / L; px, py = -uy * wd / 2, ux * wd / 2
        for i in range(n): s0, s1 = L * (i + .2) / n, L * (i + .8) / n; k = len(v); v.extend([(ax + ux*s0 - px, ay + uy*s0 - py, .034), (ax + ux*s1 - px, ay + uy*s1 - py, .034), (ax + ux*s1 + px, ay + uy*s1 + py, .034), (ax + ux*s0 + px, ay + uy*s0 + py, .034)]); f.append((k, k + 1, k + 2, k + 3))
    band((-.42, -.9), (.42, -.9)); band((-.42, .2), (.42, .2)); band((-.57, -.77), (-.57, .07)); band((.57, -.77), (.57, .07)); band((-.4, -.75), (.4, .05), 9); add(mesh(v, f), W, g, smooth=False)
    for (x, y), c in zip(((-.3, -.92), (.1, -.86), (.33, -.93), (-.57, -.5), (-.6, -.1), (.55, -.3), (.6, -.62), (-.2, -.55), (0, -.33), (.22, -.15), (-.1, .22), (.3, .17)), ('#ef2f86', '#ffd23f', W, '#4fb4f5', '#e0452b', '#0f9d76') * 2): lathe([(.04, .03), (.05, .13), (.025, .2), (.04, .22), (.04, .27), (.015, .3)], c, g, (x, y, 0), n=6, smooth=False)
    box((.95, .55, 1.55), mat('#a8cbe8', .2), g, (-.55, .78, .03), r=.03); flat((.75, .02, .6), lit('#4fb4f5', 1), g, (-.55, .495, .8)); flat((.75, .02, .14), lit(), g, (-.55, .495, .2))
    box((.3, .5, 1.15), '#ffd9c2', g, (.1, .82, .03), r=.03); flat((.07, .02, .7), lit('#ffd23f', 1), g, (.1, .56, .35))
    cyl(.3, 1.75, mat('#e6e9ee', .3), g, (.55, .75, .03), n=16); lathe([(.305, 1.3), (.305, 1.55)], lit('#ef2f86', 1), g, (.55, .75, 0), n=16, caps=False); box((.5, .45, 1.25), '#f2efe8', g, (.82, .85, .03), r=.03)
def shibuyaSky(g):
    """Shibuya Scramble Square: a glass tower in stacked bands with the open deck on the roof."""
    G = mat('#9cc4e4', .12, .3); box((1.5, 1.15, .5), '#e6e9ee', g, r=.03); flat((1.3, .02, .26), lit(), g, (0, -.585, .12)); box((1.0, .82, 3.3), G, g, (0, .05, .5), r=.03)
    windows(1.0, .82, 3.3, g, (0, .05, .5), '#e9f4ff', 12, 5, .08); windows(.82, 1.0, 3.3, group('s', (0, .05, .5), (0, 0, 90), parent=g), (0, 0, 0), '#e9f4ff', 12, 4, .08)
    for i, z in enumerate((1.12, 1.76, 2.4, 3.04)): flat((1.03, .85, .035), W, g, (0, .05, z)); flat((.035, .02, .6), W, g, ((-.25, .15, -.1, .3)[i], -.37, z))
    flat((1.03, .85, .04), W, g, (0, .05, 3.8)); [flat(s, mat('#dcecf8', .2), g, p) for s, p in (((1.0, .02, .2), (0, -.35, 3.84)), ((1.0, .02, .2), (0, .45, 3.84)), ((.02, .82, .2), (-.49, .05, 3.84)), ((.02, .82, .2), (.49, .05, 3.84)))]
    flat((.4, .5, .03), '#5fbf6a', g, (-.2, .05, 3.84)); box((.36, .6, .26), '#e6e9ee', g, (.26, .1, 3.84), r=.03); cyl(.12, .02, '#ffd23f', g, (.26, .1, 4.1), n=10)
def imperialPalace(g):
    """Nijubashi: the two-arched stone bridge over the moat, a white keep on its stone wall behind."""
    flat((2.3, 2.1, .03), '#8ccf86', g); flat((2.3, .75, .012), mat('#4fb4f5', .2), g, (0, -.55, .03)); N = 28; T = .44; d = .13; v = []; f = []
    under = lambda x: max([0] + [.3 * math.sqrt(max(0, 1 - ((x - c) / .4) ** 2)) for c in (-.48, .48)])
    for x in [-1.05 + 2.1 * i / N for i in range(N + 1)]: b = under(x); v += [(x, -d, b), (x, -d, T), (x, d, b), (x, d, T)]
    for i in range(N): a = 4 * i; e = a + 4; f += [(a, e, e + 1, a + 1), (e + 2, a + 2, a + 3, e + 3), (a + 1, e + 1, e + 3, a + 3), (a + 2, e + 2, e, a)]
    add(mesh(v, f + [(2, 0, 1, 3), (4 * N, 4 * N + 2, 4 * N + 3, 4 * N + 1)]), '#cfc8ba', g, (0, -.55, .03), smooth=False)
    for y in (-.665, -.435): flat((2.1, .03, .07), '#e6e1d6', g, (0, y, .47)); [(cyl(.015, .2, INK, g, (x, y, .54), n=6), flat((.06, .06, .06), lit(e=1), g, (x, y, .74))) for x in (-.96, 0, .96)]
    y = .45; flat((1.5, 1.0, .55), '#b9b3a6', g, (0, y, .03), top=.86); K = '#f6f1e6'; C = '#55606b'
    flat((1.1, .66, .36), K, g, (0, y, .58)); tile(1.55, 1.08, .3, C, g, (0, y, .92), .1); flat((.78, .48, .3), K, g, (0, y, 1.08)); tile(1.18, .85, .3, C, g, (0, y, 1.36), .1); flat((.5, .34, .24), K, g, (0, y, 1.52)); tile(.85, .62, .3, C, g, (0, y, 1.74), .08)
    [flat((.07, .02, .1), INK, g, (x, y - .335, .72)) for x in (-.3, 0, .3)]; [leafy(g, p, s, '#1f7a50') for p, s in (((-.95, .3, .02), .55), ((.95, .25, .02), .55), ((.9, .8, .02), .7), ((-.92, .82, .02), .6))]

reset()
ship([P(f.__name__, f) for f in (tokyoTower, skytree, sensoji, meijiJingu, tokyoStation, shibuyaCrossing, shibuyaSky, imperialPalace)], sys.argv[-1] + '/cities/tokyo.glb')
