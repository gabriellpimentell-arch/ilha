import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from folhas import *
from alvenaria import *
import bmesh
from mathutils.bvhtree import BVHTree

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


def prisma(cor, pts, y0, y1, top=None, fundo=True):
    """Perfil (x,z) anti-horario visto da frente, esticado de y0 (frente) ate y1 (fundo)."""
    n = len(pts)
    verts = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
    faces = [tuple(range(n))] + ([tuple(range(2 * n - 1, n - 1, -1))] if fundo else [])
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


def torno(cor, prof, seg=8, loc=(0, 0, 0), top=None, base=False, tampa=True, smooth=True, exato=False):
    """Gira o perfil [(raio,z), ...] (de baixo para cima, por fora). Tampas com quina viva. exato: nao multiplica os lados."""
    seg = seg if exato else lados(seg)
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



# ---------- natureza ----------
def pedras():
    """Tres desenhos do mesmo objeto; props.js sorteia pela celula."""
    def base(m, pes):
        for x, y, n, h in pes:
            for i in range(n):
                m.lamina((x + m.r.uniform(-.03, .03), y + m.r.uniform(-.03, .03), 0), m.r.uniform(-150, -30) if y < 0 else m.r.uniform(0, 360),
                         h * m.r.uniform(.7, 1.15), .02, m.r.uniform(62, 84), -60)
    m = Malha(5)
    rocha(m, (-.05, .06, .2), (.42, .37, .4), 13, .75)
    rocha(m, (.29, -.23, .07), (.18, .16, .17), 9, .35, sub=3)
    rocha(m, (-.3, -.3, .03), (.1, .09, .09), 7, 0, sub=3)
    base(m, ((-.4, -.16, 4, .17), (.12, -.36, 4, .15), (.42, -.02, 3, .16)))
    modelo('rock', [m.obj()])
    m = Malha(12)  # laje deitada com outra por cima
    rocha(m, (0, .03, .12), (.48, .4, .24), 12, .3, ('#857f7a', '#b3aca2', '#e2dccf'))
    rocha(m, (-.09, .08, .32), (.31, .28, .19), 11, .95, ('#857f7a', '#b3aca2', '#e2dccf'))
    rocha(m, (.32, -.27, .05), (.15, .13, .13), 8, 0, ('#857f7a', '#b3aca2', '#e2dccf'), 3)
    base(m, ((-.38, -.24, 4, .16), (.06, -.4, 3, .13)))
    for x, y, h in ((-.33, -.33, .13), (-.26, -.38, .1)):
        t, d = m.caule(x, y, h, 0, 0, .006)
        m.flor(t, d + Vector((0, -.5, 0)), 5, .04, .02, '#f0d9ff', '#ffffff', 15, -20, ('#ffc23d', '#ffe38a'), .012, .01)
    modelo('rock_b', [m.obj()])
    m = Malha(23)  # alta, com companheira
    rocha(m, (-.1, .08, .26), (.31, .3, .52), 14, .6, ('#757f88', '#a3aeb3', '#d6dfdf'))
    rocha(m, (.24, -.05, .13), (.24, .23, .29), 11, .8, ('#757f88', '#a3aeb3', '#d6dfdf'))
    rocha(m, (-.2, -.32, .05), (.14, .12, .12), 8, 0, ('#757f88', '#a3aeb3', '#d6dfdf'), 3)
    base(m, ((.08, -.33, 5, .18), (-.4, -.1, 3, .15), (.42, -.22, 3, .14)))
    modelo('rock_c', [m.obj()])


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
def janela(x, y, z, w, h, lado, corpo, vidro, cortina='#fff3e0', venezianas=None):
    """Janela de topo curvo: moldura, vidro, cortinas (acendem com o vidro), cruz, peitoril. (x,y) na face da parede."""
    def arco(d):
        a, b = w / 2 + d, h / 2 + d
        return espelha([(a, -b), (a, b - .07), (a * .86, b - .012), (a * .5, b + .036), (0, b + .05)])
    fora, dentro = arco(.075), arco(0)
    p = [faixa(BRANCO, fora + fora[:1], dentro + dentro[:1], -.075, .02), box(BRANCO, (.04, .03, h + .06), (0, -.045, .02)),
         box(BRANCO, (w, .03, .04), (0, -.042, h * .1)),
         box('#e8dcc4', (w + .3, .16, .06), (0, -.07, -h / 2 - .09), bevel=.015, top=BRANCO)]
    if venezianas:
        cor, topo = venezianas
        for s in (-1, 1):
            cx, lv = s * (w / 2 + .17), .19
            p.append(box(cor, (lv, .05, h + .12), (cx, -.03, 0), top=topo))
            n = round(h / .1)
            for i in range(n):
                p.append(box(topo, (lv - .06, .022, .055), (cx, -.06, (i - (n - 1) / 2) * h / n), (28, 0, 0), top=cor))
    v = [prisma('#ffe39a', dentro, -.02, .01, top='#fff6cf', fundo=False)]
    for s in (-1, 1):  # cortina recolhida: larga em cima, presa embaixo
        a, b = w / 2, h / 2
        q = [(a, -b), (a, b - .07), (a * .86, b - .012), (a * .22, b + .03), (a * .4, b * .35), (a * .66, -b * .1), (a * .7, -b)]
        v.append(prisma(tom_hex(cortina, .93), q if s > 0 else [(-i, j) for i, j in reversed(q)], -.03, 0, top=cortina, fundo=False))
    g = {'s': 0, 'l': 90, 'o': -90, 'n': 180}[lado]
    corpo += [mover(o, (x, y, z), g) for o in p]
    vidro += [mover(o, (x, y, z), g) for o in v]


def tom_hex(h, k):
    h = h.lstrip('#')
    return '#' + ''.join(f'{min(255, round(int(h[i:i + 2], 16) * k)):02x}' for i in (0, 2, 4))


def degrau(c, x, y, w, d, h=.1):
    """Laje gasta na frente da porta, com capacho."""
    c.append(loft('#b8b2a4', [(w / 2, d / 2, .09, 0), (w / 2, d / 2, .09, h * .7), (w / 2 - .03, d / 2 - .03, .08, h)], (x, y, 0), '#ddd7c8', 2))
    m = Malha(3)
    fiada_pedras(m, (x - w / 2 + .06, y - d / 2 + .012), (x + w / 2 - .06, y - d / 2 + .012), 0, h * .8, .03, .34)
    c.append(m.obj())
    c.append(loft('#b97a4b', [(.36, .11, .03, h), (.35, .1, .03, h + .018)], (x, y - .03, 0), '#d99e68', 2))


def hera(c, pontos, y, semente=1, flor=None, dens=1.0):
    """Trepadeira colada na parede da frente. pontos = [(x, z, raio)...]."""
    m = Malha(semente)
    lobos = [(x, y, z, r, .085, r * .95) for x, z, r in pontos]
    m.copa(lobos, round(sum(r for *_, r in pontos) * 230 * dens), .125, .052, ('#2f7d3a', '#57ab47', '#a9e06b'), fundo=-.95)
    if flor:
        for i, (x, z, r) in enumerate(pontos):
            for k in range(2 if r > .15 else 1):
                m.flor((x + m.r.uniform(-.6, .6) * r, y - .12, z + m.r.uniform(-.5, .6) * r), (m.r.uniform(-.3, .3), -.8, .5), 5, .062, .034, tom_hex(flor, .9), flor,
                       18, -25, ('#ffb83d', '#ffe38a'), .017, .014)
    c.append(m.obj())


def chamine(c, x, y, z0, z1, w, cume, cores=TIJOLOS):
    """Pilha de tijolos com coroa e bocal de barro."""
    m = Malha(round(x * 10) + 40)
    pilha(m, x, y, z0, z1 - .2, w, cores)
    c += [box('#c9b8a4', (w, w, z1 - .2 - z0), (x, y, (z0 + z1 - .2) / 2)), m.obj(),
          loft(cume, [(w / 2 + .04, w / 2 + .04, .04, z1 - .22), (w / 2 + .07, w / 2 + .07, .04, z1 - .18), (w / 2 + .05, w / 2 + .05, .04, z1 - .11)],
               (x, y, 0), tom_hex(cume, 1.2), 2, True),
          torno('#c97a58', [(.11, z1 - .12), (.09, z1 - .02), (.115, z1 - .01), (.115, z1 + .03), (.075, z1 + .03), (.07, z1 - .05)], 8, (x, y, 0), '#e8a585'),
          ]


def casa():
    """A casa do jogador: telhado redondo de telhas, reboco com tijolos aparentes e hera."""
    c, vidro = [], []
    yf = -1.8
    fora = [(2.5, 1.4), (2.34, 1.92), (1.95, 2.36), (1.38, 2.68), (.72, 2.88), (0, 2.95)]
    recuo = telhado(c, fora, -2.02, 2.03, '#d9634d', '#f0866c', '#c65340')
    c.append(prisma('#efdcb8', espelha([(2.3, 0), (2.3, 1.82)] + [recuo(i, -.07) for i in range(2, 6)]), yf, 1.8, top=BRANCO))
    base_pedra(c, 2.3, yf, 1.8)
    for s in (-1, 1):
        c.append(box(TRONCO, (.17, .17, 1.78), (s * 2.24, yf + .04, .95), bevel=.02, top='#b8845a'))
        c.append(box(TRONCO, (.1, .09, .42), (s * 2.05, yf - .03, 1.6), (0, s * 45, 0), bevel=.015, top='#b8845a'))
        janela(s * 1.44, yf, 1.1, .7, .62, 's', c, vidro, '#ffe1d8', ('#5a9c94', '#8cc9bf'))
        janela(s * 2.3, 0, 1.08, .9, .62, 'l' if s > 0 else 'o', c, vidro)
        jardineira(c, s * 1.44, yf - .05, .56, .86, ('#ff8a76', '#ffd75e', '#ff9ec2') if s < 0 else ('#ff9ec2', '#fffaf0', '#ff8a76'))
    c.append(box(TRONCO, (4.36, .1, .12), (0, yf - .01, 1.79), bevel=.02, top='#b8845a'))
    m = Malha(8)
    for x, z, li in ((-.92, 1.52, (1, 2, 2)), (2.02, .46, (2, 1)), (-.95, 2.12, (2, 3, 2)), (1.18, 2.2, (2, 2, 1))):
        tijolos(m, (x, yf, z), (1, 0, 0), (0, -1, 0), linhas=li)
    c.append(m.obj())
    degrau(c, 0, yf - .13, 1.35, .38)
    d = porta(c, 0, yf, .1, pedra=True)
    # janelinha redonda do sotao
    olho(c, vidro, 0, yf, 2.24, .25)
    chamine(c, 1.25, .7, 2.3, 3.3, .42, '#c65340')
    lampiao(c, vidro, .76, yf, 1.5)
    hera(c, [(-2.22, .3, .2), (-2.26, .62, .17), (-2.2, .95, .19), (-2.24, 1.28, .16), (-2.08, 1.55, .17), (-1.78, 1.74, .15), (-1.45, 1.84, .12)], yf - .07, 6, '#ffd1df')
    for x, cor in ((-.86, '#ff8a76'), (.88, '#ffd75e')):
        c.append(vasinho('#c97a58', x, -1.94, 0, .12, .19, '#e09a76'))
        c.extend(moita([(x, -1.94, .24, .13, .12, .09)], 40, .1, .036, 5))
        for dx, dz in ((-.06, .33), (.06, .35), (0, .39)):
            ramo(c, x + dx, -1.96, dz, cor, r=.065)
    lado(c, vidro, 180, casa_fundos)
    for g in (90, -90):
        lado(c, vidro, g, lambda a, b: jardineira(a, 0, -2.35, .5, 1.0, ('#fffaf0', '#ff9ec2', '#fffaf0')))
    modelo('house', c, door=d, windows=(vidro, (0, 0, 0)))


def casa_fundos(c, v):
    """Fundos da casa: duas janelas, olho do sotao, lenha e barril de chuva."""
    yf = -1.8
    canto(c, 2.3, yf, 1.78)
    c.append(box(TRONCO, (4.36, .1, .12), (0, yf - .01, 1.79), bevel=.02, top='#b8845a'))
    for s in (-1, 1):
        c.append(box(TRONCO, (.1, .09, .42), (s * 2.05, yf - .03, 1.6), (0, s * 45, 0), bevel=.015, top='#b8845a'))
        janela(s * 1.25, yf, 1.1, .7, .62, 's', c, v, '#ffe1d8', ('#5a9c94', '#8cc9bf'))
    olho(c, v, 0, yf, 2.24, .25)
    m = Malha(9)
    for x, z, li in ((.05, 1.3, (2, 3, 2)), (-1.1, 2.12, (1, 2)), (1.15, 2.2, (2, 2, 1))):
        tijolos(m, (x, yf, z), (1, 0, 0), (0, -1, 0), linhas=li)
    c.append(m.obj())
    lenha(c, 0, yf - .05, 1.05, 4)
    tina(c, 1.95, yf - .165)
    prateleira_vasos(c, -1.25, yf, .56, .86, ('#ff9ec2', None, '#ffd75e'))


