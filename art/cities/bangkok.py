"""Bangkok's landmarks. Names match `part` in src/city-packs/data/bangkok/landmarks.json."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from city import *
STONE = '#d9d3c6'; CREAM = '#f6f1e6'; TILE = '#e2622a'; GREEN = '#1f7a50'; RED = '#c8402f'; TEAK = '#9c2f22'
GOLD = lambda: mat('#e8b530', .25); lit = lambda c='#ffe3a3', e=.3: mat(c, .2, emit=e)
def flat(s, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), top=1):
    """A sharp 12-triangle box (kit.box is 108). loc is the centre of the base; top narrows the upper face."""
    w, d, h = s[0] / 2, s[1] / 2, s[2]; v = [(x * w * k, y * d * k, z * h) for z, k in ((0, 1), (1, top)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return add(mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), m, parent, loc, rot, smooth=False)
def leafy(parent, loc, s=1, c='#2f8f5b'): g = group('t', loc, scale=s, parent=parent); cyl(.05, .4, '#7a4e2c', g, n=6); lathe([(.06, .3), (.3, .48), (.36, .75), (.26, 1.0), (.06, 1.12)], c, g, n=8, smooth=False)
def post(r, h, m, parent, loc=(0, 0, 0), n=5): return lathe([(r, 0), (r, h)], m, parent, loc, n=n, smooth=False)
def gable(w, d, h, m, parent, loc=(0, 0, 0), k=.3, e=.3):
    """A roof with its gable ends at -Y and +Y; k and e set where the slope bends (k=.25, e=.5 is straight)."""
    P = [(-w / 2, 0), (-w * k, h * e), (0, h), (w * k, h * e), (w / 2, 0)]; v = [(x, -d / 2, z) for x, z in P] + [(x, d / 2, z) for x, z in P]
    add(mesh(v, [(0, 4, 3, 2, 1), (5, 6, 7, 8, 9), (0, 5, 9, 4)] + [(i, i + 1, i + 6, i + 5) for i in range(4)]), m, parent, loc, smooth=False); return P
def thaiRoof(w, d, h, parent, loc=(0, 0, 0), c=TILE, trim=GREEN, horn=None):
    """Steep Thai roof: coloured tiles, a border along each gable, a gold pediment and a horn (chofa) at each end of the ridge."""
    g = group('r', loc, parent=parent); P = gable(w, d, h, mat(c, .7), g)
    for s in (-1, 1):
        y = s * (d / 2 + .02); tube([(x * 1.04, y, z) for x, z in P], .03, trim, g, smooth=False)
        add(mesh([(-w * .24, y - s * .012, h * .34), (w * .24, y - s * .012, h * .34), (0, y - s * .012, h * .86)], [(0, 1, 2) if s < 0 else (2, 1, 0)]), GOLD(), g, smooth=False)
        lathe([(.03, 0), (.004, .26)], horn or GOLD(), g, (0, y, h - .02), (s * -28, 0, 0), n=5, smooth=False)
    return g
def tiers(w, d, h, parent, loc=(0, 0, 0), n=3, **k):
    """Telescoped roofs, each shorter, narrower and higher than the one under it."""
    g = group('tr', loc, parent=parent)
    for i in range(n): t = i / max(1, n - 1); thaiRoof(w * (1 - .32 * t), d * (1 - .4 * t), h * (.62 + .38 * t), g, (0, 0, h * .38 * t), **k)
    return g
def chedi(r, h, parent, loc, m=None, n=14):
    """Bell-shaped stupa with a long ringed spire."""
    lathe([(r, 0), (r, h * .05), (r * .86, h * .05), (r * .86, h * .1), (r * .72, h * .12), (r * .78, h * .2), (r * .7, h * .32), (r * .46, h * .42), (r * .28, h * .45), (r * .34, h * .47), (r * .34, h * .52), (r * .24, h * .55), (r * .2, h * .62), (r * .03, h)], m or GOLD(), parent, loc, n=n)

def watArun(g):
    """The Temple of Dawn: a tall stepped porcelain prang with four small ones at the corners."""
    flat((2.1, 2.1, .03), STONE, g); B = '#f2efe8'; C = ('#7fb8a0', '#e8a23c', '#c8402f', '#4f8fc4')
    def prang(loc, k, n, T):
        R = [.34 - .3 * (i / T) ** 2.1 for i in range(T + 1)]; pr = [(.84, 0), (.84, .12), (.72, .12), (.72, .3), (.6, .3), (.6, .52), (.5, .52), (.46, .85), (.4, .9)]; rings = [(.845, .07), (.725, .25), (.605, .46)]
        for i in range(T): z = .9 + i * 2.16 / T; pr += [(R[i] + .035, z), (R[i] + .035, z + .07), (R[i], z + .1), (R[i + 1] + .012, z + 2.16 / T)]; rings.append((R[i] + .04, z + .01))
        pr += [(.05, 3.12), (.02, 3.2)]; lathe([(r * k, z * k) for r, z in pr], B, g, loc, n=n)
        for i, (r, z) in enumerate(rings): lathe([(r * k, z * k), (r * k, (z + .05) * k)], C[i % 4], g, loc, n=n, caps=False)
    prang((0, 0, .03), 1, 12, 6)
    for a in range(4): add(mesh([(-.11, -.9, 0), (.11, -.9, 0), (.11, -.5, .62), (-.11, -.5, .62), (-.11, -.5, 0), (.11, -.5, 0)], [(0, 1, 2, 3), (1, 5, 2), (0, 3, 4)]), '#cfc8ba', g, (0, 0, .03), (0, 0, a * 90), smooth=False)
    post(.016, .3, GOLD(), g, (0, 0, 3.2)); [tube([(x, 0, 3.36), (x * 1.6, 0, 3.52)], .012, GOLD(), g, smooth=False) for x in (-.04, .04)]
    for x in (-.76, .76):
        for y in (-.76, .76): prang((x, y, .03), .36, 6, 3)
def grandPalace(g):
    """Wat Phra Kaew in the Grand Palace: the golden chedi, the spired library and the Emerald Buddha's hall with its stacked roofs."""
    flat((2.3, 1.9, .03), STONE, g); chedi(.43, 2.0, g, (-.72, .38, .03))
    m = group('m', (-.05, .6, .03), parent=g); flat((.62, .62, .1), CREAM, m); flat((.46, .46, .52), GREEN, m, (0, 0, .1)); [post(.035, .52, GOLD(), m, (x, y, .1)) for x in (-.25, .25) for y in (-.25, .25)]
    for i in range(6): w = .62 - i * .09; flat((w, w, .13), GOLD(), m, (0, 0, .62 + i * .13), top=.8)
    lathe([(.07, 1.4), (.012, 2.25)], GOLD(), m, n=6, smooth=False)
    h = group('h', (.58, -.1, .03), parent=g); flat((.98, 1.5, .1), CREAM, h); flat((.7, 1.2, .56), '#f6f1e6', h, (0, 0, .1)); flat((.72, 1.22, .08), GOLD(), h, (0, 0, .58))
    for y in (-.56, -.28, 0, .28, .56):
        for x in (-.42, .42): post(.032, .56, GOLD(), h, (x, y, .1))
    flat((.2, .02, .38), RED, h, (0, -.61, .1)); [flat((.1, .02, .26), lit(), h, (x, -.61, .22)) for x in (-.22, .22)]; tiers(1.08, 1.6, .72, h, (0, 0, .66))
    for x, c in ((-.22, '#1f7a50'), (.9, '#4f8fc4')): y = -.78; s = group('y', (x, y, .03), parent=g); flat((.16, .14, .1), CREAM, s); lathe([(.07, .1), (.09, .3), (.07, .42), (.03, .46), (.06, .52), (.05, .6), (.012, .82)], c, s, n=6, smooth=False)
