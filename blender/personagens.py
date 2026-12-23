"""Jogador e vizinhos -> assets/personagens.glb (rig e nomes no CLAUDE.md e em docs/contrato-0.3.md).
Frente = -Y, esquerda do personagem = +X, sola em z=0. Alturas em metros.

Como as formas nascem: cada peca e' uma tupla leve (V, N, C, F) de numpy, juntada so' no fim por parte().
  massa(): "argila" feita de formas que se fundem (campo de distancia), reduzida ao numero de triangulos
           pedido e com a normal exata da forma: contorno liso com pouca malha.
  torno()/tubo()/pano(): roupa, cordoes e paineis, com listras de borda nitida.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import bpy, math, Matrix, Vector, group, reset, export, _lin
import numpy as np

lib.suaviza = lambda: None  # aqui as normais ja' saem prontas de parte()

PELE, ESCURO, DESTAQUE = '#f9d3b1', '#4a3a35', '#ffcf5a'
CREME = '#fff1d6'  # "branco" fixo (nao e' cinza: o guarda-roupa nao recolore)
QUADRIL, OMBRO, PESCOCO = 0.16, 0.445, 0.542  # alturas dos pivos
OMBRO_X = 0.130


def cor(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mistura(a, b, t):
    a, b = (cor(x) if isinstance(x, str) else x for x in (a, b))
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


# ---------- pecas (V, N, C, F) ----------

def junta(ps):
    out, base = [[], [], [], []], 0
    for V, N, C, F in ps:
        for l, a in zip(out, (V, N, C, F + base)):
            l.append(a)
        base += len(V)
    return tuple(np.concatenate(l) for l in out)


def move(p, M):
    """Aplica uma Matrix rigida (ou com escala uniforme) a uma peca."""
    M = np.array(M)
    V, N, C, F = p
    N = N @ M[:3, :3].T
    return V @ M[:3, :3].T + M[:3, 3], N / np.linalg.norm(N, axis=1, keepdims=True), C, F


def espelha(p):
    V, N, C, F = p
    k = np.array([-1, 1, 1])
    return V * k, N * k, C, F[:, ::-1]


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def G(eixo, graus):
    return Matrix.Rotation(math.radians(graus), 4, eixo)


def monta(V, faces, cores):
    """Malha com normal suave na forma inteira e cor por face (borda nitida entre cores)."""
    V = np.asarray(V, float)
    tris, tc = [], []
    for f, c in zip(faces, cores):
        for i in range(1, len(f) - 1):
            t = (f[0], f[i], f[i + 1])
            if len({tuple(np.round(V[k], 6)) for k in t}) == 3:
                tris.append(t)
                tc.append(c)
    tris = np.array(tris)
    _, uni = np.unique(np.round(V, 6), axis=0, return_inverse=True)
    uni = uni.ravel()
    fn = np.cross(V[tris[:, 1]] - V[tris[:, 0]], V[tris[:, 2]] - V[tris[:, 0]])
    acc = np.zeros((uni.max() + 1, 3))
    for k in range(3):
        np.add.at(acc, uni[tris[:, k]], fn)
    N = acc[uni]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    idx, ids, cs, F = {}, [], [], []
    for t, c in zip(tris, tc):
        for k in t:
            if (uni[k], c) not in idx:
                idx[uni[k], c] = len(ids)
                ids.append(k)
                cs.append(cor(c))
        F.append([idx[uni[k], c] for k in t])
    return V[ids], N[ids], np.array(cs), np.array(F)


def torno(aneis, cores, seg=20, M=None):
    """Aneis elipticos (z, rx, ry[, cx, cy]) seguidos; raio 0 = ponta. cores: uma, ou uma por trecho.
    Subindo por fora a face olha para fora; um trecho que desce por dentro vira o forro."""
    if isinstance(cores, str):
        cores = [cores] * (len(aneis) - 1)
    a = np.arange(seg) * 2 * math.pi / seg
    V = []
    for an in aneis:
        z, rx, ry, cx, cy = (*an, 0, 0)[:5]
        V.append(np.stack([cx + rx * np.sin(a), cy - ry * np.cos(a), np.full(seg, z)], 1))
    fs, fc = [], []
    for i, c in enumerate(cores):
        for j in range(seg):
            l = (j + 1) % seg
            fs.append((i * seg + j, i * seg + l, i * seg + seg + l, i * seg + seg + j))
            fc.append(c)
    p = monta(np.concatenate(V), fs, fc)
    return move(p, M) if M is not None else p


def curva(pts, n):
    """Catmull-Rom por qualquer numero de colunas."""
    P = np.array(pts, float)
    m = len(P)
    if m == 2:
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for t in np.linspace(0, m - 1, n):
        i = min(int(t), m - 2)
        f = t - i
        a, b, c, d = P[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(out)


def tubo(cores, pts, seg=6, n=8, fechado=False):
    """Cordao por pontos (x, y, z, raio). fechado=True: argola."""
    Q = np.array(pts, float) if fechado else curva(pts, n)
    P, r = Q[:, :3], np.maximum(Q[:, 3], 0)
    m = len(P)
    tg = np.roll(P, -1, 0) - np.roll(P, 1, 0) if fechado else np.gradient(P, axis=0)
    tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    u = np.cross(tg[0], (0.31, 0.2, 0.93) if abs(tg[0][2]) < 0.9 else (1, 0.1, 0))
    V = []
    for i in range(m):
        u = u - tg[i] * u.dot(tg[i])
        u /= np.linalg.norm(u)
        w = np.cross(tg[i], u)
        a = np.arange(seg) * 2 * math.pi / seg
        V.append(P[i] + r[i] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w))
    fs = []
    for i in range(m if fechado else m - 1):
        k = (i + 1) % m
        fs += [(i * seg + j, i * seg + (j + 1) % seg, k * seg + (j + 1) % seg, k * seg + j) for j in range(seg)]
    if not fechado:
        fs += [tuple(reversed(range(seg))), tuple(range((m - 1) * seg, m * seg))]
    return monta(np.concatenate(V), fs, [cores] * len(fs))


def pano(sup, us, vs, cores, borda=0.012):
    """Painel fino: sup(u, v, off) -> ponto. As beiradas entram 'borda' na superficie.
    cores: uma, ou fn(i, j) por quadradinho."""
    nu, nv = len(us), len(vs)
    V, ix = [], {}
    for j in range(-1, nv + 1):
        for i in range(-1, nu + 1):
            dentro = 0 <= i < nu and 0 <= j < nv
            ix[i, j] = len(V)
            V.append(sup(us[min(max(i, 0), nu - 1)], vs[min(max(j, 0), nv - 1)], 0 if dentro else -borda))
    fs, fc = [], []
    for j in range(-1, nv):
        for i in range(-1, nu):
            fs.append((ix[i, j], ix[i + 1, j], ix[i + 1, j + 1], ix[i, j + 1]))
            fc.append(cores if isinstance(cores, str) else cores(min(max(i, 0), nu - 2), min(max(j, 0), nv - 2)))
    return monta(V, fs, fc)


# ---------- argila: campos de distancia f(P[n,3]) -> n ----------

def bola(c, r, M=None):
    """Elipsoide (r = raio ou 3 raios); M gira em torno do centro."""
    c, r = np.array(c, float), np.array([r] * 3 if np.isscalar(r) else r, float)
    R = np.array(M)[:3, :3] if M is not None else None

    def f(P):
        q = P - c
        if R is not None:
            q = q @ R
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
    return f


def gomo(pts):
    """Salsicha que segue os pontos (x, y, z, raio)."""
    Q = np.array(pts, float)

    def f(P):
        d = np.full(len(P), 9.0)
        for a, b in zip(Q[:-1], Q[1:]):
            ab = b[:3] - a[:3]
            t = np.clip((P - a[:3]) @ ab / max(ab @ ab, 1e-12), 0, 1)
            d = np.minimum(d, np.linalg.norm(P - a[:3] - t[:, None] * ab, axis=1) - (a[3] + (b[3] - a[3]) * t))
        return d
    return f


def _smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / max(k, 1e-9)
    return np.minimum(a, b) - h * h * k / 4


def funde(k, *fs):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            d = _smin(d, g(P), k)
        return d
    return f


def recorta(k, a, *bs):
    """So' o que esta' dentro de TODOS."""
    def f(P):
        d = a(P)
        for b in bs:
            d = -_smin(-d, -b(P), k)
        return d
    return f


def tira(k, a, b):
    return recorta(k, a, lambda P: -b(P))


def cresce(f, r):
    return lambda P: f(P) - r


def plano(n, d):
    """Meio espaco: dentro onde n.P < d."""
    n = np.array(n, float)
    return lambda P: P @ n - d


def grad(f, P, e=0.0015):
    g = np.stack([f(P + d) - f(P - d) for d in np.eye(3) * e], 1)
    return g / (2 * e)


def _reduz(V, F, tris, sim):
    me = bpy.data.meshes.new('t')
    me.from_pydata(V.tolist(), [], F.tolist())
    o = bpy.data.objects.new('t', me)
    bpy.context.collection.objects.link(o)
    md = o.modifiers.new('d', 'DECIMATE')
    md.ratio = min(1, tris / (2 * len(F)))
    md.use_symmetry = sim
    md.symmetry_axis = 'X'
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = ev.to_mesh()
    m.calc_loop_triangles()
    V2 = np.array([v.co for v in m.vertices])
    F2 = np.array([t.vertices for t in m.loop_triangles])
    ev.to_mesh_clear()
    bpy.data.objects.remove(o)
    return V2, F2


def massa(c, f, tris, h=0.012, sombra=0.22, dentro=None, pinta=None, sim=False, alcance=0.035):
    """Malha do campo f com ~tris triangulos. dentro: campo que esconde (apaga) o que ficou por baixo.
    sombra: escurece dobras. pinta(P, N) -> cores sRGB."""
    lo, hi, g = np.array([-.7, -.7, -.35]), np.array([.7, .9, 1.7]), 0.04
    ax = [np.arange(a, b, g) for a, b in zip(lo, hi)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    P = P[f(P) < 0.06]
    lo, hi = P.min(0) - 0.05, P.max(0) + 0.05
    ax = [np.arange(a, b, h) for a, b in zip(lo, hi)]
    s = tuple(len(a) for a in ax)
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    D = np.concatenate([f(q) for q in np.array_split(P, max(1, len(P) // 200000))]).reshape(s)
    S = D < 0
    # um vertice por celula cortada (surface nets), depois encosta na forma exata
    q = [S[i:s[0] - 1 + i, j:s[1] - 1 + j, k:s[2] - 1 + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    soma = sum(x.astype(int) for x in q)
    cel = (soma > 0) & (soma < 8)
    ids = np.full(cel.shape, -1)
    ids[cel] = np.arange(cel.sum())
    V = lo + (np.argwhere(cel) + 0.5) * h
    F = []
    for e in range(3):
        u, v = (e + 1) % 3, (e + 2) % 3
        A = np.moveaxis(S, (e, u, v), (0, 1, 2))
        I = np.moveaxis(ids, (e, u, v), (0, 1, 2))
        a, b = A[:-1, 1:-1, 1:-1], A[1:, 1:-1, 1:-1]
        for sai, m in ((True, a & ~b), (False, ~a & b)):
            i, j, k = np.nonzero(m)
            Q = np.stack([I[i, j, k], I[i, j + 1, k], I[i, j + 1, k + 1], I[i, j, k + 1]], 1)
            F.append(Q if sai else Q[:, ::-1])
    F = np.concatenate(F)

    def encosta(V, n):
        for _ in range(n):
            d, gr = f(V), grad(f, V)
            passo = (d / np.maximum((gr * gr).sum(1), 0.05))[:, None] * gr
            t = np.linalg.norm(passo, axis=1, keepdims=True)
            V = V - passo * np.minimum(1, h / np.maximum(t, 1e-9))
        return V

    V = encosta(V, 4)
    if dentro is not None:
        F = F[~(dentro(V) < -0.006)[F].all(1)]
        usa = np.unique(F)
        novo = np.full(len(V), -1)
        novo[usa] = np.arange(len(usa))
        V, F = V[usa], novo[F]
    V, F = _reduz(V, F, tris, sim)
    V = encosta(V, 2)
    N = grad(f, V, 0.004)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    C = pinta(V, N) if pinta else np.tile(cor(c), (len(V), 1))
    if sombra:
        ar = np.clip(f(V + N * alcance) / alcance, 0, 1)
        C = C * (1 - sombra * (1 - ar))[:, None]
    return V, N, C, F


def parte(nome, pecas, pivo=(0, 0, 0), pai=None, uv=None):
    """Junta as pecas numa malha so', com pivo. Coordenadas sempre do MODELO inteiro."""
    V, N, C, F = junta(pecas)
    me = bpy.data.meshes.new(nome)
    me.from_pydata((V - np.array(pivo)).tolist(), [], F.tolist())
    me.validate()
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    lin = np.vectorize(_lin)(np.clip(C, 0, 1))
    at.data.foreach_set('color', np.hstack([lin, np.ones((len(V), 1))]).astype(np.float32).ravel())
    me.color_attributes.active_color = at
    me.materials.append(bpy.data.materials['toon'])
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap')
        for l in me.loops:
            lay.data[l.index].uv = uv[l.vertex_index]
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices(N.tolist())
    o = bpy.data.objects.new(nome, me)
    bpy.context.collection.objects.link(o)
    o.location = Vector(pivo)
    if pai:
        o.parent = pai
        o.location = Vector(pivo) - pai.matrix_world.translation
    bpy.context.view_layer.update()
    return o


