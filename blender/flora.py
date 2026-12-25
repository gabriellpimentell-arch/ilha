import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from objetos import *

# Plantas da ilha -> assets/flora.glb. Frente = -Y, origem no chao, no centro da celula.
# relva_*: miudezas que src/grass.js espalha pelo gramado.

VERDE = ('#2f7d3a', '#57ab47', '#a9e06b')      # sombra, meio, luz
CASCA, CASCA2 = '#7d5236', '#b98a5e'


def tronco(alt, r0, r1, torto=(0, 0), n=12, cor=CASCA, cor2=CASCA2, raizes=5, galhos=()):
    """Tronco com raizes abertas, casca riscada e galhos (z0, giro, comp, sobe, r)."""
    m = Malha(7)
    zs = (0, .05, .13, .28, .55, .8, 1)
    vs, cs, ns, fs = [], [], [], []
    a, b = rgb(cor), rgb(cor2)
    for k, t in enumerate(zs):
        z = alt * t
        r = r1 + (r0 - r1) * (1 - t) ** 1.5
        pe = max(0, 1 - z / .26) ** 2
        for i in range(n):
            g = math.tau * i / n
            q = r * (1 + pe * (.55 + .5 * math.cos(raizes * g + .6)))
            d = Vector((math.cos(g), math.sin(g), 0))
            vs.append(d * q + Vector((torto[0] * t * t, torto[1] * t * t, z)))
            ns.append((d + UP * pe * .5).normalized())
            cs.append(tom(mistura(a, b, .25 + .5 * t + (.22 if i % 3 == 0 else -.12 if i % 3 == 1 else 0)), 1))
    for k in range(len(zs) - 1):
        fs += [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for i in range(n)]
    m.add(vs, fs, cs, ns)
    for z0, giro, comp, sobe, r in galhos:
        g, e = math.radians(giro), math.radians(sobe)
        t = z0 / alt
        p = Vector((torto[0] * t * t, torto[1] * t * t, z0))
        d = Vector((math.cos(g) * math.cos(e), math.sin(g) * math.cos(e), math.sin(e)))
        m.tubo([p, p + d * comp * .5, p + d * comp + UP * comp * .15], (r, r * .75, r * .4), cor, cor2, 6)
    return m.obj()


def arvore(nome, lobos, folhas, alt, torto, cores, semente, galhos):
    """Copa de folhas largas sobre volumes escuros."""
    modelo(nome, [tronco(alt, .2, .105, torto, galhos=galhos), *miolos(lobos, cores[0], cores[1], .9, 2),
                  Malha(semente).copa(lobos, folhas, .25, .088, cores).obj()])


def arvores():
    # redonda e larga
    a = [(0, 0, 1.68, .55, .55, .45)] + [
        (.55 * math.cos(g), .55 * math.sin(g), z, .37, .37, .3)
        for g, z in ((.3, 1.5), (1.55, 1.64), (2.8, 1.46), (4.0, 1.56), (5.2, 1.4))] + [
        (-.24, -.12, 2.02, .33, .33, .27), (.25, -.02, 2.08, .33, .33, .27), (.0, .2, 2.24, .33, .33, .27)]
    arvore('tree', a, 1080, 1.35, (.05, 0), VERDE, 3, ((.75, 200, .5, 42, .05), (.88, 340, .5, 45, .05), (.95, 90, .4, 50, .04)))
    # alta, em tres nuvens
    b = [(-.36, -.06, 1.34, .42, .4, .3), (.42, -.1, 1.52, .38, .38, .29), (.05, .3, 1.55, .42, .36, .32), (.04, -.2, 1.42, .4, .36, .28), (-.14, -.04, 1.93, .43, .43, .31),
         (.3, .02, 2.06, .31, .31, .25), (.04, .04, 2.42, .34, .34, .28)]
    arvore('tree_b', b, 1000, 1.5, (-.03, .02), ('#2c7a44', '#4aa552', '#92d873'), 5,
           ((.7, 180, .4, 40, .045), (.9, 350, .5, 48, .045)))


def muda():
    lobos = [(0, 0, .62, .21, .21, .19), (.09, -.04, .5, .14, .14, .12), (-.1, .03, .53, .14, .14, .12)]
    modelo('sapling', [tronco(.52, .045, .022, (.02, 0), 7, raizes=3), *miolos(lobos, VERDE[0], VERDE[1], .82, 2),
                       Malha(2).copa(lobos, 150, .15, .052, VERDE).obj()])


def broto():
    m = Malha(1)
    p, _ = m.caule(0, 0, .15, .015, 0, .013, '#6db04a', '#a4dc6c')
    for g, c, s in ((-20, .2, 50), (165, .18, 58), (80, .11, 72)):
        m.lamina(p, g, c, .05, s, -85, '#5fae45', '#bdeb7c', 5, .5)
    modelo('sprout', [torno('#8d6340', [(.18, 0), (.15, .035), (.08, .058), (0, .064)], 9, top='#b98a5a'), m.obj()])


