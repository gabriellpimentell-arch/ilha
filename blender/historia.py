import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from praca import *
from barracas import sombreia, so_o_visto
from contextlib import contextmanager
from mathutils.geometry import tessellate_polygon

# Ilha com historia -> assets/historia.glb: ruinas da enchente, obras, porto, pier e barquinho.
# Frente = -Y, origem no chao no centro da pegada. Tudo bonito dos quatro lados: a camera gira.
# Cada modelo e' uma Peca (a Obra de praca.py com uma pilha de matrizes): `with m.em(girar(...)):` monta no lugar.

AZUL, AZUL2, CUME = '#5b7fae', '#7b9cc6', '#41618e'
REBOCO, REBOCO2 = '#f0dcb4', '#fff3da'
UMIDO, RISCA = '#ddcaa3', '#fffaea'                 # reboco abaixo da marca da agua e a risca que ela deixou
TABUA, TABUA2 = '#b98350', '#e2b57e'
VIGA, VIGA2 = '#8f6140', '#c4925f'
PEDRA, PEDRA2 = '#c9c0ae', '#efe6d3'
CORDA, CORDA2 = '#cfae78', '#f0d9a8'
MARCA = 1.02                                         # altura da risca da agua


class Peca(Obra):
    def __init__(self, semente=1, var=.05):
        super().__init__(semente, var)
        self.m = Matrix()

    @contextmanager
    def em(self, M):
        velha, self.m = self.m, self.m @ M
        try:
            yield self
        finally:
            self.m = velha

    def add(self, verts, faces, cores, normais):
        r = self.m.to_3x3()
        ns = [r @ Vector(n) for n in normais]
        super().add([self.m @ Vector(p) for p in verts], faces, cores, [n.normalized() if n.length > .1 else n for n in ns])

    # ---------- pecas soltas ----------
    def viga(self, a, b, w=.1, h=.12, cor=VIGA, top=VIGA2, q=(0, 0), ref=(0, 0, 1)):
        """Madeira de a ate' b. q = (inicio, fim): 1 = ponta lascada (madeira clara por dentro)."""
        a, b, ref = Vector(a), Vector(b), Vector(ref)
        t = (b - a).normalized()
        s = ref.cross(t)
        s = s.normalized() if s.length > .05 else t.orthogonal().normalized()
        u = t.cross(s)
        p = ret(w, h, min(w, h) * .2)
        an = []
        for c, k, d in ((a, q[0], -1), (b, q[1], 1)):
            an.append([c + s * x + u * y + t * d * (self.r.uniform(-.5, .55) * max(w, h) if k else 0) for x, y in p])
        k = 1 + self.r.uniform(-self.var, self.var)
        c0, c1 = tom(rgb(cor), k), tom(rgb(top), k)
        cs = [mistura(c0, c1, .5 + y / h) for _, y in p]
        self.add(an[0] + an[1], [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)], cs * 2, [ZERO] * 16)
        for r, quebra, lado_ in ((an[0], q[0], 1), (an[1], q[1], 0)):
            c = tom(rgb('#f0cf9c' if quebra else cor), k if quebra else k * .9)
            f = tuple(range(8))
            if quebra:
                m = sum(r, Vector()) / 8
                self.add(r + [m], [(i, (i + 1) % 8, 8)[::-1 if lado_ else 1] for i in range(8)], [tom(c, self.r.uniform(.85, 1.05)) for _ in range(9)], [ZERO] * 9)
            else:
                self.add(r, [f[::-1] if lado_ else f], [c] * 8, [ZERO] * 8)

    def telha(self, M=None, w=.33, L=.36, alto=.055, cor=None, avesso=True):
        """Telha solta deitada em z=0, ponta redonda para -Y."""
        base = cor or tom(mistura(rgb(AZUL), rgb(AZUL2), self.r.uniform(0, 1)), self.r.uniform(.94, 1.08))
        T_ = [(x, min(y, 1)) for x, y in TELHA]
        arco_ = lambda x: alto * (1.25 - 2.6 * x * x)
        topo = [Vector((x * w, (y - .5) * L, arco_(x) + .012)) for x, y in T_]
        baixo = [Vector((x * w, (y - .5) * L, max(0, arco_(x) - .012))) for x, y in T_]
        M = M or Matrix()
        topo, baixo = [M @ p for p in topo], [M @ p for p in baixo]
        cs = [tom(base, 1.07 if y < .2 else .97) for _, y in T_]
        self.add(topo, [tuple(range(9))], cs, [ZERO] * 9)
        self.add(topo + baixo, [(i, 9 + i, 9 + (i + 1) % 9, (i + 1) % 9) for i in range(9 if avesso else 8)], [tom(base, .84)] * 9 + [tom(base, .7)] * 9, [ZERO] * 18)
        if avesso:
            self.add(baixo, [tuple(range(9))[::-1]], [tom(base, .72)] * 9, [ZERO] * 9)

    def tijolo(self, c, giro=0, d=(.2, .1, .085), rx=0, ry=0, cor=None):
        """Tijolo solto; c = centro da base."""
        self.ripa_solta(c, d, cor or self.r.choice(TIJOLOS), giro, rx, ry, .014)

    def ripa_solta(self, c, d, cor, giro=0, rx=0, ry=0, ch=.012, top=None):
        """Caixa com as quinas de cima chanfradas, sem fundo (18 triangulos). c = centro da base."""
        w, h, a = d
        q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        vs = [(x * w / 2, y * h / 2, 0) for x, y in q] + [(x * w / 2, y * h / 2, a - ch) for x, y in q] + [(x * (w / 2 - ch), y * (h / 2 - ch), a) for x, y in q]
        fs = [(k * 4 + i, k * 4 + (i + 1) % 4, k * 4 + 4 + (i + 1) % 4, k * 4 + 4 + i) for k in (0, 1) for i in range(4)] + [(8, 9, 10, 11)]
        self.peca(vs, fs, cor, top, girar(c, rx, ry, giro), solto=None, tons=[.78] * 4 + [.96] * 4 + [1.06] * 4)

    def laje(self, x0, x1, y0, y1, z0, z1, cor=PEDRA, top=PEDRA2, ch=.018, fundo=False):
        self.ripa_solta(((x0 + x1) / 2, (y0 + y1) / 2, z0), (x1 - x0, y1 - y0, z1 - z0), cor, ch=ch, top=top)

    def moldura(self, fora, dentro, y0, y1, cor, tampa=None):
        """Aro entre dois contornos (x,z) fechados do mesmo tamanho, de y0 (frente) a y1. tampa: cor do fundo do vao, em y1."""
        n = len(fora)
        c = rgb(cor)
        F = [(x, y0, z) for x, z in fora]
        D = [(x, y0, z) for x, z in dentro]
        F1 = [(x, y1, z) for x, z in fora]
        D1 = [(x, y1, z) for x, z in dentro]
        i_ = range(n)
        self.add(F + D, [(n + i, i, (i + 1) % n, n + (i + 1) % n) for i in i_], [tom(c, 1.04)] * 2 * n, [ZERO] * 2 * n)
        self.add(F + F1, [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in i_], [tom(c, .95)] * n + [tom(c, .82)] * n, [ZERO] * 2 * n)
        self.add(D + D1, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in i_], [tom(c, .9)] * n + [tom(c, .7)] * n, [ZERO] * 2 * n)
        if tampa:
            self.chapa(dentro, y1 - .004, tampa)

    def chapa(self, pts, y, cor, top=None):
        """Poligono chapado virado para a frente."""
        a, b = rgb(cor), rgb(top or cor)
        lo, hi = min(z for _, z in pts), max(z for _, z in pts)
        self.add([(x, y, z) for x, z in pts], [tuple(range(len(pts)))], [mistura(a, b, (z - lo) / (hi - lo)) for _, z in pts], [ZERO] * len(pts))

    def risco(self, pts, y, w, cor):
        """Rachadura: pts (x,z) de baixo para cima, fina nas pontas."""
        n = len(pts) - 1
        self.fita([Vector((x, y, z)) for x, z in pts], [w * (.25 + 1.5 * min(i, n - i) / n) if 0 < i < n else w * .12 for i in range(n + 1)], Vector((1, 0, 0)), [rgb(cor)] * (n + 1), Vector(ZERO))

    def corda(self, pts, r=.016, n=5, cor=CORDA, cor2=CORDA2, ciclo=False):
        """Corda torcida: tons alternados ao longo do caminho."""
        P = [Vector(p) for p in pts]
        vs, cs, q = [], [], len(P)
        a = None
        for i, p in enumerate(P):
            t = (P[(i + 1) % q if ciclo else min(i + 1, q - 1)] - P[(i - 1) % q if ciclo else max(i - 1, 0)]).normalized()
            a = (a - t * a.dot(t)).normalized() if a is not None and (a - t * a.dot(t)).length > .05 else t.orthogonal().normalized()
            b = t.cross(a)
            for k in range(n):
                g = math.tau * k / n
                vs.append(p + (a * math.cos(g) + b * math.sin(g)) * r)
                cs.append(rgb((cor, cor2)[(i + k) % 2]))
        self.add(vs, [(i * n + k, i * n + (k + 1) % n, ((i + 1) % q) * n + (k + 1) % n, ((i + 1) % q) * n + k) for i in range(q if ciclo else q - 1) for k in range(n)], cs, [ZERO] * len(vs))

    def papel(self, M, w=.2, h=.27, desenho=0, cor='#fffaf0'):
        """Folha de papel pendurada pelo alto (z=0 em cima), leve barriga, dos dois lados."""
        g = lambda x, z: Vector((x, -.03 * math.sin(math.pi * -z / h * .9) + .012 * math.sin(x * 14 + desenho), z))
        for s in (1, -1):
            vs, cs = [], []
            for j in range(3):
                for i in range(3):
                    vs.append(M @ (g((i / 2 - .5) * w, -h * j / 2) + Vector((0, -.002 * s, 0))))
                    cs.append(tom(rgb(cor), 1 - .05 * j))
            fs = [(j * 3 + i, j * 3 + 3 + i, j * 3 + 4 + i, j * 3 + 1 + i) for j in range(2) for i in range(2)]
            self.add(vs, fs if s > 0 else [f[::-1] for f in fs], cs, [ZERO] * 9)
        P = lambda x, z: M @ (g(x, z) + Vector((0, -.007, 0)))

        def traco(pts, larg, c):
            ps = [P(x, z) for x, z in pts]
            lad = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
            self.fita(ps[::-1], [larg] * len(ps), lad, [rgb(c)] * len(ps), Vector(ZERO))
        if desenho % 3 == 0:  # sol e mar
            self.add([P(.0 + .035 * math.cos(a), -.085 + .035 * math.sin(a)) for a in (i * math.tau / 7 for i in range(7))], [tuple(range(7))], [rgb('#ffb52e')] * 7, [ZERO] * 7)
            traco([(-w * .36, -h * .62), (0, -h * .56), (w * .36, -h * .62)], .008, '#4a9fc4')
            traco([(-w * .3, -h * .78), (0, -h * .72), (w * .3, -h * .78)], .008, '#4a9fc4')
        elif desenho % 3 == 1:  # carta
            for k in range(4):
                traco([(-w * .34, -h * (.22 + .17 * k)), (w * (.34 if k < 3 else .02), -h * (.22 + .17 * k))], .006, '#8fa3b8')
        else:  # planta da cidade
            traco([(-w * .3, -h * .3), (-w * .02, -h * .42), (w * .3, -h * .34)], .009, '#e2705a')
            traco([(-w * .3, -h * .68), (0, -h * .62), (w * .3, -h * .74)], .009, '#58a84f')
            self.add([P(x, z) for x, z in ((-.02, -h * .56), (.02, -h * .56), (.02, -h * .46), (0, -h * .42), (-.02, -h * .46))], [(0, 1, 2, 3, 4)], [rgb(AZUL)] * 5, [ZERO] * 5)

    def pregador(self, p, cor):
        self.ripa_solta(Vector(p) + Vector((0, 0, -.035)), (.018, .034, .06), cor, ch=.004)


# ---------- paredes quebradas ----------
def interpola(tab, x):
    for (a, p), (b, q) in zip(tab, tab[1:]):
        if x <= b:
            return p + (q - p) * max(0, x - a) / (b - a)
    return tab[-1][1]


def dentro(pol, x, z):
    c = False
    for (a, b), (d, e) in zip(pol, pol[1:] + pol[:1]):
        if (b > z) != (e > z) and x < (d - a) * (z - b) / (e - b) + a:
            c = not c
    return c


def triangula(contorno, furos=()):
    """Triangulos (x,z) anti-horarios de um contorno com furos."""
    pts = [p for q in (contorno, *furos) for p in q]
    ts = tessellate_polygon([[Vector((x, z, 0)) for x, z in q] for q in (contorno, *furos)])
    r = []
    for a, b, c in ts:
        A, B, C_ = pts[a], pts[b], pts[c]
        k = (B[0] - A[0]) * (C_[1] - A[1]) - (B[1] - A[1]) * (C_[0] - A[0])
        if abs(k) > 1e-9:
            r.append([A, B, C_] if k > 0 else [A, C_, B])
    return r


def apara(pol, z0, z1):
    """Corta um poligono convexo pela faixa z0..z1."""
    for lim, s in ((z0, 1), (z1, -1)):
        q = []
        for a, b in zip(pol, pol[1:] + pol[:1]):
            da, db = (a[1] - lim) * s, (b[1] - lim) * s
            if da >= 0:
                q.append(a)
            if da * db < 0:
                t = da / (da - db)
                q.append((a[0] + (b[0] - a[0]) * t, lim))
        pol = q
        if len(pol) < 3:
            return None
    return pol


def irregular(r, x, z, raio, n, var, achata=1.0):
    return [(x + raio * (1 + r.uniform(-var, var)) * math.cos(math.tau * i / n), z + raio * achata * (1 + r.uniform(-var, var)) * math.sin(math.tau * i / n)) for i in range(n)]


def vao_arco(x, z, w, h, d=0.0):
    """Janela de topo curvo centrada em (x, z), aumentada em d."""
    a, b = w / 2 + d, h / 2 + d
    return [(x + p, z + q) for p, q in espelha([(a, -b), (a, b - .07), (a * .8, b + .005), (a * .42, b + .045), (0, b + .055)])]


FAIXAS = ((-9, .74, UMIDO, 0), (.74, .765, RISCA, 0), (.765, MARCA - .04, '#e6d5af', 0), (MARCA - .04, MARCA + .035, RISCA, 0), (MARCA + .035, 99, REBOCO, 1))


