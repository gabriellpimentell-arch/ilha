import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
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
    for i in range(140):  # espiral uniforme na esfera
        z = 1 - 2 * (i + .5) / 140
        r, a = math.sqrt(1 - z * z), i * 2.39996
        dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    bm = bmesh.new()
    corpo = next(o for o in pecas if o.name.split('.')[0] == 'body')
    bm.from_mesh(corpo.data)
    fora = []
    for f in bm.faces:
        n = f.normal
        olha = [d for d in dirs if d.dot(n) > .03]
        c = [v.co for v in f.verts]
        k = 2 if f.calc_area() < .03 else 5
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
    return o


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


def telhado(c, fora, y0, y1, cor, cor2, cume, esp=.14):
    """Fileiras de telhas sobre o perfil direito `fora` [(x,z)...] ate' a cumeeira (x=0).
    Devolve recuo(i, d): ponto i do perfil afastado d para fora (negativo = para dentro)."""
    norm = [Vector((b[1] - a[1], a[0] - b[0])).normalized() for a, b in zip(fora, fora[1:])]
    vn = [norm[0]] + [(a + b).normalized() for a, b in zip(norm, norm[1:])] + [Vector((0, 1))]

    def recuo(i, d):
        return (fora[i][0] + vn[i].x * d, fora[i][1] + vn[i].y * d)
    for i in range(len(fora) - 1):
        fim = (0, fora[i + 1][1] - esp) if i == len(fora) - 2 else recuo(i + 1, -esp)
        q = [recuo(i, -esp), recuo(i, .05), fora[i + 1], fim]
        k = cor if i % 2 == 0 else cor2
        c.append(prisma(k, q, y0, y1))
        c.append(prisma(k, [(-x, z) for x, z in reversed(q)], y0, y1))
    c.append(box(cume, (.26, y1 - y0 + .06, .12), (0, (y0 + y1) / 2, fora[-1][1])))
    return recuo


def telhas(a, b, n):
    """n fileiras iguais numa agua reta, de a (beiral) ate' b."""
    return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]


def porta(c, x, y, z=0.0, cor=TRONCO, cor2='#b8845a', escura='#7f5638', loja=False, esc=1.0, luz=None):
    """Vao em arco, moldura no corpo `c` e a folha (pecas, pivo na dobradica). (x,y,z) = pe' da porta na parede."""
    perfil = espelha([(.45, .01), (.45, .9), (.36, 1.14), (.17, 1.3)])
    vao = [prisma('#6b4a38', perfil, -.012, .02, top=ESCURO),
           faixa(BRANCO, espelha([(.57, 0), (.57, .93), (.45, 1.23), (.21, 1.41)]),
                 espelha([(.46, 0), (.46, .9), (.37, 1.15), (.175, 1.31)]), -.13, .01)]
    f = [prisma(cor, perfil, -.095, -.025, top=cor2), gema(OURO, .045, (.34, -.125, .6))]
    if loja:  # vidro grande, claro (a luz vem de dentro)
        f += [prisma(escura, espelha([(.3, .42), (.3, .88), (.23, 1.03), (.1, 1.12)]), -.105, -.05),
              prisma(LUZ, espelha([(.24, .48), (.24, .86), (.18, .97), (.08, 1.05)]), -.115, -.05)]
    else:
        f += [disco(escura, .18, -.095, 0, .96, .03, 8), disco(LUZ, .13, -.105, 0, .96, .035, 8)]
        f += [box(escura, (.02, .02, .66), (s * .16, -.096, .38)) for s in (-1, 1)]
    for o in vao + f:
        mover(o, (x, y, z), 0, (esc, 1, esc))
    c += vao
    return f, (x - .45 * esc, y - .06, z)


def base_pedra(c, hx, yf, yb, xp=0.0, vao=.62):
    """Rodape' de pedra com abertura na porta."""
    e, t = '#a9a59a', '#c9c4b6'
    for s in (-1, 1):
        c.append(box(e, (.14, yb - yf + .06, .22), (s * (hx - .03), (yf + yb) / 2, .11), top=t))
        a, b = sorted((xp + s * vao, s * hx))
        c.append(box(e, (b - a, .1, .23), ((a + b) / 2, yf + .01, .115), top=t))