def fruta():
    # origem no centro da fruta, para pendurar na copa
    m = Malha(1)
    m.tubo([(0, 0, .085), (.006, 0, .12), (.018, 0, .16)], (.01, .009, .012), CASCA, CASCA2, 5)
    m.lamina((.006, 0, .12), -25, .15, .042, 30, -60, '#4d9c42', '#a9e06b', 5, .45)
    modelo('fruit', [torno('#ffb23f', [(0, -.105), (.06, -.1), (.108, -.045), (.122, .01), (.105, .065), (.06, .098), (.02, .092), (0, .078)],
                           9, top='#f0644c'), m.obj()])


# ---------- pomar ----------
def copa_frutifera(nome, lobos, folhas, cores, semente, pecas, comp=.24, larg=.085, k=.88, flores=0, petala=('#ffffff', '#ffffff'), rf=.055, miolo=('#f2a52c', '#ffe38a')):
    """Copa como a da macieira, com florzinhas pousadas em toda a volta, da metade para cima."""
    m = Malha(semente).copa(lobos, folhas, comp, larg, cores)
    r = m.r
    pontos = []
    while len(pontos) < flores:
        l = lobos[r.randrange(len(lobos))]
        c, q = Vector(l[:3]), Vector(l[3:])
        u = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.25, 1))).normalized()
        p = c + Vector((u.x * q.x, u.y * q.y, u.z * q.z)) * 1.1
        if any(sum(((p[a] - o[a]) / o[a + 3]) ** 2 for a in range(3)) < 1.15 for o in lobos if o is not l) or any((p - o).length < .2 for o in pontos):
            continue
        pontos.append(p)
        m.flor(p, u + Vector((0, -.08, .35)), 5, rf * 1.15, rf * .52, *petala, 18, -22, miolo, rf * .32, .014, giro=p.x * 9)
    modelo(nome, [*pecas, *miolos(lobos, cores[0], cores[1], k, 2), m.obj()])


def folha_bananeira(m, base, giro, comp, larg, sobe, cai, claro=0.0, passos=11):
    """Folha enorme: nervura clara arqueada e gomos soltos dos dois lados, com a beira rasgada."""
    g = math.radians(giro)
    rad = Vector((math.cos(g), math.sin(g), 0))
    lado = UP.cross(rad)
    p, ps, ds = Vector(base), [Vector(base)], []
    for i in range(passos + 2):  # dois passos de cabo
        e = math.radians(sobe - cai * ((i + .5) / (passos + 2)) ** 1.35)
        d = rad * math.cos(e) + UP * math.sin(e)
        p = p + d * comp / (passos + 2)
        ps.append(p)
        ds.append(d)
    m.tubo([ps[round(k * (passos + 2))] for k in (0, .16, .4, .7, 1)], (.034, .026, .018, .011, .003), '#a9c45a', '#e3f2a0', 5)
    a, b, c = rgb('#2c7f3a'), rgb('#5cb548'), rgb('#c0e874')
    for i in range(passos):
        t, k = (i + .5) / passos, i + 2
        w0, w1 = (larg * min(1, .42 + 2.6 * q) * max(0.0, 1 - max(0, (q - .55) / .45) ** 2.2) ** .5 for q in (i / passos, (i + 1) / passos))
        d = ds[k]
        nor = (UP - d * UP.dot(d)).normalized()
        for s in (-1, 1):
            q = m.r.uniform(.9, 1.06)
            fora = lambda w, f: lado * s * w * f - nor * w * (.06 * f + .4 * f * f) + nor * .02
            vs = [ps[k] + nor * .012, ps[k + 1] + nor * .012,
                  ps[k] + fora(w0, .6) + d * w0 * .1, ps[k + 1] + fora(w1, .6) + d * w1 * .1,
                  ps[k] + fora(w0 * q, 1) + d * w0 * (.24 if i % 3 == 0 else .17), ps[k + 1] + fora(w1 * q, 1) + d * w1 * (.08 if i % 3 == 2 else .17)]
            tomzinho = claro + (.09 if i % 2 else -.06) + m.r.uniform(-.05, .05)
            f0 = mistura(a, b, .75 + tomzinho * 2)
            f1 = mistura(b, c, .15 + .4 * t + tomzinho)
            f2 = mistura(b, c, .4 + .45 * t + tomzinho)
            luz = (UP * .85 + rad * .3 + lado * s * .3).normalized()
            m.add(vs, [(0, 2, 3, 1), (2, 4, 5, 3)] if s < 0 else [(0, 1, 3, 2), (2, 3, 5, 4)], [tom(f0, .8), tom(f0, .86), f1, tom(f1, 1.05), f2, tom(f2, .92)], [luz] * 6)