def parede(m, topo, yf, furos=(), vaos=(), porta_=None, esp=.16, z0=.28, zt=2.5, dentro_cor=('#dcbb90', '#f3dcb4'), descasca=.24):
    """Parede de tijolo com reboco por fora, vista de frente (-Y), face em y=yf. topo = [(x, altura)...]: onde ela quebrou.
    furos = [(x, z, raio)]; vaos = contornos abertos (janela que caiu); porta_ = (meia largura, altura do pe', altura total)."""
    r = m.r
    xa, xb = topo[0][0], topo[-1][0]
    n = round((xb - xa) / .2)
    w = (xb - xa) / n
    hs = []
    for i in range(n):
        h = interpola(topo, xa + w * (i + .5))
        hs.append(zt if h > zt - .06 else z0 + round((h - z0) / .1) * .1)
    pe = [(xa, z0)]
    if porta_:
        q, a, t = porta_
        arc = [(q * math.cos(math.pi * i / 10), a + (t - a) * math.sin(math.pi * i / 10)) for i in range(11)]
        pe += [(-q, z0)] + arc[::-1] + [(q, z0)]
    pe.append((xb, z0))
    cima = []
    for i in reversed(range(n)):
        for x in (xa + w * (i + 1), xa + w * i):
            if not cima or cima[-1] != (x, hs[i]):
                if len(cima) > 1 and cima[-1][1] == hs[i] == cima[-2][1]:
                    cima.pop()
                cima.append((x, hs[i]))
    nucleo = pe + cima
    fn = [irregular(r, x, z, q, 9, .14) for x, z, q in furos]
    fr = [irregular(r, x, z, q + .1, 13, .1) for x, z, q in furos]
    # reboco: acompanha a quebra, um pouco mais baixo
    linha, x = [], xa
    while x < xb - .05:
        h = interpola(topo, x)
        linha.append((x, zt if h > zt - .06 else max(z0 + .12, h - r.uniform(.05, descasca))))
        x += r.uniform(.11, .2)
    h = interpola(topo, xb)
    linha.append((xb, zt if h > zt - .06 else h - .12))
    pele = pe + [p for i, p in enumerate(reversed(linha))]
    for t in triangula(pele, fr + list(vaos)):
        for a, b, cor, grad in FAIXAS:
            q = apara(t, a, b)
            if q:
                c0, c1 = rgb(cor), rgb(REBOCO2 if grad else cor)
                m.add([(x, yf - .022, z) for x, z in q], [tuple(range(len(q)))], [mistura(c0, c1, (z - MARCA) / 1.4) for _, z in q], [ZERO] * len(q))
    beira = lambda ps, y0, y1, c0, c1, fecha: m.add([(x, y0, z) for x, z in ps] + [(x, y1, z) for x, z in ps],
                                                    [(i, (i + 1) % len(ps), len(ps) + (i + 1) % len(ps), len(ps) + i) for i in range(len(ps) if fecha else len(ps) - 1)],
                                                    [rgb(c0)] * len(ps) + [rgb(c1)] * len(ps), [ZERO] * 2 * len(ps))
    beira(linha[::-1], yf - .022, yf, '#fff8e8', '#d9c29b', False)
    for f in fr:
        beira(f[::-1], yf - .022, yf, '#fff8e8', '#d9c29b', True)
    # nucleo de tijolo
    ts = triangula(nucleo, fn + list(vaos))
    for t in ts:
        m.add([(x, yf, z) for x, z in t], [(0, 1, 2)], [rgb('#a9674f')] * 3, [ZERO] * 3)
        a, b = rgb(dentro_cor[0]), rgb(dentro_cor[1])
        m.add([(x, yf + esp, z) for x, z in t], [(0, 2, 1)], [mistura(a, b, z / zt) for _, z in t], [ZERO] * 3)
    beira(cima, yf, yf + esp, '#dc9878', '#c67f63', False)
    for f in fn:
        beira(f[::-1], yf, yf + esp, '#d08a6c', '#b87059', True)
    for f in vaos:
        beira(f[::-1], yf - .022, yf + esp, '#efe0c0', '#cdb58e', True)
    if porta_:
        beira(pe[1:-1], yf - .022, yf + esp, '#efe0c0', '#cdb58e', False)
    # tijolos a' mostra
    k = 0
    z = z0 + .05
    P = lambda x: interpola(linha, x)
    while z < zt:
        x = xa + (.1 if k % 2 else .2)
        while x < xb - .06:
            alto = hs[min(n - 1, max(0, int((x - xa) / w)))]
            livre = z + .04 <= alto + .012 and z > P(x) - .05
            if not livre and any(dentro(f, x, z) or dentro(f, x - .08, z) or dentro(f, x + .08, z) for f in fr):
                livre = not any(dentro(f, x, z) or dentro(f, x - .07, z) or dentro(f, x + .07, z) for f in fn)
            if livre and not any(dentro(f, x, z) for f in vaos):
                almofada(m, (x, yf, z), (1, 0, 0), UP, (0, -1, 0), .188, .09, .016, tom(rgb(r.choice(TIJOLOS)), r.uniform(.93, 1.07)), lados8=False, raso=True)
            x += .2
        z += .1
        k += 1
    for i, h in enumerate(hs):  # uns tijolos teimosos no alto da quebra
        if h < zt - .05 and r.random() < .5:
            m.tijolo((xa + w * (i + .5) + r.uniform(-.02, .02), yf + esp / 2, h), r.uniform(-14, 14), (.19, .14, .08))


def janela_r(m, x, y, z, w=.4, h=.9, estado='', giro=0):
    """Janela da prefeitura depois da enchente. estado: 'partida' (vidro quebrado), 'tabuas' (pregada), 'vazia' (so' o caixilho)."""
    r = m.r
    f, d = vao_arco(0, 0, w, h, .075), vao_arco(0, 0, w, h)
    with m.em(girar((x, y, z), 0, giro, 0)):
        m.moldura(f, d, -.07, .02, BRANCO)
        if estado != 'vazia':
            m.chapa(d, -.012, '#8fb9c4', '#d3ebee')
            m.add([(a * w, -.016, b * h) for a, b in ((-.42, -.1), (.1, .42), (.3, .42), (-.42, -.28))], [(3, 2, 1, 0)], [rgb('#eefafa')] * 4, [ZERO] * 4)
            if estado == 'partida':
                m.add([(a * w, -.02, b * h) for a, b in ((.03, -.42), (.36, -.46), (.47, -.2), (.3, -.1), (.42, .05), (.2, -.02), (.08, .07), (.14, -.2))],
                      [(0, 1, 2, 3, 7), (3, 4, 5, 6, 7)], [rgb('#7f6a5e')] * 8, [ZERO] * 8)
        m.ripa((0, -.02, .02), (1, 0, 0), UP, .035, h + .05, .035, BRANCO, .008)
        m.ripa((0, -.02, h * .1), (1, 0, 0), UP, w, .035, .032, BRANCO, .008)
        m.ripa((0, -.005, -h / 2 - .085), (1, 0, 0), UP, w + .26, .06, .13, '#efe5cf', .014, BRANCO)
        if estado == 'tabuas':
            for zz, g, c in ((-.2, 14, TABUA2), (.05, -11, '#d39a63'), (.29, 7, TABUA2)):
                M = girar((r.uniform(-.02, .02), -.055, zz), 0, g, 0)
                m.ripa(M @ Vector(ZERO), M.to_3x3() @ Vector((1, 0, 0)), M.to_3x3() @ UP, w + .3, .1, .03, c, .01)
                for s in (-1, 1):
                    m.prego(M @ Vector((s * (w / 2 + .09), -.03, 0)), (0, -1, 0), .013, '#7d7068', n=5)


def telhado_parte(m, aneis, loc, fica, larg=.4, passo=.33, cor=AZUL, cor2=AZUL2, escorrega=.12):
    """Telhas de lib alvenaria so' onde fica(p) deixa; as da beira da quebra escorregam um pouco."""
    S, comp, volta = saia(aneis, loc)
    fi = corta(comp, passo)
    a_, b_ = rgb(cor), rgb(cor2)
    r = m.r
    for k, (v0, v1) in enumerate(zip(fi, fi[1:])):
        n = max(5, round(volta(v0) / larg))
        for i in range(n):
            uc = (i + (.5 if k % 2 else 0)) / n
            p0 = S(uc, (v0 + v1) / 2)[0]
            f = fica(p0)
            if f <= 0:
                continue
            solta = f < 1
            dv, gi = (r.uniform(.2, 1) * escorrega, r.uniform(-.3, .3)) if solta else (0, 0)
            base = tom(mistura(a_, b_, r.uniform(0, 1)), r.uniform(.93, 1.06))
            topo, borda, lim = [], [], []
            for x, y in TELHA:
                x2, y2 = (x + gi * (y - .5), y - gi * x * .6) if solta else (x, y)
                p, nn = S(uc + x2 / n, max(0, v0 + (v1 - v0) * y2 - dv))
                topo.append(p + nn * .05 * (1.12 - .8 * y + (.5 if solta else 0)))
                borda.append(p + nn * .05 * (.1 - .3 * y))
            c = [tom(base, .7 if y > 1 else 1.05 if y < .2 else 1) for _, y in TELHA]
            cara = tuple(range(9))
            nf = (topo[6] - topo[2]).cross(topo[0] - topo[4])
            vira = nf.dot(S(uc, v0)[1]) < 0
            m.add(topo, [cara[::-1] if vira else cara], c, [ZERO] * 9)
            js = range(0 if solta else 1, 8 if solta else 7)
            fs = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in js]
            m.add([q for j in range(9) for q in (topo[j], borda[j])], [f_[::-1] if vira else f_ for f_ in fs], [tom(base, .74 if j % 2 else .9) for j in range(18)], [ZERO] * 18)


def forro(m, aneis, loc, fica, n=60, partes=3, cor=('#b07b4b', '#c99560', '#a87244'), esp=.05, desce=.02):
    """Tabuado debaixo das telhas, dos dois lados, com a beira aparente onde quebrou."""
    S, comp, _ = saia(aneis, loc)
    vi = [comp * j / partes for j in range(partes + 1)]
    tem = {}
    for i in range(n):
        for j in range(partes):
            p, nn = S((i + .5) / n, (vi[j] + vi[j + 1]) / 2)
            if fica(p) > 0:
                tem[i, j] = nn
    for (i, j), nn in tem.items():
        q = [S(u / n, v) for u, v in ((i, vi[j]), (i + 1, vi[j]), (i + 1, vi[j + 1]), (i, vi[j + 1]))]
        c = tom(rgb(cor[(i * 7 + j * 3) % len(cor)]), m.r.uniform(.94, 1.06))
        a, b = [p - k * desce for p, k in q], [p - k * (desce + esp) for p, k in q]
        vira = (a[1] - a[0]).cross(a[2] - a[0]).dot(nn) < 0
        o = (lambda f: f[::-1]) if vira else (lambda f: f)
        m.add(a, [o((0, 1, 2, 3))], [c] * 4, [ZERO] * 4)
        m.add(b, [o((3, 2, 1, 0))], [tom(c, .72)] * 4, [ZERO] * 4)
        for viz, (g, h) in (((i, j - 1), (0, 1)), (((i + 1) % n, j), (1, 2)), ((i, j + 1), (2, 3)), (((i - 1) % n, j), (3, 0))):
            if viz not in tem:
                m.add([a[g], a[h], b[h], b[g]], [o((3, 2, 1, 0))], [tom(rgb('#e8c08c'), .98)] * 4, [ZERO] * 4)


def pedaco_telhado(m, M, cols, lins, falta=(), pontas=.2):
    """Um pedaco de telhado que caiu inteiro: tabuas, caibros e telhas. Centro em z=0, beiral para -Y."""
    w, L = cols * .32, lins * .27
    with m.em(M):
        for i in range(max(2, round(w / .24))):
            k = max(2, round(w / .24))
            x = -w / 2 + w * (i + .5) / k
            m.viga((x, -L / 2 + m.r.uniform(-.02, .05), .0), (x, L / 2 + m.r.uniform(0, .1), .0), w / k * .97, .035, '#b07b4b', '#d8a56c', (0, 1))
        for s in (-1, 1):
            m.viga((s * w * .3, -L / 2 - .04, -.06), (s * w * .3, L / 2 + pontas + m.r.uniform(0, .12), -.06), .08, .09, q=(0, 1))
        for j in range(lins):
            for i in range(cols + (j % 2)):
                if (i, j) in falta:
                    continue
                x = -w / 2 + .32 * (i + (.5 if j % 2 == 0 else 0))
                if abs(x) > w / 2 - .03 and j % 2:
                    continue
                m.telha(girar((x, -L / 2 + .27 * j + .13, .02 + .012 * j), 4, 0, m.r.uniform(-3, 3)), .325, .37, .05, avesso=False)


def coluna(m, x, y, z0, h, quebrada=False, cor=PEDRA, top=PEDRA2, r=.09, n=9, marca=None):
    """Coluna da varanda. quebrada: para em z0+h com a ponta irregular."""
    prof = [(r * 1.48, 0, .82), (r * 1.48, .05), (r * 1.35, .09, 1.04), (r * 1.02, .12, .86)]
    if quebrada:
        prof += [(r * .97, h - .06)]
        m.gira([(p[0], p[1] + z0, *p[2:]) for p in prof], n, cor, top, (x, y, 0), tampa=False)
        q, zs = r * .97, [z0 + h - .06 + m.r.uniform(-.05, .1) for _ in range(n)]
        an = [(x + q * math.cos(math.tau * (i + .5) / n), y + q * math.sin(math.tau * (i + .5) / n)) for i in range(n)]
        vs = [(*p, z0 + h - .06) for p in an] + [(*p, zz + .02) for p, zz in zip(an, zs)]
        m.add(vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], [tom(rgb(top), .97)] * 2 * n, [ZERO] * 2 * n)
        m.add(vs[n:] + [(x, y, z0 + h - .02)], [(i, (i + 1) % n, n) for i in range(n)], [rgb('#fffaf0')] * n + [rgb('#d9cbb0')], [ZERO] * (n + 1))
    else:
        prof += [(r * .9, h - .16), (r * .92, h - .14, .8), (r * 1.2, h - .1), (r * 1.48, h - .06, 1.05), (r * 1.48, h, 1.05)]
        m.gira([(p[0], p[1] + z0, *p[2:]) for p in prof], n, cor, top, (x, y, 0), tampa=False)
    if marca and marca < z0 + h - .1:
        m.gira([(r * 1.0, marca - .03), (r * 1.04, marca), (r * 1.0, marca + .03)], n, RISCA, None, (x, y, 0), tampa=False, var=0)


def relogio(m, r=.44, horas=(-60, 95), rachado=False, costas=False):
    """Mostrador virado para a frente, centro na origem."""
    n = 14
    if costas:
        m.recorte(curva(lambda a: r, n, 0, 0), -.05, .05, '#8a5f3c', '#b07b4f', .02)
    else:
        m.recorte(curva(lambda a: r, n, 0, 0), -.05, .03, '#8a5f3c', '#b07b4f', .02, fundo=False)
    m.chapa(curva(lambda a: r * .8, n, 0, 0), -.056, '#fbeccb', '#fffaf0')
    for k in range(4):
        a = math.pi / 2 * k
        m.ripa((r * .64 * math.sin(a), -.056, r * .64 * math.cos(a)), (1, 0, 0), UP, r * .11, r * .11, .012, '#8a5f3c', .003)
    for g, L, w in ((horas[0], r * .42, .045), (horas[1], r * .6, .034)):
        e = Vector((math.sin(math.radians(g)), 0, math.cos(math.radians(g))))
        m.ripa(Vector((0, -.06, 0)) + e * L * .42, UP.cross(Vector((0, 1, 0))) * 0 + Vector((e.z, 0, -e.x)), e, w, L, .012, ESCURO, .003)
    m.prego((0, -.07, 0), (0, -1, 0), .03, OURO)
    if rachado:
        m.risco([(-r * .3, -r * .66), (-r * .12, -r * .3), (-r * .26, -r * .05), (-r * .02, r * .3), (-r * .1, r * .72)], -.0585, .009, '#a99a86')
        m.risco([(-r * .26, -r * .05), (r * .2, r * .02), (r * .1, r * .2)][:2] + [(r * .55, r * .22)], -.0585, .007, '#a99a86')


def hera_r(m, pontos, y, dens=1.0, flor=None, fora=-1):
    """Trepadeira colada na fachada (y), pontos = [(x, z, raio)]."""
    lobos = [(x, y, z, r, .07, r * .95) for x, z, r in pontos]
    m.copa(lobos, round(sum(r for *_, r in pontos) * 78 * dens), .125, .055, ('#2f7d3a', '#57ab47', '#a9e06b'), fundo=-.95)
    for i, (x, z, r) in enumerate(pontos):
        if flor and i % 2 == 0:
            m.florzinha((x + m.r.uniform(-.5, .5) * r, y - .1, z + m.r.uniform(-.3, .5) * r), flor, .055, (0, -.85, .45))


def remendo(m, c, linhas):
    """Mancha de tijolos onde o reboco caiu (barata: 10 triangulos por tijolo)."""
    c = Vector(c)
    for i, n in enumerate(linhas):
        for j in range(n):
            x = (j - (n - 1) / 2 + (.25 if i % 2 else -.25) * (n == linhas[max(0, i - 1)])) * .2
            almofada(m, c + Vector((x, 0, (i - (len(linhas) - 1) / 2) * .094)), (1, 0, 0), UP, (0, -1, 0), .19, .086, .024, tom(rgb(m.r.choice(TIJOLOS)), m.r.uniform(.94, 1.06)), lados8=False, raso=True)


