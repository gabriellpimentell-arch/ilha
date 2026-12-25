import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from objetos import *

# Objetos da praca, do jardim, da fazendinha e das pontes -> assets/praca.glb. Os nomes repetem os de objetos.glb: estes valem.
# Frente = -Y, origem no chao no centro da pegada. A Obra e as formas daqui tambem servem a moveis.py.

FERRO, FERRO2 = '#3d5358', '#7d959a'
DOURADO, DOURADO2 = '#dd9d2c', '#ffdf7d'
NOZ, NOZ2 = '#96592f', '#c98549'          # madeira escura (bau, barril)
MEL, MEL2 = '#c78a4d', '#eebc7e'          # madeira clara (banco, cerca, caixote)
PEDRA_CLARA = ('#cfc7b6', '#ded6c4', '#c3bbad', '#e6dcc6', '#d3c5b2', '#bfbdb4')


# ---------- formas ----------
def ret(w, h, c):
    """Secao retangular de quinas cortadas (8 pontos)."""
    a, b = w / 2, h / 2
    return [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]


def fita_ferro(w, h, c=.007):
    """Cinta: so' as duas quinas de fora sao cortadas (6 pontos)."""
    a, b = w / 2, h / 2
    return [(a, b), (-a, b), (-a, -b + c), (-a + c, -b), (a - c, -b), (a, -b + c)]


def redondo(r, n=6, r2=None):
    return [(r * math.cos(math.tau * (i + .5) / n), (r2 or r) * math.sin(math.tau * (i + .5) / n)) for i in range(n)]


def girar(loc=(0, 0, 0), rx=0, ry=0, rz=0):
    """Matriz: gira em X, depois Y, depois Z (graus) e leva para loc."""
    R = lambda g, e: Matrix.Rotation(math.radians(g), 4, e)
    return Matrix.Translation(Vector(loc)) @ R(rz, 'Z') @ R(ry, 'Y') @ R(rx, 'X')