def pomar():
    """Arvores de fruta: cada copa se reconhece de longe."""
    # laranjeira: bola escura e cheia, tronco curto, florzinhas brancas
    lobos = [(0, 0, 1.5, .66, .64, .6)] + [(.42 * math.cos(g), .42 * math.sin(g), z, .37, .37, .35) for g, z in ((.2, 1.36), (1.45, 1.5), (2.75, 1.4), (3.95, 1.3), (5.25, 1.34))] + [
        (-.17, -.1, 1.88, .36, .35, .29), (.2, .06, 1.86, .36, .36, .29)]
    copa_frutifera('tree_orange', lobos, 1060, ('#17512f', '#2a8040', '#79c256'), 61,
                   [tronco(1.05, .19, .12, (.02, 0), galhos=((.62, 200, .45, 50, .05), (.68, 340, .45, 50, .05)))], .23, .085, flores=11, petala=('#f1ead8', '#ffffff'), rf=.062)
    # pereira: alta e estreita, em chama
    lobos = [(0, 0, 1.22, .43, .42, .34), (-.12, -.08, 1.58, .42, .4, .36), (.13, .05, 1.66, .41, .4, .36), (.02, -.1, 2.0, .4, .38, .36), (-.06, .06, 2.32, .34, .33, .34),
             (.05, -.02, 2.64, .26, .26, .32), (.01, 0, 2.95, .15, .15, .26)]
    copa_frutifera('tree_pear', lobos, 1100, ('#3c7a3e', '#6fae4c', '#c3e37c'), 62,
                   [tronco(1.15, .165, .1, (.02, 0), cor='#7a6250', cor2='#b79e80', galhos=((.7, 190, .35, 62, .045), (.78, 350, .35, 62, .045)))], .22, .076)
    # cerejeira: nuvem larga cor-de-rosa sobre galhos escuros
    lobos = [(0, .04, 1.86, .56, .52, .38), (-.62, -.05, 1.6, .43, .41, .29), (.64, .0, 1.66, .43, .41, .3), (-.3, .42, 1.72, .42, .36, .3), (.34, .42, 1.78, .42, .36, .3),
             (-.22, -.42, 1.62, .4, .36, .28), (.3, -.4, 1.7, .4, .35, .28), (-.08, -.04, 2.16, .4, .38, .27)]
    copa_frutifera('tree_cherry', lobos, 1290, ('#cf5b8c', '#f695b9', '#ffd6e4'), 63,
                   [tronco(1.45, .185, .1, (.05, 0), cor='#5b3d33', cor2='#96705c', raizes=4,
                           galhos=((.72, 185, .85, 42, .065), (.8, 352, .85, 42, .065), (.9, 250, .7, 48, .05), (.95, 100, .6, 48, .05), (.88, 300, .7, 50, .045)))],
                   .165, .074, flores=9, petala=('#ff9dbd', '#fffafb'), rf=.075, miolo=('#d9487a', '#ffd97a'))
    # pessegueiro: baixo e aberto, almofadas de folhas na ponta dos galhos, flores rosa
    lobos = [(-.66, -.12, 1.12, .38, .36, .25), (.68, -.08, 1.18, .38, .36, .25), (-.38, .46, 1.26, .38, .34, .25), (.4, .48, 1.3, .38, .34, .25), (.02, -.5, 1.1, .4, .33, .24), (.0, .06, 1.5, .4, .38, .26)]
    p = tronco(.55, .19, .135, raizes=4, cor='#8a5a44', cor2='#c0906c', galhos=(
        (.42, 186, .78, 40, .075), (.42, 356, .8, 42, .075), (.46, 128, .8, 48, .065), (.46, 52, .8, 48, .065), (.42, 270, .68, 38, .065), (.5, 85, .8, 78, .06)))
    copa_frutifera('tree_peach', lobos, 820, ('#4a8034', '#8aba47', '#d5ea7c'), 64, [p], .25, .062, flores=14, petala=('#ff7fa6', '#ffd3df'), rf=.07, miolo=('#c93f6c', '#ffe08a'))
    # bananeira: folhas enormes em leque, pseudocaule em camadas, umbigo roxo e dois filhotes
    m = Malha(65)
    pe = [torno('#8aa648', [(.175, 0), (.15, .12), (.13, .5), (.112, 1.0), (.09, 1.4), (.05, 1.52)], 9, top='#d3df85'), torno('#7d6a3c', [(.2, 0), (.165, .1), (.15, .3), (.143, .3)], 9, tampa=False, top='#a99550')]
    for z, g, c in ((.02, 40, .75), (.02, 160, .8), (.03, 285, .72), (.35, 100, .7), (.4, 230, .72), (.42, 345, .7)):  # bainhas que abracam o caule
        q = math.radians(g)
        u, v = Vector((math.cos(q), math.sin(q), 0)), Vector((-math.sin(q), math.cos(q), 0))
        ps = [u * (.158 - .03 * t - .035 * (z > .3) + (.03 if t == 1 else 0)) + UP * (z + c * t) for t in (0, .35, .7, 1)]
        m.fita(ps, (.095, .09, .065, .006), v, [rgb(x) for x in ('#7f8f42', '#a3b858', '#c2cf74', '#b59a55')], u, .4)
    topo = (0, 0, 1.42)
    for i, (g, c, l, s, q) in enumerate(((90, 1.3, .31, 64, 92), (32, 1.38, .32, 50, 104), (148, 1.38, .32, 52, 104), (-8, 1.32, .31, 34, 98), (188, 1.32, .31, 36, 98), (62, 1.15, .27, 80, 74), (122, 1.15, .27, 78, 78),
                                         (-42, 1.15, .27, 24, 96), (222, 1.15, .27, 26, 96), (-75, .7, .15, 84, 50))):
        folha_bananeira(m, topo, g, c, l, s, q, .1 * (i % 3) - .05)
    m.tubo([(0, -.03, 1.34), (0, -.17, 1.42), (0, -.28, 1.36), (0, -.31, 1.18), (0, -.31, .93)], (.035, .034, .03, .026, .02), '#8aa648', '#b9c96c', 6)
    for x, y, e, g0 in ((.36, .12, .5, 20), (-.34, -.16, .38, 200)):  # filhotes
        m.tubo([(x, y, 0), (x, y, .3 * e), (x, y, .75 * e)], (.07 * e + .02, .055, .035), '#8aa648', '#c9d97c', 6)
        for k in range(4):
            folha_bananeira(m, (x, y, .7 * e), g0 + 95 * k, .95 * e, .2 * e + .02, 68 - 6 * (k % 2), 95, .1, 6)
    modelo('tree_banana', pe + [m.obj(), torno('#7b2f55', [(0, .72), (.055, .78), (.07, .85), (.045, .93), (.02, .96)], 7, (0, -.31, 0), top='#c05a78')])