# ---------- a prefeitura depois da enchente ----------
def prefeitura_ruina():
    m, d = Peca(7, .05), Peca(21, .06)        # m: paredes e chao; d: o resto
    r = d.r
    yf = -1.4

    # base de pedra e chao de dentro
    m.laje(-3.12, 3.12, -1.47, 2.27, 0, .29, '#a9a59a', '#c9c4b6', .03)
    larg = 3.44 / 13
    for i in range(13):
        y = -1.24 + larg * i
        xs = [-2.9] + sorted(r.uniform(-2.2, 2.2) for _ in range(2)) + [2.9]
        for a, b in zip(xs, xs[1:]):
            if b - a > .25 and r.random() > .1:
                c = tom(rgb(r.choice(('#c79661', '#d3a470', '#bb8853'))), r.uniform(.95, 1.05))
                m.add([(a + .012, y + .008, .3), (b - .012, y + .008, .3), (b - .012, y + larg - .008, .3), (a + .012, y + larg - .008, .3)], [(0, 1, 2, 3)], [c] * 4, [ZERO] * 4)
    # tapete da entrada, com uma dobra
    ys = [-1.45, -1.1, -.7, -.55, -.42, .1, .55]
    zs = [.312, .312, .314, .37, .314, .312, .312]
    for x0, x1, c in ((-.42, .42, '#c9553f'), (-.36, -.31, '#ffd98a'), (.31, .36, '#ffd98a')):
        e = 0 if c == '#c9553f' else .004
        m.add([p for y, z in zip(ys, zs) for p in ((x0, y, z + e), (x1, y, z + e))], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(6)], [tom(rgb(c), 1.08 if z > .33 else 1) for z in zs for _ in (0, 1)], [ZERO] * 14)

    # quatro paredes: o canto nordeste veio abaixo
    parede(m, [(-3.04, 2.5), (.9, 2.5), (1.1, 2.3), (1.45, 2.05), (2.12, 1.95), (2.3, 1.5), (2.55, 1.2), (2.8, 1.35), (3.04, 1.75)], yf, vaos=[vao_arco(1.86, 1.36, .4, .9)], porta_=(.5, 1.29, 1.76))
    with m.em(girar(rz=90)):
        parede(m, [(-1.4, 1.75), (-1.1, 1.45), (-.75, .85), (-.3, .6), (.3, .55), (.75, .8), (1.2, 1.3), (1.6, 1.95), (1.85, 2.4), (2.2, 2.5)], -3.04)
    with m.em(girar(rz=180)):
        parede(m, [(-3.04, 2.5), (-2.75, 2.45), (-2.45, 2.0), (-2.0, 1.85), (-1.6, 1.35), (-1.2, 1.25), (-.9, 1.7), (-.6, 2.2), (-.35, 2.5), (3.04, 2.5)], -2.2,
               furos=[(1.9, .72, .27)], vaos=[vao_arco(-2.3, 1.3, .42, .8)])
    with m.em(girar(rz=-90)):
        parede(m, [(-2.2, 2.5), (1.4, 2.5)], -3.04, furos=[(-.42, 1.0, .36)])

    # pedras do rodape' e dos cantos
    for a, b in (((-3.1, -1.47), (-1.55, -1.47)), ((1.55, -1.47), (3.1, -1.47)), ((3.12, -1.47), (3.12, 2.27)), ((3.1, 2.27), (-3.1, 2.27)), ((-3.12, 2.27), (-3.12, -1.47))):
        fiada_pedras(d, a, b, .01, .27, .05, .48, raso=True)
    quina = lambda s, n, y, f: [almofada(d, (s * (2.9 if i % 2 else 2.86), y, .4 + i * .245), (1, 0, 0), UP, (0, -1, 0), .22 if i % 2 else .3, .23, .05, PEDRAS[(1, 3)[i % 2]], raso=True) for i in range(n) if i != f]
    quina(-1, 9, yf - .015, 9)
    quina(1, 5, yf - .015, 2)
    for g, y, cs in ((90, -3.04, ((-1.27, 5, 3), (2.07, 8, 5))), (-90, -3.04, ((-2.07, 9, 4), (1.27, 9, 9)))):
        with d.em(girar(rz=g)):
            for x, n, f in cs:
                for i in range(n):
                    if i != f:
                        almofada(d, (x, y - .015, .4 + i * .245), (1, 0, 0), UP, (0, -1, 0), .3 if i % 2 else .22, .23, .05, PEDRAS[(1, 3)[(i + 1) % 2]], raso=True)
    with d.em(girar(rz=180)):
        quina(-1, 8, -2.215, 5)
        quina(1, 9, -2.215, 3)

    # cornija branca, so' onde a parede ainda a segura
    d.viga((-3.13, yf - .03, 2.39), (.98, yf - .03, 2.39), .13, .17, '#efe5cf', BRANCO, (0, 1))
    d.viga((-3.09, -1.42, 2.39), (-3.09, 2.22, 2.39), .13, .17, '#efe5cf', BRANCO)
    d.viga((-3.13, 2.23, 2.39), (.42, 2.23, 2.39), .13, .17, '#efe5cf', BRANCO, (0, 1))
    d.viga((2.72, 2.23, 2.39), (3.13, 2.23, 2.39), .13, .17, '#efe5cf', BRANCO, (1, 0))
    d.viga((3.09, 1.86, 2.39), (3.09, 2.2, 2.39), .13, .17, '#efe5cf', BRANCO, (1, 0))

    # telhado: sobrou o lado oeste; no leste ficaram os caibros
    aneis = [(3.42, 2.15, .25, 2.54), (2.95, 1.7, .25, 2.93), (2.4, 1.15, .22, 3.24), (2.05, .8, .2, 3.36)]
    loc = (0, .4, 0)
    lim = lambda y: .98 + .2 * math.sin(4.1 * y + .6) + .1 * math.sin(9 * y)

    def sobra(p, folga=0.0):
        b = lim(p.y) + folga - p.x
        q = math.hypot(p.x + 1.75, (p.y - 1.75) * 1.0) - .52 + folga * -.6
        k = min(b, q)
        return 0 if k < 0 else .5 if k < .24 - folga else 1
    telhado_parte(d, aneis, loc, sobra)
    forro(m, aneis, loc, lambda p: sobra(p, .2), 38)
    S, comp, _ = saia(aneis, loc)

    def caibro(p0, p1, q=(0, 0)):
        d.viga(p0, p1, .1, .11, q=q)
    for x, t in ((1.35, 1), (1.85, .55), (2.4, 0), (2.85, .3)):      # agua da frente
        a, b = Vector((x, -1.72, 2.5)), Vector((min(x, 1.98), -.36, 3.26))
        if t:
            caibro(b, b + (a - b) * t, (0, t < 1))
    for x, t in ((.85, 1), (1.35, 1), (1.85, .45), (2.35, 1), (2.8, .5)):  # agua dos fundos
        a, b = Vector((x, 2.52, 2.5)), Vector((min(x, 1.98), 1.16, 3.26))
        if x > .6 and t:
            caibro(b, b + (a - b) * t, (0, t < 1))
    for y, t in ((1.75, .8), (1.2, 1), (.55, .35), (-.2, .6)):  # agua do leste
        a, b = Vector((3.36, y, 2.5)), Vector((2.0, min(1.1, max(-.3, y)), 3.26))
        caibro(b, b + (a - b) * t, (0, t < 1))
    d.viga((.7, -.36, 3.29), (2.04, -.36, 3.2), .11, .12, q=(0, 0))   # frechais do terraco
    d.viga((.7, 1.16, 3.29), (2.04, 1.16, 3.29), .11, .12)
    d.viga((2.0, 1.2, 3.29), (2.0, -.4, 3.2), .11, .12)
    d.viga((1.45, -.36, 3.27), (1.45, 1.16, 3.27), .09, .1)
    d.viga((1.02, 1.3, 3.27), (1.05, .3, 2.6), .09, .1, q=(0, 1))
    # esteios de madeira que ainda seguram o vigamento
    d.viga((2.0, 1.12, .3), (2.0, 1.16, 3.25), .13, .13)
    d.viga((2.0, -.34, .3), (2.0, -.36, 3.18), .13, .13)
    d.viga((2.0, 1.1, 2.55), (1.45, 1.14, 3.2), .08, .08)
    d.viga((2.0, -.3, 2.55), (2.0, .3, 3.2), .08, .08)
    # terraco com chapas, do lado que ficou
    borda_t = [(-2.02, -.38), (.55, -.38), (.95, -.2), (.8, .05), (1.02, .3), (.86, .62), (1.08, .85), (.92, 1.18), (-2.02, 1.18)]
    d.add([(x, y, 3.37) for x, y in borda_t], [tuple(range(len(borda_t)))], [tom(rgb('#4d6d9a'), 1)] * len(borda_t), [ZERO] * len(borda_t))
    d.add([(x, y, 3.33) for x, y in borda_t], [tuple(range(len(borda_t)))[::-1]], [rgb('#8a6546')] * len(borda_t), [ZERO] * len(borda_t))
    for x in (-1.64, -1.24):
        d.viga((x, -.36, 3.395), (x, 1.16, 3.395), .055, .05, AZUL, AZUL2)
    for x in (-.45, 0, .45):
        d.viga((x, .7, 3.395), (x, 1.16, 3.395), .055, .05, AZUL, AZUL2)
    d.viga((-2.07, -.38, 3.4), (.6, -.38, 3.4), .1, .1, CUME, AZUL2, (0, 1))
    d.viga((-2.07, 1.18, 3.4), (.95, 1.18, 3.4), .1, .1, CUME, AZUL2, (0, 1))
    d.viga((-2.02, -.38, 3.4), (-2.02, 1.18, 3.4), .1, .1, CUME, AZUL2)

    # varanda: escada de lajes soltas, colunas pela metade, meio frontao escorado
    d.laje(-1.55, 1.55, -1.95, -1.42, 0, .27, '#b9b2a2', '#cfc7b6', .02)
    for x0, x1, dz in ((-1.56, -.62, 0), (-.6, .5, -.004), (.52, 1.18, -.012)):
        d.laje(x0, x1, -1.97, -1.42, .2, .3 + dz)
    d.ripa_solta((1.4, -1.72, .2), (.36, .5, .085), PEDRA, 4, 5, 6, .018, PEDRA2)
    for i, (y0, prof, z) in enumerate(((-2.47, .3, .1), (-2.24, .28, .2))):
        meio = 1.45 - .1 * i
        cortes = ((-meio, -.5), (-.485, .42), (.435, meio)) if i == 0 else ((-meio, -.12), (-.105, .8), (.83, meio))
        for j, (a, b) in enumerate(cortes):
            if (i, j) == (1, 2):
                d.ripa_solta((1.02, y0 + .13, z - .13), (.36, prof, .13), PEDRA, -9, 5, 6, .018, PEDRA2)
            else:
                d.laje(a, b, y0, y0 + prof, max(0, z - .13), z + r.uniform(-.006, .006))
    coluna(d, -1.27, -1.72, .3, 1.74, marca=MARCA)
    coluna(d, -.78, -1.72, .3, 1.74, marca=MARCA)
    coluna(d, .78, -1.72, .3, .98, True, marca=MARCA - .12)
    coluna(d, 1.3, -1.72, .29, .42, True)
    # ninho de passarinho na coluna quebrada
    d.gira([(.06, 1.26, .8), (.13, 1.3), (.15, 1.36, 1.05), (.12, 1.375, 1.1), (.09, 1.33, .75), (0, 1.315, .7)], 9, '#a9804f', '#d9b377', (.78, -1.72, 0), tampa=False, onda=lambda a, z: 1 + .08 * math.sin(5 * a + z * 60))
    for dx, dy in ((-.035, .01), (.035, .02), (0, -.04)):
        d.bola((.78 + dx, -1.72 + dy, 1.36), (.032, .032, .04), '#bfe3e8', '#f2fbfb', 7, 4)
    # escora: um tronco com cunha e travessa
    d.viga((.6, -1.6, .3), (.64, -1.72, 2.03), .1, .1, TABUA, TABUA2)
    d.viga((.36, -1.72, 2.02), (.86, -1.72, 2.02), .12, .07, TABUA, TABUA2)
    d.ripa_solta((.6, -1.62, .3), (.24, .2, .05), TABUA2, 12)
    # entablamento e frontao: o lado leste caiu
    d.viga((-1.57, -1.65, 2.13), (.82, -1.65, 2.13), .62, .18, '#d8cdb8', BRANCO, (0, 1))
    pol = [(-1.52, 2.2), (.76, 2.2), (.6, 2.31), (.71, 2.42), (.5, 2.5), (.55, 2.62), (.4, 2.74), (0, 2.97)]
    m.moldura(pol, [(x * .999, z) for x, z in pol], -1.9, -1.0, REBOCO)
    m.chapa(pol, -1.905, REBOCO, REBOCO2)
    for x, z in ((.6, 2.27), (.6, 2.37), (.45, 2.46), (.42, 2.56), (.33, 2.66)):
        almofada(d, (x, -1.905, z), (1, 0, 0), UP, (0, -1, 0), .19, .09, .018, tom(rgb(r.choice(TIJOLOS)), r.uniform(.94, 1.06)), lados8=False, raso=True)
    q = [(-1.72, 2.16), (0, 3.02), (0, 3.18), (-1.72, 2.3)]
    for pq, yy in ((q, 0), ([(0, 3.02), (.5, 2.77), (.44, 2.95), (0, 3.18)], 0)):
        d.recorte(pq, -2.02, -.8, AZUL, AZUL2, .012)
    for s, ate in ((-1, 9), (1, .5)):
        T_, cp = agua([(1.74, 2.29), (0, 3.18)], s)
        vi = corta(cp, .27)
        for k, (v0, v1) in enumerate(zip(vi, vi[1:])):
            for i in range(4 + k % 2):
                y = -2.05 + 1.35 * (i + (.5 if k % 2 == 0 else 0)) / 4
                p, nn = T_(y, (v0 + v1) / 2)
                if abs(p.x) > ate or (s > 0 and r.random() < .15):
                    continue
                e = Vector((-s, 0, .512)).normalized()
                M = Matrix((( *(e.cross(nn)), 0), (*e, 0), (*nn, 0), (0, 0, 0, 1))).transposed()
                M.translation = Vector((p.x, min(max(y, -1.98), -.8), p.z)) + nn * .008
                d.telha(M, .335, .37, .045, avesso=False)
    cumeeira(d, 0, 3.17, -2.07, -.95, .11, CUME, AZUL)
    # brasao pendurado por um prego so'
    with d.em(girar((-.14, -1.93, 2.86), 0, 17, 0) @ Matrix.Translation((.14, 0, -2.86))):
        d.recorte(escudo(1.12, 0, 2.6), -.05, .03, OURO, '#ffe08a', .015, fundo=False)
        d.chapa(escudo(.92, 0, 2.6), -.056, '#8fd6f0', '#d5f1fa')
        d.chapa([(-.17, 2.5), (.17, 2.5), (.08, 2.62), (-.03, 2.66), (-.1, 2.6)], -.062, '#6bb558', '#8fd06a')
        d.chapa([(0, 2.36), (.11, 2.43), (.18, 2.52), (-.18, 2.52), (-.11, 2.43)], -.066, '#3f94b8')
        d.chapa(curva(lambda a: .05, 8, .07, 2.73), -.062, '#ff9a4a')
        d.prego((-.14, -.055, 2.86), (0, -1, 0), .022, FERRO2)

    # arco da entrada, aberto
    n = 9
    for s in (-1, 1):
        for i in range(4):
            if (s, i) != (1, 2):
                almofada(d, (s * .59, yf - .01, .41 + i * .235), (1, 0, 0), UP, (0, -1, 0), (.22, .17)[i % 2], .225, .07, r.choice(PEDRAS[1:4]), raso=True)
    for i in range(n):
        g = math.pi * (i + .5) / n
        e = Vector((math.cos(g), 0, math.sin(g)))
        if i != 1:
            almofada(d, (.59 * e.x, yf - .01, 1.3 + .56 * e.z), Vector((-e.z, 0, e.x)), e, (0, -1, 0), .2, .21 if i == 4 else .17, .09 if i == 4 else .07, PEDRAS[3] if i == 4 else r.choice(PEDRAS[1:4]), raso=True)

    # janelas
    janela_r(d, -1.86, yf - .02, 1.36, estado='partida')
    janela_r(d, -2.52, yf - .02, 1.36, estado='')
    janela_r(d, 1.93, yf - .03, 1.29, estado='vazia', giro=13)
    with d.em(girar(rz=-90)):
        janela_r(d, .35, -3.06, 1.36, .44, .9, 'partida')
        janela_r(d, -1.25, -3.06, 1.36, .44, .9, 'tabuas')
    with d.em(girar(rz=180)):
        janela_r(d, 1.15, -2.22, 1.36, .42, .9, 'tabuas')
        janela_r(d, 2.42, -2.22, 1.5, .42, .8, '', -5)
        # medalhao de sol, meio caido
        with d.em(girar((.12, -2.22, 1.42), 0, 24, 0)):
            d.recorte(curva(lambda a: .42, 14, 0, 0), -.05, .02, '#cbbfa9', '#efe5cf', .02, fundo=False)
            d.chapa([((.31 if i % 2 else .2) * math.cos(math.tau * i / 20), (.31 if i % 2 else .2) * math.sin(math.tau * i / 20)) for i in range(20)], -.056, OURO, '#ffe9a8')
            d.chapa(curva(lambda a: .12, 9, 0, 0), -.061, '#ff9a4a', '#ffb870')
            d.risco([(.05, -.4), (.1, -.2), (.0, -.05), (.12, .15), (.06, .4)], -.066, .012, '#9c8c74')

    # rachaduras
    rac = '#bb9a72'
    for pts, w in (([(-2.2, 1.95), (-2.26, 2.06), (-2.16, 2.14), (-2.22, 2.3)], .014), ([(-1.45, .32), (-1.38, .5), (-1.5, .66), (-1.36, .85), (-1.46, 1.1), (-1.4, 1.3)], .018),
                   ([(-1.5, .66), (-1.62, .8), (-1.6, .92)], .01), ([(.95, .9), (1.05, 1.1), (.93, 1.3), (1.06, 1.55), (.98, 1.8)], .018), ([(2.5, .35), (2.42, .55), (2.56, .75), (2.5, 1.0)], .014),
                   ([(-.95, 1.6), (-.85, 1.8), (-.98, 1.95), (-.9, 2.2)], .013)):
        m.risco(pts, yf - .025, w, rac)
    for g, y, lista in ((-90, -3.04, (([(-1.75, .3), (-1.68, .6), (-1.8, .85), (-1.7, 1.2), (-1.78, 1.6), (-1.7, 1.9)], .02), ([(.85, 1.1), (.95, 1.4), (.84, 1.7), (.93, 2.1)], .016))),
                        (180, -2.2, (([(.55, .3), (.62, .55), (.5, .8), (.6, 1.1)], .018), ([(1.7, 1.8), (1.76, 2.0), (1.68, 2.2)], .014), ([(2.8, .3), (2.72, .6), (2.83, .9)], .016)))):
        with m.em(girar(rz=g)):
            for pts, w in lista:
                m.risco(pts, y - .025, w, rac)
    for x, z, li in ((-2.1, .52, (1, 2, 2)), (-1.2, 2.12, (2, 3, 1))):
        remendo(d, (x, yf - .02, z), li)

    # torre do relogio, torta
    with d.em(girar((0, -.1, 3.0), -1.5, 5.5, 0) @ Matrix.Translation((0, 0, -3.0))):
        d.gira([(.78 * 1.4142, 2.35, .92), (.745 * 1.4142, 4.26, 1.02)], 4, '#efdab2', '#fff4dd', tampa=False, var=0)
        d.gira([(.84 * 1.4142, 3.2, .9), (.86 * 1.4142, 3.23), (.86 * 1.4142, 3.28, 1.04), (.8 * 1.4142, 3.32, 1.05)], 4, '#e0d4bd', BRANCO, tampa=False)
        d.gira([(.76 * 1.4142, 4.2, .85), (.88 * 1.4142, 4.27), (.9 * 1.4142, 4.36, 1.03), (.7 * 1.4142, 4.38, .9)], 4, '#e0d4bd', BRANCO, tampa=True)
        zr = 3.78
        for g, f in ((0, 'pendura'), (90, 'vao'), (180, 'torto'), (-90, 'rachado')):
            with d.em(girar(rz=g)):
                yw = -.765
                if f in ('pendura', 'vao'):
                    d.moldura(curva(lambda a: .42, 16, 0, zr), curva(lambda a: .32, 16, 0, zr), yw - .07, yw + .02, '#8a5f3c', '#6f5647')
                elif f == 'torto':
                    with d.em(girar((0, yw, zr), 0, -28, 0)):
                        relogio(d, .43, (-60, 95))
                else:
                    with d.em(girar((0, yw, zr))):
                        relogio(d, .43, (-60, 95), True)
                li, px, pz = {0: ((1, 2, 1), -.52, 3.44), 90: ((2, 3, 2, 1), .3, 4.02), 180: ((2, 1), .5, 3.45), -90: ((1, 2), .5, 4.08)}[g]
                remendo(d, (px, yw - .012, pz), li)
        # molinha e o relogio da frente pendurado nela
        mola = [(.03 + .022 * i + .035 * math.cos(i * 1.57), -.83 - .012 * i, 3.86 - .013 * i + .035 * math.sin(i * 1.57)) for i in range(13)]
        d.varre(mola, redondo(.011, 4), FERRO2, '#b8c6c9', ch=0)
        with d.em(girar((.27, -1.0, 3.52), 9, 22, 0)):
            relogio(d, .37, (-60, 95), False, True)
    # chapeu da torre, caido sobre uma orelha
    with d.em(girar((.12, -.1, 4.42), 0, 5.5, 0) @ girar((-.05, 0, 0), 5, 9, 7) @ Matrix.Translation((0, 0, -4.4))):
        an = [(1.02, 1.02, .16, 4.45), (.6, .6, .16, 4.86), (.3, .3, .12, 5.32), (.05, .05, .04, 5.7)]

        def chapeu(p, folga=0):
            k = min(math.hypot(p.x - .55, p.y + .62, (p.z - 4.8) * 1.2) - .3, math.hypot(p.x + .7, p.y - .5, p.z - 4.75) - .28, math.hypot(p.x - .3, p.y - .5, p.z - 5.05) - .2) + folga
            return 0 if k < 0 else .5 if k < .1 else 1
        telhado_parte(d, an, (0, 0, 0), chapeu, .34, .3)
        forro(d, an, (0, 0, 0), lambda p: 1, 20, 3, desce=.012)
        d.gira([(1.0 * 1.38, 4.4, .8), (1.02 * 1.38, 4.46)], 4, '#4d6d9a', AZUL, tampa=False)
        d.add([(1.0 * a, 1.0 * b, 4.41) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [(0, 1, 2, 3)], [rgb('#7f5a3d')] * 4, [ZERO] * 4)
        d.gira([(.05, 5.62, .8), (.03, 5.72), (.075, 5.78), (.09, 5.83, 1.05), (.05, 5.9, 1.1), (0, 5.92)], 8, DOURADO, DOURADO2)
    # bandeira rasgada, com remendo
    d.viga((-1.75, .75, 3.36), (-1.95, .72, 4.2), .04, .04, '#e9dfca', BRANCO)
    d.bola((-1.955, .72, 4.23), .045, DOURADO, DOURADO2, 6, 4)
    ban = [(-1.93, .72, 4.15), (-2.2, .65, 4.1), (-2.5, .74, 4.0), (-2.33, .7, 3.95), (-2.44, .76, 3.86), (-2.2, .66, 3.84), (-1.88, .72, 3.86)]
    c = [rgb('#e8705a')] * 7
    d.add(ban, [(0, 1, 5, 6), (1, 2, 3, 5), (3, 4, 5)][::1], c, [ZERO] * 7)
    d.add(ban, [(6, 5, 1, 0), (5, 3, 2, 1), (5, 4, 3)], [tom(k, .92) for k in c], [ZERO] * 7)
    for s in (1, -1):
        d.add([(-2.12, .675 - .006 * s, 4.06), (-2.02, .7 - .006 * s, 4.06), (-2.02, .7 - .006 * s, 3.96), (-2.12, .675 - .006 * s, 3.95)], [(0, 1, 2, 3)[::-s]], [rgb('#ffd98a')] * 4, [ZERO] * 4)

    destrocos(d)
    varal(d)
    verde(d)

    folha_porta = Peca(5, .04)
    porta_caida(folha_porta)
    d.pe(.1, .82)
    corpo = [m.obj(), d.obj()]
    modelo('townhall_ruina', corpo, door=([folha_porta.obj()], (2.03, -2.4, .03)))
    enxuga('townhall_ruina')


def destrocos(d):
    """O que caiu: dentro do salao, na frente leste e em volta."""
    r = d.r
    # dentro: um pedaco do telhado apoiado na parede, tijolos, telhas, poca com barquinho de papel
    pedaco_telhado(d, girar((2.05, 1.35, .95), 47, -6, -58), 5, 4, {(0, 3), (4, 3), (1, 3)})
    for x, y, g in ((1.3, -.7, 20), (2.4, .1, 80), (1.0, 1.5, -30), (2.5, -.8, 10), (1.2, .5, 60), (.5, 1.2, 140)):
        d.telha(girar((x, y, .32), r.uniform(-8, 8), r.uniform(-8, 8), g))
    for x, y, z in ((2.75, -.5, .3), (2.6, -.25, .3), (2.8, .1, .3), (2.55, .35, .3), (2.72, -.1, .385), (1.55, -1.0, .3), (1.2, 1.9, .3), (1.6, 1.8, .3), (.9, 2.0, .3), (2.85, .6, .3), (2.35, -1.05, .3)):
        d.tijolo((x, y, z), r.uniform(0, 180))
    d.viga((1.25, .1, .36), (2.7, .75, .75), .1, .11, q=(1, 1))
    poca = [(1.62 + .5 * (1 + .16 * math.sin(3 * a)) * math.cos(a), -.35 + .34 * (1 + .12 * math.cos(2 * a)) * math.sin(a), .306) for a in (i * math.tau / 16 for i in range(16))]
    d.add(poca, [tuple(range(16))], [rgb('#9fdfe8')] * 16, [ZERO] * 16)
    barco_papel(d, girar((1.68, -.38, .31), 0, 0, 35))
    # frente leste: metade do frontao no chao
    with d.em(girar((2.92, -1.86, .22), 8, -8, 14)):
        d.recorte([(-.5, 0), (.62, 0), (.6, .08), (-.3, .52), (-.42, .4), (-.34, .3), (-.5, .2), (-.4, .1)], -.16, .16, REBOCO, REBOCO2, .02, girar((0, 0, -.18)))
        M = girar((.17, 0, .19), 0, 26, 0)
        with d.em(M):
            d.viga((-.5, 0, .0), (.5, 0, 0), .5, .07, AZUL, AZUL2, (1, 0))
            for i in range(3):
                for j in range(2):
                    d.telha(girar((-.34 + .3 * i, -.13 + .28 * j, .035), 0, 0, 90 + r.uniform(-6, 6)), .3, .36, .045, avesso=False)
    for x, y, z in ((1.75, -1.62, 0), (1.9, -1.78, 0), (3.36, -1.5, 0), (3.3, -2.28, 0), (3.1, -2.36, 0), (2.62, -2.34, 0), (1.5, -2.3, 0), (3.28, -.6, 0), (3.3, -.3, 0), (3.27, .4, 0), 
                    (2.3, 2.36, 0), (2.05, 2.4, 0), (1.45, 2.36, 0), (-1.9, 2.36, 0), (-3.3, .55, 0), (-3.26, .1, 0)):
        d.tijolo((x, y, z), r.uniform(0, 180))
    for x, y, g in ((1.42, -2.42, 30), (3.3, -1.2, 70), (3.3, .9, 95), (3.28, 1.4, 80), (.9, 2.33, 10), (1.85, 2.33, -25), (-3.3, 1.5, 100), (-1.2, -2.2, 160), (2.75, 2.33, 40)):
        d.telha(girar((x, y, .012), r.uniform(-7, 7), r.uniform(-9, 9), g))
    d.telha(girar((3.2, -.95, .14), 0, 58, 10))


def porta_caida(m):
    """A folha da porta, encostada embaixo da janela torta."""
    arc = [(.45 * math.cos(math.pi * i / 8), .88 + .42 * math.sin(math.pi * i / 8)) for i in range(9)]
    with m.em(girar((2.03, -2.4, .03), -43, 0, 5)):
        m.recorte([(-.45, .0), (.45, .0)] + arc, -.035, .035, '#8a4f3c', '#a8664c', .012, verso=True)
        for k in (-.27, -.09, .09, .27):
            m.ripa((k, -.034, .56), (1, 0, 0), UP, .012, 1.08, .004, '#6b3a2c', .001)
        for z in (.26, .82):
            m.ripa((-.12, -.034, z), (1, 0, 0), UP, .6, .055, .016, '#5b504c', .005)
        m.moldura(curva(lambda a: .19, 12, 0, 1.0), curva(lambda a: .13, 12, 0, 1.0), -.06, -.034, '#6b3a2c', '#cfe6ea')
        m.bola((.34, -.07, .6), .042, DOURADO, DOURADO2, 8, 5)


def barco_papel(m, M):
    with m.em(M):
        a, b = '#fffdf6', '#e6eef2'
        p = {'f': (0, -.17, .1), 't': (0, .17, .1), 'e': (-.055, 0, .06), 'd': (.055, 0, .06), 'fb': (0, -.09, 0), 'tb': (0, .09, 0), 'c': (0, 0, .17), 'cf': (0, -.07, .06), 'ct': (0, .07, .06)}
        for f, c in ((('fb', 'd', 'f'), a), (('tb', 't', 'd'), b), (('fb', 'tb', 'd'), a), (('fb', 'f', 'e'), b), (('tb', 'e', 't'), a), (('fb', 'e', 'tb'), b), (('f', 'd', 'e'), a), (('t', 'e', 'd'), a),
                     (('cf', 'd', 'c'), a), (('d', 'ct', 'c'), b), (('ct', 'e', 'c'), a), (('e', 'cf', 'c'), b)):
            m.add([p[k] for k in f], [(0, 1, 2)], [rgb(c)] * 3, [ZERO] * 3)


def varal(d):
    """Papeis da prefeitura secando entre a coluna e uma estaca."""
    a, b = Vector((-1.32, -1.8, 1.9)), Vector((-3.3, -2.28, 1.72))
    d.viga((-3.36, -2.3, 0), (-3.3, -2.28, 1.82), .07, .07, TABUA, TABUA2)
    P = lambda t: a + (b - a) * t - UP * .22 * math.sin(math.pi * t)
    d.corda([P(i / 12) for i in range(13)], .011, 4)
    d.corda([(-1.27 + .1 * math.cos(g), -1.72 + .1 * math.sin(g), 1.9) for g in (i * math.tau / 8 for i in range(8))], .014, 4, ciclo=True)
    ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x)) + 180
    for i, (t, w, h) in enumerate(((.13, .21, .28), (.31, .25, .2), (.49, .2, .27), (.68, .24, .31), (.86, .19, .24))):
        p = P(t)
        d.papel(girar(p, (-6, 4, -3, 7, -5)[i], (3, -4, 2, -3, 5)[i], ang), w, h, i)
        for s in (-1, 1):
            d.pregador(p + Vector((math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0)) * s * w * .32, ('#e2705a', '#ffcf5a', '#5aa3a0')[(i + s) % 3])


