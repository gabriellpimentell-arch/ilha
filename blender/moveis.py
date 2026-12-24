import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from objetos import *  # formas extras, cores e modelo(); nao constroi nada ao importar
from praca import Obra, ret, redondo, girar, arco, coracao, MEL, MEL2, DOURADO, DOURADO2

# Moveis da casa -> assets/moveis.glb. Frente = -Y, origem no chao no centro da pegada.
# picture e window: origem no centro, costas em y=0 (z=0 no jogo).

CREME, TURQUESA, TURQUESA2 = '#f3e2c0', '#4fb4c2', '#8fe0e6'


def cama():
    modelo('bed', [
        prisma(MADEIRA, espelha([(.55, 0), (.55, .62), (.42, .78), (.2, .84)]), .88, .95, top=MADEIRA2),
        prisma(MADEIRA, espelha([(.55, 0), (.55, .36), (.42, .46), (.2, .49)]), -.95, -.88, top=MADEIRA2),
        box(TRONCO, (1.04, 1.8, .18), (0, 0, .19)),
        box(BRANCO, (1.0, 1.76, .16), (0, 0, .32), bevel=.04),
        box(CORAL, (1.06, 1.15, .17), (0, -.295, .335), bevel=.04, top=CORAL2),
        box(CREME, (1.08, .18, .035), (0, .23, .4275), top=BRANCO),
        ball('#dfeef2', (.32, .17, .08), (0, .62, .45), seg=8, rings=5, top=BRANCO)])


def tv():
    p = [box(CORAL, (.7, .36, .46), (0, 0, .29), bevel=.05, top=CORAL2),
         box(BRANCO, (.47, .03, .35), (-.08, -.178, .29)),
         disco(BRANCO, .035, -.185, .25, .4, .04, 6),
         disco(OURO, .035, -.185, .25, .29, .04, 6),
         box(ESCURO, (.1, .02, .02), (.25, -.182, .19)),
         box(ESCURO, (.1, .02, .02), (.25, -.182, .15))]
    for s in (-1, 1):
        p.append(box(TRONCO, (.07, .26, .08), (s * .22, 0, .04)))
        p.append(cone(ESCURO, .009, .009, .3, (s * .07, 0, .65), (0, s * 25, 0), 4, smooth=False))
        p.append(gema(OURO, .028, (s * .135, 0, .79)))
    modelo('tv', p, screen=([box('#9fdde4', (.4, .03, .28), (-.08, -.19, .29), top='#d8f6f4')],
                            (-.08, -.19, .29)))


def rack():
    p = [box(MADEIRA, (1, .45, .06), (0, 0, .37), top=MADEIRA2),
         box(TRONCO, (.92, .4, .25), (0, 0, .22), top='#b8845a')]
    for s in (-1, 1):
        p.append(box(MADEIRA, (.42, .03, .19), (s * .225, -.2, .22), top=MADEIRA2))
        p.append(gema(OURO, .025, (s * .07, -.225, .23)))
        p += [box(TRONCO, (.07, .07, .12), (s * .4, y, .06)) for y in (-.14, .14)]
    modelo('tvstand', p)


def sofa():
    p = [box('#5f9f55', (1.4, .62, .22), (0, -.01, .11)),
         box('#69b055', (1.4, .2, .64), (0, .25, .34), bevel=.05, top='#8fce70')]
    for s in (-1, 1):
        p.append(box('#7fc263', (.6, .5, .14), (s * .305, -.085, .25), bevel=.03, top='#a3da82'))
        p.append(box('#62a852', (.17, .68, .46), (s * .665, -.01, .23), bevel=.04, top='#8fce70'))
    modelo('sofa', p)


def mesa():
    p = [box(MADEIRA, (.9, .9, .07), (0, 0, .465), bevel=.03, top=MADEIRA2),
         box(TRONCO, (.7, .7, .07), (0, 0, .41)),
         box(BRANCO, (.46, .46, .012), (0, 0, .506), (0, 0, 45)),
         box('#ff9d89', (.26, .26, .012), (0, 0, .518), (0, 0, 45))]
    for x in (-.33, .33):
        p += [cone(TRONCO, .032, .045, .45, (x, y, .225), seg=6, top=MADEIRA) for y in (-.33, .33)]
    modelo('table', p)


