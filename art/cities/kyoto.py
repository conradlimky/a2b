"""Kyoto's landmarks. Names match `part` in src/city-packs/data/kyoto/landmarks.json."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from city import *
V = '#e0452b'; STONE = '#d9d3c6'; CREAM = '#f6f1e6'; WOOD = '#4a3328'; SHINGLE = '#6b5546'; SLATE = '#4a5568'; WATER = '#4fb4f5'; GRASS = '#8ccf86'
gold = lambda: mat('#f2b632', .3); lit = lambda c='#ffe3a3', e=.3: mat(c, .2, emit=e)
def flat(s, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), top=1):
    """A sharp 12-triangle box (kit.box is 108). loc is the centre of the base; top narrows the upper face."""
    w, d, h = s[0] / 2, s[1] / 2, s[2]; v = [(x * w * k, y * d * k, z * h) for z, k in ((0, 1), (1, top)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return add(mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), m, parent, loc, rot, smooth=False)
def tile(w, d, h, c, parent, loc, flare=.12, N=6):
    """city.roof at a tenth of the triangles (w must not be less than d; w = d gives a pyramid)."""
    e = (w - d) * .8; v = []
    for j in range(N + 1):
        for i in range(N + 1): x, y = i / N * 2 - 1, j / N * 2 - 1; k = max(max(0, (abs(x) * w - e) / (w - e)), abs(y)); v.append((x * w / 2, y * d / 2, h * (1 - k) ** 1.35 + flare * (abs(x) * abs(y)) ** 3))
    o = add(mesh(v, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(N) for i in range(N)]), mat(c, .7), parent, loc); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; s.offset = -1; o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(30)
    if w > d * 1.2: flat(((w - d) * .85, .08, .07), '#e9edf5', parent, (loc[0], loc[1], loc[2] + h - .02))
def leafy(parent, loc, s=1, c='#2f8f5b'): g = group('t', loc, scale=s, parent=parent); cyl(.05, .4, '#7a4e2c', g, n=6); lathe([(.06, .3), (.3, .48), (.36, .75), (.26, 1.0), (.06, 1.12)], c, g, n=8, smooth=False)
def pole(r, h, c, parent, loc, n=8, k=1): return lathe([(r, 0), (r * k, h)], c, parent, loc, n=n, smooth=False)

def gate(parent, loc, s=1):
    """One vermilion torii: black feet, two beams, black cap."""
    g = group('t', loc, scale=s, parent=parent)
    for x in (-.5, .5): pole(.07, 1.25, V, g, (x, 0, 0), k=.85); flat((.19, .19, .12), INK, g, (x, 0, 0))
    flat((1.2, .08, .1), V, g, (0, 0, .9)); flat((1.46, .13, .1), V, g, (0, 0, 1.2), top=1.05); flat((1.56, .17, .07), INK, g, (0, 0, 1.3), top=1.05); flat((.1, .1, .2), V, g, (0, 0, 1.0))
def fushimiInari(g):
    """The great torii, and behind it the tunnel of a thousand gates."""
    flat((.8, 2.1, .025), STONE, g); gate(g, (0, -.82, 0), 1.4)
    for i in range(10): gate(g, (.1 * math.sin(i * .5), -.42 + i * .155, .02), .82 + .012 * (i % 2))
    for sx in (-1, 1):   # the fox guardians with their red bibs
        f = group('f', (sx * .72, -1.0, 0), parent=g); flat((.24, .3, .34), '#cfc8ba', f, top=.85); flat((.13, .2, .26), '#f2efe8', f, (0, .02, .34), top=.6); flat((.1, .13, .1), '#f2efe8', f, (0, -.05, .58)); flat((.15, .04, .1), V, f, (0, -.1, .46))
        [flat((.03, .03, .08), '#f2efe8', f, (x, -.03, .67), top=.3) for x in (-.03, .03)]
def kinkakuji(g):
    """The Golden Pavilion on its pond: plain ground floor, two gilded floors, a phoenix on top."""
    flat((2.3, 2.1, .02), mat(WATER, .2), g); flat((2.0, 1.25, .06), GRASS, g, (0, .4, .02)); b = group('b', (0, .12, .02), scale=1.12, parent=g); G = gold()
    flat((1.5, 1.12, .1), '#cfc8ba', b); flat((1.22, .86, .4), CREAM, b, (0, 0, .1))
    for x in (-.61, -.3, 0, .3, .61): flat((.045, .88, .4), WOOD, b, (x, 0, .1))
    flat((1.24, .88, .05), WOOD, b, (0, 0, .3)); flat((1.46, 1.08, .05), WOOD, b, (0, 0, .5))
    for y in (-.53, .53): flat((1.46, .02, .1), G, b, (0, y, .55))
    for x in (-.72, .72): flat((.02, 1.08, .1), G, b, (x, 0, .55))
    flat((1.16, .8, .4), G, b, (0, 0, .55)); [flat((.13, .82, .2), WOOD, b, (x, 0, .62)) for x in (-.36, 0, .36)]
    tile(1.8, 1.45, .24, SHINGLE, b, (0, 0, .95), .12, 8); flat((.86, .86, .04), WOOD, b, (0, 0, 1.12)); flat((.66, .66, .36), G, b, (0, 0, 1.14)); [flat((.1, .68, .17), WOOD, b, (x, 0, 1.22)) for x in (-.16, .16)]
    tile(1.3, 1.3, .44, SHINGLE, b, (0, 0, 1.5), .1, 6); pole(.014, .1, G, b, (0, 0, 1.92), 5); flat((.05, .16, .07), G, b, (0, 0, 2.02), top=.5); [flat((.14, .05, .02), G, b, (x, 0, 2.06), (0, -sx * 30, 0)) for sx, x in ((-1, -.07), (1, .07))]
    [leafy(g, p, s, '#1f7a50') for p, s in (((-.85, .8, .08), .8), ((.9, .7, .08), .65), ((-.95, .2, .08), .5))]; flat((.22, .16, .1), '#b9b3a6', g, (.75, -.7, .02), top=.6)
def kiyomizudera(g):
    """The great hall and its wooden stage, held out from the hillside on tall pillars."""
    flat((2.3, 2.1, .02), GRASS, g); flat((2.3, 1.2, .93), '#4fae6f', g, (0, .5, .02), top=.94); X = [-.95 + i * .3 for i in range(6)]; Y = (-.72, -.46, -.2)
    for x in X:
        for y in Y: pole(.04, .95, '#8a5a33', g, (x, y, 0), 6)
        for z in (.3, .62): flat((.04, .6, .05), '#7a4e2c', g, (x, -.46, z))
    for y in Y:
        for z in (.34, .66): flat((1.6, .04, .05), '#7a4e2c', g, (-.2, y, z))
    flat((1.75, .8, .07), '#a9744a', g, (-.2, -.45, .93)); [flat((1.75, .025, .1), WOOD, g, (-.2, y, 1.0)) for y in (-.84,)]; [flat((.025, .8, .1), WOOD, g, (x, -.45, 1.0)) for x in (-1.06, .66)]
    flat((1.5, .85, .45), '#6b4a36', g, (-.2, .35, .95)); [flat((.2, .02, .3), INK, g, (x, -.08, .98)) for x in (-.7, -.45, -.2, .05, .3)]; flat((1.56, .9, .05), CREAM, g, (-.2, .35, 1.37)); tile(2.05, 1.45, .68, SHINGLE, g, (-.2, .35, 1.4), .16, 8)
    p = group('p', (.9, .75, .95), parent=g)
    for i in range(3): w = .28 - .035 * i; z = i * .3; flat((w, w, .2), V, p, (0, 0, z)); tile(.58 - .07 * i, .58 - .07 * i, .12, '#5a4a3f', p, (0, 0, z + .2), .05, 4)
    pole(.015, .28, gold(), p, (0, 0, .9), 5)
    [leafy(g, q, s, c) for q, s, c in (((.95, -.55, .02), .8, '#e0452b'), ((.98, -.05, .02), .65, '#ff8a4d'), ((.55, .5, .95), .5, '#ffb23f'), ((-1.0, .95, .95), .6, '#2f8f5b'), ((.3, .95, .95), .55, '#e0452b'))]
def kyotoTower(g):
    """A white candle with a ringed viewing deck, standing on a nine-floor block."""
    flat((1.5, 1.1, 1.0), '#f2efe8', g); windows(1.5, 1.1, 1.0, g, (0, 0, 0), '#6f8fc4', 5, 8); flat((1.56, 1.16, .05), W, g, (0, 0, 1.0)); flat((1.0, .8, .2), '#e6e1d6', g, (0, 0, 1.05)); flat((.9, .82, .08), lit(), g, (0, 0, 1.1))
    lathe([(.3, 1.25), (.21, 1.6), (.16, 2.4), (.15, 2.85), (.2, 3.02), (.4, 3.2), (.43, 3.28), (.43, 3.42), (.36, 3.5), (.2, 3.58), (.13, 3.62)], W, g, n=16)
    lathe([(.435, 3.33), (.435, 3.43)], mat('#ff5a2a', .5), g, n=16, caps=False); lathe([(.425, 3.24), (.436, 3.31)], lit('#4fb4f5', .4), g, n=16, caps=False)
    cyl(.07, .32, W, g, (0, 0, 3.62), n=8); cyl(.03, .42, V, g, (0, 0, 3.94), n=6)
def toji(g):
    """The five-storey pagoda: dark timber, wide grey roofs, a ringed spire."""
    flat((1.6, 1.6, .025), STONE, g); flat((1.2, 1.2, .1), '#cfc8ba', g, (0, 0, .025))
    for i in range(5):
        w = .8 - .075 * i; z = .125 + i * .56; flat((w, w, .37), WOOD, g, (0, 0, z)); flat((w + .012, w + .012, .1), '#f3ead8', g, (0, 0, z + .22)); [flat((w * .28, w + .02, .2), '#2a1c16', g, (0, 0, z + .02), (0, 0, r)) for r in (0, 90)]
        if i: flat((w + .2, w + .2, .035), WOOD, g, (0, 0, z - .01))
        tile(1.8 - .15 * i, 1.8 - .15 * i, .22, '#3f4450', g, (0, 0, z + .37), .13, 6)
    z = .125 + 4 * .56 + .57; pole(.035, .9, '#8a7a4a', g, (0, 0, z), 6, .5); flat((.16, .16, .08), '#8a7a4a', g, (0, 0, z))
    for i in range(6): lathe([(.1 - .009 * i, z + .16 + i * .09), (.1 - .009 * i, z + .19 + i * .09)], '#b59a4a', g, n=8, smooth=False)
    [leafy(g, p, s, '#ff9ec4') for p, s in (((-.62, -.62, .025), .55), ((.64, -.6, .025), .45))]
def bambooGrove(g):
    """Arashiyama: a sandy path between brushwood fences, under very tall bamboo."""
    flat((2.1, 2.1, .02), '#7fbf7a', g); flat((.5, 2.1, .012), '#e3cfa4', g, (0, 0, .02)); rnd = random.Random(7); C = ('#5fae4e', '#7cc45a', '#3f8f4a')
    for sx in (-1, 1):
        flat((.05, 2.0, .2), '#a9824f', g, (sx * .32, 0, .02)); [flat((.07, .05, .25), '#7a4e2c', g, (sx * .32, y, .02)) for y in (-.95, -.32, .32, .95)]
        for row, x0 in enumerate((.5, .74, .96)):
            for j in range(5):
                h = rnd.uniform(2.5, 3.2) - row * .15; r = rnd.uniform(.032, .048); s = group('b', (sx * (x0 + rnd.uniform(-.05, .05)), -.86 + j * .4 + row * .08 + rnd.uniform(-.05, .05), .02), (rnd.uniform(-2, 2), -sx * rnd.uniform(0, 5), 0), parent=g)
                pole(r, h, C[(j + row) % 3], s, (0, 0, 0), 5, .7); [flat((r * 2.3, r * 2.3, .02), '#2f7a3f', s, (0, 0, h * t)) for t in (.22, .44)]
                lathe([(.02, h * .7), (.14, h * .79), (.18, h * .9), (.08, h * 1.02), (.01, h * 1.08)], C[(j + row + 1) % 3], s, n=6, smooth=False)
def nijoCastle(g):
    """Moat, stone walls, the white corner turret, the east gate and the palace roof behind."""
    K = '#f6f1e6'; C = '#55606b'; flat((2.3, 2.1, .02), mat(WATER, .2), g); flat((2.0, 1.5, .45), '#b9b3a6', g, (0, .22, .02), top=.9); flat((1.76, 1.3, .02), GRASS, g, (0, .22, .47))
    flat((.36, .6, .05), '#cfc8ba', g, (.5, -.75, .02)); flat((.62, .34, .5), WOOD, g, (.5, -.5, .02)); flat((.3, .02, .36), INK, g, (.5, -.675, .04)); flat((.8, .4, .2), K, g, (.5, -.5, .52)); tile(1.05, .62, .22, C, g, (.5, -.5, .72), .07, 6)
    flat((.6, .05, .18), K, g, (-.02, -.42, .47)); flat((.6, .09, .03), C, g, (-.02, -.42, .65)); flat((.05, 1.2, .18), K, g, (.84, .2, .47)); flat((.09, 1.2, .03), C, g, (.84, .2, .65))
    t = group('t', (-.58, -.2, .47), parent=g); flat((.66, .56, .36), K, t); flat((.68, .58, .08), WOOD, t); tile(.98, .86, .2, C, t, (0, 0, .36), .08, 6); flat((.44, .36, .28), K, t, (0, 0, .5)); [flat((.07, .37, .1), INK, t, (x, 0, .6)) for x in (-.1, .1)]; tile(.78, .64, .28, C, t, (0, 0, .78), .08, 6)
    p = group('p', (.28, .5, .49), parent=g); flat((.95, .6, .26), K, p); flat((.97, .62, .07), WOOD, p); tile(1.3, .9, .42, C, p, (0, 0, .26), .1, 6); flat((.16, .92, .05), gold(), p, (0, 0, .3))
    [leafy(g, q, s, '#1f7a50') for q, s in (((-.7, .6, .47), .6), ((-.3, .72, .47), .45), ((.7, -.05, .47), .4))]

reset()
ship([P(f.__name__, f) for f in (fushimiInari, kinkakuji, kiyomizudera, kyotoTower, toji, bambooGrove, nijoCastle)], sys.argv[-1] + '/cities/kyoto.glb')