def verde(d):
    """Plantinhas entre as pedras, hera e musgo."""
    r = d.r
    hera_r(d, [(-2.95, .3, .2), (-2.99, .62, .17), (-2.94, .95, .18), (-2.98, 1.28, .15), (-2.92, 1.6, .16), (-2.98, 1.92, .13)], -1.47, 1, '#fffaf0')
    with d.em(girar(rz=180)):
        hera_r(d, [(2.9, .3, .2), (2.94, .62, .18), (2.88, .95, .17), (2.93, 1.25, .13)], -2.27, 1, '#ffd1df')
    with d.em(girar(rz=90)):
        hera_r(d, [(1.95, .32, .19), (1.9, .62, .17), (1.96, .92, .16), (1.9, 1.2, .13)], -3.1, 1, '#ffd1df')
    # moita da frente: sobreviveu descabelada
    d.copa([(-2.35, -1.72, .16, .26, .16, .17), (-1.9, -1.7, .12, .2, .14, .14)], 48, .16, .066, ('#3d8a3c', '#5fb04c', '#a6dd6c'), fundo=-.6)
    for x, y, z, c in ((-2.45, -1.86, .32, '#ff8a76'), (-2.2, -1.84, .33, '#fffaf0'), (-1.88, -1.82, .27, '#ffd75e')):
        d.florzinha((x, y, z), c, .075)
    for x, y, n, h, f in ((-1.62, -2.1, 5, .2, None), (-.52, -2.5, 4, .14, None), (.44, -2.5, 4, .15, '#ffd257'), (1.55, -1.98, 5, .2, '#ff9ec2'), (1.05, -2.3, 4, .16, None), (2.85, -2.44, 5, .2, '#fffaf0'), (3.35, -1.45, 4, .18, None),
                          (3.3, .7, 5, .2, '#ffd257'), (3.3, 1.75, 5, .19, None), (2.6, 2.4, 5, .19, '#fffaf0'), (1.2, 2.4, 5, .17, None), (-.3, 2.4, 4, .16, '#ff9ec2'), (-1.4, 2.4, 4, .16, None),
                          (-3.3, 1.9, 5, .2, None), (-3.3, .8, 4, .18, '#ffd257'), (-3.3, -.7, 5, .2, None)):
        d.tufo(x, y, n - 1, h * 1.08, 0, f)
    for x, y, z in ((.95, -1.8, .3), (-.08, -2.24, .2), (2.2, -.95, .3), (1.8, .95, .3), (2.85, 1.0, .3)):
        d.tufo(x, y, 4, .17, z)
    # um brotinho nascendo no alto da parede quebrada
    for x, y, z, g in ((3.12, -.1, .62, 0), (2.62, -1.32, 1.25, 40), (-1.4, 2.12, 0, 0)):
        if z:
            d.tubo([Vector((x, y, z - .02)), Vector((x + .02, y, z + .1)), Vector((x, y, z + .2))], (.011, .01, .008), '#4c8f3f', '#79bd52', 4)
            for k in range(4):
                a = math.radians(g + k * 90)
                o = Vector((math.cos(a), math.sin(a), 0))
                d.folha(Vector((x, y, z + (.2 if k % 2 else .12))), (o + UP * .5).normalized(), (UP - o * .5).normalized(), .13, .05, rgb('#4f9a43'), rgb('#a8e070'), UP, .2)
    for p, o in (((1.32, -1.7, .72), UP), ((-1.4, -1.9, .3), UP), ((1.1, -1.9, .3), UP), ((-.9, -2.45, .1), UP), ((.7, -2.42, .1), UP), ((-1.2, -2.2, .2), UP), ((3.05, .25, .62), UP), ((2.2, -1.35, 1.72), UP),
                 ((1.15, 2.1, 1.35), UP), ((-1.5, -1.6, 2.23), UP), ((-2.6, 1.9, 2.8), Vector((-.4, .6, .8))), ((-2.9, -.8, 2.85), Vector((-.6, 0, .8))), ((-.9, -1.3, 2.95), Vector((0, -.6, .8)))):
        d.musgo(p, 7, .08, o, 1.15)


def fecha_peca(nome, m, sombra=.32, **extras):
    o = part('tmp', [m.obj()])
    if sombra:
        sombreia(o, sombra, .2)
    modelo(nome, [o], **extras)


