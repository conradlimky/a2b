"""Things to pack and things to buy, plus the shopping cart. 'tint' parts take the item's colour in the app."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
METAL = lambda: mat('#d8dade', .28, 1); BLACK = lambda: mat('#17181f', .55); INK = '#14163a'; T = lambda: mat('tint', .85); W = lambda: mat('#ffffff', .5)
def tshirt(g):
    soft((1.0, 1.2, .26), T(), g, puff=.12, lumps=.05); tube([(-.24, .52, .25), (-.2, .3, .3), (0, .2, .31), (.2, .3, .3), (.24, .52, .25)], .05, INK, g)
def trousers(g):
    soft((.94, 1.2, .17), T(), g, puff=.05, lumps=.04); soft((.9, 1.16, .17), T(), g, (.02, 0, .14), seed=4, puff=.1, lumps=.04); box((.92, .13, .1), INK, g, (.02, .52, .23), r=.03)
def jacket(g):
    soft((1.35, 1.45, .5), T(), g, puff=.2, lumps=.08); [tube([(-.62, y, .33), (-.3, y, .56), (.3, y, .56), (.62, y, .33)], .025, INK, g) for y in (-.42, -.05, .32)]; box((.06, 1.1, .04), METAL(), g, (0, -.12, .56), r=.01); tube([(-.34, .6, .5), (-.25, .42, .62), (0, .34, .62), (.25, .42, .62), (.34, .6, .5)], .1, T(), g)
def socks(g):
    soft((.62, .44, .4), T(), g, puff=.1, seed=5); soft((.17, .47, .43), W(), g, (.18, 0, -.01), puff=.1)
def underwear(g):
    soft((.7, .5, .16), T(), g, puff=.1); box((.7, .1, .06), W(), g, (0, .2, .13), r=.02)
def beanie(g):
    n = 60; v = []; pr = [(.62, .0), (.66, .12), (.66, .3), (.6, .36), (.62, .42), (.58, .7), (.42, .98), (.16, 1.1), (.02, 1.12)]
    for r, z in pr:
        for i in range(n): a = 2*math.pi*i/n; k = r * (1 + .02 * math.cos(15*a)); v.append((k*math.cos(a), k*math.sin(a), z))
    add(mesh(v, [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(len(pr)-1) for i in range(n)]), T(), g); ball(.2, W(), g, (0, 0, 1.2))
def gloves(g):
    for k, (px, a) in enumerate(((-.35, 10), (.4, -12))):
        h = group('h', (px, 0, k * .12), (0, 0, a), .8, g); soft((.7, .8, .28), T(), h)
        for x, l in ((-.26, .52), (-.09, .64), (.09, .6), (.26, .46)): tube([(x, .3, .15), (x * 1.15, .3 + l, .15)], .1, T(), h, smooth=False); ball(.1, T(), h, (x * 1.15, .3 + l, .15))
        tube([(.3, -.1, .15), (.55, .18, .15), (.62, .36, .15)], .11, T(), h); soft((.8, .42, .34), INK, h, (0, -.55, -.02))
def scarf(g):
    soft((1.0, .7, .3), T(), g, puff=.15, lumps=.09); [box((.08, .72, .31), W(), g, (x, 0, .02), r=.02) for x in (-.3, -.15, .3)]
def shoe(g, high):
    for s in (-1, 1):
        h = group('s', (s * .33, 0, 0), (0, 0, s * 4), parent=g); box((.5, 1.5, .16), W(), h, r=.06, corner=.24); soft((.46, 1.4, .34), T(), h, (0, 0, .13), puff=.2, lumps=.02); soft((.46, .72 if high else .7, 1.0 if high else .42), T(), h, (0, -.32, .2), puff=.05, lumps=.02); [box((.3, .05, .04), W(), h, (0, .02 + i * .13, .53 - i * .03), (-14, 0, 0), r=.015) for i in range(3)]
def spikes(g):
    for px, py, a in ((-.4, 0, 8), (.5, .1, -14)):
        h = group('h', (px, py, 0), (0, 0, a), .75, g); P = [(.45*math.cos(a)*(1+.18*math.sin(a)), 1.1*math.sin(a), .3 + .12*math.sin(a)**2) for a in [2*math.pi*i/24 for i in range(24)]]; tube(P, .075, mat('#ff6a1f', .5), h, closed=True)
        for y in (.55, -.5):
            for x in (-.2, .2): box((.3, .34, .05), METAL(), h, (x, y, .02), r=.02); [lathe([(.07, 0), (.005, -.17)], METAL(), h, (x + q, y, .02), n=6) for q in (-.07, .07)]
            for x in (-1, 1): tube([(x*.33, y, .05), (x*.5, y*.95, .3)], .03, METAL(), h, smooth=False)
def helmet(g):
    ball(.72, mat('tint', .25), g, (0, 0, .5), (1, 1.12, .92)); box((1.1, .34, .42), mat('#14163a', .15), g, (0, -.72, .34), r=.12, corner=.12); box((.94, .3, .26), mat('#ff9d4d', .1), g, (0, -.76, .42), r=.08, corner=.1); [box((.1, .5, .04), INK, g, (x, .1, 1.1), r=.01) for x in (-.25, 0, .25)]
def washbag(g):
    soft((1.5, .8, .8), T(), g, puff=.1); tube([(-.66, 0, .82), (0, 0, .9), (.66, 0, .82)], .04, METAL(), g); box((.1, .1, .24), METAL(), g, (.5, -.1, .74), r=.02); cyl(.17, .5, mat('#4fb4f5', .3), g, (-.35, -.05, .75)); cyl(.1, .12, W(), g, (-.35, -.05, 1.24)); box((.09, .09, .62), mat('#ef2f86', .4), g, (.05, 0, .78), (0, 10, 0), r=.02); box((.13, .11, .2), W(), g, (.17, 0, 1.28), (0, 10, 0), r=.03)
def bottle(g):
    cyl(.32, .9, T(), g); cyl(.33, .4, W(), g, (0, 0, .2)); cyl(.12, .12, INK, g, (0, 0, .9)); box((.12, .34, .1), INK, g, (0, -.1, 1.0), r=.03)
def charger(g):
    box((.7, .7, .5), W(), g, r=.1, corner=.14); [box((.06, .22, .3), METAL(), g, (x, 0, .48), r=.01) for x in (-.14, .14)]; tube([(.35, 0, .2), (.8, .1, .08), (.9, -.5, .06), (.2, -.75, .06), (-.5, -.6, .06), (-.7, -.2, .06)], .05, T(), g); box((.2, .14, .1), METAL(), g, (-.74, -.12, .02), r=.02)
def papers(g):
    [box((1.0, 1.35, .02), c, g, (x, y, z), (0, 0, a), r=.002) for c, x, y, z, a in (('#ffd9e6', .08, .05, 0, 9), ('#ffffff', 0, 0, .025, -3))]; box((.98, 1.34, .07), T(), g, (-.05, -.03, .05), (0, 0, 2), r=.02, corner=.06); cyl(.2, .02, mat('#ffd23f', .3), g, (-.05, .15, .115)); box((.5, .06, .01), mat('#ffd23f', .3), g, (-.05, -.35, .12), r=.002)
def pills(g):
    box((1.1, .8, .34), W(), g, r=.06, corner=.1); box((.16, .5, .02), mat('#e0452b', .4), g, (0, 0, .335), r=.003); box((.5, .16, .022), mat('#e0452b', .4), g, (0, 0, .335), r=.003); box((1.12, .82, .08), T(), g, (0, 0, .13), r=.02, corner=.1)
def pouch(g): soft((1.2, .85, .5), T(), g, puff=.25, lumps=.05); tube([(-.5, -.05, .58), (0, -.05, .64), (.5, -.05, .58)], .035, METAL(), g); box((.08, .24, .05), METAL(), g, (.42, -.15, .57), r=.01)
def camera(g): box((1.2, .5, .8), mat('tint', .4), g, r=.08, corner=.1); cyl(.32, .34, mat('#20222e', .4), g, (0, -.24, .4), (90, 0, 0)); cyl(.22, .36, mat('#5b86ff', .1), g, (0, -.24, .4), (90, 0, 0)); box((.34, .3, .16), INK, g, (0, 0, .78), r=.04); cyl(.09, .08, mat('#e0452b', .3), g, (.42, 0, .8))
def brolly(g):
    u = group('u', (-.95, 0, .24), (0, 90, 0), parent=g); lathe([(.03, 0), (.2, .12), (.23, .6), (.21, 1.3), (.07, 1.5)], T(), u, n=16); cyl(.235, .12, W(), u, (0, 0, .7), n=16); cyl(.05, .2, METAL(), u, (0, 0, 1.48)); cyl(.12, .32, INK, u, (0, 0, 1.62))
def warmer(g): [soft((.8, 1.0, .12), T() if i else mat('#ff7a3c', .85), g, (i * .12, i * .06, i * .12), (0, 0, i * 9 - 6), seed=i, puff=.3) for i in range(3)]; cyl(.2, .03, W(), g, (.22, .1, .4))
# to buy
def snack(g):
    soft((1.3, .55, 1.7), mat('tint', .3), g, puff=0, seed=3); [box((1.15, .06, .12), W(), g, (0, 0, z), r=.02) for z in (-.02, 1.66)]; cyl(.42, .06, W(), g, (0, -.25, .95), (90, 0, 0)); cyl(.3, .07, mat('#ff7a3c', .4), g, (0, -.25, .95), (90, 0, 0))
def ramen(g):
    lathe([(.42, 0), (.44, .05), (.58, .95), (.62, .98), (.62, 1.04), (.1, 1.05)], mat('tint', .4), g, n=28); lathe([(.475, .25), (.54, .7)], W(), g, n=28, caps=False); cyl(.6, .03, mat('#ffe3a3', .5), g, (0, 0, 1.04))
def drink(g): lathe([(.36, 0), (.38, .06), (.38, 1.25), (.3, 1.5), (.15, 1.85), (.14, 2.15), (.17, 2.16), (.17, 2.3), (.15, 2.32)], mat('tint', .12), g, n=20); cyl(.385, .75, W(), g, (0, 0, .35)); cyl(.175, .2, METAL(), g, (0, 0, 2.15))
def cream(g):
    lathe([(.3, 0), (.32, .05), (.32, .9), (.26, 1.0), (.1, 1.02)], mat('tint', .25), g, n=22); cyl(.11, .3, W(), g, (0, 0, 1.0)); box((.12, .34, .1), W(), g, (0, -.08, 1.26), r=.03); box((.42, .02, .4), W(), g, (0, -.31, .28), r=.005); cyl(.3, .32, W(), g, (.62, -.12, 0)); cyl(.31, .14, mat('tint', .25), g, (.62, -.12, .3))
def mask(g): [box((1.1, .06, 1.4), mat('tint' if i == 1 else '#ffffff' if i else '#b9a5ff', .35), g, (i * .05, i * .16 - .16, 0), (-6 + i * 2, 0, 0), r=.01, corner=0) for i in range(3)]; box((.7, .03, .8), W(), g, (.1, -.31, .3), (-6, 0, 0), r=.004); [ball(.08, INK, g, (.1 + x, -.32, .78), (1.3, .3, .6)) for x in (-.16, .16)]
def shoebox(g): box((1.9, 1.2, .62), mat('tint', .5), g, r=.03); box((1.96, 1.26, .24), W(), g, (0, 0, .58), r=.03); box((.6, .02, .3), W(), g, (0, -.6, .16), r=.004)
def gift(g): box((1.2, 1.2, 1.0), mat('tint', .5), g, r=.04); [box(s, W(), g, r=.02) for s in ((.24, 1.22, 1.02), (1.22, .24, 1.02))]; [tube([(0, 0, 1.0), (s * .3, 0, 1.45), (s * .52, 0, 1.25), (0, 0, 1.0)], .07, W(), g) for s in (-1, 1)]
def gadget(g): box((1.5, .4, 1.05), mat('#20222e', .3), g, r=.05, corner=.08); box((1.34, .02, .82), mat('tint', .2, emit=.3), g, (0, -.2, .14), r=.004); [cyl(.1, .06, c, g, (.45 + i * .22, 0, 1.03)) for i, c in enumerate(('#ef2f86', '#ffd23f'))]
def book(g): [box((1.1, 1.45, .2), mat(c, .5), g, (x, 0, z), (0, 0, a), r=.02) for c, x, z, a in (('tint', 0, 0, 0), ('#ffd23f', .06, .2, 9))]; box((.7, .3, .01), W(), g, (.06, .2, .405), (0, 0, 9), r=.002)
def ticket(g): [box((1.6, .8, .03), mat(c, .5), g, (x, y, z), (0, 0, a), r=.004, corner=.06) for c, x, y, z, a in (('#ffd23f', 0, .12, 0, 10), ('tint', 0, 0, .035, -4))]; [box((.03, .1, .01), W(), g, (.42, -.3 + i * .15, .066), (0, 0, -4), r=.001) for i in range(5)]; box((.7, .1, .01), W(), g, (-.22, .1, .066), (0, 0, -4), r=.002); box((.5, .07, .01), W(), g, (-.3, -.1, .066), (0, 0, -4), r=.002)
def parcel(g): box((1.3, 1.0, .95), mat('#c98b52', .8), g, r=.03); box((.26, 1.02, .97), mat('tint', .6), g, r=.01); box((.4, .02, .3), W(), g, (.38, -.5, .2), r=.004)
def cart():
    g = part('cart'); S = METAL(); r = .05
    def q(u, v, t): return (-2.6 + 5.2 * u - (1 - u) * .7 * t + u * .25 * t, v * (1.15 + .35 * u + .25 * t), 2.6 + .15 * (1 - u) + t * (2.0 + .5 * u))
    for t in (0, .25, .5, .75, 1): tube([q(0, -1, t), q(1, -1, t), q(1, 1, t), q(0, 1, t)], .1 if t == 1 else r, S, g, smooth=False, closed=True)
    for u in [i / 10 for i in range(11)]: tube([q(u, -1, 1), q(u, -1, 0), q(u, 1, 0), q(u, 1, 1)], r, S, g, smooth=False)
    for v in [i / 3 - 1 for i in range(1, 6)]: tube([q(0, v, 1), q(0, v, 0), q(1, v, 0), q(1, v, 1)], r, S, g, smooth=False)
    for s in (-1, 1):
        tube([q(1, s, 1), (3.25, s * 1.75, 5.35)], .11, S, g, smooth=False); tube([(2.6, s * 1.5, 2.65), (2.5, s * 1.5, 1.5), (2.3, s * 1.45, .95), (-2.3, s * 1.1, .8)], .11, S, g); tube([(-2.2, s * 1.1, 2.7), (-1.0, s * 1.2, 1.7), (2.4, s * 1.45, 1.1)], .09, S, g)
        for i, (x, y) in enumerate(((2.3, 1.45), (-2.3, 1.1))): cyl(.12, .45, S, g, (x, s * y, .5), n=12); w = part(f'wheel{i}{"ab"[s > 0]}', (x, s * y, .42), parent=g); cyl(.42, .24, BLACK(), w, (0, -.12, 0), (-90, 0, 0)); cyl(.2, .27, S, w, (0, -.135, 0), (-90, 0, 0), n=6)
    tube([(3.25, -1.85, 5.35), (3.25, 1.85, 5.35)], .2, '#ffd23f', g, smooth=False); return g
def P(name, f, *a): g = part(name); f(g, *a); return g
reset()
ship([cart(), *[P(f.__name__, f) for f in (tshirt, trousers, jacket, socks, underwear, beanie, gloves, scarf, spikes, helmet, washbag, bottle, charger, papers, pills, pouch, camera, brolly, warmer, snack, ramen, drink, cream, mask, shoebox, gift, gadget, book, ticket, parcel)], P('shoes', shoe, False), P('boots', shoe, True)], sys.argv[-1] + '/goods.glb')