def cadeira():
    """Pes torneados, assento com almofada de debrum e encosto de travessa curva com coracao vazado."""
    m = Obra(3, .05)
    c, t = '#a9683a', '#dc9f63'
    for s in (-1, 1):
        for y, inc in ((-.155, -1), (.15, 1)):
            M = girar((s * .168, y, 0)) @ Matrix.Shear('XY', 4, (-s * .06, -inc * .05))
            m.gira([(.02, 0, .8), (.026, .02), (.02, .045, .85), (.032, .11, 1.05), (.026, .165), (.034, .19, 1.08), (.024, .205, .85), (.03, .25)], 8, c, t, M=M, tampa=False)
        m.varre([(s * .165, -.15, .1), (s * .165, .15, .1)], redondo(.012, 6), c, t, ch=0)
        m.varre([(s * .165, .165, .25), (s * .172, .178, .42), (s * .185, .2, .6), (s * .188, .206, .665)], redondo(.024, 8), c, t, esc=[1.05, .95, .9, .8], ch=0)
        m.bola((s * .189, .207, .685), .03, DOURADO, DOURADO2, 8, 5)
    m.varre([(-.165, 0, .1), (.165, 0, .1)], redondo(.012, 6), c, t, ref=(0, 1, 0), ch=0)
    m.peca(*anel_macio([(.2, .195, .06, .225), (.222, .215, .07, .238), (.222, .215, .07, .26), (.205, .2, .06, .27)]), c, t)
    # almofada com debrum e botao
    m.peca(*anel_macio([(.165, .16, .05, .268), (.188, .18, .06, .278), (.188, .18, .06, .29), (.16, .15, .05, .305), (.08, .075, .04, .307), (.02, .02, .012, .3)], -.012), '#e2705a', '#ffa590')
    m.varre([(x * .191, y * .183 - .012, .284) for x, y in ((math.copysign(abs(math.cos(g)) ** .5, math.cos(g)), math.copysign(abs(math.sin(g)) ** .5, math.sin(g))) for g in (math.tau * i / 20 for i in range(20)))],
            redondo(.008, 4), '#ffe6b8', '#fff6de', ref=(0, 0, 1), ciclo=True)
    m.prego((0, -.012, .302), (0, 0, 1), .018, '#fff0d0', .5, 8)
    # encosto: travessas arqueadas para tras
    curvo = lambda z, r, ax, p, esc=None: m.varre([(ax * k, .2 + (z - .6) * .13 + .02 * (1 - k * k), z + r * (1 - k * k)) for k in (-1, -.6, -.2, .2, .6, 1)], p, MEL, '#f3c58c', ref=(0, 1, 0), esc=esc, ch=0)
    curvo(.6, .035, .188, ret(.03, .105, .013))
    curvo(.37, .01, .172, ret(.024, .045, .01))
    for x in (-.105, -.052, .052, .105):
        m.varre([(x, .19, .375), (x * 1.04, .196, .47), (x * 1.08, .222, .6)], redondo(.0105, 6), c, t, esc=[.8, 1.25, .8], ch=0)
    m.recorte(coracao(0, .49, .042), .19, .214, '#e2705a', '#ff9d89', .008, verso=True)
    for z0, z1 in ((.375, .452), (.52, .6)):
        m.varre([(0, .198, z0), (0, .208, z1)], redondo(.0095, 5), c, t, ch=0)
    m.recorte(coracao(0, .637, .03, 4), .172, .245, DOURADO, DOURADO2, .006, verso=True)
    m.pe(.08, .78)
    modelo('chair', [m.obj()])


def anel_macio(aneis, dy=0.0, n=4):
    """Vertices e faces de um empilhado de cantos redondos: [(meio_x, meio_y, raio, z)...], fechado em cima e embaixo."""
    vs, k = [], 4 * (n + 1)
    for hx, hy, r, z in aneis:
        for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for i in range(n + 1):
                a = math.radians(90 * q + 90 * i / n)
                vs.append((sx * (hx - r) + r * math.cos(a), sy * (hy - r) + r * math.sin(a) + dy, z))
    fs = [(j * k + i, j * k + (i + 1) % k, j * k + k + (i + 1) % k, j * k + k + i) for j in range(len(aneis) - 1) for i in range(k)]
    return vs, fs + [tuple(range(k))[::-1], tuple(range((len(aneis) - 1) * k, len(aneis) * k))]