def fatia(m, prof, seg, i0, i1, cor, top=None, M=None, onda=None):
    """Pedaco de torneado, do gomo i0 ao i1. prof = secao fechada [(raio, z, tom)...]: por fora de baixo para cima e volta por dentro."""
    k, vs, tn = len(prof), [], []
    for i in range(i0, i1 + 1):
        a = math.tau * i / seg
        for q, z, t in prof:
            q *= onda(a, z) if onda else 1
            vs.append(Vector((q * math.cos(a), q * math.sin(a), z)))
            tn.append(t)
    n = i1 - i0
    fs = [(i * k + j, i * k + k + j, i * k + k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)]
    m.peca(vs, fs, cor, top, M, tons=tn, solto=None)
    for r, vira in ((0, True), (n, False)):  # a quebra mostra a pedra clara
        f = tuple(range(k))
        m.peca(vs[r * k:r * k + k], [f if vira else f[::-1]], '#fbf3e2', None, M, solto=None)


def tambor(m, r, h, n=12, cor=PEDRA, top=PEDRA2, onda=None, alto=.07, lisa=(False, False)):
    """Tambor de coluna em pe' na origem, com as pontas quebradas (menos as `lisa`)."""
    an = [(math.cos(math.tau * i / n), math.sin(math.tau * i / n), (onda(i) if onda else 1) * r) for i in range(n)]
    z0 = [0 if lisa[0] else m.r.uniform(-alto, alto * .6) for _ in an]
    z1 = [h if lisa[1] else h + m.r.uniform(-alto * .6, alto) for _ in an]
    a, b = [(x * q, y * q, z) for (x, y, q), z in zip(an, z0)], [(x * q, y * q, z) for (x, y, q), z in zip(an, z1)]
    c0, c1 = rgb(cor), rgb(top)
    m.add(a + b, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], [mistura(c0, c1, .5 + .5 * (i % 2)) for i in range(n)] * 2, [ZERO] * 2 * n)
    for pts, z, s in ((a, 0, -1), (b, h, 1)):
        m.add(pts + [(0, 0, z - s * .01)], [(i, (i + 1) % n, n)[::s] for i in range(n)], [rgb('#fbf3e2')] * n + [rgb('#dccfb6')], [ZERO] * (n + 1))


def monte_chao(m, r=.42, h=.055, cor='#cdb98f', top='#e8d9b4', n=12):
    """Montinho de areia clara debaixo do entulho."""
    f = [m.r.uniform(.85, 1.1) for _ in range(n)]
    onda = lambda a, z: f[int(a / math.tau * n) % n]
    m.gira([(r, 0, .9), (r * .8, h * .7), (r * .4, h, 1.03), (0, h * 1.1)], n, cor, top, onda=onda)


# ---------- chafariz seco ----------
def chafariz_ruina():
    m, T_ = Peca(7, .06), math.tau
    r = m.r
    cor = lambda: r.choice(PEDRA_CLARA)
    m.gira([(1.42, 0), (1.42, .06), (1.2, .06)], 18, '#a39a88', tampa=False)
    n = 18
    for i in range(n):  # degrau
        a = T_ * i / n
        if i in (2, 9, 14):
            continue
        with m.em(girar((r.uniform(-.015, .015), r.uniform(-.015, .015), r.uniform(-.012, .006)), r.uniform(-.6, .6), r.uniform(-.6, .6))):
            m.aduela([(1.47, 0), (1.47, .075), (1.44, .105), (1.2, .115)], a, a + T_ / n, cor(), passos=2)
    falha = lambda a: abs((math.degrees(a) + 55 + 180) % 360 - 180)      # a brecha fica na frente, a' direita
    m.gira([(1.17, .05), (1.17, .3)], 18, '#a89f8c', tampa=False)
    with m.em(girar(rz=-55)):  # argamassa por tras das pedras, aberta na brecha
        fatia(m, [(1.2, .05, .8), (1.22, .42, 1), (1.13, .42, 1), (1.13, .15, .8)], 24, 2, 22, '#a89f8c')
    for f in range(2):
        for i in range(18):
            a = T_ * (i + f * .5) / 18
            if falha(a) < (12 if f == 0 else 26):
                continue
            o = Vector((math.cos(a), math.sin(a), 0))
            almofada(m, o * 1.225 + UP * (.185 + f * .148), UP.cross(o), UP, o, .41, .145, .05 * r.uniform(.8, 1.3), tom(rgb(cor()), r.uniform(.88, .99)), .3, raso=True)
    # chao da bacia, seco e rachado
    vs, cs = [Vector((0, 0, .2))], [rgb('#e8dcbf')]
    for q, z, c in ((.7, .19, '#dfd1b0'), (1.12, .2, '#c9ba98'), (1.12, .4, '#b8aa8c')):
        for i in range(18):
            vs.append(Vector((q * math.cos(T_ * i / 18), q * math.sin(T_ * i / 18), z)))
            cs.append(tom(rgb(c), r.uniform(.97, 1.03)))
    fs = [(0, 1 + i, 1 + (i + 1) % 18) for i in range(18)] + [(1 + 18 * k + i, 19 + 18 * k + i, 19 + 18 * k + (i + 1) % 18, 1 + 18 * k + (i + 1) % 18) for k in (0, 1) for i in range(18)]
    m.add(vs, fs, cs, [ZERO] * len(vs))
    for a0, pts in ((20, (.45, .62, .8, 1.05)), (75, (.5, .7, .95)), (150, (.45, .65, .85, 1.08)), (215, (.45, .6, .85)), (300, (.5, .75, 1.0))):
        ps = []
        for k, q in enumerate(pts):
            a = math.radians(a0 + (9 if k % 2 else -7))
            ps.append(Vector((q * math.cos(a), q * math.sin(a), .208)))
        l = Vector((-math.sin(math.radians(a0)), math.cos(math.radians(a0)), 0))
        m.fita(ps, [.008, .018, .016, .005][:len(ps)] if len(ps) == 4 else [.008, .018, .005], -l, [rgb('#a5936f')] * len(ps), Vector(ZERO))
    # pocinha com folhas
    m.add([Vector((-.42 + .3 * (1 + .14 * math.sin(3 * a)) * math.cos(a), -.72 + .2 * math.sin(a), .212)) for a in (T_ * i / 14 for i in range(14))], [tuple(range(14))], [rgb('#a4dfe6')] * 14, [ZERO] * 14)
    # borda: faltam pedras na brecha e duas escorregaram
    n = 16
    perfil = [(1.37, .4), (1.405, .425), (1.405, .49), (1.37, .528), (1.11, .528), (1.075, .49), (1.075, .38)]
    clara = lambda: r.choice(('#f1e7d2', '#e8ddc6', '#f6eeda', '#e4d6bf'))
    for i in range(n):
        a = T_ * (i + .5) / n
        am = a + T_ / n / 2
        if falha(am) < 24:
            continue
        torta = falha(am) < 47 or i == 6
        o = Vector((math.cos(am), math.sin(am), 0))
        M = Matrix.Translation(o * 1.24 + UP * .45) @ Matrix.Rotation(r.choice((-1, 1)) * .1, 4, o) @ Matrix.Translation(-(o * 1.24 + UP * .45) - UP * .025) if torta else Matrix()
        with m.em(M):
            m.aduela(perfil, a, a + T_ / n, clara(), passos=2, junta=.016)
    # as que cairam para fora
    for x, y, g, rx in ((1.22, -1.2, -62, 12), (.62, -1.36, 28, 8)):
        with m.em(girar((x, y, .02), rx, 0, g) @ Matrix.Translation((-1.24, 0, -.38))):
            m.aduela(perfil, -T_ / 32, T_ / 32, clara(), passos=2, junta=.016)
    # pe' da coluna, quebrada
    m.gira([(.4, .18, .85), (.4, .5), (.37, .53, 1.05), (.3, .54)], 8, '#cbbfa9', '#efe5cf', tampa=False)
    m.gira([(.3, .52, .8), (.33, .56), (.32, .6, 1.05), (.25, .63, .85), (.17, .69, .85), (.15, .76)], 14, '#cfc2aa', '#f0e6d0', tampa=False)
    with m.em(girar((0, 0, .75), 3, -4)):
        tambor(m, .165, .3, 14, '#cfc2aa', '#f0e6d0', lambda i: 1.06 if i % 2 else .95, .07, (True, False))
    # um pezinho de flor no alto dela
    for g, h, c in ((20, .2, '#ffd257'), (140, .26, '#ff9ec2'), (260, .17, '#fffaf0')):
        a = math.radians(g)
        q = Vector((.08 * math.cos(a), .08 * math.sin(a), 1.02 + h))
        m.tubo([Vector((0, 0, 1.0)), q], (.009, .007), '#4c8f3f', '#79bd52', 4)
        m.florzinha(q, c, .07, (math.cos(a) * .5, math.sin(a) * .5 - .3, .8))
    for k in range(6):
        a = k * 1.05
        o = Vector((math.cos(a), math.sin(a), 0))
        m.folha(Vector((0, 0, 1.03)) + o * .03, (o + UP * .5).normalized(), (UP - o * .5).normalized(), .16, .05, rgb('#4f9a43'), rgb('#a8e070'), UP, .5)
    # a taca grande caiu inteira, encostada na borda; falta uma lasca
    pf = lambda R, z, h: [(.06, z, .75), (R * .3, z, .75), (R * .6, z + h * .2, .85), (R * .88, z + h * .55, .95), (R, z + h * .92, 1.06), (R * .95, z + h, 1.1), (R * .86, z + h * .9, 1), (R * .74, z + h * .55, .85), (R * .4, z + h * .32, .8), (.06, z + h * .28, .78)]
    lob = lambda a, z: 1 + .03 * math.cos(8 * a)
    with m.em(girar((-.72, .52, .62), 34, -36, 0) @ girar((0, 0, -.1), 0, 0, 100)):
        fatia(m, pf(.64, 0, .27), 28, 2, 27, '#cdbfa6', '#f6eedb', onda=lob)
    # a tacinha partiu em duas
    with m.em(girar((.3, -.78, .3), 30, 25, 40)):
        fatia(m, pf(.34, -.08, .17), 18, 0, 9, '#cdbfa6', '#f6eedb')
    with m.em(girar((-1.02, -1.18, .17), 172, 8, 20)):
        fatia(m, pf(.34, -.08, .17), 18, 0, 8, '#cdbfa6', '#f6eedb')
    # a pinha dourada, tombada
    with m.em(girar((.52, .62, .27), 78, 0, 50)):
        m.gira([(.05, -.12, .8), (.05, -.06), (.085, -.03, 1.05), (.045, .0), (.078, .05), (.08, .09, 1.05), (.055, .15, 1.1), (.025, .205, 1.15), (0, .24, 1.2)], 10, DOURADO, DOURADO2)
    for x, y, g in ((.75, -.35, 20), (-.2, .85, 60), (.2, -.98, 100)):
        m.moeda((x, y, .215), .04, r.uniform(-10, 10), 0, g)
    for x, y, g, d in ((1.0, -.92, 20, (.2, .15, .11)), (.86, -1.08, 70, (.16, .13, .1)), (1.32, -.86, 40, (.15, .12, .09)), (1.12, -.72, 10, (.13, .1, .08))):
        m.ripa_solta((x, y, 0 if math.hypot(x, y) > 1.4 else .11), d, cor(), g, r.uniform(-8, 8), r.uniform(-8, 8), .02)
    for g in (-160, -118, -92, -12, 25, 80, 118, 165):
        a = math.radians(g)
        o = Vector((math.cos(a), math.sin(a), 0))
        m.musgo(o * 1.3 + UP * .525, 7, .08, UP + o * .4, 1.1)
    for g, q in ((200, 1.45), (100, 1.45), (20, 1.45)):
        a = math.radians(g)
        m.musgo((q * math.cos(a), q * math.sin(a), .1), 6, .08, UP, 1.0)
    for g, q, z, f in ((-140, 1.46, 0, '#ffd257'), (-100, 1.44, 0, None), (-20, 1.46, 0, '#fffaf0'), (45, 1.44, 0, None), (90, 1.46, 0, '#ff9ec2'), (135, 1.46, 0, None), (180, 1.44, 0, '#ffd257'), (-50, 1.2, .1, None),
                       (-75, .95, .2, None), (10, .95, .2, '#ff9ec2'), (60, .55, .2, None), (110, .95, .2, None), (195, .98, .2, '#fffaf0')):
        a = math.radians(g)
        m.tufo(q * math.cos(a), q * math.sin(a), 4, .19, z, f)
    m.pe(.1, .82)
    fecha_peca('fountain_ruina', m, .28)


# ---------- o que a enchente deixou na praca ----------
def banco_quebrado():
    m = Peca(11, .06)
    fio = lambda x, yz: m.varre([(x, y, z) for y, z in yz], sec(.046, .04), FERRO, FERRO2, ref=(1, 0, 0), ch=0)
    with m.em(girar((0, 0, 0), 0, -9, 0) @ Matrix.Translation((.05, 0, .07))):
        for s in (-1, 1):
            x = s * .38
            fio(x, [(.29, 0 if s < 0 else .14), (.2, .16), (.19, .3), (.23, .56), (.265, .74)])
            if s < 0:
                fio(x, [(-.26, 0), (-.2, .14), (-.17, .29)])
            fio(x, [(-.21, .29), (.19, .28)])
        for y, z, a, b, q in ((-.17, .31, -.48, .46, (0, 0)), (-.05, .315, -.48, .1, (0, 1)), (.07, .315, -.46, .47, (0, 0))):
            m.viga((a, y, z), (b, y, z - (.02 if q[1] else 0)), .1, .035, MEL, MEL2, q)
        m.viga((-.47, .2, .46), (.47, .2, .46), .035, .08, MEL, MEL2)
        m.viga((-.47, .235, .62), (-.02, .225, .56), .035, .08, MEL, MEL2, (0, 1))
        m.viga((.16, .235, .62), (.47, .235, .62), .035, .08, MEL, MEL2, (1, 0))
    m.viga((.1, -.36, .025), (.5, -.2, .025), .1, .035, MEL, MEL2, (1, 0))
    m.viga((.3, -.28, .06), (.46, .12, .2), .08, .035, MEL, MEL2, (0, 1))
    fio(.44, [(-.02, .02), (-.12, .03), (-.24, .025)])
    m.musgo((-.2, .06, .34), 5, .06)
    m.tufo(-.34, -.3, 4, .17, 0, '#ffd257')
    m.tufo(.3, .3, 4, .18)
    m.pe(.08, .8)
    fecha_peca('banco_quebrado', m)


def poste_torto():
    m = Peca(3, .04)
    m.m = Matrix.Translation((-.24, 0, 0))
    m.gira([(.2, 0, .8), (.2, .05), (.155, .08), (.12, .135, 1.1), (.075, .19, .85), (.09, .27, 1.1), (.05, .32, .85)], 8, FERRO, FERRO2, tampa=False)
    pts = [(0, 0, .28), (.01, 0, .6), (.05, 0, .88), (.14, 0, 1.12), (.27, 0, 1.31), (.36, 0, 1.4)]
    m.varre(pts, redondo(.038, 7), FERRO, FERRO2, ref=(0, 1, 0), ch=0)
    m.gira([(.05, .56, .85), (.062, .58, 1.1), (.05, .6)], 9, DOURADO, DOURADO2, (.01, 0, 0), tampa=False)
    with m.em(girar((.36, 0, 1.39), 0, 62, 0)):  # lanterna apagada, de cabeca baixa
        m.gira([(.04, -.02), (.13, .03, 1.1), (.15, .05), (.12, .06, .8)], 6, FERRO, FERRO2, giro=0, tampa=True)
        for i in range(6):
            a, b = math.tau * i / 6, math.tau * (i + 1) / 6
            p = lambda g, q, z: Vector((q * math.cos(g), q * math.sin(g), z))
            m.varre([p(a, .125, .05), p(a, .165, .33)], redondo(.013, 3), FERRO, FERRO2, ch=0)
            if i in (0, 1, 3, 4):
                q = [p(a, .118, .06), p(b, .118, .06), p(b, .155, .32), p(a, .155, .32)]
                if i == 1:
                    q = [q[0], q[1], (q[1] + q[2]) / 2, (q[0] + q[1]) / 2 + UP * .08, (q[0] + q[3]) / 2]
                f = tuple(range(len(q)))
                m.add(q, [f], [rgb('#cfe4e4')] * len(q), [ZERO] * len(q))
                m.add(q, [f[::-1]], [rgb('#a9c6c8')] * len(q), [ZERO] * len(q))
        m.gira([(.19, .32, .7), (.235, .345), (.17, .42), (.07, .5, 1.08), (0, .58, 1.1)], 9, '#cf5743', '#f58a6e')
    # um laco de corda: alguem tentou segurar
    for z in (.7, .735):
        m.corda([(.025 + .05 * math.cos(g), .05 * math.sin(g), z) for g in (i * math.tau / 7 for i in range(7))], .016, 4, ciclo=True)
    m.varre([(.03, -.05, .7), (.05, -.09, .6), (.03, -.08, .5)], redondo(.013, 4), CORDA, CORDA2, ch=0)
    m.tufo(-.16, -.16, 5, .2, 0, '#ff9ec2')
    m.tufo(.17, .14, 4, .18)
    m.musgo((-.1, -.12, .1), 6, .06)
    m.pe(.08, .8)
    fecha_peca('poste_torto', m)


