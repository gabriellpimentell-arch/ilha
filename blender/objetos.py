import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *

# Objetos da ilha -> assets/objetos.glb. Frente = -Y. Origem no chao, no centro da celula.
# As formas extras (prisma, faixa, torno, folha...) tambem sao usadas por moveis.py.

FOLHA, FOLHA2 = '#58a84f', '#7cc65a'
TRONCO, MADEIRA, MADEIRA2 = '#9a6b45', '#d8a56c', '#e8bd88'
CORAL, CORAL2 = '#e2705a', '#ec8068'
PAREDE, BRANCO, ESCURO = '#fbf0d9', '#fffaf0', '#4a3a35'
OURO, AGUA, LUZ = '#ffcf5a', '#59c9d6', '#ffeeb0'
METAL, TERRA = '#b9c6cc', '#b98a5a'


# ---------- formas extras ----------
def espelha(meia):
    """Perfil (x,z) do lado direito, de baixo para cima -> perfil inteiro anti-horario."""
    return list(meia) + [(-x, z) for x, z in reversed(meia) if x > 1e-6]


def prisma(cor, pts, y0, y1, top=None):
    """Perfil (x,z) anti-horario visto da frente, esticado de y0 (frente) ate y1 (fundo)."""
    n = len(pts)
    verts = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((j, i, n + i, n + j))
    return poly(cor, verts, faces, top=top)


def faixa(cor, fora, dentro, y0, y1, top=None):
    """Moldura aberta entre dois perfis de mesmo tamanho (arco da porta)."""
    n = len(fora)
    verts = ([(x, y0, z) for x, z in fora] + [(x, y0, z) for x, z in dentro]
             + [(x, y1, z) for x, z in fora] + [(x, y1, z) for x, z in dentro])
    f, d, bf, bd = 0, n, 2 * n, 3 * n
    faces = []
    for i in range(n - 1):
        j = i + 1
        faces += [(d + i, f + i, f + j, d + j), (bd + j, bf + j, bf + i, bd + i),
                  (f + j, f + i, bf + i, bf + j), (d + i, d + j, bd + j, bd + i)]
    u = n - 1
    faces += [(f, d, bd, bf), (d + u, f + u, bf + u, bd + u)]
    return poly(cor, verts, faces, top=top)