class Obra(Malha):
    """Malha com pecas de marcenaria, pedra e ferro: cada peca ganha um tom proprio e sai com as faces para fora."""

    def __init__(self, semente=1, var=.05):
        super().__init__(semente)
        self.var = var

    def peca(self, vs, fs, cor, top=None, M=None, tons=None, var=None, solto=False):
        """cor -> top em degrade' de altura. solto: orienta face a face (peca convexa); senao pelo volume."""
        vs = [Vector(v) for v in vs]
        if solto is not None:
            c = sum(vs, Vector()) / len(vs)

            def fora(f):
                p = [vs[i] for i in f]
                n = sum(((p[i] - p[0]).cross(p[i + 1] - p[0]) for i in range(1, len(p) - 1)), Vector())
                return n.dot(sum(p, Vector()) / len(p) - c)
            if solto:
                fs = [f if fora(f) >= 0 else f[::-1] for f in fs]
            elif sum(map(fora, fs)) < 0:
                fs = [f[::-1] for f in fs]
        if M is not None:
            vs = [M @ v for v in vs]
        v = self.var if var is None else var
        k = 1 + self.r.uniform(-v, v)
        a = rgb(cor) if isinstance(cor, str) else cor
        b = (rgb(top) if isinstance(top, str) else top) if top else a
        lo, hi = min(p.z for p in vs), max(p.z for p in vs)
        cs = [tom(mistura(a, b, (p.z - lo) / (hi - lo) if hi > lo else 1), k * (tons[i] if tons else 1)) for i, p in enumerate(vs)]
        self.add(vs, fs, cs, [ZERO] * len(vs))

    def bloco(self, c, d, cor, top=None, ch=.012, rot=(0, 0, 0), M=None, **k):
        """Caixa de quinas chanfradas (44 triangulos); com a normal ponderada a quina fica redonda."""
        h = [v / 2 for v in d]
        ch = min(ch, *(v * .9 for v in h))
        ids, vs = {}, []
        for s in ((x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)):
            for e in range(3):
                ids[s, e] = len(vs)
                vs.append([s[i] * (h[i] - (0 if i == e else ch)) for i in range(3)])
        fs = []
        for e in range(3):
            a, b = [i for i in range(3) if i != e]

            def q(se, sa, sb):
                s = [0, 0, 0]
                s[e], s[a], s[b] = se, sa, sb
                return tuple(s)
            for se in (-1, 1):
                fs.append(tuple(ids[q(se, *t), e] for t in ((-1, -1), (1, -1), (1, 1), (-1, 1))))
            for sa in (-1, 1):
                for sb in (-1, 1):
                    p, r = q(-1, sa, sb), q(1, sa, sb)
                    fs.append((ids[p, a], ids[r, a], ids[r, b], ids[p, b]))
        for s in ((x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)):
            fs.append((ids[s, 0], ids[s, 1], ids[s, 2]))
        m = girar(c, *rot)
        self.peca(vs, fs, cor, top, M @ m if M is not None else m, solto=True, **k)

    def ripa(self, c, r, u, w, h, d, cor, ch=.012, top=None, **k):
        """Tabua pregada numa parede: so' frente e lados (18 triangulos). c = centro na parede; r, u = direita e cima."""
        c, r, u = Vector(c), Vector(r), Vector(u)
        o = r.cross(u)
        q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        vs = [c + r * (a * w / 2) + u * (b * h / 2) for a, b in q] + [c + r * (a * w / 2) + u * (b * h / 2) + o * (d - ch) for a, b in q] \
            + [c + r * a * (w / 2 - ch) + u * b * (h / 2 - ch) + o * d for a, b in q]
        fs = [(k * 4 + i, k * 4 + (i + 1) % 4, k * 4 + 4 + (i + 1) % 4, k * 4 + 4 + i) for k in (0, 1) for i in range(4)] + [(8, 9, 10, 11)]
        self.peca(vs, fs, cor, top, solto=None, tons=[.62] * 4 + [.9] * 4 + [1.03] * 4, **k)

    def varre(self, pts, perfil, cor, top=None, ref=(1, 0, 0), esc=None, ch=.008, M=None, ciclo=False, tons=None, **k):
        """Corre a secao pelos pontos. ref = direcao do eixo `a` da secao. ch: chanfro das pontas (0 = ponta seca)."""
        P = [Vector(p) for p in pts]
        n, ref = len(P), Vector(ref)
        E = list(esc) if esc else [1] * n
        T = [(P[(i + 1) % n if ciclo else min(i + 1, n - 1)] - P[(i - 1) % n if ciclo else max(i - 1, 0)]).normalized() for i in range(n)]
        if ch and not ciclo:
            w = min(max(abs(a) for a, _ in perfil), max(abs(b) for _, b in perfil))
            f = max(.35, 1 - ch / w)
            P = [P[0], P[0] + T[0] * ch] + P[1:-1] + [P[-1] - T[-1] * ch, P[-1]]
            E = [E[0] * f, E[0]] + E[1:-1] + [E[-1], E[-1] * f]
            T = [T[0]] + T + [T[-1]]
            tons = [tons[0], *tons, tons[-1]] if tons else None
        m, vs = len(perfil), []
        for p, t, e in zip(P, T, E):
            a = (ref - t * ref.dot(t)).normalized()
            b = t.cross(a)
            vs += [p + a * x * e + b * y * e for x, y in perfil]
        n = len(P)
        fs = [(i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j) for i in range(n if ciclo else n - 1) for j in range(m)]
        if not ciclo:
            fs += [tuple(range(m))[::-1], tuple(range((n - 1) * m, n * m))]
        self.peca(vs, fs, cor, top, M, tons=[t for t in tons for _ in range(m)] if tons else None, **k)

    def gira(self, prof, seg, cor, top=None, loc=(0, 0, 0), M=None, onda=None, tampa=True, giro=.5, **k):
        """Torneado: prof = [(raio, z[, tom])...] de baixo para cima, por fora. onda(angulo, z) multiplica o raio."""
        vs, tons, an = [], [], []
        for p in prof:
            r, z, t = (*p, 1)[:3]
            if r < 1e-5:
                an.append([len(vs)] * seg)
                vs.append((0, 0, z))
                tons.append(t)
                continue
            an.append(list(range(len(vs), len(vs) + seg)))
            for i in range(seg):
                a = math.tau * (i + giro) / seg
                q = r * (onda(a, z) if onda else 1)
                vs.append((q * math.cos(a), q * math.sin(a), z))
                tons.append(t)
        fs = []
        for a, b in zip(an, an[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                f = tuple(dict.fromkeys((a[i], a[j], b[j], b[i])))
                if len(f) > 2:
                    fs.append(f)
        if tampa and prof[-1][0] > 1e-5:
            fs.append(tuple(an[-1]))
        m = girar(loc)
        self.peca(vs, fs, cor, top, M @ m if M is not None else m, tons=tons, solto=None, **k)

    def bola(self, c, r, cor, top=None, n=10, an=6, M=None, **k):
        r = (r,) * 3 if isinstance(r, (int, float)) else r
        m = girar(c) @ Matrix.Diagonal((*r, 1))
        p = [(math.sin(math.pi * i / an), -math.cos(math.pi * i / an)) for i in range(an + 1)]
        self.gira([(0, -1)] + p[1:-1] + [(0, 1)], n, cor, top, M=M @ m if M is not None else m, **k)

    def prego(self, c, o, r, cor=FERRO2, alto=.5, n=6, M=None):
        """Cabeca de prego ou rebite virada para o."""
        o = Vector(o).normalized()
        a = o.orthogonal().normalized()
        b = o.cross(a)
        c = Vector(c)
        d = [a * math.cos(math.tau * i / n) + b * math.sin(math.tau * i / n) for i in range(n)]
        vs = [c + v * r for v in d] + [c + v * r * .62 + o * r * alto for v in d]
        self.peca(vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], cor, None, M,
                  tons=[.72] * n + [1.12] * n, solto=None)

    def recorte(self, pts, y0, y1, cor, top=None, ch=.01, M=None, fundo=True, verso=False, **k):
        """Contorno (x,z) anti-horario visto da frente, com espessura e borda chanfrada. verso: chanfra atras tambem."""
        n = len(pts)
        P = [Vector(p) for p in pts]

        def dentro(i, d):
            a, b = (P[i] - P[i - 1]).normalized(), (P[(i + 1) % n] - P[i]).normalized()
            s = Vector((-a.y - b.y, a.x + b.x))
            s = s.normalized() / max(.55, s.length / 2) if s.length > 1e-6 else Vector((-a.y, a.x))
            return P[i] + s * d
        ins = [dentro(i, ch) for i in range(n)]
        aneis = [(ins, y0), (P, y0 + ch)] + ([(P, y1 - ch), (ins, y1)] if verso else [(P, y1)])
        vs = [(p.x, y, p.y) for q, y in aneis for p in q]
        fs = [tuple(range(n))]
        for q in range(len(aneis) - 1):
            fs += [(q * n + (i + 1) % n, q * n + i, q * n + n + i, q * n + n + (i + 1) % n) for i in range(n)]
        if fundo:
            u = (len(aneis) - 1) * n
            fs.append(tuple(range(u, u + n))[::-1])
        self.peca(vs, fs, cor, top, M, solto=None, tons=[1.04] * n + [.95] * n * (len(aneis) - 1), **k)

    def moeda(self, c, r=.045, rx=0, ry=0, rz=0, n=8, M=None, cor=DOURADO):
        e = r * .26
        m = girar(c, rx, ry, rz)
        self.gira([(r, -e / 2, .7), (r, e / 2, 1.2), (r * .74, e * .42, .9)], n, cor, None, M=M @ m if M is not None else m)

    def aduela(self, perfil, a0, a1, cor, top=None, passos=2, junta=.012, **k):
        """Pedra curva: perfil aberto [(r,z)...] de fora para dentro, varrido de a0 a a1 (radianos), com pontas chanfradas."""
        rm = sum(p[0] for p in perfil) / len(perfil)
        zb = min(p[1] for p in perfil)
        g, vs, m = junta / rm, [], len(perfil)
        ang = [a0 + g * .15, a0 + g] + [a0 + (a1 - a0) * i / passos for i in range(1, passos)] + [a1 - g, a1 - g * .15]
        for i, a in enumerate(ang):
            f = .93 if i in (0, len(ang) - 1) else 1
            for r, z in perfil:
                r, z = rm + (r - rm) * f, zb + (z - zb) * f
                vs.append((r * math.cos(a), r * math.sin(a), z))
        n = len(ang)
        fs = [(i * m + j, i * m + m + j, i * m + m + j + 1, i * m + j + 1) for i in range(n - 1) for j in range(m - 1)]
        fs += [tuple(range(m)), tuple(range((n - 1) * m, n * m))[::-1]]
        self.peca(vs, fs, cor, top, solto=None, tons=[(.78 if i in (0, n - 1) else 1) for i in range(n) for _ in range(m)], **k)

    def musgo(self, p, n=6, raio=.05, o=UP, esc=1.0):
        """Folhinhas deitadas."""
        r, o = self.r, Vector(o).normalized()
        for i in range(n):
            a = i * 2.4 + r.uniform(-.4, .4)
            t = Vector((math.cos(a), math.sin(a), 0))
            d = (t - o * t.dot(o)).normalized()
            q = Vector(p) + d * raio * r.uniform(-.2, .7) + o * .012
            v = mistura(rgb('#4f9440'), rgb('#b2df70'), r.uniform(.1, 1))
            k = r.uniform(.8, 1.25) * esc
            self.folha(q, (d + o * .28).normalized(), (o - d * .28).normalized(), .07 * k, .034 * k, tom(v, .72), v, (o + UP * .4).normalized(), .3)

    def tufo(self, x, y, n=5, h=.16, z=0.0, flor=None):
        """Capim e, se pedir, uma florzinha."""
        r = self.r
        for i in range(n):
            self.lamina((x + r.uniform(-.03, .03), y + r.uniform(-.03, .03), z), i * 360 / n + r.uniform(-25, 25), h * r.uniform(.75, 1.2), .02, r.uniform(58, 82), -60, partes=3)
        if flor:
            self.florzinha((x + .01, y - .02, z + h * .95), flor, .045)

    def florzinha(self, p, cor, r=.05, eixo=(0, -.55, .8), n=5, miolo=('#f2a52e', '#ffe38a')):
        self.flor(p, eixo, n, r, r * .5, tom_hex(cor, .8), cor, 18, -25, None, giro=p[0] * 9)
        e = Vector(eixo).normalized()
        self.botao(Vector(p) + e * .004, e, r * .3, r * .28, rgb(miolo[0]), rgb(miolo[1]), 5)

    def pe(self, h=.12, k=.7):
        """Sombra leve junto do chao."""
        for i, (v, c) in enumerate(zip(self.v, self.c)):
            if v[2] < h:
                self.c[i] = tom(c, k + (1 - k) * max(0, v[2]) / h)
        return self


def arco(cx, cz, r, a0, a1, n, r1=None):
    """Pontos (x,z) de um arco ou espiral (raio r -> r1), em graus."""
    r1 = r if r1 is None else r1
    return [(cx + (r + (r1 - r) * i / n) * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + (r + (r1 - r) * i / n) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def coracao(x, z, r, n=5):
    d = [(x, z - r)] + arco(x + r * .5, z + r * .28, r * .56, -35, 165, n)
    return d + [(2 * x - a, b) for a, b in reversed(d[1:])]


# ---------- chafariz ----------
def chafariz():
    m, W, T = Obra(7, .06), Obra(9, .02), math.tau
    r = m.r
    cor = lambda: r.choice(PEDRA_CLARA)
    # degrau e parede: argamassa por tras (faz a sombra) e pedras uma a uma
    m.gira([(1.44, 0), (1.44, .07), (1.2, .07)], 24, '#8b8477', tampa=False)
    m.gira([(1.23, .05), (1.23, .42)], 24, '#8d8678', tampa=False)
    n = 18
    for i in range(n):
        a = T * i / n
        m.aduela([(1.47, 0), (1.47, .075), (1.44, .105), (1.2, .115)], a, a + T / n, cor(), passos=2)
    for f in range(2):
        for i in range(18):
            a = T * (i + f * .5) / 18 + r.uniform(-.012, .012)
            o = Vector((math.cos(a), math.sin(a), 0))
            almofada(m, o * 1.225 + UP * (.185 + f * .148), UP.cross(o), UP, o, .42 * r.uniform(.94, 1.0), .145, .05 * r.uniform(.8, 1.25), tom(rgb(cor()), r.uniform(.86, .98)), .34)
    n = 16
    for i in range(n):
        a = T * (i + .5) / n
        m.aduela([(1.37, .4), (1.405, .425), (1.405, .49), (1.37, .528), (1.24, .54), (1.11, .528), (1.075, .49), (1.075, .38)],
                 a, a + T / n, r.choice(('#f1e7d2', '#e8ddc6', '#f6eeda', '#e4d6bf')), passos=2, junta=.016)
    # coluna torneada, com caneluras
    m.gira([(.4, .3, .8), (.4, .5), (.37, .53, 1.05), (.3, .54)], 8, '#cbbfa9', '#efe5cf', tampa=False)
    m.gira([(.3, .52, .8), (.33, .56), (.32, .6, 1.05), (.25, .63, .85), (.17, .69, .85), (.15, .76), (.18, .86, 1.04), (.215, .94, 1.06), (.2, .99), (.14, 1.03, .8),
            (.19, 1.06, 1.05), (.19, 1.09)], 16, '#cfc2aa', '#f0e6d0', tampa=False, onda=lambda a, z: 1 + (.07 * math.cos(8 * a) if .65 < z < 1 else 0))
    for i in range(8):  # folhas de pedra abracando a taca
        a = T * i / 8 - math.pi / 2
        o = Vector((math.cos(a), math.sin(a), 0))
        m.petala(o * .15 + UP * 1.04, UP, o, .3, .075, rgb('#c2b59c'), rgb('#f4ebd6'), 5, 55, .8, .25)

    def taca(z, R, h, lob, seg, cs):
        g = lambda a, y: 1 + .035 * max(0, (y - z) / h) * math.cos(lob * a)
        m.gira([(R * .25, z, .75), (R * .55, z + h * .18, .82), (R * .86, z + h * .52, .92), (R * .99, z + h * .84, 1.02), (R, z + h * .94, 1.08),
                (R * .96, z + h, 1.1), (R * .89, z + h * .95, 1), (R * .86, z + h * .7, .8)], seg, *cs, tampa=False, onda=g)
    taca(1.06, .66, .27, 8, 32, ('#cdbfa6', '#f6eedb'))
    m.gira([(.17, 1.2, .8), (.12, 1.33), (.085, 1.4, .9), (.075, 1.47), (.105, 1.54, 1.06), (.11, 1.57), (.07, 1.6, .8), (.1, 1.64)], 16, '#cfc2aa', '#f0e6d0', tampa=False)
    taca(1.62, .35, .17, 6, 24, ('#cdbfa6', '#f6eedb'))
    m.gira([(.075, 1.7, .8), (.05, 1.78), (.045, 1.83, .9), (.085, 1.86, 1.05), (.05, 1.89)], 12, DOURADO, DOURADO2, tampa=False)
    m.gira([(.045, 1.88, .85), (.078, 1.93), (.08, 1.97, 1.05), (.055, 2.03, 1.1), (.025, 2.085, 1.15), (0, 2.12, 1.2)], 12, DOURADO, DOURADO2,
           onda=lambda a, z: 1 + .1 * math.cos(6 * a))
    for i in range(6):
        a = T * i / 6 + .3
        o = Vector((math.cos(a), math.sin(a), 0))
        m.petala(o * .04 + UP * 1.885, UP, o, .13, .05, rgb(DOURADO), rgb(DOURADO2), 25, 30, .8, .2)

    # agua: espelho com fundo mais escuro no meio, ladrilhos e moedas vistos atraves dela
    aneis = [(1.1, .42), (1.03, .42), (.94, .42), (.8, .42), (.6, .42), (.44, .42), (.3, .42)]
    tons_a = ['#d9f8f4', '#8fe3e6', '#5fcbd8', '#46b7cd', '#43b3ca', '#6fd3dd', '#d4f6f4']
    s, vs, cs = 36, [], []
    for (q, z), c in zip(aneis, tons_a):
        for i in range(s):
            a = T * i / s
            vs.append(Vector((q * math.cos(a), q * math.sin(a), z)))
            cs.append(tom(rgb(c), 1.06 if (i // 2 + len(vs) // s) % 2 else .95))
    W.add(vs, [(k * s + i, k * s + (i + 1) % s, k * s + s + (i + 1) % s, k * s + s + i) for k in range(6) for i in range(s)], cs, [UP] * len(vs))
    for i in range(20):
        a, q = r.uniform(0, T), r.uniform(.5, .98)
        g = r.uniform(.036, .048)
        c = mistura(rgb(r.choice((DOURADO2, '#ffcf5a', '#f3f0df'))), rgb('#4fc0d0'), .22)
        x, y = q * math.cos(a), q * math.sin(a)
        W.add([Vector((x + g * k * math.cos(T * j / 8), y + g * k * math.sin(T * j / 8), z)) for k, z in ((1, .426), (.68, .429)) for j in range(8)],
              [(j, (j + 1) % 8, 8 + (j + 1) % 8, 8 + j) for j in range(8)] + [tuple(range(8, 16))], [tom(c, .74)] * 8 + [tom(c, 1.05)] * 8, [UP] * 16)
    for q, z in ((.6, 1.3), (.32, 1.762)):
        W.gira([(q, z, 1.1), (q * .6, z + .004, .95), (0, z + .008, 1.15)], 16, '#8fe0e8', var=0)

    def jorro(a, r0, z0, r1, z1, sobe, g0, g1, n=6):
        o = Vector((math.cos(a), math.sin(a), 0))
        ps = [o * (r0 + (r1 - r0) * (i / n) ** .9) + UP * (z0 + sobe * 4 * (i / n) * (1 - i / n) + (z1 - z0) * (i / n) ** 2) for i in range(n + 1)]
        W.varre(ps, redondo(1, 4, .7), '#a6ecf2', '#ffffff', ref=o.cross(UP), esc=[g0 + (g1 - g0) * i / n for i in range(n + 1)], ch=0, var=.03)
        p = ps[-1]
        W.gira([(g1 * 3.4, 0, .72), (g1 * 2.1, .014, 1.08), (g1 * .9, .004, 1)], 10, '#d2f3f6', loc=(p.x, p.y, z1 + .002), var=0,
               onda=lambda b, z: 1 + (.13 * math.sin(3 * b + a * 5) + .08 * math.sin(5 * b) if z < .001 else 0))
        for j in range(1):  # respingos
            b = r.uniform(0, T)
            W.bola((p.x + math.cos(b) * g1 * 1.8, p.y + math.sin(b) * g1 * 1.8, z1 + r.uniform(.012, .06)), g1 * r.uniform(.3, .55), '#f2fdff', n=4, an=3)
    for i in range(8):
        jorro(T * (i + .5) / 8, .645, 1.32, .87, .42, .035, .026, .042)
    for i in range(6):
        jorro(T * i / 6 - math.pi / 2, .335, 1.785, .5, 1.3, .03, .016, .026, 5)
    for i in range(5):
        jorro(T * i / 5 - math.pi / 2, .03, 2.1, .235, 1.765, .07, .01, .017, 5)

    # vasos com flores na borda, vitorias-regias, musgo e capim
    for g, cor1, cor2 in ((-45, '#ff8fb8', '#fff3f7'), (-135, '#ffd257', '#ff9d6b'), (45, '#ff8fb8', '#ffd257'), (135, '#fff3f7', '#ff8fb8')):
        x, y = 1.24 * math.cos(math.radians(g)), 1.24 * math.sin(math.radians(g))
        m.gira([(.1, .535, .8), (.1, .56), (.055, .585, .85), (.06, .61), (.13, .68, 1), (.15, .75, 1.05), (.165, .765, 1.1), (.16, .785, 1.1), (.13, .77, .7)], 14, '#cfc2aa', '#f3ead6', (x, y, 0), tampa=False, var=0)
        m.bola((x, y, .8), (.13, .13, .08), '#3d8a3c', '#5fb04c', 8, 4)
        m.copa([(x, y, .82, .16, .16, .11)], 20, .12, .054, ('#2f7d3a', '#5cb04a', '#b4e56c'))
        for k in range(5):
            b = math.tau * k / 5 + math.radians(g)
            q = Vector((x + .13 * math.cos(b), y + .13 * math.sin(b), .87 + .03 * (k % 2)))
            m.florzinha(q, (cor1, cor2)[k % 2], .058, (math.cos(b) * .6, math.sin(b) * .6, .8))
        m.florzinha(Vector((x, y, .945)), cor1, .062, (0, 0, 1))
    for g, q, e in ((-118, .72, .13), (-104, .9, .09), (-58, .93, .12), (-20, .72, .12), (-168, .8, .11), (62, .8, .13), (108, .92, .1)):
        x, y = q * math.cos(math.radians(g)), q * math.sin(math.radians(g))
        k = 14
        vs = [Vector((x, y, .433))] + [Vector((x + e * w * math.cos(math.radians(g + 200 + 320 * i / k)), y + e * w * math.sin(math.radians(g + 200 + 320 * i / k)), z))
                                       for w, z in ((.82, .436), (1, .45)) for i in range(k + 1)]
        c = rgb(r.choice(('#6cc25a', '#58b152')))
        m.add(vs, [(0, i, i + 1) for i in range(1, k + 1)] + [(i, k + 1 + i, k + 2 + i, i + 1) for i in range(1, k + 1)], [tom(c, .8)] + [c] * (k + 1) + [tom(c, 1.3)] * (k + 1), [ZERO] * len(vs))
    x, y = .72 * math.cos(math.radians(-118)), .72 * math.sin(math.radians(-118))
    m.flor((x, y, .45), (0, -.2, 1), 7, .1, .036, '#ff86b4', '#ffe0ec', 38, -10, ('#f2a52e', '#ffe38a'), .028, .03, camadas=2, ponta=.2)
    for g in (-158, -112, -67, -22, 8, 172):
        a = math.radians(g + r.uniform(-6, 6))
        o = Vector((math.cos(a), math.sin(a), 0))
        m.musgo(o * 1.375 + UP * .525, 7, .05, UP + o * .5, .7)
        m.musgo(o * 1.45 + UP * .09, 5, .055, UP + o * .4, .7)
    for g, f in ((-141, '#fffaf0'), (-108, None), (-80, '#ffd257'), (-50, None), (-22, '#ff9ec2'), (5, None), (-172, '#ff9ec2'), (40, '#fffaf0'), (72, None), (104, '#ff9ec2'), (140, '#ffd257')):
        a = math.radians(g)
        m.tufo(1.46 * math.cos(a), 1.46 * math.sin(a), 5, .16, flor=f)
    m.pe(.1, .78)
    modelo('fountain', [m.obj()], water=([W.obj()], (0, 0, 0)))


# ---------- bau da lojinha ----------
def bau():
    m = Obra(4, .07)
    r = m.r
    for i in range(3):  # tabuas do corpo
        z = .12 + i * .117
        m.bloco((0, -.275, z), (.84, .05, .114), NOZ, NOZ2, .02)
        m.bloco((0, .265, z), (.84, .05, .114), NOZ, NOZ2, .02)
        for s in (-1, 1):
            m.bloco((s * .405, -.005, z), (.05, .52, .114), NOZ, NOZ2, .02)
    m.bloco((0, 0, .075), (.78, .52, .03), '#6b3f24')
    for y in (-.28, .27):
        m.bloco((0, y, .418), (.9, .066, .04), '#7d4725', '#b9743f', .012)
    for s in (-1, 1):
        m.bloco((s * .418, -.005, .418), (.062, .5, .04), '#7d4725', '#b9743f', .012)
        for y in (-.27, .262):  # cantoneiras e pes
            m.bloco((s * .405, y, .235), (.085, .085, .33), FERRO, FERRO2, .016)
            m.gira([(.045, 0, .8), (.06, .025), (.06, .05), (.04, .075)], 10, DOURADO, DOURADO2, (s * .395, y, 0))
            f = -1 if y < 0 else 1
            for z in (.12, .35):
                m.prego((s * .405, y + f * .0425, z), (0, f, 0), .014, DOURADO2, n=5)
                m.prego((s * .4475, y, z), (s, 0, 0), .014, DOURADO2, n=5)
        m.bloco((s * .225, -.302, .24), (.08, .02, .35), FERRO, FERRO2, .008)
        for z in (.11, .235, .36):
            m.prego((s * .225, -.312, z), (0, -1, 0), .015, DOURADO2, n=5)
        # argola lateral
        m.bloco((s * .437, 0, .3), (.02, .13, .05), FERRO, FERRO2, .008)
        m.varre([(s * .455, y, z) for y, z in arco(0, .27, .06, 0, 360, 10)[:-1]], redondo(.012, 4), FERRO2, '#a9bdc0', ref=(1, 0, 0), ciclo=True)
    # tesouro
    m.gira([(1, 0, .7), (.9, .06, .85), (.55, .125, 1), (0, .15, 1.05)], 12, '#c98a22', '#f7c74f', var=0, M=girar((0, -.01, .33)) @ Matrix.Diagonal((.385, .245, 1, 1)))
    k = 0
    while k < 26:
        x, y = r.uniform(-.345, .345), r.uniform(-.225, .2)
        q = (x / .385) ** 2 + (y / .245) ** 2
        if q > .88 or (abs(x - .17) < .1 and abs(y + .08) < .09) or (abs(x + .2) < .09 and abs(y + .06) < .08):
            continue
        k += 1
        m.moeda((x, y, .335 + .15 * (1 - q) + .02 + r.uniform(0, .012)), .046, r.uniform(-15, 55), r.uniform(-32, 32), 0, cor=r.choice((DOURADO, '#eeb03a', '#f7c74f')))
    x, y, z = .17, -.08, .5  # maca
    m.gira([(.02, -.07, .8), (.06, -.066, .85), (.092, -.02), (.094, .02), (.075, .06, 1.08), (.035, .068), (0, .05, .7)], 12, '#cf3f38', '#ff8168', (x, y, z))
    m.varre([(x, y, z + .045), (x + .004, y, z + .08), (x + .016, y, z + .105)], redondo(.008, 5), '#6b4526', ch=0)
    m.folha(Vector((x + .01, y, z + .085)), Vector((.8, -.4, .35)).normalized(), Vector((-.2, -.3, .9)).normalized(), .09, .032, rgb('#4d9a43'), rgb('#a4dc66'), UP, .3)
    x, y, z = -.2, -.06, .49  # laranja
    m.bola((x, y, z), .075, '#e8812a', '#ffb458', 12, 7)
    m.florzinha((x, y - .015, z + .075), '#8fd05e', .034, (0, -.2, 1), miolo=('#5b8f3a', '#8fd05e'))
    m.gira([(0, -.045, .7), (.05, .008, .95), (.052, .016, 1.25), (.03, .036, 1.1)], 7, '#1f9fb5', '#8ff0f0', M=girar((-.02, -.2, .475), 28, 14), var=0)  # pedra azul
    # tampa abaulada, entreaberta (eixo da dobradica atras)
    H = girar((0, .285, .44), -40)
    a, b, y0, z0 = .295, .185, -.29, .045
    n = 8
    g = lambda t, k=0: Vector((0, y0 - (a + k) * math.cos(t), z0 + (b + k) * math.sin(t)))
    for i in range(n):  # tabuas
        t0, t1 = math.pi * i / n, math.pi * (i + 1) / n
        p, q = g(t0), g(t1)
        c, d = (p + q) / 2, q - p
        ang = math.degrees(math.atan2(d.z, d.y))
        m.bloco(c, (.84, d.length * 1.02, .045), NOZ, NOZ2, .016, (ang, 0, 0), H)
    meia = [(y, z) for y, z in ((g(math.pi * i / 10, -.01).y, g(math.pi * i / 10, -.01).z) for i in range(11))]
    for s in (-1, 1):
        m.recorte([(-y, z) for y, z in reversed(meia)] + [(-meia[0][0], 0), (-meia[-1][0], 0)][::1], -.02, .02, '#7d4725', NOZ2,
                  .008, H @ girar((s * .4, 0, 0), 0, 0, -90), verso=True)
    for y in (y0 - a + .012, y0 + a - .012):
        m.bloco((0, y, .025), (.9, .06, .05), '#7d4725', '#b9743f', .014, M=H)
    for s in (-1, 1):
        m.bloco((s * .418, y0, .025), (.062, 2 * a - .05, .05), '#7d4725', '#b9743f', .014, M=H)
        for x, w in ((.225, .08), (.4, .07)):
            m.varre([(s * x, *g(math.pi * i / 10, .026).yz) for i in range(11)], fita_ferro(w, .02), FERRO, FERRO2, ref=(1, 0, 0), ch=0, M=H)
            for i in (1, 3, 5, 7):
                t = math.pi * i / 10
                m.prego((s * x, *g(t, .036).yz), (0, -math.cos(t), math.sin(t)), .015, DOURADO2, n=5, M=H)
    # fechadura dourada: escudo no corpo e lingueta na tampa
    escudo = [(0, .165), (.055, .2), (.075, .255), (.075, .335), (.04, .35), (-.04, .35), (-.075, .335), (-.075, .255), (-.055, .2)]
    m.recorte(escudo, -.33, -.298, DOURADO, DOURADO2, .01)
    m.recorte(curva(lambda a: .018, 8, 0, .285), -.334, -.325, ESCURO, ch=.002, fundo=False)
    m.recorte([(-.014, .225), (.014, .225), (.007, .28), (-.007, .28)], -.334, -.325, ESCURO, ch=.002, fundo=False)
    m.recorte([(-.045, .06), (-.045, -.035), (-.02, -.06), (.02, -.06), (.045, -.035), (.045, .06)], y0 - a - .05, y0 - a - .02, DOURADO, DOURADO2, .009, H)
    m.prego((0, y0 - a - .05, -.02), (0, -1, 0), .016, '#fff0b0', M=H)
    # moedas que cairam
    m.moeda((-.31, -.36, .009), .044, 0, 0, 0)
    m.moeda((-.25, -.385, .012), .044, 8, 5, 0, cor='#f7c74f')
    m.moeda((.34, -.365, .009), .044, 0, 0, 0)
    m.pe(.1, .72)
    modelo('sellbox', [m.obj()])


# ---------- poste ----------
def poste_luz():
    m, L = Obra(3, .03), Obra(5, 0)
    m.gira([(.2, 0, .8), (.205, .045), (.19, .07, 1.1), (.155, .08, .85), (.15, .11), (.12, .135, 1.1), (.075, .19, .85), (.07, .23), (.095, .26, 1.12), (.095, .285),
            (.06, .32, .85), (.045, .42), (.036, .8), (.036, 1.24), (.06, 1.29, 1.1), (.045, 1.33, .85), (.06, 1.37), (.13, 1.425, 1.1), (.16, 1.44, 1.15), (.16, 1.465, 1.1)], 14, FERRO, FERRO2)
    for z, q in ((.105, .158), (.273, .1), (.8, .046), (1.29, .064)):
        m.gira([(q * .9, z - .016, .85), (q, z, 1.1), (q * .9, z + .016)], 12, DOURADO, DOURADO2, tampa=False)
    # lanterna: vidro (acende), colunas e telhadinho
    k = math.cos(math.pi / 6)
    prof = [(.118, 1.465, .86), (.142, 1.6, 1.12), (.166, 1.745, .94)]
    L.gira([(q, z, t) for q, z, t in prof], 12, '#fff0c0', '#fffbe6', giro=0, onda=lambda a, z: k if round(a / (math.pi / 6)) % 2 else 1)
    for i in range(6):
        a = math.tau * i / 6
        o = Vector((math.cos(a), math.sin(a), 0))
        m.varre([o * .125 + UP * 1.46, o * .173 + UP * 1.75], ret(.022, .022, .006), FERRO, FERRO2, ref=o, ch=0)
    m.gira([(.19, 1.735, .7), (.2, 1.75), (.19, 1.77)], 6, FERRO, FERRO2, giro=0, tampa=False)
    gomo = lambda a, z: 1 + .045 * math.cos(6 * a) * max(0, (1.9 - z) / .15)
    m.gira([(.12, 1.745, .5), (.235, 1.752, .7), (.255, 1.765, 1), (.24, 1.795, 1.08), (.175, 1.84), (.115, 1.885, 1.02), (.07, 1.93, 1.1), (.045, 1.95, .85)], 24, '#cf5743', '#f58a6e', giro=0, onda=gomo)
    m.gira([(.05, 1.94, .8), (.06, 1.955), (.03, 1.975, .85), (.045, 2.0, 1.05), (.03, 2.035, 1.1), (0, 2.06, 1.15)], 9, DOURADO, DOURADO2)
    # voluta com vasinho pendurado de um lado, voluta menor do outro
    pts = [(.03, .98), (.09, 1.02), (.16, 1.1), (.22, 1.165)] + arco(.285, 1.115, .078, 120, -190, 11, .03)
    m.varre([(x, 0, z) for x, z in pts], ret(.03, .024, .007), FERRO, FERRO2, ref=(0, 1, 0), esc=[1.1] * 4 + [1 - .035 * i for i in range(12)], ch=0)
    m.bola((.285, 0, 1.115), .024, DOURADO, DOURADO2, 8, 5)
    pts = [(-.03, 1.02), (-.07, 1.05), (-.11, 1.1)] + arco(-.155, 1.09, .045, 50, 330, 8, .016)
    m.varre([(x, 0, z) for x, z in pts], ret(.028, .02, .006), FERRO, FERRO2, ref=(0, 1, 0), ch=0)
    X, Z = .29, .73
    for i in range(3):
        a = math.tau * i / 3 + .5
        m.varre([(X, 0, 1.04), (X + .098 * math.cos(a), .098 * math.sin(a), Z + .14)], redondo(.006, 3), FERRO2, ch=0)
    m.gira([(.045, Z, .75), (.075, Z + .03, .9), (.098, Z + .09), (.108, Z + .115, 1.1), (.108, Z + .14, 1.12), (.09, Z + .14)], 12, '#c56c48', '#eb9a72', (X, 0, 0))
    m.copa([(X, 0, Z + .165, .125, .125, .075)], 24, .1, .042, ('#2f7d3a', '#5cb04a', '#b4e56c'), fundo=-.5)
    for a, z in ((-140, .06), (-60, .03), (10, .05)):  # ramos pendentes
        g = math.radians(a)
        o = Vector((math.cos(g), math.sin(g), 0))
        for j in range(3):
            m.folha(Vector((X, 0, Z + z + .06 - j * .055)) + o * (.115 + .006 * j), (o * .35 - UP).normalized(), (o + UP * .35).normalized(), .075, .032, rgb('#3f8a3c'), rgb('#9ad860'), o, .2)
    for i, (a, q, z, c) in enumerate(((-150, .1, .2, '#ff8fb8'), (-95, .115, .185, '#fffaf0'), (-40, .1, .2, '#ff8fb8'), (30, .09, .215, '#fffaf0'), (-90, .02, .245, '#ff8fb8'), (120, .08, .215, '#ff8fb8'))):
        g = math.radians(a)
        m.florzinha((X + q * math.cos(g), q * math.sin(g), Z + z), c, .052, (math.cos(g) * .5, math.sin(g) * .5 - .25, .75))
    m.pe(.08, .75)
    modelo('lamp', [m.obj()], bulb=([L.obj()], (0, 0, 1.61)))


# ---------- banco ----------
def sec(w, h):
    """Barra de ferro de seis lados."""
    return [(w / 2, 0), (w * .28, h / 2), (-w * .28, h / 2), (-w / 2, 0), (-w * .28, -h / 2), (w * .28, -h / 2)]


def banco():
    m = Obra(11, .06)
    for s in (-1, 1):  # laterais de ferro: pe' em S, encosto, braco com voluta
        x = s * .4
        fio = lambda yz, p=sec(.044, .038), e=None, ch=.006: m.varre([(x, y, z) for y, z in yz], p, FERRO, FERRO2, ref=(1, 0, 0), esc=e, ch=ch)
        fio([(.29, .012), (.265, .06), (.21, .16), (.185, .27), (.2, .43), (.24, .62), (.268, .76)])
        fio([(-.27, .02), (-.24, .02), (-.205, .14), (-.17, .21), (-.165, .285)])
        fio([(-.215, .288), (-.1, .272), (.05, .268), (.19, .28)], ch=0)
        fio([(.21, .5), (.1, .515), (-.05, .52), (-.15, .505)] + arco(-.16, .445, .06, 80, 390, 7, .02), sec(.05, .028), [1] * 5 + [1 - .06 * i for i in range(7)])
        fio([(-.17, .285), (-.125, .35), (-.13, .43), (-.165, .5)], sec(.03, .026), ch=0)
        fio(arco(-.02, .16, .075, 90, 420, 6, .03), sec(.03, .026), ch=0)
        fio([(-.19, .16), (-.12, .1), (-.02, .085), (.1, .1), (.215, .15)], sec(.03, .026), ch=0)
        m.bola((x, -.163, .447), .022, DOURADO, DOURADO2, 8, 4)
        for y in (-.262, .285):
            m.bloco((x, y, .012), (.075, .08, .024), FERRO, FERRO2, .008)
    assento = [(-.232, .292, 32), (-.155, .314, 8), (-.07, .316, 0), (.015, .314, -3), (.1, .318, -8)]
    for i, (y, z, g) in enumerate(assento):
        m.varre([(-.485, y, z), (0, y, z - .005), (.485, y, z)], ret(.032, .08, .011), MEL, MEL2, ref=(0, math.sin(math.radians(g)), math.cos(math.radians(g))),
                ch=.012, tons=[.93, 1.03, .93])
    for i, (y, z, w) in enumerate(((.17, .435, .07), (.19, .525, .07), (.215, .615, .07), (.238, .72, .1))):
        c = .03 if i == 3 else .01
        m.varre([(x, y + .02 * (1 - (x / .49) ** 2), z + c * (1 - (x / .49) ** 2) * 2 - .01) for x in (-.485, -.25, 0, .25, .485)], ret(.03, w, .011),
                MEL, MEL2, ref=(0, -.96, .24), ch=.012, tons=[.93, .99, 1.04, .99, .93])
    for s in (-1, 1):
        for y, z, _ in assento[1:]:
            m.prego((s * .4, y, z + .013), (0, 0, 1), .013, DOURADO2, .6, 5)
        for y, z in ((.157, .43), (.177, .52), (.202, .612), (.228, .715)):
            m.prego((s * .4, y - .001, z), (0, -.96, .24), .013, DOURADO2, .6, 5)
    m.recorte(coracao(0, .765, .036), .222, .25, '#cf5743', '#f58a6e', .008, fundo=False)
    m.pe(.08, .75)
    modelo('bench', [m.obj()])


# ---------- guarda-sol ----------
def guarda_sol():
    m = Obra(6, .02)
    A, B = ('#ee6c54', '#ff9478'), ('#f7ead0', '#fffaf0')
    alt = lambda s: 2.02 - .1 * s - .4 * s ** 2.3
    ang = lambda k, u: math.tau * (k + u) / 8 - math.pi / 2
    pano = []
    for k in range(8):
        lin, col = [0, .1, .28, .48, .68, .86, 1], 4
        vs, tn = [], []
        for s in lin:
            for j in range(col + 1):
                u = j / col
                v = math.sin(math.pi * u)
                q = .86 * s * (1 - .035 * v * s)
                vs.append((q * math.cos(ang(k, u)), q * math.sin(ang(k, u)), alt(s) - .035 * v * s * s))
                tn.append((.9 + .14 * v) * (1.02 if s > .1 else .95))
        fs = [(i * 5 + j, i * 5 + 5 + j, i * 5 + 6 + j, i * 5 + 1 + j) for i in range(6) for j in range(col)]
        a, b = (A, B)[k % 2]
        m.peca(vs, fs, a, b, tons=tn, solto=None)
        m.peca(vs, [f[::-1] for f in fs], tom_hex(a, .74), tom_hex(a, .86), solto=None)
        # babado: cai da beirada em ondas, com debrum
        vs, tn, cs = [], [], []
        N = 9
        for h, w in ((0, 0), (.45, .6), (.82, 1), (1, .85)):
            for j in range(N):
                u = j / (N - 1)
                v = math.sin(math.pi * u)
                q = .86 * (1 - .035 * v) + .012 + .02 * w * math.cos(u * math.tau * 3)
                vs.append(Vector((q * math.cos(ang(k, u)), q * math.sin(ang(k, u)), alt(1) - .035 * v + .006 - h * (.125 + .05 * v))))
                c = rgb((B, A)[k % 2][0]) if h < .8 else rgb('#ffcf5a')
                cs.append(tom(c, 1 + .1 * w * math.cos(u * math.tau * 3)))
        fs = [(i * N + N + j, i * N + N + 1 + j, i * N + 1 + j, i * N + j) for i in range(3) for j in range(N - 1)]
        m.add(vs, fs, cs, [ZERO] * len(vs))
        m.add(vs, [f[::-1] for f in fs], [tom(c, .74) for c in cs], [ZERO] * len(vs))
        # varetas
        a = ang(k, 0)
        m.varre([(q * math.cos(a), q * math.sin(a), z) for q, z in ((.03, 1.62), (.5, alt(.58) - .02))], redondo(.009, 3), '#e2d3b4', ch=0)
        m.prego((.865 * math.cos(a), .865 * math.sin(a), alt(1) - .005), (math.cos(a), math.sin(a), .2), .022, DOURADO2, .8, 6)
    m.gira([(.034, .02), (.034, .9), (.03, 2.0)], 10, '#d9b98a', '#fff3dc', tampa=False)
    for z in (.95, 1.62):
        m.gira([(.036, z - .03, .8), (.05, z - .015), (.05, z + .015, 1.1), (.036, z + .03)], 10, DOURADO, DOURADO2, tampa=False)
    m.gira([(.075, 1.995, .8), (.07, 2.03), (.03, 2.045, .9), (.05, 2.075, 1.1), (.035, 2.11, 1.15), (0, 2.125, 1.2)], 10, DOURADO, DOURADO2)
    # montinho de areia, estrela-do-mar e baldinho
    m.gira([(.27, 0, .92), (.2, .045), (.11, .085, 1.04), (.03, .1, 1.05)], 16, '#e6cf98', '#fbedc4', onda=lambda a, z: 1 + .09 * math.sin(3 * a) + .05 * math.sin(5 * a + 1))
    est = [(x, z) for i in range(10) for x, z in [((.085 if i % 2 == 0 else .036) * math.cos(math.tau * i / 10 + .3), (.085 if i % 2 == 0 else .036) * math.sin(math.tau * i / 10 + .3))]]
    m.recorte(est, 0, .025, '#f08a4b', '#ffb072', .008, girar((-.27, -.24, .025), -90), fundo=False)
    m.gira([(.055, 0, .8), (.075, .1), (.083, .105, 1.12), (.083, .12, 1.15), (.07, .12), (.066, .09, .7)], 12, '#3aa6b8', '#8fe0e6', (.27, -.2, 0), tampa=False)
    m.gira([(.068, .092), (.045, .125), (0, .14)], 10, '#e6cf98', '#fbedc4', (.27, -.2, 0))
    m.varre([(.27 + .078 * math.cos(math.radians(a)), -.2 - .035 * math.sin(math.radians(a)), .115 + .075 * math.sin(math.radians(a))) for a in range(0, 181, 30)], redondo(.008, 4), '#fffaf0', ch=0)
    modelo('parasol', [m.obj()])


# ---------- correio ----------
def correio():
    m = Obra(8, .05)
    for i in range(6):  # pedras do pe'
        a = math.tau * i / 6 + .3
        m.bola((.12 * math.cos(a), .12 * math.sin(a), .051), (.066 * m.r.uniform(.85, 1.15), .055, .05), m.r.choice(PEDRA_CLARA), '#efe7d6', 8, 4)
    m.bloco((0, 0, .33), (.095, .095, .66), '#8a5a36', '#c08650', .02)
    m.bloco((0, -.01, .63), (.3, .4, .04), '#8a5a36', '#c08650', .014)
    for s in (-1, 1):
        m.varre([(0, s * .04, .44), (0, s * .1, .53), (0, s * .17, .615)], ret(.05, .04, .01), '#8a5a36', '#c08650', ref=(1, 0, 0), ch=0)
    pao = lambda w, h, k=12: [(-w, .652), (w, .652)] + [(w * math.cos(math.pi * i / k), .652 + h * .5 + h * .5 * math.sin(math.pi * i / k)) for i in range(k + 1)]
    m.recorte(pao(.165, .31), -.2, .24, '#2f93a8', '#86dbe0', .02, verso=True)
    for y in (-.215, .1):  # cintas claras
        m.recorte(pao(.178, .33), y - .025, y + .025, '#e9dcc0', '#fffaf0', .008, verso=True)
    m.recorte([(x * .8, .666 + (z - .652) * .86) for x, z in pao(.165, .31)], -.262, -.235, '#2f93a8', '#7fd6dd', .012, fundo=False)
    m.bloco((0, -.262, .87), (.17, .014, .036), '#7a5a35', None, .004)
    m.bloco((0, -.268, .87), (.14, .01, .016), ESCURO, None, .003)
    # carta saindo da fresta
    M = girar((.012, -.285, .885), -24, 0, 7)
    m.bloco((0, 0, 0), (.115, .012, .085), '#efe6d2', '#fffdf6', .003, M=M)
    m.recorte(coracao(0, .004, .016, 3), -.011, 0, '#e2604c', ch=.003, M=M, fundo=False)
    m.gira([(.012, 0, .8), (.02, .012), (.026, .024, 1.1), (.016, .036, 1.15), (0, .038, 1.2)], 10, DOURADO, DOURADO2, M=girar((0, -.262, .74), 90))
    # bandeirinha
    m.prego((.18, .02, .8), (1, 0, 0), .024, DOURADO2, .5, 8)
    m.varre([(.19, .02, .8), (.19, .02, 1.09)], ret(.016, .02, .004), '#efe6d2', '#fffdf6', ch=0)
    m.recorte([(0, .98), (.15, .975), (.115, 1.02), (.15, 1.07), (0, 1.075)], -.012, .012, '#d6503f', '#ff8a70', .004, girar((.19, .02, 0), 0, 0, -90), verso=True)
    m.bola((.19, .02, 1.1), .016, DOURADO, DOURADO2, 8, 4)
    # trepadeira no poste
    for i in range(13):
        a, z = i * .95 - 2.2, .06 + i * .042
        o = Vector((math.cos(a), math.sin(a), 0))
        d = (UP * .6 + UP.cross(o) * (.8 if i % 2 else -.8)).normalized()
        m.folha(o * .062 + UP * z, d, o, .085, .036, rgb('#3f8a3c'), rgb('#9ad860'), (o + UP * .5).normalized(), .15)
    for a, z in ((-100, .2), (-60, .38), (-125, .5)):
        g = math.radians(a)
        o = Vector((math.cos(g), math.sin(g), 0))
        m.florzinha(o * .085 + UP * z, '#ff9ec2', .042, o + UP * .3)
    m.tufo(-.15, -.1, 5, .14)
    m.tufo(.16, -.08, 5, .15, flor='#ffd257')
    m.pe(.08, .75)
    modelo('mailbox', [m.obj()])


# ---------- barril, caixote ----------
def barril():
    m, T = Obra(13, .09), math.tau
    raio = lambda z: .345 - .075 * ((z - .33) / .33) ** 2
    n, zs = 14, (0, .1, .24, .42, .56, .655, .67)
    for i in range(n):  # aduelas
        a0, w = T * i / n, T / n
        vs, tn = [], []
        for z in zs:
            for u, k in ((.02, -.012), (.16, 0), (.84, 0), (.98, -.012)):
                q = raio(z) + k - (.008 if z == .67 else 0)
                vs.append((q * math.cos(a0 + w * u), q * math.sin(a0 + w * u), z))
                tn.append(.72 if k else 1)
        vs += [((raio(.67) - .045) * math.cos(a0 + w * u), (raio(.67) - .045) * math.sin(a0 + w * u), z) for z in (.67, .62) for u in (.02, .98)]
        tn += [1.05, 1.05, .6, .6]
        k = 4 * (len(zs) - 1)
        fs = [(4 * r + j, 4 * r + j + 1, 4 * r + 5 + j, 4 * r + 4 + j) for r in range(len(zs) - 1) for j in range(3)]
        fs += [(k, k + 1, k + 2, k + 3, k + 5, k + 4), (k + 4, k + 5, k + 7, k + 6)]
        m.peca(vs, fs, NOZ, '#d2925a', tons=tn, solto=None)
    m.gira([(raio(z) - .016, z) for z in (.01, .12, .33, .55, .66)], 14, '#5a371f', tampa=False)
    m.gira([(.25, .628), (0, .628)], 14, '#5a371f', tampa=False)
    for z0, z1 in ((.075, .135), (.23, .275), (.4, .445), (.54, .6)):
        m.gira([(raio(z0) - .004, z0, .7), (raio(z0) + .012, z0 + .006), (raio(z1) + .012, z1 - .006, 1.12), (raio(z1) - .004, z1, .9)], 22, FERRO, FERRO2, tampa=False, var=.02)
    for z in (.105, .57):
        for g in (-115, -65):
            a = math.radians(g)
            o = Vector((math.cos(a), math.sin(a), 0))
            m.prego(o * (raio(z) + .011) + UP * z, o, .014, DOURADO2)
    R = .225
    for i in range(5):  # tampo de tabuas
        x0, x1 = -R + 2 * R * i / 5 + .003, -R + 2 * R * (i + 1) / 5 - .003
        xs = [x0, (x0 + x1) / 2, x1]
        h = [math.sqrt(max(0, R * R - x * x)) + .01 for x in xs]
        vs = [(x, -q, .635) for x, q in zip(xs, h)] + [(x, q, .635) for x, q in zip(reversed(xs), reversed(h))]
        m.peca(vs, [tuple(range(6))], '#c98f57', var=.12, solto=None)
    m.gira([(.036, .63, .8), (.032, .665), (.02, .67, 1.1)], 10, '#7d4d2c', '#b27a49', (.06, -.06, 0))
    m.tufo(-.29, -.2, 5, .15)
    m.tufo(.25, -.24, 4, .12)
    m.pe(.12, .7)
    modelo('barrel', [m.obj()])


def caixote():
    m = Obra(17, .09)
    m.bloco((0, 0, .31), (.6, .6, .54), '#5f3d24', '#74492b', .005)
    h, X, Z = .3, Vector((1, 0, 0)), UP
    for o in (Vector((0, -1, 0)), Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((-1, 0, 0))):
        r = UP.cross(o)
        for i in range(4):  # tabuas deitadas
            m.ripa(o * h + UP * (.108 + i * .134), r, UP, .6, .126, .026, MEL, .01, MEL2)
        for s in (-1, 1):
            m.ripa(o * (h + .022) + r * s * .268 + UP * .31, r, UP, .088, .56, .03, '#d79a5b', .01, '#f6cb92')
            for z in (.1, .52):
                m.prego(o * (h + .052) + r * s * .268 + UP * z, o, .014, FERRO2)
        d = (r * .45 + UP * .4).normalized()
        if o.x or o.y > 0:
            m.ripa(o * (h + .02) + UP * .31, d, o.cross(d), .6, .075, .024, '#d79a5b', .01, '#f6cb92')
    # frente: etiqueta com folha
    m.recorte([(-.15, .2), (.15, .2), (.16, .215), (.16, .405), (.15, .42), (-.15, .42), (-.16, .405), (-.16, .215)], -.342, -.322, '#f0dfb8', '#fff6e0', .008, fundo=False)
    fol = [(-.008, -.11), (.008, -.11), (.01, -.075), (.045, -.055), (.062, -.01), (.045, .045), (0, .1), (-.045, .045), (-.062, -.01), (-.045, -.055), (-.01, -.075)]
    m.recorte([(x * .9 + z * .5, .31 + z * .85 - x * .5) for x, z in fol], -.35, -.336, '#4d9a43', '#7cc65a', .005, fundo=False)
    for i in range(5):  # tampo
        m.ripa((-.256 + i * .128, 0, .575), (1, 0, 0), (0, 1, 0), .121, .66, .03, MEL2, .01)
        for y in (-.27, .27):
            m.prego((-.256 + i * .128, y, .6345), (0, 0, 1), .013, FERRO2)
    for y in (-.27, .27):
        m.ripa((0, y, .602), (1, 0, 0), (0, 1, 0), .66, .08, .03, '#e2a868', .01)
    m.tufo(.34, -.33, 4, .13)
    m.pe(.12, .7)
    modelo('crate', [m.obj()])


# ---------- cercas ----------
# Tudo passa pelo meio da celula: a cerca e' igual dos dois lados e as pontas (+-.5) casam com a vizinha, em linha.
# Nos cantos, src/cercas.js escolhe o desenho pelas vizinhas: _canto (bracos para +X e para a frente), _te e _cruz.
BRACOS = {'': 'lo', '_canto': 'ls', '_te': 'los', '_cruz': 'losn'}   # l = +X, o = -X, s = -Y (frente, +Z do jogo), n = +Y
RUMO = {'l': 0, 'o': 180, 's': -90, 'n': 90}


def mourao(m, x, y, h, q, i, topo='#e0a869'):
    m.gira([(q * 1.08, 0, .8), (q, .08, .95), (q * .97, h * .55), (q, h - .06, 1.02), (q * .84, h - .018, 1.1), (q * .5, h, 1.2)], 9, '#a86f3e', topo, (x, y, 0), giro=i * .3,
           onda=lambda a, z: 1 + .05 * math.sin(3 * a + i))


def cerca(sufixo=''):
    """Mouroes roliços de alturas diferentes atravessados por duas travessas."""
    m = Obra(21, .06)
    reta = not sufixo
    if reta:
        for i, (h, q) in enumerate(((.62, .08), (.5, .066), (.58, .074), (.47, .064))):
            mourao(m, -.375 + .25 * i, 0, h, q, i)
            for z in (.2, .4):
                for s in (-1, 1):
                    m.prego((-.375 + .25 * i, s * (q + .001), z), (0, s, .1), .014, FERRO2, .7, 5)
    else:
        mourao(m, 0, 0, .66, .09, 1)
    for k, b in enumerate(BRACOS[sufixo]):
        R = girar((0, 0, 0), 0, 0, RUMO[b])
        for z, d in ((.2, .006), (.4, -.006)):
            m.varre([R @ Vector(p) for p in ((0, 0, z - d), (.25, 0, z + d), (.5, 0, z))], ret(.05, .078, .016), '#8f5c34', '#c98d53', ref=(0, 0, 1), ch=0)
        if not reta:
            h, q = ((.5, .066), (.54, .07))[k % 2]
            x, y, _ = R @ Vector((.33, 0, 0))
            mourao(m, x, y, h, q, k + 2)
    m.tufo(-.25 if reta else -.12, -.1, 4, .15)
    m.tufo(.25 if reta else .14, .1 if reta else -.13, 2, .12, flor='#ffd257')
    m.pe(.1, .7)
    modelo('fence' + sufixo, [m.obj()])


def cerca_branca(sufixo=''):
    """Ripas pontudas com a travessa por dentro e um mourao torneado no meio."""
    m = Obra(22, .02)
    c, t = '#dcd3c3', '#fffdf7'
    m.bloco((0, 0, .26), (.1, .1, .52), c, t, .014)
    m.bloco((0, 0, .53), (.13, .13, .035), c, t, .01)
    m.gira([(.035, .545, .8), (.032, .555, .8)], 10, c, t, tampa=False)
    m.bola((0, 0, .598), .052, c, t, 10, 6)
    w = .058
    for b in BRACOS[sufixo]:
        R = girar((0, 0, 0), 0, 0, RUMO[b])
        for x in (.2, .4):
            m.recorte([(x - w, 0), (x + w, 0), (x + w, .43), (x + w * .62, .455), (x + w * .5, .5), (x, .56), (x - w * .5, .5), (x - w * .62, .455), (x - w, .43)], -.02, .02, c, t, .011, M=R, verso=True)
        for z in (.16, .37):
            for s in (-1, 1):
                m.varre([R @ Vector((0, s * .027, z)), R @ Vector((.5, s * .027, z))], ret(.016, .07, .005), '#cfc5b4', '#fbf6ea', ref=R.to_3x3() @ Vector((0, 1, 0)), ch=0)
    m.tufo(-.3 if not sufixo else -.1, -.08, 4, .14)
    m.tufo(.12, -.09, 4, .13, flor='#ff9ec2')
    if not sufixo:
        m.tufo(.3, .08, 2, .13)
    m.pe(.12, .76)
    modelo('fence_white' + sufixo, [m.obj()])


def porteira():
    """Porteira aberta: dois mouroes altos, viga com plaquinha de ferradura e duas folhas encostadas dentro da celula."""
    m = Obra(23, .06)
    for s in (-1, 1):
        x = s * .43
        mourao(m, x, 0, 1.62, .07, s + 2)
        m.gira([(.095, 1.6, .85), (.1, 1.62), (.075, 1.67, 1.08), (0, 1.7, 1.12)], 9, '#cf5743', '#f58a6e', (x, 0, 0))
        for z in (.2, .4):  # emenda com a cerca vizinha
            m.varre([(s * .4, 0, z), (s * .5, 0, z)], ret(.05, .078, .016), '#8f5c34', '#c98d53', ref=(0, 0, 1), ch=0)
        m.varre([(x, 0, 1.28), (s * .32, 0, 1.4), (s * .19, 0, 1.47)], ret(.045, .045, .01), '#8f5c34', '#c98d53', ref=(0, 1, 0))
        # folha aberta a 90 graus, dobradica no mourao
        d = s * .34
        for k in range(3):
            z = .14 + k * .16
            m.bloco((d, -.255, z), (.035, .43, .065), '#c78a4d', '#eebc7e', .01)
        for y in (-.075, -.44):
            m.bloco((d - s * .022, y, .31), (.03, .06, .46), '#a86f3e', '#d8a064', .01)
        m.varre([(d + s * .02, -.08, .12), (d + s * .02, -.43, .48)], ret(.022, .05, .006), '#a86f3e', '#d8a064', ref=(1, 0, 0))
        for z in (.14, .46):
            m.varre([(x - s * .05, -.03, z), (d, -.06, z), (d, -.14, z)], ret(.03, .014, .004), FERRO, FERRO2, ref=(0, 0, 1))
    m.varre([(-.56, 0, 1.5), (-.25, 0, 1.53), (.25, 0, 1.53), (.56, 0, 1.5)], redondo(.058, 8), '#96592f', '#c98549', ref=(0, 0, 1), ch=.02)
    # plaquinha pendurada, igual dos dois lados
    for x in (-.13, .13):
        m.varre([(x, 0, 1.5), (x, 0, 1.4)], redondo(.008, 5), FERRO, FERRO2, ch=0)
    m.recorte([(-.21, 1.2), (.21, 1.2), (.235, 1.23), (.22, 1.3), (.235, 1.38), (.21, 1.41), (-.21, 1.41), (-.235, 1.38), (-.22, 1.3), (-.235, 1.23)], -.02, .02, '#d3965a', '#f6c88d', .01, verso=True)
    for g in (0, 180):
        M = girar((0, 0, 1.31), 0, 0, g)
        f = [(.075 * math.cos(math.radians(a)), .075 * math.sin(math.radians(a))) for a in range(-52, 233, 28)]
        d = [(.045 * math.cos(math.radians(a)), .047 * math.sin(math.radians(a))) for a in range(-52, 233, 28)]
        m.recorte(f + d[::-1], -.034, -.018, DOURADO, DOURADO2, .004, M, fundo=False)
    for x, y, f in ((-.43, -.1, '#ff9ec2'), (.45, .1, '#ffd257'), (-.42, .12, None), (.42, -.12, None)):
        m.tufo(x, y, 4, .14, flor=f)
    m.pe(.1, .7)
    modelo('porteira', [m.obj()])


# ---------- fazendinha ----------
def cocho():
    """Cocho de madeira com dois lados: agua fresca e racao de milho."""
    m = Obra(51, .05)
    for s in (-1, 1):  # pes em X e cabeceiras
        for k in (-1, 1):
            m.varre([(s * .33, k * .2, 0), (s * .33, -k * .13, .3)], ret(.07, .06, .012), '#8a5a36', '#b87d4a', ref=(1, 0, 0))
        m.recorte([(-.2, .17), (.2, .17), (.27, .47), (.2, .5), (-.2, .5), (-.27, .47)], -.025, .025, '#b0733f', '#e0a869', .012, girar((s * .43, 0, 0), 0, 0, 90), verso=True)
    for k in (-1, 1):  # lados inclinados, duas tabuas cada
        for i, (y, z) in enumerate(((.195, .25), (.235, .39))):
            m.bloco((0, k * y, z), (.86, .035, .15), ('#b97c46', '#c98d53')[i], ('#dca466', '#eebc7e')[i], .012, (-k * 15, 0, 0))
        m.bloco((0, k * .262, .478), (.94, .05, .04), '#a86f3e', '#d8a064', .012)
    m.bloco((0, 0, .18), (.86, .36, .04), '#8a5a36')
    m.recorte([(-.17, .2), (.17, .2), (.24, .47), (-.24, .47)], -.02, .02, '#a86f3e', '#d8a064', .008, girar((0, 0, 0), 0, 0, 90), verso=True)
    # agua com brilho
    vs, n = [Vector((-.215, 0, .425))], 16
    for q, z in ((.55, .422), (1, .418)):
        for i in range(n):
            a = math.tau * i / n
            c, d = math.cos(a), math.sin(a)
            k = 1 / max(abs(c), abs(d))
            vs.append(Vector((-.215 + .19 * c * k * q, .235 * d * k * q, z)))
    m.add(vs, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)],
          [rgb('#dffbf8')] + [rgb('#7fdbe4')] * n + [rgb('#45b4cc')] * n, [UP] * len(vs))
    # milho e folhas
    m.bola((.215, 0, .37), (.2, .22, .12), '#d99a2b', '#f7c948', 12, 6)
    r = m.r
    for i in range(46):
        a, q = i * 2.39996, math.sqrt((i + .5) / 46)
        p = Vector((.215 + .175 * q * math.cos(a), .2 * q * math.sin(a), .372 + .122 * math.sqrt(max(.05, 1 - q * q * .9))))
        m.bola(p, (.022, .017, .016), r.choice(('#ffd34a', '#f4b52e', '#ffe48a')), '#fff0a8', 5, 3)
    for x, y, g in ((.12, -.1, 30), (.3, .09, 200), (.25, -.13, 110)):
        m.folha(Vector((x, y, .485)), Vector((math.cos(math.radians(g)), math.sin(math.radians(g)), .35)).normalized(), UP, .15, .04, rgb('#4f9440'), rgb('#b2df70'), UP, .3)
    m.tufo(-.4, -.24, 4, .13)
    m.tufo(.4, .22, 4, .13, flor='#fffaf0')
    m.pe(.1, .72)
    modelo('cocho', [m.obj()])


def feno():
    """Fardo redondo deitado, com a espiral dos dois lados, cintas e palha solta."""
    m = Obra(52, .04)
    r, R, z0, W = m.r, .37, .36, .33
    n = 26
    vs, cs, fs = [], [], []
    perfil = [(-W + .0, .93), (-W + .035, 1), (-W * .45, 1.025), (-W * .3, .985), (0, 1.03), (W * .3, .985), (W * .45, 1.025), (W - .035, 1), (W, .93)]
    for x, k in perfil:
        for i in range(n):
            a = math.tau * i / n
            q = R * k * (1 + .018 * math.sin(i * 5 + x * 30))
            vs.append(Vector((x, q * math.cos(a), max(0, z0 + q * math.sin(a)))))
            cs.append(tom(mistura(rgb('#cf9a35'), rgb('#ffdf86'), .35 + .5 * (math.sin(a) + 1) / 2), r.uniform(.86, 1.08) * (.9 if k < .99 and abs(x) < W * .4 else 1)))
    for j in range(len(perfil) - 1):
        fs += [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for i in range(n)]
    m.add(vs, fs, cs, [ZERO] * len(vs))
    for s in (-1, 1):  # espiral: aneis alternados que afundam para o meio
        M = girar((s * W, 0, z0), 0, 0, 90 if s > 0 else -90)
        an, vs, cs, k = 9, [], [], 18
        for j in range(an + 1):
            for i in range(k):
                a = math.tau * i / k
                q = R * .95 * (1 if j == 0 else 0 if j == an else max(0, 1 - (j - 1 + i / k) / (an - 1)))  # a primeira volta fecha com o fardo
                vs.append(M @ Vector((q * math.cos(a), -.012 * (j % 2) + .0, q * math.sin(a))))
                cs.append(tom(rgb('#f3cb62' if j % 2 else '#c48f30'), r.uniform(.94, 1.06)))
        fs = [(j * k + i, j * k + i + 1, j * k + k + i + 1, j * k + k + i) for j in range(an) for i in range(k - 1)]
        fs += [(j * k + k - 1, (j + 1) * k, (j + 2) * k, (j + 1) * k + k - 1) for j in range(an - 1)]
        m.add([Vector((v.x, v.y, max(0, v.z))) for v in vs], fs, cs, [ZERO] * len(vs))
    for x in (-W * .37, W * .37):  # cintas de corda
        m.varre([(x, (R + .006) * math.cos(math.tau * i / 22), max(.004, z0 + (R + .006) * math.sin(math.tau * i / 22))) for i in range(22)], ret(.03, .018, .005), '#b5552f', '#e08a5a', ref=(1, 0, 0), ciclo=True)
    for i in range(34):  # palhas soltas no pe' e espetadas em cima
        if i < 22:
            a = math.tau * i / 22
            p, d = Vector((.4 * math.cos(a), .33 * math.sin(a), .012)), Vector((math.cos(a + r.uniform(-1.2, 1.2)), math.sin(a + r.uniform(-1.2, 1.2)), .15))
        else:
            a = r.uniform(.5, 2.6)
            p, d = Vector((r.uniform(-W, W) * .85, R * math.cos(a), z0 + R * math.sin(a))), Vector((r.uniform(-1, 1), math.cos(a) * .7, math.sin(a) * .5))
        m.folha(p, d.normalized(), UP if i < 22 else Vector((0, -.4, .8)).normalized(), r.uniform(.09, .15), .011, rgb('#c9952f'), rgb('#ffe48f'), UP, .2)
    m.pe(.12, .78)
    modelo('feno', [m.obj()])


# ---------- placa que abre a edicao da ilha ----------
def placa_ilha():
    """Quadro com telhadinho: uma ilhazinha em relevo e um lapis grande cruzando a moldura, dos dois lados."""
    m = Obra(53, .05)
    for s in (-1, 1):
        m.gira([(.062, 0, .8), (.052, .08), (.045, .5), (.046, .96)], 9, '#8a5a36', '#c08650', (s * .4, 0, 0), onda=lambda a, z: 1 + .05 * math.sin(3 * a + z * 5))
        for i in range(5):
            a = math.tau * i / 5 + s
            m.bola((s * .4 + .085 * math.cos(a), .085 * math.sin(a), .03), (.045 * m.r.uniform(.8, 1.15), .04, .035), m.r.choice(PEDRA_CLARA), '#efe7d6', 6, 4)
    m.bloco((0, 0, .6), (.74, .045, .56), '#8a5a36', '#b87d4a', .01)
    for z in (.31, .89):
        m.bloco((0, 0, z), (.86, .1, .065), '#c78a4d', '#f2c48a', .018)
    for s in (-1, 1):
        m.bloco((s * .4, 0, .6), (.065, .1, .56), '#c78a4d', '#f2c48a', .018)
        # telhadinho de duas aguas em tabuas corais
        for i in range(3):
            m.bloco((s * (.09 + .155 * i), 0, 1.085 - .062 * i), (.175, .26, .035), '#cf5743', '#f58a6e', .012, (0, s * 21, 0))
    m.varre([(0, -.14, 1.115), (0, .14, 1.115)], redondo(.03, 7), '#b8432f', '#e8705a', ref=(1, 0, 0))
    m.recorte([(-.34, .92), (.34, .92), (0, 1.06)], -.03, .03, '#d8a064', '#f2c48a', .01, verso=True)
    for g in (0, 180):
        M = girar((0, 0, 0), 0, 0, g)
        F = lambda x, y, z: M @ Vector((x, y, z))
        # mar em relevo, com ondinhas
        m.recorte([(-.355, .35), (.355, .35), (.355, .85), (-.355, .85)], -.034, -.02, '#38a7c4', '#a8ecf0', .006, M, fundo=False, var=0)
        for x, z in ((-.25, .42), (.03, .39), (.25, .56), (-.27, .64)):
            m.varre([F(x + (i - 3) * .022, -.036, z + .011 * math.sin(i * 1.6)) for i in range(7)], ret(.012, .016, .003), '#e6fbfb', '#ffffff', ref=F(0, 1, 0), ch=0, var=0)
        # ilha: praia, grama, morrinho, casinha e coqueiro
        oval = lambda rx, rz, z, n=18: [(rx * (1 + .06 * math.sin(3 * a + 1)) * math.cos(a) - .02, z + rz * math.sin(a)) for a in (math.tau * i / n for i in range(n))]
        m.recorte(oval(.265, .115, .53), -.05, -.03, '#e8c987', '#fbe9b8', .012, M, fundo=False, var=0)
        m.recorte(oval(.215, .085, .555), -.066, -.045, '#62b04c', '#a6dd6c', .012, M, fundo=False, var=0)
        m.recorte([(-.02, .56), (.13, .56), (.12, .62), (.07, .65), (.01, .63)], -.078, -.06, '#4f9c49', '#8fd06a', .008, M, fundo=False, var=0)
        m.recorte([(-.15, .55), (-.06, .55), (-.06, .625), (-.15, .625)], -.09, -.06, '#fbf0d9', '#fffaf0', .005, M, fundo=False, var=0)
        m.recorte([(-.17, .62), (-.04, .62), (-.105, .69)], -.098, -.06, '#d9634d', '#ff9a80', .006, M, fundo=False, var=0)
        m.varre([F(.07, -.085, .57), F(.078, -.088, .66), F(.095, -.09, .74)], redondo(.012, 6), '#96592f', '#c98549', ref=F(0, 1, 0), ch=0)
        for a in (-15, 35, 90, 150, 200):
            d = M.to_3x3() @ Vector((math.cos(math.radians(a)), -.35, math.sin(math.radians(a))))
            m.folha(F(.095, -.092, .74), d.normalized(), (M.to_3x3() @ Vector((0, -1, .3))).normalized(), .1, .03, rgb('#3f9545'), rgb('#a9e06b'), (M.to_3x3() @ Vector((0, -.8, .6))).normalized(), .5)
        m.bola(F(-.26, -.036, .77), (.045, .018, .045), '#ffb43a', '#ffe48f', 10, 5, var=0)
        # lapis grande, atravessado no canto
        L = M @ girar((.21, -.105, .5), 0, 38, 0)
        hexa = redondo(.04, 6)
        P = lambda z: L @ Vector((0, 0, z))
        ref = L.to_3x3() @ Vector((1, 0, 0))
        m.varre([P(-.16), P(.24)], hexa, '#f0a91c', '#ffd75e', ref=ref, ch=0, var=0)
        m.varre([P(.24), P(.285)], redondo(.043, 6), '#9fb0b6', '#dfe8eb', ref=ref, ch=0, var=0)
        m.varre([P(.285), P(.35)], redondo(.041, 8), '#f2809c', '#ffb3c4', ref=ref, ch=.02, var=0)
        m.varre([P(-.16), P(-.235)], hexa, '#efcf9a', '#fbe6c0', ref=ref, esc=[1, .36], ch=0, var=0)
        m.varre([P(-.235), P(-.275)], hexa, '#4a3a35', '#4a3a35', ref=ref, esc=[.36, .02], ch=0, var=0)
    m.tufo(-.4, -.15, 5, .17, flor='#ffd257')
    m.tufo(.42, -.14, 5, .15, flor='#ff9ec2')
    m.tufo(.38, .15, 5, .16, flor='#fffaf0')
    m.tufo(-.4, .14, 4, .15)
    m.pe(.08, .75)
    modelo('placa_ilha', [m.obj()])


# ---------- pontes (src/pontes.js) ----------
def pontes():
    """Pecas de 1 m, desenhadas com z = 0 no topo do tabuado; no arquivo a base de cada uma fica em 0 e FUNDO, em
    src/pontes.js, desce de volta. As tabuas atravessam o caminho, que corre em X."""
    def peca(nome, m, fundo):
        o = m.obj()
        o.data.transform(Matrix.Translation((0, 0, fundo)))
        modelo(nome, [o])

    m = Obra(54, .09)
    for i in range(5):
        x = -.4 + .2 * i
        m.bloco((x, 0, -.032), (.188, 1.0, .06), '#b57a45', '#e2ab6c', .013)
        for y in (-.36, .36):
            m.prego((x, y, -.002), (0, 0, 1), .014, FERRO2, .6, 5)
    for y in (-.36, .36):
        m.bloco((0, y, -.115), (1.0, .09, .11), '#7d5232', '#a06a40', .012)
    peca('ponte_tabua', m, .17)
    # corrimao: corre em X, na beirada (y = 0); duas travessas e tres balaustres
    m = Obra(55, .05)
    m.varre([(-.5, 0, .5), (0, 0, .512), (.5, 0, .5)], [(.042, -.02), (.042, .012), (.026, .03), (-.026, .03), (-.042, .012), (-.042, -.02)], '#b0733f', '#f0c184', ref=(0, 1, 0), ch=0, var=0)
    m.varre([(-.5, 0, .2), (.5, 0, .2)], ret(.04, .055, .01), '#a86f3e', '#d8a064', ref=(0, 1, 0), ch=0, var=0)
    for x in (-.25, 0, .25):
        m.gira([(.024, -.02, .85), (.024, .16), (.034, .26, 1.05), (.022, .36), (.026, .5)], 8, '#b97c46', '#e8b477', (x, 0, 0), tampa=False)
    m.bloco((0, 0, -.075), (1.0, .05, .1), '#96592f', '#c98549', .012)
    peca('ponte_corrimao', m, .125)
    # pilar: da agua ate' acima do corrimao, com anel de pedra-e-limo na linha da agua
    m = Obra(56, .05)
    m.gira([(.085, -1.0, .6), (.085, -.3, .7), (.08, -.16, .8), (.075, .0), (.068, .3), (.07, .55, 1.03), (.062, .57, 1.05)], 10, '#7d4f2e', '#cf955a', onda=lambda a, z: 1 + .035 * math.sin(3 * a + z * 4), tampa=False)
    m.gira([(.082, .555, .85), (.094, .57), (.09, .6, 1.05), (.055, .64, 1.1), (0, .655, 1.12)], 10, '#cf5743', '#f58a6e')
    m.gira([(.092, -.27, .7), (.098, -.235), (.09, -.2, 1.05)], 10, '#4f9440', '#8fc765', tampa=False)
    for z in (-.02, .04):
        m.gira([(.076, z, .75), (.088, z + .012), (.088, z + .034, 1.08), (.076, z + .046, .9)], 10, '#cfae78', '#f0d9a8', tampa=False)
    peca('ponte_pilar', m, 1.0)


# ---------- placa e concha ----------
def placa():
    m = Obra(31, .06)
    m.gira([(.078, 0, .8), (.066, .1), (.06, .6), (.062, 1.1, 1.05), (.05, 1.14, 1.1)], 10, '#8a5a36', '#c08650', onda=lambda a, z: 1 + .05 * math.sin(3 * a + z * 4))
    m.gira([(.075, 1.12, .8), (.088, 1.135), (.07, 1.17, 1.06), (.03, 1.205, 1.1), (0, 1.21)], 10, '#cf5743', '#f58a6e')
    for i in range(7):
        a = math.tau * i / 7
        m.bola((.12 * math.cos(a), .12 * math.sin(a), .046), (.058 * m.r.uniform(.8, 1.15), .05, .045), m.r.choice(PEDRA_CLARA), '#efe7d6', 7, 4)

    def seta(s, z, h, giro, c, t):
        p = [(-.3, z), (.25, z), (.27, z - .03), (.42, z + h / 2), (.27, z + h + .03), (.25, z + h), (-.3, z + h), (-.275, z + h * .66), (-.31, z + h * .4)]
        p = p if s > 0 else [(-x, y) for x, y in reversed(p)]
        M = girar((0, -.085, z), 0, giro, 0) @ Matrix.Translation((0, 0, -z))
        m.recorte(p, -.03, .03, c, t, .012, M, verso=True)
        for y in (.3, .7):  # veios da madeira
            m.ripa(M @ Vector((-s * .02, -.0295, z + h * y)), (1, 0, 0), UP, .4, .008, .004, tom_hex(c, .72), .001)
        for x in (-.05, .05):
            m.prego(M @ Vector((x, -.03, z + h / 2 + x * .9)), (0, -1, 0), .015, DOURADO2)
        return M
    A = seta(1, .8, .2, -3, '#d3965a', '#f6c88d')
    B = seta(-1, .5, .19, 3, '#5aa3a0', '#a5dcd2')
    m.recorte([(x + .2, z + .9) for x, z in coracao(0, 0, .05)], -.044, -.026, '#d6503f', '#ff8a70', .007, A, fundo=False)
    m.recorte([(x - .19, z + .59) for x, z in ((-.045, -.055), (.045, -.055), (.045, .005), (.065, .005), (0, .065), (-.065, .005), (-.045, .005))], -.044, -.026, '#f0e4c8', '#fffaf0', .006, B, fundo=False)
    for i in range(9):  # raminho subindo
        a, z = i * 1.1 - 2.4, .08 + i * .042
        o = Vector((math.cos(a), math.sin(a), 0))
        m.folha(o * .066 + UP * z, (UP * .6 + UP.cross(o) * (.8 if i % 2 else -.8)).normalized(), o, .09, .038, rgb('#3f8a3c'), rgb('#9ad860'), (o + UP * .5).normalized(), .15)
    m.florzinha((-.03, -.1, .33), '#ff9ec2', .045, (-.2, -1, .3))
    m.florzinha((.04, -.09, .2), '#fffaf0', .042, (.3, -1, .3))
    m.tufo(-.14, -.12, 5, .16, flor='#ffd257')
    m.tufo(.16, -.1, 5, .15)
    m.pe(.08, .75)
    modelo('sign', [m.obj()])


def concha():
    m = Obra(41, 0)
    n, rs = 28, (0, .3, .58, .82, 1)
    vs, cs = [], []
    faixas = ('#ffe9da', '#ff9f8c', '#ffd9c4', '#ff8f80', '#fff1e4')
    for k, q in enumerate(rs):
        for i in range(n + 1):
            u = i / n
            a = math.radians(188 + 164 * u)
            on = math.cos(u * math.tau * 7)  # sete gomos
            e = .2 * q * (1 + .05 * on * (q > .9)) * (.86 + .14 * math.sin(math.pi * u))
            vs.append(Vector((e * math.cos(a), .12 + e * 1.35 * math.sin(a), .022 + .085 * math.sin(math.pi * min(1, q * .93 + .07)) * (1 - .45 * abs(2 * u - 1) ** 2) + .011 * on * q * (1.2 - .4 * q))))
            cs.append(tom(rgb(faixas[k]), .86 if on < 0 else 1.04))
    w = n + 1
    fs = [(k * w + i, k * w + w + i, k * w + w + i + 1, k * w + i + 1) for k in range(len(rs) - 1) for i in range(n)]
    m.add(vs, fs, cs, [ZERO] * len(vs))
    b = len(rs) - 1  # beirada ate' o chao
    bor = [vs[b * w + i] for i in range(w)]
    bd = bor + [Vector((p.x * .97, .12 + (p.y - .12) * .97, 0)) for p in bor]
    m.add(bd, [(i, w + i, w + i + 1, i + 1) for i in range(n)], [tom(rgb('#f2a592'), 1)] * w + [tom(rgb('#c98672'), 1)] * w, [ZERO] * len(bd))
    m.varre([(-.085, .118, .022), (-.04, .125, .032), (0, .128, .036), (.04, .125, .032), (.085, .118, .022)], redondo(.024, 6), '#f4a08e', '#ffe0d2', ref=(0, 1, 0), esc=[.45, .9, 1, .9, .45], ch=0)
    m.bola((.2, -.13, .02), .022, '#e9e4f5', '#ffffff', 8, 5)  # perolinha
    modelo('shell', [m.obj()])


if __name__ == '__main__':
    reset()
    for f in (chafariz, bau, poste_luz, banco, guarda_sol, correio, barril, caixote, cerca, cerca_branca, porteira, cocho, feno, placa_ilha, pontes, placa, concha):
        f()
    for q in ('_canto', '_te', '_cruz'):
        cerca(q)
        cerca_branca(q)
    enxuga('fountain')
    export('praca')
