import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from objetos import *  # formas extras, cores e modelo(); nao constroi nada ao importar
from moveis import *   # kit Movel, cores e alturas

# Mobilia das lojas e da prefeitura -> assets/lojas.glb (0.8). Frente = -Y, origem no chao no centro da pegada.
# sala_cartaz_*, sala_brasao, sala_relogio, sala_ervas, sala_lousa e sala_bando_*: origem no centro, costas em y=0.

BALCAO = .78     # altura dos balcoes (o dono aparece por cima)
VERDE, VERDE2 = '#3f9482', '#74cdb8'
LILAS, LILAS2 = '#8f74bd', '#c2aae2'
ROSA, ROSA2 = '#e383a8', '#ffc0d5'
AZUL, AZUL2 = '#4d72a8', '#86a9d6'
CARMIM, CARMIM2 = '#a8483f', '#d9705f'
NOBRE, NOBRE2 = '#7d4233', '#b56c4f'
CREME, CREME2 = '#f1e2c4', '#fffaf0'
CAIXA, CAIXA2 = '#c78a4d', '#f0c288'
VERDURA, VERDURA2 = '#5c9a45', '#9bd06c'


# ---------- pecas repetidas ----------
def par(m, nome):
    """O movel e o seu espelho (<nome>_b), para ladearem o dono da loja."""
    modelo(nome, [m.obj()])
    m.v = [(-x, y, z) for x, y, z in m.v]
    m.n = [(-x, y, z) for x, y, z in m.n]
    m.f = [f[::-1] for f in m.f]
    modelo(nome + '_b', [m.obj()])


def balcao(m, w, corpo, tampo_, quadro_, n=3):
    """Base de atendimento com rodape recuado, almofadas na frente e tampo de quina redonda."""
    h = BALCAO
    m.bloco((0, .02, .045), (w - .08, .44, .09), PAU_E, '#96603a', .01)
    m.bloco((0, .01, (h - .06 + .08) / 2), (w, .5, h - .14), *corpo, .025)
    m.bloco((0, .0, .105), (w + .03, .53, .05), *corpo, .016)
    m.fofa((0, 0, h - .035), (w + .12, .6, .07), *tampo_, .03, 3)
    m.bloco((0, -.005, h - .085), (w + .05, .535, .04), *quadro_, .012)
    for i in range(n):
        m.painel(((i - (n - 1) / 2) * w / n, -.24, .4), w / n - .06, .46, *corpo, .035, miolo=quadro_[0], miolo2=quadro_[1])
    for s in (-1, 1):
        m.painel((s * w / 2, .01, .4), .4, .46, *corpo, .04, (0, s, 0), quadro_[0], quadro_[1])


def registradora(m, x, y, z, c=TERRACOTA, c2=TERRACOTA2):
    """Caixa registradora antiga, com teclas redondas, visor e manivela."""
    M = girar((x, y, z))
    m.fofa((0, .0, .045), (.31, .27, .09), c, c2, .03, 2, M)
    m.painel((0, -.136, .045), .24, .055, c, c2, .01, esp=.01, M=M)
    m.fofa((0, .05, .15), (.29, .15, .15), c, c2, .04, 2, M)
    m.fofa((0, .055, .245), (.2, .06, .075), DOURADO, DOURADO2, .02, 2, M)
    m.chapa([(-.08, .222), (.08, .222), (.08, .268), (-.08, .268)], .0235, '#fff6dc', None, M)
    for i in range(3):
        m.chapa(curva(lambda a: .011, 6, -.04 + i * .04, .245), .0225, (TERRACOTA, TEAL, MOSTARDA)[i], None, M)
    for i in range(4):
        for j in range(2):
            m.gira([(.017, 0, .8), (.017, .012), (0, .016, 1.1)], 7, '#fff3d8', '#fffdf6', M=M @ girar((-.08 + i * .053, -.045 - j * .045, .092 + (1 - j) * .012), 14))
    m.varre([(.145, .05, .15), (.18, .05, .15), (.185, .03, .2)], redondo(.008, 5), DOURADO, DOURADO2, ref=(0, 1, 0), ch=0, M=M)
    m.bola((.186, .028, .21), .017, PAU, PAU2, 7, 4, M)


def sineta(m, x, y, z):
    m.gira([(.045, 0, .8), (.046, .012), (.04, .016), (.038, .022, .9), (.03, .045, 1.05), (.012, .056, 1.1), (.008, .066), (0, .07, 1.1)], 12, DOURADO, DOURADO2, (x, y, z))


def frasco(m, x, y, z, tipo, cor, cor2, e=1.0):
    """Vidros e potes de botica, cada tipo com a sua silhueta."""
    c = (x, y, z)
    if tipo == 0:    # garrafinha de rolha
        m.gira([(.04 * e, 0, .75), (.046 * e, .012), (.046 * e, .11 * e, 1.03), (.02 * e, .15 * e, 1.05), (.018 * e, .185 * e)], 8, cor, cor2, c, tampa=False, var=.02)
        m.gira([(.022 * e, .18 * e, .85), (.022 * e, .215 * e, 1.1)], 6, PAU, PAU2, c, var=0)
    elif tipo == 1:  # bojudo
        m.gira([(.032 * e, 0, .75), (.056 * e, .035 * e), (.058 * e, .075 * e, 1.04), (.036 * e, .12 * e, 1.06), (.018 * e, .135 * e), (.018 * e, .17 * e)], 9, cor, cor2, c, tampa=False, var=.02)
        m.bola((x, y, z + .185 * e), .022 * e, DOURADO, DOURADO2, 6, 3)
    elif tipo == 2:  # pote de louca com tampa
        m.gira([(.045 * e, 0, .8), (.052 * e, .012), (.052 * e, .13 * e), (.044 * e, .14 * e, .85)], 9, CREME, CREME2, c, tampa=False, var=0)
        m.gira([(.0525 * e, .045 * e), (.0525 * e, .1 * e)], 9, cor, cor2, c, tampa=False, var=0)
        m.gira([(.056 * e, .138 * e, .85), (.054 * e, .152 * e), (.02 * e, .172 * e, 1.05), (.012 * e, .178 * e), (.015 * e, .19 * e, 1.1), (0, .198 * e, 1.1)], 9, cor, cor2, c, var=0)
        return
    elif tipo == 3:  # caixinha com cruz
        m.bloco((x, y, z + .075 * e), (.085 * e, .06, .15 * e), '#f7f3e4', '#ffffff', .005)
        m.bloco((x, y, z + .13 * e), (.0865 * e, .0615, .035 * e), cor, cor2, .004)
        for a, b in ((.018, .006), (.006, .018)):
            m.chapa([(x - a, z + .06 * e - b), (x + a, z + .06 * e - b), (x + a, z + .06 * e + b), (x - a, z + .06 * e + b)], y - .0315, cor)
        return
    else:            # frasco baixo de balas
        m.gira([(.048 * e, 0, .75), (.056 * e, .01), (.056 * e, .07 * e, 1.02), (.046 * e, .085 * e)], 8, cor, cor2, c, tampa=False, var=.02)
        m.gira([(.05 * e, .083 * e, .85), (.05 * e, .105 * e, 1.05), (.04 * e, .112 * e, 1.05)], 8, TERRACOTA, TERRACOTA2, c, var=0)
    r = (.0475, .0595, 0, 0, .0575)[tipo] * e
    zz = (.055, .06, 0, 0, .035)[tipo] * e
    m.recorte([(x + sx * .024 * e, z + zz + sz * .02 * e) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], y - r - .002, y - r + .012, '#fff3d8', '#fffdf4', .003, fundo=False)
    m.chapa(curva(lambda a: .009 * e, 6, x, z + zz), y - r - .003, cor)


def planta_flor(m, p, tipo, cor, r=.05, eixo=(0, -.6, .8)):
    """Flores com jeitos diferentes. tipo: margarida, rosa, tulipa, girassol, lavanda, cravo."""
    p, e = Vector(p), Vector(eixo).normalized()
    centro = lambda k, q, a, b: m.botao(p + e * r * q, e, r * k, r * k * .8, rgb(a), rgb(b), 5)
    if tipo == 'margarida':
        m.flor(p, eixo, 8, r, r * .3, tom_hex(cor, .88), cor, 12, -18, giro=p.x * 9, ponta=.6)
        centro(.32, .02, '#f2a52e', '#ffe38a')
    elif tipo == 'girassol':
        m.flor(p, eixo, 9, r * 1.15, r * .34, '#f0a21e', '#ffd84f', 14, -18, giro=p.x * 9, ponta=.2)
        centro(.46, .02, '#6b4024', '#a5683a')
    elif tipo in ('rosa', 'cravo'):  # rosa: petalas largas em concha; cravo: petalas recortadas
        n, w = (5, .56) if tipo == 'rosa' else (7, .4)
        m.flor(p, eixo, n, r * .84, r * w, tom_hex(cor, .72), cor, 24, -18, giro=p.x * 9, ponta=.75)
        m.flor(p + e * r * .14, eixo, 4, r * .5, r * .37, tom_hex(cor, .62), tom_hex(cor, .92), 50, 0, giro=p.x * 5, ponta=.7)
        centro(.2, .2, tom_hex(cor, .6), tom_hex(cor, .85))
    elif tipo == 'tulipa':
        m.gira([(.012, -.01, .8), (r * .52, r * .25, .95), (r * .55, r * .7, 1.03), (r * .4, r * 1.25, 1.1)], 8, tom_hex(cor, .85), cor, tuple(p), tampa=False, onda=lambda a, z: 1 + .12 * math.cos(3 * a))
        m.gira([(r * .38, r * 1.0), (0, r * .8)], 6, tom_hex(cor, .6), loc=tuple(p), var=0)
    else:  # lavanda
        d = Vector((p.x % .03 - .015, -.02, .1)).normalized()
        for k in range(5):
            m.bola(p + d * (k * r * .42 - r * .5), r * (.27 - .03 * k), tom_hex(cor, .85 + .06 * k), cor, 5, 3)


def balde(m, x, y, z, vaso, tipo, cor, r=.1, h=.2, n=6, cor2=None, folhas=16):
    """Balde de lata com um maco de flores."""
    m.gira([(r * .74, 0, .72), (r * .8, .012), (r * .95, h * .82), (r * 1.06, h * .86, 1.08), (r * 1.06, h * .95, 1.1), (r * .9, h * .93, .7)], 9, *vaso, (x, y, z), tampa=False, var=.02)
    m.gira([(r * .855, h * .26, .9), (r * .895, h * .3, 1.12), (r * .885, h * .36, .95)], 9, *vaso, (x, y, z), tampa=False, var=0)
    m.gira([(r * .92, h * .86), (0, h * .9)], 10, '#3c6b34', loc=(x, y, z), var=0)
    m.copa([(x, y, z + h + .035, r * 1.05, r * .95, .075)], folhas, .1, .034, ('#2f7d3a', '#5cb04a', '#b4e56c'), fundo=-.3)
    for i in range(n):
        a = i * 2.399 + x * 7
        q = r * .98 * math.sqrt((i + .4) / n)
        zz = z + h + .125 - .07 * (q / r) ** 2 + (.03 if tipo in ('lavanda', 'tulipa') else .0) + .012 * (i % 2)
        d = (math.cos(a) * q / r * .7, math.sin(a) * q / r * .6 - .35, .85)
        planta_flor(m, (x + q * math.cos(a), y + q * math.sin(a), zz), tipo, cor if i % 3 or not cor2 else cor2, .052 if tipo != 'lavanda' else .06, d)


# ---------- frutas ----------
FRUTAS = {
    'maca': ('#cf3f38', '#ff8168'), 'verde': ('#7fae3e', '#cbe67a'), 'laranja': ('#e8812a', '#ffb95c'), 'limao': ('#e0b52a', '#fff08a'),
    'pessego': ('#f08a5c', '#ffd09a'), 'ameixa': ('#6d4391', '#b58ae0'), 'tomate': ('#d6402e', '#ff7f5a'), 'pera': ('#a9bd4a', '#e6ee8e'),
    'morango': ('#d63548', '#ff7a7a'), 'uva': ('#7a4aa8', '#c29bec'), 'mexerica': ('#ef9226', '#ffc766'),
}