def tapete():
    # faixas lado a lado, sem sobrepor
    modelo('rug', [
        torno(TURQUESA, [(.9, 0), (.88, .03), (.72, .03)], 20, tampa=False, smooth=False),
        torno(BRANCO, [(.72, .03), (.6, .03)], 20, tampa=False, smooth=False),
        torno(TURQUESA2, [(.6, .03), (.3, .03)], 20, tampa=False, smooth=False),
        torno(OURO, [(.3, .03), (0, .03)], 20, smooth=False)])


def vaso():
    p = [torno(CORAL, [(.14, 0), (.2, .25), (.21, .31), (.17, .31), (.16, .25)], 8,
               tampa=False, top=CORAL2),
         torno('#7a5638', [(.165, .26), (0, .27)], 8)]
    for i in range(7):
        a = i * 360 / 7
        cor = FOLHA if i % 2 else '#6bb954'
        p.append(folha(cor, (0, 0, .25), .52 if i % 2 else .44, .1, a, 68 if i % 2 else 48, .025, top='#9ada72'))
    modelo('plantpot', p)


def estante():
    p = [box(TRONCO, (.94, .03, 1.2), (0, .135, .65))]
    p += [box(MADEIRA, (.04, .35, 1.3), (s * .48, 0, .65), top=MADEIRA2) for s in (-1, 1)]
    p += [box(MADEIRA2, (.94, .33, .04), (0, 0, z)) for z in (.05, .45, .86, 1.27)]
    livros = [(-.38, .47, .26, CORAL), (-.295, .47, .3, TURQUESA), (-.21, .47, .24, OURO), (-.125, .47, .28, FOLHA),
              (.2, .88, .25, '#8f8fd0'), (.285, .88, .29, BRANCO), (.37, .88, .23, CORAL)]
    for x, z, h, cor in livros:
        p.append(box(cor, (.075, .2, h), (x, -.02, z + h / 2 - .005)))
    p += [box('#e8c48f', (.36, .24, .22), (-.22, -.02, .175), top='#f5dcb0'),
          box(TURQUESA2, (.34, .24, .18), (.22, -.02, .155), top='#c5f1f0'),
          torno(TURQUESA, [(.05, .465), (.09, .55), (.04, .66)], 6, (.22, -.02, 0), top=TURQUESA2),
          gema('#ff9d89', .08, (-.25, -.02, .95), BRANCO)]
    modelo('shelf', p)


