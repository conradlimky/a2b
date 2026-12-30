"""The mini city's buildings. The app places one of these at each stop, by what kind of place it is."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
METAL = lambda: mat('#d8dade', .28, 1); INK = '#14163a'; W = '#ffffff'
SNOW = '#f7f9ff'
def peak(r, h, parent, loc, c='#8d8fb5', seed=1, snow=.45, n=14):
    """Faceted granite with snow on the upper part."""
    rnd = random.Random(seed); g = group('peak', loc, parent=parent); L = 7; v = []; ph = [rnd.random() * 6.3 for _ in range(3)]
    for j in range(L):
        t = j / L
        for i in range(n):
            a = 2 * math.pi * (i + .5 * (j % 2)) / n; k = r * (1 - t) ** 1.15 * (1 + .2 * math.sin(3 * a + ph[0]) + .1 * math.sin(5 * a + ph[1]) + rnd.uniform(-.09, .09)); v.append((k * math.cos(a), k * math.sin(a) * .85, h * t + (rnd.uniform(-.04, .04) * h if j else 0)))
    v.append((0, 0, h)); f = []
    for j in range(L - 1):
        for i in range(n): a, b, c_, d = j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i; f += [(a, b, d), (b, c_, d)]
    f += [((L-1)*n+i, (L-1)*n+(i+1)%n, L*n) for i in range(n)]; me = mesh(v, f); o = add(me, mat(c, .9), g, smooth=False); me.materials.append(mat(SNOW, .8))
    for p in me.polygons: p.material_index = int(p.center.z > h * (snow + .13 * math.sin(p.center.x * 9 / r + ph[2])))
    return g
def tree(parent, loc, s=1, snow=True, c='#2f8f5b'):
    g = group('tr', loc, scale=s, parent=parent); cyl(.05, .25, '#7a4e2c', g, n=8)
    for i, (r, z) in enumerate(((.3, .18), (.23, .42), (.15, .64))): lathe([(r, z), (.01, z + .36)], c, g, n=9, smooth=False); snow and lathe([(r * .55, z + .17), (.012, z + .375)], SNOW, g, n=9, smooth=False)
def bush(parent, loc, c, s=1): g = group('b', loc, scale=s, parent=parent); cyl(.05, .35, '#7a4e2c', g, n=8); [ball(r, c, g, p) for r, p in ((.24, (0, 0, .5)), (.18, (.18, .03, .42)), (.17, (-.17, -.05, .44)))]
def roof(w, d, h, c, parent, loc, flare=.18, trim='#d94f3d', snow=False):
    """Hipped tile roof with lifted corners."""
    N = 24; v = []; 
    for j in range(N + 1):
        for i in range(N + 1):
            x, y = i / N * 2 - 1, j / N * 2 - 1; k = max(max(0, (abs(x) * w - (w - d) * .8) / (w - (w - d) * .8)), abs(y)); v.append((x * w / 2, y * d / 2, h * (1 - k) ** 1.35 + flare * (abs(x) * abs(y)) ** 3))
    o = add(mesh(v, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(N) for i in range(N)]), mat(c, .7), parent, loc); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .07; s.offset = -1; box((max(.2, (w - d) * .85), .1, .09), '#e9edf5', parent, (loc[0], loc[1], loc[2] + h - .03), r=.03); return o
def palace(parent, loc, s=1, rot=0):
    g = group('pal', loc, (0, 0, rot), s, parent); box((3.4, 2.2, .18), '#d9d3c6', g); box((3.0, 1.8, .16), '#e6e1d6', g, (0, 0, .18)); box((2.3, 1.15, .75), '#c8402f', g, (0, 0, .34), r=.02)
    for x in (-1.2, -.72, -.24, .24, .72, 1.2):
        for y in (-.62, .62): cyl(.055, .8, '#a62c22', g, (x, y, .34), n=16)
    for x in (-.96, -.48, 0, .48, .96): box((.32, .03, .5), '#2e9a78', g, (x, -.585, .42), r=.01)
    box((2.75, 1.5, .1), '#2e9a78', g, (0, 0, 1.12), r=.02); roof(3.5, 2.2, .55, '#4a5a78', g, (0, 0, 1.24)); box((1.7, .75, .38), '#c8402f', g, (0, 0, 1.6), r=.02); box((1.95, .95, .08), '#2e9a78', g, (0, 0, 1.96), r=.02); roof(2.6, 1.55, .6, '#4a5a78', g, (0, 0, 2.05)); return g
def hanok(parent, loc, s=1, rot=0):
    g = group('han', loc, (0, 0, rot), s, parent); box((1.2, .8, .1), '#cfc8ba', g); box((1.0, .62, .4), '#f3ead8', g, (0, 0, .1), r=.01)
    for x in (-.5, -.17, .17, .5): box((.06, .66, .42), '#8a5a33', g, (x, 0, .1), r=.01)
    roof(1.45, 1.05, .36, '#3d4660', g, (0, 0, .54), .1)
def windows(w, d, h, parent, loc, c, fl, cols, gap=.12):
    v, f = [], []; ww, hh = (w - gap) / cols - gap, (h - .2) / fl - .09
    for s in (-1, 1):
        for i in range(cols):
            for j in range(fl): x = -w/2 + gap + i * (ww + gap); z = .16 + j * (hh + .09); y = s * (d/2 + .004); k = len(v); v += [(x, y, z), (x+ww, y, z), (x+ww, y, z+hh), (x, y, z+hh)]; f.append((k, k+1, k+2, k+3) if s < 0 else (k+3, k+2, k+1, k))
    add(mesh(v, f), mat(c, .2, emit=.15), parent, loc, smooth=False)
def flats(parent, loc, h, num=None, c='#f2efe8', s=1, rot=0, w=1.3, d=.55, fl=9, cols=6, win='#6f8fc4'):
    g = group('fl', loc, (0, 0, rot), s, parent); box((w, d, h), c, g, r=.03); windows(w, d, h, g, (0, 0, 0), win, fl, cols); box((w * .3, d * .7, .16), c, g, (.1, 0, h)); box((w * 1.0, d * 1.0, .05), SNOW, g, (0, 0, h - .01), r=.02); return g
def namsan(parent, loc, s=1):
    g = group('nam', loc, scale=s, parent=parent); peak(1.9, 1.5, g, (0, 0, 0), '#3f9a63', 4, .72, 16); cyl(.13, 1.5, '#f4f2ee', g, (0, 0, 1.35), n=24); lathe([(.16, 2.6), (.42, 2.78), (.44, 2.95), (.4, 3.0), (.4, 3.12), (.3, 3.22), (.14, 3.26)], '#f4f2ee', g, n=40); cyl(.42, .1, mat('#3a6fd1', .2, emit=.4), g, (0, 0, 2.86), n=40); cyl(.05, .6, '#f4f2ee', g, (0, 0, 3.25), n=12); cyl(.055, .3, '#e0452b', g, (0, 0, 3.8), n=12); cyl(.02, .5, '#e0452b', g, (0, 0, 4.05), n=8); return g
def lotte(parent, loc, s=1):
    g = group('lt', loc, scale=s, parent=parent); lathe([(.55, 0), (.52, 1.2), (.44, 2.8), (.3, 4.4), (.2, 5.2)], mat('#a8cbe8', .12, .3), g, n=12, smooth=False)
    for sx in (-1, 1): lathe([(.2, 5.15), (.02, 5.9)], mat('#dcecf8', .2, .2), g, (sx * .06, 0, 0), n=4, smooth=False)
    for z in [i * .38 + .2 for i in range(13)]: r = .56 - .36 * (z / 5.2) ** 1.4; lathe([(r + .012, z), (r + .012, z + .03)], '#ffffff', g, n=12, smooth=False, caps=False)
    return g
def torii(parent, loc, s=1, rot=0): g = group('to', loc, (0, 0, rot), s, parent); C = '#e0452b'; [cyl(.12, 1.9, C, g, (x, 0, 0), n=20) for x in (-.75, .75)]; box((1.9, .16, .16), C, g, (0, 0, 1.35), r=.02); tube([(-1.25, 0, 2.06), (0, 0, 1.94), (1.25, 0, 2.06)], .13, C, g); tube([(-1.32, 0, 2.2), (0, 0, 2.08), (1.32, 0, 2.2)], .1, '#20222e', g)
def pagoda(parent, loc, s=1):
    g = group('pg', loc, scale=s, parent=parent); box((1.5, 1.5, .2), '#d9d3c6', g)
    for i in range(4): w = 1.05 - i * .14; z = .2 + i * .78; box((w, w, .5), '#f3ead8', g, (0, 0, z), r=.02); box((w + .08, w + .08, .08), '#c8402f', g, (0, 0, z + .4), r=.01); roof(w + .85, w + .84, .34, '#4a3550', g, (0, 0, z + .5), .14)
    cyl(.05, .9, '#d9a81e', g, (0, 0, 3.6), n=12)
def tokyo(parent, loc, s=1):
    g = group('tk', loc, scale=s, parent=parent); O = '#ff5a2a'; P = lambda t: .95 * (1 - t) ** 1.7 + .07
    for sx in (-1, 1):
        for sy in (-1, 1): tube([(sx * P(t), sy * P(t), 4.2 * t) for t in [i / 10 for i in range(11)]], .065, O, g)
    for t in (.12, .24, .36, .48, .6, .72, .84): k = P(t); tube([(k, k, 4.2*t), (-k, k, 4.2*t), (-k, -k, 4.2*t), (k, -k, 4.2*t)], .04, O if t != .48 else '#ffffff', g, smooth=False, closed=True)
    box((.8, .8, .28), '#ffffff', g, (0, 0, 1.6), r=.04); box((.36, .36, .2), '#ffffff', g, (0, 0, 3.1), r=.03); cyl(.045, 1.0, '#ffffff', g, (0, 0, 4.1), n=10)
def plane(parent, loc, rot=(0,0,0), s=1):
    g = group('pl', loc, rot, s, parent); W = mat('#ffffff', .3, coat=.5); o = lathe([(.02, 0), (.2, .12), (.34, .5), (.36, 1.0), (.36, 2.6), (.24, 3.4), (.05, 3.9)], W, g, (0, -1.9, 0), (-90, 0, 0)); P = mat('#ef2f86', .4)
    for s_ in (-1, 1): add(mesh([(s_*.3, -.5, -.05), (s_*.3, .5, -.05), (s_*2.1, 1.1, .1), (s_*2.1, .75, .1)], [(0, 1, 2, 3) if s_ > 0 else (3, 2, 1, 0)]), W, g, smooth=False).modifiers.new('s', 'SOLIDIFY').thickness = .09; add(mesh([(s_*.15, 1.4, .08), (s_*.15, 1.85, .08), (s_*.85, 2.05, .15), (s_*.85, 1.8, .15)], [(0, 1, 2, 3) if s_ > 0 else (3, 2, 1, 0)]), P, g, smooth=False).modifiers.new('s', 'SOLIDIFY').thickness = .07; cyl(.15, .5, P, g, (s_ * .95, .1, -.12), (-90, 0, 0), n=20)
    add(mesh([(0, 1.1, .3), (0, 1.9, .15), (0, 2.1, 1.05), (0, 1.8, 1.05)], [(0, 1, 2, 3)]), P, g, smooth=False).modifiers.new('s', 'SOLIDIFY').thickness = .08; add(mesh([(-.2, -1.62, .22), (.2, -1.62, .22), (.18, -1.36, .33), (-.18, -1.36, .33)], [(0, 1, 2, 3)]), mat('#14163a', .1), g, smooth=False).modifiers.new('s', 'SOLIDIFY').thickness = .05; return g
def wheel(parent, loc, s=1, rot=0):
    g = group('fw', loc, (0, 0, rot), s, parent); C = ['#ef2f86', '#ffd23f', '#1f7fd6', '#0f9d76', '#ff7a3c', '#a63aa8', '#27a4e8', '#e0452b']
    for y in (-.16, .16): tube([(1.3*math.cos(a), y, 1.75 + 1.3*math.sin(a)) for a in [2*math.pi*i/40 for i in range(40)]], .05, '#ffffff', g, closed=True); [tube([(0, y, 1.75), (x, y * 1.8, 0)], .07, '#ffffff', g, smooth=False) for x in (-.7, .7)]
    for i in range(8): a = 2*math.pi*i/8; x, z = 1.3*math.cos(a), 1.75 + 1.3*math.sin(a); tube([(0, 0, 1.75), (x, 0, z)], .025, '#ffffff', g, smooth=False); box((.34, .3, .34), C[i], g, (x, 0, z - .36), r=.08)
    return g
def tent(parent, loc, s=1, c='#e0452b', rot=0):
    g = group('tn', loc, (0, 0, rot), s, parent); box((1.4, .7, .5), '#c98b52', g, (0, 0, 0), r=.03); [cyl(.04, 1.35, '#ffffff', g, (x, y, 0), n=10) for x in (-.7, .7) for y in (-.4, .4)]
    for i in range(6): x = -.75 + i * .25; add(mesh([(x, -.62, 1.2), (x+.25, -.62, 1.2), (x+.25, 0, 1.6), (x, 0, 1.6), (x+.25, .55, 1.25), (x, .55, 1.25)], [(0, 1, 2, 3), (3, 2, 4, 5)]), mat('#ffffff' if i % 2 else c, .7), g, smooth=False).modifiers.new('s', 'SOLIDIFY').thickness = .05
    for x in (-.45, -.1, .25, .5): ball(.11, ['#ffd23f', '#ff7a3c', '#0f9d76'][int(abs(x * 10)) % 3], g, (x, -.12, .55))
    return g
def campus(parent, loc, s=1, rot=0):
    g = group('cp', loc, (0, 0, rot), s, parent); box((2.0, .9, 1.0), '#c9704a', g, r=.03); windows(2.0, .9, 1.0, g, (0, 0, 0), '#ffe3a3', 2, 7); box((.7, 1.05, 1.35), '#f3ead8', g, r=.03); box((.26, .05, .5), '#14163a', g, (0, -.54, 0), r=.01); cyl(.18, .05, '#ffffff', g, (0, -.53, 1.05), (90, 0, 0)); roof(.95, 1.25, .45, '#4a5a78', g, (0, 0, 1.36), 0); box((2.05, .95, .06), SNOW, g, (0, 0, .98), r=.02)
def slope(parent, loc, s=1):
    g = group('sl', loc, scale=s, parent=parent); peak(1.5, 1.9, g, (.2, .4, 0), '#9fb0dd', 9, .02, 16); [tree(g, (x, y, 0), .7) for x, y in ((-1.1, -.2), (1.4, -.3))]
    for x in (-.35, .1): cyl(.03, 1.1, METAL(), g, (x, -.95, 0), n=8); box((.1, .05, 1.3), '#ef2f86', g, (x + .1, -.95, 0), (0, 0, 0), r=.02)

def block(g, w, d, h, c, awn, door='#14163a', fl=1):
    """A small street building: walls, awning, door and window."""
    box((w, d, h), c, g, r=.04); box((w + .08, d + .08, .1), W, g, (0, 0, h - .02), r=.03); box((.3, .04, .52), door, g, (w * .28, -d / 2 - .01, 0), r=.01); box((w * .48, .04, .4), mat('#ffe3a3', .2, emit=.3), g, (-w * .16, -d / 2 - .01, .16), r=.01)
    for i in range(6): x = -w / 2 + (i + .5) * w / 6; add(mesh([(x - w / 12, -d / 2 - .34, .62), (x + w / 12, -d / 2 - .34, .62), (x + w / 12, -d / 2, .82), (x - w / 12, -d / 2, .82)], [(0, 1, 2, 3)]), mat(W if i % 2 else awn, .7), g, smooth=False).modifiers.new('s', 'SOLIDIFY').thickness = .04
def cafe(g):
    block(g, 1.3, .9, 1.1, '#fff3cf', '#8c5a4a'); c = group('c', (0, 0, 1.18), parent=g); cyl(.46, .06, W, c); lathe([(.2, .06), (.32, .16), (.38, .5), (.4, .56), (.35, .56), (.32, .46), (.02, .44)], mat(W, .3), c); cyl(.33, .02, '#6b3f28', c, (0, 0, .47)); tube([(.36, 0, .46), (.58, 0, .44), (.56, 0, .22), (.32, 0, .2)], .05, mat(W, .3), c); tube([(-.08, 0, .62), (-.16, 0, .78), (-.02, 0, .9), (-.1, 0, 1.06)], .035, W, c); tube([(.1, 0, .62), (.02, 0, .76), (.16, 0, .88), (.08, 0, 1.0)], .035, W, c)
def eatery(g):
    block(g, 1.4, .95, 1.1, '#ffb59a', '#e0452b'); c = group('c', (0, 0, 1.18), parent=g); lathe([(.24, 0), (.26, .06), (.5, .26), (.6, .5), (.55, .5), (.44, .3), (.02, .28)], mat('#e0452b', .3), c); cyl(.53, .04, '#ffd98a', c, (0, 0, .4)); [ball(.13, q, c, (x, y, .46), (1, 1, .6)) for q, x, y in ((W, -.18, .08), ('#27b38a', .16, .16), ('#ff7a3c', .08, -.2))]; [tube([(-.1 + i * .16, -.3, .5), (.5 + i * .12, .4, 1.15)], .03, '#7a4e2c', c, smooth=False) for i in range(2)]
def shop(g):
    block(g, 1.4, 1.0, 1.25, '#bfe9e2', '#0f9d88'); c = group('c', (0, 0, 1.33), (0, 0, -8), parent=g); box((.7, .4, .72), '#ef2f86', c, r=.02); [tube([(-.17, y, .7), (-.14, y, .98), (.14, y, .98), (.17, y, .7)], .03, INK, c) for y in (-.12, .12)]; cyl(.17, .03, W, c, (0, -.2, .36), (90, 0, 0))
def club(g):
    box((1.5, 1.05, 1.25), '#3b2f86', g, r=.04); [box((.1, .05, 1.0), mat(c, .2, emit=1), g, (x, -.54, .12), r=.01) for x, c in ((-.6, '#ef2f86'), (-.4, '#4fb4f5'), (.6, '#ffd23f'), (.4, '#ef2f86'))]; box((.44, .05, .7), INK, g, (0, -.53, 0), r=.01); cyl(.05, .3, METAL(), g, (0, 0, 1.24)); b = ball(.42, mat('#cfd6ee', .2, 1), g, (0, 0, 1.86)); [tube([(.43 * math.cos(a) * math.cos(t), .43 * math.sin(a) * math.cos(t), 1.86 + .43 * math.sin(t)) for a in [2 * math.pi * i / 18 for i in range(18)]], .012, mat('#ef2f86', .3), g, closed=True, smooth=False) for t in (-.7, -.25, .25, .7)]
def hall(g):
    cyl(1.0, .2, '#d9d3c6', g, n=32); cyl(.88, .62, '#f6f1e6', g, (0, 0, .2), n=32); [cyl(.055, .62, W, g, (.93 * math.cos(a), .93 * math.sin(a), .2), n=8) for a in [2 * math.pi * i / 18 for i in range(18)]]; lathe([(.98, 0), (.92, .14), (.68, .42), (.34, .6), (.02, .66)], mat('#a63aa8', .4), g, (0, 0, .82), n=28); cyl(.03, .5, METAL(), g, (0, 0, 1.45), n=8); box((.4, .03, .22), '#ffd23f', g, (.2, 0, 1.72), r=.004)
def hotel(g):
    flats(g, (0, 0, 0), 1.9, c='#ffd9e6', w=1.25, d=.75, fl=6, cols=5, win='#ffe3a3'); box((1.4, .5, .1), '#ef2f86', g, (0, -.5, .5), r=.03); s = group('s', (0, 0, 2.02), parent=g); box((1.0, .5, .16), W, s, r=.05); box((.7, .5, .12), '#ef2f86', s, (.15, 0, .13), r=.05); box((.26, .4, .12), W, s, (-.34, 0, .14), r=.05); box((.08, .54, .46), '#7a4e2c', s, (-.52, 0, 0), r=.02)
def airport(g):
    box((3.2, .9, .5), '#dfe6f5', g, r=.05); windows(3.2, .9, .5, g, (0, 0, 0), '#4fb4f5', 1, 11); cyl(.16, 1.5, W, g, (1.1, .1, .4), n=16); lathe([(.2, 0), (.42, .18), (.42, .44), (.3, .54)], mat('#4fb4f5', .2), g, (1.1, .1, 1.85), n=12); box((3.4, 1.0, .02), '#5b6078', g, (0, -1.3, 0), r=.004); [box((.3, .06, .02), W, g, (-1.3 + i * .65, -1.3, .012), r=.002) for i in range(5)]; plane(g, (-.3, -1.25, .36), (0, 0, -90), .52)
def station(g):
    box((2.1, .8, .16), '#cfc8ba', g); box((1.3, .55, .8), '#f3ead8', g, (0, .1, .16), r=.03); windows(1.3, .55, .8, g, (0, .1, .16), '#6f8fc4', 1, 5); roof(1.7, .95, .34, '#3d66b8', g, (0, .1, .96), .02); cyl(.17, .05, W, g, (0, -.17, 1.0), (90, 0, 0)); [box((.5, .3, .34), mat(c, .3), g, (-.75 + i * .54, -.62, .06), r=.07) for i, c in enumerate(('#27b38a', '#27b38a', '#27b38a'))]; box((2.4, .06, .04), '#5b6078', g, (0, -.52, 0), r=.004); box((2.4, .06, .04), '#5b6078', g, (0, -.72, 0), r=.004)
def museum(g):
    box((2.0, 1.2, .14), '#d9d3c6', g); box((1.8, 1.0, .12), '#e6e1d6', g, (0, 0, .14)); box((1.5, .75, .85), '#f6f1e6', g, (0, .06, .26), r=.02); [cyl(.075, .85, W, g, (x, -.4, .26), n=12) for x in (-.66, -.33, 0, .33, .66)]; box((1.75, 1.05, .1), W, g, (0, 0, 1.11), r=.02); add(mesh([(-.88, -.5, 1.2), (.88, -.5, 1.2), (0, -.5, 1.62), (-.88, .5, 1.2), (.88, .5, 1.2), (0, .5, 1.62)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2)]), '#ff8a4d', g, smooth=False)
def bath(g):
    box((1.5, 1.0, .9), '#dff1fb', g, r=.04); roof(1.8, 1.3, .4, '#3d66b8', g, (0, 0, .92), .1); box((.9, .04, .34), '#1f7fd6', g, (0, -.52, .3), r=.01); [tube([(x, 0, 1.4), (x - .1, 0, 1.62), (x + .1, 0, 1.84), (x, 0, 2.06)], .06, W, g) for x in (-.25, 0, .25)]; cyl(.16, .6, '#e6e1d6', g, (.58, .2, 1.0), n=12)
def temple(g): pagoda(g, (0, 0, 0), .8)
def arena(g):
    lathe([(1.15, 0), (1.2, .1), (1.3, .62), (1.24, .66), (.8, .3), (.02, .28)], W, g, n=36); lathe([(1.205, .2), (1.265, .46)], mat('#1f7fd6', .5), g, n=36, caps=False); cyl(.78, .04, '#5fbf6a', g, (0, 0, .28), n=30); [box((.02, 1.1, .01), W, g, (0, 0, .32), r=.001)]; [cyl(.03, .9, METAL(), g, (x, y, .5), n=8) for x in (-1, 1) for y in (-.6, .6)]; [box((.3, .06, .18), mat('#fff3b0', .2, emit=1), g, (x, y, 1.36), r=.02) for x in (-1, 1) for y in (-.6, .6)]
def beach(g):
    cyl(1.1, .06, '#ffe3a3', g, n=28); lathe([(1.02, .8), (.6, 1.12), (.02, 1.3)], '#ef2f86', g, n=8, smooth=False, caps=False); cyl(.04, 1.25, W, g, n=8); box((.4, 1.0, .1), '#4fb4f5', g, (.55, -.2, .06), (0, 0, 20), r=.03); ball(.16, '#ffd23f', g, (-.5, -.5, .2))
def park(g): cyl(1.05, .06, '#8ccf86', g, n=28); [tree(g, p, s, False) for p, s in (((-.4, .3, .04), 1.3), ((.45, .35, .04), 1.0), ((.1, -.1, .04), .8))]; box((.6, .18, .05), '#c98b52', g, (-.3, -.55, .2), r=.01); [box((.05, .16, .2), INK, g, (x, -.55, .04), r=.005) for x in (-.52, -.08)]
def mountain(g): peak(1.7, 2.4, g, (0, 0, 0), seed=3); peak(1.1, 1.5, g, (1.1, .35, 0), seed=5); [tree(g, p, .6, True) for p in ((-1.4, -.6, 0), (1.3, -.8, 0), (.2, -1.5, 0))]
def hill(g): peak(1.7, 1.7, g, (0, 0, 0), '#4fae6f', 3, 2); peak(1.1, 1.05, g, (1.1, .35, 0), '#6cc383', 5, 2); [tree(g, p, .7, False) for p in ((-1.4, -.6, 0), (1.3, -.8, 0), (.2, -1.5, 0))]
def bridge(g):
    box((.5, 3.6, .1), '#5b6078', g, (0, 0, .5), r=.02); [box((.36, .18, .5), '#e6e1d6', g, (0, y, 0), r=.02) for y in (-1.2, 0, 1.2)]; [tube([(x, -1.75, .6), (x, -.9, 1.35), (x, 0, .6), (x, .9, 1.35), (x, 1.75, .6)], .055, '#ff8a4d', g) for x in (-.27, .27)]
def spot(g): cyl(.62, .1, W, g, n=24); cyl(.5, .13, '#ffd23f', g, n=24); [tube([(x, 0, .1), (x * .3, 0, .8)], .05, INK, g, smooth=False) for x in (-.25, .25)]; box((.9, .06, .5), W, g, (0, 0, .8), r=.02); box((.7, .07, .08), INK, g, (0, 0, 1.08), r=.004); box((.5, .07, .08), INK, g, (-.1, 0, .92), r=.004)
def flatA(g): flats(g, (0, 0, 0), 1.7)
def flatB(g): flats(g, (0, 0, 0), 1.3, c='#ffd9c2', w=1.1, fl=7, cols=5)
def flatC(g): flats(g, (0, 0, 0), 2.1, c='#dfe6f5', w=1.0, fl=11, cols=5)
def treeA(g): tree(g, (0, 0, 0), 1, False)
def treeB(g): tree(g, (0, 0, 0), 1, True)
def cherry(g): bush(g, (0, 0, 0), '#ff9ec4', 1.2)
def market(g): tent(g, (-.45, 0, 0), .85, '#e0452b', 6); tent(g, (.75, .35, 0), .85, '#1f7fd6', -8)
def P(name, f): g = part(name); f(g); return g
W0 = lambda f, *a, **k: (lambda g: f(g, (0, 0, 0), *a, **k))
def walker(g):
    """The little traveller that walks the day's route."""
    c = '#ffd23f'; lathe([(.3, .12), (.42, .25), (.46, .6), (.42, 1.1), (.33, 1.45), (.16, 1.62), (.01, 1.66)], mat(c, .5), g, n=24); [cyl(.12, .18, '#d9a015', g, (x, 0, 0), n=12) for x in (-.17, .17)]; [ball(.055, INK, g, (x, -.37, 1.22)) for x in (-.14, .14)]
    lathe([(.4, 1.3), (.42, 1.42), (.34, 1.62), (.12, 1.82), (.01, 1.84)], '#ef2f86', g, n=20); ball(.12, W, g, (0, 0, 1.9)); soft((.62, .38, .72), mat('#1f7fd6', .8), g, (0, .5, .42)); soft((.46, .16, .34), mat('#4fb4f5', .8), g, (0, .72, .48))
if __name__ == '__main__':
    reset()
    ship([P('palace', W0(palace, .75)), P('hanok', W0(hanok)), P('tower', W0(namsan, .85)), P('skyscraper', W0(lotte, .75)), P('torii', W0(torii, .8)), P('latticeTower', W0(tokyo, .75)), P('wheel', W0(wheel, .9)), P('campus', W0(campus, .85)), P('slope', W0(slope, .95)), P('plane', W0(plane)), *[P(f.__name__, f) for f in (cafe, eatery, shop, club, hall, hotel, airport, station, museum, bath, temple, arena, beach, park, mountain, hill, bridge, spot, market, flatA, flatB, flatC, treeA, treeB, cherry, walker)]], sys.argv[-1] + '/city.glb')