def fruta(m, tipo, c, r=.06, n=7):
    cor, top = FRUTAS[tipo]
    x, y, z = c
    if tipo in ('maca', 'verde'):
        m.maca(c, r, cor, top, m.r.random() < .5, n)
    elif tipo == 'pera':
        m.gira([(.3 * r, -r, .8), (.95 * r, -.45 * r), (.9 * r, .1 * r), (.5 * r, .8 * r, 1.05), (.36 * r, 1.15 * r, 1.05), (0, 1.3 * r)], n, cor, top, c, var=.06)
        m.varre([(x, y, z + 1.25 * r), (x + .15 * r, y, z + 1.6 * r)], redondo(.1 * r, 3), '#6b4526', ch=0)
    elif tipo == 'morango':
        m.gira([(0, -r, .85), (.55 * r, -.45 * r), (.82 * r, .2 * r), (.6 * r, .55 * r, 1.05), (0, .6 * r)], n, cor, top, c, var=.06)
        m.flor((x, y, z + .58 * r), (0, 0, 1), 5, .6 * r, .2 * r, '#3f8a3a', '#8fd05e', 8, -30, None)
    elif tipo == 'uva':
        for k, (a, b, h) in enumerate(((-.5, 0, .35), (.5, 0, .35), (0, -.45, .4), (0, .35, .45), (-.3, -.35, -.05), (.32, -.32, -.05))):
            m.bola((x + a * r, y + b * r, z + h * r), r * .48, cor, top, 5, 3)
    else:
        m.bola(c, (r, r, r * (.92 if tipo in ('laranja', 'mexerica', 'tomate') else 1)), cor, top, n, 5 if r > .065 else 4, var=.06)
        if tipo in ('laranja', 'mexerica', 'tomate', 'limao', 'pessego', 'ameixa') and m.r.random() < .4:
            m.flor((x, y - .1 * r, z + r * .93), (0, -.2, 1), 4, .42 * r, .17 * r, '#4d8f3a', '#9ad860', 5, -20, None)


def caixote(m, w, d, h, M, cor=(CAIXA, CAIXA2)):
    """Caixote de ripas, aberto em cima."""
    m.peca([(x * w * .48, y * d * .46, h * .55) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], '#8f5f35', None, M, solto=None)  # fundo, quase todo tapado
    for z, hh in ((h * .27, h * .46), (h * .78, h * .42)):
        m.bloco((0, -d / 2, z), (w, .022, hh), *cor, .007, M=M)
    m.bloco((0, d / 2, h * .55), (w, .022, h * 1.05), *cor, .007, M=M)
    for s in (-1, 1):
        m.bloco((s * (w / 2 - .01), 0, h * .52), (.022, d, h * .95), *cor, .007, M=M)


def monte(m, tipo, w, d, h, M, r=.058, camadas=2):
    """Frutas arrumadas em fileiras dentro do caixote."""
    nx, ny = max(1, round((w - .05) / (2.06 * r))), max(1, round((d - .04) / (2.0 * r)))
    for k in range(camadas):
        a, b = nx - k, max(1, ny - k)
        for i in range(a):
            for j in range(b):
                p = Vector(((i - (a - 1) / 2) * (w - .05) / nx + m.r.uniform(-.004, .004), (j - (b - 1) / 2) * (d - .04) / ny, h * .72 + k * r * 1.25 + m.r.uniform(-.004, .006)))
                fruta(m, tipo, tuple(M @ p), r)


def etiqueta(m, p, tipo, M=None):
    """Plaquinha de preco: so' o desenho da fruta."""
    x, y, z = p
    m.varre([(x, y, z), (x, y, z + .09)], redondo(.006, 4), CAIXA, ch=0, M=M)
    m.recorte([(x - .05, z + .075), (x + .05, z + .075), (x + .05, z + .145), (x - .05, z + .145)], y - .012, y - .002, '#fff3d8', '#fffdf4', .004, M)
    m.chapa(curva(lambda a: .02, 9, x, z + .106), y - .0135, FRUTAS[tipo][0], FRUTAS[tipo][1], M)
    m.chapa([(x, z + .124), (x + .022, z + .126), (x + .028, z + .138), (x + .008, z + .134)], y - .014, '#5fa548', None, M)


# ---------- farmacinha ----------
def farmacia_balcao():
    m = Movel(41, .02)
    balcao(m, 1.9, (CREME, '#ffffff'), (VERDE, VERDE2), ('#a9d8c8', '#dcf2e6'))
    z = BALCAO
    # brasao da cruz com folhinhas
    m.recorte(curva(lambda a: .15, 22, 0, .4), -.3, -.262, VERDE, VERDE2, .012, fundo=False)
    m.recorte(curva(lambda a: .125, 22, 0, .4), -.306, -.295, CREME, '#ffffff', .006, fundo=False)
    k, r = .032, .088
    m.recorte([(a, .4 + b) for a, b in ((k, -r), (k, -k), (r, -k), (r, k), (k, k), (k, r), (-k, r), (-k, k), (-r, k), (-r, -k), (-k, -k), (-k, -r))], -.325, -.304, '#3fae6b', '#7fdc9c', .009, fundo=False)
    for s in (-1, 1):  # ramos entalhados nas almofadas dos lados
        m.varre([(s * .5, -.264, .33), (s * .63, -.264, .37), (s * .76, -.264, .47)], redondo(.006, 4), VERDE, ch=0, ref=(0, 1, 0))
        for i in range(5):
            x, zz = s * (.52 + i * .055), .335 + i * .03
            for lado in (-1, 1):
                m.chapa([(x, zz), (x + s * .02 + .012 * lado * s, zz + .012 + lado * .018), (x + s * .03, zz + lado * .045 + .01), (x - .005 * s, zz + lado * .022)][:: 1 if s * lado < 0 else -1][::-1], -.266, VERDE, VERDE2)
    registradora(m, .66, .04, z)
    sineta(m, .36, -.12, z)
    # pote grande de balas coloridas
    X, Y = -.72, -.02
    m.gira([(.075, 0, .8), (.09, .012), (.095, .09), (.085, .125)], 14, '#cfe9e6', '#eefaf6', (X, Y, z), tampa=False, var=0)
    for i in range(16):
        a = i * 2.4
        m.bola((X + .076 * math.cos(a), Y + .076 * math.sin(a), z + .035 + .007 * i), .024, (TERRACOTA, MOSTARDA2, '#7fd08a', ROSINHA, '#8fc4ea')[i % 5], None, 6, 3)
    m.gira([(.09, .125, .85), (.094, .135), (.09, .15, 1.05), (.03, .175, 1.05), (.016, .18), (.022, .197, 1.1), (0, .21, 1.1)], 14, TERRACOTA, TERRACOTA2, (X, Y, z))
    # pilao de marmore com ervas
    X, Y = -.44, .05
    m.gira([(.055, 0, .75), (.058, .014), (.036, .03, .85), (.07, .055), (.085, .1, 1.05), (.088, .11, 1.1), (.076, .108, .85), (.05, .07, .7)], 14, '#cfd3cb', '#fbfaf2', (X, Y, z), tampa=False)
    m.gira([(.074, .085), (0, .095)], 10, '#5b8f45', '#8cc25c', (X, Y, z), var=0)
    m.varre([(X - .01, Y, z + .09), (X + .075, Y + .02, z + .215)], redondo(.014, 7), '#d9d8cc', '#ffffff', ref=(0, 1, 0), esc=[1.3, .8])
    for a in (20, 140, 260):
        m.lamina((X, Y, z + .09), a, .1, .02, 50, -60, partes=3)
    # balanca de dois pratos
    X, Y = -.02, .08
    m.gira([(.07, 0, .8), (.072, .014), (.03, .024), (.013, .05), (.012, .2), (.02, .215), (0, .235)], 12, DOURADO, DOURADO2, (X, Y, z))
    m.varre([(X - .13, Y, z + .2), (X, Y, z + .212), (X + .13, Y, z + .185)], redondo(.007, 5), DOURADO, DOURADO2, ref=(0, 1, 0), ch=0)
    for s, dz in ((-1, .2), (1, .185)):
        for g in (0, 120, 240):
            a = math.radians(g)
            m.varre([(X + s * .13, Y, z + dz), (X + s * .13 + .046 * math.cos(a), Y + .046 * math.sin(a), z + dz - .11)], redondo(.0025, 3), DOURADO, ch=0, var=0)
        m.gira([(.02, dz - .125, .8), (.05, dz - .112), (.054, dz - .106, 1.1), (.04, dz - .11, .8), (0, dz - .116, .8)], 12, DOURADO, DOURADO2, (X + s * .13, Y, z))
    m.bola((X - .13, Y, z + .1), (.03, .03, .018), '#5b8f45', '#a5d873', 6, 3)
    # caixinhas empilhadas e receituario
    for i, (c, g) in enumerate((('#7fc4d8', 8), (ROSINHA, -6), (MOSTARDA2, 14))):
        m.bloco((.36, .1, z + .025 + i * .05), (.13, .085, .048), c, '#ffffff' if i == 1 else None, .006, (0, 0, g))
    m.bloco((.12, -.15, z + .008), (.17, .13, .014), '#fffdf4', None, .003, (0, 0, -8))
    for i in range(3):
        m.ripa((.12 - .01, -.12 - i * .025, z + .0155), DIR, (0, 1, 0), .11 - .03 * (i == 2), .006, .002, VERDE, .0005, var=0)
    m.pe(.12, .74)
    modelo('sala_balcao_farmacia', [m.obj()])


def farmacia_estante(nome, semente):
    """Armario de botica: gavetinhas, tres prateleiras de frascos e cornija com cruz."""
    m = Movel(semente, .03)
    w, g, g2 = 1.4, CREME, '#ffffff'
    m.bloco((0, .02, .035), (w - .06, .32, .07), VERDE, None, .01)
    m.bloco((0, .015, .25), (w, .35, .4), g, g2, .014)
    m.tabua((0, -.005, .465), (w + .03, .39, .035), VERDE, VERDE2, .012, 0)
    m.bloco((0, .165, 1.05), (w - .04, .025, 1.18), '#7fb8a6', '#b4dccd', .006)
    for s in (-1, 1):
        m.bloco((s * (w / 2 - .02), .02, 1.05), (.04, .32, 1.18), g, g2, .012)
    zs = (.4825, .86, 1.235)
    for z in zs[1:]:
        m.bloco((0, .02, z - .012), (w - .06, .3, .026), g, g2, .008)
        m.ripa((0, -.13, z + .02), DIR, UP, w - .08, .012, .006, DOURADO, .002, DOURADO2, var=0)
    for i in range(5):  # gavetas com puxador de louca
        for z in (.15, .335):
            x = (i - 2) * .268
            m.ripa((x, -.16, z), DIR, UP, .245, .16, .016, g, .01, g2)
            m.chapa([(x - .05, z + .018), (x + .05, z + .018), (x + .05, z + .052), (x - .05, z + .052)], -.1772, ('#ffe3b0', '#cfe9dc')[(i + (z > .2)) % 2])
            m.prego((x, -.176, z - .025), FRENTE, .016, DOURADO2, .8, 7)
    cores = [('#e07a4f', '#ffb48a'), ('#5aa9d6', '#a5dcf5'), (MOSTARDA, MOSTARDA2), ('#9a7ccb', '#cdb5f0'), ('#5cb573', '#a5e0a5'), ('#e080a0', '#ffc0d0'), (TEAL, TEAL2)]
    ult = -1
    for j, z in enumerate(zs):
        x = -.6
        while x < .6:
            t = m.r.choice([k for k in range(5) if k != ult])
            ult = t
            e = m.r.uniform(1.05, 1.32)
            c = m.r.choice(cores)
            larg = (.1, .125, .115, .1, .125)[t] * e
            if x + larg > .665:
                break
            frasco(m, x + larg / 2, -.02 + m.r.uniform(-.02, .02), z + .002, t, *c, e)
            x += larg + .012
    # cornija
    m.bloco((0, .0, 1.62), (w + .03, .39, .05), VERDE, VERDE2, .016)
    m.recorte(espelha([(.7, 1.64), (.7, 1.69), (.45, 1.72), (.26, 1.785), (0, 1.81)]), -.19, .17, VERDE, VERDE2, .016, verso=True)
    m.recorte(curva(lambda a: .062, 14, 0, 1.725), -.21, -.185, g, g2, .008, fundo=False)
    k, r = .014, .038
    m.recorte([(a, 1.725 + b) for a, b in ((k, -r), (k, -k), (r, -k), (r, k), (k, k), (k, r), (-k, r), (-k, k), (-r, k), (-r, -k), (-k, -k), (-k, -r))], -.219, -.208, '#3fae6b', '#7fdc9c', .004, fundo=False)
    m.pe(.12, .74)
    modelo(nome, [m.obj()])