# ---------- rosto (adesivos) ----------
# UV: u = 2*vaga + (0..1) e v = 0..1 (de baixo para cima). face.js escolhe o quadro de cada vaga.
VAGA = {'olhoL': 0, 'olhoR': 1, 'boca': 2, 'bochechaL': 3, 'bochechaR': 4}


def frente(f, x, z, off=0.0, y0=-0.6):
    """Ponto da superficie de f visto de frente em (x, z), afastado off pela normal."""
    a, b = y0, 0.0
    ys = np.linspace(a, b, 120)
    d = f(np.stack([np.full(120, x), ys, np.full(120, z)], 1))
    i = int(np.argmax(d < 0)) if (d < 0).any() else 119
    a, b = ys[max(i - 1, 0)], ys[i]
    for _ in range(20):
        m = (a + b) / 2
        a, b = (a, m) if f(np.array([[x, m, z]]))[0] < 0 else (m, b)
    p = np.array([x, b, z])
    g = grad(f, p[None], 0.004)[0]
    return p + g / np.linalg.norm(g) * off, g / np.linalg.norm(g)


def adesivo(f, x, z, meio, vaga, off, n):
    V, N, uv, F = [], [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            p, g = frente(f, x + meio * (2 * i / n - 1), z + meio * (2 * j / n - 1), off)
            V.append(p)
            N.append(g)
            uv.append((2 * VAGA[vaga] + i / n, j / n))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            F += [(a, a + 1, a + n + 2), (a, a + n + 2, a + n + 1)]
    return (np.array(V), np.array(N), np.ones((len(V), 3)), np.array(F)), uv


def rosto(f, olho, boca, bochecha, pivo, pai):
    """olho = (x, z, meio); boca = (campo, z, meio); bochecha = (x, z, meio)."""
    ps = [adesivo(f, s * olho[0], olho[1], olho[2], v, 0.0035, 5) for s, v in ((1, 'olhoL'), (-1, 'olhoR'))]
    ps.append(adesivo(boca[0] or f, 0, boca[1], boca[2], 'boca', 0.0035, 4))
    ps += [adesivo(f, s * bochecha[0], bochecha[1], bochecha[2], v, 0.0025, 3)
           for s, v in ((1, 'bochechaL'), (-1, 'bochechaR'))]
    return parte('face', [p for p, _ in ps], pivo, pai, sum((u for _, u in ps), []))


# ---------- corpo comum ----------

TRONCO = np.array([  # z, rx, ry: barriguinha embaixo, ombro caido
    (0.150, .100, .085), (0.165, .124, .107), (0.200, .139, .121), (0.250, .145, .126), (0.300, .144, .125),
    (0.350, .140, .120), (0.400, .134, .113), (0.440, .125, .104), (0.475, .109, .090), (0.500, .088, .074),
    (0.525, .066, .060), (0.560, .054, .050)])


def an(z, off=0.0, w=1.0, t=0.0):
    """Anel do tronco na altura z, afastado off; w = largura do personagem; t = z real (barra, forro)."""
    return (t or z, np.interp(z, TRONCO[:, 0], TRONCO[:, 1]) * w + off, np.interp(z, TRONCO[:, 0], TRONCO[:, 2]) * w + off)


def no_tronco(off=0.0, w=1.0):
    """Superficie (angulo em graus, z, off) do tronco, para pano()."""
    def s(a, z, o):
        _, rx, ry = an(z, off + o, w)
        a = math.radians(a)
        return (rx * math.sin(a), -ry * math.cos(a), z)
    return s


BRACO = 25  # graus que o braco abre em repouso


def braco_m(w=1.0):
    """Do espaco do braco esquerdo (ombro na origem, mao em -Z) para o modelo."""
    return T(OMBRO_X * w, 0, OMBRO) @ G('Y', -BRACO)


def mao(c, tris=170, comeco=-.150, punho=.029, ombro=0, sombra=.25):
    """Luva: palma com os quatro dedos juntos e o polegar solto, virado para a frente e para dentro.
    ombro > 0: vem junto o braco inteiro, com esse raio no ombro."""
    pulso = gomo([(0, 0, 0, ombro), (0, 0, -.10, (ombro + punho) / 2), (0, 0, -.195, punho)] if ombro else
                 [(0, 0, comeco + .02, punho), (0, 0, -.195, punho)])
    gz = G('Z', 32)
    palma = funde(.030, pulso, bola(gz @ Vector((.002, 0, -.232)), (.045, .031, .050), gz))
    ded = [(-.026, -.002, -.212, .019), (-.050, -.010, -.226, .0185), (-.063, -.014, -.244, .016)]
    f = funde(.010, palma, gomo([(*(gz @ Vector(d[:3])), d[3]) for d in ded]))
    return massa(c, f, tris, .008, sombra, bola((0, 0, comeco + .04), .046) if not ombro else None, alcance=.02)


def manga(c, r0, r1, fim, barra=None, tam=.018, seg=12, forro=None):
    """Manga com ombro redondo e barra com espessura. fim = z da ponta (negativo)."""
    b = barra or c
    e = .006
    an_ = [(fim + .03, r1 - .010, r1 - .010), (fim, r1 - .008, r1 - .008), (fim - .001, r1 + e * .6, r1 + e * .6),
           (fim + tam, r1 + e * .6, r1 + e * .6), (fim + tam + .002, r1, r1)]
    cs = [forro or b, b, b, b]
    meio = (fim + tam) * .45
    an_ += [(meio, r1 + (r0 - r1) * .62, r1 + (r0 - r1) * .62), (0, r0, r0)]
    an_ += [(r0 * math.sin(t), r0 * math.cos(t), r0 * math.cos(t)) for t in (.5, 1.0)] + [(r0, 0, 0)]
    return torno(an_, cs + [c] * 5, seg)


def bracos(ps, corpo, w=1.0, nomes=('armL', 'armR'), no_mao=True):
    """ps: pecas do braco ESQUERDO no espaco do braco; o direito espelha."""
    p = move(junta(ps), braco_m(w))
    out = []
    for s, nome in zip((1, -1), nomes):
        a = parte(nome, [p if s > 0 else espelha(p)], (s * OMBRO_X * w, 0, OMBRO), corpo if not isinstance(corpo, list) else corpo[s < 0])
        if no_mao:
            m = braco_m(w) @ Vector((0, 0, -.225))
            group('hand' + 'LR'[s < 0], (s * m.x, m.y - .004, m.z), a)
        out.append(a)
    return out


PERNA_X = 0.074


def tenis(c, sola=CREME, bico=CREME, cordao=CREME):
    """Tenis: sola grossa, biqueira, lingua e cadarco."""
    x, k = 0, -.024
    ps = [torno([(0, 0, 0, x, k), (0, .046, .074, x, k), (.005, .056, .086, x, k), (.021, .056, .086, x, k), (.026, .050, .080, x, k)],
                sola, 16)]
    corpo = funde(.03, bola((x, -.050, .034), (.050, .058, .036)), bola((x, .012, .046), (.047, .050, .040)),
                  gomo([(x, .010, .060, .040), (x, .010, .078, .038)]))
    corpo = recorta(.008, corpo, plano((0, 0, -1), -.020), plano((0, -.25, .97), .092))
    ps.append(massa(c, corpo, 150, .008, .2, alcance=.02))
    if bico:
        ps.append(massa(bico, recorta(.004, cresce(corpo, .0035), bola((x, -.112, .024), (.060, .044, .034))), 44, .007, 0, corpo))
    lingua = funde(.01, bola((x, -.034, .088), (.022, .011, .022), G('X', 24)))
    ps.append(massa(cordao, lingua, 28, .006, 0))
    for y, z in ((-.057, .0745), (-.040, .0850)):
        ps.append(tubo(cordao, [(x - .024, y + .004, z - .008, .0045), (x, y - .002, z + .002, .0055), (x + .024, y + .004, z - .008, .0045)], 4, 3))
    return ps


def bota(c, sola='#5b463c', alto=.105, dobra=None):
    k = -.022
    ps = [torno([(0, 0, 0, 0, k), (0, .048, .076, 0, k), (.004, .056, .086, 0, k), (.018, .056, .086, 0, k), (.022, .050, .080, 0, k)], sola, 16)]
    f = funde(.03, bola((0, -.050, .036), (.051, .056, .036)), gomo([(0, .008, .045, .047), (0, .006, alto, .045)]))
    f = recorta(.006, f, plano((0, 0, -1), -.016), plano((0, 0, 1), alto))
    ps.append(massa(c, f, 170, .009, .2, alcance=.02))
    if dobra:
        ps.append(torno([(alto - .014, .044, .044, 0, .006), (alto - .012, .052, .052, 0, .006), (alto + .004, .053, .053, 0, .006), (alto + .006, .040, .040, 0, .006)], dobra, 16))
    return ps


def pata(c, almofada=None, tam=1.0):
    """Pe' de bicho: gordinho, com dois risquinhos de dedo."""
    f = funde(.03, bola((0, -.034, .034), (.056 * tam, .072 * tam, .038)), gomo([(0, .008, .045, .043), (0, .004, .120, .044)]))
    f = recorta(.010, f, plano((0, 0, -1), 0))
    ps = [massa(c, f, 190, .009, .2, alcance=.02)]
    if almofada:
        for x in (-.018, .018):
            p, q = frente(f, x, .044, .0005), frente(f, x, .026, .0005)
            ps.append(tubo(almofada, [(*p[0], .0022), (*q[0], .0034), (*frente(f, x, .014, 0)[0], .002)], 4, 3))
    return ps


def pernas(ps, raiz, nomes=('legL', 'legR')):
    p = junta(ps)
    out = []
    for i, (s, nome) in enumerate(zip((1, -1), nomes)):
        q = move(p if s > 0 else espelha(p), T(s * PERNA_X, 0, 0))
        out.append(parte(nome, [q], (s * PERNA_X, 0, QUADRIL), raiz if not isinstance(raiz, list) else raiz[i]))
    return out


def cano(c, z0, r0, r1=.062, barra=None, z1=.215, seg=14):
    """Perna de calca com barra dobrada, centrada em x=0."""
    b = barra or c
    return torno([(z0 + .03, r0 - .010, r0 - .010), (z0, r0 - .008, r0 - .008), (z0 - .001, r0 + .005, r0 + .005), (z0 + .018, r0 + .005, r0 + .005),
                  (z0 + .021, r0, r0), ((z0 + z1) / 2, (r0 + r1) / 2, (r0 + r1) / 2), (z1, r1 * .92, r1 * .92)],
                 [b] * 4 + [c] * 2, seg)


def quadril(c, off=0.006, w=1.0, topo=.255):
    return torno([(.146, 0, 0), (.148, .060 * w, .050 * w), an(.155, off - .004, w), an(.172, off, w), an(.200, off, w), an(topo, off, w)], c, 20)


# ---------- cabeca ----------

H = np.array([0, 0, .80])  # centro da cabeca, referencia de angulos


def direcao(az, el):
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])