def toldo(c, x0, x1, n, yw, z1, prof, z0, cores, aba=.16):
    """Toldo listrado: sai da parede yw na altura z1, avanca prof e desce ate' z0; aba em ondinhas."""
    w = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * w, x0 + (i + 1) * w
        v = []
        for t, k in ((0, 0), (.5, .38), (1, 1)):
            y, z = yw - prof * t, z1 + (z0 - z1) * k
            v += [(a, y, z), (b, y, z)]
        y = yw - prof
        v += [(a, y, z0), (b, y, z0), (b, y, z0 - aba * .55), (a + w * .82, y, z0 - aba * .88),
              (a + w * .5, y, z0 - aba), (a + w * .18, y, z0 - aba * .88), (a, y, z0 - aba * .55)]
        c.append(dupla(cores[i % len(cores)], v, [(0, 1, 3, 2), (2, 3, 5, 4), (6, 7, 8, 9, 10, 11, 12)]))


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


def vasinho(cor, x, y, z, r=.12, h=.2, top=None):
    return torno(cor, [(r * .72, 0), (r, h)], 6, (x, y, z), top=top)


def topiaria(x, y, h=.62):
    """Arvorezinha redonda no vaso, para ladear as portas."""
    return [vasinho('#c97a58', x, y, 0, .15, .24, '#e09a76'),
            torno(TRONCO, [(.028, .22), (.028, h)], 3, (x, y, 0), tampa=False),
            ball(FOLHA, (.2, .2, .2), (x, y, h + .08), seg=6, rings=5, top='#9ada72')]


def ramo(c, x, y, z, cor, miolo=OURO, r=.1, n=5):
    """Florzinha de vitrine: so' o lado de cima (15 triangulos)."""
    m = Matrix.Translation(Vector((x, y, z))) @ Matrix.Rotation(math.radians(38), 4, 'X')
    v = [(0, 0, 0)]
    for i in range(2 * n):
        a, k = math.pi * i / n - math.pi / 2, r if i % 2 == 0 else r * .66
        v.append((k * math.cos(a), k * math.sin(a), .03 if i % 2 == 0 else .012))
    c.append(poly(cor, [tuple(m @ Vector(p)) for p in v], [(0, 1 + i, 1 + (i + 1) % (2 * n)) for i in range(2 * n)]))
    b = [(r * .38 * math.cos(math.tau * i / 5), r * .38 * math.sin(math.tau * i / 5), .004) for i in range(5)] + [(0, 0, r * .45)]
    c.append(poly(miolo, [tuple(m @ Vector(p)) for p in b], [(i, (i + 1) % 5, 5) for i in range(5)]))


def balde_flores(c, x, y, z, vaso, cor, miolo=OURO):
    c.append(torno(vaso, [(.095, 0), (.13, .22)], 8, (x, y, z), tampa=False, exato=True))
    c.append(meia_fruta(FOLHA, .15, x, y, z + .2, FOLHA2))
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


# ---------- lojas (5 x 4) ----------
def loja_base(c, vidro, fora, parede, telha, telha2, cume, portas, cantos=MADEIRA, yf=-1.45):
    """Corpo comum das lojas de empena na frente. Devolve (porta, pivo)."""
    recuo = telhado(c, fora, yf - .2, 1.95, telha, telha2, cume)
    meia = [(2.2, 0), (2.2, fora[0][1] + .06)]
    meia += [recuo(i, -.07) for i in range(1, len(fora)) if fora[i][0] < 2.15 and fora[i][1] > meia[1][1]]
    c.append(prisma(parede[0], espelha(meia), yf, 1.8, top=parede[1]))
    base_pedra(c, 2.2, yf, 1.8)
    for s in (-1, 1):
        c.append(box(cantos, (.15, .15, 1.95), (s * 2.15, yf + .05, .98)))
        janela(s * 2.2, .3, 1.15, .9, .62, 'l' if s > 0 else 'o', c, vidro)
        janela(s * 1.4, yf, 1.13, 1.0, .72, 's', c, vidro)
    c.append(box('#c9c4b6', (1.3, .5, .1), (0, yf - .25, .05), top='#ded9cb'))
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
    c.append(torno('#cfe3da', [(.17, 2.6), (.17, 3.35)], 6, (1.35, .8, 0)))
    c.append(torno('#3f9482', [(.24, 3.33), (.24, 3.41), (0, 3.56)], 6, (1.35, .8, 0), base=True))
    modelo('pharmacy', c, door=d, windows=(v, (0, 0, 0)))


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
        for z, k in ((.55, .24), (1.02, .26), (1.48, .21)):
            c.append(ball(FOLHA, (k, .1, k), (s * (2.14 + .03 * math.sin(z * 9)), -1.47, z), seg=5, rings=4, top=FOLHA2))
        ramo(c, s * 2.12, -1.58, .95, '#ff9ec2', r=.09)
        ramo(c, s * 2.2, -1.57, 1.38, '#fffaf0', r=.08)
    modelo('florist', c, door=d, windows=(v, (0, 0, 0)))