def torno(cor, prof, seg=8, loc=(0, 0, 0), top=None, base=False, tampa=True, smooth=True):
    """Gira o perfil [(raio,z), ...] (de baixo para cima, por fora). Tampas com quina viva."""
    seg = lados(seg)
    verts, faces, aneis = [], [], []

    def anel(r, z):
        k = len(verts)
        if r < 1e-5:
            verts.append((loc[0], loc[1], loc[2] + z))
            return [k] * seg
        for i in range(seg):
            a = math.tau * (i + 0.5) / seg
            verts.append((loc[0] + r * math.cos(a), loc[1] + r * math.sin(a), loc[2] + z))
        return list(range(k, k + seg))

    for r, z in prof:
        aneis.append(anel(r, z))
    for a, b in zip(aneis, aneis[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            q = []
            for v in (a[i], a[j], b[j], b[i]):
                if v not in q:
                    q.append(v)
            if len(q) > 2:
                faces.append(tuple(q))
    if base and prof[0][0] > 1e-5:
        faces.append(tuple(reversed(anel(*prof[0]))))
    if tampa and prof[-1][0] > 1e-5:
        faces.append(tuple(anel(*prof[-1])))
    return poly(cor, verts, faces, smooth=smooth, top=top)


def folha(cor, base, comp, larg, giro=0, sobe=45, esp=0.02, meio=0.55, top=None):
    """Folha fechada de 8 triangulos. giro: 0=+X, 90=+Y; sobe: graus acima do chao."""
    m = Matrix.Rotation(math.radians(giro), 4, 'Z') @ Matrix.Rotation(math.radians(-sobe), 4, 'Y')
    k = comp * meio
    local = [(0, 0, 0), (comp, 0, 0), (k, -larg, 0), (k, larg, 0), (k, 0, -esp), (k, 0, esp)]
    verts = [tuple(m @ Vector(p) + Vector(base)) for p in local]
    faces = []
    for sx in (0, 1):
        for sy in (0, 1):
            for sz in (0, 1):
                t = (sx, 2 + sy, 4 + sz)
                faces.append(t if (sx + sy + sz) % 2 else t[::-1])
    return poly(cor, verts, faces, top=top)


def gema(cor, r, loc, top=None):
    """Bolinha minima (8 triangulos)."""
    return folha(cor, (loc[0] - r, loc[1], loc[2]), 2 * r, r, 0, 0, r, 0.5, top)


def disco(cor, r, y, x, z, esp=0.03, seg=10):
    """Disco em pe virado para a frente; y = centro da espessura."""
    return cone(cor, r, r, esp, (x, y, z), (90, 0, 0), seg, smooth=False)


def cupula(cor, r, h, loc=(0, 0, 0), seg=8, top=None):
    """Meia bola apoiada no chao, sem fundo."""
    return torno(cor, [(r * .88, 0), (r, h * .3), (r * .82, h * .68), (r * .45, h * .93), (0, h)],
                 seg, loc, top)


def petalas(c, n, raio, vale, ponta, miolo, centro, botao, inclina=30):
    """Flor aberta: 4n+5 triangulos. ponta = altura da ponta das petalas em relacao ao centro."""
    verts = []
    for i in range(2 * n):
        a = math.pi * i / n - math.pi / 2
        r, z = (raio, ponta) if i % 2 == 0 else (raio * vale, ponta * .45)
        verts.append((r * math.cos(a), r * math.sin(a), z))
    ct, cb = 2 * n, 2 * n + 1
    verts += [(0, 0, 0), (0, 0, -.035)]
    b0 = len(verts)
    for i in range(5):
        a = math.tau * i / 5
        verts.append((botao * math.cos(a), botao * math.sin(a), -.02))
    verts.append((0, 0, .05))
    faces = []
    for i in range(2 * n):
        j = (i + 1) % (2 * n)
        faces += [(ct, i, j), (cb, j, i)]
    for i in range(5):
        faces.append((b0 + i, b0 + (i + 1) % 5, b0 + 5))
    m = Matrix.Rotation(math.radians(inclina), 4, 'X')
    o = poly(c, [tuple(m @ Vector(v) + Vector(centro)) for v in verts], faces)
    cores = [rgb(c)] * (2 * n + 2) + [rgb(miolo)] * 6
    for i, k in enumerate(cores):
        o.data.color_attributes['Col'].data[i].color = k
    return o


def haste(x, y, h, r=0.016):
    return torno(FOLHA, [(r, 0), (r, h)], 3, (x, y, 0), tampa=False)


def modelo(nome, corpo, **extras):
    """Raiz + body + nos especiais. extras: nome=(pecas, pivo)."""
    g = group(nome)
    part('body', corpo, parent=g)
    for k, (pecas, pivo) in extras.items():
        part(k, pecas, pivo, g)
    return g


def boneco(x, y):
    """Referencia de escala (1,1 m) so' para as fotos: criar DEPOIS de exportar."""
    return part('escala', [torno('#8fb7d9', [(.2, 0), (.15, .6)], 8, (x, y, 0)),
                           ball('#f7d0ae', .25, (x, y, .85))])


# ---------- plantas ----------
def arvore():
    modelo('tree', [
        torno(TRONCO, [(.23, 0), (.14, .22), (.13, 1.15)], 6, tampa=False, top='#ac7b52'),
        ico(FOLHA, (.82, .82, .62), (0, 0, 1.55), sub=3, smooth=True, top=FOLHA2),
        ball('#69b955', (.56, .56, .46), (0, 0, 2.12), seg=8, rings=5, top='#9ada72')])


def muda():
    modelo('sapling', [
        torno(TRONCO, [(.06, 0), (.035, .5)], 5, tampa=False),
        ball(FOLHA, (.27, .27, .25), (0, 0, .64), seg=8, rings=5, top='#9ada72'),
        folha(FOLHA2, (.03, 0, .26), .2, .06, 0, 30),
        folha(FOLHA2, (-.03, 0, .32), .18, .06, 180, 30)])


def broto():
    modelo('sprout', [
        torno('#a0744a', [(.17, 0), (.1, .05)], 6, top=TERRA),
        torno(FOLHA, [(.022, .03), (.018, .17)], 4, tampa=False),
        folha(FOLHA2, (0, 0, .15), .2, .07, -15, 35, top='#a4e07c'),
        folha(FOLHA2, (0, 0, .15), .18, .065, 165, 40, top='#a4e07c')])


def fruta():
    # origem no centro da fruta, para pendurar na copa
    modelo('fruit', [
        ball(OURO, (.12, .12, .11), seg=6, rings=4, top=CORAL),
        torno(TRONCO, [(.012, .09), (.012, .16)], 3, tampa=False),
        folha(FOLHA2, (0, 0, .12), .12, .04, -30, 20, .012)])


def arbusto():
    p = [cupula(FOLHA, .33, .52, (0, .04, 0), 10, FOLHA2),
         cupula('#4f9c49', .24, .36, (-.23, -.05, 0), 8, '#74bf56'),
         cupula('#4f9c49', .23, .33, (.24, -.08, 0), 8, '#74bf56')]
    for x, y, z in ((-.26, -.27, .2), (.02, -.28, .28), (.27, -.29, .18), (.12, -.2, .42)):
        p.append(gema('#ffb3a1', .042, (x, y, z), BRANCO))
    modelo('bush', p)


def flores():
    tulipa = [(0, 0), (.115, .07), (.08, .23)]
    modelo('flower_red', [
        haste(-.1, .05, .34), haste(.13, -.06, .22),
        torno('#d94f4a', tulipa, 5, (-.1, .05, .32), '#ff8a76', smooth=False),
        torno('#d94f4a', tulipa, 5, (.13, -.06, .2), '#ff8a76', smooth=False),
        folha(FOLHA, (-.1, .05, 0), .28, .05, 200, 55, top=FOLHA2),
        folha(FOLHA, (.12, -.06, 0), .24, .05, -20, 50, top=FOLHA2)])
    modelo('flower_yellow', [
        haste(-.1, .07, .4), haste(.13, -.08, .24),
        petalas('#ffd75e', 5, .19, .52, -.03, '#e58a3c', (-.1, .06, .42), .07),
        petalas('#ffe38a', 5, .16, .52, -.03, '#e58a3c', (.13, -.09, .26), .06),
        folha(FOLHA, (-.1, .07, 0), .28, .06, 200, 45, top=FOLHA2)])
    modelo('flower_blue', [
        haste(-.11, .07, .36), haste(.13, -.07, .24),
        petalas('#6f8fe8', 5, .17, .78, .05, OURO, (-.11, .06, .38), .055),
        petalas('#93aef5', 5, .15, .78, .05, OURO, (.13, -.08, .26), .05),
        folha(FOLHA, (.12, -.07, 0), .24, .06, -10, 45, top=FOLHA2)])


# ---------- natureza ----------
def pedra():
    a = ico('#8f9596', (.39, .34, .36), (-.05, .05, .17), sub=2, top='#c9cfcc')
    b = ico('#8f9596', (.17, .15, .16), (.29, -.22, .08), (0, 0, 25), top='#bcc3c0')
    for o in (a, b):
        for i, v in enumerate(o.data.vertices):
            k = 1 + .07 * math.sin(i * 2.4)
            v.co.x *= k
            v.co.y *= k
            v.co.z = max(0, v.co.z)
    modelo('rock', [a, b])


def concha():
    n = 9
    verts = [(0, .11, .02)]
    for r, alto, baixo in ((.12, .095, .07), (.21, .035, .004)):
        for i in range(n):
            a = math.radians(205 + 130 * i / (n - 1))
            verts.append((r * math.cos(a), .11 + r * 1.15 * math.sin(a), alto if i % 2 == 0 else baixo))
    m, e = 1, 1 + n
    faces = []
    for i in range(n - 1):
        faces += [(0, m + i, m + i + 1), (m + i, e + i, e + i + 1, m + i + 1)]
    # fundo e laterais
    faces += [(0, e + i + 1, e + i) for i in range(n - 1)]
    faces += [(0, e, m), (0, m + n - 1, e + n - 1)]
    modelo('shell', [poly('#f4a493', verts, faces, top='#fff0e2'),
                     box('#f4a493', (.13, .05, .035), (0, .11, .0185), top='#ffd9c8')])


# ---------- casa ----------
def janela(x, y, z, w, h, lado, corpo, vidro):
    """Moldura, vidro e cruz, cada camada 1,5 cm a frente da outra. (x,y) na face da parede."""
    dx, dy = {'s': (0, -1), 'l': (1, 0), 'o': (-1, 0)}[lado]

    def placa(cor, larg, alt, fora):
        tam = (larg, .08, alt) if lado == 's' else (.08, larg, alt)
        return box(cor, tam, (x + dx * fora, y + dy * fora, z))
    corpo.append(placa(BRANCO, w + .16, h + .16, 0))
    vidro.append(placa(LUZ, w, h, .015))
    corpo.append(placa(BRANCO, .05, h, .03))
    if lado == 's':
        corpo.append(placa(BRANCO, w, .05, .042))


def casa():
    c, vidro = [], []
    # telhado arredondado em fileiras de telhas, cumeeira de frente para o fundo
    fora = [(2.5, 1.4), (2.34, 1.92), (1.95, 2.36), (1.38, 2.68), (.72, 2.88), (0, 2.95)]
    norm = []
    for a, b in zip(fora, fora[1:]):
        norm.append(Vector((b[1] - a[1], a[0] - b[0])).normalized())
    vn = [norm[0]] + [(a + b).normalized() for a, b in zip(norm, norm[1:])] + [Vector((0, 1))]

    def recuo(i, d):
        return (fora[i][0] + vn[i].x * d, fora[i][1] + vn[i].y * d)
    for i in range(5):
        q = [recuo(i, -.14), recuo(i, .05), fora[i + 1], recuo(i + 1, -.14)]
        cor = CORAL if i % 2 == 0 else CORAL2
        c.append(prisma(cor, q, -2.07, 2.07))
        c.append(prisma(cor, [(-x, z) for x, z in reversed(q)], -2.07, 2.07))
    c.append(box('#cb5c49', (.26, 4.2, .12), (0, 0, 2.95)))
    # paredes: o topo entra ate o meio do telhado
    c.append(prisma('#f3e2c0', espelha([(2.3, 0), (2.3, 1.82)] + [recuo(i, -.07) for i in range(2, 6)]),
                    -1.8, 1.8, top=BRANCO))
    # base de pedra (aberta na porta) e cantos de madeira
    for s in (-1, 1):
        c.append(box('#a9a59a', (.14, 3.66, .22), (s * 2.27, 0, .11), top='#c9c4b6'))
        c.append(box('#a9a59a', (1.73, .1, .23), (s * 1.485, -1.79, .115), top='#c9c4b6'))
        c.append(box(MADEIRA, (.16, .16, 1.72), (s * 2.24, -1.74, .86)))
    c.append(box('#c9c4b6', (1.3, .36, .1), (0, -1.96, .05), top='#ded9cb'))
    # porta: vao escuro, moldura e folha com pivo na dobradica
    perfil = espelha([(.45, .11), (.45, 1.0), (.36, 1.24), (.17, 1.4)])
    c.append(prisma('#6b4a38', perfil, -1.812, -1.78, top=ESCURO))
    c.append(faixa(BRANCO, espelha([(.57, .1), (.57, 1.03), (.45, 1.33), (.21, 1.51)]),
                   espelha([(.46, .1), (.46, 1.0), (.37, 1.25), (.175, 1.41)]), -1.93, -1.79))
    porta = [prisma(TRONCO, perfil, -1.895, -1.825, top='#b8845a'),
             disco('#7f5638', .18, -1.895, 0, 1.06, .03, 8),
             disco(LUZ, .13, -1.905, 0, 1.06, .035, 8),
             box('#7f5638', (.02, .02, .66), (-.16, -1.896, .48)),
             box('#7f5638', (.02, .02, .66), (.16, -1.896, .48)),
             gema(OURO, .045, (.33, -1.925, .72))]
    # janelas
    for s in (-1, 1):
        x = s * 1.4
        janela(x, -1.8, 1.12, .78, .66, 's', c, vidro)
        janela(s * 2.3, 0, 1.08, .9, .62, 'l' if s > 0 else 'o', c, vidro)
        c.append(box(TRONCO, (.94, .2, .17), (x, -1.93, .56), top='#b8845a'))
        for k, cor in ((-1, '#ff8a76'), (0, OURO), (1, '#ffb3c4')):
            c.append(folha(FOLHA, (x + k * .28, -1.93, .6), .19, .13, 90, 85, .08, top=FOLHA2))
            c.append(gema(cor, .075, (x + k * .28, -1.99, .75)))
    # janelinha redonda do sotao
    c.append(disco(BRANCO, .34, -1.8, 0, 2.12, .08, 8))
    vidro.append(disco(LUZ, .25, -1.815, 0, 2.12, .08, 8))
    c.append(box(BRANCO, (.04, .08, .5), (0, -1.83, 2.12)))
    c.append(box(BRANCO, (.5, .08, .04), (0, -1.842, 2.12)))
    # chamine
    c.append(box('#b99d86', (.42, .42, .85), (1.25, .7, 2.78), top='#d3b9a0'))
    c.append(box('#cb5c49', (.54, .54, .12), (1.25, .7, 3.2)))
    # lampiao ao lado da porta
    c.append(box(ESCURO, (.06, .14, .04), (.74, -1.85, 1.47)))
    vidro.append(box(LUZ, (.12, .12, .17), (.74, -1.9, 1.35)))
    c.append(box(ESCURO, (.17, .17, .04), (.74, -1.9, 1.445)))
    modelo('house', c, door=(porta, (-.45, -1.86, .11)), windows=(vidro, (0, 0, 0)))


# ---------- objetos da praca ----------
def caixa_venda():
    p = [box(MADEIRA, (.84, .6, .5), (0, 0, .29), bevel=.03, top=MADEIRA2),
         box(CORAL, (.92, .68, .1), (0, 0, .58), bevel=.03, top=CORAL2),
         box(ESCURO, (.42, .1, .02), (0, -.04, .634)),
         disco(OURO, .14, -.31, 0, .3, .04),
         folha(BRANCO, (0, -.33, .21), .18, .05, 90, 90, .012)]
    for s in (-1, 1):
        p.append(box(TRONCO, (.1, .56, .08), (s * .3, 0, .04)))
        p.append(box(TRONCO, (.07, .04, .42), (s * .34, -.298, .29)))
    modelo('sellbox', p)


def correio():
    arco = [(.18, .66), (.18, .84), (.13, .94), (.05, .98)]
    modelo('mailbox', [
        box(TRONCO, (.1, .1, .7), (0, 0, .35), top='#b8845a'),
        torno('#a9a59a', [(.17, 0), (.13, .07)], 6, smooth=False, top='#c9c4b6'),
        prisma('#4fb4c2', espelha(arco), -.24, .24, top='#8fe0e6'),
        prisma(BRANCO, espelha([(.14, .7), (.14, .83), (.1, .9), (.04, .935)]), -.26, -.2),
        box(ESCURO, (.16, .02, .03), (0, -.262, .85)),
        gema(OURO, .025, (0, -.27, .76)),
        box(BRANCO, (.03, .03, .22), (.19, .06, .9)),
        box(CORAL, (.054, .14, .09), (.19, .01, .985))])


def poste():
    corpo = [torno(TRONCO, [(.2, 0), (.19, .08), (.08, .16)], 8, top='#b8845a', smooth=False),
             torno(TRONCO, [(.05, .1), (.04, 1.44)], 6, tampa=False, top='#b8845a'),
             torno(CORAL, [(.05, 1.38), (.14, 1.49)], 8, smooth=False),
             torno(CORAL, [(.24, 1.73), (.2, 1.8), (0, 1.94)], 8, base=True, smooth=False, top=CORAL2),
             gema(OURO, .045, (0, 0, 1.95))]
    modelo('lamp', corpo, bulb=([ball(LUZ, (.17, .17, .16), (0, 0, 1.61), seg=8, rings=5, top='#fff6d2')],
                                (0, 0, 1.61)))


def cerca():
    p = [box(MADEIRA, (1, .05, .07), (0, .045, z)) for z in (.17, .4)]
    for i in range(4):
        x = -.375 + .25 * i
        p.append(prisma(MADEIRA2, [(x - .075, 0), (x + .075, 0), (x + .075, .5), (x, .59), (x - .075, .5)],
                        -.04, .03, top=BRANCO))
    modelo('fence', p)


def banco():
    p = [box(MADEIRA, (.96, .18, .05), (0, y, .305), top=MADEIRA2) for y in (-.12, .08)]
    p += [box(MADEIRA, (.96, .04, .12), (0, .2, z), top=MADEIRA2) for z in (.46, .63)]
    for s in (-1, 1):
        p.append(box(TRONCO, (.07, .38, .29), (s * .38, 0, .145)))
        p.append(box(TRONCO, (.07, .05, .46), (s * .38, .235, .48)))
    modelo('bench', p)


# ---------- ferramentas (pivo na empunhadura, pendendo para -Z) ----------
def ferramentas():
    modelo('shovel', [
        cone(TRONCO, .022, .022, .56, (0, 0, -.16), seg=6, top=MADEIRA),
        box(CORAL, (.16, .045, .045), (0, 0, .12)),
        cone(METAL, .022, .036, .1, (0, 0, -.4), seg=6),
        prisma('#a3b2ba', [(0, -.7), (.085, -.64), (.11, -.43), (-.11, -.43), (-.085, -.64)],
               -.014, .014, top='#d5dfe3')])
    modelo('can', [
        torno('#3fb0c0', [(.15, -.42), (.16, -.38), (.12, -.17)], 8, base=True, top='#8fe0e6'),
        torno('#2f8d9c', [(.095, -.158), (0, -.15)], 8),
        box(OURO, (.04, .26, .04), (0, 0, 0)),
        box(OURO, (.034, .034, .2), (0, -.1, -.1)),
        box(OURO, (.034, .034, .2), (0, .1, -.1)),
        cone('#4fb4c2', .04, .025, .312, (0, -.24, -.24), (50, 0, 0), 6),
        cone(OURO, .028, .07, .06, (0, -.375, -.127), (50, 0, 0), 8, smooth=False)])
    modelo('brush', [
        cone(TRONCO, .022, .022, .54, (0, 0, -.17), seg=6, top=MADEIRA),
        gema(CORAL, .035, (0, 0, .1)),
        box(CORAL, (.24, .08, .09), (0, 0, -.47), top=CORAL2),
        prisma('#d9b06a', [(-.15, -.7), (.15, -.7), (.11, -.5), (-.11, -.5)], -.03, .03, top='#f5dfa4')])


def fila(nomes, colunas, dx, dy, z=0.0):
    """Espalha as raizes em grade para a foto (assets.js zera a posicao)."""
    for i, n in enumerate(nomes):
        o = bpy.data.objects[n]
        o.location = ((i % colunas - (colunas - 1) / 2) * dx, (i // colunas) * dy, z)
    bpy.context.view_layer.update()


if __name__ == '__main__':
    reset()
    for f in (arvore, muda, broto, fruta, arbusto, flores, pedra, concha, casa,
              caixa_venda, correio, poste, cerca, banco, ferramentas):
        f()
    pequenos = ['shell', 'sprout', 'flower_red', 'flower_yellow', 'flower_blue', 'rock',
                'shovel', 'can', 'brush', 'fruit', 'fence', 'bench',
                'sellbox', 'mailbox', 'bush', 'sapling', 'lamp', 'tree']
    fila(pequenos, 6, 1.5, 1.8)
    for n in ('shovel', 'can', 'brush', 'fruit'):
        bpy.data.objects[n].location.z = .75
    bpy.data.objects['house'].location = (20, 0, 0)
    bpy.context.view_layer.update()
    export('objetos')
    boneco(-5, 1.8)
    boneco(21.2, -2.9)
    preview('objetos', target=(-.4, 1.8, .8), dist=20, elev=28, azim=-12, ortho=11)
    preview('objetos_flores', target=(-.8, 0, .25), dist=10, elev=35, azim=-10, ortho=5.2)
    preview('casa', target=(20, 0, 1.4), dist=10.5, elev=24, azim=-25)
    preview('casa_frente', target=(20, 0, 1.4), dist=11, elev=42, azim=0)
    preview('casa_fundo', target=(20, 0, 1.4), dist=11, elev=25, azim=150)