def na_cabeca(f, az, el, off=0.0, c=H):
    """Ponto a off da superficie: az 0 = frente, 90 = esquerda (+X), 180 = costas; el = altura em graus."""
    d = direcao(az, el)
    a, b = 0.0, 0.7
    for _ in range(26):
        m = (a + b) / 2
        a, b = (m, b) if f((c + d * m)[None])[0] < off else (a, m)
    return c + d * a


def mecha(f, pts, n=8, c=H):
    """Mecha grossa colada na cabeca f, por pontos (az, el, off do centro, raio)."""
    Q = curva(pts, n)
    return gomo([(*na_cabeca(f, a, e, o, c), max(r, .011)) for a, e, o, r in Q])


def calota(f, off, linha, k=.022, c=H, borda=0):
    """Couro do cabelo: a cabeca inchada em off, so' acima da linha [(az, el), ...] (az crescente, 0..360)."""
    L = np.array(sorted(linha), float)
    L = np.vstack([L[-1] - (360, 0), L, L[0] + (360, 0)])

    def acima(P):
        q = P - c
        az = np.degrees(np.arctan2(q[:, 0], -q[:, 1])) % 360
        el = np.degrees(np.arcsin(q[:, 2] / np.maximum(np.linalg.norm(q, axis=1), 1e-6)))
        return np.radians(np.interp(az, L[:, 0], L[:, 1]) - el) * .27
    return recorta(k, cresce(f, off), acima)