def watPho(g):
    """The Reclining Buddha: a long golden figure, head on its pillows, in front of its hall."""
    flat((2.25, 1.55, .03), STONE, g); flat((2.05, .46, 1.1), CREAM, g, (0, .48, .03)); [post(.04, 1.1, RED, g, (x, .22, .03), 6) for x in (-.95, -.57, -.19, .19, .57, .95)]
    r = group('r', (0, .44, 1.13), (0, 0, 90), parent=g); tiers(.9, 2.25, .62, r, n=2)
    y = -.3; flat((2.0, .5, .14), CREAM, g, (0, y, .03)); flat((2.04, .54, .03), GOLD(), g, (0, y, .17))
    b = lathe([(.1, 0), (.25, .05), (.28, .3), (.21, .6), (.21, .9), (.15, 1.26), (.1, 1.4)], GOLD(), g, (-.6, y, .48), (0, 90, 0), n=12); b.scale = (1, .72, 1)
    for x, z, c in ((-.84, .2, '#1f7fd6'), (-.8, .36, '#4fb4f5')): flat((.3, .34, .17), mat(c, .2), g, (x, y, z))
    ball(.2, GOLD(), g, (-.8, y, .73), (1, .9, 1)); lathe([(.08, 0), (.05, .06), (.012, .14)], GOLD(), g, (-.9, y, .88), (0, -40, 0), n=6, smooth=False)
    tube([(-.5, y - .14, .7), (-.1, y - .16, .66), (.22, y - .14, .6)], .06, mat('#d9a015', .25), g, smooth=False); flat((.12, .3, .46), GOLD(), g, (.9, y, .2)); flat((.012, .24, .38), '#f7f9ff', g, (.966, y, .24))
    for x, c in ((-1.0, '#4f8fc4'), (1.0, '#e8a23c')): chedi(.11, .8, g, (x, -.62, .03), mat(c, .5), 8)