def frutas():
    """Frutas do pomar. Origem no centro, como a maca."""
    def cabo(m, z, folha=True, r=.009, h=.06):
        m.tubo([(0, 0, z), (.004, 0, z + h * .5), (.014, 0, z + h)], (r, r * .9, r * 1.2), CASCA, CASCA2, 5)
        if folha:
            m.lamina((.004, 0, z + h * .4), -25, .15, .042, 30, -60, '#3f8f3c', '#a2dc64', 5, .45)
    m = Malha(1)
    cabo(m, .1, h=.045)
    modelo('fruit_orange', [torno('#f07c14', [(0, -.115), (.055, -.105), (.1, -.062), (.12, 0), (.102, .062), (.058, .1), (.02, .106), (0, .1)], 9, top='#ffae33'),
                            torno('#4d8f3c', [(.03, .101), (.022, .112), (0, .113)], 5), m.obj()])
    m = Malha(2)
    cabo(m, .15, h=.065)
    modelo('fruit_pear', [torno('#ffd02e', [(0, -.13), (.06, -.122), (.108, -.075), (.118, -.03), (.1, .025), (.066, .075), (.05, .115), (.028, .148), (0, .152)], 9, top='#e3e25a'), m.obj()])
    # duas cerejas no mesmo cabinho
    m = Malha(3)
    p = []
    for x, y, z in ((-.075, 0, -.06), (.078, -.02, -.085)):
        p.append(torno('#a3122f', [(0, -.078), (.04, -.07), (.072, -.03), (.08, .01), (.062, .052), (.026, .066), (0, .054)], 7, (x, y, z), top='#e8354a'))
        m.tubo([(x, y, z + .055), (x * .75, y, z + .14), (0, 0, .15)], (.008, .007, .008), '#5f8f3a', '#8db24e', 4)
    m.lamina((0, 0, .145), -15, .15, .045, 25, -60, '#3f8f3c', '#a2dc64', 5, .45)
    modelo('fruit_cherry', [*p, m.obj()])
    # pessego: sulco na frente e bochecha corada
    o = ball('#ff9a5c', (.12, .115, .112), (0, 0, 0), seg=8, rings=6, top='#ffc46b')
    cs = o.data.color_attributes['Col'].data
    for v in o.data.vertices:
        a = math.atan2(v.co.x, -v.co.y)
        k = math.exp(-(a / .2) ** 2) * (1 - (v.co.z / .13) ** 4)
        rosa = max(0, math.sin(a + .9)) * .75
        c = mistura(tuple(cs[v.index].color), rgb('#e8455a'), rosa)
        cs[v.index].color = tom(c, 1 - .28 * k)
        v.co.x *= 1 - .12 * k
        v.co.y *= 1 - .12 * k
        if v.co.z > .09:
            v.co.z -= .02 * max(0, 1 - Vector((v.co.x, v.co.y)).length / .06)
    m = Malha(4)
    cabo(m, .085, h=.04)
    modelo('fruit_peach', [o, m.obj()])
    # cacho de bananas: duas pencas que sobem abertas
    m = Malha(5)
    m.tubo([(0, 0, .19), (0, 0, .02), (0, 0, -.13)], (.02, .026, .018), '#8aa648', '#b9c96c', 5)
    for z, n, e, g0 in ((-.09, 5, .92, -90), (.06, 4, 1.05, -90)):
        for i in range(n):
            g = math.radians(g0 + (360 * i / n if n > 4 else -100 + 67 * i))
            u = Vector((math.cos(g), math.sin(g), 0))
            o = UP * z
            m.tubo([o + u * .02, o + (u * .08 - UP * .03) * e, o + (u * .118 + UP * .015) * e, o + (u * .115 + UP * .085) * e, o + (u * .09 + UP * .125) * e],
                   (.016, .037, .043, .034, .01), '#b8c83e', '#ffd935', 5)
    m.c = [mistura(c, rgb('#ffd22e'), .55) if c[0] > .45 else c for c in m.c]
    modelo('fruit_banana', [m.obj()])