def simetrica(pts):
    """Linha do cabelo dada so' de 0 a 180."""
    return [*pts, *[(360 - a, e) for a, e in pts if 0 < a < 180]]


# ---------- jogador ----------
# Pecas trocaveis (guarda-roupa): nos "hair_<estilo>", "top_<estilo>" e "bottom_<estilo>", filhos das
# partes do rig com o mesmo pivo. Pintadas em CINZA: o jogo troca o cinza pela cor escolhida
# (0,8 = a cor; abaixo escurece; acima clareia ate' o branco). Cores nao cinzas ficam como estao.
G_COR, G_SOMBRA, G_FUNDO, G_CLARO, G_MEIO = '#cccccc', '#adadad', '#8c8c8c', '#f4f4f4', '#dedede'
FITA = '#e2705a'
PADRAO = {'hair_topete', 'top_listrada', 'bottom_bermuda'}  # visual inicial (contado no orcamento)
PIV_CAB, PIV_CORPO = (0, 0, PESCOCO), (0, 0, QUADRIL)


def cabeca_jogador():
    """Redonda e fofa: cranio largo, bochechas cheias, queixo suave."""
    cranio = bola((0, .004, .822), (.272, .254, .252))
    bochecha = funde(.05, bola((.128, -.062, .706), (.142, .150, .138)), bola((-.128, -.062, .706), (.142, .150, .138)))
    queixo = bola((0, -.060, .655), (.130, .130, .110))
    return funde(.09, cranio, bochecha, queixo)