def mahanakhon(g):
    """King Power Mahanakhon: a glass tower with a ribbon of pixels cut out of it, winding to the top."""
    rnd = random.Random(7); box((1.3, 1.2, .25), '#e6e9ee', g, r=.03); flat((1.1, .02, .12), lit(), g, (0, -.605, .06)); c = .22; H = .205; N = 20
    flat((.5, .5, N * H - .1), mat('#4a6f9a', .2), g, (0, 0, .25)); ring = [(i, 0) for i in range(4)] + [(3, j) for j in range(1, 4)] + [(i, 3) for i in (2, 1, 0)] + [(0, j) for j in (2, 1)]
    for L in range(N):
        s = (2.5 + L * .62) % 12; z = .25 + L * H; G = mat(('#9cc4e4', '#a9cdea')[L % 2], .12)
        for k, (i, j) in enumerate(ring):
            x, y = (i - 1.5) * c, (j - 1.5) * c; d = abs(k - s); d = min(d, 12 - d); cut = d < .95 or (d < 1.9 and rnd.random() < .7) or (L >= N - 3 and rnd.random() < .3 + .15 * (L - N + 3))
            if not cut: flat((c, c, H), G, g, (x, y, z))
            elif d >= .6 and rnd.random() < .75: flat((.15, .15, H), mat('#eef6ff', .2), g, (x * .8, y * .8, z))
    flat((.3, .3, .06), W, g, (0, 0, .25 + N * H - .1))