def moitas():
    lobos = [(0, .05, .3, .3, .28, .27), (-.22, -.07, .2, .22, .22, .19), (.23, -.08, .2, .21, .22, .19), (.03, -.2, .16, .22, .2, .16)]
    base = [(x, y, z * .5, rx, ry, z * .5) for x, y, z, rx, ry, rz in lobos]
    m = Malha(4).copa(lobos, 430, .15, .055, VERDE, (0, 0, .1), fundo=-.55)
    for x, y, z, k in ((-.27, -.27, .27, 1), (.03, -.36, .28, 1.05), (.29, -.27, .27, .95), (.12, -.2, .46, 1.05), (-.14, -.16, .48, 1),
                       (.05, .1, .585, .95), (-.33, .02, .36, .85), (.35, .04, .35, .85), (-.12, .28, .48, .9), (.2, .25, .47, .9)):
        e = (Vector((x, y, z)) - Vector((0, 0, .12))).normalized() + Vector((0, -.25, .25))
        m.flor((x, y, z), e, 5, .072 * k, .036 * k, '#ff8f9c', '#ffe1dc', 20, -25, ('#ffb83d', '#ffe38a'), .02, .018, giro=x * 20)
    modelo('bush', [*miolos(base, VERDE[0], VERDE[1], 1, 2), m.obj()])
    # hortensia: folhas largas e cachos redondos de florzinhas
    lobos = [(0, .03, .25, .34, .32, .23), (-.17, -.13, .17, .22, .22, .16), (.18, -.13, .17, .22, .22, .16)]
    base = [(x, y, z * .5, rx * .94, ry * .94, z * .5) for x, y, z, rx, ry, rz in lobos]
    m = Malha(9).copa(lobos, 230, .21, .085, ('#2b7a45', '#4da552', '#9adb74'), (0, 0, .1), fundo=-.5)
    r = m.r
    for x, y, z, q, c0, c1 in ((-.24, -.2, .32, .115, '#7f8fe8', '#c3cdff'), (.05, -.29, .3, .12, '#9a7fe0', '#dcc9ff'), (.28, -.15, .33, .11, '#6f9bea', '#bfe0ff'),
                               (-.08, .02, .48, .13, '#8b86e6', '#d3cfff'), (.2, .1, .46, .115, '#a884e2', '#e6d2ff'), (-.26, .14, .4, .11, '#6f9bea', '#bfe0ff')):
        o = Vector((x, y, z))
        for i in range(24):
            h = 1 - 1.5 * (i + .5) / 24
            a, k = i * 2.39996, math.sqrt(max(0, 1 - h * h))
            u = Vector((k * math.cos(a), k * math.sin(a), h))
            m.flor(o + u * q, u, 4, .038, .023, c0, tom_hex(c1, r.uniform(.92, 1)), 8, -20, giro=i)
    m.v = [(x, y, max(z, 0)) for x, y, z in m.v]  # nenhuma folha abaixo do chao
    modelo('bush_b', [*miolos(base, '#2b7a45', '#4da552', 1, 2),
                      *[ico('#6a78c9', .1, p, sub=2, smooth=True) for p in ((-.24, -.2, .32), (.05, -.29, .3), (.28, -.15, .33), (-.08, .02, .48), (.2, .1, .46), (-.26, .14, .4))], m.obj()])


def tom_hex(h, k):
    h = h.lstrip('#')
    return '#' + ''.join(f'{min(255, round(int(h[i:i + 2], 16) * k)):02x}' for i in (0, 2, 4))


def tufo_folhas(m, pes, n=4, comp=.26, larg=.026, semente=0):
    """Folhas na base de cada pe'."""
    for j, (x, y) in enumerate(pes):
        for i in range(n):
            g = 360 * (i + .3 * j) / n + m.r.uniform(-22, 22) + semente
            m.lamina((x + .012 * math.cos(math.radians(g)), y + .012 * math.sin(math.radians(g)), 0), g, comp * m.r.uniform(.75, 1.15), larg,
                     m.r.uniform(62, 80), m.r.uniform(-95, -60))