def pinta_cabelo(P, N):
    """Raiz mais escura embaixo, brilho suave no alto."""
    g = .70 + .11 * np.clip((P[:, 2] - .72) / .28, 0, 1) + .045 * np.exp(-((N[:, 2] - .72) / .16) ** 2)
    return np.repeat(g[:, None], 3, 1)


def cabelos(f, cab):
    LINHA = simetrica([(0, 40), (30, 36), (55, 22), (72, 6), (84, -6), (100, -16), (125, -30), (150, -36), (180, -38)])
    BAIXA = simetrica([(0, 40), (30, 36), (55, 20), (70, 0), (80, -20), (100, -30), (140, -38), (180, -40)])
    M = lambda *pts, n=7: mecha(f, pts, n)
    nuca = [M((a, -8, .012, .040), (a, -28, .012, .038), (a + d, -45, .012, .010)) for a, d in
            ((112, -6), (135, -4), (158, -3), (180, 5), (202, 3), (225, 4), (248, 6))]

    def faz(nome, fs, tris, extra=(), k=.012, sombra=.42):
        f_ = funde(k, *fs)
        p = [massa(G_COR, f_, tris, .009, sombra, cresce(f, -.004), pinta_cabelo, alcance=.03)]
        parte('hair_' + nome, p + list(extra), PIV_CAB, cab)

    def costeleta(e=-14, r=.026):
        return [M((s * 66, 24, .014, .036), (s * 73, 6, .016, r), (s * 76, e, .010, .008)) for s in (1, -1)]

    # franja jogada para o lado direito dele; serve a varios penteados
    lado = [M((38, 62, .016, .050), (30, 40, .020, .050), (8, 27, .020, .036), (-10, 22, .012, .008)),
            M((44, 58, .014, .048), (46, 36, .018, .044), (34, 21, .018, .030), (20, 14, .010, .007)),
            M((50, 46, .012, .044), (60, 26, .016, .038), (58, 10, .014, .024), (52, 2, .008, .006)),
            M((20, 70, .014, .050), (-8, 48, .020, .050), (-32, 31, .018, .038), (-46, 21, .010, .008)),
            M((0, 74, .012, .048), (-36, 50, .018, .048), (-56, 28, .016, .036), (-64, 12, .008, .008))]
    reta = [M((a * .8, 66, .012, .044), (a, 40, .018, .040), (a * 1.02, 24, .018, .032), (a * 1.02, t, .012, .014))
            for a, t in ((-54, 7), (-36, 11), (-18, 13), (0, 14), (18, 13), (36, 11), (54, 7))]

    # 1. topete: franja curta e tres mechas grossas subindo do redemoinho
    tuf = [gomo(curva([(.02, -.10, 1.03, .070), (-.01, -.175, 1.085, .062), (-.075, -.200, 1.120, .040), (-.130, -.180, 1.118, .013)], 8)),
           gomo(curva([(.06, -.06, 1.04, .065), (.070, -.135, 1.105, .054), (.030, -.165, 1.155, .034), (-.030, -.160, 1.168, .013)], 8)),
           gomo(curva([(.05, .03, 1.05, .060), (.070, -.02, 1.112, .044), (.060, -.040, 1.160, .024), (.020, -.050, 1.180, .013)], 7)),
           gomo(curva([(-.02, .09, 1.04, .055), (-.030, .125, 1.085, .036), (-.055, .165, 1.105, .013)], 6))]
    cur = [M((26, 58, .014, .050), (34, 38, .018, .046), (26, 25, .018, .032), (12, 19, .010, .007)),
           M((46, 50, .012, .046), (52, 32, .016, .040), (48, 17, .014, .026), (38, 9, .008, .006)),
           M((-8, 60, .014, .050), (-14, 40, .020, .046), (-26, 28, .018, .032), (-38, 21, .010, .007)),
           M((-34, 56, .012, .046), (-46, 34, .016, .042), (-56, 18, .014, .026), (-62, 8, .008, .006))]
    faz('topete', [calota(f, .026, LINHA), *cur, *tuf, *nuca, *costeleta()], 880)

    # 2. curtinho: tigela macia com franja de lado
    faz('curto', [calota(f, .030, LINHA), *lado, *nuca, *costeleta(-18, .030)], 1100)

    # 3. rabo de cavalo
    rabo = [gomo(curva([(0, .235, .955, .045), (0, .330, .960, .070), (.010, .395, .880, .080), (.015, .405, .770, .070),
                        (.005, .385, .670, .045), (-.015, .350, .600, .013)], 12)),
            gomo(curva([(0, .300, .960, .050), (.050, .385, .900, .052), (.062, .400, .790, .046), (.050, .390, .700, .013)], 8)),
            gomo(curva([(0, .300, .960, .050), (-.045, .385, .890, .052), (-.050, .405, .770, .046), (-.055, .390, .660, .013)], 8))]
    argola = lambda c, r, e, M_: tubo(FITA, [(*(M_ @ Vector((r * math.cos(t), r * math.sin(t), 0))), e) for t in np.arange(12) * math.pi / 6], 6, 0, True)
    faz('rabo', [calota(f, .026, LINHA), *lado, *costeleta(-26, .026), *rabo], 1250,
        [argola(FITA, .044, .015, T(0, .262, .958) @ G('X', 82))])

    # 4. coque
    esp = [(.078 * math.sin(t) * (1 - t / 22), .055 + .078 * math.cos(t) * (1 - t / 22), 1.120 + t * .0085, .042 - t * .0012) for t in np.arange(0, 11, .55)]
    faz('coque', [calota(f, .026, LINHA), *lado, *costeleta(-20, .024), bola((0, .055, 1.135), (.085, .085, .070)), gomo(esp)], 1250,
        [argola(FITA, .070, .016, T(0, .050, 1.080) @ G('X', -8))], .010)

    # 5. chiquinhas
    chi = []
    for s in (1, -1):
        q = [[(.265, .040, .930, .040), (.335, .050, .925, .062), (.390, .045, .850, .074), (.395, .030, .750, .060), (.370, .010, .665, .006)],
             [(.310, .040, .930, .040), (.350, .085, .890, .050), (.375, .100, .800, .046), (.365, .100, .710, .006)]]
        chi += [gomo(curva([(s * x, y, z, r) for x, y, z, r in l], 9)) for l in q]
    faz('chiquinhas', [calota(f, .026, BAIXA), *reta, *chi], 1300,
        [argola(FITA, .040, .014, T(s * .285, .043, .930) @ G('Y', 90)) for s in (1, -1)])

    # 6. cacheado: nuvem de cachos
    ca, n = [], 74
    for i in range(n):
        el = math.degrees(math.asin(1 - 1.62 * (i + .5) / n))
        az = (i * 137.508) % 360
        d = min(az, 360 - az)
        lim = 24 if d < 42 else 24 - (d - 42) * 1.05 if d < 80 else -16 - (d - 80) * .32
        if el < lim:
            continue
        r = .054 + .010 * math.sin(i * 2.4)
        ca.append(bola(na_cabeca(f, az, el, .034), r))
    ca += [bola(na_cabeca(f, a, e, .022), .042) for a, e in ((-48, 20), (-26, 25), (-4, 27), (18, 25), (40, 21), (62, 8), (-66, 7))]
    faz('cacheado', [calota(f, .030, LINHA), *ca], 1500, k=.010, sombra=.5)

    # 7. longo: cortina atras ate' o meio das costas e duas mechas na frente
    lon = []
    for x, z, y in ((-.185, .47, .120), (-.110, .42, .185), (0, .40, .210), (.110, .42, .185), (.185, .47, .120)):
        lon.append(gomo(curva([(x * 1.05, y * .95, .84, .075), (x * 1.12, y * 1.18, .68, .078), (x * 1.02, y * 1.15, .55, .066), (x * .9, y * 1.02, z, .010)], 9)))
    for s in (1, -1):
        lon.append(gomo(curva([(s * .235, -.020, .90, .045), (s * .285, -.045, .78, .042), (s * .285, -.060, .64, .036), (s * .245, -.075, .52, .013)], 9)))
        lon.append(gomo(curva([(s * .245, .050, .88, .060), (s * .285, .060, .72, .058), (s * .255, .070, .56, .046), (s * .215, .060, .47, .013)], 9)))
    faz('longo', [calota(f, .028, BAIXA), *lado, *lon], 1500)

    # 8. franjinha: chanel com franja reta
    cha = []
    for a in range(76, 290, 21):
        cha.append(M((a, 40, .012, .050), (a, 5, .026, .054), (a, -22, .030, .052), (a, -40 if 90 < a < 270 else -32, .012, .022)))
    faz('franjinha', [calota(f, .028, BAIXA), *reta, *cha], 1400)

    # 9. tranca caindo na frente do ombro
    tr = [gomo(curva([(.10, .235, .74, .050), (.215, .190, .625, .050), (.262, .060, .560, .046)], 7))]
    tr += [bola((.268 - .006 * i + (.014 if i % 2 else -.014), -.010 - .026 * i, .540 - .030 * i), (.040 - .002 * i, .040 - .002 * i, .034)) for i in range(5)]
    tr.append(gomo([(.240, -.135, .378, .022), (.236, -.142, .350, .026), (.230, -.150, .318, .005)]))
    faz('tranca', [calota(f, .026, BAIXA), *lado, *tr], 1400, [argola(FITA, .020, .011, T(.241, -.130, .388) @ G('X', -14))], .009, .5)

    # 10. espetado
    es = [M((20, 60, .014, .048), (22, 38, .020, .040), (10, 22, .020, .006)), M((44, 56, .014, .046), (48, 32, .018, .036), (40, 14, .016, .006)),
          M((-6, 60, .014, .048), (-12, 40, .020, .040), (-24, 22, .020, .006)), M((-34, 56, .014, .046), (-42, 32, .018, .036), (-52, 14, .016, .006))]
    for az, el, L in ((0, 66, .13), (60, 60, .13), (-60, 60, .13), (120, 58, .15), (-120, 58, .15), (180, 58, .15), (90, 26, .12), (-90, 26, .12),
                      (130, 22, .15), (-130, 22, .15), (180, 24, .16), (154, -8, .11), (-154, -8, .11), (108, -6, .09), (-108, -6, .09), (0, 89, .15)):
        a, b = na_cabeca(f, az, el, -.01), na_cabeca(f, az, el, .02)
        ponta = na_cabeca(f, az, el, L) + np.array([0, .02, .045])
        es.append(gomo([(*a, .076), (*b, .066), (*ponta, .005)]))
    faz('espetado', [calota(f, .026, LINHA), *es, *costeleta(-10)], 1350, k=.016)

    # 11. moicano: lados raspados e crista
    raspa = massa(G_COR, calota(f, .009, LINHA, .012), 420, .012, 0, cresce(f, -.004), lambda P, N: np.full((len(P), 3), .60))
    cr = []
    for i, (a, e, L) in enumerate(((0, 34, .075), (0, 52, .130), (0, 72, .165), (180, 86, .180), (180, 64, .175), (180, 42, .155), (180, 20, .125), (180, -2, .090), (180, -22, .055))):
        b = na_cabeca(f, a, e, -.01)
        t = na_cabeca(f, a, e, L)
        cr.append(gomo([(*b, .062), (*((b + t) / 2 + np.array([0, .004, .004])), .052), (*(t + np.array([.008 * (-1) ** i, .022, .018])), .012)]))
    p = massa(G_COR, funde(.014, *cr), 800, .009, .42, cresce(f, -.004), pinta_cabelo, alcance=.03)
    parte('hair_moicano', [raspa, p], PIV_CAB, cab)