def giantSwing(g):
    """Sao Chingcha: two towering red teak pillars leaning together under a carved crossbar."""
    lathe([(.72, 0), (.72, .06), (.6, .06), (.6, .12), (.56, .12)], STONE, g, n=8, smooth=False); T = 3.3
    for s in (-1, 1):
        lathe([(.1, 0), (.1, .1), (.075, .14), (.055, T - .1)], RED, g, (s * .52, 0, .1), (0, -s * 3.2, 0), n=10); cyl(.13, .14, CREAM, g, (s * .52, 0, .1), n=8)
        for y in (-.2, .2): lathe([(.06, 0), (.045, 1.05), (.07, 1.08), (.02, 1.2)], RED, g, (s * .55, y, .1), n=8); cyl(.085, .1, CREAM, g, (s * .55, y, .1), n=8)
        tube([(s * .53, -.2, 1.0), (s * .53, .2, 1.0)], .028, RED, g, smooth=False); tube([(s * .37, 0, T + .22), (s * .56, 0, T + .3), (s * .7, 0, T + .5)], .03, RED, g, smooth=False)
    box((1.0, .1, .1), RED, g, (0, 0, T - .42), r=.02); box((.92, .1, .12), RED, g, (0, 0, T - .08), r=.02); flat((.62, .05, .26), '#a62c22', g, (0, 0, T - .33)); flat((.5, .07, .1), GOLD(), g, (0, 0, T - .25))
    tube([(-.56, 0, T + .16), (0, 0, T + .3), (.56, 0, T + .16)], .055, RED, g); lathe([(.05, 0), (.07, .08), (.012, .32)], GOLD(), g, (0, 0, T + .28), n=6, smooth=False)
def goldenMount(g):
    """Wat Saket: a green hill ringed by a white stair, a white terrace on top and the golden chedi above the city."""
    lathe([(1.08, 0), (1.02, .28), (.88, .6), (.7, .86), (.6, .95)], '#3f9a63', g, n=14, smooth=False); lathe([(1.1, 0), (1.1, .13)], W, g, n=14, smooth=False, caps=False)
    R = lambda t: 1.1 - .44 * t; tube([(R(t) * math.sin(a), -R(t) * math.cos(a), .1 + .86 * t) for t, a in [(i / 18, 2 * math.pi * 1.3 * i / 18) for i in range(19)]], .04, W, g, smooth=False)
    lathe([(.64, .92), (.64, 1.3), (.69, 1.3), (.69, 1.38), (.6, 1.38), (.6, 1.32)], W, g, n=14); lathe([(.645, 1.04), (.645, 1.16)], lit(), g, n=14, caps=False)
    cyl(.4, .28, CREAM, g, (0, 0, 1.32), n=12); lathe([(.46, 1.6), (.3, 1.72), (.26, 1.74)], RED, g, n=12, smooth=False); chedi(.27, 1.2, g, (0, 0, 1.72))
    for a, t, s, c in ((.6, .12, .6, '#2f8f5b'), (2.0, .3, .55, '#1f7a50'), (3.3, .1, .65, '#2f8f5b'), (4.4, .38, .5, '#1f7a50'), (5.5, .2, .6, '#2f8f5b')): r = 1.0 - .42 * t; leafy(g, (r * math.sin(a), -r * math.cos(a), .9 * t), s, c)
