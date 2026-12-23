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
                              (.23, .02, .56, '#efe4cf', '#fffdf6'), (-.22, .07, .57, '#9b6bd8', '#dcc0f7'), (.06, .19, .58, '#ff6f61', '#ffb3a1')):
        e = Vector((x, y - .12, .3))
        m.flor((x, y, z), e, 7, .1, .037, cor, luz, 18, -28, ('#f0a22e', '#ffe38a'), .026, .022, giro=x * 13, camadas=2)
    modelo('flowerpot', c + [m.obj()])


def relva():
    m = Malha(41)
    for x, y, h, e in ((-.05, .03, .12, .68), (.05, -.02, .09, .58)):
        p, d = m.caule(x, y, h, x * .3, 0, .006)
        m.flor(p, d + Vector((0, -.4, 0)), 6, .046 * e, .02 * e, '#e9e4dc', '#ffffff', 15, -20, ('#ffc23d', '#ffe38a'), .014, .012)
    modelo('relva_flor', [m.obj()])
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
    for f in (arvores, muda, broto, fruta, moitas, flores, palmeira, pinheiro, vaso_flor, relva):
        f()
    export('flora')