def vaso_quebrado():
    m = Peca(9, .05)
    barro, barro2 = '#c56c48', '#eb9a72'
    pf = [(.1, 0, .7), (.2, 0, .8), (.28, .2, .95), (.31, .36, 1), (.355, .37, .9), (.36, .45, 1.1), (.31, .46, 1.1), (.29, .36, .8), (.25, .2, .7), (.1, .1, .65)]
    with m.em(girar((0, .02, 0), 0, -4, 0)):
        fatia(m, pf, 16, -2, 11, barro, barro2)          # falta a frente, a' esquerda
    # terra que escorreu (clara, seca)
    m.gira([(.27, .0, .85), (.25, .16), (.24, .33, 1.05), (0, .38, 1.1)], 10, '#a97f55', '#c79c6c', (.0, .02, 0))
    m.gira([(.24, 0, .85), (.19, .07), (.08, .12, 1.05), (0, .13)], 9, '#a97f55', '#c79c6c', (-.2, -.2, 0))
    for x, y, g, rx in ((-.36, -.32, 30, 14), (.26, -.38, 200, -160)):
        with m.em(girar((x, y, .08), rx, 0, g) @ Matrix.Translation((-.28, 0, -.25))):
            fatia(m, [(.27, .18, .9), (.31, .36, 1), (.36, .45, 1.1), (.31, .46, 1.1), (.25, .2, .75)], 16, -1, 1, barro, barro2)
    for i in range(9):
        a = i * 2.4
        o = Vector((math.cos(a), math.sin(a), 0))
        m.folha(Vector((0, .02, .36)) + o * .08, (o + UP * (.9 if i % 3 else .3)).normalized(), (UP - o * .6).normalized(), .2, .065, rgb('#3f8a3c'), rgb('#a8e070'), (UP + o * .4).normalized(), .5)
    for x, y, z, c, k in ((-.06, -.06, .62, '#ff8fb8', .1), (.12, .04, .56, '#ffd257', .085), (-.02, .16, .55, '#fffaf0', .085), (-.24, -.24, .27, '#ff8fb8', .07)):
        m.tubo([Vector((x * .3, y * .3 + .02, .36)) if z > .4 else Vector((-.2, -.2, .1)), Vector((x, y, z))], (.011, .008), '#4c8f3f', '#79bd52', 4)
        m.florzinha((x, y, z), c, k, (x, y - .25, .8))
    m.tufo(.3, .22, 4, .16)
    m.pe(.08, .82)
    fecha_peca('vaso_quebrado', m)


def entulhos():
    m = Peca(31, .06)           # a: tijolos com uma tabua
    monte_chao(m)
    for x, y, z, g in ((-.2, -.1, .03, 12), (.02, -.16, .03, -8), (.22, -.08, .03, 25), (-.24, .12, .03, 70), (.0, .06, .05, 5), (.22, .14, .03, -30), (-.1, -.05, .13, 40), (.12, -.02, .13, -15), (.0, .12, .135, 80), (.02, .02, .215, 20), (.38, -.24, 0, 50), (-.38, -.26, 0, -20)):
        m.tijolo((x, y, z), g + m.r.uniform(-6, 6), (.21, .115, .09), m.r.uniform(-7, 7), m.r.uniform(-7, 7))
    m.viga((-.42, .3, .05), (.3, -.02, .4), .13, .035, TABUA, TABUA2, (0, 1))
    m.viga((-.1, .38, .03), (.42, .26, .06), .12, .035, TABUA, TABUA2, (1, 0))
    m.telha(girar((.3, -.36, .03), 8, 0, -30), .3, .34)
    m.telha(girar((-.2, -.36, .03), 4, 10, 15), .3, .34)
    m.musgo((.03, .02, .31), 6, .06)
    m.tufo(.4, .06, 4, .18, 0, '#ffd257')
    m.tufo(-.4, .0, 4, .17)
    m.pe(.08, .85)
    fecha_peca('entulho_a', m)

    m = Peca(32, .06)           # b: telhas azuis com viga partida
    monte_chao(m)
    for x, y, z, rx, ry, g in ((-.22, -.12, .05, 6, -10, 20), (.06, -.22, .04, 4, 6, -12), (.28, -.06, .05, -8, 12, 60), (-.2, .2, .05, 8, 0, 120), (.12, .22, .05, -6, 8, 200), (-.05, -.02, .11, 10, 6, 40), (.14, .04, .15, -8, 10, -30), (-.36, -.3, .01, 0, 0, 75)):
        m.telha(girar((x, y, z), rx, ry, g), .32, .37)
    m.telha(girar((.02, .1, .29), 62, 0, 12), .32, .37)
    m.viga((-.44, .02, .1), (.36, .26, .3), .11, .11, q=(0, 1))
    m.viga((.02, -.3, .06), (.42, -.24, .1), .09, .09, q=(1, 1))
    for x, y, g in ((.36, .3, 20), (-.36, .34, 65), (.2, -.42, 5)):
        m.tijolo((x, y, 0), g, (.2, .11, .085))
    m.papel(girar((-.1, -.42, .03), 82, 0, 24), .2, .26, 0)
    m.tufo(-.42, .14, 4, .18, 0, '#ff9ec2')
    m.tufo(.42, .04, 4, .17)
    m.musgo((-.1, .12, .24), 6, .06)
    m.pe(.08, .85)
    fecha_peca('entulho_b', m)

    m = Peca(33, .06)           # c: pedras lavradas e tabuas, com um brotinho no meio
    monte_chao(m)
    for x, y, z, d, g, c in ((-.18, -.12, .03, (.34, .24, .2), 12, '#cbc1ac'), (.2, -.14, .03, (.26, .22, .16), -20, '#dbd2bf'), (-.02, .2, .03, (.32, .22, .18), -6, '#c4b9a5'), (-.05, .03, .21, (.27, .2, .15), 34, '#e2d9c6'), (.32, .16, .02, (.18, .16, .13), 40, '#c9bfab')):
        m.ripa_solta((x, y, z), d, c, g, m.r.uniform(-6, 6), m.r.uniform(-6, 6), .028, '#f1e8d6')
    with m.em(girar((.3, -.32, .1), 90, 0, 65) @ Matrix.Translation((0, 0, -.11))):
        tambor(m, .1, .22, 10)
    m.viga((-.44, -.28, .04), (.1, .1, .42), .13, .035, TABUA, TABUA2, (0, 1))
    m.viga((-.46, .1, .03), (-.1, .42, .05), .12, .035, TABUA, TABUA2, (0, 1))
    m.viga((.12, .4, .2), (.42, -.06, .22), .1, .035, TABUA, TABUA2, (1, 1))
    for k in range(6):
        a = k * 1.05
        o = Vector((math.cos(a), math.sin(a), 0))
        m.folha(Vector((.16, .06, .2 + .03 * k)), (o + UP * .6).normalized(), (UP - o * .6).normalized(), .15, .05, rgb('#4f9a43'), rgb('#a8e070'), UP, .4)
    m.florzinha((.16, .04, .48), '#fffaf0', .085, (0, -.4, .9))
    m.tubo([Vector((.16, .06, .16)), Vector((.16, .05, .47))], (.011, .008), '#4c8f3f', '#79bd52', 4)
    m.musgo((-.18, -.14, .24), 6, .07)
    m.tufo(-.38, -.02, 4, .18)
    m.tufo(.1, -.42, 4, .16, 0, '#ffd257')
    m.pe(.08, .85)
    fecha_peca('entulho_c', m)


def coluna_caida():
    m = Peca(41, .05)
    can = lambda i: 1.05 if i % 2 else .94
    deita = lambda x, y, z, g, ry=90: girar((x, y, z), 0, ry, 0) if not g else girar((x, y, z), 0, 0, g) @ girar((0, 0, 0), 0, ry, 0)
    with m.em(deita(-.92, .05, .235, 4)):              # base ainda presa ao fuste
        m.ripa_solta((0, 0, 0), (.44, .44, .09), PEDRA, ch=.02, top=PEDRA2)
        m.add([(-.2, -.2, 0), (-.2, .2, 0), (.2, .2, 0), (.2, -.2, 0)], [(0, 1, 2, 3)], [rgb('#cfc5b2')] * 4, [ZERO] * 4)
        m.gira([(.22, .08, .9), (.235, .11), (.21, .15, 1.05), (.18, .17, .85)], 12, PEDRA, PEDRA2, tampa=False)
        with m.em(Matrix.Translation((0, 0, .16))):
            tambor(m, .175, .62, 12, '#d3c9b6', '#f3ead8', can, .07, (True, False))
    with m.em(deita(.03, -.08, .17, -14)):
        tambor(m, .17, .38, 12, '#d3c9b6', '#f3ead8', can, .06)
    with m.em(deita(.56, .1, .2, 22, 74)):             # capitel
        m.gira([(.14, -.06, .8), (.17, .0), (.16, .04, .85), (.21, .1, 1.05), (.22, .14)], 12, PEDRA, PEDRA2, tampa=False)
        m.add([(.14 * math.cos(math.tau * (i + .5) / 12), .14 * math.sin(math.tau * (i + .5) / 12), -.06) for i in range(12)], [tuple(range(12))[::-1]], [rgb('#fbf3e2')] * 12, [ZERO] * 12)
        m.ripa_solta((0, 0, .13), (.42, .42, .1), PEDRA, ch=.02, top=PEDRA2)
    for x, y, d, g in ((.5, -.3, (.17, .13, .11), 20), (.24, .26, (.13, .11, .08), 60), (-.12, -.32, (.12, .09, .07), 10), (.82, -.26, (.11, .1, .07), 45)):
        m.ripa_solta((x, y, 0), d, '#d8cebb', g, 6, 5, .02, '#f3ead8')
    m.musgo((-.55, .02, .42), 9, .1)
    m.musgo((.2, -.1, .35), 6, .07)
    m.tufo(-.6, -.24, 5, .2, 0, '#ff9ec2')
    m.tufo(.3, .14, 4, .19, 0, '#ffd257')
    m.tufo(-.2, .3, 4, .18)
    m.pe(.08, .85)
    fecha_peca('coluna_caida', m)


# ---------- terreno em obra ----------
NO = .42                                             # altura da corda nas estacas


def obra_cerca():
    m = Peca(51, .04)
    onda = lambda a, z: 1 + .05 * math.sin(3 * a + 7 * z)
    m.gira([(.05, -.02, .75), (.05, .1, .95), (.047, .52, 1.02), (.053, .56, .95)], 8, '#c08a55', '#ecc48c', tampa=False, onda=onda)
    m.gira([(.054, .555, .9), (.056, .6), (.05, .635, 1.08), (.0, .66, 1.1)], 8, '#dd604b', '#ff937a')
    for z, q in ((NO - .024, .058), (NO + .01, .062), (NO + .044, .058)):
        m.corda([(q * math.cos(g), q * math.sin(g), z) for g in (i * math.tau / 8 for i in range(8))], .02, 4, ciclo=True)
    m.bola((.0, -.075, NO + .005), (.034, .026, .03), CORDA, CORDA2, 7, 4)
    for s in (-1, 1):  # pontinhas do no'
        m.varre([(0, -.08, NO), (s * .035, -.1, NO - .04), (s * .045, -.095, NO - .1)], redondo(.012, 4), CORDA, CORDA2, ch=0, esc=[1, 1, 1.25])
    m.tufo(.05, .05, 3, .13)
    m.pe(.08, .8)
    fecha_peca('obra_estaca', m, 0)

    m = Peca(52, 0)
    N_ = 14
    m.corda([(-.5 + i / N_, 0, NO - .018 * math.sin(math.pi * i / N_)) for i in range(N_ + 1)], .017, 6)
    for x, c0, c1 in ((-.25, '#e2705a', '#ff9d86'), (.25, '#f3e3bd', '#fffaf0')):   # fitinhas amarradas
        z = NO - .013
        m.gira([(.022, -.016, .85), (.026, 0, 1.05), (.022, .016)], 6, c0, c1, M=girar((x, 0, z), 0, 90, 0))
        for s in (-1, 1):
            v = [Vector((x + s * .006, 0, z - .01)), Vector((x + s * .035, -.012, z - .09)), Vector((x + s * .012, .008, z - .1))]
            m.add(v, [(0, 1, 2) if s < 0 else (0, 2, 1)], [rgb(c0), rgb(c1), rgb(c1)], [ZERO] * 3)
            m.add(v, [(0, 2, 1) if s < 0 else (0, 1, 2)], [tom(rgb(c0), .9), rgb(c0), rgb(c0)], [ZERO] * 3)
    fecha_peca('obra_corda', m, 0)


def obra_placa():
    """Plaquinha: a face lisa e' o retangulo de 0,54 x 0,36 m centrado em z=0,64, no plano y=-0,07."""
    m = Peca(53, .04)
    m.gira([(.05, -.02, .75), (.045, .3), (.045, .86, 1.03), (.03, .89, 1.05)], 8, '#a06f43', '#d3a067', (0, .0, 0), onda=lambda a, z: 1 + .05 * math.sin(3 * a + 6 * z))
    q = [(-.33, .43), (.33, .43), (.345, .445), (.345, .835), (.33, .85), (-.33, .85), (-.345, .835), (-.345, .445)]
    m.recorte(q, -.062, -.02, '#b57a45', '#e2ab6c', .014, verso=True)
    r_ = [(-.255, .46), (.255, .46), (.27, .475), (.27, .805), (.255, .82), (-.255, .82), (-.27, .805), (-.27, .475)]
    m.recorte(r_, -.07, -.055, '#f7e8c6', '#fffaea', .004, fundo=False, var=0)
    for x in (-.305, .305):
        for z in (.48, .8):
            m.prego((x, -.062, z), (0, -1, 0), .015, DOURADO2, n=6)
    for i in range(6):
        a = math.tau * i / 6
        m.bola((.09 * math.cos(a), .09 * math.sin(a), .03), (.045, .04, .035), m.r.choice(PEDRA_CLARA), '#efe7d6', 6, 3)
    m.tufo(-.14, -.05, 4, .15, 0, '#ffd257')
    m.tufo(.14, .06, 3, .14)
    m.pe(.07, .8)
    fecha_peca('obra_placa', m, 0)


def obra_pilhas():
    def tabuas(m, z, k, g=0, y0=0.0, passo=.135, w=.125, L=.84):
        with m.em(girar((0, y0, z), 0, 0, g)):
            for i in range(k):
                y, d = (i - (k - 1) / 2) * passo, m.r.uniform(-.025, .025)
                m.viga((-L / 2 + d, y, .02), (L / 2 + d, y, .02), w, .038, '#c78f58', '#f2ca92')

    def calcos(m, y0=0.0):
        for x in (-.28, .28):
            m.viga((x, y0 - .25, .03), (x, y0 + .25, .03), .07, .06, VIGA, VIGA2)

    def pedra(m, x, y, z, d=(.24, .18, .13), g=0):
        m.ripa_solta((x, y, z), d, m.r.choice(PEDRA_CLARA), g, ch=.024, top='#f3ead8')
    m = Peca(61, .06)
    calcos(m)
    tabuas(m, .06, 3, 2)
    m.viga((-.4, -.3, .02), (.32, -.38, .02), .12, .036, '#c78f58', '#f2ca92')
    m.tufo(.4, .3, 4, .15)
    fecha_peca('obra_pilha_1', m, .2)
    m = Peca(62, .06)
    calcos(m, .14)
    tabuas(m, .06, 4, 0, .14)
    tabuas(m, .1, 3, 3, .14)
    for x, y, z, g in ((-.28, -.28, 0, 6), (.0, -.3, 0, -5), (.28, -.27, 0, 9), (-.13, -.28, .13, 14)):
        pedra(m, x, y, z, g=g)
    m.tufo(.42, -.06, 4, .15)
    fecha_peca('obra_pilha_2', m, .2)
    m = Peca(63, .06)
    calcos(m, .17)
    for k, (n, g) in enumerate(((4, 0), (3, 2), (3, -3))):
        tabuas(m, .06 + .04 * k, n, g, .17)
    for x, y, z, g in ((-.32, -.27, 0, 4), (-.32, -.27, .13, -9)):
        pedra(m, x, y, z, g=g)
    for i, (x, y, z) in enumerate(((-.05, -.32, 0), (-.05, -.2, 0), (.17, -.32, 0), (.17, -.2, 0), (.0, -.26, .09), (.14, -.27, .09))):  # tijolos
        m.tijolo((x, y, z), 0 if z == 0 else 88, (.2, .105, .085))
    # lata de tinta com pincel, e saco de cal
    m.gira([(.075, 0, .8), (.08, .02), (.08, .14, 1.05), (.086, .15, .95), (.086, .165, 1.1), (.07, .165, 1)], 10, '#9fb0b7', '#dfe8ea', (.38, -.3, 0), tampa=False)
    m.gira([(.072, .15), (0, .152)], 10, '#4fb4c2', '#6fd0da', (.38, -.3, 0), tampa=False)
    m.varre([(.38, -.3, .15), (.35, -.27, .3)], redondo(.012, 5), MEL, MEL2, ch=0)
    m.gira([(.09, 0, .8), (.13, .05, .95), (.125, .15), (.06, .21, .85), (.085, .26, 1.08), (0, .24, .9)], 9, '#e2cda2', '#fbf0d6', (.28, .12, .18), onda=lambda a, z: 1 + .06 * math.cos(3 * a))
    fecha_peca('obra_pilha_3', m, .2)