def olho(c, v, x, y, z, r):
    """Janela redonda com aro de madeira."""
    n = 20
    f, d = curva(lambda a: r + .08, n, x, z), curva(lambda a: r, n, x, z)
    c.append(faixa(BRANCO, f + f[:1], d + d[:1], y - .09, y + .01))
    v.append(tampo('#ffe9ae', r, y - .02, x, z, n))
    c += [box(BRANCO, (.035, .03, 2 * r), (x, y - .05, z)), box(BRANCO, (2 * r, .03, .035), (x, y - .047, z))]


# ---------- formas de construcao ----------
def enxuga(nome):
    """Apaga do `body` as faces encostadas, enterradas ou apoiadas no chao: de varios pontos
    de cada face, nenhum raio escapa do modelo. (As de baixo de beirais ficam: fazem sombra.)"""
    raiz = bpy.data.objects[nome]
    pecas = [o for o in raiz.children if o.name.split('.')[0] in ('body', 'windows')]
    vs, fs = [], []
    for o in pecas:
        k, m = len(vs), Matrix.Translation(o.location)
        vs += [m @ v.co for v in o.data.vertices]
        fs += [[k + i for i in p.vertices] for p in o.data.polygons]
    arv = BVHTree.FromPolygons(vs, fs)
    dirs = []
    for i in range(70):  # espiral uniforme na esfera
        z = 1 - 2 * (i + .5) / 70
        r, a = math.sqrt(1 - z * z), i * 2.39996
        dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    bm = bmesh.new()
    corpo = next(o for o in pecas if o.name.split('.')[0] == 'body')
    bm.from_mesh(corpo.data)
    fora = []
    # a camera da' a volta inteira, sempre de cima: so' sai o detalhe que nenhum lado alcanca (0.9)
    vistas = [Vector((math.sin(math.radians(g)) * math.cos(math.radians(e)), -math.cos(math.radians(g)) * math.cos(math.radians(e)), math.sin(math.radians(e))))
              for g in range(0, 360, 30) for e in (12, 35, 65)]
    for f in bm.faces:
        if f.calc_area() > .25 and abs(f.normal.z) > .2:  # forro do telhado: fica, e' ele que faz a sombra
            continue
        if f.calc_area() < .16 and all(f.normal.dot(d) < 0 for d in vistas):
            fora.append(f)
            continue
        if f.calc_area() < .006:  # miudeza (folha, borda de telha): nao compensa testar
            continue
        n = f.normal
        olha = [d for d in dirs if d.dot(n) > .03]
        c = [v.co for v in f.verts]
        k = 1 if f.calc_area() < .12 else 5
        pts = [f.calc_center_median()]
        for i in range(1, len(c) - 1):
            for a in range(k + 1):
                for b in range(k + 1 - a):
                    p = (c[0] * (a + .1) + c[i] * (b + .1) + c[i + 1] * (k - a - b + .1)) / (k + .3)
                    pts.append(p)
        if not any((d.z > -.05 or p.z > .12) and arv.ray_cast(p + n * .002, d)[0] is None for p in pts for d in olha):
            fora.append(f)
    bmesh.ops.delete(bm, geom=fora, context='FACES')
    bm.to_mesh(corpo.data)
    bm.free()


def mover(o, d=(0, 0, 0), giro=0, esc=(1, 1, 1)):
    """Escala, gira em Z e desloca uma peca ja' pronta."""
    o.data.transform(Matrix.Translation(Vector(d)) @ Matrix.Rotation(math.radians(giro), 4, 'Z')
                     @ Matrix.Diagonal((*esc, 1)))
    alvo = o.data.attributes.get(NALVO)
    if alvo and giro:
        r = Matrix.Rotation(math.radians(giro), 3, 'Z')
        alvo.data.foreach_set('vector', [x for d in [r @ Vector(q.vector) for q in alvo.data] for x in d])
    return o


def lado(c, v, giro, f, *a):
    """Monta f(corpo, vidro) como se fosse uma fachada (olhando para -Y) e gira: 90 = leste, 180 = fundos, -90 = oeste."""
    p, q = [], []
    f(p, q, *a)
    c += [mover(o, giro=giro) for o in p]
    v += [mover(o, giro=giro) for o in q]


def dupla(cor, verts, faces, top=None):
    """Pano fino visto dos dois lados (cada lado com vertices proprios)."""
    n = len(verts)
    return poly(cor, list(verts) * 2, list(faces) + [tuple(n + i for i in reversed(f)) for f in faces], top=top)


def loft(cor, aneis, loc=(0, 0, 0), top=None, n=3, base=False):
    """Empilha retangulos de cantos redondos: aneis = [(meio_x, meio_y, raio, z), ...] de baixo para cima."""
    verts, faces = [], []
    m = 4 * (n + 1)
    for hx, hy, r, z in aneis:
        r = min(r, hx, hy)
        for q in range(4):
            sx, sy = ((1, 1), (-1, 1), (-1, -1), (1, -1))[q]
            for i in range(n + 1):
                a = math.radians(90 * q + 90 * i / n)
                verts.append((loc[0] + sx * (hx - r) + r * math.cos(a),
                              loc[1] + sy * (hy - r) + r * math.sin(a), loc[2] + z))
    for k in range(len(aneis) - 1):
        for i in range(m):
            j = (i + 1) % m
            faces.append((k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i))
    u = (len(aneis) - 1) * m
    faces.append(tuple(range(u, u + m)))
    if base:
        faces.append(tuple(reversed(range(m))))
    return poly(cor, verts, faces, top=top)


def telhado(c, fora, y0, y1, cor, cor2, cume, esp=.14, testeira=BRANCO):
    """Telhas uma a uma sobre o perfil direito `fora` [(x,z)...] ate' a cumeeira (x=0), com forro e testeira.
    Devolve recuo(i, d): ponto i do perfil afastado d para fora (negativo = para dentro)."""
    norm = [Vector((b[1] - a[1], a[0] - b[0])).normalized() for a, b in zip(fora, fora[1:])]
    vn = [norm[0]] + [(a + b).normalized() for a, b in zip(norm, norm[1:])] + [Vector((0, 1))]

    def recuo(i, d):
        return (fora[i][0] + vn[i].x * d, fora[i][1] + vn[i].y * d)
    u = len(fora) - 1
    fim = (0, fora[u][1] - esp)
    escuro = tom_hex(cor, .7)
    for i in range(u):
        q = [recuo(i, -esp), fora[i], fora[i + 1], fim if i == u - 1 else recuo(i + 1, -esp)]
        c.append(prisma(escuro, q, y0, y1))
        c.append(prisma(escuro, [(-x, z) for x, z in reversed(q)], y0, y1))
    m = Malha(round(fora[0][0] * 100))
    for s in (-1, 1):
        S, comp = agua(fora, s)
        escamas(m, S, corta(comp, .27), lambda v: (y0 - .07, y1 + .05), .33, cor, cor2)
    cumeeira(m, 0, fora[u][1] + .01, y0 - .1, y1 + .06, .13, cume, tom_hex(cume, 1.2))
    c.append(m.obj())
    a = espelha([recuo(i, -.015) for i in range(u)] + [(0, fora[u][1] - .015)])
    b = espelha([recuo(i, -.17) for i in range(u)] + [(0, fora[u][1] - .17)])
    c.append(faixa(testeira, a, b, y0 - .035, y0 + .03))
    c.append(faixa(testeira, a, b, y1 - .03, y1 + .035))
    return recuo


def telhas(a, b, n):
    """n fileiras iguais numa agua reta, de a (beiral) ate' b."""
    return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]


def porta(c, x, y, z=0.0, cor=TRONCO, cor2='#b8845a', escura='#7f5638', loja=False, esc=1.0, luz=None, pedra=False):
    """Vao em arco, moldura no corpo `c` e a folha (pecas, pivo na dobradica). (x,y,z) = pe' da porta na parede."""
    def arco(r, h0, topo, pe=0, n=7):
        return espelha([(r, pe)] + [(r * math.cos(math.pi / 2 * i / n), h0 + (topo - h0) * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)])
    perfil = arco(.45, .88, 1.3, .01)
    vao = [prisma('#6b4a38', perfil, -.012, .02, top=ESCURO)]
    if pedra:
        vao.append(faixa('#a39c8d', arco(.6, .88, 1.45), arco(.455, .88, 1.305), -.075, .01))
        m = Malha(17)
        for s in (-1, 1):
            for i in range(4):
                almofada(m, (s * .54, -.07, .11 + i * .22), (1, 0, 0), UP, (0, -1, 0), (.2, .16)[i % 2], .205, .06, m.r.choice(PEDRAS))
        for i in range(7):
            g = math.pi * (i + .5) / 7
            e = Vector((math.cos(g), 0, math.sin(g)))
            almofada(m, (.54 * e.x, -.07, .88 + .5 * e.z), Vector((-e.z, 0, e.x)), e, (0, -1, 0), .225, .2 if i == 3 else .16, .085 if i == 3 else .06, PEDRAS[3] if i == 3 else m.r.choice(PEDRAS))
        vao.append(m.obj())
    else:
        vao.append(faixa(BRANCO, arco(.57, .88, 1.42), arco(.46, .88, 1.31), -.13, .01))
        vao.append(faixa('#e8dcc4', arco(.61, .88, 1.46), arco(.565, .88, 1.415), -.1, .01))
    f = [prisma(cor, perfil, -.085, -.025, top=cor2)]
    if loja:  # vidro grande, claro (a luz vem de dentro)
        f += [prisma(escura, arco(.32, .86, 1.17, .42), -.105, -.05), prisma(LUZ, arco(.26, .86, 1.1, .48), -.115, -.05, top='#fff9dc'),
              box(escura, (.03, .02, .62), (0, -.116, .78)), box(escura, (.52, .02, .03), (0, -.116, .82)),
              box(escura, (.64, .02, .26), (0, -.09, .22), bevel=.008), box(cor2, (.54, .02, .17), (0, -.098, .22), bevel=.008)]
    else:
        for i in range(5):  # tabuas
            k = (i - 2) * .176
            alto = .88 + .42 * math.sqrt(1 - (min(.44, abs(k) + .085) / .45) ** 2) - .01
            f.append(box(tom_hex(cor, (1, .93, 1.05, .95, 1.02)[i]), (.166, .03, alto - .02), (k, -.09, alto / 2 + .01), bevel=.008, top=tom_hex(cor2, (1, .94, 1.04, .96, 1.02)[i])))
        for h in (.26, .74):  # ferragens
            f += [box('#4f4744', (.5, .014, .05), (-.18, -.112, h), bevel=.006), torno('#4f4744', [(.045, 0), (.03, .012)], 8)]
            f[-1].data.transform(Matrix.Translation(Vector((.07, -.105, h))) @ Matrix.Rotation(math.radians(90), 4, 'X'))
        g, d = curva(lambda a: .185, 16, 0, 1.0), curva(lambda a: .13, 16, 0, 1.0)
        f += [faixa(escura, g + g[:1], d + d[:1], -.13, -.08), tampo(LUZ, .135, -.112, 0, 1.0, 16, .02),
              box(escura, (.02, .012, .26), (0, -.118, 1.0)), box(escura, (.26, .012, .02), (0, -.117, 1.0))]
    f += [ball(OURO, (.042, .042, .042), (.34, -.14, .6), seg=8, rings=6, top='#ffe9a8'), box('#c9983a', (.06, .02, .13), (.34, -.108, .6), bevel=.006)]
    for o in vao + f:
        mover(o, (x, y, z), 0, (esc, 1, esc))
    c += vao
    return f, (x - .45 * esc, y - .06, z)


def base_pedra(c, hx, yf, yb, xp=0.0, vao=.62):
    """Rodape' de pedras irregulares, em duas fiadas, com abertura na porta."""
    m = Malha(round(hx * 50))
    c.append(box('#9d968a', (2 * hx + .03, yb - yf + .03, .24), (0, (yf + yb) / 2, .12)))
    for z, h, comp in ((0, .16, .34), (.155, .13, .27)):
        for a, b in (((-hx, yf), (xp - vao, yf)), ((xp + vao, yf), (hx, yf)), ((hx, yf), (hx, yb)), ((hx, yb), (-hx, yb)), ((-hx, yb), (-hx, yf))):
            fiada_pedras(m, a, b, z, h, .07, comp, raso=not a[1] == b[1] == yf)
    c.append(m.obj())


def toldo(c, x0, x1, n, yw, z1, prof, z0, cores, aba=.16):
    """Toldo listrado de pano curvo: sai da parede yw na altura z1, avanca prof e desce ate' z0; aba em ondinhas."""
    w = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * w, x0 + (i + 1) * w
        v, f, q = [], [], 5
        for j in range(q + 1):
            t = j / q
            y, z = yw - prof * t, z1 + (z0 - z1) * (.55 * t + .45 * t ** 2.4)
            fofo = .022 * math.sin(math.pi * t)
            v += [(a, y, z), ((a + b) / 2, y, z + fofo), (b, y, z)]
        for j in range(q):
            f += [(3 * j + k, 3 * j + k + 1, 3 * j + k + 4, 3 * j + k + 3) for k in (0, 1)]
        y, k = yw - prof, len(v)
        v += [(a, y, z0), (b, y, z0)] + [(b + (a - b) * g / 8, y - .008 * math.sin(math.pi * g / 8), z0 - aba * (.5 + .5 * math.sin(math.pi * g / 8))) for g in range(9)]
        f.append(tuple(k + g for g in range(11)))
        c.append(dupla(cores[i % len(cores)], v, f))
    c.append(cone(BRANCO, .022, .022, x1 - x0, ((x0 + x1) / 2, yw - prof, z0), (0, 90, 0), 6))