def hortifruti():
    """Fachada alta e recortada, com telhado reto verde atras."""
    c, v = [], []
    yf = -1.45
    c.append(loft('#f6dfa6', [(2.2, 1.6, .14, 0), (2.2, 1.6, .14, 2.3)], (0, .2, 0), '#fff0c6'))
    c.append(loft('#6aa84f', [(2.4, 1.78, .2, 2.24), (2.4, 1.78, .2, 2.4), (1.9, 1.3, .3, 2.72), (1.2, .7, .3, 2.86)],
                  (0, .22, 0), '#93cc66', base=True))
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
    c.append(box('#c9c4b6', (1.3, .5, .1), (0, yf - .25, .05), top='#ded9cb'))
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
    modelo('grocer', c, door=d, windows=(v, (0, 0, 0)))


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
                         (2.05, .8, .2, 3.36)], (0, .4, 0), azul2, 2, True))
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
            c.append(box(pedra, (.64, .16, .08), (s * x, yf - .04, .83)))
        for y in (.4,):
            janela(s * 3.04, y, 1.36, .44, .9, 'l' if s > 0 else 'o', c, v)
        # canteiros com flores
        c.append(loft('#4f9c49', [(.72, .17, .1, 0), (.74, .19, .1, .34), (.66, .12, .1, .42)], (s * 2.33, -1.72, 0), FOLHA2, 2))
        for i, cor in enumerate(('#ff8a76', '#fffaf0', '#ffd75e', '#ff9ec2')):
            ramo(c, s * 2.33 + (i - 1.5) * .34, -1.8 + .05 * (i % 2), .45, cor, OURO if i != 2 else '#e58a3c', .1)
        # lampioes nas colunas de dentro
        c.append(box(ESCURO, (.15, .15, .04), (s * .78, -1.93, 1.6)))
        v.append(box(LUZ, (.11, .11, .18), (s * .78, -1.93, 1.49)))
    # torre do relogio
    t = (0, -.1, 0)
    c.append(loft('#f4e0bd', [(.78, .78, .12, 2.4), (.74, .74, .12, 4.3)], t, '#fff4dd', 2))
    c.append(loft(pedra, [(.84, .84, .12, 3.2), (.84, .84, .12, 3.3)], t, BRANCO, 2, True))
    c.append(loft(BRANCO, [(.86, .86, .12, 4.24), (.9, .9, .12, 4.38)], t, None, 2, True))
    c.append(loft(azul, [(1.0, 1.0, .16, 4.36), (1.0, 1.0, .16, 4.46), (.6, .6, .16, 4.86), (.3, .3, .12, 5.32), (.03, .03, .03, 5.72)],
                  t, azul2, 2, True))
    c.append(gema(OURO, .09, (0, -.1, 5.76), '#ffe9a8'))
    zr = 3.8
    for g in (0,):  # so' a frente: a camera nunca ve os outros lados de perto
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
    for i, cor in enumerate(cores):
        k = x + (i - (len(cores) - 1) / 2) * w / len(cores)
        c.append(meia_fruta(FOLHA, .11, k, y - .1, z + .06, FOLHA2))
        ramo(c, k, y - .15, z + .19, cor, r=.09)


def lampiao(c, v, x, y, z):
    c.append(box(ESCURO, (.06, .14, .04), (x, y - .05, z + .12)))
    v.append(box(LUZ, (.12, .12, .17), (x, y - .1, z)))
    c.append(box(ESCURO, (.17, .17, .04), (x, y - .1, z + .095)))