def flores():
    # tulipas
    m = Malha(11)
    pes = [(-.17, .07, .37, -.03, 1), (.06, .16, .43, .02, 1.05), (.19, -.05, .31, .04, .92), (-.04, -.15, .26, -.01, .88)]
    tufo_folhas(m, [(x, y) for x, y, *_ in pes], 3, .3, .034)
    for x, y, h, dx, e in pes:
        p, d = m.caule(x, y, h, dx, -.03, .012)
        for k, (ab, cv, c0, c1) in enumerate(((62, 42, '#c8323c', '#ff7a68'), (70, 38, '#d9444a', '#ff9d86'))):
            m.flor(p, d, 3, .175 * e, .068 * e, c0, c1, ab, cv, giro=k * math.pi / 3 + x * 7, ponta=.25)
        m.botao(p - d * .012, d, .032 * e, .05, rgb('#7fbf52'), rgb('#c8323c'), 6)
    modelo('flower_red', [m.obj()])

    # girassoizinhos
    m = Malha(12)
    pes = [(-.15, .1, .45, -.02, 1.08), (.17, .05, .35, .03, .95), (.0, -.15, .27, 0, .86)]
    for x, y, h, dx, e in pes:
        p, d = m.caule(x, y, h, dx, -.03, .014)
        for i in range(4):
            m.lamina((x + dx * .3, y, h * (.12 + .17 * i)), 90 * i + 40 + x * 200, .17 * e, .048, 45, -70, '#3f8a3c', '#8fd05e', 4, .45)
        eixo = (d + Vector((0, -.75, .1))).normalized()
        m.flor(p, eixo, 11, .125 * e, .03 * e, '#f5a623', '#ffdf5c', 4, -14, ('#6d4426', '#b5793a'), .056 * e, .03, camadas=2, ponta=.15)
    modelo('flower_yellow', [m.obj()])

    # nemofilas azuis: muitas e baixinhas
    m = Malha(13)
    pes = [(-.2, .1, .25), (-.03, .17, .31), (.17, .13, .27), (-.12, -.06, .29), (.08, -.02, .34), (.23, -.08, .22), (-.02, -.2, .2), (-.24, -.14, .17)]
    tufo_folhas(m, [(x, y) for x, y, _ in pes], 3, .17, .024)
    for x, y, h in pes:
        p, d = m.caule(x, y, h, x * .15, -.02, .008)
        m.flor(p, d + Vector((0, -.45, 0)), 5, .078, .042, '#e8f0ff', '#5f86ec', 22, -22, ('#ffd75e', '#fff3b8'), .016, .014, giro=x * 30, ponta=.55)
    modelo('flower_blue', [m.obj()])

    # cosmos rosa
    m = Malha(14)
    pes = [(-.18, .07, .38, -.03, 1), (.05, .16, .45, .02, 1.05), (.2, -.02, .33, .04, .95), (-.05, -.14, .28, 0, .9), (.13, -.2, .2, .02, .75)]
    tufo_folhas(m, [(x, y) for x, y, *_ in pes], 4, .22, .015)
    for x, y, h, dx, e in pes:
        p, d = m.caule(x, y, h, dx, -.02, .009)
        m.flor(p, d + Vector((0, -.6, 0)), 8, .115 * e, .04 * e, '#f0639a', '#ffc0da', 14, -18, ('#f2a52c', '#ffe38a'), .026, .022, giro=y * 20, ponta=.62)
    modelo('flower_pink', [m.obj()])

    # margaridas
    m = Malha(15)
    pes = [(-.2, .08, .33, -.02, .95), (0, .17, .39, 0, 1), (.19, .08, .34, .03, .95), (-.07, -.07, .29, -.01, 1), (.13, -.14, .24, .02, .88), (-.2, -.16, .18, -.02, .8)]
    tufo_folhas(m, [(x, y) for x, y, *_ in pes], 4, .19, .024)
    for x, y, h, dx, e in pes:
        p, d = m.caule(x, y, h, dx, -.02, .009)
        m.flor(p, d + Vector((0, -.55, 0)), 13, .092 * e, .017 * e, '#f3ead6', '#fffdf6', 8, -16, ('#f0a22e', '#ffd75e'), .034 * e, .026, giro=x * 20, ponta=.55)
    modelo('flower_white', [m.obj()])

    # lavandas
    m = Malha(16)
    pes = [(-.2, .06, .44), (-.07, .15, .5), (.09, .13, .47), (.21, .03, .41), (-.11, -.07, .42), (.06, -.05, .48), (.15, -.15, .35), (-.03, -.19, .33), (-.23, -.12, .31)]
    tufo_folhas(m, [(x, y) for x, y, _ in pes], 4, .22, .014)
    for x, y, h in pes:
        p, d = m.caule(x, y, h, x * .3, y * .2, .008, '#5c9a55', '#86b86c')
        for i in range(8):
            t = i / 7
            for k in range(4):
                g = math.tau * k / 4 + i * .8
                u = Vector((math.cos(g), math.sin(g), .45)).normalized()
                b = p - d * h * .46 * (1 - t)
                c = mistura(rgb('#6a42b5'), rgb('#cda9f7'), t * .8 + m.r.uniform(0, .25))
                q = .052 * (1.12 - .6 * t)
                m.folha(b, u, (d - u * d.dot(u)).normalized(), q, q * .42, tom(c, .8), c, (u + UP * .4).normalized(), -.2)
    modelo('flower_purple', [m.obj()])