def obra_armacao():
    """Armacao de madeira: um esteio no meio e vigas de ponta a ponta. Repete em X e em Y sem emenda (a cada 1 m)."""
    m = Peca(71, .0)
    a, b = '#c08a55', '#efc68f'
    m.viga((0, 0, .06), (0, 0, 1.46), .1, .1, a, b, ref=(0, 1, 0))
    m.ripa_solta((0, 0, 0), (.2, .2, .07), PEDRA, ch=.02, top=PEDRA2)
    m.viga((-.5, 0, 1.5), (.5, 0, 1.5), .08, .1, a, b)
    m.viga((0, -.5, 1.56), (0, .5, 1.56), .08, .08, '#b57a45', '#e8ba80')
    m.viga((-.5, 0, .72), (.5, 0, .72), .055, .07, '#b57a45', '#e8ba80')
    for s in (-1, 1):
        m.viga((0, 0, 1.12), (s * .32, 0, 1.46), .055, .06, a, b, ref=(0, 1, 0))
    m.prego((0, -.05, 1.38), (0, -1, 0), .018, FERRO2)
    m.prego((0, .05, 1.38), (0, 1, 0), .018, FERRO2)
    fecha_peca('obra_armacao', m, 0)


# ---------- porto ----------
def lanterna(m, L, x, y, z):
    """Lampiao de barco pendurado pelo alto (z)."""
    m.varre([(x, y, z), (x, y, z - .07)], redondo(.01, 4), FERRO, FERRO2, ref=(0, 1, 0), ch=0)
    m.gira([(.075, -.115, .8), (.085, -.1), (.05, -.075, 1.05), (.02, -.06)], 8, '#cf5743', '#f58a6e', (x, y, z))
    m.gira([(.04, -.31, .7), (.078, -.3), (.078, -.27, 1.1)], 8, FERRO, FERRO2, (x, y, z))
    m.add([(x + .04 * math.cos(math.tau * i / 8), y + .04 * math.sin(math.tau * i / 8), z - .31) for i in range(8)], [tuple(range(8))[::-1]], [rgb(FERRO)] * 8, [ZERO] * 8)
    L.gira([(.055, -.275, .85), (.07, -.21, 1.1), (.06, -.11, .95)], 8, '#ffd98a', '#fff6d2', (x, y, z), tampa=False)
    for i in range(4):
        a = math.tau * (i + .5) / 4
        m.varre([(x + .074 * math.cos(a), y + .074 * math.sin(a), z - .275), (x + .07 * math.cos(a), y + .07 * math.sin(a), z - .1)], redondo(.007, 3), FERRO, FERRO2, ch=0)


def boia(m, M, r=.2, g=.055, n=20, k=7):
    """Boia salva-vidas, deitada em XZ, virada para -Y."""
    vs, cs = [], []
    for i in range(n):
        a = math.tau * i / n
        for j in range(k):
            b = math.tau * j / k
            q = r - g + g * math.cos(b)
            vs.append(M @ Vector((q * math.cos(a), -g * .9 * math.sin(b), q * math.sin(a))))
            cs.append(tom(rgb('#e8523c' if (i + 1) % 5 < 2 else '#fffaf0'), .92 + .1 * math.sin(b)))
    m.add(vs, [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)], cs, [ZERO] * len(vs))


def rolo(m, x, y, z, r=.13, voltas=3):
    for v in range(voltas):
        q = r - .012 * v
        m.corda([(x + q * math.cos(a), y + q * math.sin(a), z + .022 + .036 * v) for a in (math.tau * i / 12 for i in range(12))], .022, 5, ciclo=True)


def boinha(m, x, y, z, r, c0, c1):
    m.gira([(0, -r, .85), (r * .75, -r * .65, .9), (r, 0), (r * .8, r * .6, 1.05), (r * .25, r * 1.0), (r * .2, r * 1.25), (0, r * 1.28)], 9, c0, c1, (x, y, z))
    m.gira([(r * 1.01, -r * .12), (r * 1.01, r * .16)], 9, '#fffaf0', None, (x, y, z), tampa=False, var=0)


def porto():
    m, L = Peca(81, .05), Peca(82, 0)
    r = m.r
    AG, AG2, BR = '#7cc3ca', '#aee2e3', '#fff8ea'
    # deque
    for i in range(15):
        x = -1.4 + .2 * i
        m.ripa_solta((x, 0, .03), (.188, 1.98 + r.uniform(-.03, .0), .07), '#b57a45', ch=.012, top='#dda668')
    for y in (-.93, 0, .93):
        m.viga((-1.46, y, .03), (1.46, y, .03), .1, .07, VIGA, VIGA2)
    for x in (-1.42, 0, 1.42):                        # estacas do lado do mar
        m.gira([(.075, -1.0, .6), (.075, -.3, .75), (.07, .1, .95), (.072, .3 if x else .06, 1.05), (.0, .33 if x else .07, 1.1)], 9, '#7d4f2e', '#cf955a', (x, .93, 0))
        m.gira([(.08, -.27, .8), (.086, -.235), (.078, -.2, 1.05)], 9, '#4f9440', '#8fc765', (x, .93, 0), tampa=False)
        if x:
            for z in (.17, .205):
                m.corda([(x + .08 * math.cos(a), .93 + .08 * math.sin(a), z) for a in (math.tau * i / 9 for i in range(9))], .02, 4, ciclo=True)
    # cabaninha: x -1.3..0.4, y -.42..0.74
    x0, x1, y0, y1, zp, zc = -1.3, .4, -.42, .74, 1.42, 2.12
    xm = (x0 + x1) / 2
    alto = lambda x: zc - (zc - zp) * abs(x - xm) / ((x1 - x0) / 2) - .03
    for (a, b, y, g) in ((x0, x1, y0, 0), (-x1, -x0, -y1, 180)):
        with m.em(girar(rz=g)):
            n = 10
            w = (b - a) / n
            for i in range(n):
                p, q = a + w * i, a + w * (i + 1)
                f = (lambda x: alto(x)) if g == 0 else (lambda x: alto(-x))
                c = tom(rgb((AG, '#8bccd1', '#74bbc3')[(i * 5) % 3]), r.uniform(.96, 1.05))
                pt = [(p + .006, .1), (q - .006, .1), (q - .006, f(q - .006)), (p + .006, f(p + .006))]
                if p < (xm if g == 0 else -xm) - .01 < q - .01:
                    pt.insert(3, ((xm if g == 0 else -xm), f(xm if g == 0 else -xm)))
                m.recorte(pt, y - .025, y + .01, '#6fb8c0' if i % 2 else '#7fc6cc', AG2 if i % 2 else '#bdeae9', .008, fundo=False, var=.04)
    m.add([(x, y, z) for y in (y0 + .01, y1 - .01) for x, z in ((x0, .1), (x1, .1), (x1, zp), (xm, zc), (x0, zp))], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (1, 6, 7, 2), (0, 4, 9, 5)], [rgb('#5b8f96')] * 10, [ZERO] * 10)
    for g, face, a, b in ((90, -x1, y0, y1), (-90, x0, -y1, -y0)):
        with m.em(girar(rz=g)):
            n = 7
            w = (b - a) / n
            for i in range(n):
                m.ripa((a + w * (i + .5), face, .1 + (zp - .1) / 2), (1, 0, 0), UP, w - .012, zp - .1, .03, '#6fb8c0' if i % 2 else '#7fc6cc', .008, AG2 if i % 2 else '#bdeae9')
    for x in (x0, x1):                                # cantos e barrado brancos
        for y in (y0, y1):
            m.viga((x, y, .1), (x, y, zp), .11, .11, '#e9dfca', BR, ref=(0, 1, 0))
    # telhado de tabuinhas
    fora = [((x1 - x0) / 2 + .2, zp - .16), (.45, 1.86), (0, zc + .06)]
    with m.em(Matrix.Translation((xm, 0, 0))):
        for s in (-1, 1):
            S, comp = agua(fora, s)
            escamas(m, S, corta(comp, .29), lambda v: (y0 - .24, y1 + .2), .3, '#c98a50', '#ecc084', alto=.045)
            q = [(0, zc + .02), (.45, 1.82), (fora[0][0], zp - .2), (fora[0][0], zp - .165), (.45, 1.86), (0, zc + .06)]
            q = q if s < 0 else [(-x, z) for x, z in reversed(q)]
            m.recorte([(x, z) for x, z in (q[::-1] if sum((a[0] * b[1] - b[0] * a[1]) for a, b in zip(q, q[1:] + q[:1])) < 0 else q)], y0 - .2, y1 + .16, '#8f6140', '#a9764c', .004)
            for y in (y0 - .24, y1 + .17):            # testeiras
                m.viga((0, y + .015, zc + .02), (s * .45, y + .015, 1.82), .04, .11, '#e9dfca', BR)
                m.viga((s * .43, y + .015, 1.835), (s * (fora[0][0] + .02), y + .015, zp - .2), .04, .11, '#e9dfca', BR)
        cumeeira(m, 0, zc + .06, y0 - .26, y1 + .22, .08, '#a86f3e', '#d39a5e')
        # sineira em cima da frente
        with m.em(Matrix.Translation((0, -.2, zc + .08))):
            for s in (-1, 1):
                m.viga((s * .19, 0, -.02), (s * .17, 0, .44), .06, .07, '#e9dfca', BR, ref=(0, 1, 0))
            m.viga((-.22, 0, .42), (.22, 0, .42), .07, .06, '#e9dfca', BR)
            for s in (-1, 1):
                m.viga((s * -.02, 0, .64), (s * .33, 0, .44), .36, .04, '#d65a47', '#f58a6e', ref=(0, 0, 1))
            m.bola((0, 0, .68), .04, DOURADO, DOURADO2, 7, 4)
            m.gira([(.135, .1, .75), (.13, .13, 1.05), (.1, .17), (.085, .26, 1.05), (.06, .33, 1.1), (0, .355, 1.15)], 12, DOURADO, DOURADO2)
            m.add([(.13 * math.cos(math.tau * (i + .5) / 12), .13 * math.sin(math.tau * (i + .5) / 12), .105) for i in range(12)], [tuple(range(12))[::-1]], [rgb('#8a5a1c')] * 12, [ZERO] * 12)
            m.bola((0, 0, .09), .035, '#8a5a1c', DOURADO, 7, 4)
    # porta de tabuas
    xd = -.86
    m.recorte([(xd - .33, .1), (xd + .33, .1), (xd + .33, 1.24), (xd + .24, 1.34), (xd - .24, 1.34), (xd - .33, 1.24)], y0 - .055, y0, '#e9dfca', BR, .012, fundo=False)
    m.recorte([(xd - .265, .1), (xd + .265, .1), (xd + .265, 1.2), (xd + .2, 1.275), (xd - .2, 1.275), (xd - .265, 1.2)], y0 - .075, y0 - .05, '#c87a43', '#eaa868', .01, fundo=False)
    for k in (-.09, .09):
        m.ripa((xd + k, y0 - .075, .68), (1, 0, 0), UP, .01, 1.1, .003, '#8f552c', .001)
    for z in (.32, 1.0):
        m.ripa((xd - .06, y0 - .075, z), (1, 0, 0), UP, .4, .05, .014, FERRO, .005)
    m.bola((xd + .2, y0 - .1, .66), .032, DOURADO, DOURADO2, 7, 4)
    m.laje(xd - .3, xd + .3, y0 - .32, y0 - .07, .1, .125, '#cf6b55', '#f08f75')
    # guiche com toldinho listrado
    xg = -.08
    m.moldura([(xg - .3, .66), (xg + .3, .66), (xg + .3, 1.2), (xg - .3, 1.2)], [(xg - .24, .72), (xg + .24, .72), (xg + .24, 1.14), (xg - .24, 1.14)], y0 - .065, y0 - .027, BR, '#4f8d95')
    m.laje(xg - .34, xg + .34, y0 - .2, y0, .63, .675, MEL, MEL2)
    m.gira([(.03, .675, .8), (.034, .72), (.03, .74, .9), (0, .735)], 7, '#e2705a', '#ff9d86', (xg + .22, y0 - .12, 0))   # sininho de balcao e livro
    m.ripa_solta((xg - .1, y0 - .11, .675), (.2, .13, .025), '#fffaf0', -8, ch=.004)
    n = 6
    for i in range(n):
        a, b = xg - .36 + .12 * i, xg - .36 + .12 * (i + 1)
        c = '#e8604a' if i % 2 == 0 else '#fffaf0'
        g_ = [(y0 - .02, 1.34), (y0 - .16, 1.29), (y0 - .28, 1.19)]
        v = [p for y, z in g_ for p in ((a, y, z), (b, y, z))] + [(a, y0 - .285, 1.13), ((a + b) / 2, y0 - .285, 1.1), (b, y0 - .285, 1.13)]
        f = [(0, 2, 3, 1), (2, 4, 5, 3), (4, 6, 7, 8, 5)]
        m.add(v, f, [rgb(c)] * 9, [ZERO] * 9)
        m.add(v, [q[::-1] for q in f], [tom(rgb(c), .82)] * 9, [ZERO] * 9)
    # letreiro: ancora no alto da frente
    with m.em(Matrix.Translation((xm, y0 - .03, 1.62))):
        m.recorte(curva(lambda a: .2, 14, 0, 0), -.05, .0, '#3f7f9c', '#5fa6bf', .014, fundo=False)
        m.chapa(curva(lambda a: .165, 14, 0, 0), -.052, '#f4ead2', '#fffaf0')
        m.ripa((0, -.052, -.01), (1, 0, 0), UP, .026, .2, .012, '#3f7f9c', .003)
        m.ripa((0, -.052, .055), (1, 0, 0), UP, .11, .024, .012, '#3f7f9c', .003)
        m.moldura(curva(lambda a: .034, 8, 0, .105), curva(lambda a: .015, 8, 0, .105), -.064, -.052, '#3f7f9c')
        pt = arco(0, -.02, .095, 195, 345, 7)
        for (a, b), (c_, d_) in zip(pt, pt[1:]):
            e = Vector((c_ - a, 0, d_ - b))
            u = e.normalized()
            m.ripa(((a + c_) / 2, -.052, (b + d_) / 2), u, Vector((0, -1, 0)).cross(u), e.length * 1.15, .026, .012, '#3f7f9c', .003)
        for k in (-1, 1):
            x, z = k * .092, -.045
            m.chapa([(x - .03, z - .012), (x + .03, z - .012), (x + k * .008, z + .042)], -.063, '#3f7f9c')
    # lado leste: boia e remos; oeste: escotilha e boinhas; fundos: rede com boias
    boia(m, girar(rz=90) @ Matrix.Translation((.2, -x1 - .06, .98)), .22, .055)
    for y, g in ((-.2, 6), (-.08, -4)):
        a, b = Vector((x1 + .3, y, .1)), Vector((x1 + .07, y + math.radians(g) * 1.2, 1.32))
        m.varre([a + (b - a) * t for t in (0, .28, .34, 1)], redondo(1, 6), MEL, MEL2, ref=(0, 1, 0), esc=[.02, .02, .018, .018], ch=0)
        e = (b - a).normalized()
        with m.em(Matrix.Translation(a + (b - a) * .16) @ e.to_track_quat('Z', 'Y').to_matrix().to_4x4()):
            m.gira([(.03, -.2, .9), (.06, -.13), (.055, .05), (.018, .14)], 8, '#e2705a', '#fffaf0', M=Matrix.Diagonal((.35, 1, 1, 1)))
    with m.em(girar(rz=-90)):
        with m.em(Matrix.Translation((-.16, x0 - .03, .98))):
            m.moldura(curva(lambda a: .23, 14, 0, 0), curva(lambda a: .165, 14, 0, 0), -.065, -.008, BR, '#d6f0f1')
            m.ripa((0, -.01, 0), (1, 0, 0), UP, .03, .34, .035, BR, .006)
            m.ripa((0, -.01, 0), (1, 0, 0), UP, .34, .03, .032, BR, .006)
        for k, (u, z, c0, c1) in enumerate(((-.58, 1.0, '#ff9a3c', '#ffc777'), (-.46, .82, '#e8523c', '#ff8a70'), (.26, .95, '#4a9fc4', '#8fd4ea'))):
            m.corda([(u, x0 - .06, 1.36), (u, x0 - .07, z + .1)], .009, 3)
            boinha(m, u, x0 - .11, z, .085, c0, c1)
    with m.em(girar(rz=180)):
        yb = -y1 - .035
        with m.em(Matrix.Translation((.9, yb + .005, 1.0))):
            m.moldura(curva(lambda a: .2, 14, 0, 0), curva(lambda a: .14, 14, 0, 0), -.065, -.008, BR, '#d6f0f1')
            m.ripa((0, -.01, 0), (1, 0, 0), UP, .03, .28, .032, BR, .006)
            m.ripa((0, -.01, 0), (1, 0, 0), UP, .28, .03, .035, BR, .006)
        P = lambda u, v: Vector((-.34 + .92 * u, yb - .035 - .03 * math.sin(math.pi * v), 1.3 - .07 * math.sin(math.pi * u) - (.62 + .1 * math.sin(math.pi * u)) * v))
        for s in (0, 1):                              # rede
            for i in range(-4, 9):
                ps = [P((i + k) / 8 if s == 0 else (8 - i - k) / 8, k / 4) for k in range(5) if 0 <= i + k <= 8]
                if len(ps) > 1:
                    m.fita(ps, [.0065] * len(ps), Vector((-1, 0, .0)), [rgb('#f3e3bd' if s else '#e2cc9a')] * len(ps), Vector((0, -1, .2)))
        m.corda([P(i / 8, 0) for i in range(9)], .014, 4)
        for i in range(5):
            q = P((i + .5) / 5, 0)
            m.bola(q + Vector((0, -.02, 0)), (.045, .038, .038), *(('#e2503c', '#ff8a6c'), ('#f7f0df', '#ffffff'), ('#ffb52e', '#ffdc7a'))[i % 3], 8, 4)
    # mastro com lampiao e bandeirinhas
    xk, yk = 1.32, -.78
    m.gira([(.06, .1, .8), (.05, .5), (.042, 1.6), (.036, 2.3, 1.05)], 8, '#b9824d', '#eec188', (xk, yk, 0), tampa=False)
    m.bola((xk, yk, 2.33), .055, DOURADO, DOURADO2, 8, 4)
    m.viga((xk + .06, yk, 1.92), (xk - .42, yk, 1.92), .05, .06, '#b9824d', '#eec188')
    m.viga((xk, yk, 1.66), (xk - .24, yk, 1.9), .04, .045, '#b9824d', '#eec188')
    lanterna(m, L, xk - .34, yk, 1.9)
    bi = [Vector((xk + .0, yk, 2.24)), Vector((xk + .17, yk + .1, 2.2)), Vector((xk + .02, yk, 2.04))]
    m.add(bi, [(0, 1, 2)], [rgb('#3f8db4')] * 3, [ZERO] * 3)
    m.add(bi, [(2, 1, 0)], [rgb('#59a9ca')] * 3, [ZERO] * 3)
    cores_b = ('#e8604a', '#ffcf5a', '#5fb8c4', '#fffaf0', '#7cc65a')

    def varal_b(a, b, n, cai):
        a, b = Vector(a), Vector(b)
        P = lambda t: a + (b - a) * t - UP * cai * math.sin(math.pi * t)
        m.corda([P(i / 8) for i in range(9)], .009, 3)
        d = (b - a).normalized()
        for i in range(n):
            p, c = P((i + .5) / n), cores_b[i % 5]
            v = [p - d * .065, p + d * .065, p - UP * .16 + d.cross(UP) * .015]
            m.add(v, [(0, 2, 1)], [rgb(c)] * 3, [ZERO] * 3)
            m.add(v, [(0, 1, 2)], [tom(rgb(c), .9)] * 3, [ZERO] * 3)
    m.gira([(.05, .1, .8), (.038, .9), (.032, 1.75, 1.05), (0, 1.78)], 7, '#b9824d', '#eec188', (1.36, .74, 0))
    varal_b((xk, yk, 2.12), (xm + .2, -.24, zc + .48), 7, .16)
    varal_b((xk, yk, 2.12), (1.36, .74, 1.7), 6, .14)
    varal_b((1.36, .74, 1.7), (xm + .03, y1 + .21, 2.2), 6, .14)
    # deque da direita: barril, caixote, rolo de corda e mala esperando o dono
    m.gira([(.13, .1, .8), (.165, .2), (.17, .28), (.165, .36), (.13, .47, 1.05), (.115, .47, 1.1), (.11, .44, .7), (0, .445, .8)], 11, '#a9743f', '#e0a968', (.72, .5, 0))
    for z in (.18, .37):
        m.gira([(.162, z - .02, .8), (.174, z - .012), (.176, z + .016, 1.1), (.163, z + .022)], 11, FERRO, FERRO2, (.72, .5, 0), tampa=False)
    m.ripa_solta((1.08, .52, .1), (.32, .28, .26), '#c78f58', 8, ch=.015, top='#ecc088')
    with m.em(girar((1.08, .52, .1), 0, 0, 8)):
        for z in (.07, .19):
            for y in (-1, 1):
                m.ripa((0, y * .14, z), (y * -1, 0, 0), UP, .32, .06, .012, MEL2, .004)
    rolo(m, 1.08, .5, .36, .1, 2)
    rolo(m, .82, -.2, .1, .14, 3)
    m.ripa_solta((.78, -.72, .1), (.3, .13, .22), '#d9825c', -14, ch=.02, top='#f0a67e')
    with m.em(girar((.78, -.72, .1), 0, 0, -14)):
        for x in (-.08, .08):
            m.ripa((x, -.065, .11), (1, 0, 0), UP, .03, .2, .008, '#8f552c', .002)
        m.varre([(-.05, 0, .215), (-.04, 0, .255), (.04, 0, .255), (.05, 0, .215)], redondo(.012, 4), '#8f552c', '#b9743f', ref=(0, 1, 0), ch=0)
    # vasinho junto da porta
    m.gira([(.075, .1, .8), (.1, .24, 1), (.112, .25), (.112, .28, 1.1), (.09, .28, .8), (0, .27, .7)], 9, '#c56c48', '#eb9a72', (-1.36, -.62, 0))
    m.copa([(-1.36, -.62, .34, .12, .12, .09)], 22, .12, .05, ('#2f7d3a', '#5cb04a', '#b4e56c'), fundo=-.4)
    for dx, dy, dz, c in ((-.06, -.08, .4, '#fffaf0'), (.07, -.06, .41, '#ff9ec2'), (0, .04, .45, '#ffd257')):
        m.florzinha((-1.36 + dx, -.62 + dy, dz), c, .055)
    m.tufo(-1.42, -1.0, 4, .16, 0, '#ffd257')
    m.tufo(1.4, -1.0, 4, .15)
    o = part('tmp', [m.obj()])
    sombreia(o, .3, .18)
    modelo('porto', [o], bulb=([L.obj()], (xk - .34, yk, 1.7)))
    enxuga('porto')