def farmacia_balanca():
    """Balanca de coluna com mostrador redondo e carinha de relogio."""
    m = Movel(43, .02)
    m.fofa((0, 0, .055), (.5, .5, .11), VERDE, VERDE2, .05, 3)
    m.fofa((0, -.06, .115), (.4, .32, .025), '#5c666a', '#8d989b', .012, 2)
    for i in range(6):
        m.ripa((0, -.17 + i * .044, .1275), DIR, (0, 1, 0), .34, .014, .004, '#a9b4b5', .002, var=0)
    m.gira([(.075, .1, .8), (.08, .13, 1.05), (.05, .16), (.042, .2), (.036, .5), (.034, .86), (.05, .89, 1.05), (.045, .92), (.07, .95)], 14, CREME, '#ffffff', (0, .16, 0), tampa=False)
    for z in (.17, .9):
        m.gira([(.052, z - .012, .85), (.057, z, 1.1), (.052, z + .012)], 14, DOURADO, DOURADO2, (0, .16, 0), tampa=False)
    M = girar((0, .1, 1.13), 78)
    m.gira([(.17, -.1, .75), (.2, -.07), (.205, -.02), (.195, .0, 1.08), (.172, .004, 1.1), (.168, -.012, .7)], 26, VERDE, VERDE2, M=M, tampa=False)
    m.gira([(.17, -.01), (0, -.008)], 24, '#fffdf4', M=M, var=0)
    for i in range(12):
        a = math.radians(i * 30)
        if i == 6:
            continue
        s, c = math.sin(a), math.cos(a)
        q = [Vector((s * d + c * e, c * d - s * e, -.003)) for d, e in ((.12, -.005), (.12, .005), (.15, .005), (.15, -.005))]
        m.peca(q[::-1], [(0, 1, 2, 3)], TERRACOTA if i % 3 == 0 else '#6d7a78', None, M, solto=None, var=0)
    p = [Vector((x, y, .002)) for x, y in ((-.01, -.03), (.01, -.03), (.055, .115), (.045, .118))]
    m.peca(p, [(0, 1, 2, 3)], TERRACOTA, None, M, solto=None, var=0)
    m.gira([(.018, .0), (.014, .012, 1.1), (0, .014, 1.1)], 9, DOURADO, DOURADO2, M=M)
    m.recorte(coracao(0, 0, .022, 3), -.006, 0, '#3fae6b', '#7fdc9c', .003, M @ girar((0, -.075, .001), -90), fundo=False)
    m.pe(.08, .78)
    modelo('sala_balanca', [m.obj()])


# ---------- floricultura ----------
def flor_balcao():
    m = Movel(44, .025)
    balcao(m, 1.9, ('#f3dccf', '#fff8ef'), (PAU, '#efb97f'), (ROSA, ROSA2))
    z = BALCAO
    for i in (-1, 0, 1):
        m.veio((i * .6, (.1, -.1, .0)[i], z), DIR, (0, 1, 0), .6, .4, '#efb97f', 3)
    # flor grande entalhada e coracoezinhos
    m.recorte(curva(lambda a: .105 + .055 * abs(math.sin(3 * a)), 36, 0, .4), -.292, -.262, CREME, '#ffffff', .01, fundo=False)
    m.recorte(curva(lambda a: .05, 14, 0, .4), -.306, -.29, MOSTARDA, MOSTARDA2, .01, fundo=False)
    for s in (-1, 1):
        for x, zz, c in ((.52, .33, '#ffffff'), (.63, .45, MOSTARDA2), (.74, .33, '#ffffff')):
            m.florida(s * x, zz, .055, -.263, c, TERRACOTA if c == MOSTARDA2 else MOSTARDA)
    # guirlanda caida na borda do tampo
    pts = [(-.95 + 1.9 * i / 24, .1 * abs(math.sin(math.pi * i / 8))) for i in range(25)]
    g = [Vector((x, -.315, z - .035 - d)) for x, d in pts]
    m.varre(g, redondo(.008, 4), '#4d8a3e', '#7fc05c', ref=(0, 1, 0), ch=0)
    for i, p in enumerate(g):
        a = m.r.uniform(-.6, .6)
        for s in (-1, 1):
            d = Vector((s * .7, -.25, -.5 + a * .5)).normalized()
            m.folha(p, d, (Vector((0, -1, .35)) - d * Vector((0, -1, .35)).dot(d)).normalized(), .075, .03, rgb('#3f8a3c'), rgb('#9ad860'), (0, -.7, .7), .15)
        if i % 4 == 0 or i % 8 in (3, 5):
            planta_flor(m, p + Vector((0, -.012, .0)), 'rosa' if i % 8 == 0 else 'margarida', (ROSINHA2, '#ffffff', MOSTARDA2)[i % 3], .05 if i % 8 == 0 else .036, (0, -.9, .45))
    registradora(m, .68, .04, z, LILAS, LILAS2)
    sineta(m, .4, -.13, z)
    # buque embrulhado, deitado no papel
    M = girar((-.44, -.02, z + .02), 0, 0, 62)
    m.grade(lambda u, v: (-.02 + (u - .5) * (.07 + .26 * v), -.22 + .42 * v, .004 + .085 * (abs(2 * u - 1) ** 2) * (.3 + v) + .008 * math.sin(u * 19)), 8, 5, '#f7d9b0', '#fff3d8', lambda u, v: .93 + .1 * math.cos(u * 19), M)
    m.varre([(-.075, -.14, .03), (-.03, -.145, .07), (.03, -.14, .065), (.045, -.14, .02)], ret(.03, .01, .003), TERRACOTA, TERRACOTA2, ref=(0, 1, 0), ch=0, M=M)
    for s in (-1, 1):
        m.bola((-.01 + s * .04, -.145, .085), (.04, .02, .022), TERRACOTA, TERRACOTA2, 7, 4, M)
    m.copa([(*(M @ Vector((-.02, .14, .06))), .13, .1, .05)], 26, .1, .034, ('#2f7d3a', '#5cb04a', '#b4e56c'), fundo=-.2)
    for i, (x, y, c, t) in enumerate(((-.1, .1, '#ff9db4', 'rosa'), (.0, .08, '#ffffff', 'margarida'), (.08, .12, MOSTARDA2, 'cravo'), (-.05, .19, '#c79bea', 'cravo'), (.045, .21, '#ff8a76', 'rosa'), (-.13, .2, '#ffffff', 'margarida'), (.12, .2, '#ff9db4', 'cravo'))):
        planta_flor(m, M @ Vector((x, y, .115 - .02 * abs(x) * 6)), t, c, .058, (x * 2, -.25, .9))
    # carreteis de fita, tesoura e rolo de papel
    for i, (c, c2) in enumerate(((TERRACOTA, TERRACOTA2), (TEAL, TEAL2), (MOSTARDA, MOSTARDA2))):
        X, Y = -.06 + i * .1, .14
        m.gira([(.04, 0, .85), (.041, .008), (.034, .01, .9), (.034, .05), (.041, .052, .95), (.041, .06, 1.05), (.012, .061), (.012, .055, .5)], 12, c, c2, (X, Y, z))
    m.varre([(.02, -.12, z + .02), (.02 + .18, -.17, z + .02)], redondo(.02, 8), '#f7b9c6', '#ffe0e6', ref=(0, 0, 1))
    balde(m, -.8, .08, z, (MENTA, MENTA2), 'lavanda', '#a58ae0', .062, .11, 6, folhas=8)
    m.pe(.12, .75)
    modelo('sala_balcao_flor', [m.obj()])


def flor_expositor():
    """Arquibancada de tres degraus cheia de baldes de lata."""
    m = Movel(45, .03)
    deg = ((-.27, .17), (.0, .43), (.27, .7))
    for y, h in deg:
        m.tabua((0, y, h - .02), (1.32, .27, .04), PAU, '#efb97f', .012, 3)
        m.recorte([(-.62, h - .04), (-.62, h - .1)] + [(-.62 + 1.24 * (i + (1 - math.cos(math.radians(a))) / 2) / 8, h - .1 - .025 * math.sin(math.radians(a))) for i in range(8) for a in (60, 120, 180)] + [(.62, h - .04)], y - .128, y - .11, CREME, CREME2, .004, fundo=False)
    for s in (-1, 1):  # laterais em escada, pintadas
        P = [(-.39, 0), (.39, 0), (.39, .66), (.15, .66), (.15, .39), (-.12, .39), (-.12, .13), (-.39, .13)]
        m.recorte(P, -.02, .02, '#f3dccf', '#fff8ef', .008, girar((s * .62, 0, 0), 0, 0, 90), verso=True)
    lata = [('#a9c4c9', '#e4f1ee'), (MENTA, MENTA2), ('#e0a08c', '#ffd2bf'), ('#d9b77a', '#fbe6b4')]
    tipos = [[('margarida', '#ffffff', None), ('tulipa', '#ff9db8', '#ffd0dd'), ('cravo', MOSTARDA2, '#fff3d0')],
             [('rosa', '#ff8a76', '#ffc3a8'), ('lavanda', '#8f8fe8', None), ('margarida', '#ffb3cc', '#ffffff')],
             [('girassol', '#ffd257', None), ('rosa', '#e8607c', None), ('tulipa', '#c79bea', '#ffffff')]]
    for j, (y, h) in enumerate(deg):
        for i in range(3):
            t, c, c2 = tipos[j][i]
            balde(m, (i - 1) * .42 + (.0, .02, -.02)[j], y, h, lata[(i + 2 * j) % 4], t, c, .1, .17, 6, c2, 9)
    m.pe(.12, .75)
    modelo('sala_expositor_flor', [m.obj()])