def palmeira():
    m = Malha(21)
    eixo = [Vector((-.16 + .38 * t ** 1.5, 0, 2.05 * t)) for t in [i / 11 for i in range(12)]]
    # tronco em aneis: cada gomo abre em cima
    n, vs, cs, ns, fs = 10, [], [], [], []
    for i, p in enumerate(eixo[:-1]):
        q, t = eixo[i + 1], i / 11
        r = .135 - .06 * t + (.05 * (1 - t * 6) if t < .16 else 0)
        for z, k, c in ((p, r * .88, '#8a6141'), (p.lerp(q, .82), r * 1.08, '#c9a072'), (q, r * .86, '#a97d54')):
            for a in range(n):
                g = math.tau * a / n
                u = Vector((math.cos(g), math.sin(g), 0))
                vs.append(z + u * k); ns.append(u); cs.append(rgb(c))
    for k in range(len(vs) // n - 1):
        fs += [(k * n + a, k * n + (a + 1) % n, k * n + n + (a + 1) % n, k * n + n + a) for a in range(n)]
    m.add(vs, fs, cs, ns)
    topo = eixo[-1]
    for i in range(11):  # frondes: nervura curva com foliolos dos dois lados
        g = math.radians(360 * i / 11 + (9 if i % 2 else -4))
        rad, comp = Vector((math.cos(g), math.sin(g), 0)), (1.12 if i % 2 else .98)
        lado = UP.cross(rad)
        p, e0, cai = Vector(topo), (52 if i % 2 else 26), (112 if i % 2 else 98)
        ps, passos = [p], 13
        for k in range(passos):
            e = math.radians(e0 - cai * (k + .5) / passos)
            p = p + (rad * math.cos(e) + UP * math.sin(e)) * comp / passos
            ps.append(p)
        m.tubo(ps[::3] + [ps[-1]], (.02, .017, .013, .009, .004, .003), '#8fae4a', '#b7dd6b', 4)
        for k in range(1, passos + 1):
            t = k / passos
            d0 = (ps[k] - ps[k - 1]).normalized()
            c = .34 * math.sin(math.pi * min(1, .16 + .84 * t)) ** .7 + .05
            for s in (-1, 1):
                d = (d0 * (.55 + .5 * t) + lado * s - UP * .34).normalized()
                nor = d.cross(d0 * s).normalized()
                if nor.z < 0:
                    nor = -nor
                cor = mistura(rgb('#2f8646'), rgb('#7fcf5c'), .3 + .5 * (i % 2) + m.r.uniform(-.12, .2))
                m.folha(ps[k - 1].lerp(ps[k], .5), d, nor, c, .034, tom(cor, .78), tom(cor, 1.12), (UP * .8 + rad * .35 + nor * .3).normalized(), .35)
    p = [m.obj()]
    for a in (30, 150, 270):
        c = (topo.x + .12 * math.cos(math.radians(a)), .12 * math.sin(math.radians(a)), topo.z - .1)
        p.append(ball('#6d4529', (.09, .09, .1), c, seg=8, rings=6, top='#a4764c'))
    modelo('palm', p)


def pinheiro():
    m = Malha(31)
    p = [tronco(.7, .17, .1, n=10, raizes=4)]
    andares = ((.36, .7, .5), (.72, .63, .48), (1.07, .54, .45), (1.4, .44, .42), (1.71, .33, .38), (1.99, .22, .36))
    c0, c1, c2 = rgb('#1f6246'), rgb('#3f9560'), rgb('#9adf8c')
    for j, (z, r, h) in enumerate(andares):
        p.append(torno('#1d5a41', [(r * .5, .1), (r * .74, .06), (r * .3, h * .75), (0, h)], 9, (0, 0, z), '#2f7d52', tampa=False))
        for f, (k, comp) in enumerate(((.98, .3), (.76, .3), (.54, .28), (.32, .26))):  # do beiral para cima
            n = max(7, round((36 * k + 6) * r / .7 * 1.05))
            for i in range(n):
                g = math.tau * (i + .5 * f) / n + j * .7 + m.r.uniform(-.06, .06)
                rad = Vector((math.cos(g), math.sin(g), 0))
                q = r * k
                e = math.radians(-34 - 12 * f + m.r.uniform(-9, 9))
                d = rad * math.cos(e) + UP * math.sin(e)
                nor = (rad * -math.sin(e) + UP * math.cos(e))
                cc = comp * (.55 + .6 * r) * m.r.uniform(.88, 1.12)
                base = Vector((0, 0, z + .1 + h * .75 * (1 - k))) + rad * (q - cc * .72)
                t = .26 + .06 * j + .08 * f + m.r.uniform(-.12, .12)
                cor = mistura(c0, c1, t * 1.6)
                m.folha(base, d, nor, cc, .058 + .03 * r, tom(cor, .75), mistura(cor, c2, .45 + .05 * j), (rad * .75 + UP * .6 + nor * .15).normalized(), .12)
    for i in range(6):  # ponteiro
        g = math.tau * i / 6
        rad = Vector((math.cos(g), math.sin(g), 0))
        m.folha(Vector((0, 0, 2.3)), (rad * .35 + UP).normalized(), (rad - UP * .35).normalized(), .17, .03, c1, c2, (rad + UP * .6).normalized(), .1)
    modelo('pine', p + [m.obj()])


def vaso_flor():
    c = [torno('#c97a58', [(.2, 0), (.27, .3)], 10, tampa=False, top='#de9470'),
         torno('#de9470', [(.3, .28), (.31, .37), (.25, .37)], 10, base=True, tampa=False, top='#eeb090'),
         *moita([(0, 0, .42, .27, .27, .17), (-.13, -.1, .43, .15, .15, .12), (.14, -.08, .43, .15, .15, .12)], 210, .14, .05, 6)]
    m = Malha(8)
    for x, y, z, cor, luz in ((-.18, -.2, .54, '#ff6f61', '#ffb3a1'), (.14, -.24, .53, '#ffb52e', '#ffe38a'), (0, -.06, .63, '#ff6fa8', '#ffc4dc'),
                              (.23, .02, .56, '#efe4cf', '#fffdf6'), (-.23, .05, .56, '#9b6bd8', '#dcc0f7'), (.13, .22, .54, '#ff6f61', '#ffb3a1'),
                              (-.1, .23, .55, '#ffb52e', '#ffe38a')):
        e = Vector((x, y - .03, .3))
        m.flor((x, y, z), e, 7, .1, .037, cor, luz, 18, -28, ('#f0a22e', '#ffe38a'), .026, .022, giro=x * 13, camadas=2)
    modelo('flowerpot', c + [m.obj()])


def relva():
    m = Malha(41)
    for x, y, h, e in ((-.05, .03, .12, .68), (.05, -.02, .09, .58)):
        p, d = m.caule(x, y, h, x * .3, 0, .006)
        m.flor(p, d + Vector((0, -.4, 0)), 6, .046 * e, .02 * e, '#e9e4dc', '#ffffff', 15, -20, ('#ffc23d', '#ffe38a'), .014, .012)
    modelo('relva_flor', [m.obj()])
    m = Malha(43)  # trevos: tres folhinhas de coracao com a risca clara; um deles tem quatro
    for x, y, h, e, n in ((-.09, .05, .13, 1, 3), (.03, .1, .115, .9, 3), (.11, .01, .135, 1.05, 3), (-.02, -.05, .145, 1.1, 4), (-.13, -.09, .11, .85, 3), (.09, -.11, .115, .95, 3)):
        m.tubo([(x * .7, y * .7, 0), (x, y, h)], (.006, .005), '#3f8a3c', '#6db04a', 3)
        for i in range(n):
            g = math.tau * i / n + x * 20
            d = Vector((math.cos(g), math.sin(g), .12)).normalized()
            s = UP.cross(d).normalized()
            q, o = .075 * e, Vector((x, y, h))
            c0, c1 = rgb('#b4e586'), rgb('#45a24a')
            m.add([o, o + d * q * .6 + s * q * .52, o + d * q * 1.05 + s * q * .36, o + d * q * .84 - UP * .004, o + d * q * 1.05 - s * q * .36, o + d * q * .6 - s * q * .52],
                  [(0, 1, 2, 3), (0, 3, 4, 5)], [c0, c1, tom(c1, 1.25), tom(c0, .9), tom(c1, 1.25), c1], [(UP + d * .2).normalized()] * 6)
    modelo('relva_trevo', [m.obj()])
    m = Malha(42)  # samambaia
    for i in range(7):
        g = math.radians(360 * i / 7 + 11 * (i % 2))
        rad = Vector((math.cos(g), math.sin(g), 0))
        lado, p, comp = UP.cross(rad), Vector((0, 0, .01)), .38 if i % 2 else .33
        for k in range(8):
            e = math.radians(72 - 105 * (k + .5) / 8)
            d0 = rad * math.cos(e) + UP * math.sin(e)
            q = p + d0 * comp / 8
            for s in (-1, 1):
                d = (lado * s + d0 * .5).normalized()
                cor = mistura(rgb('#25703a'), rgb('#5fb552'), k / 8)
                m.folha(p, d, (UP - d * d.z).normalized(), .1 * math.sin(math.pi * (.2 + .78 * k / 8)) + .012, .02, tom(cor, .8), cor, (UP + rad * .3).normalized(), .2)
            p = q
    modelo('relva_feto', [m.obj()])
    p = []  # cogumelos
    for x, y, h, r in ((-.05, .02, .1, .062), (.06, -.03, .065, .045), (.025, .07, .05, .034)):
        p += [torno('#f6ead2', [(r * .36, 0), (r * .28, h)], 6, (x, y, 0), tampa=False),
              torno('#c9483f', [(r * .3, h * .86), (r, h * .9), (r * .86, h + r * .45), (r * .45, h + r * .78), (0, h + r * .86)], 8, (x, y, 0), top='#f07a62')]
        for a in (-100, -20, 70, 160):
            g = math.radians(a)
            p.append(gema('#fff6e6', r * .17, (x + r * .62 * math.cos(g), y + r * .62 * math.sin(g), h + r * .62)))
    modelo('relva_cogumelo', p)


if __name__ == '__main__':
    reset()
    for f in (arvores, pomar, muda, broto, fruta, frutas, moitas, flores, palmeira, pinheiro, vaso_flor, relva):
        f()
    export('flora')