def chale_a():
    """Telhado azul bem inclinado, enxaimel de madeira."""
    c, v = [], []
    yf, xp = -1.5, -.5
    fora = [(2.05, 1.5)] + telhas((1.8, 1.72), (0, 3.5), 6)
    r = telhado(c, fora, yf - .22, 1.92, '#5590bd', '#6ba6d0', '#41769e')
    c.append(prisma('#efe3cc', espelha([(1.72, 0), (1.72, 1.6)] + [r(i, -.07) for i in range(2, 8)]), yf, 1.75, top=BRANCO))
    base_pedra(c, 1.72, yf, 1.75, xp)
    for s in (-1, 1):
        c.append(box(TRONCO, (.14, .14, 1.62), (s * 1.67, yf + .05, .81)))
        janela(s * 1.72, .2, 1.0, .8, .6, 'l' if s > 0 else 'o', c, v)
        c.append(box(TRONCO, (.09, .06, .98), (s * .56, yf - .01, 2.18), (0, -s * 32, 0)))
    c.append(box(TRONCO, (3.4, .1, .11), (0, yf - .01, 1.68), top='#b8845a'))
    c.append(box('#c9c4b6', (1.25, .42, .1), (xp, yf - .2, .05), top='#ded9cb'))
    d = porta(c, xp, yf, .1, '#e0a63f', '#f2c25e', '#b8802c')
    janela(.85, yf, 1.05, .74, .62, 's', c, v)
    jardineira(c, .85, yf, .56, .92, ('#ff8a76', '#fffaf0', '#ff8a76'))
    c.append(disco(BRANCO, .27, yf, 0, 2.42, .1, 8))
    v.append(disco(LUZ, .19, yf - .02, 0, 2.42, .1, 8))
    c.append(box(BRANCO, (.035, .1, .38), (0, yf - .035, 2.42)))
    lampiao(c, v, .2, yf, 1.3)
    c.append(box('#b99d86', (.4, .4, 1.0), (1.05, .8, 2.75), top='#d3b9a0'))
    c.append(box('#41769e', (.5, .5, .1), (1.05, .8, 3.27)))
    modelo('cottage_a', c, door=d, windows=(v, (0, 0, 0)))


def chale_b():
    """Cumeeira de lado a lado, telhado mostarda, agua-furtada na frente."""
    c, v = [], []
    yf, xp = -1.45, .5
    k = []
    r = telhado(k, [(1.92, 1.72)] + telhas((1.7, 1.9), (0, 3.1), 5), -2.0, 2.0, '#dd9a3c', '#ebb155', '#bd7c2a')
    k.append(prisma('#dcebd2', espelha([(1.55, 0), (1.55, 1.85)] + [r(i, -.07) for i in range(2, 7)]), -1.75, 1.75, top='#f6fbee'))
    c += [mover(o, (0, .1, 0), 90) for o in k]
    base_pedra(c, 1.75, yf, 1.65, xp)
    for s in (-1, 1):
        c.append(box(BRANCO, (.14, .14, 1.8), (s * 1.7, yf + .05, .9)))
        janela(s * 1.75, .2, 1.05, .8, .62, 'l' if s > 0 else 'o', c, v)
    c.append(box('#c9c4b6', (1.25, .46, .1), (xp, yf - .23, .05), top='#ded9cb'))
    d = porta(c, xp, yf, .1, '#c9604c', '#e2806a', '#9c4436')
    janela(-.85, yf, 1.05, .8, .62, 's', c, v)
    for s in (-1, 1):  # venezianas
        c.append(box('#6fae8a', (.2, .07, .74), (-.85 + s * .6, yf - .02, 1.05), top='#8cc8a2'))
    jardineira(c, -.85, yf, .56, .96, ('#ffd75e', '#ff9ec2', '#ffd75e'))
    lampiao(c, v, 1.3, yf, 1.3)
    # agua-furtada
    c.append(prisma('#dcebd2', [(-.95, 2.1), (.05, 2.1), (.05, 2.62), (-.45, 3.0), (-.95, 2.62)], -1.3, .2, top='#f6fbee'))
    for s in (-1, 1):
        q = [(.68, 2.48), (.68, 2.6), (0, 3.14), (0, 3.0)]
        q = q if s > 0 else [(-x, z) for x, z in reversed(q)]
        c.append(prisma('#dd9a3c', [(x - .45, z) for x, z in q], -1.42, .2, top='#ebb155'))
    c.append(box(BRANCO, (.6, .08, .46), (-.45, -1.3, 2.52)))
    v.append(box(LUZ, (.48, .08, .34), (-.45, -1.315, 2.52)))
    c.append(box(BRANCO, (.04, .08, .34), (-.45, -1.33, 2.52)))
    c.append(box('#b99d86', (.4, .4, .9), (1.2, .55, 3.0), top='#d3b9a0'))
    c.append(box('#bd7c2a', (.5, .5, .1), (1.2, .55, 3.46)))
    modelo('cottage_b', c, door=d, windows=(v, (0, 0, 0)))