def flor_arara():
    """Bancada dos fundos com trelica, trepadeira de rosas, vasinhos e regador."""
    m = Movel(46, .03)
    for s in (-1, 1):
        pezinho(m, s * .66, -.1, .1, .032, 7)
    m.bloco((0, .02, .35), (1.42, .3, .52), CREME, CREME2, .016)
    m.tabua((0, 0, .635), (1.52, .37, .05), LILAS, LILAS2, .016, 0)
    for i in range(3):
        x = (i - 1) * .46
        m.painel((x, -.13, .35), .42, .44, CREME, CREME2, .035, miolo=ROSA2, miolo2='#ffe3ea')
        m.recorte(coracao(x, .37, .055, 4), -.165, -.15, ROSA, ROSA2, .008, fundo=False)
        m.prego((x + .17, -.15, .37), FRENTE, .017, DOURADO2, .8, 7)
    # trelica em losangos com moldura
    for s in (-1, 1):
        m.bloco((s * .72, .145, 1.16), (.05, .04, 1.02), CREME, CREME2, .01)
    m.recorte(espelha([(.76, 1.64), (.76, 1.69), (.5, 1.7), (.25, 1.75), (0, 1.77)]), .115, .17, CREME, CREME2, .012, verso=True)
    for d in (-1, 1):
        for i in range(-4, 8):
            x0 = -.7 + i * .22
            a, b = [(x0, .68), (x0 + .96, 1.64)], (-.7, .7)
            p = []
            for (x, z) in a:
                p.append([x, z])
            if p[0][0] < b[0]:
                p[0] = [b[0], .68 + (b[0] - x0)]
            if p[1][0] > b[1]:
                p[1] = [b[1], .68 + (b[1] - x0)]
            if p[1][0] - p[0][0] < .06:
                continue
            u = Vector((-d, 0, 1)).normalized() * .013  # sarrafo: frente e as duas bordas
            A, B = (Vector((d * x, .148, z)) for x, z in (p if d > 0 else p[::-1]))
            u = u if d > 0 else Vector((1, 0, 1)).normalized() * .013
            f = Vector((0, -.014 - .008 * (d > 0), 0))
            m.peca([A - u, B - u, B + u, A + u, A - u + f, B - u + f, B + u + f, A + u + f], [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], CREME, CREME2, tons=[.75] * 4 + [1.03] * 4, solto=None)
    # rosas trepadeiras
    lobos = [(-.62, .1, 1.5, .16, .07, .16), (-.4, .1, 1.63, .17, .07, .11), (-.1, .1, 1.67, .17, .07, .09), (.22, .1, 1.66, .17, .07, .1), (.5, .1, 1.58, .17, .07, .13), (.67, .1, 1.36, .1, .06, .17), (-.7, .1, 1.24, .08, .06, .14), (.69, .1, 1.08, .07, .05, .13)]
    m.copa(lobos, 108, .128, .056, ('#2f7d3a', '#57ab47', '#a9e06b'), fundo=-.95)
    for x, z, t, c, r in ((-.6, 1.55, 'rosa', '#ff9db8', .066), (-.44, 1.66, 'rosa', '#ffffff', .058), (-.7, 1.38, 'rosa', '#ffffff', .055), (-.2, 1.68, 'rosa', '#ff9db8', .066), (.02, 1.68, 'rosa', '#ffc9d8', .056), (.24, 1.68, 'rosa', '#ffffff', .062),
                          (.46, 1.62, 'rosa', '#ff9db8', .066), (.62, 1.48, 'rosa', '#ffc9d8', .058), (.7, 1.28, 'rosa', '#ff9db8', .055), (-.7, 1.18, 'rosa', '#ff9db8', .05), (.69, 1.02, 'margarida', '#ffffff', .045)):
        planta_flor(m, (x, .02, z), t, c, r, (x * .3, -.85, .5))
    # na bancada: vasinhos variados e regador
    z = .66
    m.pote((-.56, -.03, z), .085, .12, TERRACOTA, TERRACOTA2, 9)
    m.copa([(-.56, -.03, z + .2, .11, .1, .1)], 20, .1, .042, ('#2f7d3a', '#5cb04a', '#b4e56c'), fundo=-.6)
    for dx, dz in ((-.05, .25), (.055, .24), (.0, .18)):
        planta_flor(m, (-.56 + dx, -.12, z + dz), 'cravo', '#ff8a76', .042)
    m.pote((-.2, -.02, z), .07, .1, MENTA, MENTA2, 9)
    for i in range(7):
        m.arredonda_folha((-.2, -.02, z + .1), i * 51 + 10, .2, .02, 70, -95, '#4d9a43', '#c3e88a', 3)
    X, Y = .17, -.03  # regador
    m.gira([(.075, 0, .75), (.08, .012), (.078, .12), (.083, .13, 1.1), (.07, .135, .9), (.066, .12, .5)], 11, TEAL, TEAL2, (X, Y, z), tampa=False)
    m.varre([(X + .07, Y - .01, z + .04), (X + .14, Y - .015, z + .1), (X + .175, Y - .02, z + .17)], redondo(.014, 6), TEAL, TEAL2, ref=(0, 1, 0), esc=[1.3, 1, .9], ch=0)
    m.gira([(.018, 0, .8), (.034, .025, 1.08), (0, .03, .9)], 10, TEAL, TEAL2, M=girar((X + .17, Y - .02, z + .16), 0, 38))
    m.varre([(X - .07, Y, z + .11), (X - .13, Y, z + .13), (X - .14, Y, z + .07), (X - .075, Y, z + .03)], redondo(.01, 5), TEAL, TEAL2, ref=(0, 1, 0), ch=0)
    balde(m, .52, -.02, z, ('#d9b77a', '#fbe6b4'), 'margarida', '#ffffff', .085, .13, 6, MOSTARDA2, 9)
    m.pe(.12, .75)
    par(m, 'sala_trelica')


# ---------- hortifruti ----------
def toldo_barra(m, w, y, z, c1, c2, n=11, h=.12):
    """Saia de toldo listrada com pontas redondas."""
    for i in range(n):
        x0 = -w / 2 + w * i / n
        c = (c1, c2)[i % 2]
        L = w / n
        pts = [(x0, z), (x0, z - h * .6)] + [(x0 + L / 2 - L / 2 * math.cos(math.radians(a)), z - h * .6 - h * .4 * math.sin(math.radians(a))) for a in (40, 90, 140)] + [(x0 + L, z - h * .6), (x0 + L, z)]
        m.recorte(pts, y - .018, y, *c, .004, fundo=False)


