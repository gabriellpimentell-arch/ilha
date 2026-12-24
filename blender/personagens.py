"""Jogador e vizinhos -> assets/personagens.glb (rig e nomes no CLAUDE.md e em docs/contrato-0.3.md).
Frente = -Y, esquerda do personagem = +X, sola em z=0. Alturas em metros.

Como as formas nascem: cada peca e' uma tupla leve (V, N, C, F) de numpy, juntada so' no fim por parte().
  massa(): "argila" feita de formas que se fundem (campo de distancia), reduzida ao numero de triangulos
           pedido e com a normal exata da forma: contorno liso com pouca malha.
  torno()/tubo()/pano(): roupa, cordoes e paineis, com listras de borda nitida.

Prancheta e corpo (0.8): tronco, roupa, bracos e cabeca sao desenhados numa prancheta de medidas fixas (QUADRIL,
OMBRO, PESCOCO, TRONCO) e molda() os leva ao corpo de verdade (B_*), mais alto e esguio. Pernas e sapatos ja' sao
desenhados no tamanho real. Para mudar a proporcao de todo mundo, mexa nas tabelas de "corpo de verdade".
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import bpy, math, Matrix, Vector, group, reset, export, _lin
import numpy as np

lib.suaviza = lambda: None  # aqui as normais ja' saem prontas de parte()

PELE, ESCURO, DESTAQUE = '#f9d3b1', '#4a3a35', '#ffcf5a'
CREME = '#fff1d6'  # "branco" fixo (nao e' cinza: o guarda-roupa nao recolore)
QUADRIL, OMBRO, PESCOCO = 0.16, 0.445, 0.542  # alturas dos pivos na prancheta

# ---------- corpo de verdade ----------
B_QUADRIL, B_OMBRO, B_PESCOCO, OMBRO_X = 0.385, 0.655, 0.728, 0.090
JOELHO, TORNOZELO = 0.2425, 0.100  # alturas das juntas que anim.js dobra (malha lisa, com aneis perto delas)
CAB_VIZINHO = 0.96                 # cabeca dos vizinhos, a partir do pescoco

# tronco: z da prancheta -> z, escala em x, escala em y
MOLDE = np.array([
    (0.000, .040, .80, .80), (0.066, .160, .80, .80), (0.112, .250, .80, .80), (0.122, .270, .80, .80), (0.146, .352, .80, .78), (0.165, .374, .84, .81),
    (0.206, .402, .85, .82), (0.255, .450, .83, .81), (0.300, .500, .79, .80), (0.400, .606, .72, .79), (0.445, .655, .70, .77),
    (0.475, .686, .68, .72), (0.500, .708, .66, .68), (0.545, .738, .72, .70), (0.620, .800, .74, .74), (0.900, 1.08, .74, .74)])
_zs = np.linspace(0, .9, 901)
_g = np.exp(-(np.arange(-24, 25) / 9.0) ** 2)
MOLDE = np.column_stack([_zs, *[np.convolve(np.pad(np.interp(_zs, MOLDE[:, 0], MOLDE[:, i]), 24, mode='reflect', reflect_type='odd'), _g / _g.sum(), 'valid')
                                for i in (1, 2, 3)]])
# braco (ombro em 0, mao em -Z): z da prancheta -> z, escala dos lados
MOLDE_BRACO = np.array([(-.300, -.350, .94), (-.225, -.280, .94), (-.195, -.250, .86), (-.150, -.200, .78), (-.092, -.118, .78), (0, 0, .78), (.080, .062, .78)])


def molda(V, N, tab):
    """Leva pontos e normais da prancheta ao corpo, pela tabela (z, novo z, escala x, escala y)."""
    z = V[:, 2]
    f = lambda i, d=0: np.interp(z + d, tab[:, 0], tab[:, i])
    e = .002
    dz = lambda i: (f(i, e) - f(i, -e)) / (2 * e)
    kx, ky, k = f(2), f(-1), np.maximum(dz(1), .05)
    V2 = np.stack([V[:, 0] * kx, V[:, 1] * ky, f(1)], 1)
    nx, ny = N[:, 0] / kx, N[:, 1] / ky
    N2 = np.stack([nx, ny, (N[:, 2] - V[:, 0] * dz(2) * nx - V[:, 1] * dz(-1) * ny) / k], 1)
    return V2, N2 / np.maximum(np.linalg.norm(N2, axis=1, keepdims=True), 1e-9)


def assenta(nome, V, N, pivo):
    """Da prancheta para o corpo, conforme a parte. Devolve V, N, pivo."""
    p = np.array(pivo, float)
    if nome.startswith(('arm', 'leg', 'hand')) or nome[:4] in ('top_', 'bott') and abs(pivo[0]) > .01:
        return V, N, p
    if nome in ('head', 'face', 'earL', 'earR') or nome.startswith('hair_'):
        k, o, d = CAB if nome[:4] != 'hair' else 1, np.array([0, 0, PESCOCO]), np.array([0, 0, B_PESCOCO])
        return (V - o) * k + d, N, (p - o) * k + d
    pv = molda(p[None], np.array([[0, 0, 1.0]]), MOLDE)[0][0]
    if nome == 'tail':
        return V + pv - p, N, pv
    return (*molda(V, N, MOLDE), pv)


CAB = 1.0


LEVE = 1.0  # os vizinhos usam menos lados (ver vizinho)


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
    seg = max(8, round(seg * LEVE)) if seg > 8 else seg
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
    if LEVE < 1 and isinstance(cores, str):  # menos quadradinhos, mesma extensao
        us, vs = (q if len(q) < 4 else np.linspace(q[0], q[-1], max(4, round(len(q) * LEVE))) for q in (us, vs))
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
    V, F = _reduz(V, F, tris * (LEVE if tris < 400 else 1), sim)
    V = encosta(V, 2)
    N = grad(f, V, 0.004)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    C = pinta(V, N) if pinta else np.tile(cor(c), (len(V), 1))
    if sombra:
        ar = np.clip(f(V + N * alcance) / alcance, 0, 1)
        C = C * (1 - sombra * (1 - ar))[:, None]
    return V, N, C, F


def parte(nome, pecas, pivo=(0, 0, 0), pai=None, uv=None):
    """Junta as pecas numa malha so', com pivo. Coordenadas da prancheta (pernas e bracos: do modelo)."""
    V, N, C, F = junta(pecas)
    V, N, pivo = assenta(nome, V, N, pivo)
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


COTOVELO = (-.148, -.124, -.108, -.092, -.070)  # aneis do cotovelo, na prancheta do braco
BRACO = 24  # graus que o braco abre em repouso


def braco_m(w=1.0):
    """Do espaco do braco esquerdo (ombro na origem, mao em -Z) para o modelo."""
    return T(OMBRO_X * w, 0, B_OMBRO) @ G('Y', -BRACO)


def mao(c, tris=170, comeco=-.150, punho=.029, ombro=0, sombra=.25):
    """Luva: palma com os quatro dedos juntos e o polegar solto, virado para a frente e para dentro.
    ombro > 0: vem junto o braco inteiro, com esse raio no ombro e aneis no cotovelo (anim.js dobra ali)."""
    comeco = -.165 if ombro else comeco
    pulso = gomo([(0, 0, comeco + .02, punho), (0, 0, -.195, punho)])
    gz = G('Z', 32)
    palma = funde(.030, pulso, bola(gz @ Vector((.002, 0, -.232)), (.045, .031, .050), gz))
    ded = [(-.026, -.002, -.212, .019), (-.050, -.010, -.226, .0185), (-.063, -.014, -.244, .016)]
    f = funde(.010, palma, gomo([(*(gz @ Vector(d[:3])), d[3]) for d in ded]))
    m = massa(c, f, max(120, tris - 50) if ombro else tris, .008, sombra, bola((0, 0, comeco + .04), .046), alcance=.02)
    if not ombro:
        return m
    r = lambda z: float(np.interp(z, [-.17, 0], [punho, ombro]))
    return junta([torno([(z, r(z), r(z)) for z in (-.172, *COTOVELO, -.045, 0)] + [(ombro * .7, ombro * .7, ombro * .7), (ombro, 0, 0)], c, 9), m])


def manga(c, r0, r1, fim, barra=None, tam=.018, seg=10, forro=None):
    """Manga com ombro redondo e barra com espessura. fim = z da ponta (negativo)."""
    b = barra or c
    e = .006
    an_ = [(fim + .03, r1 - .010, r1 - .010), (fim, r1 - .008, r1 - .008), (fim - .001, r1 + e * .6, r1 + e * .6),
           (fim + tam, r1 + e * .6, r1 + e * .6), (fim + tam + .002, r1, r1)]
    cs = [forro or b, b, b, b]
    meio = [z for z in COTOVELO if fim + tam + .008 < z] if fim < -.12 else [(fim + tam) * .45]
    an_ += [(z, *[r1 + (r0 - r1) * (.62 if fim > -.12 else 1 - z / fim)] * 2) for z in meio] + [(0, r0, r0)]
    an_ += [(r0 * math.sin(t), r0 * math.cos(t), r0 * math.cos(t)) for t in (.5, 1.0)] + [(r0, 0, 0)]
    return torno(an_, cs + [c] * (len(meio) + 4), seg)


def bracos(ps, corpo, w=1.0, nomes=('armL', 'armR'), no_mao=True):
    """ps: pecas do braco ESQUERDO no espaco do braco; o direito espelha."""
    V, N, C, F = junta(ps)
    p = move((*molda(V, N, MOLDE_BRACO), C, F), braco_m(w))
    out = []
    for s, nome in zip((1, -1), nomes):
        a = parte(nome, [p if s > 0 else espelha(p)], (s * OMBRO_X * w, 0, B_OMBRO), corpo if not isinstance(corpo, list) else corpo[s < 0])
        if no_mao:
            m = braco_m(w) @ Vector((0, 0, -.280))
            group('hand' + 'LR'[s < 0], (s * m.x, m.y - .004, m.z), a)
        out.append(a)
    return out


PERNA_X = 0.071


def tenis(c, sola=CREME, bico=CREME, cordao=CREME, seg=16):
    """Tenis de cano medio: sola grossa com friso, biqueira, lingua e tres cadarcos."""
    k = -.024
    ps = [torno([(0, 0, 0, 0, k), (0, .046, .078, 0, k), (.005, .052, .086, 0, k), (.024, .052, .086, 0, k), (.028, .046, .080, 0, k)], sola, seg)]
    corpo = funde(.035, bola((0, -.058, .044), (.047, .052, .042)), bola((0, .010, .056), (.045, .050, .050)),
                  gomo([(0, .012, .070, .041), (0, .010, .150, .039)]))
    corpo = recorta(.007, corpo, plano((0, 0, -1), -.022), plano((0, -.22, .975), .136))
    ps.append(massa(c, corpo, 172, .008, .2, alcance=.02))
    if bico:
        ps.append(massa(bico, recorta(.004, cresce(corpo, .0035), bola((0, -.118, .028), (.062, .050, .040))), 60, .007, 0, corpo))
    ps.append(massa(cordao if LEVE == 1 else c, recorta(.004, cresce(corpo, .003), bola((0, -.045, .122), (.024, .030, .026))), 40, .006, .1, corpo))
    for z in ((.076, .096, .116) if LEVE == 1 else (.082, .108)):
        ps.append(tubo(cordao, [(*frente(corpo, x, z - d, .001, -.2)[0], e) for x, d, e in ((-.026, .005, .0040), (0, 0, .0058), (.026, .005, .0040))], 4, 3))
    return ps