def chale_c():
    """Casinha gorducha com chapeu redondo de bolinhas."""
    c, v = [], []
    yf, yc, xp = -1.5, .1, -.5
    c.append(loft('#a9a59a', [(1.72, 1.67, .6, 0), (1.68, 1.63, .6, .2)], (0, yc, 0), '#c9c4b6', 4))
    c.append(loft('#f2dcc6', [(1.65, 1.6, .55, .1), (1.6, 1.55, .55, 1.9)], (0, yc, 0), '#fff4e6', 4))
    chapeu = loft('#9a5fae', [(1.5, 1.45, .6, 1.8), (2.0, 1.95, .95, 1.74), (2.1, 2.02, 1.0, 1.9), (2.02, 1.95, 1.0, 2.2),
                              (1.74, 1.68, 1.0, 2.6), (1.25, 1.2, .9, 2.95), (.65, .62, .55, 3.18), (.18, .18, .18, 3.26)],
                  (0, yc, 0), '#c48fd6', 6)
    c.append(chapeu)
    for x, y, r in ((-.95, -1.35, .3), (.35, -1.2, .36), (1.35, -1.1, .22), (-.2, -.35, .24), (-1.35, -.1, .28), (1.05, -.1, .3),
                    (.2, 1.0, .32), (-1.0, 1.1, .26), (-.35, -1.72, .16)):
        ok, p, n, _ = chapeu.ray_cast(Vector((x, y, 6)), Vector((0, 0, -1)))
        o = torno('#fff0e0', [(r, -.03), (r * .93, .025), (r * .55, .055), (0, .065)], 7)
        o.data.transform(Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        c.append(o)
    c.append(box('#c9c4b6', (1.25, .44, .1), (xp, yf - .2, .05), top='#ded9cb'))
    d = porta(c, xp, yf + .01, .1, '#4f9c8a', '#6fbfaa', '#3a7a6c')
    janela(.7, yf + .02, 1.05, .62, .62, 's', c, v)
    jardineira(c, .7, yf, .56, .8, ('#c79bea', '#fffaf0', '#c79bea'))
    for s in (-1, 1):
        janela(s * 1.63, yc, 1.05, .8, .62, 'l' if s > 0 else 'o', c, v)
    lampiao(c, v, .17, yf, 1.3)
    c.append(torno('#d9b9a0', [(.18, 2.6), (.16, 3.4)], 6, (1.0, .7, 0), '#eed6c0'))
    c.append(torno('#7d4892', [(.25, 3.36), (.25, 3.44), (0, 3.62)], 6, (1.0, .7, 0), base=True))
    modelo('cottage_c', c, door=d, windows=(v, (0, 0, 0)))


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


def palmeira():
    c = []
    verts, faces = [], []
    eixo = [(-.16, 0, .16), (-.15, .3, .13), (-.14, .3, .105), (-.09, .72, .125), (-.09, .72, .095), (-.01, 1.15, .115),
            (-.01, 1.15, .085), (.09, 1.6, .105), (.09, 1.6, .078), (.22, 2.05, .09)]
    n = 9
    for x, z, r in eixo:
        verts += [(x + r * math.cos(math.tau * i / n), r * math.sin(math.tau * i / n), z) for i in range(n)]
    for k in range(len(eixo) - 1):
        faces += [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for i in range(n)]
    c.append(poly('#a8794e', verts, faces, top='#cb9f6e'))
    tx, tz = .22, 2.06
    for i in range(8):
        g, comp, sobe = 45 * i + 12, 1.0 + .1 * (i % 2), .34 - .16 * (i % 2)
        L = []
        for t, larg in ((0, .04), (.25, .17), (.5, .2), (.76, .15), (1, 0)):
            x, z = comp * t, sobe * math.sin(t * 2.3) * 1.2 - .62 * t * t
            L += [(x, -larg, z - larg * .45), (x, 0, z), (x, larg, z - larg * .45)]
        f = [q for j in range(4) for q in ((3 * j, 3 * j + 3, 3 * j + 4, 3 * j + 1), (3 * j + 1, 3 * j + 4, 3 * j + 5, 3 * j + 2))]
        c.append(mover(dupla('#4f9c49' if i % 2 else FOLHA, L, f, top='#8fd06a'), (tx, 0, tz), g))
    for a in (40, 170, 290):
        c.append(ball('#7d5436', .085, (tx + .11 * math.cos(math.radians(a)), .11 * math.sin(math.radians(a)), tz - .07), seg=5, rings=4, top='#a87a52'))
    modelo('palm', c)


def pinheiro():
    c = [torno(TRONCO, [(.17, 0), (.11, .16), (.1, .6)], 6, tampa=False, top='#ac7b52')]
    for r, z, h, a, b in ((.72, .42, .72, '#3f8a56', '#5aa866'), (.58, .88, .66, '#46935b', '#66b56e'),
                          (.43, 1.32, .58, '#4f9c60', '#78c57c'), (.27, 1.72, .5, '#5aa866', '#98d98c')):
        c.append(torno(a, [(r * .55, .06), (r * .96, -.02), (r, .05), (r * .72, h * .42), (r * .34, h * .8), (0, h)], 7, (0, 0, z), b, tampa=False))
    modelo('pine', c)


def vaso_flor():
    c = [torno('#c97a58', [(.2, 0), (.27, .3)], 8, tampa=False, top='#de9470'),
         torno('#de9470', [(.3, .28), (.31, .37), (.25, .37)], 8, base=True, tampa=False, top='#eeb090'),
         cupula(FOLHA, .27, .26, (0, 0, .33), 8, FOLHA2)]
    for x, y, z, cor in ((-.15, -.14, .55, '#ff8a76'), (.13, -.17, .53, '#ffd75e'), (0, -.02, .66, '#ff9ec2'),
                         (.19, .08, .56, '#fffaf0'), (-.17, .1, .57, '#c79bea')):
        ramo(c, x, y, z, cor, OURO if cor != '#ffd75e' else '#e58a3c', .11)
    modelo('flowerpot', c)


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


def flores_novas():
    modelo('flower_pink', [
        haste(-.1, .06, .36), haste(.13, -.07, .23),
        petalas('#ff8fbb', 5, .2, .74, .05, '#fff0a8', (-.1, .05, .38), .06),
        petalas('#ffb5d0', 5, .16, .74, .05, '#fff0a8', (.13, -.08, .25), .05),
        folha(FOLHA, (-.1, .06, 0), .26, .06, 200, 45, top=FOLHA2)])
    modelo('flower_white', [
        haste(-.1, .07, .38), haste(.13, -.07, .24),
        petalas('#fffdf6', 6, .18, .5, -.01, OURO, (-.1, .06, .4), .075),
        petalas('#fff6e6', 6, .15, .5, -.01, OURO, (.13, -.08, .26), .062)])
    c = []
    for x, y, h, e in ((-.12, .05, .2, 1.1), (.12, .03, .15, .95), (.02, -.12, .1, .85)):
        c.append(haste(x, y, h + .04))
        c.append(torno('#8a5cc8', [(0, 0), (.07 * e, .06 * e), (.055 * e, .18 * e), (0, .32 * e)], 4, (x, y, h), '#c9a4f2', smooth=False))
    modelo('flower_purple', c)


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
              caixa_venda, correio, poste, cerca, banco, ferramentas,
              farmacia, floricultura, hortifruti, prefeitura, barraca_pesca, barraca_lanches,
              chale_a, chale_b, chale_c, chafariz, palmeira, pinheiro, vaso_flor, placa, cerca_branca,
              guarda_sol, barril, caixote, flores_novas):
        f()
    for n in ('pharmacy', 'florist', 'grocer', 'townhall', 'stall_fish', 'stall_food', 'cottage_a', 'cottage_b',
              'cottage_c', 'fountain', 'flowerpot', 'sign', 'barrel', 'crate'):
        enxuga(n)
    export('objetos')