def abajur():
    """Coluna torneada sobre tres pes de voluta, cupula de gomos com babado e cordinha."""
    m, L = Obra(9, .03), Obra(2, 0)
    c, t = '#96592f', '#d39a5f'
    for i in range(3):
        a = math.tau * i / 3 - math.pi / 2
        o = Vector((math.cos(a), math.sin(a), 0))
        q = [(.03, .2), (.06, .19), (.095, .13), (.13, .06)] + arco(.158, .042, .034, 170, 420, 6, .014)
        m.varre([o * x + UP * z for x, z in q], redondo(.017, 6), c, t, ref=UP.cross(o), esc=[1.2, 1.15, 1, .95] + [1 - .05 * k for k in range(7)], ch=0)
        m.bola(o * .16 + UP * .042, .017, DOURADO, DOURADO2, 5, 3)
    m.gira([(.012, .1, .75), (.03, .125), (.05, .17), (.05, .21, 1.05), (.03, .235, .85), (.045, .26, 1.08), (.045, .275), (.024, .3, .85), (.036, .4, 1.04), (.034, .48), (.019, .62), (.017, .8), (.034, .83, 1.06),
            (.034, .845), (.016, .87, .85), (.015, 1.05)], 10, c, t, tampa=False)
    for z, r in ((.268, .049), (.838, .038), (.245, .036)):
        m.gira([(r * .85, z - .01, .85), (r, z, 1.1), (r * .85, z + .01)], 10, DOURADO, DOURADO2, tampa=False)
    # cupula: o pano acende (no `bulb`); barras, debrum e varetas ficam no corpo
    R = lambda z: .118 + .117 * ((1.37 - z) / .36) ** 1.35
    n, zs = 10, (1.01, 1.09, 1.2, 1.3, 1.37)
    gomo = lambda a, z: 1 + .03 * (abs(math.sin(a * n / 2)) - .6)
    L.gira([(R(z), z) for z in zs], 30, LUZ, '#fff6d2', giro=0, onda=gomo, tampa=False)
    L.gira([(.05, 1.03), (R(1.01) - .012, 1.01)][::-1], 20, LUZ, tampa=False)
    for i in range(n):
        a = math.tau * i / n
        o = Vector((math.cos(a), math.sin(a), 0))
        m.varre([o * (R(z) * .985) + UP * z for z in (1.01, 1.17, 1.37)], redondo(.006, 3), CORAL, CORAL2, ref=UP.cross(o), ch=0)
    m.gira([(R(1.37) - .003, 1.352, .85), (R(1.37) + .009, 1.36), (R(1.37) + .008, 1.378, 1.1), (R(1.37) - .012, 1.384), (.03, 1.376, .9)], 20, CORAL, CORAL2)
    k = 40  # babado de meias-luas
    vs = [(q * math.cos(math.tau * i / k), q * math.sin(math.tau * i / k), z - (abs(math.sin(math.pi * i / 4)) * .03 if j == 2 else 0))
          for j, (q, z) in enumerate(((R(1.05) + .002, 1.05), (R(1.01) + .011, 1.02), (R(1.01) + .014, .995))) for i in range(k)]
    fs = [(j * k + (i + 1) % k, j * k + i, j * k + k + i, j * k + k + (i + 1) % k) for j in (0, 1) for i in range(k)]
    m.peca(vs, fs, CORAL, CORAL2, solto=None)
    m.peca(vs, [f[::-1] for f in fs[k:]], '#b9503f', solto=None)
    for i in range(k // 8):
        a = math.tau * (i + .3) / (k // 8)
        m.bola((.249 * math.cos(a), .249 * math.sin(a), .957), .011, DOURADO, DOURADO2, 5, 4)
    m.gira([(.014, 1.375, .8), (.012, 1.39), (.03, 1.405, 1.05), (.022, 1.43, 1.1), (0, 1.445, 1.15)], 10, DOURADO, DOURADO2)
    m.varre([(.09, -.09, 1.01), (.092, -.092, .84)], redondo(.004, 3), '#fff0d0', ch=0)
    m.bola((.092, -.092, .825), (.014, .014, .02), CORAL, CORAL2, 6, 4)
    m.pe(.08, .8)
    modelo('floorlamp', [m.obj()], bulb=([L.obj()], (0, 0, 1.18)))


def quadro():
    modelo('picture', [
        box(MADEIRA, (.62, .04, .47), (0, -.02, 0), top=MADEIRA2),
        box('#a9e3ea', (.52, .03, .37), (0, -.037, 0), top='#e6f8f4'),
        disco(OURO, .055, -.052, .13, .08, .02, 8),
        prisma(FOLHA2, [(-.26, -.185), (.26, -.185), (.26, -.05), (.12, -.01), (-.06, -.09), (-.26, -.03)],
               -.074, -.04),
        torno(TRONCO, [(.012, -.1), (.012, -.02)], 3, (-.15, -.075, 0), tampa=False),
        gema(FOLHA, .05, (-.15, -.07, .01))])


def janela_dentro():
    p = [box(BRANCO, (.94, .07, .94), (0, -.035, 0)),
         box('#aee7ee', (.78, .07, .78), (0, -.05, 0), top='#e9faf6'),
         box(BRANCO, (.05, .07, .78), (0, -.064, 0)),
         box(BRANCO, (.78, .07, .05), (0, -.076, 0)),
         box(MADEIRA, (1.04, .16, .06), (0, -.08, -.49), top=MADEIRA2),
         box(TRONCO, (1.2, .04, .04), (0, -.14, .54))]
    for s in (-1, 1):
        q = [(.3, .53), (.36, -.1), (.42, -.4), (.58, -.4), (.56, .53)]
        pts = [(x, z) for x, z in reversed(q)] if s > 0 else [(-x, z) for x, z in q]
        p.append(prisma('#ff9d89', pts[::-1], -.175, -.125, top='#ffc2b0'))
        p.append(box(OURO, (.24, .08, .05), (s * .47, -.15, -.16)))
        p.append(box(TRONCO, (.04, .13, .03), (s * .52, -.065, .54)))  # suporte do varao
        p.append(gema(OURO, .04, (s * .61, -.14, .54)))
    modelo('window', p)


def fogao():
    p = [box(BRANCO, (.7, .56, .6), (0, 0, .34), bevel=.03),
         box(TRONCO, (.62, .48, .08), (0, 0, .04)),
         box('#8b9599', (.64, .5, .03), (0, 0, .64)),
         box(BRANCO, (.68, .06, .2), (0, .235, .72), top=CREME),
         box(TURQUESA, (.54, .03, .3), (0, -.28, .28), top=TURQUESA2),
         box('#ffb45e', (.36, .03, .14), (0, -.292, .27), top=OURO),
         box(METAL, (.44, .04, .03), (0, -.31, .4))]
    for x in (-.17, .17):
        p.append(torno(ESCURO, [(.11, .65), (.1, .67)], 8, (x, -.04, 0), smooth=False))
        p.append(gema(CORAL, .032, (x, -.285, .54)))
    # panelinha
    p.append(torno(CORAL, [(.1, .668), (.11, .78)], 8, (-.17, -.04, 0), top=CORAL2))
    p.append(gema(OURO, .025, (-.17, -.04, .795)))
    modelo('stove', p)


def geladeira():
    modelo('fridge', [
        box('#79c9d2', (.66, .52, 1.26), (0, .03, .67), bevel=.04, top='#b5ecec'),
        box(TRONCO, (.56, .42, .08), (0, .03, .04)),
        box('#8fd9df', (.6, .07, .74), (0, -.245, .46), bevel=.025, top='#b5ecec'),
        box('#a6e5e8', (.6, .07, .34), (0, -.245, 1.05), bevel=.025, top='#d0f5f3'),
        box(BRANCO, (.04, .05, .24), (-.23, -.295, .66)),
        box(BRANCO, (.04, .05, .16), (-.23, -.295, 1.02)),
        box(OURO, (.09, .02, .09), (.1, -.282, 1.06)),
        gema(CORAL, .03, (.19, -.285, .98))])


def radio():
    p = [box(MADEIRA, (.35, .16, .2), (0, 0, .12), bevel=.025, top=MADEIRA2),
         disco(CREME, .062, -.08, -.085, .12, .03, 8),
         disco(TRONCO, .035, -.09, -.085, .12, .03, 8),
         box(LUZ, (.12, .02, .05), (.075, -.08, .155)),
         gema(CORAL, .022, (.045, -.09, .085)),
         gema(CORAL, .022, (.11, -.09, .085)),
         cone(METAL, .005, .005, .18, (.15, .03, .29), (0, 20, 0), 4, smooth=False)]
    p += [box(TRONCO, (.05, .12, .04), (s * .11, 0, .02)) for s in (-1, 1)]
    modelo('radio', p)


def armario():
    p = [box(MADEIRA, (1, .5, 1.3), (0, .02, .73), bevel=.03, top=MADEIRA2),
         prisma(TRONCO, espelha([(.53, 1.34), (.53, 1.42), (.3, 1.5), (.1, 1.53)]), -.26, .28, top='#b8845a'),
         gema(CORAL, .05, (0, -.265, 1.44))]
    for s in (-1, 1):
        p.append(box(MADEIRA2, (.43, .04, .84), (s * .225, -.23, .9), top=CREME))
        p.append(box(MADEIRA2, (.43, .04, .24), (s * .225, -.23, .28)))
        p.append(gema(OURO, .028, (s * .06, -.265, .86)))
        p.append(gema(OURO, .028, (s * .225, -.265, .28)))
        p.append(box(TRONCO, (.1, .44, .1), (s * .42, .02, .05)))
    modelo('wardrobe', p)


def capacho():
    modelo('doormat', [
        box(TERRA, (.8, .5, .02), (0, 0, .01)),
        box('#e2bd86', (.68, .38, .02), (0, 0, .021)),
        folha(FOLHA, (-.14, 0, .033), .28, .08, 0, 0, .01, top=FOLHA2)])


if __name__ == '__main__':
    reset()
    for f in (cama, tv, rack, sofa, mesa, cadeira, tapete, vaso, estante, abajur, quadro,
              janela_dentro, fogao, geladeira, radio, armario, capacho):
        f()
    fila(['doormat', 'rug', 'radio', 'tv', 'picture', 'window',
          'table', 'chair', 'tvstand', 'sofa', 'bed', 'plantpot',
          'stove', 'fridge', 'shelf', 'wardrobe', 'floorlamp'], 6, 1.9, 2.1)
    bpy.data.objects['picture'].location.z = .6
    bpy.data.objects['window'].location.z = .7
    bpy.context.view_layer.update()
    export('moveis')
    boneco(4.75, 4.2)
    preview('moveis', target=(0, 2.1, .6), dist=20, elev=32, azim=-12, ortho=13)
    preview('moveis_frente', target=(-1, 0, .4), dist=12, elev=25, azim=-15, ortho=8)
    preview('moveis_fundo', target=(0, 4.2, .7), dist=12, elev=20, azim=-15, ortho=11.5)