def bota(c, sola='#5b463c', alto=.160, dobra=None):
    k = -.022
    ps = [torno([(0, 0, 0, 0, k), (0, .044, .072, 0, k), (.004, .052, .083, 0, k), (.020, .052, .083, 0, k), (.024, .046, .077, 0, k)], sola, 16)]
    f = funde(.035, bola((0, -.052, .042), (.047, .053, .040)), gomo([(0, .008, .055, .045), (0, .006, alto + .02, .043)]))
    f = recorta(.006, f, plano((0, 0, -1), -.018), plano((0, 0, 1), alto))
    ps.append(massa(c, f, 210, .009, .2, alcance=.02))
    if dobra:
        ps.append(torno([(alto - .018, .042, .042, 0, .006), (alto - .016, .049, .049, 0, .006), (alto + .004, .050, .050, 0, .006), (alto + .006, .036, .036, 0, .006)], dobra, 16))
    return ps


def canela(c, z0=.110, z1=.385, r0=.030, r1=.041, seg=10):
    """Perna de pele ou pelo, com aneis perto do joelho para dobrar bonito."""
    zs = [z0, .150, .185, .215, JOELHO, .270, .305, z1]
    return torno([(z, r, r) for z, r in zip(zs, np.interp(zs, [z0, .185, JOELHO, z1], [r0, r0 + .004, r0 + .005, r1]))], c, seg)


def pata(c, almofada=None, tam=1.0, topo=.300):
    """Pe' de bicho: gordinho, com dois risquinhos de dedo, e a perna fina ate' topo."""
    f = funde(.035, bola((0, -.036, .036), (.052 * tam, .070 * tam, .039)), gomo([(0, .006, .050, .040), (0, .002, .120, .034), (0, 0, .160, .033)]))
    f = recorta(.010, f, plano((0, 0, -1), 0))
    ps = [massa(c, f, 210, .009, .2, bola((0, 0, .175), .040), alcance=.02), canela(c, .135, topo, .033, .038)]
    if almofada:
        for x in (-.018, .018):
            p, q = frente(f, x, .046, .0005), frente(f, x, .028, .0005)
            ps.append(tubo(almofada, [(*p[0], .0022), (*q[0], .0034), (*frente(f, x, .015, 0)[0], .002)], 4, 3))
    return ps


def pernas(ps, raiz, nomes=('legL', 'legR')):
    p = junta(ps)
    out = []
    for i, (s, nome) in enumerate(zip((1, -1), nomes)):
        q = move(p if s > 0 else espelha(p), T(s * PERNA_X, 0, 0))
        out.append(parte(nome, [q], (s * PERNA_X, 0, B_QUADRIL), raiz if not isinstance(raiz, list) else raiz[i]))
    return out


def cano(c, z0, r0, r1=.062, barra=None, z1=.432, seg=14):
    """Perna de calca com barra dobrada, centrada em x=0 (z0 = altura da barra)."""
    b = barra or c
    meio = [z for z in (.150, .185, .215, JOELHO, .270, .310) if z > z0 + .040] + [B_QUADRIL]
    def a(z, o=0.0):  # mais funda que larga em cima, para seguir o quadril
        q = np.interp(z, [z0, B_QUADRIL], [r0, r1]) + o
        return (z, q, q * np.interp(z, [.180, .340], [1.0, 1.22]))
    return torno([(z0 + .032, .030, .030), (z0 + .03, *a(z0, -.010)[1:]), a(z0, -.008), (z0 - .001, *a(z0, .004)[1:]), a(z0 + .020, .004),
                  a(z0 + .023), *[a(z) for z in meio], (z1 - .012, r1 * .80, r1 * .95), (z1, r1 * .45, r1 * .50)],
                 [b] * 5 + [c] * (len(meio) + 2), seg)


def quadril(c, off=0.006, w=1.0, topo=.255):
    return torno([(.150, 0, 0), (.152, .034 * w, .044 * w), an(.158, off - .044, w), an(.172, off - .014, w), an(.206, off, w), an(topo - .031, min(off, .003), w), an(topo, -.010, w)], c, 18)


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
    """Oval deitado, um pouco mais largo que alto, que afina de leve ate' o queixo."""
    cranio = bola((0, .004, .818), (.276, .252, .254))
    bochecha = funde(.05, bola((.104, -.052, .702), (.142, .146, .130)), bola((-.104, -.052, .702), (.142, .146, .130)))
    queixo = bola((0, -.058, .652), (.116, .120, .106))
    return funde(.10, cranio, bochecha, queixo)


def pinta_cabelo(P, N):
    """Raiz mais escura embaixo, brilho suave no alto."""
    g = .70 + .11 * np.clip((P[:, 2] - .72) / .28, 0, 1) + .045 * np.exp(-((N[:, 2] - .72) / .16) ** 2)
    return np.repeat(g[:, None], 3, 1)


def cabelos(f, cab):
    LINHA = simetrica([(0, 40), (30, 36), (55, 24), (70, 15), (84, 11), (99, 7), (112, -14), (128, -30), (150, -36), (180, -38)])
    BAIXA = simetrica([(0, 40), (30, 36), (55, 20), (70, 0), (80, -20), (100, -30), (140, -38), (180, -40)])
    M = lambda *pts, n=7: mecha(f, pts, n)
    nuca = [M((a, -8, .012, .040), (a, -28, .012, .038), (a + d, -45, .012, .010)) for a, d in
            ((112, -6), (135, -4), (158, -3), (180, 5), (202, 3), (225, 4), (248, 6))]

    def faz(nome, fs, tris, extra=(), k=.012, sombra=.42):
        f_ = funde(k, *fs)
        p = [massa(G_COR, f_, tris, .009, sombra, cresce(f, -.004), pinta_cabelo, alcance=.03)]
        parte('hair_' + nome, p + list(extra), PIV_CAB, cab)

    tampa = [bola((s * .272, .015, .775), (.050, .062, .075)) for s in (1, -1)]  # cabelo por cima da orelha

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

    # 1. topete: franja em mechas largas que saem do redemoinho e um topetinho virado para tras
    tuf = [gomo(curva([(.030, -.030, 1.030, .075), (.005, -.055, 1.090, .056), (-.028, -.050, 1.142, .034), (-.066, -.022, 1.176, .010)], 9)),
           gomo(curva([(.060, -.060, 1.025, .066), (.062, -.110, 1.070, .044), (.040, -.142, 1.104, .024), (.008, -.150, 1.118, .009)], 8))]
    cur = [M((30, 76, .012, .056), (38, 54, .018, .056), (38, 35, .020, .044), (29, 23, .018, .028), (18, 17, .010, .008), n=9),
           M((58, 66, .010, .052), (60, 42, .016, .050), (56, 24, .016, .036), (46, 11, .010, .008), n=8),
           M((0, 80, .012, .058), (-14, 56, .020, .058), (-26, 38, .022, .046), (-40, 26, .018, .030), (-52, 20, .008, .008), n=9),
           M((-46, 66, .010, .052), (-56, 42, .016, .048), (-63, 24, .016, .034), (-68, 10, .010, .008), n=8),
           M((12, 62, .014, .046), (10, 44, .018, .040), (2, 32, .016, .026), (-8, 26, .008, .008))]
    lat = [M((s * 74, 34, .014, .040), (s * 79, 14, .018, .034), (s * 81, -2, .014, .022), (s * 80, -13, .008, .010)) for s in (1, -1)]
    faz('topete', [calota(f, .028, LINHA), *cur, *tuf, *nuca, *lat], 860)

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
    faz('chiquinhas', [calota(f, .026, BAIXA), *tampa, *reta, *chi], 1300,
        [argola(FITA, .040, .014, T(s * .285, .043, .930) @ G('Y', 90)) for s in (1, -1)])

    # 6. cacheado: nuvem de cachos
    ca, n = [], 40
    for i in range(n):
        el = math.degrees(math.asin(1 - 1.62 * (i + .5) / n))
        az = (i * 137.508) % 360
        d = min(az, 360 - az)
        lim = 32 if d < 42 else 32 - (d - 42) * .75 if d < 100 else -12 - (d - 100) * .32
        if el >= lim:
            ca.append(bola(na_cabeca(f, az, el, .026), .080 + .010 * math.sin(i * 2.4)))
    ca += [bola(na_cabeca(f, a, e, .020), q) for a, e, q in ((-52, 21, .050), (-27, 26, .056), (2, 29, .058), (30, 26, .054), (55, 19, .050), (76, 10, .044), (-74, 11, .044))]
    faz('cacheado', [calota(f, .030, LINHA), *ca], 1400, k=.014, sombra=.5)

    # 7. longo: cortina atras ate' o meio das costas e duas mechas na frente
    lon = []
    for x, z, y in ((-.185, .47, .120), (-.110, .42, .185), (0, .40, .210), (.110, .42, .185), (.185, .47, .120)):
        lon.append(gomo(curva([(x * 1.05, y * .95, .84, .075), (x * 1.12, y * 1.18, .68, .078), (x * 1.02, y * 1.15, .55, .066), (x * .9, y * 1.02, z, .010)], 9)))
    for s in (1, -1):
        lon.append(gomo(curva([(s * .235, -.020, .90, .045), (s * .285, -.045, .78, .042), (s * .285, -.060, .64, .036), (s * .245, -.075, .52, .013)], 9)))
        lon.append(gomo(curva([(s * .245, .050, .88, .060), (s * .285, .060, .72, .058), (s * .255, .070, .56, .046), (s * .215, .060, .47, .013)], 9)))
    faz('longo', [calota(f, .028, BAIXA), *tampa, *lado, *lon], 1500)

    # 8. franjinha: chanel com franja reta
    cha = []
    for a in range(76, 290, 21):
        cha.append(M((a, 40, .012, .050), (a, 5, .026, .054), (a, -22, .030, .052), (a, -40 if 90 < a < 270 else -32, .012, .022)))
    faz('franjinha', [calota(f, .028, BAIXA), *tampa, *reta, *cha], 1400)

    # 9. tranca caindo na frente do ombro
    tr = [gomo(curva([(.10, .235, .74, .050), (.215, .190, .625, .050), (.262, .060, .560, .046)], 7))]
    tr += [bola((.268 - .006 * i + (.014 if i % 2 else -.014), -.010 - .026 * i, .540 - .030 * i), (.040 - .002 * i, .040 - .002 * i, .034)) for i in range(5)]
    tr.append(gomo([(.240, -.135, .378, .022), (.236, -.142, .350, .026), (.230, -.150, .318, .005)]))
    faz('tranca', [calota(f, .026, BAIXA), *tampa, *lado, *tr], 1400, [argola(FITA, .020, .011, T(.241, -.130, .388) @ G('X', -14))], .009, .5)

    # 10. espetado
    es = [M((20, 60, .014, .048), (22, 38, .020, .040), (10, 22, .020, .006)), M((44, 56, .014, .046), (48, 32, .018, .036), (40, 14, .016, .006)),
          M((-6, 60, .014, .048), (-12, 40, .020, .040), (-24, 22, .020, .006)), M((-34, 56, .014, .046), (-42, 32, .018, .036), (-52, 14, .016, .006))]
    for az, el, L in ((0, 66, .13), (60, 60, .13), (-60, 60, .13), (120, 58, .15), (-120, 58, .15), (180, 58, .15), (90, 26, .12), (-90, 26, .12),
                      (130, 22, .15), (-130, 22, .15), (180, 24, .16), (154, -8, .11), (-154, -8, .11), (0, 89, .15)):
        a, b = na_cabeca(f, az, el, -.01), na_cabeca(f, az, el, .02)
        ponta = na_cabeca(f, az, el, L) + np.array([0, .02, .045])
        es.append(gomo([(*a, .076), (*b, .066), (*ponta, .005)]))
    faz('espetado', [calota(f, .026, LINHA), *es, *costeleta(-10)], 1350, k=.016)

    # 11. moicano: lados raspados e crista
    raspa = massa(G_COR, calota(f, .009, LINHA, .012), 420, .012, 0, cresce(f, -.004), lambda P, N: np.full((len(P), 3), .60))
    cr = []
    for i, (a, e, L) in enumerate(((0, 50, .085), (0, 57, .135), (0, 64, .165), (0, 80, .185), (180, 83, .190), (180, 66, .182), (180, 49, .165), (180, 32, .145), (180, 14, .120), (180, -5, .090), (180, -24, .060))):
        b, t = na_cabeca(f, a, e, -.01), na_cabeca(f, a, e, L)
        cr.append(gomo(curva([(*b, .058), (*((b + t) / 2 + (0, .002, 0)), .050), (*(t + (.010 * (-1) ** i, .020, .014)), .016)], 5)))
    p = massa(G_COR, funde(.030, *cr), 800, .009, .42, cresce(f, -.004), pinta_cabelo, alcance=.03)
    parte('hair_moicano', [raspa, p], PIV_CAB, cab)