def tampo(cor, r, y, x, z, n=16, esp=.05):
    """Disco em pe' sem o lado de tras; y = frente, para discos colados na parede."""
    return prisma(cor, curva(lambda a: r, n, x, z), y, y + esp, fundo=False)


def rosto_placa(c, x, y, z, r, borda, fundo=BRANCO):
    """Letreiro redondo na parede; devolve o y da frente."""
    c.append(tampo(borda, r, y - .06, x, z, 14, .12))
    c.append(tampo(fundo, r * .86, y - .08, x, z, 14, .03))
    return y - .08


def curva(f, n, x, z):
    """Contorno polar f(angulo)->raio (ou (x,z)) anti-horario visto da frente."""
    pts = []
    for i in range(n):
        a = math.tau * i / n
        r = f(a)
        pts.append((x + r * math.cos(a), z + r * math.sin(a)))
    return pts


def cruz(cor, x, y, z, r, top=None):
    k = r * .36
    p = [(k, -r), (k, -k), (r, -k), (r, k), (k, k), (k, r), (-k, r), (-k, k), (-r, k), (-r, -k), (-k, -k), (-k, -r)]
    return prisma(cor, [(x + a, z + b) for a, b in p], y - .05, y + .01, top=top)


def vidro_remedio(cor, x, y, z, h=.2, r=.05, tampa=BRANCO):
    return [torno(cor, [(r, 0), (r, h * .6), (r * .45, h * .78)], 5, (x, y, z), tampa=False),
            torno(tampa, [(r * .6, h * .76), (r * .6, h)], 5, (x, y, z))]


def moita(lobos, n, comp, larg, semente=1, cores=('#3d8a3c', '#5fb04c', '#a6dd6c')):
    """Folhagem com volume por dentro (nas pequenas, bolinhas simples: as folhas escondem)."""
    dentro = [ball(cores[0], tuple(.86 * r for r in l[3:]), l[:3], seg=5, rings=4, top=cores[1]) for l in lobos] if max(l[3] for l in lobos) < .16 else miolos(lobos, cores[0], cores[1], .88, 2)
    return [*dentro, Malha(semente).copa(lobos, n, comp, larg, cores).obj()]


def vasinho(cor, x, y, z, r=.12, h=.2, top=None):
    return torno(cor, [(r * .72, 0), (r, h)], 6, (x, y, z), top=top)


def topiaria(x, y, h=.62):
    """Arvorezinha redonda no vaso, para ladear as portas."""
    return [vasinho('#c97a58', x, y, 0, .15, .24, '#e09a76'),
            torno(TRONCO, [(.028, .22), (.028, h)], 3, (x, y, 0), tampa=False),
            *moita([(x, y, h + .1, .19, .19, .19)], 95, .1, .042, int(x * 90 + 200))]


def ramo(c, x, y, z, cor, miolo=OURO, r=.1, n=6):
    """Flor de vitrine, virada para cima e para a frente."""
    m = Malha(int(x * 71 + y * 37 + z * 53) & 1023)
    escura = tuple(v * .8 for v in rgb(cor)[:3])
    m.flor((x, y, z), (0, -.62, .78), n, r, r * .42, cor, cor, 18, -30, (miolo, '#fff0a8'), r * .3, r * .24, giro=x * 9)
    for i in range(0, len(m.c)):  # base da petala um pouco mais escura
        if i % 8 < 2 and i < n * 8:
            m.c[i] = (*escura, 1.0)
    c.append(m.obj())


def balde_flores(c, x, y, z, vaso, cor, miolo=OURO):
    c.append(torno(vaso, [(.095, 0), (.13, .22)], 8, (x, y, z), tampa=False, exato=True))
    c.extend(moita([(x, y, z + .24, .13, .13, .1)], 34, .11, .036, int(x * 50 + 99)))
    for dx, dy, dz in ((-.085, -.03, .33), (.09, -.04, .32), (0, .05, .42)):
        ramo(c, x + dx, y + dy, z + dz, cor, miolo, .1)


def meia_fruta(cor, r, x, y, z, top):
    """Metade de cima de uma frutinha (21 triangulos)."""
    v = [(x + k * r * math.cos(math.tau * i / 7), y + k * r * math.sin(math.tau * i / 7), z + h * r)
         for k, h in ((1, 0), (.82, .7)) for i in range(7)] + [(x, y, z + 1.05 * r)]
    f = [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)] + [(7 + i, 7 + (i + 1) % 7, 14) for i in range(7)]
    return poly(cor, v, f, top=top)