def hort_balcao():
    m = Movel(47, .035)
    balcao(m, 1.9, (CAIXA, CAIXA2), (PAU, '#efb97f'), (VERDURA, VERDURA2))
    z = BALCAO
    for i in (-1, 0, 1):
        m.veio((i * .6, (.1, -.1, .0)[i], z), DIR, (0, 1, 0), .6, .4, '#efb97f', 3)
    toldo_barra(m, 2.0, -.298, z - .03, (TERRACOTA, TERRACOTA2), (CREME, CREME2), 13, .13)
    # frutas pintadas nas almofadas
    y = -.265
    m.recorte(curva(lambda a: .1 * (1 + .1 * math.cos(2 * a)) - .03 * math.exp(-((a - math.pi / 2) / .35) ** 2), 20, 0, .36), y - .014, y, '#d6483c', '#ff8a70', .008, fundo=False)
    m.chapa([(.005, .44), (.05, .455), (.085, .5), (.03, .49)], y - .008, SALVIA, '#b4e08a')
    m.chapa(curva(lambda a: .02, 8, -.045, .395), y - .0155, '#ffd9cc')
    for s, c, t in ((-1, '#e8812a', '#ffb95c'), (1, '#7a4aa8', '#c29bec')):
        if s < 0:
            m.recorte(curva(lambda a: .092, 18, s * .63, .37), y - .014, y, c, t, .008, fundo=False)
            m.chapa(curva(lambda a: .076, 16, s * .63, .37), y - .0155, '#ffe2a8')
            for i in range(8):
                a = math.tau * i / 8
                d, q = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a)))
                o = Vector((s * .63, .37))
                m.chapa([tuple(o + d * .012), tuple(o + d * .062 - q * .02), tuple(o + d * .068), tuple(o + d * .062 + q * .02)], y - .0165, '#ff9f3f')
        else:
            for x, zz in ((-.05, .43), (0, .44), (.05, .43), (-.028, .385), (.028, .385), (0, .335)):
                m.recorte(curva(lambda a: .03, 9, s * .63 + x, zz), y - .014, y, c, t, .008, fundo=False)
            m.chapa([(.63, .455), (.68, .46), (.71, .5), (.65, .495)], y - .012, SALVIA, '#b4e08a')
    registradora(m, .68, .04, z)
    sineta(m, .42, -.13, z)
    # balanca de mostrador com macas
    X, Y = -.62, .04
    m.fofa((X, Y, z + .07), (.24, .2, .14), TEAL, TEAL2, .04, 3)
    m.gira([(.062, 0, .85), (.064, .01, 1.05), (.056, .014, 1.1), (.052, .008, 1.2), (0, .008, 1.2)], 16, DOURADO, '#fff6dc', M=girar((X, Y - .098, z + .075), 90), var=0)
    m.varre([(X, Y - .11, z + .075), (X + .02, Y - .11, z + .115)], redondo(.004, 3), TERRACOTA, ref=(0, 1, 0), ch=0, var=0)
    m.gira([(.03, .135), (.025, .16), (.07, .17), (.145, .195, 1.03), (.15, .205, 1.1), (.13, .2, .85), (0, .182, .8)], 18, '#b9c3c2', '#f4f8f4', (X, Y, z))
    for i, (dx, dy, dz) in enumerate(((-.055, -.02, 0), (.05, -.035, 0), (.0, .05, 0), (.0, -.005, .06))):
        fruta(m, 'maca', (X + dx, Y + dy, z + .24 + dz), .05)
    # cesta de morangos, melancia cortada e saco de papel
    cesto(m, (-.27, .0, z), (.26, .2, .085))
    for i in range(12):
        fruta(m, 'morango', (-.27 + ((i % 4) - 1.5) * .054, .0 + (i // 4 - 1) * .055, z + .1 + .014 * (i % 2) + .01 * (i // 4 == 1)), .036, 6)
    X, Y = .06, .07  # fatia de melancia
    for g, x in ((-6, X), (8, X + .06)):
        q = [(x + .12 * math.cos(math.radians(a)), z + .02 + .12 * math.sin(math.radians(a))) for a in range(0, 181, 20)]
        M = girar((0, Y, 0), 0, 0, 0) @ girar((x, 0, z), 0, g, 0) @ girar((-x, (.04 if x > X else 0) - .03, -z))
        m.recorte(q, -.02, .02, '#4f9a45', '#9ad66e', .004, M, verso=True)
        m.chapa([(x + (a - x) * .9, z + .024 + (b - z - .02) * .9) for a, b in q], -.0205, '#f7ffe0', None, M)
        m.chapa([(x + (a - x) * .82, z + .026 + (b - z - .02) * .82) for a, b in q], -.0212, '#e2473f', '#ff7a66', M)
        for dx, dz in ((-.05, .035), (0, .06), (.05, .035), (.025, .02), (-.022, .02)):
            m.chapa(curva(lambda a: .0065, 5, x + dx, z + .02 + dz), -.022, '#4a3328', None, M)
    m.bloco((.3, .12, z + .1), (.13, .09, .2), '#c99a63', '#ecc793', .006, (0, 0, 8))
    m.recorte(coracao(.293, z + .1, .025, 3), .066, .075, TERRACOTA, TERRACOTA2, .003)
    m.lamina((.3, .12, z + .19), 200, .16, .02, 80, -30, partes=3)
    m.lamina((.31, .12, z + .19), 20, .15, .02, 85, -40, partes=3)
    m.pe(.12, .74)
    modelo('sala_balcao_fruta', [m.obj()])


def hort_banca(nome, frutas, semente):
    """Banca de feira: dois andares de caixotes inclinados, montes de fruta e plaquinhas."""
    m = Movel(semente, .035)
    for s in (-1, 1):
        for y, h in ((-.27, .3), (.27, .62)):
            m.bloco((s * .62, y, h / 2), (.06, .06, h), PAU, PAU2, .012)
        m.varre([(s * .655, -.3, .22), (s * .655, .3, .6)], ret(.03, .06, .008), VERDURA, VERDURA2, ref=(1, 0, 0))
        m.bloco((s * .62, 0, .1), (.04, .5, .05), PAU, PAU2, .01)
    m.tabua((0, -.0, .11), (1.2, .5, .03), PAU, PAU2, .008, 4)
    for x, c in ((-.34, (CAIXA, CAIXA2)), (.3, (MENTA, MENTA2))):  # reserva embaixo
        cesto(m, (x, -.02, .125), (.4, .3, .13), *c, recheio=('#e9d2a0', '#fff0c8'))
    toldo_barra(m, 1.3, -.325, .33, (VERDURA, VERDURA2), (CREME, CREME2), 9, .1)
    for j, (y, z) in enumerate(((-.155, .3), (.175, .6))):
        for i in range(2):
            t = frutas[2 * (1 - j) + i]
            M = girar(((i - .5) * .635, y, z), 20)
            caixote(m, .615, .31, .1, M, ((CAIXA, CAIXA2), (PAU, PAU2))[(i + j) % 2])
            monte(m, t, .56, .27, .1, M, .07 if t in ('uva', 'pera') else .062, 1 if t in ('uva',) else 2 if j == 0 else 2)
            etiqueta(m, (((i - .5) * .635) + .2, y - .155 * .94, z - .02 + .06), t)
    m.pe(.12, .74)
    modelo(nome, [m.obj()])


def hort_estante():
    """Prateleira dos fundos com telhadinho: melancias, abacaxis, potes de geleia, abobora e bananas penduradas."""
    m = Movel(50, .035)
    for s in (-1, 1):
        m.bloco((s * .69, .01, .76), (.055, .36, 1.52), PAU, PAU2, .014)
    m.bloco((0, .165, .78), (1.34, .025, 1.46), PAU_E, '#a5683e', .006)
    for z in (.12, .56, .98):
        m.tabua((0, 0, z), (1.34, .36, .04), PAU, '#efb97f', .01, 3, True)
        m.bloco((0, -.175, z + .035), (1.32, .018, .045), VERDURA, VERDURA2, .006)
    # telhadinho listrado
    n = 9
    for i in range(n):
        c = ((TERRACOTA, TERRACOTA2), (CREME, CREME2))[i % 2]
        x0, x1 = -.76 + 1.52 * i / n, -.76 + 1.52 * (i + 1) / n
        P = [(.16, 1.66), (.0, 1.635), (-.14, 1.58), (-.21, 1.5)]
        for k in range(3):
            (a, b), (e, f) = P[k], P[k + 1]
            m.add([Vector((x0, e, f)), Vector((x1, e, f)), Vector((x1, a, b)), Vector((x0, a, b))], [(0, 1, 2, 3)], [rgb(c[0] if k == 2 else c[1])] * 2 + [rgb(c[1])] * 2, [ZERO] * 4)
    toldo_barra(m, 1.52, -.2, 1.505, (TERRACOTA, TERRACOTA2), (CREME, CREME2), 9, .09)
    for s in (-1, 1):
        m.recorte([(-.16, 1.5), (.205, 1.5), (.14, 1.575), (.0, 1.63), (-.16, 1.655)], -.01, .01, PAU, PAU2, .004, girar((s * .75, 0, 0), 0, 0, -90), verso=True)
    # embaixo: melancias e abobora
    for x in (-.46, -.12):
        M = girar((x, 0, .27), 0, 0, 12)
        vs, cs, n = [], [], 12  # listras: gomos claros e escuros
        for j in range(7):
            q = math.pi * j / 6
            for i in range(n):
                a = math.tau * i / n
                vs.append(M @ Vector((-.165 * math.cos(q), .14 * math.sin(q) * math.cos(a), .135 * math.sin(q) * math.sin(a))))
                cs.append(tom(rgb('#2f7038' if i % 2 else '#a5da74'), .8 + .3 * math.sin(a)))
        m.add(vs, [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for j in range(6) for i in range(n)], cs, [ZERO] * len(vs))
        m.varre([(-.16, 0, .0), (-.195, 0, .03)], redondo(.01, 5), '#6b8a3a', ref=(0, 1, 0), ch=0, M=M)
    m.gira([(.06, -.1, .75), (.15, -.06, .9), (.175, .01), (.14, .08, 1.06), (.05, .105, 1.0), (.0, .09, .8)], 16, '#d9742a', '#ffb35a', (.36, 0, .245), onda=lambda a, z: 1 + .07 * abs(math.cos(4 * a)))
    m.varre([(.36, 0, .33), (.365, -.01, .37), (.39, -.015, .4)], redondo(.018, 5), '#5f7d35', '#9ab55a', ref=(0, 1, 0), esc=[1.2, .9, .8], ch=0)
    # meio: abacaxis e geleias de touca xadrez
    for x in (-.5, -.27):
        m.gira([(.05, 0, .7), (.085, .035), (.095, .09), (.085, .15, 1.04), (.05, .19, 1.05), (0, .195)], 8, '#d98f2b', '#ffd05e', (x, -.01, .59))
        for j in range(4):
            for i in range(7):
                a = math.tau * (i + .5 * (j % 2)) / 7
                if math.sin(a) > -.3:
                    continue
                q = (.092, .097, .093, .078)[j]
                m.prego((x + q * math.cos(a), -.01 + q * math.sin(a), .59 + .035 + j * .04), (math.cos(a), math.sin(a), .1), .015, '#b56f22', .4, 4)
        for i in range(5):
            m.arredonda_folha((x, -.01, .775), i * 137, .14 + .02 * (i % 3), .016, 82 - 6 * (i % 4), -60 - 8 * (i % 3), '#3f8a3c', '#a5dc6a', 3)
    for i, (c, c2) in enumerate((('#c93b4a', '#ff8088'), ('#e88a2c', '#ffc466'), ('#7a4aa8', '#bd98e8'), (MOSTARDA, MOSTARDA2))):
        x = -.02 + i * .16
        m.gira([(.055, 0, .75), (.065, .012), (.066, .1), (.052, .125)], 8, c, c2, (x, -.02, .582), tampa=False)
        m.recorte([(x - .032, .615), (x + .032, .615), (x + .032, .665), (x - .032, .665)], -.09, -.075, '#fff6dc', None, .003, fundo=False)
        m.chapa(curva(lambda a: .013, 7, x, .64), -.091, c)
        m.gira([(.08, .108, .85), (.064, .122), (.06, .14, 1.05), (.03, .152, 1.05), (0, .154)], 10, (TERRACOTA2, '#fff3d8', MENTA2, ROSINHA2)[i], '#ffffff', (x, -.02, .582), onda=lambda a, z: 1 + (.09 * math.cos(5 * a) if z < .115 else 0))
    # em cima: caixotinho de limoes, cenouras e bananas penduradas
    M = girar((-.42, -.02, 1.0), 14)
    caixote(m, .4, .26, .085, M)
    monte(m, 'limao', .36, .22, .085, M, .05, 1)
    M = girar((.42, -.02, 1.0), 14)
    caixote(m, .4, .26, .085, M, (MENTA, MENTA2))
    for i in range(6):
        p = M @ Vector((-.145 + i * .058, .07, .1))
        q = M @ Vector((-.145 + i * .058, -.11, .085))
        m.varre([p, (p + q) / 2, q], redondo(.026, 6), '#e8752a', '#ffab5e', ref=(1, 0, 0), esc=[1, .85, .15], ch=0)
        m.lamina(p, 95, .1, .02, 40, -20, '#3f8a3c', '#a5dc6a', 3)
    for x in (-.0, ):
        m.varre([(x, -.08, 1.5), (x, -.08, 1.42)], redondo(.007, 4), PAU_E, ch=0)
        m.bola((x, -.08, 1.415), (.028, .026, .02), '#7a5a2a', '#a5803e', 7, 4)
        for i in range(6):
            a = (i - 2.5) * .36
            pts = [(x + math.sin(a) * r_, -.08 - .035 * math.cos(i * 2.2) - (.03 if i % 2 else 0), 1.415 - h) for r_, h in ((.02, 0), (.1, .05), (.135, .13), (.12, .21), (.1, .24))]
            m.varre(pts, redondo(.026, 5), '#e8b52a', '#ffe577', ref=(0, 1, 0), esc=[.35, .95, 1, .7, .3], ch=0)
    m.pe(.12, .74)
    par(m, 'sala_estante_fruta')


# ---------- prefeitura ----------
def pref_mesa():
    m = Movel(51, .03)
    z = BALCAO - .04
    for s in (-1, 1):  # gaveteiros
        m.bloco((s * .7, .02, .045), (.5, .5, .09), PAU_E, NOBRE, .012)
        m.bloco((s * .7, .02, z / 2 + .02), (.5, .52, z - .12), NOBRE, NOBRE2, .02)
        for zz, h in ((.18, .17), (.375, .17), (.56, .15)):
            m.painel((s * .7, -.24, zz), .43, h, NOBRE2, '#cf8a66', .022, miolo='#a55c44', miolo2='#c98062')
            m.alca((s * .7, -.258, zz), .11)
        m.painel((s * .95, .02, .37), .42, .54, NOBRE, NOBRE2, .05, (0, s, 0), '#8f4e3c', '#b56c4f')
        m.gira([(.03, .09), (.036, .12, 1.06), (.024, .15, .85), (.026, .4), (.024, z - .15, .85), (.036, z - .11, 1.06), (.03, z - .08)], 8, DOURADO, DOURADO2, (s * .945, -.245, 0), tampa=False)
    m.bloco((0, -.13, .4), (.94, .04, .56), NOBRE, NOBRE2, .012)
    m.painel((0, -.15, .4), .88, .5, NOBRE, NOBRE2, .05, miolo='#8f4e3c', miolo2='#b56c4f')
    m.fofa((0, .015, z - .035), (2.02, .63, .07), NOBRE, '#c17a5a', .03, 3)
    for i in (-1, 1):
        m.veio((i * .87, .0, z), (0, 1, 0), (-1, 0, 0), .5, .2, '#c17a5a', 3)
    # couro verde com filete dourado
    m.bloco((0, .01, z + .001), (1.56, .5, .008), DOURADO, DOURADO2, .003)
    m.bloco((0, .01, z + .003), (1.52, .46, .008), '#3f7a5c', '#6bab84', .003)
    z += .008
    m.recorte(escudo(.36, 0, .42), -.2, -.165, DOURADO, DOURADO2, .012, fundo=False)
    m.recorte(escudo(.27, 0, .42), -.206, -.195, AZUL, AZUL2, .006, fundo=False)
    m.chapa(curva(lambda a: .028 * (1 + .35 * abs(math.cos(4 * a))), 32, 0, .435), -.2075, MOSTARDA2)
    # livro da colecao aberto
    m.bloco((0, -.06, z + .012), (.5, .32, .022), CARMIM, CARMIM2, .008)
    for s in (-1, 1):
        m.grade(lambda u, v: ((u if s > 0 else u - 1) * .228, -.2 + .28 * v, z + .024 + .028 * math.sin(math.pi * (u if s > 0 else 1 - u) ** .6) + .004), 6, 1, '#fff3d8', '#fffdf4')
        m.grade(lambda u, v: ((u if s > 0 else u - 1) * .228, -.2, z + .02 + v * (.008 + .028 * math.sin(math.pi * (u if s > 0 else 1 - u) ** .6))), 6, 1, '#e8d3a8')
    desenho = lambda x, y, pts, c: m.add([Vector((x + a, y + b, z + .0605)) for a, b in pts], [tuple(range(len(pts)))], [rgb(c)] * len(pts), [UP] * len(pts))
    desenho(-.11, -.02, [(-.045, 0), (-.02, -.022), (.02, -.018), (.045, 0), (.02, .018), (-.02, .022)], '#ff9a4a')
    desenho(-.11, -.02, [(.035, 0), (.065, -.022), (.065, .022)], '#ff9a4a')
    for i in range(3):
        desenho(-.11, -.085 - i * .025, [(-.06, 0), (.06 - .03 * (i == 2), 0), (.06 - .03 * (i == 2), .006), (-.06, .006)], '#a59274')
    for s in (-1, 1):
        desenho(.11, -.05, [(0, -.012), (s * .05, -.035), (s * .055, .0), (s * .06, .04), (0, .012)][::s], '#6fb6ea' if s > 0 else '#8f9cf0')
    m.varre([(0, -.215, z + .02), (0, -.24, z + .01), (.005, -.31, z - .012), (.004, -.33, z - .06)], ret(.022, .004, .001), TERRACOTA, ref=(1, 0, 0), ch=0)
    # luminaria de banqueiro
    X, Y = -.62, .1
    m.gira([(.08, 0, .8), (.082, .015), (.04, .03), (.014, .05), (.012, .22), (.018, .23), (0, .245)], 14, DOURADO, DOURADO2, (X, Y, z))
    m.recorte([(-.06, 0), (.06, 0), (.058, .035), (.035, .066), (0, .076), (-.035, .066), (-.058, .035)], -.13, .13, '#2f8f63', '#8fe0a8', .012, girar((X, Y - .02, z + .185), 0, 0, 90), verso=True)
    m.bloco((X, Y - .02, z + .183), (.24, .1, .012), '#fff0b8', None, .004)
    # tinteiro com pena, carimbo, papeis, xicara e globo
    X, Y = .36, .1
    m.gira([(.045, 0, .8), (.048, .012), (.044, .045, 1.05), (.022, .055), (.024, .066, 1.1), (.016, .062, .5)], 10, AZUL, AZUL2, (X, Y, z))
    m.arredonda_folha((X, Y, z + .05), 35, .27, .034, 78, -45, '#f4ead4', '#ffffff', 5)
    for i, g in enumerate((10, -7, 3)):
        m.bloco((-.38, .0, z + .007 + i * .011), (.21, .27, .01), ('#f3e2c0', '#fffaf0', '#fffdf6')[i], None, .003, (0, 0, g))
    for i in range(5):
        m.ripa((-.39, .07 - i * .034, z + .0345), DIR, (0, 1, 0), .13 - .05 * (i == 4), .007, .001, '#a59274', .0003, var=0)
    m.gira([(.03, 0, .8), (.032, .02), (.014, .03), (.012, .05), (.024, .07, 1.05), (.018, .09, 1.1), (0, .095, 1.1)], 10, PAU, PAU2, (.42, -.12, z))
    m.gira([(.045, 0, .85), (.047, .01)], 12, TERRACOTA, None, (.54, -.12, z))
    globo(m, .68, .07, z, 1.35)
    # plaqueta com chapeuzinho
    M = girar((0, -.265, z - .005), -18)
    m.recorte([(-.17, 0), (.17, 0), (.155, .07), (-.155, .07)], -.012, .012, DOURADO, DOURADO2, .006, M, verso=True)
    m.chapa([(-.05, .018), (.05, .018), (.05, .026), (.028, .026), (.026, .056), (-.026, .056), (-.028, .026), (-.05, .026)], -.0135, NOBRE, None, M)
    m.pe(.12, .74)
    modelo('sala_mesa_prefeito', [m.obj()])


def pref_cadeira():
    """Poltrona alta de couro com capitone, bracos de voluta e coroa de folhas."""
    m = Movel(52, .03)
    for s in (-1, 1):
        for y in (-.2, .22):
            pezinho(m, s * .27, y, .16, .042)
        m.gira([(.03, .16), (.034, .2, 1.05), (.022, .24, .85), (.03, .3), (.022, .4, .85), (.034, .47, 1.05), (.026, .52)], 9, NOBRE, NOBRE2, (s * .3, -.19, 0), tampa=False)
        m.varre([(s * .3, .2, .6), (s * .305, .0, .56), (s * .305, -.18, .545)] + [(s * .305, y, z) for y, z in arco(-.19, .5, .045, 90, 330, 6, .02)], ret(.075, .05, .014), NOBRE, NOBRE2, ref=(1, 0, 0), esc=[1, 1, 1.05] + [1 - .06 * i for i in range(7)], ch=0)
        m.fofa((s * .303, -.02, .59), (.075, .25, .035), CARMIM, CARMIM2, .017)
    m.bloco((0, 0, .25), (.64, .54, .13), NOBRE, NOBRE2, .025)
    m.fofo((0, -.03, ASSENTO - .04), .29, .24, .11, CARMIM, CARMIM2, .07, None, DOURADO, [(0, 0)], 4, .7)
    fora = espelha([(.31, .3), (.33, .8), (.34, 1.12), (.3, 1.26), (.2, 1.33), (.09, 1.41), (0, 1.43)])
    m.recorte(fora, .2, .27, NOBRE, NOBRE2, .02, verso=True)
    m.recorte(espelha([(.245, .44), (.262, .8), (.268, 1.1), (.235, 1.2), (.15, 1.265), (.06, 1.32), (0, 1.335)]), .15, .205, CARMIM, CARMIM2, .035)
    for i, (x, z) in enumerate(((-.16, .72), (0, .72), (.16, .72), (-.08, .87), (.08, .87), (-.16, 1.02), (0, 1.02), (.16, 1.02), (-.08, 1.16), (.08, 1.16))):
        m.prego((x, .152, z), FRENTE, .018, DOURADO, .6, 7)
    for i in range(11):
        k = i / 10
        for s in (-1, 1):
            p = (s * (.285 + .02 * min(1, k * 2)), .198, .46 + .72 * k)
            m.prego(p, FRENTE, .011, DOURADO2, .6, 5)
    m.recorte(curva(lambda a: .055 * (1 + .25 * abs(math.cos(4 * a))), 32, 0, 1.425), .165, .2, DOURADO, DOURADO2, .01)
    m.bola((0, .165, 1.425), .024, CARMIM, CARMIM2, 9, 5)
    for s in (-1, 1):
        m.bola((s * .325, .235, 1.29), .035, DOURADO, DOURADO2, 9, 6)
    m.pe(.12, .74)
    modelo('sala_cadeira_prefeito', [m.obj()])


def bandeira(nome, cor, cor2, faixa_, faixa2, emblema):
    """Mastro com bandeira de pano em pregas, franja dourada e emblema."""
    m = Movel(53, .02)
    m.gira([(.17, 0, .75), (.175, .02), (.15, .045, 1.05), (.06, .065, .85), (.045, .1), (.03, .12, .85)], 18, NOBRE, NOBRE2, tampa=False)
    m.gira([(.1535, .036), (.156, .044, 1.1), (.15, .05)], 18, DOURADO, DOURADO2, tampa=False)
    m.gira([(.019, .1), (.019, 1.86)], 8, DOURADO, DOURADO2, tampa=False)
    m.gira([(.02, 1.84, .8), (.04, 1.86, 1.05), (.02, 1.88, .85), (.045, 1.92), (.035, 1.96, 1.1), (0, 2.01, 1.15)], 10, DOURADO, DOURADO2)
    L, H = .52, .92

    def S(u, v):  # v = 0 embaixo
        cai = .42 * u ** 1.4
        y = -.02 - .05 * math.sin(u * 11) * (.45 + .55 * u)
        return Vector((.018 + L * u * (.92 - .1 * (1 - v)), y, 1.8 - H * (1 - v) - cai * (.75 + .25 * (1 - v))))
    pregas = lambda u, v: .9 + .16 * math.cos(u * 11 + .4)
    for v0, v1, a, b in ((0, .28, cor, cor2), (.28, .4, faixa_, faixa2), (.4, 1, cor, cor2)):
        m.grade(lambda u, v: S(u, v0 + (v1 - v0) * v), 14, 2 if v1 - v0 < .5 else 4, a, b, pregas)
        m.grade(lambda u, v: S(1 - u, v0 + (v1 - v0) * v) + Vector((0, .004, 0)), 14, 1, tom_hex(a, .75), tom_hex(b, .75))
    # emblema aplicado, acompanhando as pregas
    for pts, c in emblema:
        vs = [S(.5 + x, .7 + z) + Vector((0, -.007, 0)) for x, z in pts]
        o = sum(vs, Vector()) / len(vs) + Vector((0, -.004, 0))
        m.add(vs + [o], [(i, (i + 1) % len(vs), len(vs)) for i in range(len(vs))], [rgb(c)] * (len(vs) + 1), [ZERO] * (len(vs) + 1))
    m.varre([S(i / 14, 0) for i in range(15)], redondo(.012, 4), DOURADO, DOURADO2, ref=(0, 1, 0), ch=0)
    for i in range(20):
        p = S((i + .5) / 20, 0)
        m.varre([p, p + Vector((0, 0, -.05))], redondo(.007, 3), DOURADO2, DOURADO, ref=(1, 0, 0), ch=0, var=.08)
    m.varre([S(1, i / 5) for i in range(6)], redondo(.009, 4), DOURADO, DOURADO2, ref=(1, 0, 0), ch=0)
    # cordao com borlas
    m.varre([(0, -.022, 1.83), (-.05, -.035, 1.7), (-.045, -.04, 1.5)], redondo(.007, 5), DOURADO2, ref=(0, 1, 0), ch=0)
    m.gira([(.026, 0, .85), (.02, .05), (.012, .07, 1.1), (.016, .085, 1.1), (0, .095)], 8, DOURADO, DOURADO2, (-.045, -.04, 1.41))
    m.pe(.08, .78)
    modelo(nome, [m.obj()])


def pref_vitrine():
    """Mostruario da colecao: peixe, borboletas, concha e pedra sobre veludo, em caixa dourada."""
    m = Movel(54, .025)
    for sx in (-1, 1):
        for sy in (-1, 1):
            pezinho(m, sx * .5, sy * .17, .09, .036)
    m.bloco((0, 0, .32), (1.18, .48, .46), NOBRE, NOBRE2, .02)
    m.bloco((0, 0, .11), (1.21, .51, .05), NOBRE, NOBRE2, .014)
    for i in (-1, 0, 1):
        m.painel((i * .375, -.24, .335), .35, .34, NOBRE2, '#cf8a66', .035, miolo='#a55c44', miolo2='#c98062')
        m.recorte(curva(lambda a: .032 * (1 + .3 * abs(math.cos(4 * a))), 24, i * .375, .335), -.272, -.258, DOURADO, DOURADO2, .006, fundo=False)
    for s in (-1, 1):
        m.painel((s * .59, 0, .335), .4, .34, NOBRE, NOBRE2, .045, (0, s, 0), '#8f4e3c', '#b56c4f')
    m.fofa((0, 0, .565), (1.22, .52, .045), DOURADO, DOURADO2, .018, 2)
    m.fofo((0, 0, .575), .555, .205, .04, '#2f5f78', '#5b9ab0', .04, None, None, (), 3, .9)
    z, t = .615, .97
    for sx in (-1, 1):  # armacao do vidro
        for sy in (-1, 1):
            m.varre([(sx * .585, sy * .235, .585), (sx * .585, sy * .235, t)], ret(.024, .024, .006), DOURADO, DOURADO2, ch=0)
            m.bola((sx * .585, sy * .235, t + .012), .02, DOURADO, DOURADO2, 7, 4)
        m.varre([(sx * .585, -.235, t), (sx * .585, .235, t)], ret(.024, .024, .006), DOURADO, DOURADO2, ch=0)
        m.varre([(-.585, sx * .235, t), (.585, sx * .235, t)], ret(.024, .024, .006), DOURADO, DOURADO2, ref=(0, 1, 0), ch=0)
    # peixe dourado no suporte
    X = -.35
    m.gira([(.045, 0, .8), (.047, .012), (.01, .02), (.008, .09)], 10, DOURADO, DOURADO2, (X, 0, z - .01))
    C = Vector((X, 0, z + .13))
    m.gira([(.0, -.13, .9), (.03, -.11), (.062, -.045), (.066, .02), (.045, .085), (.018, .12)], 12, '#ff8f3f', '#ff8f3f', M=girar(C, 0, 90) @ Matrix.Diagonal((1, .55, 1, 1)))
    for s in (-1, 1):
        m.peca([C + Vector(p) for p in ((.11, 0, 0), (.2, .0, .075), (.17, 0, 0), (.2, 0, -.075))][::s], [(0, 1, 2, 3)], '#ffb45e', '#ffd98a', solto=None)
        m.peca([C + Vector(p) for p in ((-.05, 0, .055), (.05, 0, .055), (.06, 0, .11), (-.0, 0, .105))][::s], [(0, 1, 2, 3)], '#ffb45e', '#ffd98a', solto=None)
        m.prego(C + Vector((-.085, s * .024, .015)), (0, s, 0), .012, '#4a3328', .4, 7)
        m.recorte([(-.03, 0), (.0, -.012), (.045, -.035), (.045, .02), (.0, .014)], -.04, -.034, '#ffd98a', None, .002, girar(C)) if s < 0 else None
    for i in range(3):
        m.varre([C + Vector((-.03 + i * .035, -.034 * math.cos(a) * 1.05, .06 * math.sin(a) * (1, 1, .85)[i])) for a in (-1.1, -.5, 0, .5, 1.1)], ret(.01, .004, .001), '#fff3d8', ref=(1, 0, 0), ch=0, var=0)
    # borboletas em alfinetes
    for X, Y, c, c2, e in ((.02, -.02, '#4fa8e0', '#b4e4ff', 1.0), (.17, .08, '#f0894a', '#ffd98a', .75)):
        m.gira([(.03 * e, 0, .8), (.03 * e, .01), (.005, .016), (.005, .12)], 8, DOURADO, DOURADO2, (X, Y, z - .01))
        P = girar((X, Y, z + .12), 48, 0, 0)
        for s in (-1, 1):
            for pts, k in (([(0, .005), (.035, .055), (.085, .08), (.11, .055), (.095, .012), (.04, -.004)], 1), ([(0, 0), (.045, -.012), (.08, -.035), (.07, -.072), (.03, -.065)], .85)):
                q = [(s * x * e, y * e, abs(x) * .28 * e) for x, y in pts]
                m.peca(q if (k == 1) == (s < 0) else q[::-1], [tuple(range(len(q)))], tom_hex(c, k), c2, P, solto=None)
                g = [(s * (.55 * .06 + .55 * (x - .06) + .03) * e if k == 1 else s * (.055 + .5 * (x - .055)) * e, ((.045 + .5 * (y - .045)) if k == 1 else (-.04 + .5 * (y + .04))) * e, abs(x) * .28 * e + .008) for x, y in pts]
                m.peca(g if (k == 1) == (s < 0) else g[::-1], [tuple(range(len(g)))], '#fff6dc', None, P, solto=None, var=0)
        m.bola((0, 0, .008), (.009 * e, .05 * e, .009 * e), '#4a3328', None, 6, 4, P)
    # concha e cristal
    X = .37
    n = 9
    vs = [Vector((X, .06, z + .012))] + [Vector((X + r_ * math.cos(a), .06 + r_ * 1.05 * math.sin(a), z + h + (.012 if i % 2 else 0))) for r_, h in ((.06, .045), (.115, .02)) for i, a in enumerate([math.radians(205 + 130 * k / (n - 1)) for k in range(n)])]
    m.add(vs, [(0, 1 + i, 2 + i) for i in range(n - 1)] + [(1 + i, 1 + n + i, 2 + n + i, 2 + i) for i in range(n - 1)], [rgb('#f08a86')] + [rgb('#ffb8a8')] * n + [rgb('#fff0e2')] * n, [ZERO] * len(vs))
    for x, y, h, g in ((.49, .05, .13, 0), (.455, .07, .09, -16), (.525, .06, .08, 18)):
        m.gira([(.022, 0, .75), (.03, h * .15), (.026, h * .7, 1.1), (0, h, 1.25)], 6, '#8f74d8', '#e0ccff', M=girar((x, y, z - .01), 0, g))
    m.pe(.12, .74)
    modelo('sala_vitrine', [m.obj()])


def tapete_longo():
    """Passadeira com barra dourada, losangos e franja nas pontas."""
    m = Movel(55, .02)
    W, L = 1.3, 3.18
    m.bloco((0, 0, .008), (W, L, .016), CARMIM, '#b9524a', .006)
    faixa = lambda x0, x1, y0, y1, z, c: m.add([Vector((x0, y0, z)), Vector((x1, y0, z)), Vector((x1, y1, z)), Vector((x0, y1, z))], [(0, 1, 2, 3)], [tom(rgb(c), m.r.uniform(.96, 1.04))] * 4, [UP] * 4)
    a, b = W / 2 - .05, L / 2 - .05
    for d, w, c, z in ((0, .03, DOURADO2, .0175), (.05, .085, '#8f3a35', .0172), (.15, .018, DOURADO2, .0175)):
        x, y = a - d, b - d
        for s in (-1, 1):
            faixa(min(s * x, s * (x - w)), max(s * x, s * (x - w)), -y, y, z, c)
            faixa(-x + w, x - w, min(s * y, s * (y - w)), max(s * y, s * (y - w)), z, c)
    n = 34
    los = lambda x, y, r, k, c, z: m.add([Vector((x, y - r * k, z)), Vector((x + r, y, z)), Vector((x, y + r * k, z)), Vector((x - r, y, z))], [(0, 1, 2, 3)], [rgb(c)] * 4, [UP] * 4)
    for i in range(n):
        y = -b + .0925 + (2 * b - .185) * i / (n - 1)
        for s in (-1, 1):
            los(s * (a - .0925), y, .026, 1, DOURADO2 if i % 2 else '#f3d9c0', .0182)
    for i in range(1, 11):
        for s in (-1, 1):
            los(-a + .0925 + (2 * a - .185) * i / 11, s * (b - .0925), .026, 1, DOURADO2 if i % 2 else '#f3d9c0', .0182)
    for i in range(6):  # medalhoes no meio
        y = (i - 2.5) * .44
        los(0, y, .25, .82, '#cf6a5c', .0178)
        los(0, y, .21, .82, '#a5443d', .0182)
        for g in range(8):
            t = math.tau * g / 8
            d, q = Vector((math.cos(t), math.sin(t), 0)), Vector((-math.sin(t), math.cos(t), 0))
            o = Vector((0, y, .0187))
            R = .115 if g % 2 == 0 else .08
            m.add([o + d * .02, o + d * R * .6 - q * .022, o + d * R, o + d * R * .6 + q * .022], [(0, 1, 2, 3)], [rgb(DOURADO)] * 2 + [rgb(DOURADO2)] * 2, [UP] * 4)
        for s in (-1, 1):
            los(s * .33, y + .22 if i < 5 else y - 2.42 + .0, .05, 1.2, '#cf6a5c', .0178) if i < 5 else None
    for i in range(40):
        x = -W / 2 + .016 + (W - .032) * i / 39
        for s in (-1, 1):
            m.add([Vector((x - .011, s * L / 2, .012)), Vector((x + .011, s * L / 2, .012)), Vector((x + .008 + m.r.uniform(-.006, .006), s * (L / 2 + .06), .004)), Vector((x - .008, s * (L / 2 + .06), .004))][::-s], [(0, 1, 2, 3)], [rgb(DOURADO)] * 2 + [rgb(DOURADO2)] * 2, [UP] * 4)
    modelo('sala_tapete', [m.obj()])


# ---------- paredes ----------
def moldura(m, w, h, cor, top, fundo, fundo2=None):
    """Quadro com moldura arredondada; a pintura comeca em y = -.02."""
    for s in (-1, 1):
        m.varre([(-w / 2, -.026, s * (h / 2 - .025)), (w / 2, -.026, s * (h / 2 - .025))], ret(.05, .052, .014), cor, top, ref=(0, 1, 0), ch=.012)
        m.varre([(s * (w / 2 - .025), -.026, -h / 2 + .03), (s * (w / 2 - .025), -.026, h / 2 - .03)], ret(.052, .05, .014), cor, top, ref=(0, 1, 0), ch=0)
    a, b = w / 2 - .045, h / 2 - .045
    m.chapa([(-a, -b), (a, -b), (a, b), (-a, b)], -.02, fundo, fundo2)


def paredes():
    m = Movel(56, .02)
    moldura(m, .62, .74, VERDE, VERDE2, '#cdebdc', '#f4fcf6')
    m.recorte(curva(lambda a: .17, 24, 0, .05), -.03, -.02, '#ffffff', None, .006, fundo=False)
    k, r = .042, .12
    m.recorte([(a, .05 + b) for a, b in ((k, -r), (k, -k), (r, -k), (r, k), (k, k), (k, r), (-k, r), (-k, k), (-r, k), (-r, -k), (-k, -k), (-k, -r))], -.05, -.03, '#3fae6b', '#7fdc9c', .01, fundo=False)
    for s in (-1, 1):
        m.varre([(s * .02, -.03, -.25), (s * .12, -.03, -.2), (s * .2, -.03, -.1)], redondo(.006, 4), VERDE, ch=0, ref=(0, 1, 0))
        for i in range(4):
            for q in (-1, 1):
                x, z = s * (.05 + i * .043), -.24 + i * .035
                p = [(x, z), (x + s * .022 + q * .012, z + .012 - q * s * 0 + q * .012), (x + s * .025 - q * .01, z + .03 + q * .025), (x - s * .004, z + .016)]
                ar = sum(p[j][0] * p[(j + 1) % 4][1] - p[(j + 1) % 4][0] * p[j][1] for j in range(4))
                m.chapa(p if ar > 0 else p[::-1], -.032, VERDE, VERDE2)
    modelo('sala_cartaz_farmacia', [m.obj()])

    m = Movel(57, .02)
    moldura(m, .62, .74, LILAS, LILAS2, '#ffe9e4', '#fffaf4')
    m.gira([(.05, 0, .8), (.09, .05), (.095, .1), (.06, .16), (.07, .18, 1.1)], 12, TEAL, TEAL2, M=girar((0, -.03, -.27)) @ Matrix.Diagonal((1, .3, 1, 1)))
    for x, z, t, c, e in ((-.1, .02, 'rosa', '#ff9db8', .085), (.09, .0, 'cravo', MOSTARDA2, .078), (0, .13, 'rosa', '#ff8a76', .09), (-.13, .17, 'margarida', '#ffffff', .066), (.13, .16, 'cravo', '#b99be6', .07), (0, -.03, 'margarida', '#ffffff', .055)):
        m.varre([(0, -.028, -.1), (x * .7, -.028, z * .5 - .03), (x, -.03, z)], redondo(.006, 3), '#4d8a3e', '#7fc05c', ref=(0, 1, 0), ch=0)
        planta_flor(m, (x, -.045, z), t, c, e, (0, -1, .12))
    for g in (150, 30, 200, -20):
        a = math.radians(g)
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.folha(Vector((0, -.032, -.06)), d, Vector((0, -1, 0)), .17, .04, rgb('#3f8a3c'), rgb('#9ad860'), (0, -.8, .6), .05)
    modelo('sala_cartaz_flor', [m.obj()])

    m = Movel(58, .02)
    moldura(m, .62, .74, VERDURA, VERDURA2, '#ffe3a8', '#fff6d6')
    m.recorte(curva(lambda a: .17 * (1 + .1 * math.cos(2 * a)) - .045 * math.exp(-((a - math.pi / 2) / .35) ** 2), 26, 0, -.05), -.05, -.02, '#d6402e', '#ff8a70', .018, fundo=False)
    m.chapa(curva(lambda a: .03, 10, -.08, .03), -.0515, '#ffd9cc')
    m.varre([(0, -.045, .1), (.012, -.045, .16), (.035, -.045, .2)], redondo(.011, 5), '#7a4f2e', ref=(0, 1, 0), ch=0)
    m.recorte([(.02, .13), (.09, .12), (.16, .17), (.18, .23), (.1, .225), (.04, .19)], -.045, -.025, '#4d9a43', '#b4e56c', .008, fundo=False)
    for x, z in ((-.2, .22), (.2, -.26), (-.2, -.27)):
        m.florida(x, z, .035, -.021, '#ffffff', MOSTARDA)
    modelo('sala_cartaz_fruta', [m.obj()])

    # brasao da ilha com laco e ramos
    m = Movel(59, .02)
    m.recorte(escudo(1.42, 0, .02), -.06, 0, DOURADO, DOURADO2, .02)
    m.recorte(escudo(1.2, 0, .02), -.072, -.05, '#6fc0e4', '#d8f3fb', .008, fundo=False)
    m.recorte(curva(lambda a: .07, 16, .1, .2), -.08, -.07, '#ff9a4a', '#ffd06a', .006, fundo=False)
    m.recorte([(-.2, -.1), (.22, -.1), (.13, .03), (.02, .1), (-.06, .12), (-.13, .04)], -.084, -.07, '#5fae52', '#a5db72', .008, fundo=False)
    m.recorte([(0, -.28), (.13, -.2), (.232, -.08), (.12, -.065), (.0, -.085), (-.12, -.065), (-.232, -.08), (-.13, -.2)], -.088, -.07, '#2f7fa8', '#6cc6dc', .008, fundo=False)
    m.varre([(-.03, -.085, .08), (-.035, -.085, .18)], redondo(.01, 5), PAU_E, PAU, ref=(0, 1, 0), ch=0)
    for x, z, q in ((-.07, .19, .04), (0, .2, .04), (-.035, .235, .042)):
        m.recorte(curva(lambda a: q, 10, x, z), -.1, -.085, '#4f9a4c', '#9ad66e', .008, fundo=False)
    for s in (-1, 1):
        for i in range(7):  # louros
            a = math.radians(-78 + i * 21)
            p = Vector((s * .44 * math.cos(a), -.03, .02 + .4 * math.sin(a)))
            d = Vector((-s * math.sin(a) * .8 + s * .5, 0, math.cos(a) + .1)).normalized()
            for q in (1, -1):
                dd = Matrix.Rotation(q * .5, 3, 'Y') @ d
                m.folha(p, dd, Vector((0, -1, 0)), .11, .034, rgb('#b8892a'), rgb('#ffe38a'), (0, -.8, .6), .1)
    for s in (-1, 1):
        m.recorte([(0, -.4), (s * .1, -.36), (s * .15, -.43), (s * .1, -.47)][::s], -.05, -.02, CARMIM, CARMIM2, .008, fundo=False)
        m.recorte([(s * .01, -.43), (s * .06, -.45), (s * .1, -.54), (s * .05, -.52), (s * .02, -.55)][::-s], -.045, -.02, CARMIM, CARMIM2, .006, fundo=False)
    m.bola((0, -.05, -.42), .03, DOURADO, DOURADO2, 9, 5)
    modelo('sala_brasao', [m.obj()])

    # relogio de parede
    m = Movel(60, .02)
    M = girar((0, 0, 0), 90)
    m.gira([(.19, 0, .8), (.2, .02), (.2, .04, 1.05), (.18, .055, 1.08), (.165, .05), (.162, .03, .7)], 28, PAU, PAU2, M=M, tampa=False)
    m.gira([(.165, .032), (0, .034)], 26, '#fff9e8', M=M, var=0)
    for i in range(12):
        a = math.tau * i / 12
        m.chapa(curva(lambda b: .011 if i % 3 == 0 else .006, 7, .135 * math.sin(a), .135 * math.cos(a)), -.0355, TERRACOTA if i % 3 == 0 else PAU)
    for a, l, w, y in ((math.radians(305), .075, .008, -.037), (math.radians(60), .11, .006, -.039)):
        d, q = Vector((math.sin(a), math.cos(a))), Vector((math.cos(a), -math.sin(a)))
        m.chapa([tuple(-d * .02 + q * w), tuple(d * l), tuple(-d * .02 - q * w)][::-1], y, ESCURO)
    m.prego((0, -.036, 0), FRENTE, .014, DOURADO, .6, 9)
    for s in (-1, 1):
        m.bola((s * .09, -.03, .2), .032, DOURADO, DOURADO2, 9, 6)
    modelo('sala_relogio', [m.obj()])

    # varal de ervas e flores secas
    m = Movel(61, .04)
    m.varre([(-.56, -.07, .16), (.56, -.07, .16)], redondo(.013, 6), PAU, PAU2, ref=(0, 1, 0))
    for s in (-1, 1):
        m.varre([(s * .5, 0, .16), (s * .5, -.07, .16)], redondo(.01, 5), DOURADO, DOURADO2, ref=(1, 0, 0), ch=0)
    macos = (('#8f7fd0', '#c8b8f0'), ('#5b8f45', '#a5d873'), ('#e0a040', '#ffdc86'), ('#d9737f', '#ffb8b4'), ('#6f9a5c', '#c3dc9a'))
    for i, (c, c2) in enumerate(macos):
        x = (i - 2) * .22
        m.varre([(x, -.07, .16), (x, -.075, .08)], redondo(.003, 3), '#e8d3a8', ch=0)
        for k in range(9):
            a = (k - 4) * .085
            p = Vector((x, -.075, .08))
            q = p + Vector((math.sin(a) * .2, -.03 * math.cos(k * 2.1), -.2 - .05 * ((k * 5) % 3)))
            m.varre([p, (p + q) / 2, q], redondo(.004, 3), '#7a9a55', '#a5bd6a', ch=0, var=0)
            for j in range(2):
                m.bola(q + (p - q) * j * .22, (.017, .017, .026), c, c2, 5, 3)
        m.bloco((x, -.076, .045), (.045, .035, .02), (TERRACOTA, MOSTARDA, TEAL)[i % 3], None, .006)
    modelo('sala_ervas', [m.obj()])

    # lousa do hortifruti: so' desenhos de giz
    m = Movel(62, .02)
    moldura(m, .96, .56, PAU, PAU2, '#3d5a4c', '#4f7060')
    giz = lambda pts, c='#fff6dc', e=.0045: m.varre([(x, -.023, z) for x, z in pts], redondo(e, 3), c, ref=(0, 1, 0), ch=0, var=0)
    circ = lambda x, z, r_, n=12, s=1: [(x + r_ * math.cos(math.tau * i / n), z + r_ * s * math.sin(math.tau * i / n)) for i in range(n + 1)]
    giz(circ(-.28, .03, .085), '#ffb0a0')
    giz([(-.28, .1), (-.27, .15)])
    giz([(-.27, .13), (-.22, .16), (-.19, .13), (-.24, .115), (-.27, .13)], '#b4e08a')
    giz([(-.06, .1), (-.045, .02), (.01, -.05), (.09, -.07), (.1, -.05), (.05, -.0), (.02, .06), (-.03, .11), (-.06, .1)], '#ffe38a')
    giz(circ(.28, .02, .08), '#ffc27a')
    for i in range(3):
        a = math.pi * i / 3
        giz([(.28 - .065 * math.cos(a), .02 - .065 * math.sin(a)), (.28 + .065 * math.cos(a), .02 + .065 * math.sin(a))], '#ffc27a', .003)
    for x in (-.28, .02, .28):
        for k in range(3):
            m.chapa(curva(lambda a: .011, 6, x + (k - 1) * .04, -.14), -.0215, MOSTARDA2)
    giz([(-.42 + .84 * i / 14, .195 + .008 * (-1) ** i) for i in range(15)], '#ffffff', .0035)
    m.bloco((0, -.06, -.265), (.7, .05, .018), PAU, PAU2, .005)
    for x, c in ((-.1, '#ffffff'), (-.03, '#ffe38a'), (.22, '#ffb0a0')):
        m.varre([(x, -.06, -.25), (x + .05, -.062, -.25)], redondo(.007, 5), c, ref=(0, 1, 0), ch=0)
    modelo('sala_lousa', [m.obj()])


def bando(nome, cor, cor2, barra, barra2, estampa=None):
    """Bando de pano sobre a cortina da janela (mesma origem de `window`): gomos franzidos com barra."""
    m = Movel(63, .015)
    zt, W, n = VIDRO[2] + .19, .58, 5

    def S(u, v):  # v = 0 em cima
        k = u * n % 1 if u < 1 else 1
        onda = math.sin(math.pi * k)
        z = zt - (.17 + .095 * onda) * v
        k = min(1, min(u, 1 - u) / .045)  # nas pontas o pano faz a curva e volta para a parede
        return Vector(((2 * u - 1) * W * (1 + .02 * v), -.02 - .135 * math.sin(k * math.pi / 2) - .012 * math.cos(u * n * 3 * math.tau) * (1 - .3 * v) - .035 * onda * v, z))
    prega = lambda u, v: .9 + .13 * math.cos(u * n * 3 * math.tau)
    colunas = [0, .012, .028, .045] + [i / 30 for i in range(2, 29)] + [.955, .972, .988, 1]
    c = len(colunas) - 1
    m.grade(lambda u, v: S(colunas[round(u * c)], 1 - v), c, 3, cor, cor2, lambda u, v: prega(colunas[round(u * c)], v))
    fio = [S(u, 1) for u in colunas]
    m.varre(fio, ret(.01, .03, .004), barra, barra2, ref=(0, 1, 0), ch=0)
    m.varre([(-W - .01, -.16, zt - .005), (W + .01, -.16, zt - .005)], ret(.03, .035, .01), barra, barra2, ref=(0, 1, 0))
    for i in range(1, n):
        p = S(i / n, 1)
        if estampa == 'franja':
            m.gira([(.02, -.06, .85), (.014, -.02), (.017, .0, 1.1), (0, .012)], 7, DOURADO, DOURADO2, tuple(p + Vector((0, -.01, 0))))
        else:
            for s in (-1, 1):
                m.bola(p + Vector((s * .024, -.018, .0)), (.024, .012, .015), barra, barra2, 6, 4)
    if estampa in ('flor', 'bolinha'):
        for i in range(n):
            for u, v in ((.5, .62), (.22, .3), (.78, .3)):
                p = S((i + u) / n, v) + Vector((0, -.006, 0))
                m.chapa([(p.x + x, p.z + z) for x, z in curva((lambda a: .02 * (.7 + .4 * abs(math.sin(2.5 * a)))) if estampa == 'flor' else (lambda a: .012), 10, 0, 0)], p.y - .004, '#fff6e4')
    modelo(nome, [m.obj()])


if __name__ == '__main__':
    reset()
    farmacia_balcao(); farmacia_estante('sala_estante_farmacia', 42); farmacia_estante('sala_estante_farmacia_b', 77); farmacia_balanca()
    flor_balcao(); flor_expositor(); flor_arara()
    hort_balcao(); hort_estante()
    hort_banca('sala_banca_a', ('maca', 'laranja', 'uva', 'pessego'), 48)
    hort_banca('sala_banca_b', ('pera', 'tomate', 'limao', 'ameixa'), 49)
    pref_mesa(); pref_cadeira(); pref_vitrine(); tapete_longo(); paredes()
    bandeira('sala_bandeira_ilha', AZUL, AZUL2, DOURADO, DOURADO2, [(curva(lambda a: .11 * (1 + .35 * abs(math.cos(4 * a))), 32, 0, 0), '#ffe08a'), (curva(lambda a: .07, 14, 0, 0), '#ffb84d')])
    bandeira('sala_bandeira_vila', '#4c944a', '#8fd06a', '#f3e3c4', '#fffaf0', [([(0, -.12), (.1, -.06), (.17, .03), (.13, .09), (.04, .085), (0, .05), (-.04, .085), (-.13, .09), (-.17, .03), (-.1, -.06)], '#fff3d8')])
    bando('sala_bando_coral', TERRACOTA, TERRACOTA2, CREME, CREME2, 'bolinha')
    bando('sala_bando_menta', '#4fa590', '#9fdcc8', CREME, '#ffffff')
    bando('sala_bando_rosa', '#e58ba8', '#ffc4d6', LILAS, LILAS2, 'flor')
    bando('sala_bando_azul', AZUL, AZUL2, DOURADO, DOURADO2, 'franja')
    export('lojas')