def corpo_blusa(cores, off=.010, z0=.218, w=1.0, barra=None, gola=None, seg=20, topo=.545, abre=0.0):
    """Tronco vestido. cores: [(ate_z, cor), ...] de baixo para cima. gola = cor do anel do pescoco."""
    b = barra or cores[0][1]
    e = .005 if barra else .002
    o = off + abre
    ans = [an(.235, off - .014, w), an(z0, o - .010, w, z0), an(z0, o + e, w, z0 - .002), an(z0 + .018, o + e, w), an(z0 + .021, o, w)]
    cs = [G_FUNDO if len(set(np.round(cor(b), 3))) == 1 else b] + [b] * 3
    zs = {z for z, _ in cores if z0 + .03 < z < topo} | {topo}
    zs |= {z for z in (.305, .370, .425, .470, .500, .525) if z0 + .03 < z < topo and min(abs(z - q) for q in zs) > .016}
    zs = sorted(zs)
    for z in zs:
        cs.append(next(c for lim, c in cores if z <= lim + 1e-6))
        ans.append(an(z, off + abre * max(0, 1 - (z - z0) / .10), w))
    ps = [torno(ans, cs, seg)]
    if gola:
        ps.append(torno([an(topo - .022, off + .006, w), an(topo - .004, off + .008, w), an(topo, off - .010, w, topo + .002)], gola, seg))
    return ps


def botao(sup, a, z, c, r=.0085, off=.002):
    p = np.array(sup(a, z, off))
    q = np.array(sup(a, z, off + .01))
    n = (q - p) / np.linalg.norm(q - p)
    rot = Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return torno([(-.004, r, r), (.003, r * .82, r * .82), (.0045, 0, 0)], c, 7, T(*p) @ rot)