def caixote_frutas(c, x, y, z, w, d, cores, col=6, r=.093, incl=18):
    """Caixote inclinado para a rua, com duas qualidades de fruta [(cor, topo), (cor, topo)]."""
    m = Matrix.Translation(Vector((x, y, z))) @ Matrix.Rotation(math.radians(incl), 4, 'X')
    p = [box(MADEIRA, (w, d, .1), (0, 0, .05))]
    p += [box(TRONCO, (w + .04, .035, .16), (0, k * d / 2, .08), top='#b8845a') for k in (-1, 1)]
    p += [box(TRONCO, (.035, d - .03, .16), (k * w / 2, 0, .08), top='#b8845a') for k in (-1, 0, 1)]
    for i in range(col):
        a, b = cores[i * 2 // col]
        p.append(meia_fruta(a, r, (i - (col - 1) / 2) * (w - .04) / col, 0, .1, b))
    for o in p:
        o.data.transform(m)
    c += p


# ---------- fundos e lados (0.9: a camera e as construcoes giram) ----------
def lenha(c, x, y, w, linhas, r=.075, prof=.2, semente=3):
    """Pilha de lenha encostada na parede y, com duas estacas; as pontas claras olham para fora."""
    g = random.Random(semente)
    n = int(w / (2 * r))
    for k in range(linhas):
        for i in range(n - k % 2):
            q = r * g.uniform(.86, 1.0)
            px, pz = x - w / 2 + r * (2 * i + 1 + k % 2), r + k * r * 1.76
            f = y - prof * g.uniform(.88, 1.06)
            c.append(prisma(g.choice(('#8a5d3c', '#9a6b45', '#7d5236')), curva(lambda a: q * (1 + .06 * math.cos(3 * a + i)), 7, px, pz), f, y, top='#b08055', fundo=False))
            c.append(prisma(g.choice(('#e3b981', '#d9a970', '#efca96')), curva(lambda a: q * .76, 7, px, pz), f - .006, f, fundo=False))
    for s in (-1, 1):
        c.append(box(TRONCO, (.06, .07, linhas * r * 1.76 + .16), (x + s * (w / 2 + .035), y - prof * .55, linhas * r * .88 + .08), top='#b8845a'))


def trelica(c, x, y, z, w, h, flor, semente=5, cor=BRANCO, dens=1.0):
    """Trelica de ripas cruzadas com trepadeira florida."""
    e = .05
    for s in (-1, 1):
        c.append(box(cor, (e, e, h + .1), (x + s * w / 2, y - .035, z + h / 2)))
    for k in (0, 1):
        c.append(box(cor, (w + .12, e, e), (x, y - .035, z + .04 + k * (h - .04))))
    n = max(2, round(w / .24))
    for i in range(1, n):
        c.append(box(cor, (.028, .02, h), (x - w / 2 + w * i / n, y - .02, z + h / 2)))
    n = max(2, round(h / .24))
    for i in range(1, n):
        c.append(box(cor, (w, .02, .028), (x, y - .034, z + h * i / n)))
    g = random.Random(semente)
    p, k = [], max(4, round(h / .24))
    for i in range(k):  # sobe em zigue-zague e abre no alto
        t = i / (k - 1)
        p.append((x + w * .24 * math.sin(i * 1.9 + semente), z + .1 + (h - .12) * t, g.uniform(.13, .17)))
    p += [(x + s * w * .36, z + h * .97, .12) for s in (-1, 1)]
    hera(c, p, y - .07, semente, flor, dens)


def tina(c, x, y, r=.17, h=.46, cor='#a9774a', topo='#d09c66', cheia=True):
    """Barril de agua da chuva."""
    c.append(torno(cor, [(r * .84, 0), (r, h * .35), (r, h * .65), (r * .88, h)], 8, (x, y, 0), topo, tampa=False))
    for z in (.2, .76):
        c.append(torno('#8a959b', [(r * 1.0, h * z - .02), (r * 1.03, h * z), (r * 1.0, h * z + .025)], 8, (x, y, 0), METAL, tampa=False))
    c.append(torno(AGUA if cheia else '#6b4a38', [(r * .86, h - .035), (0, h - .03)], 8, (x, y, 0), '#a5ecf0' if cheia else None))


def regador(c, x, y, cor='#4fb4c2', topo='#8fe0e6', giro=0):
    p = [torno(cor, [(.1, 0), (.095, .17)], 7, top=topo), torno('#2f8d9c', [(.075, .172), (0, .175)], 7),
         cone(cor, .018, .03, .2, (.16, 0, .15), (0, 52, 0), 5), cone(OURO, .045, .03, .04, (.25, 0, .215), (0, 52, 0), 6),
         faixa(OURO, curva(lambda a: .1, 9, -.02, .19)[0:5], curva(lambda a: .075, 9, -.02, .19)[0:5], -.015, .015)]
    c += [mover(o, (x, y, 0), giro) for o in p]


def prateleira_vasos(c, x, y, z, w, flores, cor='#c97a58', cor2='#e09a76'):
    """Tabua na parede com vasinhos de planta."""
    c.append(box(MADEIRA, (w, .2, .045), (x, y - .1, z), top=MADEIRA2))
    for s in (-1, 1):
        c.append(box(TRONCO, (.045, .13, .13), (x + s * w * .36, y - .06, z - .085), top='#b8845a'))
    for i, f in enumerate(flores):
        k = x + (i - (len(flores) - 1) / 2) * w / len(flores)
        c.append(vasinho(cor, k, y - .1, z + .02, .075, .12, cor2))
        c.extend(moita([(k, y - .1, z + .19, .095, .08, .075)], 26, .085, .032, int(k * 60 + z * 90 + 300)))
        if f:
            ramo(c, k, y - .15, z + .25, f, r=.062)


def canto(c, hx, yf, h, cor=TRONCO, topo='#b8845a', larg=.17, z0=.06):
    """Cunhais de madeira nas duas quinas de uma fachada."""
    for s in (-1, 1):
        c.append(box(cor, (larg, larg, h), (s * (hx - .06), yf + .04, z0 + h / 2), bevel=.02, top=topo))


# ---------- lojas (5 x 4) ----------
def loja_base(c, vidro, fora, parede, telha, telha2, cume, portas, cantos=MADEIRA, yf=-1.45):
    """Corpo comum das lojas de empena na frente. Devolve (porta, pivo)."""
    recuo = telhado(c, fora, yf - .2, 1.95, telha, telha2, cume)
    meia = [(2.2, 0), (2.2, fora[0][1] + .06)]
    meia += [recuo(i, -.07) for i in range(1, len(fora)) if fora[i][0] < 2.15 and fora[i][1] > meia[1][1]]
    c.append(prisma(parede[0], espelha(meia), yf, 1.8, top=parede[1]))
    base_pedra(c, 2.2, yf, 1.8)
    for s in (-1, 1):
        c.append(box(cantos, (.17, .17, 1.95), (s * 2.14, yf + .04, 1.0), bevel=.025))
        janela(s * 2.2, .3, 1.15, .9, .62, 'l' if s > 0 else 'o', c, vidro)
        janela(s * 1.4, yf, 1.13, 1.0, .72, 's', c, vidro)
    lado(c, vidro, 180, lambda a, b: canto(a, 2.2, -1.8, 1.95, cantos, None, .17, .03))
    degrau(c, 0, yf - .25, 1.3, .5)
    return porta(c, 0, yf, .1, *portas, loja=True)


def farmacia():
    c, v = [], []
    d = loja_base(c, v, [(2.5, 1.98), (2.36, 2.38), (1.98, 2.72), (1.38, 2.96), (.7, 3.1), (0, 3.15)],
                  ('#e3f0e2', '#fbfff8'), '#4fae9a', '#63c0ac', '#3f9482',
                  ('#3f9482', '#63c0ac', '#357d6e'), BRANCO)
    toldo(c, -1.98, 1.98, 9, -1.45, 2.08, .58, 1.86, ('#58b98a', BRANCO))
    y = rosto_placa(c, 0, -1.5, 2.56, .4, '#3f9482')
    c.append(cruz('#43b56e', 0, y, 2.56, .25))
    for s in (-1, 1):
        # prateleira de vidrinhos
        c.append(box(MADEIRA, (1.2, .26, .06), (s * 1.42, -1.66, .6), top=MADEIRA2))
        c.append(box(BRANCO, (1.1, .2, .5), (s * 1.42, -1.62, .32), top='#d8ece2'))
        c.append(cruz('#43b56e', s * 1.42, -1.71, .34, .13))
        for i, (cor, h, r) in enumerate((('#f2845f', .24, .06), ('#6fb8e8', .3, .055), (OURO, .2, .065),
                                         ('#b58ae0', .28, .055), ('#7fd08a', .22, .06))):
            c += vidro_remedio(cor, s * 1.42 + (i - 2) * .22, -1.68, .63, h, r)
        c += topiaria(s * .86 + s * -.02, -1.84)
    # chamine' redonda
    chamine(c, 1.35, .8, 2.5, 3.55, .38, '#3f9482', ('#cfe3da', '#dfeee7', '#bcd6cb'))
    lado(c, v, 180, farmacia_fundos)
    modelo('pharmacy', c, door=d, windows=(v, (0, 0, 0)))


def farmacia_fundos(c, v):
    """Canteiro de ervas do boticario: vasos na parede, janelas de veneziana e hera na trelica."""
    yf = -1.8
    for s in (-1, 1):
        janela(s * 1.3, yf, 1.2, .72, .66, 's', c, v, venezianas=('#3f9482', '#7fd0bb'))
        prateleira_vasos(c, s * 1.3, yf, .56, .94, (None, '#c79bea', None) if s < 0 else ('#fffaf0', None, '#ffd75e'))
    trelica(c, 0, yf, .3, .8, 1.5, '#fffaf0', 6)
    y = rosto_placa(c, 0, yf - .03, 2.5, .26, '#3f9482')
    c.append(cruz('#43b56e', 0, y, 2.5, .16))
    c.append(box('#7cc0ae', (.44, .24, .3), (-1.62, yf - .14, .15), top='#a5dccd'))
    c.append(cruz(BRANCO, -1.62, yf - .265, .16, .08))
    c.append(box(MADEIRA, (.36, .22, .24), (-1.2, yf - .14, .12), top=MADEIRA2))
    regador(c, 1.5, yf - .15, giro=20)


def floricultura():
    c, v = [], []
    d = loja_base(c, v, [(2.52, 1.98)] + telhas((2.2, 2.16), (0, 3.62), 5),
                  ('#f9e3dc', '#fff6ee'), '#e383a8', '#ee9cbb', '#c96a90',
                  ('#8a6bb8', '#a98bd4', '#6f529c'), BRANCO)
    toldo(c, -1.86, 1.86, 9, -1.45, 2.08, .58, 1.86, ('#f29ab6', BRANCO))
    y = rosto_placa(c, 0, -1.5, 2.66, .42, '#c96a90')
    c.append(prisma('#f28fb4', curva(lambda a: .2 + .1 * abs(math.sin(2.5 * a)), 20, 0, 2.66), y - .05, y + .01, fundo=False,
                    top='#ffb9d0'))
    c.append(tampo(OURO, .1, y - .085, 0, 2.66, 10))
    for s in (-1, 1):
        # arquibancada de baldes
        c.append(box(MADEIRA, (1.25, .26, .36), (s * 1.42, -1.6, .18), top=MADEIRA2))
        cores = ('#ff8a76', '#ffd75e', '#c79bea') if s < 0 else ('#93aef5', '#fffaf0', '#ff9ec2')
        for i, cor in enumerate(cores):
            balde_flores(c, s * 1.42 + (i - 1) * .4, -1.6, .36, ('#8fc7cf', '#e8bd88', '#b9c6cc')[i], cor,
                         OURO if cor != '#ffd75e' else '#e58a3c')
        balde_flores(c, s * 1.22, -1.86, 0, '#e09a76', ('#fffaf0', '#ffd75e')[s > 0])
        # trepadeira nos cantos
        hera(c, [(s * 2.14, .28 + i * .27, .2 - .015 * (i % 2)) for i in range(6)] + [(s * 1.95, 2.3, .16), (s * 1.62, 2.46, .15), (s * 1.3, 2.62, .13)], -1.53, 11, '#ffc4dc', .85)
    lado(c, v, 180, floricultura_fundos)
    modelo('florist', c, door=d, windows=(v, (0, 0, 0)))


def floricultura_fundos(c, v):
    """Trelica de rosas no meio, janelas com floreira, vasos empilhados e regador."""
    yf = -1.8
    trelica(c, 0, yf, .3, 1.0, 1.75, '#ff9ec2', 4, dens=.85)
    olho(c, v, 0, yf, 2.62, .2)
    for s in (-1, 1):
        janela(s * 1.38, yf, 1.2, .72, .66, 's', c, v, '#ffe1ec', ('#8a6bb8', '#c3a8e6'))
        jardineira(c, s * 1.38, yf - .05, .62, .9, ('#ffd75e', '#fffaf0', '#c79bea') if s < 0 else ('#ff8a76', '#ffd75e', '#ff9ec2'))
    for x, n in ((-1.75, 3), (-1.48, 2)):  # vasos emborcados
        for k in range(n):
            c.append(torno(('#c97a58', '#d98c6c')[k % 2], [(.115, .09 * k), (.115, .09 * k + .035), (.1, .09 * k + .035), (.075, .09 * k + .17)], 7, (x, yf - .16, 0), '#eeb090'))
    regador(c, 1.35, yf - .16, '#e2705a', '#ff9d86', 200)
    balde_flores(c, 1.78, yf - .15, 0, '#8fc7cf', '#fffaf0')


def hortifruti():
    """Fachada alta e recortada, com telhado reto verde atras."""
    c, v = [], []
    yf = -1.45
    c.append(loft('#f6dfa6', [(2.2, 1.6, .14, 0), (2.2, 1.6, .14, 2.3)], (0, .2, 0), '#fff0c6'))
    c.append(loft('#6aa84f', [(2.4, 1.78, .2, 2.24), (2.4, 1.78, .2, 2.4), (1.9, 1.3, .3, 2.72), (1.2, .7, .3, 2.94), (.62, .1, .08, 3.12)],
                  (0, .22, 0), '#78b356', base=True))
    m = Malha(9)
    telhas_saia(m, [(2.42, 1.8, .2, 2.38), (1.9, 1.3, .3, 2.72), (1.2, .7, .3, 2.94), (.62, .1, .08, 3.12)], (0, .22, 0), '#5f9d46', '#8cc763')
    c.append(m.obj())
    m = Malha(12)
    cumeeira(m, 0, 3.1, -.74, .74, .13, '#4f8a3a', '#7cbc5c')
    o = m.obj()
    o.data.transform(Matrix.Translation((0, .22, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))  # a cumeeira corre de lado a lado
    c.append(o)
    meia = [(2.36, 2.02), (2.36, 2.55), (2.2, 2.68), (1.35, 2.72), (1.1, 2.95), (.75, 3.2), (.35, 3.3)]
    c.append(prisma('#f0a95a', espelha(meia), yf - .1, yf + .2, top='#f9c478'))
    c.append(prisma('#fff0c6', espelha([(2.24, 2.1), (2.24, 2.5), (2.12, 2.58), (1.27, 2.62), (1.0, 2.86), (.68, 3.1), (.32, 3.19)]),
                    yf - .125, yf, top=BRANCO))
    base_pedra(c, 2.2, yf, 1.8)
    for s in (-1, 1):
        c.append(box('#6aa84f', (.15, .15, 2.02), (s * 2.15, yf + .05, 1.01), top='#7cbc5c'))
        janela(s * 2.2, .3, 1.15, .9, .62, 'l' if s > 0 else 'o', c, v)
        janela(s * 1.4, yf, 1.2, 1.0, .66, 's', c, v)
        c.append(folha('#6aa84f', (s * 1.45, yf - .135, 2.36), .3, .08, 0 if s > 0 else 180, 20, .02, top='#93cc66'))
        c.append(tampo(('#e8584a', '#ff9a4a')[s > 0], .11, yf - .155, s * 1.4, 2.33, 10))
    degrau(c, 0, yf - .25, 1.3, .5)
    d = porta(c, 0, yf, .1, '#5c9a45', '#7cbc5c', '#48803a', loja=True)
    toldo(c, -2.1, 2.1, 9, yf - .1, 2.08, .5, 1.86, ('#ef8f4d', BRANCO))
    y = rosto_placa(c, 0, yf - .15, 2.74, .36, '#6aa84f')
    maca = curva(lambda a: .2 * (1 + .1 * math.cos(2 * a)) - .055 * math.exp(-((a - math.pi / 2) / .35) ** 2)
                 - .025 * math.exp(-((a - 1.5 * math.pi) / .3) ** 2), 20, 0, 2.7)
    c.append(prisma('#e0483f', maca, y - .05, y + .01, top='#ff7a62'))
    c.append(box(TRONCO, (.03, .05, .12), (0, y - .02, 2.9)))
    c.append(folha(FOLHA2, (.01, y - .04, 2.9), .17, .02, 0, 30, .045))
    for s in (-1, 1):
        # bancada com caixotes: fila de tras mais alta
        c.append(box(TRONCO, (1.3, .24, .44), (s * 1.42, -1.57, .22), top='#b8845a'))
        c.append(box(TRONCO, (1.3, .24, .2), (s * 1.42, -1.82, .1), top='#b8845a'))
        a = (('#e0483f', '#ff7a62'), ('#ffb03a', '#ffd06a')) if s < 0 else (('#8cc84b', '#c6e87a'), ('#ff8a3a', '#ffb05e'))
        b = (('#8a5cc0', '#b58ae0'), ('#f0545e', '#ff8a86')) if s < 0 else (('#ffd84f', '#ffe98a'), ('#4f9c49', '#8fd06a'))
        for i in (0, 1):
            f, y, z = (a, -1.58, .46) if i else (b, -1.835, .2)
            caixote_frutas(c, s * 1.42, y, z, 1.2, .23, f)
    lado(c, v, 180, hortifruti_fundos)
    lado(c, v, 90, lambda a, b: hera(a, [(1.35, .3, .18), (1.42, .62, .17), (1.32, .95, .17), (1.4, 1.28, .15), (1.25, 1.55, .14)], -2.27, 24, '#fff0c9'))
    lado(c, v, -90, lambda a, b: prateleira_vasos(a, -.3, -2.2, .58, 1.1, (None, '#ff8a76', None)))
    modelo('grocer', c, door=d, windows=(v, (0, 0, 0)))


def hortifruti_fundos(c, v):
    """Entrega do dia: caixotes cheios, sacos de batata e uma melancia pintada na placa."""
    yf = -1.8
    for s in (-1, 1):
        c.append(box('#6aa84f', (.15, .15, 2.02), (s * 2.15, yf + .05, 1.01), top='#7cbc5c'))
        janela(s * 1.35, yf, 1.25, .8, .66, 's', c, v, venezianas=('#5c9a45', '#93cc66'))
    # placa de melancia
    c.append(prisma('#4f8a3a', [(.42 * math.cos(math.radians(g)), 1.68 + .42 * math.sin(math.radians(g))) for g in range(180, 361, 15)], yf - .07, yf, top='#7cbc5c', fundo=False))
    c.append(prisma('#f4f0d0', [(.37 * math.cos(math.radians(g)), 1.68 + .37 * math.sin(math.radians(g))) for g in range(180, 361, 15)], yf - .08, yf, fundo=False))
    c.append(prisma('#e8505a', [(.33 * math.cos(math.radians(g)), 1.68 + .33 * math.sin(math.radians(g))) for g in range(180, 361, 15)], yf - .09, yf, top='#ff8078', fundo=False))
    for x, z in ((-.2, 1.59), (-.07, 1.53), (.07, 1.56), (.2, 1.6), (0, 1.43), (-.12, 1.44), (.13, 1.45)):
        c.append(folha(ESCURO, (x, yf - .093, z + .03), .06, .016, 0, -90, .008))
    # caixotes: dois embaixo, um em cima
    p = ((('#ff8a3a', '#ffb05e'), ('#e0483f', '#ff7a62')), (('#8cc84b', '#c6e87a'), ('#8a5cc0', '#b58ae0')), (('#ffd84f', '#ffe98a'), ('#ff7a62', '#ffb09a')))
    for (x, z), f in zip(((-.36, 0), (.36, 0), (0, .24)), p):
        c.append(box('#c08e58', (.66, .24, .15), (x, yf - .15, z + .075), top=MADEIRA))
        caixote_frutas(c, x, yf - .15, z + .13, .66, .24, f, 4, .08, 0)
    for x, e, k in ((-1.5, 1, '#d9b98a'), (-1.86, .86, '#cba877')):  # sacos de batata
        c.append(torno(k, [(.13 * e, 0), (.17 * e, .08 * e), (.16 * e, .24 * e), (.1 * e, .33 * e), (.05 * e, .35 * e), (.09 * e, .42 * e), (.03, .4 * e)], 8, (x, yf - .17, 0), '#f0dcb4'))
    tina(c, 1.7, yf - .18, .15, .4, cheia=False)


# ---------- prefeitura (7 x 5) ----------
def escudo(e, x, z):
    return espelha([(0, z - .3 * e), (.14 * e, z - .2 * e), (.24 * e, z - .02 * e), (.25 * e, z + .24 * e), (.12 * e, z + .22 * e), (0, z + .28 * e)])


def prefeitura():
    c, v = [], []
    azul, azul2, pedra = '#5b7fae', '#7b9cc6', '#e6dfcf'
    yf = -1.4
    c.append(loft('#a9a59a', [(3.12, 1.87, .22, 0), (3.12, 1.87, .22, .3)], (0, .4, 0), '#c9c4b6', 2))
    c.append(loft('#f4e0bd', [(3.04, 1.8, .18, .28), (3.04, 1.8, .18, 2.5)], (0, .4, 0), '#fff4dd'))
    c.append(loft(BRANCO, [(3.12, 1.88, .2, 2.3), (3.12, 1.88, .2, 2.46)], (0, .4, 0), None, 2, True))
    c.append(loft(azul, [(3.4, 2.13, .25, 2.44), (3.4, 2.13, .25, 2.57), (2.95, 1.7, .25, 2.93), (2.4, 1.15, .22, 3.24),
                         (2.05, .8, .2, 3.36)], (0, .4, 0), '#4d6d9a', 2, True))
    m = Malha(77)
    telhas_saia(m, [(3.42, 2.15, .25, 2.54), (2.95, 1.7, .25, 2.93), (2.4, 1.15, .22, 3.24), (2.05, .8, .2, 3.36)], (0, .4, 0), azul, azul2)
    telhas_saia(m, [(1.01, 1.01, .16, 4.45), (.6, .6, .16, 4.86), (.3, .3, .12, 5.32), (.05, .05, .04, 5.7)], (0, -.1, 0), azul, azul2, .3, .26)
    # terraco do telhado: chapas com frisos e uma cumeeira em volta (aparece por inteiro com a camera ao norte)
    for x in (-1.64, -1.24, -.45, 0, .45, 1.24, 1.64):
        y0 = -.36 if abs(x) > .9 else .8
        c.append(box(azul, (.055, 1.16 - y0, .05), (x, (1.16 + y0) / 2, 3.4), top=azul2))
    for y in (-.38, 1.18):
        c.append(box('#41618e', (4.1, .1, .1), (0, y, 3.4), bevel=.02, top=azul2))
    for s in (-1, 1):
        c.append(box('#41618e', (.1, 1.62, .1), (s * 2.02, .4, 3.4), bevel=.02, top=azul2))
    for s in (-1, 1):  # frontao e pedras de canto
        S, comp = agua([(1.74, 2.29), (0, 3.18)], s)
        escamas(m, S, corta(comp, .27), lambda v: (-2.05, -.7), .33, azul, azul2)
        for i in range(8):
            almofada(m, (s * (2.93 if i % 2 else 2.89), yf, .44 + i * .245), (1, 0, 0), UP, (0, -1, 0), .2 if i % 2 else .28, .225, .045, PEDRAS[(1, 3)[i % 2]])
        fiada_pedras(m, (s * 3.0 if s < 0 else 1.55, -1.47), (-1.55 if s < 0 else s * 3.0, -1.47), .02, .26, .05, .36)
    cumeeira(m, 0, 3.17, -2.07, -.75, .11, '#41618e', azul)
    c.append(m.obj())
    # escada, patamar, colunas e frontao
    for i in range(3):
        c.append(box('#c9c4b6', (2.9 - .2 * i, .6 - .18 * i, .1), (0, -2.18 + .09 * i, .05 + .1 * i), top=pedra))
    c.append(box('#c9c4b6', (3.1, .62, .3), (0, -1.65, .15), top=pedra))
    for x in (-1.25, -.78, .78, 1.25):
        c.append(torno(pedra, [(.13, .3), (.125, .39), (.09, .42), (.08, 1.92), (.13, 2.02)], 8, (x, -1.74, 0), BRANCO, tampa=False, exato=True))
    c.append(box(pedra, (3.1, .62, .18), (0, -1.65, 2.12), top=BRANCO))
    c.append(prisma('#f4e0bd', [(-1.5, 2.2), (1.5, 2.2), (0, 2.98)], -1.9, -.9, top='#fff4dd'))
    for s in (-1, 1):
        q = [(1.72, 2.16), (1.72, 2.3), (0, 3.18), (0, 3.02)]
        c.append(prisma(azul, q if s > 0 else [(-x, z) for x, z in reversed(q)], -2.02, -.7, top=azul2))
    # brasao: escudo com sol, morro e mar
    c.append(prisma(OURO, escudo(1.12, 0, 2.6), -1.98, -1.88, top='#ffe08a'))
    c.append(prisma('#8fd6f0', escudo(.94, 0, 2.6), -2.0, -1.9, top='#d5f1fa'))
    c.append(prisma('#6bb558', [(-.17, 2.5), (.17, 2.5), (.08, 2.62), (-.03, 2.66), (-.1, 2.6)], -2.02, -1.92, top='#8fd06a'))
    c.append(prisma('#3f94b8', [(0, 2.36), (.11, 2.43), (.18, 2.52), (-.18, 2.52), (-.11, 2.43)], -2.025, -1.92))
    c.append(disco('#ff9a4a', .055, -2.0, .07, 2.73, .05, 6))
    d = porta(c, 0, yf, .3, '#8a4f3c', '#a8664c', '#6b3a2c', esc=1.12)
    for s in (-1, 1):
        for x in (1.85, 2.55):
            janela(s * x, yf, 1.36, .4, .9, 's', c, v)
        for y in (-.35, 1.15):
            janela(s * 3.04, y, 1.36, .44, .9, 'l' if s > 0 else 'o', c, v)
        # canteiros com flores
        c.append(loft('#3d8a3c', [(.68, .13, .1, 0), (.7, .15, .1, .3), (.62, .1, .1, .38)], (s * 2.33, -1.72, 0), '#5fb04c', 2))
        lobos = [(s * 2.33 + (i - 2) * .29, -1.72, .24, .19, .18, .2) for i in range(5)]
        c.append(Malha(5).copa(lobos, 230, .14, .05, ('#3d8a3c', '#5fb04c', '#a6dd6c'), (s * 2.33, -1.6, 0), fundo=-.95).obj())
        for i, cor in enumerate(('#ff8a76', '#fffaf0', '#ffd75e', '#ff9ec2')):
            ramo(c, s * 2.33 + (i - 1.5) * .34, -1.8 + .05 * (i % 2), .45, cor, OURO if i != 2 else '#e58a3c', .1)
        # lampioes nas colunas de dentro
        lampiao(c, v, s * .78, -1.82, 1.4)
    # torre do relogio
    t = (0, -.1, 0)
    c.append(loft('#f4e0bd', [(.78, .78, .12, 2.4), (.74, .74, .12, 4.3)], t, '#fff4dd', 2))
    c.append(loft(pedra, [(.84, .84, .12, 3.2), (.84, .84, .12, 3.3)], t, BRANCO, 2, True))
    c.append(loft(BRANCO, [(.86, .86, .12, 4.24), (.9, .9, .12, 4.38)], t, None, 2, True))
    c.append(loft(azul, [(1.0, 1.0, .16, 4.36), (1.0, 1.0, .16, 4.46), (.6, .6, .16, 4.86), (.3, .3, .12, 5.32), (.03, .03, .03, 5.72)],
                  t, azul2, 2, True))
    c.append(gema(OURO, .09, (0, -.1, 5.76), '#ffe9a8'))
    lado(c, v, 180, prefeitura_fundos)
    zr = 3.8
    for g in (0, 90, 180, 270):
        r = [tampo('#8a5f3c', .44, -.82, 0, zr, 16, .1), box(ESCURO, (.045, .03, .27), (0, -.855, zr + .11)),
             box(ESCURO, (.2, .03, .045), (.09, -.862, zr))]
        r += [box('#8a5f3c', (.05, .02, .05), (.27 * math.sin(k * math.pi / 2), -.848, zr + .27 * math.cos(k * math.pi / 2))) for k in range(4)]
        c += [mover(o, t, g) for o in r]
        v.append(mover(tampo('#fff6d2', .35, -.84, 0, zr, 16), t, g))
    # bandeirinha
    c.append(box(BRANCO, (.04, .04, .9), (2.0, .4, 3.75)))
    c.append(gema(OURO, .05, (2.0, .4, 4.22)))
    c.append(dupla(CORAL, [(2.02, .4, 4.15), (2.3, .33, 4.12), (2.6, .42, 4.02), (2.3, .33, 3.86), (2.02, .4, 3.84)],
                   [(0, 4, 3, 1), (1, 3, 2)], top=CORAL2))
    modelo('townhall', c, door=d, windows=(v, (0, 0, 0)))


def prefeitura_fundos(c, v):
    """Fundos da prefeitura: pedras de canto, quatro janelas altas, medalhao de sol e sebes floridas."""
    yf = -2.2
    m = Malha(78)
    for s in (-1, 1):
        for i in range(8):
            almofada(m, (s * (2.93 if i % 2 else 2.89), yf, .44 + i * .245), (1, 0, 0), UP, (0, -1, 0), .2 if i % 2 else .28, .225, .045, PEDRAS[(1, 3)[i % 2]])
    fiada_pedras(m, (-3.0, yf - .07), (3.0, yf - .07), .02, .26, .05, .4, raso=True)
    c.append(m.obj())
    for x in (-2.3, -1.4, 1.4, 2.3):
        janela(x, yf, 1.36, .42, .9, 's', c, v)
    # medalhao: sol de pedra entre as janelas
    c.append(tampo('#cbbfa9', .46, yf - .05, 0, 1.45, 14, .06))
    c.append(tampo('#efe5cf', .39, yf - .07, 0, 1.45, 14, .04))
    c.append(prisma(OURO, [((.31 if i % 2 else .2) * math.cos(math.tau * i / 20), 1.45 + (.31 if i % 2 else .2) * math.sin(math.tau * i / 20)) for i in range(20)], yf - .1, yf - .05, top='#ffe9a8', fundo=False))
    c.append(tampo('#ff9a4a', .13, yf - .12, 0, 1.45, 10, .06))
    for s in (-1, 1):
        lobos = [(s * 1.85 + (i - 2) * .32, yf - .16, .27, .2, .14, .2) for i in range(5)]
        c.append(loft('#3d8a3c', [(.76, .11, .1, 0), (.78, .12, .1, .3), (.7, .08, .08, .36)], (s * 1.85, yf - .15, 0), '#5fb04c', 2))
        c.append(Malha(6 + s).copa(lobos, 150, .14, .05, ('#3d8a3c', '#5fb04c', '#a6dd6c'), (s * 1.85, yf, 0), fundo=-.95).obj())
        for i, cor in enumerate(('#fffaf0', '#ff9ec2', '#ffd75e')):
            ramo(c, s * 1.85 + (i - 1) * .46, yf - .22, .42, cor, OURO if i != 2 else '#e58a3c', .09)
    # banco de pedra embaixo do medalhao
    c.append(box('#c9c4b6', (.9, .24, .07), (0, yf - .16, .33), bevel=.02, top='#efeade'))
    for s in (-1, 1):
        c.append(box('#b9b4a8', (.12, .2, .3), (s * .32, yf - .15, .15), top='#dcd7ca'))


# ---------- celeiro (4 x 3) ----------
def celeiro():
    """Celeiro da fazendinha: tabuas vermelho-tijolo, telhado redondo, portao grande em X e janelinha de feno."""
    c, v = [], []
    yf, yb, hx = -1.24, 1.245, 1.68  # yb: as tabuas dos fundos ficam por fora do rodape'
    verm, verm2, escuro = '#b3483a', '#d5674f', '#7d2f28'
    fora = [(1.98 * math.cos(math.radians(a)) ** .86, 1.4 + 1.68 * math.sin(math.radians(a)) ** .94) for a in (0, 14, 28, 42, 56, 70, 82)] + [(0, 3.08)]
    nf = len(fora)
    recuo = telhado(c, fora, yf - .2, yb + .16, '#8a6a58', '#a98570', '#6b5046')
    c.append(prisma(escuro, espelha([(hx, 0), (hx, 1.7)] + [recuo(i, -.07) for i in range(3, nf)]), yf, yb))
    base_pedra(c, hx, yf, yb, 0, .82)
    g = random.Random(4)

    def alto(x):  # altura do forro na posicao x
        P = [recuo(i, -.15) for i in range(nf)]
        for (a, za), (b, zb) in zip(P, P[1:]):
            if b <= abs(x) <= a:
                return zb + (za - zb) * (abs(x) - b) / (a - b)
        return P[0][1]

    def fachada(c, v):
        n = 13
        w = 2 * hx / n
        for i in range(n):  # tabuas em pe', cada uma com o seu tom
            x = -hx + w * (i + .5)
            k = g.uniform(.93, 1.06)
            h = alto(abs(x) + w * .3)
            c.append(box(tom_hex(verm, k), (w - .022, .045, h - .2), (x, yf - .012, .2 + (h - .2) / 2), top=tom_hex(verm2, k)))
        canto(c, hx + .035, yf - .015, 1.86, BRANCO, None, .15, .12)  # 1,5 cm para fora das tabuas: no mesmo plano elas piscam
        c.append(box(BRANCO, (2 * hx, .06, .12), (0, yf - .045, 1.86), bevel=.015))
    fachada(c, v)
    lado(c, v, 180, fachada)
    # tabuas dos lados
    for s in (-1, 1):
        n = 9
        w = (yb - yf) / n
        for i in range(n):
            k = g.uniform(.93, 1.06)
            c.append(box(tom_hex(verm, k), (.045, w - .022, 1.36), (s * (hx + .012), yf + w * (i + .5), .88), top=tom_hex(verm2, k)))
        janela(s * (hx + .03), 0, .98, .56, .5, 'l' if s > 0 else 'o', c, v)
    lado(c, v, 90, lambda a, b: jardineira(a, 0, -hx - .07, .5, .8, ('#ffd75e', '#fffaf0', '#ffd75e')))
    # portao de correr: duas folhas com moldura branca e X
    y = yf - .05
    c += [box('#5a4b46', (1.98, .05, .06), (0, y - .06, 1.62)), box(BRANCO, (1.74, .07, .1), (0, y, 1.55), bevel=.015)]
    for s in (-1, 1):
        x, w, h, z0 = s * .405, .78, 1.42, .06
        c.append(box('#8f3a30', (w, .05, h), (x, y - .02, z0 + h / 2), top='#b9503f'))
        for i in range(4):
            c.append(box(tom_hex('#a5443a', (1, .94, 1.04, .97)[i]), (.15, .03, h - .16), (x - .255 + i * .17, y - .046, z0 + h / 2), top=tom_hex('#c65a48', (1, .94, 1.04, .97)[i])))
        for z in (z0 + .063, z0 + h / 2, z0 + h - .063):
            c.append(box(BRANCO, (w - .016, .035, .11), (x, y - .066, z)))
        for k in (-1, 1):
            c.append(box(BRANCO, (.11, .035, h), (x + k * (w / 2 - .055), y - .076, z0 + h / 2)))
        for zc in (z0 + .29 + .02, z0 + h - .29 - .02):
            for k in (-1, 1):
                a = math.degrees(math.atan2(h / 2 - .1, w - .2))
                c.append(box('#f3ead8', (.76, .022, .075), (x, y - .062 - .005 * k, zc), (0, k * a, 0)))
        c.append(box('#5a4b46', (.045, .05, .2), (x - s * .3, y - .1, z0 + .62)))
        for k in (-1, 1):  # roldanas
            c.append(disco('#5a4b46', .055, y - .1, x + k * .24, 1.62, .03, 7))
            c.append(box('#5a4b46', (.035, .02, .2), (x + k * .24, y - .1, 1.53)))
    # rampa de terra batida
    c.append(loft('#b98a5a', [(.86, .16, .08, 0), (.8, .12, .08, .05)], (0, yf - .2, 0), '#d9b98a', 2))
    # janelinha do feno: vao escuro, venezianas abertas e feno transbordando
    z = 2.36
    vao = espelha([(.27, -.26), (.27, .08), (.22, .2), (.12, .27), (0, .29)])
    maior = espelha([(.35, -.34), (.35, .11), (.29, .26), (.16, .35), (0, .38)])
    d2 = [(a, z + b) for a, b in vao]
    f2 = [(a, z + b) for a, b in maior]
    c.append(faixa(BRANCO, f2 + f2[:1], d2 + d2[:1], yf - .1, yf - .03))
    v.append(prisma('#ffd98a', d2, yf - .055, yf - .03, top='#fff0c0', fundo=False))
    m = Malha(14)
    miolo = [(-.12, yf - .07, z - .2, .16, .12, .1), (.1, yf - .08, z - .2, .17, .13, .11), (0, yf - .06, z - .1, .16, .1, .1)]
    c += [ball('#d9a93f', tuple(q[3:]), q[:3], seg=6, rings=4, top='#f2cf6a') for q in miolo]
    for i in range(60):
        q = miolo[i % 3]
        a = m.r.uniform(0, math.tau)
        u = Vector((math.cos(a), -abs(m.r.uniform(.2, 1)), math.sin(a) - .1)).normalized()
        p = Vector(q[:3]) + Vector((u.x * q[3], u.y * q[4], u.z * q[5])) * .85
        k = m.r.uniform(0, 1)
        m.folha(p, (u + Vector((m.r.uniform(-.6, .6), 0, -.45))).normalized(), Vector((0, -.6, .8)), m.r.uniform(.1, .17), .012, rgb('#c9952f'), mistura(rgb('#e8bd4f'), rgb('#ffe79a'), k), (u + UP * .5).normalized(), .3)
    c.append(m.obj())
    # viga com roldana e corda
    c.append(box(TRONCO, (.1, .42, .1), (0, yf - .12, 2.83), bevel=.015, top='#b8845a'))
    c.append(torno('#e6c88e', [(.012, 2.5), (.012, 2.78)], 5, (0, yf - .27, 0), tampa=False))
    c.append(disco('#5a4b46', .06, yf - .27, 0, 2.76, .04, 8))
    lampiao(c, v, 1.2, yf - .03, 1.25)
    # ferradura da sorte
    arc = [(-1.2 + .13 * math.cos(math.radians(a)), 1.4 + .14 * math.sin(math.radians(a))) for a in range(-50 - 180, 51, 28)]
    den = [(-1.2 + .075 * math.cos(math.radians(a)), 1.4 + .085 * math.sin(math.radians(a))) for a in range(-50 - 180, 51, 28)]
    c.append(prisma(OURO, arc + den[::-1], yf - .07, yf - .02))
    lado(c, v, 180, celeiro_fundos)
    # cata-vento: galo na cumeeira
    c.append(torno('#5a4b46', [(.02, 3.1), (.016, 3.5)], 5, (0, .2, 0)))
    galo = [(-.2, 3.62), (-.13, 3.5), (.02, 3.46), (.12, 3.52), (.15, 3.64), (.21, 3.66), (.15, 3.7), (.12, 3.77), (.06, 3.74), (.03, 3.62), (-.06, 3.6), (-.12, 3.72), (-.21, 3.74)]
    c.append(prisma('#d9973a', galo, .185, .215, top='#ffcf5a'))
    modelo('celeiro', c, windows=(v, (0, 0, 0)))


def celeiro_fundos(c, v):
    """Atras do celeiro: janela, roda de carroca, fardo e ferramentas encostadas."""
    yf = -1.26
    janela(-.75, yf - .03, 1.02, .56, .5, 's', c, v)
    z = 2.36
    olho(c, v, 0, yf - .04, z, .22)
    # roda de carroca
    x, r = .72, .44
    a, b = curva(lambda a: r, 16, x, r + .02), curva(lambda a: r - .08, 16, x, r + .02)
    c.append(faixa('#8a5d3c', a + a[:1], b + b[:1], yf - .15, yf - .08))
    for i in range(4):
        c.append(box('#a9774a', (.05, .035, 2 * r - .1), (x, yf - .115, r + .02), (0, i * 45, 0)))
    c.append(disco('#5a4b46', .085, yf - .13, x, r + .02, .09, 8))
    # forcado e fardo
    c.append(box('#e0b04a', (.5, .2, .3), (-.1, yf - .13, .15), bevel=.03, top='#f6d678'))
    for k in (-.14, .14):
        c.append(box('#b5552f', (.03, .215, .315), (-.1 + k, yf - .13, .155)))
    c.append(cone(TRONCO, .018, .018, 1.1, (-1.32, yf - .1, .68), (-5, 0, 0), 5, top='#b8845a'))
    c.append(box('#7d8b91', (.2, .03, .03), (-1.32, yf - .055, 1.22)))
    for k in (-.09, 0, .09):
        c.append(cone('#7d8b91', .012, .004, .2, (-1.32 + k, yf - .045, 1.32), (0, 0, 0), 4))


# ---------- barraquinhas (3 x 2) ----------
def barraca(c, cores, saia, saia2):
    """Balcao, quatro paus e a cobertura listrada."""
    for s in (-1, 1):
        for y, h in ((-.82, 1.82), (.82, 2.16)):
            c.append(torno(TRONCO, [(.05, 0), (.045, h)], 5, (s * 1.32, y, 0), '#b8845a', tampa=False))
    c.append(box(saia, (2.7, .44, .72), (0, -.62, .36), top=saia2))
    for i in range(5):  # ripas do balcao
        c.append(box(MADEIRA2, (.09, .03, .62), (-1.12 + i * .56, -.85, .35), top=BRANCO))
    c.append(box(MADEIRA, (2.86, .62, .08), (0, -.64, .76), top=MADEIRA2))
    c.append(box(TRONCO, (2.56, .06, 1.1), (0, .82, .55), top='#b8845a'))
    # cobertura: duas aguas de pano
    toldo(c, -1.5, 1.5, 7, .3, 2.42, 1.35, 1.94, cores, .2)
    toldo(c, -1.5, 1.5, 1, 0, 2.42, .66, 2.08, cores, .1)
    mover(c[-1], (0, .3, 0), 180)  # a segunda agua, lisa, cai para tras
    c.append(cone(MADEIRA, .05, .05, 3.08, (0, .3, 2.42), (0, 90, 0), 5))


def peixe(cor, cor2, x, y, z, e=1.0, giro=0, deitado=True):
    """Peixinho gordinho: corpo, rabo e olho."""
    p = [ball(cor, (.17 * e, .05 * e, .08 * e), (0, 0, 0), seg=5, rings=4, top=cor2),
         folha(cor, (-.13 * e, 0, 0), .13 * e, .035 * e, 180, 35, .02 * e), folha(cor, (-.13 * e, 0, 0), .13 * e, .035 * e, 180, -35, .02 * e),
         gema(ESCURO, .017 * e, (.1 * e, -.043 * e, .015 * e))]
    if deitado:
        for o in p:
            o.data.transform(Matrix.Rotation(math.radians(-70), 4, 'X'))
    return [mover(o, (x, y, z), giro) for o in p]


def barraca_pesca():
    c, v = [], []
    barraca(c, ('#4a9fc4', BRANCO), '#3f86a8', '#5fb0cc')
    # caixa de gelo com peixes
    c.append(box('#b8dbe6', (1.3, .42, .1), (-.55, -.66, .85), top='#d8eef4'))
    c.append(box('#f2fbff', (1.2, .34, .04), (-.55, -.66, .895), top='#ffffff'))
    for i, (a, b) in enumerate((('#6fa8d8', '#b5d8f2'), ('#f2845f', '#ffc09a'), ('#7fbf8a', '#c3e8b8'))):
        c += peixe(a, b, -.94 + i * .4, -.66, .95, 1.0, 62)
    # latinha de iscas, balde e rolo
    c.append(torno('#e2705a', [(.12, .8), (.12, .98)], 8, (.42, -.66, 0), '#ec8068', exato=True))
    c.append(torno(TERRA, [(.1, .985), (0, 1.03)], 8, (.42, -.66, 0), exato=True))
    c.append(torno(METAL, [(.13, .8), (.17, 1.06)], 8, (.95, -.64, 0), '#dfe8eb', tampa=False, exato=True))
    c.append(torno(AGUA, [(.16, 1.03), (0, 1.035)], 8, (.95, -.64, 0), exato=True))
    c += peixe('#ffb03a', '#ffe08a', .95, -.64, 1.1, .8, 20, False)
    # varas em pe' ao lado do balcao
    for x, g in ((-1.42, 4), (-1.42, -3)):
        c.append(cone(TRONCO, .022, .012, 1.7, (x, -.55 + g * .03, .86), (g, 0, 0), 5, top=MADEIRA2))
        c.append(cone(ESCURO, .035, .035, .16, (x, -.55 + g * .015, .4), (g, 0, 0), 5))
    boia = faixa(BRANCO, curva(lambda a: .2, 9, 0, 0) + [(.2, 0)], curva(lambda a: .11, 9, 0, 0) + [(.11, 0)], -.05, .05)
    for i, vert in enumerate(boia.data.vertices):
        if (i % 10) % 5 < 2:
            boia.data.color_attributes['Col'].data[i].color = rgb(CORAL)
    c.append(mover(boia, (1.12, -.9, .38)))
    # letreiro na cumeeira
    y = rosto_placa(c, 0, -.78, 2.42, .34, '#2f6f92')
    c.append(box(TRONCO, (.08, .06, .4), (0, -.7, 2.12)))
    corpo = [(.05 + .19 * math.cos(math.radians(g)), 2.42 + .125 * math.sin(math.radians(g))) for g in range(-150, 151, 25)]
    corpo += [(-.2, 2.54), (-.25, 2.53), (-.215, 2.42), (-.25, 2.31), (-.2, 2.30)]
    c.append(prisma('#f2845f', corpo, y - .05, y + .01, top='#ffa57e', fundo=False))
    c.append(tampo(ESCURO, .025, y - .065, .15, 2.45, 7))
    c.append(prisma('#d9603f', [(-.03, 2.42), (.03, 2.36), (.01, 2.42), (.03, 2.48)], y - .06, y, fundo=False))
    # lampiao pendurado
    c.append(box(ESCURO, (.02, .02, .3), (-1.18, -.7, 1.8)))
    v.append(gema(LUZ, .11, (-1.18, -.7, 1.56)))
    modelo('stall_fish', c, windows=(v, (0, 0, 0)))


def barraca_lanches():
    c, v = [], []
    barraca(c, ('#f2b03a', BRANCO), '#c9604c', '#e2806a')
    # sanduiches na tabua
    c.append(box('#f3ead8', (.86, .4, .04), (-.8, -.66, .82), top=BRANCO))
    for x in (-1.02, -.58):
        for k, pr in (('#d99a52', [(.15, .84), (.15, .89)]), ('#7cc65a', [(.15, .885), (.18, .9), (.15, .918)]),
                      ('#e0483f', [(.155, .91), (.155, .945)])):
            c.append(torno(k, pr, 8, (x, -.66, 0), tampa=False, exato=True))
        c.append(torno('#e0a45c', [(.165, .94), (.135, 1.03), (0, 1.08)], 8, (x, -.66, 0), '#f2c884', exato=True))
    # suqueira e copos
    c.append(torno('#ffa63d', [(.15, .82), (.17, 1.14)], 8, (.02, -.62, 0), '#ffc866', exato=True))
    c.append(torno(BRANCO, [(.18, 1.13), (.18, 1.18), (.05, 1.24)], 8, (.02, -.62, 0), base=True, exato=True))
    c.append(box(METAL, (.05, .08, .05), (.02, -.8, .9)))
    for x, cor in ((.32, '#ff7a8a'), (.5, '#ffd84f')):
        c.append(torno(cor, [(.05, .8), (.065, .98)], 5, (x, -.72, 0)))
        c.append(cone(BRANCO, .01, .01, .16, (x + .02, -.72, 1.04), (0, 12, 0), 3))
    # sorvetes no suporte
    c.append(box(MADEIRA, (.56, .24, .05), (.98, -.66, .98), top=MADEIRA2))
    for x in (.74, 1.22):
        c.append(box(MADEIRA, (.05, .2, .18), (x, -.66, .88)))
    for i, (a, b) in enumerate((('#ff9ec2', '#ffd0e0'), ('#fff0c6', '#fffaf0'), ('#a5dcb0', '#d8f5d8'))):
        x = .8 + i * .18
        c.append(torno('#d99a52', [(0, .9), (.065, 1.12)], 4, (x, -.66, 0), '#efbd7a'))
        c.append(ball(a, .082, (x, -.66, 1.16), seg=5, rings=4, top=b))
    # letreiro: sanduiche
    y = rosto_placa(c, 0, -.78, 2.42, .34, '#b8503e', '#fff0c6')
    c.append(box(TRONCO, (.08, .06, .4), (0, -.7, 2.12)))
    z = 2.42
    c.append(prisma('#d99a52', [(-.17, z - .15), (.17, z - .15), (.21, z - .11), (.21, z - .06), (-.21, z - .06), (-.21, z - .11)], y - .04, y + .01))
    c.append(prisma('#ffd84f', [(-.2, z - .06), (.2, z - .06), (.2, z - .03), (-.2, z - .03)], y - .045, y + .01))
    c.append(prisma('#e0483f', [(-.2, z - .03), (.2, z - .03), (.2, z + .015), (-.2, z + .015)], y - .04, y + .01))
    c.append(prisma('#7cc65a', [(-.23, z + .01), (-.12, z - .015), (0, z + .01), (.12, z - .015), (.23, z + .01), (.22, z + .05), (-.22, z + .05)], y - .055, y + .01))
    c.append(prisma('#e0a45c', [(-.21, z + .05), (.21, z + .05), (.19, z + .12), (.12, z + .17), (0, z + .19), (-.12, z + .17), (-.19, z + .12)], y - .05, y + .01, top='#f2c884'))
    for x, dz in ((-.06, .12), (.06, .13)):
        c.append(gema(BRANCO, .016, (x, y - .05, z + dz)))
    c.append(box(ESCURO, (.02, .02, .3), (1.18, -.7, 1.8)))
    v.append(gema(LUZ, .11, (1.18, -.7, 1.56)))
    modelo('stall_food', c, windows=(v, (0, 0, 0)))


# ---------- chales (4 x 4) ----------
def jardineira(c, x, y, z, w, cores):
    c.append(box(TRONCO, (w, .18, .15), (x, y - .1, z), top='#b8845a'))
    c.extend(moita([(x + (i - 2) * w * .2, y - .1, z + .11, w * .13, .1, .085) for i in range(5)], 130, .1, .034, int(x * 40 + 77)))
    for i, cor in enumerate(cores):
        k = x + (i - (len(cores) - 1) / 2) * w / len(cores)
        ramo(c, k, y - .17, z + .2, cor, r=.09)


def lampiao(c, v, x, y, z):
    """Lanterna de parede com chapeuzinho."""
    c += [box(ESCURO, (.09, .03, .2), (x, y - .01, z + .1), bevel=.01), box(ESCURO, (.03, .16, .03), (x, y - .07, z + .2)),
          torno(ESCURO, [(.1, .095), (.04, .16), (.015, .2)], 4, (x, y - .13, z), '#6d5a52'), torno(ESCURO, [(.075, -.115), (.075, -.085)], 4, (x, y - .13, z), base=True)]
    v.append(torno('#ffd98a', [(.06, -.085), (.078, .095)], 4, (x, y - .13, z), '#fff3c4'))


def chale_a():
    """Telhado azul bem inclinado, enxaimel de madeira."""
    c, v = [], []
    yf, xp = -1.5, -.5
    fora = [(2.05, 1.5)] + telhas((1.8, 1.72), (0, 3.5), 6)
    r = telhado(c, fora, yf - .22, 1.92, '#5590bd', '#6ba6d0', '#41769e')
    c.append(prisma('#efe3cc', espelha([(1.72, 0), (1.72, 1.6)] + [r(i, -.07) for i in range(2, 8)]), yf, 1.75, top=BRANCO))
    base_pedra(c, 1.72, yf, 1.75, xp)
    for s in (-1, 1):
        c.append(box(TRONCO, (.16, .16, 1.62), (s * 1.66, yf + .04, .85), bevel=.02, top='#b8845a'))
        janela(s * 1.72, .2, 1.0, .8, .6, 'l' if s > 0 else 'o', c, v)
        c.append(box(TRONCO, (.09, .06, .98), (s * .56, yf - .01, 2.18), (0, -s * 32, 0), bevel=.012, top='#b8845a'))
        c.append(box(TRONCO, (.09, .06, .6), (s * 1.38, yf - .01, 1.36), (0, s * 40, 0), bevel=.012, top='#b8845a'))
    c.append(box(TRONCO, (3.4, .1, .11), (0, yf - .01, 1.68), bevel=.02, top='#b8845a'))
    m = Malha(21)
    for x, z, li in ((-1.32, .75, (2, 3, 2)), (.85, 1.52, (2,)), (0, 1.98, (2, 1))):
        tijolos(m, (x, yf, z), (1, 0, 0), (0, -1, 0), linhas=li)
    c.append(m.obj())
    degrau(c, xp, yf - .2, 1.25, .42)
    d = porta(c, xp, yf, .1, '#e0a63f', '#f2c25e', '#b8802c', pedra=True)
    janela(.85, yf, 1.05, .74, .62, 's', c, v)
    jardineira(c, .85, yf, .56, .92, ('#ff8a76', '#fffaf0', '#ff8a76'))
    olho(c, v, 0, yf, 2.42, .2)
    hera(c, [(1.62, .3, .18), (1.66, .6, .15), (1.6, .9, .16), (1.64, 1.2, .14), (1.5, 1.45, .14)], yf - .07, 14, '#fff0c9')
    lampiao(c, v, .2, yf, 1.3)
    chamine(c, 1.05, .8, 2.0, 3.45, .4, '#41769e')
    lado(c, v, 180, chale_a_fundos)
    lado(c, v, -90, lambda a, b: jardineira(a, -.2, -1.76, .5, .9, ('#ffd75e', '#fffaf0', '#ffd75e')))
    modelo('cottage_a', c, door=d, windows=(v, (0, 0, 0)))


def chale_a_fundos(c, v):
    yf = -1.75
    canto(c, 1.72, yf, 1.62, larg=.16, z0=.04)
    c.append(box(TRONCO, (3.4, .1, .11), (0, yf - .01, 1.68), bevel=.02, top='#b8845a'))
    for s in (-1, 1):
        c.append(box(TRONCO, (.09, .06, .98), (s * .56, yf - .01, 2.18), (0, -s * 32, 0), bevel=.012, top='#b8845a'))
        c.append(box(TRONCO, (.09, .06, .6), (s * 1.38, yf - .01, 1.36), (0, s * 40, 0), bevel=.012, top='#b8845a'))
    olho(c, v, 0, yf, 2.42, .2)
    janela(.55, yf, 1.08, .74, .62, 's', c, v, venezianas=('#d08f2e', '#f2c25e'))
    jardineira(c, .55, yf, .58, .92, ('#fffaf0', '#ff8a76', '#fffaf0'))
    m = Malha(22)
    for x, z, li in ((-.8, 1.35, (2, 3, 2)), (1.35, .8, (1, 2))):
        tijolos(m, (x, yf, z), (1, 0, 0), (0, -1, 0), linhas=li)
    c.append(m.obj())
    lenha(c, -.9, yf - .05, .9, 4, .07, .17, 5)


def chale_b():
    """Cumeeira de lado a lado, telhado mostarda, agua-furtada na frente."""
    c, v = [], []
    yf, xp = -1.45, .5
    k = []
    r = telhado(k, [(1.92, 1.72)] + telhas((1.7, 1.9), (0, 3.1), 5), -2.0, 2.0, '#dd9a3c', '#ebb155', '#bd7c2a')
    k.append(prisma('#dcebd2', espelha([(1.55, 0), (1.55, 1.85)] + [r(i, -.07) for i in range(2, 7)]), -1.75, 1.75, top='#f6fbee'))
    c += [mover(o, (0, .1, 0), 90) for o in k]
    for i in range(9):  # tabuas sobrepostas na frente e dos lados
        z = .3 + i * .17
        c.append(box('#d3e4c8', (3.5, .035, .175), (0, yf - .008, z + .08), (-7, 0, 0), top='#eff8e6'))
        for s in (-1, 1):
            c.append(box('#d3e4c8', (.035, 3.1, .175), (s * 1.755, .1, z + .08), (0, -s * 7, 0), top='#eff8e6'))
    base_pedra(c, 1.75, yf, 1.65, xp)
    for s in (-1, 1):
        c.append(box(BRANCO, (.17, .17, 1.66), (s * 1.7, yf + .04, 1.0), bevel=.02))
        janela(s * 1.75, .2, 1.05, .8, .62, 'l' if s > 0 else 'o', c, v)
    degrau(c, xp, yf - .23, 1.25, .46)
    d = porta(c, xp, yf, .1, '#c9604c', '#e2806a', '#9c4436')
    janela(-.87, yf - .02, 1.05, .74, .62, 's', c, v, '#fff3e0', ('#5f9f7c', '#93cfaa'))
    jardineira(c, -.87, yf - .07, .54, .96, ('#ffd75e', '#ff9ec2', '#ffd75e'))
    lampiao(c, v, 1.3, yf, 1.3)
    # agua-furtada
    c.append(prisma('#dcebd2', [(-.95, 2.1), (.05, 2.1), (.05, 2.62), (-.45, 3.0), (-.95, 2.62)], -1.3, .2, top='#f6fbee'))
    for s in (-1, 1):
        q = [(.68, 2.44), (.68, 2.55), (0, 3.09), (0, 2.96)]
        q = q if s > 0 else [(-x, z) for x, z in reversed(q)]
        c.append(prisma('#a86f28', [(x - .45, z) for x, z in q], -1.4, .2))
        c.append(prisma(BRANCO, [(x - .45, z) for x, z in q], -1.45, -1.4))
        m = Malha(30 + s)
        S, comp = agua([(.7, 2.58), (0, 3.13)], s)
        escamas(m, lambda u, w: (S(u, w)[0] - Vector((.45, 0, 0)), S(u, w)[1]), corta(comp, .24), lambda w: (-1.44, .3), .29, '#dd9a3c', '#f2bd68')
        if s > 0:
            cumeeira(m, -.45, 3.14, -1.47, .3, .1, '#bd7c2a', '#d99a45')
        c.append(m.obj())
    janela(-.45, -1.3, 2.46, .42, .34, 's', c, v)
    chamine(c, 1.2, .55, 2.6, 3.66, .4, '#bd7c2a')
    lado(c, v, 180, chale_b_fundos)
    modelo('cottage_b', c, door=d, windows=(v, (0, 0, 0)))


def chale_b_fundos(c, v):
    yf = -1.65
    for i in range(9):
        c.append(box('#d3e4c8', (3.5, .035, .175), (0, yf - .008, .38 + i * .17), (-7, 0, 0), top='#eff8e6'))
    canto(c, 1.76, yf, 1.66, BRANCO, None, .17, .17)
    for x, f in ((-.85, ('#ff9ec2', '#ffd75e', '#ff9ec2')), (.85, ('#ffd75e', '#ff9ec2', '#ffd75e'))):
        janela(x, yf - .02, 1.05, .74, .62, 's', c, v, '#fff3e0', ('#5f9f7c', '#93cfaa'))
        jardineira(c, x, yf - .07, .54, .96, f)
    tina(c, 0, yf - .22, .17, .5)
    regador(c, .4, yf - .2, '#e0a63f', '#ffd98a', 200)


def chale_c():
    """Casinha gorducha com chapeu redondo de bolinhas."""
    c, v = [], []
    yf, yc, xp = -1.5, .1, -.5
    m = Malha(61)
    S, _, volta = saia([(1.66, 1.61, .56, 0), (1.66, 1.61, .56, 1)], (0, yc, 0))
    for z, h, n in ((0, .17, 34), (.165, .14, 40)):
        for i in range(n):
            a, b = S(i / n, 0)[0], S((i + 1) / n, 0)[0]
            if not (abs((a.x + b.x) / 2 - xp) < .64 and a.y < yc - 1.4):
                fiada_pedras(m, a.xy, b.xy, z, h, .07, 9)
    tijolos(m, (.12, yf - .005, .62), (1, 0, 0), (0, -1, 0), linhas=(2, 2, 1))
    c.append(m.obj())
    c.append(loft('#f2dcc6', [(1.65, 1.6, .55, .1), (1.6, 1.55, .55, 1.9)], (0, yc, 0), '#fff4e6', 4))
    chapeu = loft('#9a5fae', [(1.5, 1.45, .6, 1.8), (2.0, 1.95, .95, 1.74), (2.1, 2.02, 1.0, 1.9), (2.02, 1.95, 1.0, 2.2),
                              (1.74, 1.68, 1.0, 2.6), (1.25, 1.2, .9, 2.95), (.65, .62, .55, 3.18), (.18, .18, .18, 3.26)],
                  (0, yc, 0), '#c48fd6', 6)
    c.append(chapeu)
    for x, y, r in ((-.95, -1.35, .3), (.35, -1.2, .36), (1.35, -1.1, .22), (-.2, -.35, .24), (-1.35, -.1, .28), (1.05, -.1, .3),
                    (.2, 1.0, .32), (-1.0, 1.1, .26), (-.35, -1.72, .16)):
        ok, p, n, _ = chapeu.ray_cast(Vector((x, y, 6)), Vector((0, 0, -1)))
        o = torno('#fff0e0', [(r * 1.02, -.05), (r, .01), (r * .9, .045), (r * .55, .075), (0, .088)], 14, top='#fffaf2')
        o.data.transform(Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        c.append(o)
    degrau(c, xp, yf - .2, 1.25, .44)
    d = porta(c, xp, yf + .01, .1, '#4f9c8a', '#6fbfaa', '#3a7a6c', pedra=True)
    janela(.7, yf + .02, 1.05, .62, .62, 's', c, v)
    jardineira(c, .7, yf, .56, .8, ('#c79bea', '#fffaf0', '#c79bea'))
    for s in (-1, 1):
        janela(s * 1.63, yc, 1.05, .8, .62, 'l' if s > 0 else 'o', c, v)
    lampiao(c, v, .17, yf, 1.3)
    # lamelas por baixo do chapeu e babado
    m = Malha(62)
    S2, _, _ = saia([(2.03, 1.96, .97, 0), (2.03, 1.96, .97, 1)], (0, yc, 0))
    for i in range(72):
        p, n = S2(i / 72, 0)
        m.fita([p + UP * 1.775, p * .8 + Vector((0, yc * .2, 1.83))], (.028, .02), n.cross(UP), [rgb('#f7dfc9'), rgb('#cfa58f')], -UP)
    c.append(m.obj())
    hera(c, [(1.5, .3, .17), (1.55, .58, .15), (1.48, .86, .15), (1.53, 1.14, .13), (1.44, 1.42, .14)], yf - .02, 15, '#e3d0ff')
    lado(c, v, 180, chale_c_fundos)
    for g in (90, -90):
        lado(c, v, g, lambda a, b: jardineira(a, yc * (1 if g > 0 else -1), -1.65, .56, .92, ('#fffaf0', '#c79bea', '#fffaf0')))
    c.append(torno('#d9b9a0', [(.18, 2.6), (.16, 3.4)], 6, (1.0, .7, 0), '#eed6c0'))
    c.append(torno('#7d4892', [(.25, 3.36), (.25, 3.44), (0, 3.62)], 6, (1.0, .7, 0), base=True))
    modelo('cottage_c', c, door=d, windows=(v, (0, 0, 0)))


def chale_c_fundos(c, v):
    yf = -1.7
    janela(-.55, yf + .02, 1.08, .72, .62, 's', c, v, '#f1e2ff')
    jardineira(c, -.55, yf, .56, .9, ('#fffaf0', '#c79bea', '#ffd75e'))
    m = Malha(63)
    tijolos(m, (.3, yf - .005, 1.25), (1, 0, 0), (0, -1, 0), linhas=(2, 3, 2))
    c.append(m.obj())
    hera(c, [(1.42, .28, .16), (1.46, .56, .15), (1.38, .84, .15), (1.44, 1.1, .13)], yf + .06, 16, '#e3d0ff')
    for x, y, h, r in ((.3, -.2, .3, .17), (.62, -.17, .2, .13), (.06, -.13, .14, .09)):  # cogumelinhos parentes da casa
        c.append(torno('#f2dcc6', [(r * .42, 0), (r * .34, h)], 6, (x, yf + y, 0), '#fff4e6', tampa=False))
        c.append(torno('#9a5fae', [(r * .3, h - .02), (r, h), (r * .95, h + r * .3), (r * .6, h + r * .66), (0, h + r * .8)], 7, (x, yf + y, 0), '#c48fd6'))
        for a in (-150, -90, -30, 60):
            g = math.radians(a)
            c.append(gema('#fff0e0', r * .16, (x + r * .72 * math.cos(g), yf + y + r * .72 * math.sin(g), h + r * .52)))


# ---------- praca e praia ----------
def chafariz():
    c, a = [], []
    pedra, claro = '#b9b4a8', '#dcd7ca'
    c.append(torno('#a9a59a', [(1.42, 0), (1.42, .1), (1.2, .12)], 12, tampa=False, top='#c9c4b6'))
    c.append(torno(pedra, [(1.24, .08), (1.28, .4)], 12, tampa=False, top=claro))
    c.append(torno(claro, [(1.36, .4), (1.38, .47), (1.32, .52), (1.12, .52), (1.08, .47), (1.06, .2)], 12, base=True, tampa=False, top='#efeade'))
    c.append(torno(pedra, [(.3, .2), (.24, .5), (.13, .62), (.12, .9), (.2, .98)], 7, tampa=False, top=claro))
    c.append(torno(claro, [(.12, .92), (.45, 1.0), (.58, 1.14), (.53, 1.17), (.44, 1.1)], 9, tampa=False, top='#efeade'))
    c.append(torno(pedra, [(.09, 1.05), (.07, 1.35), (.12, 1.4)], 6, tampa=False, top=claro))
    c.append(ball(OURO, .1, (0, 0, 1.46), seg=6, rings=5, top='#ffe9a8'))
    a.append(torno(AGUA, [(1.09, .4), (.6, .405), (.2, .41)], 12, tampa=False))
    a.append(torno('#7fdbe4', [(.49, 1.125), (.08, 1.13)], 9, tampa=False))
    # fios de agua caindo da taca
    for i in range(5):
        g = 360 * i / 5 - 90
        fio = [(.5, 1.16), (.66, 1.13), (.74, .95), (.79, .41)]
        L = [(x, -.055, z) for x, z in fio] + [(x, .055, z) for x, z in fio]
        a.append(mover(dupla('#8fe3ea', L, [(j, j + 1, j + 5, j + 4) for j in range(3)], top='#e8fbfd'), (0, 0, 0), g))
    modelo('fountain', c, water=(a, (0, 0, 0)))


def placa():
    seta = lambda s, z: [(s * -.3, z), (s * .27, z), (s * .4, z + .11), (s * .27, z + .22), (s * -.3, z + .22)][::s]
    c = [torno(TRONCO, [(.07, 0), (.055, 1.12)], 6, tampa=False, top='#b8845a'), cupula('#b8845a', .075, .08, (0, 0, 1.1), 6),
         cupula('#7cc65a', .13, .1, (.1, -.06, 0), 5, '#9ada72')]
    c.append(prisma(MADEIRA, seta(1, .78), -.12, -.05, top=MADEIRA2))
    c.append(prisma('#cf9a62', seta(-1, .48), -.115, -.05, top='#e0b27a'))
    ramo(c, -.13, -.14, .89, '#ff9ec2', r=.07)
    c.append(prisma(BRANCO, [(-.06, .53), (.08, .53), (.08, .6), (.11, .6), (.01, .67), (-.09, .6), (-.06, .6)], -.13, -.11, fundo=False))
    for x, z in ((.0, .89), (.13, .89)):
        c.append(gema('#a06f43', .028, (x, -.122, z)))
    modelo('sign', c)


def cerca_branca():
    c = [box('#e9e2d4', (1, .045, .075), (0, .04, z), top=BRANCO) for z in (.18, .42)]
    for i in range(5):
        x = -.4 + .2 * i
        c.append(prisma('#ece6da', [(x - .06, 0), (x + .06, 0), (x + .06, .5), (x + .035, .57), (x, .6), (x - .035, .57), (x - .06, .5)],
                        -.035, .02, top='#ffffff'))
    modelo('fence_white', c)


def guarda_sol():
    c = [torno(METAL, [(.24, 0), (.24, .06), (.06, .12)], 8, top='#d5dfe3'),
         torno(BRANCO, [(.03, .1), (.03, 1.98)], 5, tampa=False), gema(OURO, .06, (0, 0, 2.02))]
    for i in range(8):
        a, b = math.tau * i / 8, math.tau * (i + 1) / 8
        L = []
        for r, z in ((.86, 1.5), (.86, 1.6), (.6, 1.82), (.3, 1.94), (0, 1.98)):
            k = (a + b) / 2
            L += [(r * math.cos(a), r * math.sin(a), z), (r * .97 * math.cos(k), r * .97 * math.sin(k), z - (.05 if r > .8 and z < 1.55 else 0)),
                  (r * math.cos(b), r * math.sin(b), z)] if r else [(0, 0, z)]
        f = [q for j in range(3) for q in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))]
        c.append(dupla(('#f2785f', BRANCO)[i % 2], L, f + [(9, 10, 12), (10, 11, 12)]))
    modelo('parasol', c)


def barril():
    c = [torno('#b07a4a', [(.27, 0), (.33, .2), (.34, .33), (.33, .46), (.27, .66)], 9, tampa=False, top='#cf9a62'),
         torno('#8d6240', [(.27, .66), (.235, .66), (.23, .61)], 9, tampa=False, top='#a8794e'),
         torno('#dba86e', [(.235, .615), (0, .62)], 9)]
    for aro in ([(.293, .1), (.31, .1), (.329, .17), (.31, .172)], [(.32, .47), (.34, .468), (.322, .54), (.3, .54)]):
        c.append(torno('#8a959b', aro, 9, tampa=False, top=METAL))
    c.append(torno('#7d5436', [(.04, 0), (.03, .05)], 5))
    mover(c[-1], (.08, 0, .615))
    modelo('barrel', c)


def caixote():
    c = [box('#c08e58', (.66, .66, .56), (0, 0, .3), top=MADEIRA)]
    for s in (-1, 1):
        for t in (-1, 1):
            c.append(box(MADEIRA2, (.1, .1, .62), (s * .32, t * .32, .31), top='#f2cfa0'))
        for z in (.06, .57):
            c.append(box(MADEIRA2, (.56, .06, .1), (0, s * .335, z), top='#f2cfa0'))
            c.append(box(MADEIRA2, (.06, .56, .1), (s * .335, 0, z), top='#f2cfa0'))
        c.append(box(MADEIRA2, (.62, .04, .08), (0, s * .335, .315), (0, s * 34, 0)))
        c.append(box(MADEIRA2, (.04, .62, .08), (s * .335, 0, .315), (s * 34, 0, 0)))
    for x in (-.14, .14):
        c.append(box('#a8794e', (.02, .56, .01), (x, 0, .581)))
    modelo('crate', c)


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
    # pa', rede e vara: bichos.py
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
    for f in (pedras, concha, casa,
              caixa_venda, correio, poste, cerca, banco, ferramentas,
              farmacia, floricultura, hortifruti, prefeitura, barraca_pesca, barraca_lanches,
              chale_a, chale_b, chale_c, celeiro, chafariz, placa, cerca_branca,
              guarda_sol, barril, caixote):
        f()
    for n in ('house', 'pharmacy', 'florist', 'grocer', 'townhall', 'stall_fish', 'stall_food', 'cottage_a', 'cottage_b',
              'cottage_c', 'celeiro', 'fountain', 'sign', 'barrel', 'crate'):
        enxuga(n)
    export('objetos')