def corpo_blusa(cores, off=.010, z0=.218, w=1.0, barra=None, gola=None, seg=22, topo=.545, abre=0.0):
    """Tronco vestido. cores: [(ate_z, cor), ...] de baixo para cima. gola = cor do anel do pescoco."""
    b = barra or cores[0][1]
    e = .005 if barra else .002
    o = off + abre
    ans = [an(.235, off - .014, w), an(z0, o - .010, w, z0), an(z0, o + e, w, z0 - .002), an(z0 + .018, o + e, w), an(z0 + .021, o, w)]
    cs = [G_FUNDO if len(set(np.round(cor(b), 3))) == 1 else b] + [b] * 3
    zs = sorted({z for z in (.30, .36, .41, .445, .475, .502, .525, topo) if z <= topo and z > z0 + .03} | {z for z, _ in cores if z0 + .03 < z < topo})
    for z in zs:
        cs.append(next(c for lim, c in cores if z <= lim + 1e-6))
        ans.append(an(z, off + abre * max(0, 1 - (z - z0) / .10), w))
    ps = [torno(ans, cs, seg)]
    if gola:
        ps.append(torno([an(topo - .022, off - .004, w), an(topo - .018, off + .008, w), an(topo - .004, off + .008, w), an(topo, off - .010, w, topo + .002)], gola, seg))
    return ps