def piers():
    """Pier: z=0 e' o alto das tabuas (o nivel do chao); estacas ate' -1. Emenda ao longo de Y."""
    def base(m):
        for i in range(5):
            m.ripa_solta((0, -.4 + .2 * i, -.055), (.98, .188, .055), '#b57a45', ch=.012, top='#e2ab6c')
            for s in (-1, 1) if i % 2 == 0 else ():
                m.prego((s * .36, -.4 + .2 * i, 0), (0, 0, 1), .014, FERRO2, .5, 4)
        for s in (-1, 1):
            m.viga((s * .36, -.5, -.105), (s * .36, .5, -.105), .08, .1, '#7d5232', '#a06a40')
        m.viga((-.47, 0, -.2), (.47, 0, -.2), .08, .09, '#7d5232', '#a06a40')
        for s in (-1, 1):
            m.gira([(.065, -1.0, .6), (.065, -.35, .75), (.06, -.05, .95)], 8, '#7d4f2e', '#b98350', (s * .41, 0, 0), tampa=False)
            m.gira([(.069, -.3, .8), (.075, -.26), (.067, -.22, 1.05)], 8, '#4f9440', '#8fc765', (s * .41, 0, 0), tampa=False)
    m = Peca(91, .06)
    base(m)
    fecha_peca('pier', m, 0)
    m, L = Peca(92, .06), Peca(93, 0)
    base(m)
    m.gira([(.06, -.06, .8), (.055, .2), (0, .27, 1.1)], 8, '#a9743f', '#e0a968', (-.42, .4, 0))
    m.gira([(.052, -.06, .8), (.042, .6), (.036, 1.02, 1.05), (0, 1.05)], 8, '#a9743f', '#e0a968', (.42, .4, 0))
    m.viga((.42, .4, .97), (.18, .4, .97), .035, .04, '#a9743f', '#e0a968')
    lanterna(m, L, .22, .4, .96)
    for z in (.1, .135):
        m.corda([(-.42 + .062 * math.cos(a), .4 + .062 * math.sin(a), z) for a in (math.tau * i / 7 for i in range(7))], .017, 3, ciclo=True)
    fecha_peca('pier_ponta', m, 0, bulb=([L.obj()], (.22, .4, .77)))


# ---------- barquinho ----------
def barquinho():
    """z=0 e' a linha da agua; proa para -Y. Passageiro em pe' em (0, .2), no estrado em z=.06. Largura 0,94."""
    m, V = Peca(101, .04), Peca(102, 0)
    n, A, B = 12, -1.12, .98
    y_ = lambda t: A + (B - A) * t
    larg = lambda t: .44 * min(1, (math.sin(min(1, t / .55) * math.pi / 2)) ** .75) * (1 - .24 * max(0, (t - .6) / .4) ** 2)
    borda = lambda t: .27 + .2 * max(0, 1 - t / .5) ** 2 + .07 * max(0, (t - .6) / .4) ** 2
    quilha = lambda t: -.2 + .3 * max(0, 1 - t / .3) ** 2.2
    # secao: h = 0 (quilha) .. 1 (borda) -> (meia largura, z)

    def sec_(t, h, k=0.0):
        z = quilha(t) + (borda(t) - quilha(t)) * h
        return max(.0, larg(t) - k) * math.sin(min(1, h * 1.15 + .02) * math.pi / 2) ** .62 * (.9 + .1 * h), z
    faixas_ = ((0, .3, '#c9503d', '#d95f49'), (.3, .52, '#e2705a', '#ec7d66'), (.52, .62, '#fff4dc', '#fffaf0'), (.62, .82, '#4fa3b8', '#5cb2c5'), (.82, 1, '#62b9ca', '#7accd8'))
    for s in (-1, 1):
        for h0, h1, c0, c1 in faixas_:
            vs, cs = [], []
            for i in range(n + 1):
                t = i / n
                for h, c in ((h0, c0), (h1, c1)):
                    x, z = sec_(t, h)
                    vs.append((s * x, y_(t), z))
                    cs.append(rgb(c))
            fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]
            m.add(vs, fs if s < 0 else [f[::-1] for f in fs], cs, [ZERO] * len(vs))
        # por dentro
        vs, cs = [], []
        for i in range(n + 1):
            t = max(.06, i / n)
            for h, c in ((.36, '#a86f3e'), (.7, '#c98f57'), (1, '#dca468')):
                x, z = sec_(t, h, .045)
                vs.append((s * x, y_(t) if i < n else B - .035, max(z, .05)))
                cs.append(rgb(c))
        fs = [(3 * i + j, 3 * i + 3 + j, 3 * i + 4 + j, 3 * i + 1 + j) for i in range(n) for j in (0, 1)]
        m.add(vs, fs if s < 0 else [f[::-1] for f in fs], cs, [ZERO] * len(vs))
        m.varre([(s * (sec_(t, 1)[0] - .018), y_(t), borda(t) + .012) for t in [.012] + [i / n for i in range(1, n + 1)]], ret(.055, .05, .012), '#c78f58', '#f2ca92', ref=(1, 0, 0), ch=0)
    # popa: tabua com risca; estrado
    hs = (0, .12, .3, .52, .75, 1)
    pop = [(-sec_(1, h)[0], sec_(1, h)[1]) for h in hs][::-1] + [sec_(1, h) for h in hs]
    with m.em(girar((0, 0, 0), 0, 0, 180)):
        m.recorte([(x, z) for x, z in pop], -B - .015, -B + .035, '#e2705a', '#f58a6e', .008)
        m.ripa((0, -B - .012, .15), (1, 0, 0), UP, .4, .1, .012, '#fff4dc', .004)
        for i, x in enumerate((-.12, -.04, .04, .12)):
            m.ripa((x, -B - .022, .15), (1, 0, 0), UP, .045, .012, .006, '#4a7f8c', .002)
    ts = [.1 + .86 * i / 9 for i in range(10)]
    pt = [(-sec_(t, .5, .05)[0], y_(t), .06) for t in ts] + [(sec_(t, .5, .05)[0], y_(t), .06) for t in reversed(ts)]
    m.add(pt, [tuple(range(20))[::-1]], [rgb('#d39d62')] * 20, [ZERO] * 20)
    for x in (-.2, -.1, 0, .1, .2):
        m.add([(x - .005, -.62, .063), (x + .005, -.62, .063), (x + .005, .9, .063), (x - .005, .9, .063)], [(0, 1, 2, 3)], [rgb('#a9743f')] * 4, [ZERO] * 4)
    # proa e bancos
    m.add([(sec_(u, 1, .03)[0] * k, y_(u), borda(u) - .02) for u, k in ((.0, -1), (.05, -1), (.15, -1), (.15, 1), (.05, 1), (0, 1))], [(5, 4, 3, 2, 1, 0)], [rgb('#d39d62')] * 6, [ZERO] * 6)
    m.viga((0, A + .01, .07), (0, A - .015, .6), .07, .07, '#a9743f', '#e0a968', ref=(0, 1, 0))
    m.bola((0, A - .02, .63), .05, DOURADO, DOURADO2, 8, 4)
    for t, d in ((.24, .2), (.9, .24)):
        x = sec_(t - (.07 if t < .5 else 0), .85, .05)[0]
        m.viga((-x, y_(t), .235), (x, y_(t), .235), d, .04, '#c78f58', '#f2ca92', ref=(0, 0, 1))
    # leme
    m.recorte([(-.0, -.2), (.13, -.17), (.12, .1), (.04, .36), (0, .36)], -.015, .015, '#a9743f', '#e0a968', .006, girar((0, B + .02, 0), 0, 0, 90), verso=True)
    m.viga((0, B + .05, .37), (0, B - .3, .42), .035, .035, '#a9743f', '#e0a968')
    # mastro
    ym = -.42
    m.gira([(.05, .06, .8), (.042, .5), (.036, 1.6), (.028, 2.62, 1.05)], 8, '#b9824d', '#eec188', (0, ym, 0), tampa=False)
    m.gira([(.075, .06, .8), (.075, .1), (.05, .12, 1.1)], 8, FERRO, FERRO2, (0, ym, 0), tampa=False)
    m.bola((0, ym, 2.65), .05, DOURADO, DOURADO2, 8, 4)
    for s in (1, -1):                                 # flamula
        m.add([(0, ym, 2.6), (.03, ym + .2, 2.56), (-.02, ym + .36, 2.53), (.03, ym + .19, 2.49), (0, ym, 2.46)], [(0, 1, 3, 4)[::s], (1, 2, 3)[::s]], [rgb('#ffcf5a')] * 5, [ZERO] * 5)
    m.corda([(0, A - .02, .58), (0, (A + ym) / 2, 1.5), (0, ym - .03, 2.42)], .008, 3)
    # rolo de corda na proa e boinhas nos lados
    rolo(m, 0, -.72, .07 + .0, .09, 2)
    for s, y, c0, c1 in ((-1, .35, '#ffb52e', '#ffdc7a'), (1, .35, '#ffb52e', '#ffdc7a'), (-1, -.3, '#fff4dc', '#ffffff'), (1, -.3, '#fff4dc', '#ffffff')):
        m.bola((s * .425, y, .2), (.045, .06, .075), c0, c1, 8, 5)
    # vela listrada (no' a' parte, eixo no mastro)
    a, b, c = Vector((0, ym + .05, 1.32)), Vector((0, ym + .045, 2.45)), Vector((0, .66, 1.68))
    nu, nv = 6, 7

    def S(u, v):
        p, q = a + (b - a) * v, c + (b - c) * v + Vector((0, .1 * math.sin(math.pi * v), 0))
        return p + (q - p) * u + Vector((.2 * math.sin(math.pi * min(1, u * .9 + .05)) * math.sin(math.pi * (.2 + .72 * v)) ** 1, 0, 0))
    for v in range(nv):
        cor_ = rgb('#e8604a' if v % 2 == 0 else '#fff8ea')
        ps = [S(u / nu, k / nv) for k in (v, v + 1) for u in range(nu + 1)]
        w = nu + 1
        fs = [(i, i + 1, w + i + 1, w + i) for i in range(nu)]
        V.add(ps, fs, [cor_] * 2 * w, [ZERO] * 2 * w)
        V.add([p + Vector((-.006, 0, 0)) for p in ps], [f[::-1] for f in fs], [tom(cor_, .93)] * 2 * w, [ZERO] * 2 * w)
    d = (c - a).normalized()
    V.viga(a - d * .06, c + d * .06, .04, .045, '#b9824d', '#eec188')
    V.corda([S(1, k / 6) + Vector((0, .004, 0)) for k in range(7)], .008, 3)
    for k in range(5):
        V.gira([(.046, -.01, .9), (.05, .0), (.046, .01)], 7, CORDA, CORDA2, (0, ym, 1.42 + .23 * k), tampa=False)
    o = part('tmp', [m.obj()])
    sombreia(o, .25, .2)
    modelo('barquinho', [o], vela=([V.obj()], (0, ym, 1.32)))


FAZ = (prefeitura_ruina, chafariz_ruina, banco_quebrado, poste_torto, vaso_quebrado, entulhos, coluna_caida, obra_cerca, obra_placa, obra_pilhas,
       obra_armacao, porto, piers, barquinho)

if __name__ == '__main__':
    reset()
    for f in FAZ:
        f()
    export('historia')