def chatuchak(g):
    """The weekend market: rows of stalls under coloured awnings round the clock tower."""
    flat((2.2, 2.1, .03), '#cfc8ba', g); C = ('#e0452b', '#1f7fd6', '#ffd23f', '#0f9d76', '#ef2f86', '#ff7a3c'); n = 0
    for y in (-.78, -.3, .32, .8):
        for x in (-.72, 0, .72):
            if abs(x) < .1 and abs(y) < .5: continue
            s = group('s', (x, y, .03), (0, 0, 90), parent=g); flat((.26, .66, .24), '#c98b52', s); [flat((.02, .02, .3), W, s, (u, v, .2)) for u in (-.15, .15) for v in (-.31, .31)]
            gable(.44, .7, .16, mat(C[n % 6], .7), s, (0, 0, .5), .25, .5); [flat((.09, .09, .08), C[(n + i + 2) % 6], s, (-.06, -.2 + i * .2, .24)) for i in range(2)]; n += 1
    t = group('t', (0, 0, .03), parent=g); flat((.5, .5, .08), STONE, t); flat((.3, .3, 1.5), CREAM, t, (0, 0, .08), top=.9); flat((.36, .36, .42), W, t, (0, 0, 1.55)); flat((.4, .4, .05), '#8a5a33', t, (0, 0, 1.52)); flat((.4, .4, .05), '#8a5a33', t, (0, 0, 1.96))
    for a in range(4): f = group('f', rot=(0, 0, a * 90), parent=t); post(.14, .02, INK, f, (0, -.175, 1.76), 10).rotation_euler.x = math.pi / 2; post(.115, .02, W, f, (0, -.182, 1.76), 10).rotation_euler.x = math.pi / 2; flat((.02, .012, .1), INK, f, (0, -.205, 1.76)); flat((.075, .012, .02), INK, f, (.03, -.205, 1.75))
    lathe([(.3, 2.0), (.1, 2.32), (.02, 2.36)], '#0f9d76', t, rot=(0, 0, 45), n=4, smooth=False); cyl(.014, .22, GOLD(), t, (0, 0, 2.34), n=6); [leafy(g, p, .5) for p in ((-1.0, .0, .03), (1.0, .02, .03))]
def jimThompson(g):
    """The Jim Thompson House: red teak houses on stilts with steep roofs, in a tropical garden."""
    flat((2.25, 2.0, .03), '#8ccf86', g); D = '#5a1f18'; flat((.7, .5, .012), mat('#4fb4f5', .2), g, (-.7, -.68, .03))
    def house(w, d, loc, rot):
        s = group('h', loc, (0, 0, rot), parent=g); [post(.04, .42, '#6b3a22', s, (x * (w / 2 - .08), y * (d / 2 - .08), 0)) for x in (-1, 1) for y in (-1, -.33, .33, 1)]
        flat((w + .12, d + .12, .06), '#6b3a22', s, (0, 0, .42)); flat((w, d, .58), TEAK, s, (0, 0, .48), top=.93); flat((w * .96, d * .96, .04), D, s, (0, 0, 1.05))
        thaiRoof(w + .24, d + .3, .7, s, (0, 0, 1.08), '#b5533c', D, mat(D, .6)); return s
    a = house(.72, 1.5, (-.1, -.05, .03), 90); [flat((.02, .16, .26), lit(), a, (-.352, v, .68)) for v in (-.5, -.17, .17, .5)]; [flat((.02, .03, .56), D, a, (-.352, v, .49)) for v in (-.67, -.335, 0, .335, .67)]
    b = house(.62, .8, (.68, .52, .03), 0); [flat((.14, .02, .24), lit(), b, (u, -.385, .68)) for u in (-.15, .15)]
    add(mesh([(-.14, -.86, .03), (.14, -.86, .03), (.14, -.44, .5), (-.14, -.44, .5), (-.14, -.44, .03), (.14, -.44, .03)], [(0, 1, 2, 3), (1, 5, 2), (0, 3, 4)]), '#6b3a22', g, (.3, 0, 0), smooth=False)
    for p, s, c in (((-.95, .6, .03), .95, '#1f7a50'), ((-.55, .8, .03), .7, '#2f8f5b'), ((.95, -.6, .03), .8, '#2f8f5b'), ((.7, -.82, .03), .5, '#1f7a50'), ((-1.0, -.2, .03), .55, '#2f8f5b'), ((1.0, -.1, .03), .5, '#1f7a50')): leafy(g, p, s, c)
    [lathe([(.02, 0), (.08, .05), (.02, .1)], '#ef2f86', g, (x, y, .04), n=6, smooth=False) for x, y in ((-.55, -.6), (-.82, -.78))]

reset()
ship([P(f.__name__, f) for f in (watArun, grandPalace, watPho, mahanakhon, giantSwing, goldenMount, chatuchak, jimThompson)], sys.argv[-1] + '/cities/bangkok.glb')