def botao(sup, a, z, c, r=.0085, off=.002):
    p = np.array(sup(a, z, off))
    q = np.array(sup(a, z, off + .01))
    n = (q - p) / np.linalg.norm(q - p)
    rot = Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return torno([(-.004, r, r), (.002, r, r), (.004, r * .7, r * .7), (.0045, 0, 0)], c, 8, T(*p) @ rot)


def jogador():
    raiz = group('player')
    corpo = parte('body', [torno([(.500, .050, .046), (.600, .050, .046)], PELE, 14)], PIV_CORPO, raiz)

    f = cabeca_jogador()
    nariz = bola((0, -.246, .730), (.021, .022, .017))
    orelhas = []
    for s in (1, -1):
        fora = bola((s * .278, .012, .762), (.030, .042, .056), G('Y', s * 12) @ G('Z', s * -18))
        orelhas.append(tira(.012, fora, bola((s * .300, -.020, .764), (.016, .024, .034))))
    tudo = funde(.018, funde(.022, f, nariz), *orelhas)

    # o que TODO cabelo cobre nao precisa de malha
    escondida = simetrica([(0, 56), (40, 52), (70, 30), (90, 18), (125, -8), (180, -14)])

    def pinta(P, N):
        C = np.tile(cor(PELE), (len(P), 1))
        n = np.exp(-(((P - (0, -.285, .728)) / (.030, .030, .024)) ** 2).sum(1))
        o = np.clip((np.abs(P[:, 0]) - .268) / .02, 0, 1) * np.clip((-P[:, 1] + .02) / .03, 0, 1)
        return C + (cor('#f2a48c') - C) * (.40 * n + .35 * o)[:, None]
    cab = parte('head', [massa(PELE, tudo, 700, .0115, .16, calota(f, .06, escondida, .002), pinta, True)], PIV_CAB, corpo)
    rosto(f, (.108, .775, .100), (None, .672, .052), (.182, .690, .050), PIV_CAB, cab)
    cabelos(f, cab)

    bra = bracos([mao(PELE, 210, ombro=.036)], corpo)
    per = pernas([torno([(.060, .036, .036, 0, .006), (.110, .039, .039), (.200, .046, .046)], PELE, 14), *tenis('#e0644f')], raiz)

    # ----- blusas -----
    def blusa(nome, ps, mangas=None):
        parte('top_' + nome, ps, PIV_CORPO, corpo)
        if mangas:
            bracos(mangas, bra, 1, ('top_' + nome,) * 2, False)

    curta = lambda c=G_COR, b=None: manga(c, .048, .054, -.092, b)
    longa = lambda c=G_COR, b=G_SOMBRA, r=.0: manga(c, .048 + r, .040 + r, -.172, b, .024)
    s0, L = no_tronco(.010), lambda a, b, n: np.linspace(a, b, n)

    blusa('listrada', corpo_blusa([(.280, G_COR), (.312, G_CLARO), (.350, G_COR), (.382, G_CLARO), (.6, G_COR)], barra=G_COR, gola=G_SOMBRA), [curta(G_COR, G_CLARO)])
    blusa('manga', corpo_blusa([(.6, G_COR)], barra=G_SOMBRA, gola=G_CLARO)
          + [massa(G_CLARO, funde(.004, *[bola(np.array(no_tronco(.010)(a, z, 0)), (r, .008, r)) for a, z, r in ((-5, .375, .020), (5, .375, .020), (0, .362, .020))]), 90, .006, 0, bola((0, 0, .37), (.10, .10, .2)))],
          [longa()])

    # regata: cavas abertas e alcas
    reg = corpo_blusa([(.405, G_COR), (.6, PELE)], barra=G_CLARO)
    frente_ = pano(no_tronco(.012), L(-42, 42, 9), L(.395, .470, 5), G_COR, .006)
    costas = pano(no_tronco(.012), L(138, 222, 9), L(.395, .470, 5), G_COR, .006)
    alcas = [pano(no_tronco(.014), L(a - 11, a + 11, 4), L(.455, .545, 6), G_CLARO, .006) for a in (31, -31, 149, 211)]
    debrum = [pano(no_tronco(.015), L(a - 42, a + 42, 9), L(.462, .474, 2), G_CLARO, .006) for a in (0, 180)]
    blusa('regata', reg + [frente_, costas] + alcas + debrum)

    # moletom: folgado, capuz, bolso e cordoes
    mol = corpo_blusa([(.6, G_COR)], .020, .212, barra=G_SOMBRA, topo=.520)
    capuz = tira(.012, bola((0, .075, .530), (.150, .105, .062)), bola((0, -.020, .575), (.115, .110, .075)))
    mol.append(massa(G_COR, funde(.02, capuz, gomo([(math.sin(a) * .105, -.018 - math.cos(a) * .080, .508 + .012 * abs(math.sin(a)), .021) for a in np.linspace(-1.9, 1.9, 9)])), 380, .010, .35))
    mol.append(pano(no_tronco(.026), L(-34, 34, 8), L(.232, .312, 5), G_SOMBRA))
    mol += [tubo(G_CLARO, [(s * .034, -.112, .498, .006), (s * .040, -.138, .462, .006), (s * .042, -.152, .425, .006)], 6, 5) for s in (1, -1)]
    mol += [torno([(-.012, 0, 0), (-.010, .009, .009), (.008, .008, .008), (.010, 0, 0)], G_CLARO, 7, T(s * .042, -.154, .420)) for s in (1, -1)]
    blusa('moletom', mol, [longa(G_COR, G_SOMBRA, .008)])

    # jardineira: camiseta clara listrada por baixo, peitilho e alcas na cor
    jar = corpo_blusa([(.285, G_COR), (.6, G_CLARO)], .012, .215, barra=G_COR, gola=G_MEIO)
    jar.append(pano(no_tronco(.018), L(-46, 46, 9), L(.275, .425, 6), G_COR))
    jar.append(pano(no_tronco(.025), L(-22, 22, 6), L(.315, .378, 4), G_SOMBRA))
    jar.append(pano(no_tronco(.018), L(150, 210, 7), L(.275, .380, 4), G_COR))
    for s in (1, -1):
        jar.append(pano(no_tronco(.020), L(s * 33 - 8, s * 33 + 8, 3), L(.400, .530, 7), G_COR))
        jar.append(pano(no_tronco(.020), L(180 + s * 22 - 8, 180 + s * 22 + 8, 3), L(.360, .530, 7), G_COR))
        jar.append(botao(no_tronco(.024), s * 33, .408, DESTAQUE, .011))
    blusa('jardineira', jar, [curta(G_CLARO, G_MEIO)])

    # colete aberto sobre camiseta clara
    col = corpo_blusa([(.6, G_CLARO)], .008, .222, gola=G_MEIO)
    abre = lambda z: 20 + 26 * max(0, (z - .36) / .16)
    sc = no_tronco(.018)
    col.append(pano(lambda u, z, o: sc(abre(z) + (360 - 2 * abre(z)) * u, z, o), L(0, 1, 27), L(.226, .505, 9), G_COR))
    for s in (1, -1):
        col.append(pano(lambda u, z, o: sc(s * abre(z) + s * u, z, o + .004) if s > 0 else sc(s * abre(z) - (9 - u), z, o + .004), L(0, 9, 3), L(.226, .505, 9), G_SOMBRA))
        col.append(pano(no_tronco(.024), L(s * 50 - 15, s * 50 + 15, 4), L(.250, .300, 3), G_SOMBRA))
        col.append(botao(no_tronco(.024), s * 25, .345, DESTAQUE, .009))
    blusa('colete', col, [curta(G_CLARO, G_MEIO)])

    # social: colarinho, abotoadura e gravatinha
    so = corpo_blusa([(.6, G_COR)], .010, .218)
    so.append(pano(no_tronco(.014), L(-7, 7, 3), L(.222, .500, 8), G_CLARO))
    so += [botao(no_tronco(.015), 0, z, ESCURO, .0065) for z in (.245, .295, .345)]
    sg = no_tronco(.018)
    for s in (1, -1):
        so.append(pano(lambda u, v, o: sg(s * (4 + u * 100), .505 + .032 * v - .040 * max(0, 1 - u * 3.2) * (1 - v), o + .010 * (1 - v)), L(0, 1, 9) if s > 0 else L(1, 0, 9), L(0, 1, 3), G_CLARO))
    so.append(pano(lambda u, z, o: no_tronco(.024)(u * np.interp(z, [.375, .395, .480], [2, 10, 5]), z, o), L(-1, 1, 5), L(.375, .485, 6), FITA))
    so.append(massa(FITA, bola((0, -.092, .490), (.017, .014, .015)), 50, .006, 0))
    so.append(pano(no_tronco(.015), L(28, 56, 4), L(.375, .425, 3), G_MEIO))
    blusa('social', so, [longa(G_COR, G_CLARO)])

    # vestido: cintura marcada e saia rodada com babado
    ve = [torno([an(.30, .004), an(.310, .010), an(.345, .008), an(.39, .010), an(.42, .010), an(.445, .010), an(.470, .010), an(.495, .010), an(.518, .010), an(.545, .010)], G_COR, 28)]
    ve.append(torno([an(.306, .008), an(.308, .018), an(.330, .018), an(.332, .008)], G_CLARO, 28))
    ve.append(torno([an(.17, .010, 1, .200), (.128, .190, .170), (.118, .218, .196), (.115, .224, .202), (.121, .227, .205), (.140, .222, .200), (.143, .216, .194), (.18, .203, .180), (.22, .188, .164), (.265, .172, .150), an(.312, .010)],
                    [G_FUNDO, G_FUNDO, G_CLARO, G_CLARO, G_CLARO, G_CLARO, G_COR, G_COR, G_COR, G_COR], 32))
    gol = no_tronco(.020)
    for s in (1, -1):
        ve.append(pano(lambda u, v, o: gol(s * (3 + u * 172), .492 + .040 * v - .012 * math.sin(math.pi * min(1, u * 2.6)) * (1 - v), o + .012 * (1 - v)), L(0, 1, 12) if s > 0 else L(1, 0, 12), L(0, 1, 3), G_CLARO))
    laco = funde(.006, bola((.026, 0, 0), (.026, .012, .018), G('Y', -14)), bola((-.026, 0, 0), (.026, .012, .018), G('Y', 14)), bola((0, -.004, 0), (.011, .013, .012)))
    ve.append(massa(FITA, lambda P: laco(P - (0, -.112, .486)), 150, .006, .3, alcance=.015))
    bufante = torno([(-.075, .032, .032), (-.080, .042, .042), (-.070, .044, .044), (-.060, .043, .043), (-.045, .060, .060), (-.015, .066, .066), (.015, .062, .062), (.040, .044, .044), (.056, 0, 0)],
                    [G_CLARO] * 3 + [G_COR] * 5, 16)
    blusa('vestido', ve, [bufante])

    # ----- parte de baixo (quadril no corpo + pernas) -----
    def calcas(nome, q, perna=None):
        parte('bottom_' + nome, q, PIV_CORPO, corpo)
        if perna:
            pernas(perna, per, ('bottom_' + nome,) * 2)

    calcas('bermuda', [quadril(G_COR)], [cano(G_COR, .100, .062, .066, G_SOMBRA)])
    calcas('calca', [quadril(G_COR)], [cano(G_COR, .074, .053, .066, G_MEIO)])
    calcas('shortinho', [quadril(G_COR), *[pano(no_tronco(.010), L(s * 38 - 11, s * 38 + 11, 4), L(.180, .225, 3), G_MEIO, .006) for s in (1, -1)]],
           [cano(G_COR, .124, .066, .067, G_CLARO)])
    calcas('jogger', [quadril(G_COR, .010)],
           [torno([(.115, .046, .046), (.080, .045, .045), (.074, .048, .048), (.077, .052, .052), (.092, .052, .052), (.095, .049, .049), (.110, .064, .064), (.135, .070, .070), (.165, .069, .069), (.215, .060, .060)],
                  [G_FUNDO] + [G_SOMBRA] * 4 + [G_COR] * 4, 16),
            pano(lambda a, z, o: ((np.interp(z, [.10, .135, .165, .2], [.059, .072, .071, .066]) + o) * math.sin(math.radians(a)), -(np.interp(z, [.10, .135, .165, .2], [.059, .072, .071, .066]) + o) * math.cos(math.radians(a)), z), L(76, 104, 3), L(.102, .196, 5), G_CLARO, .006)])

    def saia(z0, r0, meio, listra):
        ans = [an(.165, .004, 1, .185), (z0 + .008, r0 - .016, r0 * .9 - .016), (z0 - .001, r0 - .006, r0 * .9 - .006), (z0 - .002, r0, r0 * .9), (z0 + .004, r0 + .004, r0 * .9 + .004), (z0 + .020, r0 + .001, r0 * .9 + .001)]
        cs = [G_FUNDO, G_FUNDO] + [listra] * 3
        for z, r in meio:
            ans.append((z, r, r * .89))
            cs.append(G_COR)
        return torno(ans + [an(.235, .006), an(.262, .006), an(.270, -.006)], cs + [G_COR, G_SOMBRA, G_SOMBRA], 32)
    calcas('saia', [quadril(G_SOMBRA, .001), saia(.112, .212, [(.150, .198), (.190, .180)], G_CLARO)])
    calcas('saia_longa', [quadril(G_SOMBRA, .001), saia(.052, .205, [(.085, .200), (.118, .196)], G_CLARO),
                          torno([(.116, .195, .174), (.118, .201, .179), (.128, .199, .177), (.130, .190, .170)], G_CLARO, 32)])
    return raiz