def jogador():
    raiz = group('player')
    corpo = parte('body', [torno([(.500, .050, .046), (.600, .050, .046)], PELE, 8)], PIV_CORPO, raiz)

    f = cabeca_jogador()
    orelhas = []
    for s in (1, -1):
        fora = bola((s * .278, .012, .762), (.032, .046, .058), G('Y', s * 12) @ G('Z', s * -18))
        orelhas.append(tira(.012, fora, bola((s * .300, -.020, .764), (.016, .024, .034))))
    tudo = funde(.018, f, *orelhas)

    # o que TODO cabelo cobre nao precisa de malha
    escondida = simetrica([(0, 56), (40, 52), (70, 30), (90, 18), (125, -8), (180, -14)])

    def pinta(P, N):
        C = np.tile(cor(PELE), (len(P), 1))
        o = np.clip((np.abs(P[:, 0]) - .268) / .02, 0, 1) * np.clip((-P[:, 1] + .02) / .03, 0, 1)
        return C + (cor('#f2a48c') - C) * (.35 * o)[:, None]
    nariz = massa('#f6bfa0', bola(frente(f, 0, .706, .001)[0], (.017, .015, .014)), 40, .005, 0, f)
    cab = parte('head', [massa(PELE, tudo, 610, .0115, .10, calota(f, .06, escondida, .002), pinta, True), nariz], PIV_CAB, corpo)
    rosto(f, (.106, .762, .094), (None, .648, .080), (.178, .682, .046), PIV_CAB, cab)
    cabelos(f, cab)

    bra = bracos([mao(PELE, 168, ombro=.036)], corpo)
    per = pernas([canela(PELE), *tenis('#cf4038')], raiz)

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

    # regata: ombros de fora e alcas largas
    reg = corpo_blusa([(.436, G_COR), (.452, G_CLARO), (.6, PELE)], barra=G_CLARO)
    blusa('regata', reg + [pano(no_tronco(.013), L(a - 15, a + 15, 4), L(.440, .550, 6), G_COR, .006) for a in (40, -40, 142, 218)])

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
    ve.append(torno([an(.17, .010, 1, .200), (.130, .195, .205), (.122, .220, .230), (.119, .226, .236), (.125, .229, .239), (.144, .224, .233), (.147, .218, .227), (.18, .205, .211), (.22, .189, .186), (.265, .172, .159), an(.312, .010)],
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

    calcas('bermuda', [quadril(G_COR)], [cano(G_COR, .270, .061, .065, G_SOMBRA)])
    calcas('calca', [quadril(G_COR)], [cano(G_COR, .108, .049, .064, G_MEIO)])
    calcas('shortinho', [quadril(G_COR), *[pano(no_tronco(.010), L(s * 38 - 11, s * 38 + 11, 4), L(.180, .225, 3), G_MEIO, .006) for s in (1, -1)]],
           [cano(G_COR, .318, .063, .065, G_CLARO)])
    JZ, JR = [.170, .185, .215, .28, .385], [.046, .058, .064, .065, .067]
    calcas('jogger', [quadril(G_COR, .010)],
           [torno([(.170, .040, .040), (.146, .040, .040), (.140, .043, .043), (.143, .047, .047), (.162, .047, .047), (.165, .044, .044), (.185, .056, .056), (.215, .062, .062), (JOELHO, .063, .063), (.280, .063, .063), (.330, .064, .064), (B_QUADRIL, .065, .065), (.420, .052, .052), (.432, .028, .028)],
                  [G_FUNDO] + [G_SOMBRA] * 4 + [G_COR] * 8, 16),
            pano(lambda a, z, o: ((np.interp(z, JZ, JR) + o) * math.sin(math.radians(a)), -(np.interp(z, JZ, JR) + o) * math.cos(math.radians(a)), z), L(76, 104, 3), L(.178, .385, 7), G_CLARO, .006)])

    def saia(z0, r0, meio, listra, k=1.29):  # k: mais funda que larga, para o joelho caber na corrida
        ans = [an(.165, .004, 1, .185), (z0 + .008, r0 - .012, r0 * k - .012), (z0 - .001, r0, r0 * k), (z0 + .004, r0 + .004, r0 * k + .004), (z0 + .020, r0 + .001, r0 * k + .001)]
        cs = [G_FUNDO, G_FUNDO] + [listra] * 2
        for z, r in meio:
            ans.append((z, r, r * k))
            cs.append(G_COR)
        return torno(ans + [an(.222, .004), an(.248, -.010)], cs + [G_COR, G_SOMBRA], 30)
    calcas('saia', [quadril(G_SOMBRA, .001), saia(.112, .200, [(.127, .190), (.146, .176), (.166, .163), (.190, .154)], G_CLARO)])
    calcas('saia_longa', [quadril(G_SOMBRA, .001), saia(.066, .220, [(.092, .208), (.118, .194), (.142, .180), (.166, .164), (.190, .152)], G_CLARO, 1.37),
                          torno([(.108, .186, .262), (.109, .203, .284), (.119, .198, .277), (.120, .182, .256)], G_CLARO, 32)])
    return raiz


# ---------- vizinhos: pecas de montar ----------

def achata(f, y0, k):
    """Espreme f em y, em torno de y0."""
    return lambda P: f(np.stack([P[:, 0], y0 + (P[:, 1] - y0) * k, P[:, 2]], 1)) / k ** .5


def mancha(f, regiao, c, tris=90, off=.007, h=.009):
    """Pelo de outra cor: uma pelicula sobre f, dentro da regiao."""
    return massa(c, recorta(.003, cresce(f, off), regiao), tris / LEVE, h, 0, f)


def orelha(pts, fora, dentro, tris=100, y0=0.0, k=1.9):
    """Orelha achatada por pontos (x, y, z, raio), com miolo na frente. A esquerda; a direita e' espelhada fora."""
    g = gomo(curva(pts, 9))
    f = achata(g, y0, k)
    ps = [massa(fora, f, tris, .009, .15)]
    if dentro:
        m = gomo(curva([(x, 0, z, r * .60) for x, _, z, r in pts], 9))
        ps.append(massa(dentro, recorta(.003, cresce(f, .006), lambda P: m(P * (1, 0, 1)), plano((0, 1, 0), y0)), int(tris * .5), .007, 0, f))
    return ps


def ponto(f, x, z, c, r=.012, off=.001):
    """Botaozinho colado na cabeca (narina, pinta)."""
    return botao(lambda a, b, o: frente(f, a, b, o)[0], x, z, c, r, off)


def cabeca(rx=.272, ry=.250, rz=.250, bx=.115, br=.140, z=.815, bz=.708):
    """Cabeca redonda com bochechas."""
    return funde(.09, bola((0, 0, z), (rx, ry, rz)), bola((bx, -.060, bz), br), bola((-bx, -.060, bz), br), bola((0, -.05, .660), (.13, .13, .112)))


def avental(c, w=1.0, off=.020, saia=(-68, 68, .196, .345), peito=(-27, 27, .335, .462), listra=None, fita=None, bolso=None):
    """Avental com peitilho, alca no pescoco, cinto e laco atras."""
    t, L = no_tronco(off, w), np.linspace
    cs = (lambda n: (lambda i, j: (c, listra)[(i * n // 9) % 2])) if listra else (lambda n: c)
    ps = [pano(t, L(saia[0], saia[1], 19 if listra else 13), L(saia[2], saia[3], 4), (lambda i, j: (c, listra)[(i // 2) % 2]) if listra else c),
          pano(t, L(peito[0], peito[1], 9), L(peito[2], peito[3], 4), (lambda i, j: (c, listra)[((i + 1) // 2) % 2]) if listra else c)]
    fita = fita or c
    for s in (1, -1):
        ps.append(pano(t, L(s * 24 - 5, s * 24 + 5, 3), L(peito[3] - .015, .540, 5), fita))
    z = saia[3]
    ps.append(torno([an(z - .012, off - .010, w), an(z - .010, off + .005, w), an(z + .010, off + .005, w), an(z + .012, off - .010, w)], fita, 22))
    y = an(z, off, w)[2]
    laco = funde(.006, bola((.034, y + .010, z + .012), (.036, .013, .021), G('Y', -22)), bola((-.034, y + .010, z + .012), (.036, .013, .021), G('Y', 22)),
                 gomo([(0, y + .008, z, .013), (.030, y + .012, z - .070, .012)]), gomo([(0, y + .008, z, .013), (-.030, y + .012, z - .070, .012)]))
    ps.append(massa(fita, laco, 130, .008, .25, alcance=.02))
    if bolso:
        ps.append(pano(no_tronco(off + .007, w), L(-24, 24, 5), L(z - .105, z - .040, 3), bolso))
    return ps


def flor(petala, miolo, M, r=.034, n=5):
    """Florzinha de n petalas, virada para +Z antes de M."""
    ps = [bola((math.cos(a) * r * .72, math.sin(a) * r * .72, 0), (r * .52, r * .52, r * .26)) for a in np.arange(n) * 2 * math.pi / n]
    return [move(massa(petala, funde(.004, *ps), 90, .0045, .2, alcance=.01), M), move(massa(miolo, bola((0, 0, r * .16), (r * .38, r * .38, r * .30)), 30, .0045, 0), M)]


def olha(p, n):
    """Matriz que poe +Z na direcao n, em p."""
    return T(*p) @ Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4()


def vizinho(nome, f, pelo, corpo, braco, perna, olho=(.110, .785, .092), boca=(None, .665, .056), bochecha=(.186, .698, .048),
            sup=None, extra=(), pinta=None, orelhas=None, cauda=None, w=1.0, tris=520, esconde=None):
    """Monta um vizinho no rig. f = forma da cabeca; sup = superficie onde vai o rosto (com manchas);
    esconde = regiao da cabeca que ja' tem outra peca por cima; extra = pecas da cabeca; orelhas = (pecas da esquerda, pivo[, pecas da direita]); cauda = (pecas, pivo)."""
    raiz = group(nome)
    c = parte('body', corpo, PIV_CORPO, raiz)
    cab = parte('head', [massa(pelo, f, tris, .0115, .16, esconde and (lambda P: esconde(P) + .012), pinta, esconde is None), *extra], PIV_CAB, c)
    rosto(sup or f, olho, boca, bochecha, PIV_CAB, cab)
    if orelhas:
        l = junta(orelhas[0])
        r = junta(orelhas[2]) if len(orelhas) > 2 else espelha(l)
        px, py, pz = orelhas[1]
        parte('earL', [l], (px, py, pz), cab)
        parte('earR', [r], (-px, py, pz), cab)
    if cauda:
        parte('tail', *cauda, c)
    bracos(braco, c, w)
    pernas(perna, raiz)
    return raiz


# ---------- vizinhos ----------

def coelho():
    """Pipoca: uma orelha em pe', outra dobrada; macacao lilas."""
    pelo, branco, rosa, mac, blusa = '#f8ecd9', '#fffaf0', '#f5a9a6', '#9a86d6', '#ffc3b4'
    f = cabeca(.265, .245, .245)
    foc = funde(.018, bola((.034, -.238, .690), (.047, .040, .040)), bola((-.034, -.238, .690), (.047, .040, .040)), bola((0, -.215, .665), (.045, .045, .032)))
    corpo = corpo_blusa([(.300, mac), (.6, blusa)], .012, .180, barra=mac, gola='#fff3e4') + [quadril(mac, .012)]
    corpo += [pano(no_tronco(.019), np.linspace(-40, 40, 8), np.linspace(.290, .420, 4), mac), pano(no_tronco(.026), np.linspace(-17, 17, 5), np.linspace(.325, .380, 3), '#b7a6e8')]
    for s in (1, -1):
        corpo += [pano(no_tronco(.020), np.linspace(s * 30 - 7, s * 30 + 7, 3), np.linspace(.405, .535, 5), mac), botao(no_tronco(.025), s * 30, .405, DESTAQUE, .011)]
    o1 = orelha([(.085, 0, 1.00, .034), (.100, 0, 1.10, .052), (.118, 0, 1.22, .056), (.128, 0, 1.33, .030)], pelo, rosa, 120)
    o2 = [espelha(p) for p in orelha([(.085, 0, 1.00, .034), (.105, 0, 1.11, .050), (.165, 0, 1.185, .052), (.245, 0, 1.165, .050), (.290, 0, 1.075, .032)], pelo, rosa, 160)]
    manga_ = manga(blusa, .050, .056, -.092, '#fff3e4')
    return vizinho('coelho', f, pelo, corpo, [manga_, mao(pelo, 165, ombro=.034)],
                   [cano(mac, .240, .055, .062, '#b7a6e8'), *pata(branco, '#e8d3c4')], boca=(funde(.0, f, foc), .673, .048),
                   extra=[massa(branco, foc, 150, .008, .15, f, alcance=.02), massa('#ef8b8b', bola((0, -.277, .712), (.019, .012, .013)), 40, .005, 0)],
                   orelhas=(o1, (.085, 0, .990), o2), cauda=([massa(branco, funde(.01, *[bola((x, .150 + y, .235 + z), .034) for x, y, z in ((0, .030, 0), (.026, .012, .014), (-.026, .012, .014), (0, .012, .034), (0, .014, -.026))]), 120, .009, .4)], (0, .125, .235)))


def raposa():
    """Tobias: focinho fino, meias escuras, lenco e rabao."""
    pelo, creme, meia, col, short, lenco = '#ee8c42', '#fff0da', '#5f4034', '#2f8f92', '#6f5140', '#ffd873'
    f = cabeca(.268, .245, .240, .125, .142)
    foc = funde(.03, gomo([(0, -.150, .700, .080), (0, -.262, .706, .042)]), bola((0, -.215, .678), (.062, .055, .040)))
    reg = funde(.03, bola((.150, -.180, .652), (.120, .16, .072), G('Y', 24)), bola((-.150, -.180, .652), (.120, .16, .072), G('Y', -24)), bola((0, -.12, .62), (.16, .18, .09)))
    creme_ = mancha(f, reg, creme, 210)
    sup = funde(0, f, recorta(.003, cresce(f, .007), reg))
    corpo = corpo_blusa([(.6, '#fff3e0')], .008, .218) + [quadril(short)]
    ab = lambda z: 17 + 24 * max(0, (z - .36) / .16)
    sc = no_tronco(.018)
    corpo.append(pano(lambda u, z, o: sc(ab(z) + (360 - 2 * ab(z)) * u, z, o), np.linspace(0, 1, 23), np.linspace(.222, .500, 7), col))
    corpo += [botao(no_tronco(.020), s * 23, z, DESTAQUE, .008) for s in (1, -1) for z in (.27, .33)]
    corpo.append(massa(lenco, funde(.012, gomo([(math.sin(a) * .092, -.004 - math.cos(a) * .084, .515 - .016 * math.cos(a), .024) for a in np.linspace(-math.pi, math.pi, 15)]),
                                    bola((.030, -.108, .488), .020), gomo([(.035, -.112, .480, .016), (.060, -.138, .420, .021)]), gomo([(.030, -.112, .480, .014), (.010, -.140, .425, .019)])), 340, .009, .35, alcance=.02))
    ore = orelha([(.150, .01, .955, .078), (.180, .01, 1.050, .056), (.205, .01, 1.150, .014)], pelo, creme, 120, .01, 1.8)
    ore.append(massa(meia, recorta(.004, cresce(achata(gomo(curva([(.150, .01, .955, .078), (.180, .01, 1.050, .056), (.205, .01, 1.150, .014)], 9)), .01, 1.8), .012), plano((0, 0, -1), -1.085)), 60, .008, 0))
    rabo_f = gomo(curva([(0, .110, .230, .034), (.060, .230, .235, .066), (.150, .315, .330, .092), (.205, .335, .460, .078), (.215, .315, .575, .016)], 12))
    corte = lambda P: .420 + .016 * np.sin(np.arctan2(P[:, 1] - .33, P[:, 0] - .19) * 5) - P[:, 2]
    return vizinho('raposa', f, pelo, corpo, [manga('#fff3e0', .048, .054, -.095, '#f2ddc0'), mao(meia, 165, ombro=.034)],
                   [cano(short, .272, .059, .063, '#8a6852'), *pata(meia, '#7d5848')], boca=(funde(0, sup, foc), .672, .044), sup=sup, esconde=reg, tris=460, olho=(.112, .808, .092), bochecha=(.186, .676, .044),
                   extra=[creme_, massa(creme, foc, 150, .008, .1, f), massa('#3a2a27', bola((0, -.302, .722), (.024, .017, .017)), 44, .005, 0)],
                   orelhas=(ore, (.150, .01, .960)),
                   cauda=([massa(pelo, recorta(0, rabo_f, lambda P: -corte(P)), 170, .010, .15), massa(creme, recorta(0, cresce(rabo_f, .001), corte), 110, .010, .15)], (0, .120, .230)))


def capivara():
    """Prefeito Barnabe': focinho largo, cartola, terno e faixa."""
    pelo, claro, terno, w = '#b98257', '#cb9668', '#3f5b86', 1.12
    f = funde(.09, bola((0, .010, .825), (.258, .245, .240)), bola((.115, -.035, .705), .145), bola((-.115, -.035, .705), .145), bola((0, -.03, .650), (.13, .13, .108)))
    foc = funde(.05, recorta(.050, bola((0, -.170, .718), (.150, .185, .104)), plano((0, -1, .12), .422)), bola((0, -.165, .662), (.135, .120, .078)))
    corpo = corpo_blusa([(.6, terno)], .012, .205, w, barra='#34496d') + [quadril('#34496d', .006, w)]
    ab = lambda z: max(1.5, 24 * (z - .37) / .13)
    sf = no_tronco(.014, w)
    corpo.append(pano(lambda u, z, o: sf(ab(z) * u, z, o), np.linspace(-1, 1, 5), np.linspace(.372, .525, 5), '#fff4e2', .004))
    for s in (1, -1):
        corpo.append(pano((lambda s: lambda u, z, o: no_tronco(.019, w)(s * ab(z) + u * (1 if s > 0 else 1) + (0 if s > 0 else -13), z, o))(s), np.linspace(0, 13, 3), np.linspace(.360, .525, 6), '#5474a6'))
    corpo += [botao(no_tronco(.014, w), 0, z, DESTAQUE, .010) for z in (.340, .285)]
    corpo.append(massa('#d9574f', (lambda b: lambda P: b(P - (0, -.106, .492)))(funde(.006, bola((.028, 0, 0), (.027, .013, .019), G('Y', -14)), bola((-.028, 0, 0), (.027, .013, .019), G('Y', 14)), bola((0, -.004, 0), .012))), 110, .006, .3, alcance=.015))
    # faixa de prefeito: volta inteira na diagonal
    zf = lambda a: .368 + .108 * math.cos(math.radians(a - 62))
    faixa = lambda a, v, o: no_tronco(.0245, w)(a, zf(a) + v, o)
    corpo.append(pano(faixa, np.linspace(-150, 210, 29), [-.028, -.017, .017, .028], lambda i, j: ('#3f9a5f', '#ffd35c', '#3f9a5f')[j]))
    p = np.array(faixa(-52, 0, .004))
    corpo += flor('#fff1c9', '#d9574f', olha(p, (-.75, -.65, .1)), .032, 6)
    chapeu = [torno([(.0, .090, .090), (-.004, .100, .100), (-.002, .165, .158), (.008, .172, .165), (.014, .165, .158), (.016, .098, .098), (.022, .104, .104), (.050, .102, .102), (.054, .099, .099), (.130, .112, .112), (.146, .108, .108), (.150, .090, .090), (.150, 0, 0)],
                    ['#33303c'] * 5 + ['#d9574f'] * 2 + ['#d9574f'] + ['#3d3947'] * 4, 22, T(.045, .010, 1.050) @ G('Y', 9) @ G('X', -5))]
    sf_ = funde(0, f, foc)
    ore = [massa(pelo, tira(.010, bola((.205, .040, .985), (.050, .030, .050), G('Y', 30)), bola((.212, .012, .988), (.028, .018, .028))), 100, .007, .3, alcance=.02)]
    return vizinho('capivara', f, pelo, corpo, [manga(terno, .052, .046, -.170, '#fff4e2', .016), mao(pelo, 130)],
                   [cano('#34496d', .098, .050, .064, '#34496d'), *bota('#5b3f34', '#3a2a27', .125)], olho=(.150, .872, .084), boca=(sf_, .660, .062), bochecha=(.212, .765, .044),
                   extra=[massa(claro, foc, 230, .010, .15, f), *chapeu, massa('#a06a48', recorta(.014, cresce(foc, .006), bola((0, -.33, .784), (.108, .13, .040))), 120, .008, 0, foc),
                          *[massa('#4a3026', bola(frente(foc, s * .044, .772, .006)[0], (.017, .009, .009), G('Y', s * -28)), 30, .005, 0) for s in (1, -1)]],
                   orelhas=(ore, (.190, .035, .955)), w=w)


def gato():
    """Nino, o pescador: chapeu de palha, colete de bolsos e botas."""
    pelo, risca, claro, bota_, col = '#93a7bd', '#66798f', '#fff3e2', '#4f8a72', '#c79f5c'
    f = cabeca(.276, .245, .238, .130, .142)
    foc = funde(.014, bola((.034, -.232, .690), (.046, .036, .036)), bola((-.034, -.232, .690), (.046, .036, .036)), bola((0, -.205, .665), (.040, .045, .028)))
    riscas = funde(0, *[lambda P, g=gomo([(x0, 0, z0, .019), (x1, 0, z1, .010)]): g(P * (1, 0, 1)) for x0, z0, x1, z1 in
                        ((s * x0, z0, s * x1, z1) for s in (1, -1) for x0, z0, x1, z1 in ((.320, .800, .225, .786), (.320, .742, .222, .738)))])
    reg = lambda P: np.maximum(riscas(P), P[:, 1] - .05)
    corpo = corpo_blusa([(.270, '#fff3e2'), (.300, '#4f86b8'), (.335, '#fff3e2'), (.365, '#4f86b8'), (.6, '#fff3e2')], .008, .218, gola='#4f86b8') + [quadril('#5d6b80')]
    ab = lambda z: 24 + 22 * max(0, (z - .36) / .16)
    sc = no_tronco(.018)
    corpo.append(pano(lambda u, z, o: sc(ab(z) + (360 - 2 * ab(z)) * u, z, o), np.linspace(0, 1, 23), np.linspace(.222, .500, 7), col))
    for s in (1, -1):
        corpo += [pano(no_tronco(.026), np.linspace(s * 53 - 17, s * 53 + 17, 4), np.linspace(.240, .295, 3), '#b0874a'), pano(no_tronco(.031), np.linspace(s * 53 - 19, s * 53 + 19, 4), np.linspace(.286, .306, 2), '#d9b476'),
                  pano(no_tronco(.026), np.linspace(s * 53 - 13, s * 53 + 13, 4), np.linspace(.360, .400, 3), '#b0874a')]
    palha, M = '#f0cf7c', T(0, .030, 1.005) @ G('X', 14)
    chapeu = [torno([(.010, .150, .150), (-.012, .285, .270), (-.006, .298, .282), (.004, .290, .275), (.026, .180, .172), (.030, .176, .168), (.056, .172, .164), (.060, .167, .160), (.105, .148, .142), (.128, .110, .105), (.136, 0, 0)],
                    ['#d9b05c', '#d9b05c', '#e2bc66', palha, palha, '#d9574f', '#d9574f', palha, palha, palha], 21, M)]
    big = [tubo('#fffaf0', [(s * .075, -.262, z, .0022), (s * .200, -.262, z + d, .0024), (s * .290, -.215, z + d * 1.7, .0014)], 3, 4) for s in (1, -1) for z, d in ((.700, .010), (.683, -.008))]
    ore = orelha([(.170, .02, .965, .072), (.205, .02, 1.055, .046), (.225, .02, 1.130, .014)], pelo, '#f5b3ac', 110, .02, 1.8)
    rabo = gomo(curva([(0, .110, .220, .026), (-.040, .210, .205, .030), (-.130, .270, .270, .030), (-.160, .275, .390, .029), (-.120, .270, .480, .026)], 12))
    return vizinho('gato', f, pelo, corpo, [manga('#fff3e2', .048, .054, -.095, '#4f86b8'), mao(pelo, 165, ombro=.034)],
                   [cano('#5d6b80', .150, .046, .062), *bota(bota_, '#3f5f52', .185, '#6fae92')], boca=(funde(0, f, foc), .672, .048),
                   extra=[mancha(f, reg, risca, 120, .011), massa(claro, foc, 140, .008, .15, f, alcance=.02), massa('#e88a86', bola((0, -.268, .712), (.017, .011, .012)), 40, .005, 0), *big, *chapeu],
                   orelhas=(ore, (.170, .02, .970)),
                   esconde=recorta(0, plano((0, .242, -.970), -.998), bola((0, .02, 1.05), (.150, .140, .20))), tris=440,
                   cauda=([massa(pelo, rabo, 130, .009, .1), massa(risca, recorta(.004, cresce(rabo, .004), plano((0, 0, -1), -.425)), 50, .008, 0)], (0, .115, .220)))


def coruja():
    """Dra. Olivia: jaleco, oculos redondos, tufos e penas nos bracos."""
    pena, disco, escura, laranja, jaleco = '#a87a5c', '#fbe9cf', '#855a43', '#f2a04a', '#fff8ea'
    f = cabeca(.275, .245, .245, .120, .145)
    reg = lambda P: funde(.03, bola((.100, 0, .775), (.128, 9, .125)), bola((-.100, 0, .775), (.128, 9, .125)), bola((0, 0, .690), (.105, 9, .070)))(P * (1, 0, 1)) * 1.0
    reg_ = lambda P: np.maximum(reg(P), P[:, 1])
    cara = mancha(f, reg_, disco, 210)
    sup = funde(0, f, recorta(.003, cresce(f, .007), reg_))
    corpo = corpo_blusa([(.6, '#8fc7d8')], .006, .225, gola='#74b3c7') + [quadril('#5d7f9a')]
    ab = lambda z: 9 + 20 * max(0, (z - .37) / .15)
    sj = lambda off: (lambda a, z, o: (lambda b: (b[0] * (1 + .22 * max(0, .26 - z) / .1), b[1] * (1 + .22 * max(0, .26 - z) / .1), z))(no_tronco(off)(a, max(z, .20), o)))
    corpo.append(pano(lambda u, z, o: sj(.018)(ab(z) + (360 - 2 * ab(z)) * u, z, o), np.linspace(0, 1, 25), np.linspace(.135, .520, 9), jaleco))
    for s in (1, -1):
        corpo.append(pano((lambda s: lambda u, z, o: sj(.024)(s * (ab(z) + (u if s > 0 else 15 - u)), z, o))(s), np.linspace(0, 15, 4), np.linspace(.395, .520, 5), '#efe0c4'))
        corpo.append(pano(sj(.024), np.linspace(s * 45 - 15, s * 45 + 15, 4), np.linspace(.205, .262, 3), '#efe0c4'))
    corpo += [botao(sj(.018), 14, z, '#74b3c7', .009) for z in (.235, .295, .350)]
    corpo += [pano(no_tronco(.026), np.linspace(-44, -26, 3), np.linspace(.418, .432, 2), '#58b368'), pano(no_tronco(.026), np.linspace(-38.5, -31.5, 2), np.linspace(.404, .446, 3), '#58b368')]
    aro = []
    for s in (1, -1):
        pts = []
        for t in np.arange(14) * math.pi / 7:
            pts.append((*frente(sup, s * .104 + .078 * math.cos(t), .775 + .078 * math.sin(t), .020)[0], .0065))
        aro.append(tubo('#d9574f', pts, 4, 0, True))
        q = frente(sup, s * .180, .790, .020)[0]
        aro.append(tubo('#d9574f', [(*q, .006), (s * .262, -.120, .805, .006), (s * .285, .0, .810, .005)], 5, 5))
    a, b = frente(sup, .030, .800, .021)[0], frente(sup, 0, .808, .026)[0]
    aro.append(tubo('#d9574f', [(*a, .006), (*b, .006), (-a[0], a[1], a[2], .006)], 5, 5))
    bico = massa(laranja, funde(.006, bola((0, -.262, .738), (.026, .028, .022)), gomo([(0, -.268, .735, .016), (0, -.280, .708, .006)])), 80, .006, .1)
    testa = mancha(f, lambda P: np.maximum(gomo([(0, 0, .985, .034), (0, 0, .885, .008)])(P * (1, 0, 1)), P[:, 1]), escura, 60)
    ore = [massa(escura, achata(funde(.008, gomo(curva([(.120, .0, .985, .046), (.180, .0, 1.055, .034), (.245, .0, 1.120, .011)], 7)), gomo(curva([(.150, .0, .960, .046), (.215, .0, 1.010, .030), (.275, .0, 1.045, .011)], 7))), 0, 1.5), 130, .009, .3)]
    penas = [massa(pena, funde(.006, *[achata(gomo([(.030, .0, z, .024), (.066, .0, z - .040, .020), (.082, .0, z - .072, .008)]), 0, 1.6) for z in (-.060, -.092, -.124)]), 150, .008, .35, alcance=.02)]
    pe = [massa(laranja, funde(.012, *[gomo([(0, 0, .030, .022), (x, y, .020, .020)]) for x, y in ((0, -.085), (.040, -.070), (-.040, -.070), (0, .040))], gomo([(0, 0, .030, .024), (0, .002, .125, .023)])), 170, .008, .25, alcance=.02), canela(laranja, .115, .300, .022, .027)]
    cauda = [massa(escura, funde(.008, *[achata(gomo([(x * .4, .130, .235, .030), (x, .215, .165, .026)]), .17, 1.2) for x in (-.050, 0, .050)]), 120, .009, .35)]
    return vizinho('coruja', f, pena, corpo, [manga(jaleco, .050, .050, -.135, '#efe0c4'), *penas, mao(pena, 165, ombro=.030)],
                   [cano('#5d7f9a', .200, .050, .061), *pe], olho=(.104, .775, .090), boca=(None, .672, .046), bochecha=(.196, .690, .044),
                   sup=sup, esconde=reg_, tris=420, extra=[cara, testa, bico, *aro], orelhas=(ore, (.130, 0, .980)), cauda=(cauda, (0, .125, .235)))


def ovelha():
    """Flora, a florista: la' em nuvem, flor na cabeca e avental."""
    la, cara, blusa, verde = '#fff4e0', '#f3cfae', '#f3a3b2', '#74b86c'
    f = cabeca(.255, .232, .235, .112, .136, .805)
    nuvem = []
    for i in range(22):
        el = math.degrees(math.asin(1 - 1.45 * (i + .5) / 22))
        az = (i * 137.508) % 360
        d = min(az, 360 - az)
        if el >= (44 if d < 45 else 44 - (d - 45) * 1.0 if d < 95 else -6 - (d - 95) * .28):
            nuvem.append(bola(na_cabeca(f, az, el, .020), .098 + .012 * math.sin(i * 2.4)))
    nuvem += [bola(na_cabeca(f, a, e, .022), q) for a, e, q in ((0, 42, .066), (30, 38, .060), (-30, 38, .060), (56, 26, .054), (-56, 26, .054), (74, 6, .048), (-74, 6, .048))]
    lan = funde(.014, bola((0, .03, .835), (.262, .235, .235)), *nuvem)
    lan = recorta(.010, lan, lambda P: -np.minimum(9, funde(.02, bola((0, -.30, .730), (.225, .245, .185)), bola((0, -.12, .60), (.20, .20, .10)))(P)))
    corpo = corpo_blusa([(.6, blusa)], .010, .200, gola='#fff3e4') + avental(verde, bolso='#9ad18e', fita='#5fa35a', saia=(-60, 60, .246, .345))
    corpo.append(torno([an(.20, .002), (.128, .170, .175), (.118, .194, .200), (.115, .202, .209), (.128, .202, .208), (.165, .188, .202), (.210, .166, .166), an(.250, .008)], ['#c97e8e', '#fff3e4', '#fff3e4', '#fff3e4', blusa, blusa, blusa], 24))
    p, n = np.array(no_tronco(.024)(0, .415, 0)), (0, -1, .15)
    corpo += flor('#fff3d8', DESTAQUE, olha(p, n), .034)
    q = na_cabeca(lan, 42, 46, .004)
    enfeite = flor('#f27f8f', '#ffe08a', olha(q, direcao(42, 40)), .062) + flor('#fff0c0', '#f2a04a', olha(na_cabeca(lan, 66, 34, .002), direcao(66, 28)), .042)
    folha = massa(verde, achata(gomo([(0, 0, 0, .014), (0, 0, .045, .020), (0, 0, .085, .006)]), 0, 1.8), 44, .006, 0)
    enfeite.append(move(folha, T(*na_cabeca(lan, 28, 56, -.004)) @ G('Y', -60) @ G('X', 20)))
    ore = orelha([(.225, .0, .800, .030), (.300, .0, .785, .044), (.365, .0, .735, .026)], cara, '#f0a59b', 100, 0, 1.7)
    bufa = massa(la, funde(.012, *[bola((math.cos(a) * .026, math.sin(a) * .026, z), .036) for i, z in enumerate((-.120, -.090)) for a in np.arange(4) * math.pi / 2 + i * .8]), 110, .009, .4, alcance=.02)
    rabo = massa(la, funde(.01, *[bola((x, .150 + y, .215 + z), .036) for x, y, z in ((0, .040, 0), (.028, .020, .010), (-.028, .020, .010), (0, .022, .032), (0, .022, -.026))]), 110, .009, .4)
    return vizinho('ovelha', f, cara, corpo, [manga(blusa, .052, .058, -.080, '#fff3e4'), bufa, mao(cara, 165, ombro=.032)],
                   [canela(cara), *bota('#8a5a44', '#5b3f34', .150, '#a87358')], olho=(.106, .775, .090), boca=(None, .662, .052), bochecha=(.176, .690, .046),
                   extra=[massa(la, lan, 540, .010, .45, cresce(f, -.004), alcance=.03), ponto(f, 0, .712, '#d98a80', .014), *enfeite], orelhas=(ore, (.225, 0, .800)), cauda=([rabo], (0, .130, .215)), tris=380, esconde=lan)


def porco():
    """Chico, o feirante: boina e avental listrado."""
    pelo, foci, w = '#f8bcb4', '#f09a98', 1.10
    f = cabeca(.278, .248, .245, .135, .150)
    foc = recorta(.020, bola((0, -.225, .712), (.074, .110, .056)), plano((0, -1, 0), .292))
    corpo = corpo_blusa([(.6, '#fff3e0')], .010, .205, w, gola='#f0dcbd') + [quadril('#6b7a4a', .006, w)] + avental('#5fae6a', w, listra='#fff6e2', fita='#4b9357')
    boina = [move(massa('#c9574c', funde(.02, bola((0, 0, .030), (.190, .180, .052)), bola((0, 0, 0), (.150, .145, .040))), 200, .011, .3), T(-.030, .020, 1.026) @ G('Y', -10) @ G('X', -6)),
             move(torno([(-.004, .008, .008), (.024, .007, .007), (.026, 0, 0)], '#a8443c', 7), T(-.030, .020, 1.026) @ G('Y', -10) @ G('X', -6) @ T(0, 0, .078))]
    narinas = [massa('#b9605f', bola((s * .026, -.291, .714), (.012, .008, .017)), 30, .005, 0) for s in (1, -1)]
    ore = orelha([(.165, -.010, .985, .056), (.220, -.040, 1.000, .054), (.262, -.075, .945, .034), (.272, -.090, .890, .013)], pelo, None, 120, -.04, 1.35)
    t = np.linspace(0, 1, 15)
    rabo = tubo(foci, [(.028 * math.sin(a * 11), .128 * w + .012 + a * .070, .235 + .028 * math.cos(a * 11) + a * .02, .0125 - .005 * a) for a in t], 6, 15)
    return vizinho('porco', f, pelo, corpo, [manga('#fff3e0', .052, .056, -.098, '#f0dcbd'), mao(pelo, 165, ombro=.036)],
                   [canela(pelo), cano('#6b7a4a', .252, .060, .064, '#83945c'), *bota('#7d5a45', '#4f3a30', .145)], boca=(None, .632, .052), bochecha=(.196, .690, .052), olho=(.116, .800, .090),
                   extra=[massa(foci, foc, 150, .008, .1, f), *narinas, *boina], orelhas=(ore, (.165, -.005, .985)), cauda=([rabo], (0, .128, .235)), w=w)


def urso():
    """Tiao, dos lanches: grandao, lenco no pescoco e avental de chapeiro."""
    pelo, claro, w = '#a8734e', '#edcda3', 1.14
    f = cabeca(.284, .250, .245, .130, .150)
    foc = bola((0, -.212, .695), (.090, .066, .064))
    corpo = corpo_blusa([(.6, '#5b87b5')], .010, .205, w) + [quadril('#4a4f63', .006, w)] + avental('#fff2dc', w, bolso='#f2dcb6', fita='#e8c98e')
    corpo.append(massa('#d9574f', funde(.012, gomo([(math.sin(a) * .100, -.004 - math.cos(a) * .092, .512 - .018 * math.cos(a), .025) for a in np.linspace(-math.pi, math.pi, 15)]),
                                        bola((0, -.118, .484), .020), gomo([(.008, -.122, .478, .014), (.046, -.142, .430, .020)]), gomo([(-.008, -.122, .478, .014), (-.046, -.142, .430, .020)])), 320, .009, .35, alcance=.02))
    ore = [massa(pelo, tira(.012, bola((.190, .010, 1.000), (.078, .044, .078)), bola((.196, -.040, 1.004), (.045, .034, .045))), 130, .009, .2, alcance=.02),
           massa(claro, bola((.194, -.008, 1.002), (.045, .012, .045)), 44, .008, 0)]
    topete = massa(pelo, funde(.01, gomo([(0, -.05, 1.04, .030), (.020, -.075, 1.090, .014)]), gomo([(-.030, -.04, 1.04, .028), (-.030, -.06, 1.080, .013)])), 60, .008, .2)
    return vizinho('urso', f, pelo, corpo, [manga('#5b87b5', .056, .060, -.092, '#4a739e'), mao(pelo, 175, ombro=.040, punho=.034)],
                   [cano('#4a4f63', .250, .061, .065, '#5e647c'), *pata(pelo, '#7d5237', 1.06)], boca=(funde(0, f, foc), .672, .056), olho=(.120, .800, .088), bochecha=(.200, .705, .050),
                   extra=[massa(claro, foc, 130, .009, .1, f), massa('#4a2f28', bola((0, -.274, .722), (.030, .018, .020)), 50, .006, 0), topete], orelhas=(ore, (.175, .010, .955)),
                   cauda=([massa(pelo, bola((0, .175, .225), .046), 60, .009, 0)], (0, .140, .225)), w=w)


def cachorra():
    """Mel: orelhas caidas, mancha no olho, laco e vestido de bolinhas."""
    pelo, caramelo, claro, vest = '#fbe3bd', '#c4824f', '#fff6e8', '#ef7f7a'
    f = cabeca(.268, .245, .242)
    foc = funde(.016, bola((0, -.225, .698), (.070, .062, .050)), bola((0, -.195, .665), (.052, .050, .030)))
    reg = lambda P: np.maximum(bola((.125, 0, .815), (.098, 9, .125), None)(P * (1, 0, 1)), P[:, 1] + .02)
    sup = funde(0, f, recorta(.003, cresce(f, .007), reg))
    corpo = corpo_blusa([(.6, vest)], .010, .210, gola='#fff3e4')
    corpo.append(torno([an(.21, .002), (.130, .174, .188), (.121, .200, .216), (.118, .209, .225), (.130, .208, .223), (.165, .191, .222), (.215, .170, .194), (.265, .156, .150), an(.310, .012)], ['#c25f5c', '#fff3e4', '#fff3e4', '#fff3e4'] + [vest] * 4, 26))
    corpo.append(torno([an(.306, .008), an(.309, .019), an(.329, .019), an(.332, .008)], '#fff3e4', 22))
    saia_s = lambda a, z, o: ((np.interp(z, [.130, .165, .215, .265], [.208, .191, .170, .156]) + o) * math.sin(math.radians(a)), -(np.interp(z, [.130, .165, .215, .265], [.223, .222, .194, .150]) + o) * math.cos(math.radians(a)), z)
    corpo += [botao(saia_s, a, z, '#fff3e4', .012, .001) for i in range(9) for a, z in ((i * 40 + 5, .170), (i * 40 + 25, .222))]
    corpo += [botao(no_tronco(.010), a, z, '#fff3e4', .010, .001) for a, z in ((-28, .370), (0, .400), (28, .370), (-14, .455), (18, .450), (150, .38), (180, .42), (210, .38))]
    def laco(M, k):
        g = funde(.008, bola((.046, 0, 0), (.044, .020, .034), G('Y', -16)), bola((-.046, 0, 0), (.044, .020, .034), G('Y', 16)), bola((0, -.004, 0), (.017, .021, .018)))
        return move(massa('#5b9fd6', g, 170, .008, .35, alcance=.02), M @ Matrix.Scale(k, 4))
    ore = orelha([(.180, .020, .985, .042), (.262, .020, .960, .056), (.310, .015, .850, .066), (.305, .010, .740, .040)], caramelo, None, 150, .015, 1.5)
    rabo = massa(caramelo, gomo(curva([(0, .110, .240, .026), (.010, .190, .280, .034), (.030, .235, .370, .036), (.060, .225, .455, .014)], 9)), 130, .009, .1)
    return vizinho('cachorra', f, pelo, corpo, [manga(vest, .052, .058, -.072, '#fff3e4'), mao(pelo, 165, ombro=.033)],
                   [canela(pelo), *tenis('#5b9fd6')], boca=(funde(0, f, foc), .672, .052), sup=sup, esconde=reg, olho=(.110, .790, .090),
                   extra=[mancha(f, reg, caramelo, 110), massa(claro, foc, 130, .008, .1, f), massa('#4a2f28', bola((0, -.281, .722), (.024, .015, .016)), 44, .005, 0),
                          laco(T(-.120, -.110, 1.045) @ G('Y', -22) @ G('X', -14), 1.45)], orelhas=(ore, (.185, .015, .985)), cauda=([rabo], (0, .118, .240)))


def esquilo():
    """Nino, o carteiro: bone' azul, bolsa de cartas a tiracolo e rabao enrolado."""
    pelo, creme, escuro, azul, forte = '#c9753f', '#fff0d9', '#8a4a2a', '#4f8fc4', '#34699a'
    f = cabeca(.264, .245, .240, .134, .150)
    foc = funde(.014, bola((.032, -.232, .690), (.044, .036, .036)), bola((-.032, -.232, .690), (.044, .036, .036)), bola((0, -.205, .662), (.040, .045, .030)))
    reg = funde(.03, bola((.140, -.180, .672), (.112, .16, .078), G('Y', 20)), bola((-.140, -.180, .672), (.112, .16, .078), G('Y', -20)), bola((0, -.12, .62), (.15, .18, .09)))
    sup = funde(0, f, recorta(.003, cresce(f, .007), reg))
    corpo = corpo_blusa([(.6, azul)], .010, .212, barra=forte, gola='#fff3e0') + [quadril('#6b5a4c')]
    corpo += [botao(no_tronco(.010), 0, z, DESTAQUE, .009) for z in (.300, .365, .430)]
    # alca de couro na diagonal (do ombro direito 'a bolsa do lado esquerdo) e a bolsa com cartas
    zf = lambda a: .372 + .112 * math.cos(math.radians(a + 66))
    alca = lambda a, v, o: no_tronco(.020)(a, zf(a) + v, o)
    corpo.append(pano(alca, np.linspace(-180, 180, 29), [-.014, .014], '#8a5a3a'))
    B = T(.158, -.030, .252) @ G('Z', 76) @ G('X', 4)
    bolsa = lambda P_: (lambda q: np.linalg.norm(np.maximum(np.abs(q - (0, 0, 0)) - (.062, .018, .046), 0), axis=1) - .016)((P_ - np.array(B.translation)) @ np.array(B)[:3, :3])
    corpo.append(massa('#c08a55', bolsa, 100, .009, .12))
    tampa = recorta(.004, cresce(bolsa, .007), lambda P_: -((P_ - np.array(B.translation)) @ np.array(B)[:3, :3])[:, 2] - .004)
    corpo.append(massa('#a06b3c', tampa, 90, .009, 0, bolsa))
    def env(x, y, z, g, c):  # carta: caixinha fina, com o topo para fora da bolsa
        q = [(a * .040, b * .005, k * .030) for k in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return move(monta(q, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [c] * 5), B @ T(x, y, z) @ G('Y', g))
    corpo += [env(-.012, .012, .070, -9, '#fff8ea'), env(.018, -.004, .062, 10, '#ffe2b8')]
    q = B @ Vector((0, -.044, .004))
    corpo.append(move(massa(DESTAQUE, bola((0, 0, 0), (.013, .013, .007)), 26, .005, 0), olha(q, B.to_3x3() @ Vector((0, -1, 0)))))
    # bone': copa macia, aba para a frente e plaquinha com envelope
    M = T(.0, .012, 1.000) @ G('X', -7) @ G('Y', 3)
    copa = recorta(.012, bola((0, 0, .010), (.212, .206, .128)), plano((0, 0, -1), .012))
    aba = recorta(.006, tira(.004, bola((0, -.150, -.004), (.170, .160, .034)), bola((0, -.150, -.028), (.160, .152, .034))), plano((0, 1, 0), -.090))
    bone = [move(massa(azul, copa, 170, .010, .1), M), move(massa(forte, aba, 90, .008, .1), M),
            move(torno([(-.018, .219, .213), (.026, .218, .212), (.030, .196, .190)], forte, 18), M),
            *[move(botao(lambda a, b, o: frente(copa, a, b, o)[0], 0, .070, c, q, d), M) for c, q, d in ((DESTAQUE, .034, .003), ('#fff8ea', .022, .008))],
            move(torno([(.128, .015, .015), (.140, .015, .015), (.148, 0, 0)], forte, 8), M)]
    pts = [(.158, .02, .950, .062), (.186, .02, 1.035, .048), (.204, .02, 1.110, .020)]
    ore = orelha(pts, pelo, '#f3b79f', 100, .02, 1.8)
    ore.append(massa(escuro, achata(funde(.006, gomo([(.200, .02, 1.095, .024), (.212, .02, 1.165, .008)]), gomo([(.194, .02, 1.09, .020), (.186, .02, 1.150, .007)])), .02, 1.6), 50, .007, .1))
    # rabao: sobe colado nas costas, enrola para fora no alto
    rab = [(0, .110, .230, .036), (0, .215, .215, .060), (0, .320, .300, .092), (0, .345, .440, .108), (0, .325, .590, .110), (0, .350, .710, .092), (0, .430, .755, .062), (0, .470, .710, .034)]
    rabo_f = achata(gomo(curva(rab, 14)), .3, 1.0)
    faixa = lambda P_: np.maximum(np.abs(P_[:, 0]) - .036, .300 - P_[:, 1] - 9 * (P_[:, 2] > .70))
    dentes = [massa('#fffaf0', recorta(.004, bola((s * .0085, -.262, .652), (.0085, .010, .017)), plano((0, 0, 1), .668)), 24, .005, 0) for s in (1, -1)]
    return vizinho('esquilo', f, pelo, corpo, [manga(azul, .048, .054, -.095, forte), mao(pelo, 165, ombro=.034)],
                   [cano('#6b5a4c', .250, .057, .062, '#87735f'), *pata(creme, '#d9b48f')], boca=(funde(0, sup, foc), .676, .046), sup=sup, esconde=reg, tris=420, olho=(.112, .802, .092), bochecha=(.188, .690, .046),
                   extra=[mancha(f, reg, creme, 170), massa(creme, foc, 110, .008, .15, f, alcance=.02), massa('#4a2c22', bola((0, -.270, .714), (.018, .012, .013)), 40, .005, 0), *dentes, *bone],
                   orelhas=(ore, (.158, .02, .955)),
                   cauda=([massa(pelo, rabo_f, 300, .012, .12, pinta=lambda V, N: mistura(pelo, '#e39a5c', np.clip(np.minimum((V[:, 1] - .30) / .08, (V[:, 2] - .30) / .10), 0, 1)))], (0, .120, .230)))


def tartaruga():
    """Dona Lentilha: casco nas costas, oculos na ponta do nariz, xale de croche' e coque."""
    pele_, claro, casco, linha, xale, saia = '#8fcfae', '#e2f3cf', '#8a6242', '#c79a62', '#b583c9', '#5f7fa6'
    w = 1.06
    f = funde(.09, bola((0, .005, .815), (.258, .245, .238)), bola((.116, -.055, .712), .140), bola((-.116, -.055, .712), .140), bola((0, -.075, .672), (.130, .140, .108)))
    foc = bola((0, -.205, .690), (.092, .078, .054))
    corpo = corpo_blusa([(.6, '#fff0d6')], .008, .222, w, gola='#fff8ea')
    # saia comprida
    corpo.append(torno([an(.21, .002, w), (.110, .168, .180), (.098, .192, .204), (.094, .203, .215), (.106, .204, .216), (.118, .200, .212), (.160, .186, .206), (.215, .172, .192), (.262, .166, .160), an(.300, .018, w), an(.316, .006, w)],
                       ['#48648a', '#fff0d6', '#fff0d6', '#fff0d6', '#fff0d6'] + [saia] * 5, 20))
    # casco: domo com gomos e borda clara, atras
    domo = funde(.02, bola((0, .150, .345), (.205, .135, .205)))
    domo = recorta(.020, domo, plano((0, -1, 0), -.098))
    corpo.append(massa(linha, domo, 230, .012, .1))
    tras = lambda x, z: frente(lambda P_: domo(P_ * (1, -1, 1)), x, z, 0.0)  # superficie vista de costas
    for x, z, q in [(0, .345, .066), *[(math.sin(a) * .116, .345 + math.cos(a) * .118, .054) for a in np.arange(6) * math.pi / 3]]:
        p, n = tras(x, z)
        # gomo: hexagono bombeado, deitado no casco
        corpo.append(move(monta([(math.cos(t) * q * k, math.sin(t) * q * k, h) for k, h in ((1.0, -.010), (.93, .010), (.55, .019)) for t in np.arange(6) * math.pi / 3] + [(0, 0, .021)],
                                [(i + 6 * k, (i + 1) % 6 + 6 * k, (i + 1) % 6 + 6 * k + 6, i + 6 * k + 6) for k in range(2) for i in range(6)] + [(12 + i, 12 + (i + 1) % 6, 18) for i in range(6)], [casco] * 6 + [casco] * 6 + ['#9d7450'] * 6),
                          T(p[0], -p[1], p[2]) @ Vector((n[0], -n[1], n[2])).to_track_quat('Z', 'Y').to_matrix().to_4x4()))
    corpo.append(massa('#e3c288', recorta(.010, bola((0, .112, .345), (.232, .040, .232)), lambda P_: -bola((0, .112, .345), (.180, .2, .180))(P_)), 170, .010, .1))
    # xale: nos ombros, com bico na frente, franja clara e broche
    xs = no_tronco(.026, w)
    b0 = lambda a: .388 + .052 * math.cos(math.radians(a) * 2) * (1 if abs(a) > 90 else -1) - .035 * math.exp(-(a / 26) ** 2)
    corpo.append(pano(lambda a, u, o: xs(a, b0(a) + (.528 - b0(a)) * u, o + .012 * (1 - u)), np.linspace(-180, 180, 25), [0, .14, .30, .46, .62, 1], lambda i, j: ('#fff0d6', xale, '#9a68b0', xale, xale)[j]))
    p = np.array(xs(0, .420, .014))
    corpo += flor('#ffd873', '#e2705a', olha(p, (0, -1, .2)), .026, 5)
    # oculos meia-lua, baixos
    s2, aro = funde(0, f, foc), []
    for s in (1, -1):
        pts = [(*frente(s2, s * .098 + .060 * math.cos(t), .752 + .050 * math.sin(t), .024)[0], .0058) for t in np.arange(16) * math.pi / 8]
        aro.append(tubo('#c9953a', pts, 3, 0, True))
        q = frente(s2, s * .156, .764, .024)[0]
        aro.append(tubo('#c9953a', [(*q, .0055), (s * .250, -.110, .800, .0055), (s * .272, .0, .815, .0045)], 4, 4))
    a, b = frente(s2, .040, .762, .024)[0], frente(s2, 0, .770, .026)[0]
    aro.append(tubo('#c9953a', [(*a, .0055), (*b, .0055), (-a[0], a[1], a[2], .0055)], 4, 4))
    # cabelinho branco de vovo': coque com fita e franja repartida
    cabelo = funde(.022, recorta(.02, cresce(f, .016), lambda P_: .960 + .30 * np.maximum(0, -P_[:, 1] - .02) - .46 * np.maximum(0, P_[:, 1]) - P_[:, 2]), bola((0, .060, 1.085), (.092, .088, .074)),
                   *[bola(na_cabeca(f, s * a_, e_, .008), r_) for s in (1, -1) for a_, e_, r_ in ((18, 58, .052), (44, 50, .054), (70, 42, .052))])
    coque = tubo(xale, [(math.sin(t) * .080, .052 + math.cos(t) * .078, 1.044, .014) for t in np.arange(12) * math.pi / 6], 5, 0, True)
    narinas = [massa('#5f9c80', bola(frente(foc, s * .020, .716, .001)[0], (.007, .005, .008)), 14, .004, 0) for s in (1, -1)]
    pinta = lambda V, N: mistura(pele_, claro, np.clip((.700 - V[:, 2]) / .05, 0, 1) * (V[:, 1] < 0))
    rabo = massa(pele_, gomo([(0, .120, .165, .036), (0, .215, .140, .022), (0, .250, .150, .010)]), 50, .010, 0)
    return vizinho('tartaruga', f, pele_, corpo, [manga('#fff0d6', .050, .054, -.150, '#e9d3a8'), mao(pele_, 140)],
                   [canela(pele_), *pata(pele_, '#5f9c80', 1.05)], olho=(.112, .815, .086), boca=(s2, .652, .050), bochecha=(.192, .712, .048), pinta=pinta, tris=400,
                   extra=[massa(pele_, foc, 110, .010, .06, f, pinta=pinta), *aro, *narinas, massa('#f7f1e6', cabelo, 330, .011, .28, cresce(f, -.004), alcance=.025), coque],
                   cauda=([rabo], (0, .118, .170)), w=w)


def pinguim():
    """Picole': gorro de pompom, cachecol comprido, barriga branca e nadadeiras."""
    pena, branco, laranja, gorro, cach = '#3f5876', '#fff8ec', '#f5a63c', '#6fc3c9', '#ef7f7a'
    f = cabeca(.274, .248, .245, .124, .148)
    reg = lambda P_: np.maximum(funde(.03, bola((.098, 0, .782), (.130, 9, .118)), bola((-.098, 0, .782), (.130, 9, .118)), bola((0, 0, .680), (.150, 9, .085)))(P_ * (1, 0, 1)), P_[:, 1])
    sup = funde(0, f, recorta(.003, cresce(f, .007), reg))
    # corpo inteiro de pena, mais gordinho, com a barriga clara
    w = 1.10
    corpo = [torno([(.150, 0, 0), an(.156, -.040, w), an(.172, -.004, w), an(.206, .012, w), an(.255, .018, w), an(.300, .018, w), an(.350, .016, w), an(.400, .012, w), an(.450, .008, w), an(.500, .006, w), an(.545, .004, w)], pena, 22)]
    bar = no_tronco(.0215, w)
    lb = lambda z: 58 * math.sqrt(max(.02, 1 - ((z - .325) / .165) ** 2))
    corpo.append(pano(lambda u, z, o: bar(u * lb(z), z, o), np.linspace(-1, 1, 11), np.linspace(.168, .480, 10), branco, .008))
    # cachecol: rolo no pescoco e ponta comprida com franja
    rolo = gomo([(math.sin(a) * .100, -.004 - math.cos(a) * .092, .508 - .020 * math.cos(a), .034) for a in np.linspace(-math.pi, math.pi, 15)])
    corpo.append(massa(cach, funde(.010, rolo, bola((.048, -.108, .488), (.034, .028, .032))), 300, .010, .25, alcance=.02))
    ponta = lambda dx, d: (lambda u, z, o: tuple(np.array(no_tronco(d, w)(20 + dx + u, z, o))))
    corpo.append(pano(ponta(0, .040), np.linspace(-9, 11, 4), np.linspace(.285, .478, 9), lambda i, j: (cach if (j // 2) % 2 else '#fff3e0') if j < 6 else cach))
    corpo.append(pano(ponta(18, .032), np.linspace(-8, 9, 4), np.linspace(.345, .478, 6), lambda i, j: '#fff3e0' if j in (0, 1) else '#dd6c69'))
    # gorro de la'
    M = T(0, .020, 1.000) @ G('X', -6)
    g_f = recorta(.014, bola((0, 0, .000), (.232, .222, .165)), plano((0, 0, -1), .002))
    listra = lambda V, N: np.where((np.abs(V[:, 2] - .088) < .020)[:, None], cor('#fff3e0'), cor(gorro))
    chapeu = [move(torno([(.030, .226, .216), (.066, .214, .204), (.068, .213, .203), (.104, .186, .177), (.106, .184, .175), (.140, .128, .122), (.162, .060, .058), (.168, 0, 0)], [gorro, gorro, '#fff3e0', '#fff3e0'] + [gorro] * 3, 20), M),
              move(torno([(-.034, .226, .216), (-.040, .244, .234), (-.030, .254, .244), (.022, .252, .242), (.034, .240, .230), (.036, .216, .206)], '#fff3e0', 22), M)]
    pom = [bola((math.cos(a) * r_, math.sin(a) * r_, z), .034) for a, r_, z in [(k * 2.4, .030 * math.sin(.5 + k * .37), .205 + .034 * math.cos(.5 + k * .37)) for k in range(8)]]
    chapeu.append(move(massa(cach, funde(.006, *pom), 130, .009, .4), M))
    bico = massa(laranja, funde(.006, bola((0, -.262, .728), (.040, .034, .018)), gomo([(0, -.268, .727, .017), (0, -.302, .716, .008)])), 80, .006, .05)
    nad = [torno([(z, r, r * .62) for z, r in ((-.300, 0), (-.292, .020), (-.262, .036), (-.215, .043), *[(q_, .045) for q_ in COTOVELO], (-.040, .046), (0, .042), (.022, .030), (.034, 0))], pena, 9),
           ]
    pe = [massa(laranja, recorta(.010, funde(.014, *[gomo([(0, .010, .026, .030), (x, y, .014, .024)]) for x, y in ((0, -.110), (.044, -.092), (-.044, -.092))]), plano((0, 0, -1), 0)), 170, .009, .2, alcance=.02), torno([(.024, .026, .026), (.130, .026, .026)], laranja, 9)]
    pe.append(torno([(.112, .024, .024), (.120, .044, .048), (.150, .056, .062), (.185, .061, .069), (.215, .064, .074), (JOELHO, .066, .078), (.270, .068, .082), (.320, .072, .090), (.385, .070, .086), (.420, .040, .050)], pena, 14))
    rabo = massa(pena, achata(gomo([(0, .125, .195, .046), (0, .215, .165, .030), (0, .240, .172, .012)]), .17, .8), 60, .010, .1)
    return vizinho('pinguim', f, pena, corpo, nad, pe, olho=(.104, .795, .090), boca=(None, .664, .044), bochecha=(.196, .702, .046),
                   sup=sup, esconde=reg, tris=420, extra=[mancha(f, reg, branco, 230), bico, *chapeu], cauda=([rabo], (0, .125, .195)), w=1.0)


LEVE_VIZINHO = {'gato': .72, 'coruja': .68, 'ovelha': .72, 'cachorra': .74}  # os mais enfeitados; os outros .78
BONECOS = [(jogador, 5000), *[(f, 4500) for f in (coelho, raposa, capivara, gato, coruja, ovelha, porco, urso, cachorra, esquilo, tartaruga, pinguim)]]
if __name__ == '__main__' and os.environ.get('SO'):  # conferencia rapida: SO=jogador,urso python personagens.py (sai em $SAIDA)
    BONECOS = [b for b in BONECOS if b[0].__name__ in os.environ['SO'].split(',')]
    lib.OUT = os.environ['SAIDA']


# ---------- montagem ----------

if __name__ == '__main__':  # bichos.py aproveita as formas daqui
    reset()
    FILA = []
    for x, (f, limite) in enumerate(BONECOS):
        LEVE, CAB = (1.0, 1.0) if f is jogador else (LEVE_VIZINHO.get(f.__name__, .78), CAB_VIZINHO)
        FILA.append((f(), x * 1.1, limite))
    for raiz, x, limite in FILA:
        raiz.location.x = x
        n, det = 0, []
        for o in raiz.children_recursive:
            nome = o.name.split('.')[0]
            if o.type == 'MESH' and (not nome.startswith(('hair_', 'top_', 'bottom_')) or nome in PADRAO):
                o.data.calc_loop_triangles()
                n += len(o.data.loop_triangles)
                det.append(f'{nome} {len(o.data.loop_triangles)}')
        print(f'{raiz.name}: {n} triangulos' + (f'  ATENCAO: limite {limite}' if n > limite else ''))
        print('  ', ', '.join(det))
    bpy.context.view_layer.update()
    export('personagens')
