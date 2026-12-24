import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from praca import *

# Monstrinhos, espada, escudo, portal, cenario do Deserto Dourado e melhorias da vila -> assets/deserto.glb (0.8).
# Frente = -Y, origem no chao (espada: punho; escudo: costas; bolinha e estrelinha: centro).

ROSA = ('#dcae97', '#e6c0a8', '#cf9c88', '#edcdb4', '#d6a58f')       # pedra rosada
TURQ, TURQ2 = '#1fa79f', '#7df0df'
RUNA, RUNA2 = '#35d6c9', '#c9fff2'
CACTO, CACTO2 = '#3f8f55', '#8fd873'                                   # vale e crista
AREIA, AREIA2 = '#e0b56c', '#fbe3a6'
PRETO, BLUSH = '#35272a', '#ff9d95'
OSSO, OSSO2 = '#dcc7a2', '#fff6e2'
Y = Vector((0, 1, 0))


class Toy(Obra):
    """Obra com formas de brinquedo: tubos de ponta redonda, placas curvas e adesivos colados na superficie."""

    def junta(self, o, M=None):
        k = len(self.v)
        M = M or Matrix.Identity(4)
        self.v += [tuple(M @ Vector(p)) for p in o.v]
        self.f += [tuple(k + i for i in f) for f in o.f]
        self.c += o.c
        self.n += [tuple((M.to_3x3() @ Vector(n)).normalized()) if any(n) else ZERO for n in o.n]
        return self

    def pinta(self, k0, f):
        for i in range(k0, len(self.v)):
            self.c[i] = f(Vector(self.v[i]), self.c[i])

    def tubao(self, pts, rs, cor, top=None, n=10, gomos=0, fundo=.09, pontas=(1, 1), ref=(1, 0, 0), chato=1.0, lisa=None, **k):
        """Tubo macio de pontas redondas. gomos: nervuras de cacto (cor = vale, top = crista). lisa(p) 0..1 apaga a nervura."""
        P, R = [Vector(p) for p in pts], list(rs) if hasattr(rs, '__len__') else [rs] * len(pts)
        T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]
        ini = [(P[0] - T[0] * R[0] * pontas[0] * s, R[0] * c, T[0]) for s, c in ((.97, .26), (.77, .64), (.4, .92))] if pontas[0] else []
        fim = [(P[-1] + T[-1] * R[-1] * pontas[1] * s, R[-1] * c, T[-1]) for s, c in ((.4, .92), (.77, .64), (.97, .26))] if pontas[1] else []
        an = ini + list(zip(P, R, T)) + fim
        if gomos:
            n = gomos * 3
        a = (Vector(ref) - an[0][2] * Vector(ref).dot(an[0][2])).normalized()
        vs, ks, tn = [], [], len(self.v)
        for p, r, t in an:
            a = (a - t * a.dot(t)).normalized()
            b = t.cross(a)
            for i in range(n):
                g = math.tau * i / n
                u = a * math.cos(g) + b * chato * math.sin(g)
                o = (math.cos(gomos * g) + .5) / 1.5 if gomos else 0
                q = p + u * r
                if gomos:
                    li = lisa(q) if lisa else 1
                    q = p + u * r * (1 - fundo * (1 - o) * li)
                    o = o * li + .75 * (1 - li)
                vs.append(q)
                ks.append(o)
        m = len(an)
        fs = [(i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for i in range(m - 1) for j in range(n)]
        fs += [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))]
        if gomos:
            self.peca(vs, fs, '#ffffff', None, solto=None, var=0)
            c0, c1 = rgb(cor), rgb(top)
            zs = [q.z for q in vs]
            lo, hi, v = min(zs), max(zs), 1 + self.r.uniform(-self.var, self.var)
            self.c[tn:] = [tom(mistura(c0, c1, .08 + .72 * o), v * (.86 + .2 * (q.z - lo) / (hi - lo))) for q, o in zip(vs, ks)]
        else:
            self.peca(vs, fs, cor, top, solto=None, **k)

    # ----- adesivos: desenho (u, v) projetado na forma que ja' existe -----
    def alvo(self, o=None):
        m = o or self
        self.bvh = BVHTree.FromPolygons([Vector(p) for p in m.v], m.f)
        return self

    def quadro(self, o, n, cima=UP):
        self.O, self.N = Vector(o), Vector(n).normalized()
        c = Vector(cima)
        self.V = (c - self.N * c.dot(self.N)).normalized()
        self.U = self.V.cross(self.N)
        return self

    def proj(self, u, v, off):
        q = self.O + self.U * u + self.V * v
        h = self.bvh.ray_cast(q + self.N * 3, -self.N)
        return (h[0] if h[0] else q) + self.N * off

    def cola(self, pts, cor, meio=None, off=.004, boj=.004):
        n = len(pts)
        cu, cv = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
        raio = max(math.hypot(u - cu, v - cv) for u, v in pts)
        ks = (1, .84, .66, .46, .24) if raio > .1 else (1, .62)  # adesivo grande acompanha a curva
        vs, cs, a, b = [], [], rgb(cor), rgb(meio or cor)
        for k in ks:
            vs += [self.proj(cu + (u - cu) * k, cv + (v - cv) * k, off * .4 if k == 1 else off + boj * (1 - k) * 1.6) for u, v in pts]
            cs += [mistura(a, b, (1 - k) * 1.6)] * n
        vs.append(self.proj(cu, cv, off + boj * (1 if len(ks) < 3 else 1.5)))
        fs = [(i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for i in range(len(ks) - 1) for j in range(n)]
        u = (len(ks) - 1) * n
        fs += [(u + i, u + (i + 1) % n, u + n) for i in range(n)]
        self.add(vs, fs, cs + [b], [ZERO] * len(vs))

    def oval(self, u, v, ru, rv, cor, meio=None, off=.004, boj=.004, n=12, giro=0):
        g = math.radians(giro)
        ps = [(ru * math.cos(math.tau * i / n), rv * math.sin(math.tau * i / n)) for i in range(n)]
        self.cola([(u + x * math.cos(g) - y * math.sin(g), v + x * math.sin(g) + y * math.cos(g)) for x, y in ps], cor, meio, off, boj)

    def traco(self, pts, w, cor, off=.006, fecha=False):
        """Risco de ponta redonda."""
        P = [Vector(p) for p in pts]
        n, vs, a = len(P), [], rgb(cor)
        for i, p in enumerate(P):
            q0, q1 = (P[i - 1], P[(i + 1) % n]) if fecha else (P[max(i - 1, 0)], P[min(i + 1, n - 1)])
            t = (q1 - q0).normalized()
            s, k = Vector((-t.y, t.x)), 1 if fecha or 0 < i < n - 1 else .55
            for e, h in ((-1, .3), (0, 1), (1, .3)):
                q = p + s * w * e * k + t * (0 if fecha or e else (w * .5 if i == n - 1 else -w * .5 if i == 0 else 0))
                vs.append(self.proj(q.x, q.y, off * h))
        fs = []
        for i in range(n if fecha else n - 1):
            j = (i + 1) % n
            fs += [(i * 3 + e + 1, i * 3 + e, j * 3 + e, j * 3 + e + 1) for e in (0, 1)]
        self.add(vs, fs, [a] * len(vs), [ZERO] * len(vs))

    def olho(self, u, v, r, alto=1.3, off=.004, n=14):
        """Olhinho de botao: escuro, com reflexo grande em cima e pequeno embaixo."""
        self.oval(u, v, r, r * alto, PRETO, PRETO, off, r * .12, n)
        o = off + r * .12 + .003
        self.oval(u, v - r * .62 * alto, r * .55, r * .26, '#7a4c46', '#8d5a50', o, .001, 8)
        self.oval(u - r * .3, v + r * .42 * alto, r * .36, r * .4, '#ffffff', None, o + .001, .002, 8)
        self.oval(u + r * .36, v - r * .2, r * .15, r * .16, '#ffffff', None, o + .001, .001, 6)

    def bochechas(self, u, v, r, cor=BLUSH, off=.004):
        for s in (1, -1):
            self.oval(s * u, v, r, r * .72, cor, mix_hex(cor, '#ff7f7c', .5), off, .002, 10)

    # ----- pedra -----
    def placa(self, S, u0, u1, v0, v1, alto, cor, g=3, junta=.04, canto=.16):
        """Pedra almofadada sobre a superficie S(u, v) -> (ponto, normal)."""
        um, vm, du, dv = (u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2 * (1 - junta), (v1 - v0) / 2 * (1 - junta)
        base = tom(rgb(cor) if isinstance(cor, str) else cor, self.r.uniform(.93, 1.06))
        alto *= self.r.uniform(.88, 1.12)

        def pt(a, b, h, e=1):
            k = 1 - canto * a * a * b * b
            p, n = S(um + a * k * du * e, vm + b * k * dv * e)
            return p + n * h, n
        vs, cs = [], []
        for i in range(g + 1):
            for j in range(g + 1):
                a, b = 2 * i / g - 1, 2 * j / g - 1
                q = max(abs(a), abs(b))
                p, n = pt(a * .86, b * .86, alto * (1 - .22 * q ** 3))
                vs.append(p)
                cs.append(tom(base, (.86 + .2 * max(0, n.z)) * (1.05 if q > .9 else .98)))
        w = g + 1
        bor = [i * w for i in range(w)] + [g * w + j for j in range(1, w)] + [i * w + g for i in range(g - 1, -1, -1)] + [j for j in range(g - 1, 0, -1)]
        m = len(bor)
        for q in bor:
            p, n = pt(2 * (q // w) / g - 1, 2 * (q % w) / g - 1, -.012)
            vs.append(p)
            cs.append(tom(base, .62 + .1 * max(0, n.z)))
        fs = [(i * w + j, i * w + w + j, i * w + w + j + 1, i * w + j + 1) for i in range(g) for j in range(g)]
        fs += [(w * w + i, w * w + (i + 1) % m, bor[(i + 1) % m], bor[i]) for i in range(m)]
        f = fs[0]
        if (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]).dot(S(um, vm)[1]) < 0:
            fs = [q[::-1] for q in fs]
        self.add(vs, fs, cs, [ZERO] * len(vs))

    def folhona(self, base, d, nor, comp, larg, c0, c1, cai=.35, n=6, dobra=.25):
        """Folha grande, com nervura, dos dois lados."""
        base, d, nor = Vector(base), Vector(d).normalized(), Vector(nor).normalized()
        s = d.cross(nor).normalized()
        nor = s.cross(d)
        a, b = rgb(c0), rgb(c1)
        vs, cs = [], []
        for i in range(n + 1):
            t = i / n
            w = larg * math.sin(math.pi * (.08 + .92 * t) ** .8) ** .8 if i < n else 0
            p = base + d * comp * t - nor * comp * cai * t * t
            for e in (-1, -.5, 0, .5, 1):
                vs.append(p + s * w * e + nor * abs(e) * w * dobra)
                cs.append(tom(mistura(a, b, t * .6 + .4 * abs(e)), 1.12 if e == 0 else 1))
        fs = [(i * 5 + j, i * 5 + 5 + j, i * 5 + 6 + j, i * 5 + 1 + j) for i in range(n) for j in range(4)]
        if (vs[6] - vs[1]).cross(vs[7] - vs[1]).dot(nor) < 0:
            fs = [f[::-1] for f in fs]
        self.add(vs, fs, cs, [ZERO] * len(vs))
        self.add([v - nor * .006 for v in vs], [f[::-1] for f in fs], [tom(c, .72) for c in cs], [ZERO] * len(vs))


def mix_hex(a, b, t):
    return '#' + ''.join('%02x' % round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t) for i in (1, 3, 5))


def no(nome, m, pivo=(0, 0, 0), pai=None, chao=True):
    if chao:  # nada abaixo do chao
        m.v = [(x, y, max(0, z)) for x, y, z in m.v]
    return part(nome, [m.obj()], pivo, pai)


def simples(nome, m, chao=True):
    g = group(nome)
    no('body', m, pai=g, chao=chao)
    return g


# ---------- sinais originais (tracos de -1 a 1) ----------
def sinal(m, qual, e, cor=RUNA, w=.12, off=.006):
    L = {
        'caracol': [arco(0, 0, .95, -60, 460, 18, .12)],
        'sol': [arco(0, -.15, .42, 0, 330, 10), [(0, .5), (0, .95)], [(.62, .3), (.92, .62)], [(-.62, .3), (-.92, .62)]],
        'onda': [[(-.9 + .18 * i, .35 + .25 * math.sin(i * 1.26)) for i in range(11)], [(-.6 + .15 * i, -.4 + .22 * math.sin(i * 1.26)) for i in range(9)]],
        'broto': [[(0, -.9), (.03, -.3), (0, .15)], arco(.42, .12, .42, 180, 40, 6), arco(-.42, .32, .42, 0, 140, 6)],
        'lua': [arco(0, 0, .8, 60, 300, 12), [(.35, .05), (.5, .05)]],
        'pegada': [arco(0, -.35, .4, 0, 330, 9), [(-.62, .25), (-.66, .5)], [(0, .45), (0, .75)], [(.62, .25), (.66, .5)]],
    }[qual]
    for p in L:
        m.traco([(x * e, y * e) for x, y in p], w * e, cor, off)


SINAIS = ('caracol', 'sol', 'onda', 'broto', 'lua', 'pegada')


# ---------- cactos ----------
def espinhos(m, pts, r, gomos, zs, cor='#fff3d2', e=1.0, pula=None, ref=(1, 0, 0)):
    """Espinhos curtinhos nas cristas de um tubo quase reto. zs = posicoes 0..1; r(t) = raio."""
    P = [Vector(p) for p in pts]
    a0, b0 = P[0], P[-1]
    t = (b0 - a0).normalized()
    a = (Vector(ref) - t * Vector(ref).dot(t)).normalized()
    b = t.cross(a)
    for k, z in enumerate(zs):
        i = min(int(z * (len(P) - 1)), len(P) - 2)
        c = P[i].lerp(P[i + 1], z * (len(P) - 1) - i)
        for j in range(k % 2, gomos, 2):
            g = math.tau * j / gomos
            u = a * math.cos(g) + b * math.sin(g)
            q = c + u * r(z) * .985
            if pula and pula(q, u):
                continue
            s = t.cross(u) * .011 * e
            h = t * .011 * e
            m.peca([q - s - h, q + s - h, q + h * 1.2, q + (u + t * .25) * .042 * e], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], '#ead9a8', cor, solto=False, var=0)


def flor_cacto(m, p, eixo=(0, -.3, 1), e=.1, cor='#ff6f9c', cor2='#ffc3d2', n=7, camadas=2):
    p, eixo = Vector(p), Vector(eixo).normalized()
    m.flor(p, eixo, n, e, e * .42, cor2, cor, 22, 26, ('#f2a52e', '#fff0a0'), e * .3, e * .3, camadas=camadas, ponta=.45)
    m.flor(p - eixo * e * .04, eixo, n, e * .97, e * .4, tom_hex(cor, .7), tom_hex(cor, .85), 14, 22, None, giro=.3)  # por baixo


def cacto_tubo(m, pts, rs, gomos, zs=None, e=1.0, cor=CACTO, cor2=CACTO2, fundo=.12):
    m.tubao(pts, rs, cor, cor2, gomos=gomos, fundo=fundo)
    if zs:
        R = list(rs)
        espinhos(m, pts, lambda t: R[min(int(t * len(R)), len(R) - 1)], gomos, zs, e=e)


# ---------- monstrinhos ----------
def espinhudo():
    g = group('mob_cacto')
    m = Toy(3, .02)
    pts = [(0, 0, z) for z in (.215, .265, .33, .4, .47, .535)]
    rs = [.215, .256, .272, .262, .228, .178]
    liso = lambda q: 1 - max(0, min(1, (-Vector((q.x, q.y, 0)).normalized().y - .5) * 3.2))
    m.tubao(pts, rs, CACTO, CACTO2, gomos=11, fundo=.14, lisa=liso, ref=(0, 1, 0))
    m.alvo().quadro((0, 0, .255), (0, -1, -.05))
    m.oval(0, 0, .135, .1, mix_hex(CACTO2, '#eaf7ad', .45), '#eaf7b4', .012, .003, 20)  # barriguinha clara
    m.alvo()
    espinhos(m, pts, lambda t: rs[min(int(t * 6), 5)], 11, (.06, .34, .62, .95), pula=lambda q, u: u.y < -.3, ref=(0, 1, 0))
    m.quadro((0, 0, .425), (0, -1, .2))
    for s in (1, -1):
        m.olho(s * .092, .02, .04, 1.25)
        m.traco([(s * .13, .09), (s * .1, .112), (s * .07, .117)], .0085, '#2f6b43', .006)  # emburradinho de brincadeira
    m.bochechas(.16, -.045, .036)
    m.traco([(-.026, -.05), (-.013, -.04), (0, -.037), (.013, -.04), (.026, -.05)], .0075, PRETO, .007)  # biquinho
    b = no('body', m, (0, 0, .1), g)
    f = Toy(5, .03)
    f.gira([(.06, .6, .8), (.085, .665, 1), (.06, .69, 1.05)], 10, CACTO, CACTO2)
    flor_cacto(f, (0, -.005, .685), (0, -.3, 1), .165, '#ff6b9b', '#ffd0db', 7)
    no('head', f, (0, 0, .64), b)
    for s, l in ((1, 'L'), (-1, 'R')):
        a = Toy(7, .03)
        ps = [(s * .23, 0, .36), (s * .305, -.012, .355), (s * .342, -.018, .395), (s * .346, -.02, .44)]
        a.tubao(ps, [.05, .058, .062, .058], CACTO, CACTO2, gomos=6, fundo=.12, ref=(0, 1, 0))
        for d in ((.5, -.5, .75), (.9, -.2, .2), (-.3, -.7, .7)):
            q, u = Vector((s * .344, -.02, .44)), Vector((s * d[0], d[1], d[2])).normalized()
            t = u.orthogonal().normalized() * .01
            w = u.cross(t)
            p = q + u * .055
            a.peca([p - t - w, p + t - w, p + w, p + u * .038], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], '#ead9a8', '#fff3d2', solto=False, var=0)
        no('arm' + l, a, (s * .23, 0, .36), b)
        p = Toy(8, .03)
        x = s * .105
        p.tubao([(x, -.01, .055), (x, -.01, .15)], [.054, .058], CACTO, mix_hex(CACTO, CACTO2, .5), 10)
        p.tubao([(x, .02, .055), (x + s * .008, -.1, .057)], [.055, .063], '#c4603f', '#f08d62', 11)  # botinha
        p.tubao([(x + .055 * math.cos(t), -.008 + .057 * math.sin(t), .11) for t in (i * math.tau / 10 for i in range(11))], .014, '#ffe0a0', '#fff3d2', 6, pontas=(0, 0))
        no('leg' + l, p, (x, 0, .13), g)


def cascudo():
    g = group('mob_besouro')
    m = Toy(11, .02)
    C, R = Vector((0, .02, .31)), Vector((.29, .3, .265))
    m.bola((0, 0, .27), (.262, .272, .215), '#f3d9a8', '#fff3d6', 18, 10)  # corpinho claro
    # casco: calota com beirada e risco no meio
    N, K = 24, 6
    vs, cs = [], []
    c0, c1, c2 = rgb('#c97a17'), rgb('#f2ae2e'), rgb('#ffe27c')
    lim = lambda a: 1.72 + .1 * math.cos(a) * 1 - .22 * max(0, math.sin(-a)) ** 2  # abre na frente para o rosto
    ord_ = [i / K for i in range(K + 1)] + [1.05, 1.03, .94]
    fora = [1] * (K + 1) + [1.05, 1.0, .9]
    fora[K] = 1.04
    for j, t in enumerate(ord_):
        for i in range(N):
            a = math.tau * i / N
            p = lim(a) * t
            d = Vector((math.sin(p) * math.cos(a), math.sin(p) * math.sin(a), math.cos(p)))
            risco = math.exp(-(d.x * 11) ** 2) * (1 if d.y > -.62 else 0) * max(0, d.z + .25)
            k = fora[j] * (1 - .045 * min(1, risco))
            vs.append(C + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * k)
            h = (d.z + .5) / 1.5
            c = mistura(c0, c1, h * 2) if h < .5 else mistura(c1, c2, h * 2 - 1)
            c = mistura(c, rgb('#8f4f16'), min(1, risco) * .75)
            if j >= K:
                c = rgb('#ffe9a6') if j < K + 2 else rgb('#a8631c')
            cs.append(c)
    fs = [(j * N + i, j * N + (i + 1) % N, j * N + N + (i + 1) % N, j * N + N + i) for j in range(len(ord_) - 1) for i in range(N)]
    m.add(vs, fs, cs, [ZERO] * len(vs))
    if sum((vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]).dot(vs[f[0]] - C) for f in fs[N:3 * N]) < 0:
        m.f[-len(fs):] = [f[::-1] for f in m.f[-len(fs):]]
    m.alvo()
    for d, r in (((.5, -.42, .72), .05), ((.72, .25, .6), .058), ((.36, .52, .78), .045)):  # pintas de botao
        for s in (1, -1):
            q = Vector((s * d[0], d[1], d[2]))
            m.quadro(C, q)
            m.oval(0, 0, r, r, '#fff0b8', '#fffbe2', .003, .006, 10)
    # carinha de susto na barriga (aparece quando ele vira; o "alto" dela e' o lado da frente)
    m.alvo().quadro((0, -.015, .25), (0, -.3, -.95), (0, -.95, .3))
    m.oval(0, -.01, .175, .155, '#fff3d6', '#fffaf0', .004, .002, 18)
    for s in (1, -1):
        m.oval(s * .066, .035, .05, .056, '#ffffff', '#ffffff', .006, .004, 11)
        m.oval(s * .06, .036, .02, .024, PRETO, None, .013, .002, 10)
        m.oval(s * .054, .046, .007, .008, '#ffffff', None, .017, .001, 6)
        m.traco([(s * .1, .112), (s * .066, .122), (s * .036, .114)], .007, '#a8703c', .007)
    m.oval(0, -.052, .02, .027, '#7a3b3b', '#c25a58', .006, .002, 10)
    m.bochechas(.115, -.03, .026)
    b = no('body', m, (0, 0, .28), g)
    # rostinho: mascara de chocolate, olhos grandes e chifrinho de brinquedo
    h = Toy(13, .02)
    h.bola((0, -.215, .245), (.172, .11, .135), '#7a4a38', '#a56a4c', 16, 10)
    h.alvo().quadro((0, -.2, .25), (0, -1, .3))
    h.oval(0, -.028, .118, .068, '#ffe2bd', '#fff0d6', .009, .003, 18)
    for s in (1, -1):
        h.oval(s * .068, .034, .045, .052, '#ffffff', '#fffdf6', .007, .005, 12)
    h.alvo()
    for s in (1, -1):
        h.olho(s * .062, .03, .028, 1.25, .004, 12)
        h.oval(s * .108, -.032, .021, .015, BLUSH, None, .005, .001, 8)
    h.traco([(-.03, -.036), (-.014, -.047), (0, -.043), (.014, -.047), (.03, -.036)], .006, PRETO, .007)
    h.tubao([(0, -.245, .355), (0, -.3, .42), (0, -.312, .475), (0, -.29, .515)], [.046, .036, .026, .017], '#f0c27a', '#fff6dc', 10)
    for z, y, r in ((.4, -.283, .042), (.445, -.309, .034)):
        h.bola((0, y, z), (r, r, .009), '#e2a64f', None, 12, 4)
    for s in (1, -1):
        h.tubao([(s * .09, -.2, .35), (s * .125, -.235, .415), (s * .165, -.265, .435)], [.009, .008, .008], '#7a4a38', None, 5)
        h.bola((s * .175, -.27, .437), .022, '#e88a2c', '#ffc46a', 8, 6)
    no('head', h, (0, -.15, .26), b)
    for s, l in ((1, 'L'), (-1, 'R')):
        p = Toy(17, .02)
        for y in (-.135, .02, .165):
            p.tubao([(s * .15, y, .12), (s * .2, y * 1.12, .07), (s * .212, y * 1.18 - .012, .04)], [.034, .037, .04], '#6d4031', '#94593f', 6)
        no('leg' + l, p, (s * .15, 0, .12), b)


def sopro():
    g = group('mob_brisa')
    cor0, cor1 = '#dd8a68', '#fff0d6'
    # miolo do redemoinho (quase todo coberto pelas faixas que giram)
    m = Toy(19, .02)
    m.gira([(0, .035), (.03, .05), (.05, .12), (.085, .22), (.145, .33), (.21, .42), (.23, .47), (.1, .5)], 14, '#a9674e', '#d08f6e', tampa=False)
    b = no('body', m, (0, 0, .4), g)
    w = Toy(20, .02)
    # faixa em caracol: engorda para cima
    vs, voltas, n = [], 4.2, 62
    ps, rs = [], []
    for i in range(n + 1):
        t = i / n
        a = -math.tau * voltas * t
        r = .022 + .25 * t ** 1.35
        ps.append((r * math.cos(a), r * math.sin(a), .05 + .41 * t ** .82))
        rs.append(.02 + .042 * t)
    k0 = len(w.v)
    w.tubao(ps, rs, cor0, cor1, 6, var=0)
    w.pinta(k0, lambda p, c: mistura(c, rgb('#e07f63'), .72 * (.5 + .5 * math.cos(2 * math.atan2(p.y, p.x)))))  # listra que aparece girando
    for i in range(6):  # poeirinha
        a = i * 1.05
        w.bola((.09 * math.cos(a), .09 * math.sin(a), .045 + .012 * (i % 2)), .022 + .008 * (i % 3), '#e9b993', '#fff0d2', 6, 4)
    no('giro', w, (0, 0, .4), b)
    h = Toy(21, .02)
    h.bola((0, 0, .6), (.23, .218, .17), '#eea98a', '#fff8e8', 19, 11)
    # topete em caracol, de chantili
    h.tubao([(0, .05, .71), (.03, .045, .765), (0, .02, .805), (-.045, .01, .82), (-.075, .005, .797), (-.064, 0, .77)], [.108, .08, .055, .04, .029, .018], '#f3bf9c', '#fffdf6', 11)
    for s in (1, -1):  # nuvenzinhas dos lados
        h.bola((s * .2, .04, .545), (.07, .066, .06), '#eec49e', '#fff3dc', 10, 7)
        h.bola((s * .13, .14, .53), (.085, .076, .06), '#e6b591', '#fde5c6', 9, 6)
    h.alvo().quadro((0, 0, .612), (0, -1, .3))
    for s in (1, -1):
        h.olho(s * .078, .02, .039, 1.3)
        h.traco([(s * .112, .094), (s * .082, .108), (s * .052, .102)], .0075, '#a4694c', .006)
    h.bochechas(.137, -.04, .032)
    h.cola([(-.032, -.043), (-.02, -.064), (0, -.072), (.02, -.064), (.032, -.043), (0, -.049)], '#8a3f44', '#c8595c', .005, .002)  # risinho aberto
    h.oval(0, -.063, .013, .006, '#ff9d95', None, .009, .001, 7)
    no('head', h, (0, 0, .46), b)
    for s, l in ((1, 'L'), (-1, 'R')):
        a = Toy(22, .02)
        a.bola((s * .33, -.08, .5), (.05, .048, .045), '#efc39c', '#fff6e2', 10, 7)
        a.bola((s * .3, -.06, .525), (.034, .034, .03), '#efc39c', '#fff6e2', 8, 5)
        no('arm' + l, a, (s * .27, -.02, .46), b)
    f = Toy(23, .04)
    for i, (a, z, r, c0, c1) in enumerate(((20, .3, .31, '#4f9a45', '#b0e070'), (150, .2, .24, '#d9772e', '#ffc25a'), (265, .3, .33, '#4f9a45', '#a4dc66'), (325, .14, .16, '#d9772e', '#ffd070'))):
        t = math.radians(a)
        o = Vector((math.cos(t), math.sin(t), 0))
        d = UP.cross(o) + UP * .25
        f.folhona(o * r + UP * z, d, (o * .55 + UP).normalized(), .13, .036, c0, c1, .2, 4)
    # lencinho turquesa de bolinhas
    vs, cs, n = [], [], 9
    for i in range(n + 1):
        t = i / n
        a = math.radians(70 + 78 * t)
        for e in range(4):
            q = e / 3
            r = .325 + .02 * math.sin(t * 9 + q)
            vs.append(Vector((r * math.cos(a), r * math.sin(a), .33 + .018 * math.sin(t * 8) + (q - .5) * (.13 * (1 - t) + .012))))
            cs.append(tom(rgb('#25b3ab'), .85 + .3 * q if (i + e) % 3 else 1.5))
    fs = [(i * 4 + e, i * 4 + 4 + e, i * 4 + 5 + e, i * 4 + 1 + e) for i in range(n) for e in range(3)]
    f.add(vs, fs, cs, [ZERO] * len(vs))
    f.add([v * .985 for v in vs], [q[::-1] for q in fs], [tom(c, .8) for c in cs], [ZERO] * len(vs))
    f.bola((.325 * math.cos(math.radians(68)), .325 * math.sin(math.radians(68)), .33), .026, '#25b3ab', '#6fe6da', 8, 6)
    no('folhas', f, (0, 0, .4), b)


# ----- Tatuzao -----
PELE, PELE2 = '#d99b76', '#ffd9b0'
CASCO = ('#c7a296', '#dbbba8', '#b08e88', '#ead0b8', '#cbb0a6')
MUSGO = ('#4f9440', '#b2df70')


def domo(y0, y1, rx, rz, zc, p=2.4):
    """Superficie do casco: u = -1..1 de um lado ao outro, v = 0..1 da frente para tras."""
    def P(u, v):
        f = max(0, 1 - abs(2 * v - 1) ** p) ** .5
        a = u * math.radians(112)
        return Vector((rx * f * math.sin(a), y0 + (y1 - y0) * v, zc + rz * f * math.cos(a)))

    def S(u, v):
        v = max(.012, min(.988, v))
        n = (P(u + .01, v) - P(u - .01, v)).cross(P(u, v + .006) - P(u, v - .006))
        q = P(u, v)
        n = n.normalized()
        return q, n if n.dot(q - Vector((0, (y0 + y1) / 2, zc - .1))) > 0 else -n
    return S


def casca(m, S, faixas, larg, alto, cores, g=3, fundo='#7d5f57'):
    """Placas de pedra em fiadas, com um forro escuro por baixo. Devolve os centros (u, v)."""
    nu, nv, cs = 14, 10, []
    vs = [S(-1.04 + 2.08 * i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    m.add([p - n * .012 for p, n in vs], [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)],
          [tom(rgb(fundo), .8 + .25 * max(0, n.z)) for p, n in vs], [ZERO] * len(vs))
    if sum((Vector(m.v[f[1]]) - Vector(m.v[f[0]])).cross(Vector(m.v[f[2]]) - Vector(m.v[f[0]])).z for f in m.f[-nu * nv:]) < 0:
        m.f[-nu * nv:] = [f[::-1] for f in m.f[-nu * nv:]]
    for v0, v1 in zip(faixas, faixas[1:]):
        p = [S(-1 + i / 4, (v0 + v1) / 2)[0] for i in range(9)]
        n = max(3, round(sum((b - a).length for a, b in zip(p, p[1:])) / larg))
        for i in range(n):
            cs.append((-1 + (2 * i + 1) / n, (v0 + v1) / 2))
            m.placa(S, -1 + 2 * i / n, -1 + 2 * (i + 1) / n, v0, v1, alto, m.r.choice(cores), g)
    return cs


def cabeca_tatu(m, cor=PELE, cor2=PELE2, nariz='#c25a5e', dentro='#ff9f98', folha=True, rosto=True):
    """Cabeca do Tatuzao em volta de (0, -.98, .74): focinho comprido, orelhonas e folha de touquinha."""
    m.bola((0, -.97, .74), (.4, .36, .335), cor, cor2, 22, 12)
    m.tubao([(0, -1.13, .65), (0, -1.24, .625), (0, -1.33, .615)], [.25, .225, .19], cor, cor2, 16, chato=.88)
    m.bola((0, -1.505, .665), (.092, .06, .068), nariz, mix_hex(nariz, '#ffffff', .35), 12, 8)
    for s in (1, -1):
        M = girar((s * .3, -.86, .95), -14, s * 36, s * -10) @ Matrix.Diagonal((1.3, 1.3, 1.15, 1))
        m.gira([(0, -.06), (.07, -.02), (.115, .08), (.12, .16), (.085, .25), (0, .3)], 12, cor, cor2, M=M @ Matrix.Diagonal((1, .38, 1, 1)))
        m.gira([(0, -.0), (.05, .03), (.08, .1), (.082, .16), (.055, .22), (0, .25)], 10, dentro, mix_hex(dentro, '#ffffff', .3), M=M @ Matrix.Translation((0, -.03, 0)) @ Matrix.Diagonal((1, .3, 1, 1)))
    if rosto:
        m.alvo().quadro((0, -.97, .74), (0, -1, .42))
        for s in (1, -1):
            m.olho(s * .235, .05, .058, 1.2)
            m.traco([(s * .305, .138), (s * .25, .166), (s * .195, .164)], .013, '#96604a', .009)
        m.bochechas(.318, -.07, .052)
        m.quadro((0, -1.33, .57), (0, -1, -.05))
        m.traco([(-.1, .02), (-.055, -.018), (0, -.002), (.055, -.018), (.1, .02)], .0105, '#7a3f3a', .008)
    if folha:
        for a, c, l, z in ((-1.62, .33, .17, 1.08), (.3, .35, .14, 1.08), (2.75, .33, .14, 1.075)):
            m.folhona((0, -.86, z), (math.cos(a), math.sin(a), .3), UP, c, l, '#4d9a43', '#b4e472', .55, 6)
        flor_cacto(m, (0, -.86, z + .02), (0, -.4, 1), .12, '#ffb12e', '#fff0a8', 6, 1)


def pata(m, x, y, h, r, cor=PELE, cor2=PELE2, unha='#fff0d2', g=1):
    m.tubao([(x, y, h), (x, y - .01, r * .75)], [r * .92, r], cor2, None, 12, var=0)
    m.tubao([(x, y + .02, r * .52), (x, y - r * .75, r * .5)], [r * .86, r * .8], cor, cor2, 12)
    for i in (-1, 0, 1):
        m.bola((x + i * r * .5, y - r * 1.42 + abs(i) * r * .12, r * .26), (r * .2, r * .26, r * .22), unha, '#fffaf0', 7, 5)


def verde(m, S, pts, e=1.0):
    """Musgo em manchas sobre a pedra: almofadinhas e folhinhas."""
    for u, v, r in pts:
        p, n = S(u, v)
        t = n.orthogonal().normalized()
        w = n.cross(t)
        M = Matrix((t, w, n)).transposed().to_4x4()
        M.translation = p + n * .03 * e
        for i in range(4):
            a = i * 2.4
            d = r * .55 * (i > 0)
            m.gira([(r * .62, -.03), (r * .5, .02), (r * .25, .045), (0, .052)], 7, MUSGO[0], '#8fc957', M=M @ Matrix.Translation((d * math.cos(a), d * math.sin(a), 0)) @ Matrix.Diagonal((1, 1, e, 1)), tampa=False)
        m.musgo(p + n * .06 * e, 9, r * 1.05, n, 1.5 * e)


def tatuzao():
    g = group('mob_guardiao')
    m = Toy(31, .04)
    S = domo(-.74, 1.0, .82, .74, .74)
    m.bola((0, .1, .46), (.62, .76, .36), PELE, PELE2, 16, 8)               # barriga
    cs = casca(m, S, [.0, .15, .28, .42, .56, .7, .84, 1.0], .36, .052, CASCO)
    m.alvo()
    verde(m, S, ((-.3, .28, .17), (.1, .62, .2), (.46, .42, .13), (-.5, .7, .14)))
    p, n = S(.12, .6)
    for dx, dy, c in ((.05, -.06, '#ffd257'), (-.09, .02, '#ff9ec2'), (.03, .1, '#fffaf0')):
        m.florzinha(p + Vector((dx, dy, .13)), c, .075, (dx * 3, -.5, .9))
    b = no('body', m, (0, .1, .7), g)
    r = Toy(32, 0)
    r.bvh = m.bvh
    for (u, v), q, e in (((-.02, .35), 'caracol', .12), ((.34, .21), 'sol', .1), ((-.42, .49), 'onda', .1), ((.36, .63), 'broto', .11), ((-.6, .35), 'lua', .095), ((.7, .35), 'pegada', .095), ((-.2, .77), 'sol', .095), ((-.36, .08), 'broto', .1)):
        u, v = min(cs, key=lambda c: (c[0] - u) ** 2 + (c[1] - v) ** 2)  # no meio da placa mais perto
        p, n = S(u, v)
        r.quadro(p, n, (0, 1, .4))
        sinal(r, q, e, RUNA2, .15, .012)
    no('runas', r, (0, .1, .7), b)
    h = Toy(33, .02)
    h.tubao([(0, -.6, .68), (0, -.85, .72)], [.28, .28], PELE, PELE2, 14)
    cabeca_tatu(h)
    H = no('head', h, (0, -.7, .74), b)
    f = Toy(34, 0)
    f.alvo(h).quadro((0, -.97, .74), (0, -1, .42))
    for s in (1, -1):  # palpebras fechadas
        f.oval(s * .235, .045, .082, .092, mix_hex(PELE, PELE2, .7), mix_hex(PELE, PELE2, .8), .006, .013, 16)
        f.traco([(s * .235 - .06, .04), (s * .235 - .03, .014), (s * .235, .005), (s * .235 + .03, .014), (s * .235 + .06, .04)], .011, PRETO, .026)
    no('palpebras', f, (0, -1.2, .86), H)
    t = Toy(35, .04)
    t.tubao([(0, .86, .5), (0, 1.05, .4), (.02, 1.2, .26), (.08, 1.33, .15), (.17, 1.43, .1)], [.19, .16, .125, .095, .06], PELE, PELE2, 10)
    for y, z, q, a in ((.98, .47, .2, 28), (1.13, .335, .165, 40), (1.27, .215, .13, 42)):
        t.gira([(.1, -.06), (1.0, -.05, .8), (1.08, 0, 1.05), (.98, .05), (.1, .06)], 10, t.r.choice(CASCO), CASCO[3], M=girar((.01, y, z), 90 - a) @ Matrix.Diagonal((q, q, 1, 1)))
    no('tail', t, (0, .9, .5), b)
    for s, l in ((1, 'L'), (-1, 'R')):
        a = Toy(36, .02)
        pata(a, s * .47, -.42, .42, .235)
        no('arm' + l, a, (s * .5, -.38, .46), b)
        a = Toy(37, .02)
        pata(a, s * .47, .6, .42, .225)
        no('leg' + l, a, (s * .5, .6, .46), g)

    # enrolado
    g = group('mob_guardiao_bola')
    m = Toy(41, .04)
    c, R = Vector((0, 0, .78)), .73

    def E(u, v):  # u = volta em torno do eixo X, v = -1..1 de um lado ao outro
        a, q = u * math.tau, v * 1.12
        d = Vector((math.sin(q), math.cos(q) * math.cos(a), math.cos(q) * math.sin(a)))
        return c + d * R, d
    m.bola(c, .715, '#7d5f57', '#94756a', 24, 14)
    for k in range(5):
        n = (8, 11, 12, 11, 8)[k]
        for i in range(n):
            m.placa(E, (i + .5 * (k % 2)) / n, (i + 1 + .5 * (k % 2)) / n, -1 + .4 * k, -.6 + .4 * k, .052, m.r.choice(CASCO))
    for s in (1, -1):  # bochecha macia de cada lado, com a orelha dobrada
        m.bola(c + Vector((s * .66, 0, 0)), (.1, .27, .27), PELE, PELE2, 16, 8)
        m.bola(c + Vector((s * .75, .02, .03)), (.03, .12, .15), '#f08f88', '#ffb6ab', 12, 7)
    m.alvo()
    for u, v, q in ((.25, -.1, .15), (.6, .3, .13), (.9, -.45, .11)):
        verde(m, E, ((u, v, q),))
    b = no('body', m, c, g)
    r = Toy(42, 0)
    r.bvh = m.bvh
    for i, (u, v) in enumerate(((.375, 0), (.04, 0), (.71, 0), (.46, .42), (.13, -.42), (.8, .4), (.2, .4), (.55, -.42))):
        p, n = E(u, v)
        r.quadro(p, n, UP if abs(n.z) < .8 else Y)
        sinal(r, SINAIS[i % 6], .1, RUNA2, .15, .012)
    no('runas', r, c, b)


# ---------- espada, escudo e miudezas ----------
def espada():
    m = Toy(51, .03)
    lam = [(-.036, -.1), (-.041, -.3), (-.046, -.44), (-.036, -.505), (0, -.55), (.036, -.505), (.046, -.44), (.041, -.3), (.036, -.1)]
    m.recorte(lam, -.012, .012, DOURADO, '#ffe48f', .006, verso=True)
    dentro = [(x * .6, z * .95 - .004) for x, z in lam]
    m.recorte(dentro, -.021, .021, '#d9a464', '#f6d6a2', .007, verso=True)
    for s in (-1, 1):  # veio
        m.bloco((0, s * .0205, -.29), (.007, .004, .3), '#b97f45', None, .002)
    # guarda de folhinhas, punho enrolado e botao turquesa
    m.tubao([(-.098, 0, -.062), (-.055, 0, -.082), (0, 0, -.086), (.055, 0, -.082), (.098, 0, -.062)], [.017, .02, .024, .02, .017], DOURADO, DOURADO2, 10, ref=(0, 1, 0))
    for s in (1, -1):
        m.bola((s * .108, 0, -.058), .021, TURQ, TURQ2, 10, 7)
    m.tubao([(0, 0, -.075), (0, 0, .048)], [.0165, .0165], '#8f4a33', '#b8644a', 10)
    for i in range(5):
        m.gira([(.0165, -.007, .8), (.0215, 0, 1.1), (.0165, .007, .9)], 10, '#a3543b', '#d98062', (0, 0, -.052 + i * .023), tampa=False)
    m.bola((0, 0, .062), (.027, .027, .024), DOURADO, DOURADO2, 12, 8)
    m.prego((0, -.012, -.086), (0, -1, 0), .017, TURQ2, 1.1, 8)
    m.prego((0, .012, -.086), (0, 1, 0), .017, TURQ2, 1.1, 8)
    simples('espada', m, False)


def escudo():
    m = Toy(53, .06)
    F = girar((0, 0, 0), 90)  # eixo Z do torno -> -Y
    for i in range(5):  # tabuas
        x0, x1 = -.158 + i * .0632, -.158 + (i + 1) * .0632
        q = [(x, z) for x, z in ((x1 - .002, -(max(0, .16 ** 2 - x1 * x1)) ** .5), (x1 - .002, max(0, .16 ** 2 - x1 * x1) ** .5), (x0 + .002, max(0, .16 ** 2 - x0 * x0) ** .5), (x0 + .002, -(max(0, .16 ** 2 - x0 * x0)) ** .5))]
        m.recorte(q, -.034, -.006, ('#c98549', '#dba061', '#d2925a', '#e2ab6e', '#c98549')[i], None, .005)
    m.gira([(.17, .012, .6), (.0, .012, .6)], 24, '#8a5230', M=F, tampa=False)
    m.gira([(.15, .002, .7), (.183, .008, .85), (.186, .03, 1.05), (.176, .046, 1.15), (.158, .046, 1.1), (.15, .032, .8)], 28, DOURADO, None, M=F, tampa=False, var=0)
    m.gira([(.16, .004), (.0, .004)], 24, '#a36a3c', M=girar((0, 0, 0), 90) @ Matrix.Diagonal((1, 1, -1, 1)), tampa=False)
    for i in range(8):
        a = math.tau * (i + .5) / 8
        m.prego((.169 * math.cos(a), -.046, .169 * math.sin(a)), (0, -1, 0), .011, '#fff0b0', .8, 7)
    # folha em relevo
    meia = [(0, -.098), (.03, -.082), (.068, -.035), (.072, .012), (.05, .058), (.02, .09), (0, .108)]
    m.recorte(espelha_xz(meia), -.05, -.03, '#2f9d6a', '#8fe08a', .014)
    m.varre([(0, -.05, -.115), (.003, -.054, -.03), (0, -.05, .085)], redondo(.007, 6), '#d9f7a8', '#f4ffd0', ch=0)
    for z, w in ((-.045, .042), (-.005, .044), (.035, .03)):
        for s in (1, -1):
            m.varre([(0, -.052, z), (s * w, -.049, z + .03)], redondo(.0045, 5), '#d9f7a8', '#f4ffd0', ch=0)
    # alca atras
    m.varre([(-.05, .0, -.0), (-.045, .022, 0), (.045, .022, 0), (.05, 0, 0)], ret(.05, .008, .003), '#8f4a33', '#b8644a', ref=(0, 0, 1), ch=0)
    simples('escudo', m, False)


def espelha_xz(meia):
    """Contorno simetrico: meia do lado +X, de baixo para cima."""
    return meia + [(-x, z) for x, z in reversed(meia) if abs(x) > 1e-6]


def almofadado(m, contorno, y, cor, top, passos=((1, 0), (.93, .5), (.7, .86), (.35, 1)), var=0):
    """Forma fofa: contorno (x,z) inflado para a frente e para tras."""
    n = len(contorno)
    cx, cz = sum(p[0] for p in contorno) / n, sum(p[1] for p in contorno) / n
    ord_ = [(k, -h * y) for k, h in reversed(passos)] + [(k, h * y) for k, h in passos[1:]]
    vs = [(cx + (x - cx) * k, h, cz + (z - cz) * k) for k, h in ord_ for x, z in contorno]
    fs = [(i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for i in range(len(ord_) - 1) for j in range(n)]
    fs += [tuple(range(n))[::-1], tuple(range(len(vs) - n, len(vs)))]
    m.peca(vs, fs, cor, top, solto=False, var=var)


def miudezas():
    m = Toy(55, 0)  # bolinha de areia
    k = 0
    m.bola((0, 0, 0), .125, '#d99a5e', '#ffe6ae', 14, 10)
    pts = [(.121 * math.sin(t * math.pi) * math.cos(t * 17), .121 * math.sin(t * math.pi) * math.sin(t * 17), -.121 * math.cos(t * math.pi)) for t in (.05 + .9 * i / 46 for i in range(47))]
    m.tubao(pts, [.004 + .014 * math.sin(math.pi * i / 46) for i in range(47)], '#ffdf9c', '#fffdf0', 4, var=0)
    simples('bolinha', m, False)

    m = Toy(56, 0)
    almofadado(m, coracao(0, .143, .132, 7), .066, '#f5486a', '#ffa0a8')
    m.alvo().quadro((0, 0, .15), (0, -1, 0))
    m.oval(-.062, .055, .021, .032, '#ffe4e6', '#ffffff', .003, .002, 9, 35)
    m.oval(-.09, .008, .01, .014, '#ffe4e6', None, .003, .001, 7)
    simples('coracao', m)

    m = Toy(57, 0)  # ambar com uma folhinha dentro do desenho
    m.gira([(0, 0, .72), (.052, .045, .8), (.098, .115, .95), (.085, .155, 1.1), (.056, .19, 1.25)], 8, '#f08a1c', '#ffd873')
    m.alvo().quadro((0, 0, .1), (0, -1, -.0))
    m.oval(-.03, .035, .014, .026, '#fff6cf', None, .003, .002, 7, 20)
    simples('gema', m)

    m = Toy(58, 0)
    pt = []
    for i in range(5):
        a = math.radians(90 + 72 * i)
        for d, r in ((-36, .042), (-9, .078), (0, .084), (9, .078)):
            pt.append((r * math.cos(a + math.radians(d)), r * math.sin(a + math.radians(d))))
    almofadado(m, pt, .028, '#ffc93a', '#fffbc4', ((1, 0), (.78, .7), (.3, 1)))
    simples('estrelinha', m, False)

    m = Toy(59, .02)  # trouxinha
    m.gira([(.1, 0, .7), (.172, .07, .92), (.15, .16, 1), (.05, .23, .8), (.105, .3, 1.15), (.0, .25, .7)], 14, '#1f9d98', '#7fe6d8', onda=lambda a, z: 1 + .03 * math.cos(7 * a) * (z > .15))
    m.alvo()
    for a, z in ((-1.95, .12), (-1.3, .07), (-.7, .13), (-2.65, .08), (.3, .08)):
        m.quadro((0, 0, z), (math.cos(a), math.sin(a), .25))
        m.cola([(.024 * math.cos(math.tau * i / 6), .024 * math.sin(math.tau * i / 6)) for i in range(6)], '#fff6dc', None, .004, .002)
    for s in (1, -1):  # laco
        m.bola((s * .055, -.066, .238), (.045, .018, .03), '#e2604e', '#ff9a80', 7, 4)
    simples('presente', m)


# ---------- portal ----------
def cunha(m, cz, r0, r1, a0, a1, y0, y1, cor, top=None, ch=.028, folga=.012, n=3):
    """Pedra de arco no plano XZ."""
    g0, g1 = folga / r1, folga / r0
    pts = [(r1 * math.cos(a0 + g0 + (a1 - a0 - 2 * g0) * i / n), cz + r1 * math.sin(a0 + g0 + (a1 - a0 - 2 * g0) * i / n)) for i in range(n + 1)]
    pts += [(r0 * math.cos(a1 - g1 - (a1 - a0 - 2 * g1) * i / n), cz + r0 * math.sin(a1 - g1 - (a1 - a0 - 2 * g1) * i / n)) for i in range(n + 1)]
    m.recorte(pts, y0, y1, cor, top, ch, verso=True)


def portal():
    g = group('portal')
    m = Toy(61, .05)
    r, cz = m.r, 1.2
    # laje em dois degraus, pedra por pedra
    m.bloco((0, 0, .03), (2.86, 1.84, .06), '#8f7468')
    for j, (y, d) in enumerate(((-.66, .56), (-.06, .6), (.58, .62))):
        xs = ((-1.48, -.72, .1, .8, 1.48), (-1.48, -.4, .5, 1.48), (-1.48, -.8, .0, .75, 1.48))[j]
        for a, b in zip(xs, xs[1:]):
            m.bloco(((a + b) / 2, y, .045), (b - a - .02, d - .02, .09), tom_hex(r.choice(ROSA), .88), r.choice(ROSA), .03)
    for a, b in ((-1.12, -.42), (-.42, .3), (.3, 1.12)):
        m.bloco(((a + b) / 2, -.02, .1), (b - a - .015, 1.0, .1), tom_hex(ROSA[1], .92), r.choice(('#f1d6bf', '#ecccb4')), .03)
    # anel
    n = 14
    for i in range(n):
        a = math.tau * (i + .5) / n
        c = r.choice(ROSA)
        k = r.uniform(-.018, .018)
        cunha(m, cz, .8, 1.165 + k, a, a + math.tau / n, -.25 + k, .25, tom_hex(c, .9), tom_hex(c, 1.05))
    # aro liso por dentro das pedras: fecha as frestas e emoldura a luz
    F = girar((0, 0, cz), 90)
    m.gira([(.86, -.215, .7), (.79, -.2, .9), (.765, -.1), (.765, .1), (.79, .2, 1.1), (.86, .215, .8)], 32, '#c99b3a', '#ffe08a', M=F, tampa=False, var=0)
    m.gira([(1.09, -.21, .6), (1.09, .21, .6)], 20, '#8f7468', M=F, tampa=False, var=0)
    # contrafortes com lanterna de pedra
    for s in (1, -1):
        z = .09
        for w, h, d in ((.46, .3, .62), (.4, .27, .56), (.42, .25, .58), (.37, .24, .52)):
            c = r.choice(ROSA)
            m.bloco((s * 1.2, .02, z + h / 2), (w, d, h - .012), tom_hex(c, .88), c, .035, (0, 0, r.uniform(-2.5, 2.5)))
            z += h
        m.bloco((s * 1.2, .02, z + .04), (.48, .62, .08), '#e3bba2', '#f6dec8', .028)
        m.gira([(.13, 0, .8), (.17, .05), (.2, .12, 1.05), (.18, .13, .8), (.05, .11, .6)], 14, '#cfa08a', '#f3d6be', (s * 1.2, -.02, z + .08))
    # coroa: pedra-chave com sol e folhas
    m.recorte([(-.2, 2.2), (.2, 2.2), (.29, 2.56), (.16, 2.63), (-.16, 2.63), (-.29, 2.56)], -.31, .29, '#e0b59d', '#f6dcc6', .04, verso=True)
    F2 = girar((0, 0, 2.42), 90)
    m.gira([(.165, .28, .75), (.165, .325), (.15, .345, 1.1), (.135, .335, .9)], 24, DOURADO, None, M=F2, var=0, tampa=False)
    m.gira([(.138, .33), (.0, .335)], 24, TURQ, M=F2, var=0, tampa=False)
    raio = [(.118 if i % 2 else .078) for i in range(20)]  # sol em relevo
    m.recorte([(raio[i] * math.cos(math.tau * i / 20), 2.42 + raio[i] * math.sin(math.tau * i / 20)) for i in range(20)], -.352, -.325, '#f2b63c', '#ffe48f', .006)
    m.bola((0, -.35, 2.42), (.056, .022, .056), '#ffd257', '#fff3b0', 10, 5)
    # verso da pedra-chave: medalhao liso com um sol menor (a camera da' a volta inteira)
    m.gira([(.15, .27, .75), (.15, .31), (.125, .325, 1.1), (0, .315, .9)], 16, DOURADO, None, M=girar((0, 0, 2.42), -90), var=0, tampa=False)
    raio = [(.1 if i % 2 else .062) for i in range(16)]
    m.recorte([(raio[i] * math.cos(math.tau * i / 16), raio[i] * math.sin(math.tau * i / 16)) for i in range(16)], -.34, -.31, '#f2b63c', '#ffe48f', .006, Matrix.Translation((0, 0, 2.42)) @ Matrix.Rotation(math.pi, 4, 'Z'), fundo=False)
    m.bloco((0, -.01, 2.66), (.46, .66, .07), '#e3bba2', '#f8e2cc', .025)
    m.gira([(.1, 2.69, .8), (.085, 2.72), (.1, 2.75, 1.05), (.075, 2.8, 1.05), (0, 2.82, 1.05)], 14, ROSA[2], ROSA[3])
    m.alvo()
    # heras: sobem pela esquerda, coroam o alto e caem um pouco do outro lado
    k0 = len(m.v)
    lobos = [(-1.12, -.24, .26, .15, .13, .15), (-1.25, -.25, .45, .1, .1, .12), (-1.12, -.24, .62, .1, .1, .12), (-1.3, -.2, .8, .08, .1, .13)]
    for i in range(13):  # rama que acompanha a borda de fora do anel
        t = math.radians(172 - 6.4 * i)
        q = (.1, .085, .115, .08)[i % 4]
        lobos.append(((1.13 + .03 * (i % 2)) * math.cos(t), -.2 - .02 * (i % 2), cz + (1.13 + .03 * (i % 2)) * math.sin(t), q, .1, q))
    for i in range(6):
        t = math.radians(72 - 8 * i)
        q = (.105, .08, .09, .07, .08, .055)[i]
        lobos.append((1.14 * math.cos(t), -.2, cz + 1.14 * math.sin(t), q, .1, q))
    lobos += [(1.2, -.27, .24, .15, .12, .13), (1.33, -.2, .4, .08, .11, .12)]
    nf = len(lobos)  # daqui em diante, o verso: hera no pe' de um lado e um ramo no alto do outro
    lobos += [(1.14, .27, .26, .16, .11, .14), (1.27, .25, .46, .1, .09, .12)]
    for i in range(7):
        t = math.radians(118 + 7 * i)
        q = (.07, .09, .11, .09, .1, .08, .06)[i]
        lobos.append((1.13 * math.cos(t), .2, cz + 1.13 * math.sin(t), q, .09, q))
    m.copa(lobos, 700, .115, .048, ('#2f7d3a', '#57ab47', '#a9e06b'), fundo=-.95)
    for i, (x, y, z, q, *_) in enumerate(lobos):
        if i % 2 == 0 and not (abs(x) < .45 and z > 2):
            s = -1 if i < nf else 1
            m.florzinha((x + r.uniform(-.04, .04), y + s * .12, z + r.uniform(-.03, .05)), ('#ff86ac', '#ffd257', '#fffaf0')[i // 2 % 3], .06, (r.uniform(-.3, .3), s * .8, .5))
    m.tufo(-1.36, -.55, 5, .2, .06)
    m.tufo(1.36, -.5, 5, .17, .06, '#ffd257')
    m.pe(.1, .8)
    no('body', m, pai=g)
    # sinais e lanternas: no' `windows`, que props.js ja' acende de noite
    w = Toy(62, 0)
    w.bvh = m.bvh
    for i in range(n):
        a = math.tau * (i + 1) / n
        gr = math.degrees(a) % 360
        if 80 < gr < 100:
            continue
        p = Vector((.945 * math.cos(a), 0, cz + .945 * math.sin(a)))
        for s in (-1, 1) if i % 2 else (-1,):  # no verso, um sinal sim, outro nao
            w.quadro(p, (0, s, 0), (math.cos(a), 0, math.sin(a)))
            if w.bvh.ray_cast(p + Vector((0, 3 * s, 0)), Y * -s)[0].y * s > .29:  # coberto de hera
                continue
            sinal(w, SINAIS[i % 6], .1, RUNA, .15, .008)
    for s in (1, -1):
        w.gira([(.05, .0, .9), (.105, .07, 1), (.09, .14, 1.05), (.035, .23, 1.1), (0, .26, 1.1)], 9, '#ffb43a', '#fff3a6', (s * 1.2, -.02, 1.27))
    no('windows', w, pai=g)
    # disco de luz em espiral
    v = Toy(63, 0)
    R, N, K = .76, 48, 11
    c0, c1, c2, c3 = rgb('#0f8f95'), rgb('#2fd3c9'), rgb('#c8fff0'), rgb('#fff3b0')
    vs, cs = [Vector((0, .1, cz))], [rgb('#fffbe0')]
    for k in range(1, K + 1):
        t = k / K
        for i in range(N):
            a = math.tau * i / N - 2.5 * t ** .7  # a malha torce junto com a espiral: listras lisas
            vs.append(Vector((R * t * math.cos(a), .1 * (1 - t) ** 1.5, cz + R * t * math.sin(a))))
            q = .5 + .5 * math.cos(3 * a + 7.5 * t ** .7)          # tres bracos
            f = .5 + .5 * math.cos(3 * a + 7.5 * t ** .7 + 1.7)
            c = mistura(c0, c1, min(1, q * 1.5))
            c = mistura(c, c2, max(0, q - .62) * 2.6)
            c = mistura(c, c3, max(0, f - .86) * 5 * (1 - t * .5))
            cs.append(mistura(mistura(rgb('#fffbe0'), c, min(1, t * 3)), c2, max(0, t - .9) * 6))
    fs = [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)] + [(1 + (k - 1) * N + i, 1 + k * N + i, 1 + k * N + (i + 1) % N, 1 + (k - 1) * N + (i + 1) % N) for k in range(1, K) for i in range(N)]
    v.add(vs, fs, cs, [(0, -1, 0)] * len(vs))
    no('vortice', v, (0, 0, cz), g)


# ---------- cenario ----------
def cenario_cactos():
    m = Toy(71, .03)  # cacto alto de bracos
    pts = [(0, 0, .08), (.01, 0, .4), (.0, 0, .8), (-.015, 0, 1.2), (0, 0, 1.52), (0, 0, 1.68)]
    cacto_tubo(m, pts, [.18, .205, .21, .2, .185, .165], 11, (.04, .16, .28, .4, .52, .64, .76, .88, 1), 1.5)
    for s, z, q, t, r in ((1, .78, .43, .5, .115), (-1, 1.02, .38, .34, .1)):
        ps = [(s * .15, 0, z), (s * (q - .1), -.01, z + .0), (s * (q - .02), -.015, z + .05), (s * q, -.015, z + .14), (s * q, -.015, z + t)]
        cacto_tubo(m, ps, [r * .9, r, r * 1.03, r * 1.02, r * .95], 8, None)
        espinhos(m, ps[3:], lambda _: r, 8, (.1, .5, .95), e=1.4)
        flor_cacto(m, (s * q, -.03, z + t + r * .92), (s * .1, -.3, 1), .1, '#ff7aa5' if s > 0 else '#ffb53d', '#ffe0e4' if s > 0 else '#fff3b8', 6)
    flor_cacto(m, (.03, -.03, 1.835), (.1, -.35, 1), .13, '#ff6f9c', '#ffd2dc')
    flor_cacto(m, (-.1, -.1, 1.76), (-.5, -.6, 1), .08, '#ff8fb0', '#ffe0e4', 6, 1)
    m.pe(.14, .75)
    simples('cacto_a', m)

    m = Toy(72, .04)  # familia de bolinhas
    for x, y, r, gm in ((-.1, .06, .27, 12), (.24, -.08, .18, 10), (-.2, -.24, .13, 8), (.1, -.27, .1, 8)):
        z = [(x, y, r * k) for k in (.35, .7, 1.05, 1.3)]
        k = [r * .82, r, r * .97, r * .74]
        cacto_tubo(m, z, k, gm, None)
        espinhos(m, z, lambda t: k[min(3, round(t * 3))], gm, (.1, .5, .95), e=.75 + r * 1.6)
        flor_cacto(m, (x, y - .02, r * 1.98), (x * .8, -.3, 1), r * .48, '#ffb53d' if r > .15 else '#ff7aa5', '#fff3b8' if r > .15 else '#ffe0e4', 7 if r > .2 else 6, 2 if r > .15 else 1)
    m.pe(.1, .75)
    simples('cacto_b', m)

    m = Toy(73, .05)  # palma: raquetes empilhadas
    raq = [((0, .02, .0), .2, .4, 0, 0), ((-.12, .0, .33), .15, .31, -32, 8), ((.13, -.01, .3), .16, .33, 30, -10), ((.02, .05, .39), .13, .27, 4, 14), ((-.27, -.02, .56), .09, .19, -30, 0), ((.29, -.03, .54), .1, .2, 34, 0)]
    for (x, y, z), w, h, inc, rz in raq:
        M = girar((x, y, z), 0, inc, rz)
        m.gira([(.35, 0, .8), (.62, .12), (.93, .4), (1, .62), (.86, .84), (.5, .97), (0, 1.0)], 16, CACTO, mix_hex(CACTO2, '#c9ee8c', .3), M=M @ Matrix.Diagonal((w * .82, .055, h, 1)))
        for i in range(7):
            u, v = (((-.45, .4), (.4, .42), (0, .55), (-.4, .72), (.38, .74), (0, .82), (0, .28)))[i]
            p = M @ Vector((u * w * .82, -.053 * max(.3, 1 - u * u - (v - .6) ** 2 * 3) ** .5, v * h))
            d = (M.to_3x3() @ Vector((u * .4, -1, .25))).normalized()
            t = UP.cross(d).normalized() * .011
            c = d.cross(t)
            m.peca([p - t - c, p + t - c, p + c, p + d * .042], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], '#ead9a8', '#fff3d2', solto=False, var=0)
        if z > .3:
            for u, e, c, c2 in ((0, .085, '#ff6f9c', '#ffd2dc'), (.55, .055, '#ffb53d', '#fff3b8')):
                f = M @ Vector((u * w * .8, 0, h * (.99 - u * .14)))
                flor_cacto(m, f, M.to_3x3() @ Vector((u, -.35, 1)), e, c, c2, 6, 1)
    m.pe(.12, .72)
    simples('cacto_flor', m)


ROCHA = ('#a8624f', '#d99a7c', '#f9d8b4')


def estratos(m, k0, passo=.17, forca=.09):
    """Camadas de cor da pedra do deserto."""
    m.pinta(k0, lambda p, c: tom(c, 1 + forca * math.sin(p.z / passo * math.tau + 1.6 * noise.noise(p * 1.1)) + .04 * noise.noise(p * 5)))


def cenario_rochas():
    m = Toy(74)
    rocha(m, (-.12, .05, .38), (.68, .56, .72), 13, 0, ROCHA)
    rocha(m, (.52, -.2, .16), (.34, .32, .34), 9, 0, ROCHA, 3)
    rocha(m, (-.55, -.38, .08), (.2, .18, .18), 8, 0, ROCHA, 3)
    estratos(m, 0, .3)
    m.tufo(.2, -.52, 6, .2)
    m.tufo(-.75, .0, 5, .16)
    m.pe(.12, .75)
    simples('rocha_a', m)
    m = Toy(75)
    rocha(m, (.06, .04, .16), (.42, .36, .4), 11, 0, ROCHA)
    rocha(m, (-.33, -.16, .07), (.18, .17, .18), 8, 0, ROCHA, 3)
    estratos(m, 0, .2)
    m.tufo(.28, -.3, 5, .14, flor='#ffb53d')
    m.pe(.1, .75)
    simples('rocha_b', m)
    m = Toy(76)  # mesinha de pedra empilhada
    rocha(m, (0, .05, .3), (1.25, .86, .72), 14, 0, ROCHA)
    rocha(m, (-.15, .1, 1.05), (.84, .66, .62), 12, 0, ROCHA, 3)
    rocha(m, (-.1, .08, 1.68), (1.0, .74, .42), 13, 0, ROCHA, 3)
    rocha(m, (.95, -.5, .12), (.34, .3, .3), 9, 0, ROCHA, 3)
    estratos(m, 0, .42, .11)
    m.tufo(-1.02, -.58, 6, .24)
    m.tufo(.45, -.82, 6, .2, flor='#ff86ac')
    m.pe(.14, .75)
    simples('rocha_c', m)


def cenario_ruinas():
    m = Toy(77, .06)
    r = m.r
    meios = []

    def pilar(x, alt):
        m.bloco((x, 0, .07), (.76, .74, .14), '#c08d79', '#e6bfa6', .035)
        z = .14
        while z < alt - .05:
            h = r.uniform(.25, .32)
            for a, b in (((-.3, .05), (.05, .3)) if r.random() < .5 else ((-.3, .3),)):
                c = r.choice(ROSA)
                m.bloco((x + (a + b) / 2, r.uniform(-.012, .012), z + h / 2), (b - a - .012, .58, h - .012), tom_hex(c, .88), c, .04, (0, 0, r.uniform(-1.8, 1.8)))
            if a == -.3 and b == .3:
                meios.append((x, z + h / 2))
            z += h
        return z
    pilar(-1.3, 1.62)
    t = pilar(1.3, 1.1)
    m.bloco((-1.3, 0, 1.82), (.76, .7, .12), '#dcb098', '#f6dcc4', .035)
    for i in range(5):  # arco quebrado
        a = math.pi - i * .3
        cunha(m, 1.86, 1.0, 1.5, a - .3, a, -.27, .27, tom_hex(r.choice(ROSA), .92), r.choice(ROSA), .04, .012, 2)
    m.bloco((1.24, -.03, t + .1), (.4, .46, .24), '#cf9c88', '#edcdb4', .05, (6, -14, 20))
    m.bloco((.62, -.5, .13), (.42, .34, .27), '#cf9c88', '#edcdb4', .05, (4, 7, 28))  # pedras caidas
    m.bloco((.2, .28, .1), (.3, .28, .2), '#dcae97', '#f0d4bd', .04, (0, -8, -20))
    m.alvo()
    esq, dir_ = [p for p in meios if p[0] < 0 and p[1] < 1.4], [p for p in meios if p[0] > 0 and p[1] > .45]
    for (x, z), q in ((esq[0], 'sol'), (esq[-1], 'caracol'), (dir_[-1], 'broto'), ((-.915, 2.71), 'onda')):  # um sinal no meio de cada pedra
        m.quadro((x, 0, z), (0, -1, 0))
        sinal(m, q, .1, '#2ba59c', .14, .006)
    m.copa([(-1.45, -.28, 1.7, .16, .1, .2), (-1.25, -.3, 1.95, .18, .1, .12), (1.45, -.27, .35, .15, .11, .24)], 190, .12, .05, ('#4c8a3e', '#7cb653', '#c4e47c'), fundo=-.95)
    m.florzinha((-1.3, -.42, 1.93), '#ff86ac', .065)
    m.florzinha((1.4, -.4, .5), '#ffd257', .06)
    m.tufo(-.88, -.38, 6, .22)
    m.tufo(1.66, -.4, 5, .18)
    m.pe(.14, .78)
    simples('arco_ruina', m)

    canal = lambda a, z: 1 - .1 * (.5 - .5 * math.cos(10 * a)) ** .7
    def tambor(m, h, r0, r1, M, fundo=False):
        k0 = len(m.v)
        c = r_(m)
        m.gira(([(0, .01, .62)] if fundo else []) + [(r0 * .93, 0, .72), (r0, .035, .95), (r1, h - .035), (r1 * .93, h, 1.05)], 40, tom_hex(c, .93), c, M=M, onda=canal)
        I = M.inverted()
        m.pinta(k0, lambda p, q: tom(q, 1.04 - .26 * (.5 - .5 * math.cos(10 * math.atan2((I @ p).y, (I @ p).x))) ** .8))
    r_ = lambda m: m.r.choice(ROSA)
    m = Toy(78, .05)
    m.bloco((0, 0, .06), (.74, .74, .12), '#c08d79', '#e6bfa6', .03)
    m.gira([(.35, .11, .8), (.36, .15), (.33, .2, 1.08), (.29, .22, .85)], 28, '#d6a58f', '#f3d6be')
    z = .22
    for h, a, b in ((.52, .275, .265), (.5, .265, .255), (.42, .255, .245)):
        tambor(m, h, a, b, girar((m.r.uniform(-.012, .012), 0, z), 0, 0, m.r.uniform(0, 40)))
        z += h + .006
    m.gira([(.25, z, .8), (.3, z + .06), (.34, z + .1, 1.06), (.3, z + .13)], 28, '#dcae97', '#f3d6be')
    m.bloco((.0, 0, z + .19), (.7, .7, .13), '#dcae97', '#f8e0ca', .035, (0, 1.5, 4))
    m.alvo().quadro((0, 0, .75), (0, -1, 0))
    m.copa([(-.16, -.22, .4, .13, .1, .2), (-.22, -.18, .75, .09, .09, .2)], 90, .11, .046, ('#4c8a3e', '#7cb653', '#c4e47c'), fundo=-.95)
    m.tufo(.36, -.38, 5, .18)
    m.pe(.12, .78)
    simples('coluna', m)

    m = Toy(79, .05)
    x = -.98
    for h, d, y in ((.62, .27, 0), (.56, .262, .03), (.46, .255, -.03)):
        tambor(m, h, d, d * .97, girar((x, y, .262), 0, 90, m.r.uniform(-4, 4)), True)
        x += h + .05
    m.bloco((.98, -.02, .3), (.13, .62, .62), '#dcae97', '#f3d6be', .035, (28, 6, 10))
    m.bloco((-.55, -.42, .08), (.24, .2, .16), '#cf9c88', '#edcdb4', .04, (0, 8, 30))
    m.tufo(.25, -.4, 6, .19, flor='#ffb53d')
    m.tufo(-1.0, -.32, 5, .15)
    m.pe(.12, .75)
    simples('coluna_caida', m)


def cenario_ossada():
    """Ossinhos de um bichao antigo e simpatico, com flor e passarinho-ninho."""
    m = Toy(81, .03)
    for i in range(9):  # espinha
        t = i / 8
        y, z = -.42 + 1.55 * t, .56 * math.sin(math.pi * (.32 + .62 * t)) + .06
        e = 1.15 - .62 * t
        m.bola((0, y, z), (.085 * e, .072, .08 * e), OSSO, OSSO2, 9, 6)
        m.tubao([(0, y + .02, z + .05 * e), (0, y + .05, z + .11 * e)], [.035 * e, .026 * e], OSSO, OSSO2, 6, pontas=(0, 1))
        if 0 < i < 6:
            w = (.42, .5, .5, .44, .34)[i - 1]
            for s in (1, -1):
                m.tubao([(s * .04, y, z), (s * w * .5, y - .02, z + .05), (s * w * .86, y - .03, z * .86), (s * w * 1.02, y - .045, z * .55), (s * w * 1.0, y - .06, z * .25), (s * w * .84, y - .07, .0)], [.036, .042, .046, .046, .042, .036], OSSO, OSSO2, 6, pontas=(0, 1))
    # cabecona redonda de focinho comprido, meio dormindo na areia
    m.bola((0, -.7, .26), (.31, .3, .27), OSSO, OSSO2, 18, 11)
    m.tubao([(0, -.86, .19), (0, -1.05, .15), (0, -1.13, .14)], [.21, .18, .165], OSSO, OSSO2, 16, chato=.8)
    m.alvo().quadro((0, -.72, .3), (0, -1, .55))
    for s in (1, -1):
        m.traco([(s * .16 - .062 * math.cos(t), .03 + .055 * math.sin(t)) for t in (i * math.pi / 6 for i in range(7))], .014, '#9a7350', .008)  # olhinhos fechados sorrindo
        m.oval(s * .235, -.03, .036, .026, '#f5b79a', None, .004, .001, 9)
    m.quadro((0, -1.1, .2), (0, -.6, 1))
    for s in (1, -1):
        m.oval(s * .05, .02, .014, .02, '#b08a66', None, .004, .001, 8)
    flor_cacto(m, (.1, -.68, .535), (.3, -.4, 1), .1, '#ff6f9c', '#ffd2dc', 6)
    m.musgo((.1, -.66, .52), 6, .07, UP, 1.2)
    m.tufo(-.4, -.55, 5, .17)
    m.tufo(.46, .3, 5, .15)
    m.pe(.12, .72)
    simples('ossada', m)


def cenario_objetos():
    m = Toy(83, .03)
    m.gira([(.1, 0, .7), (.13, .012, .85), (.185, .1), (.21, .2), (.195, .29, 1.03), (.13, .375), (.1, .4, .85), (.105, .425), (.14, .455, 1.1), (.135, .47, 1.1), (.105, .46, .7), (.085, .4, .35), (0, .39, .3)], 24, '#c4603f', '#f0936a')
    m.gira([(.2005, .15, 1), (.2125, .165), (.2155, .2), (.2125, .235), (.206, .25)], 24, TURQ, '#4fd0c4', tampa=False, var=0)
    for z, e in ((.112, .192), (.285, .1995)):
        m.gira([(e, z - .009), (e + .006, z), (e, z + .009)], 24, '#fff0d2', tampa=False, var=0)
    m.alvo()
    for i in range(8):
        a = math.tau * i / 8 - math.pi / 2
        m.quadro((0, 0, .2), (math.cos(a), math.sin(a), 0))
        m.cola([(.034, 0), (0, .034), (-.034, 0), (0, -.034)], '#fff3d2', None, .004, .002)
        m.quadro((0, 0, .33), (math.cos(a + .39), math.sin(a + .39), .2))
        m.oval(0, 0, .012, .012, '#fff0d2', None, .004, .001, 6)
    simples('vaso', m)

    # bauzinho
    g = group('bau')
    m = Toy(84, .06)
    for i in range(2):
        z = .1 + i * .13
        for y in (-.215, .215):
            m.bloco((0, y, z), (.66, .045, .126), NOZ, NOZ2, .018)
        for s in (-1, 1):
            m.bloco((s * .31, 0, z), (.045, .42, .126), NOZ, NOZ2, .018)
    m.bloco((0, 0, .19), (.6, .4, .24), '#5f3821', '#7a4a2c')
    for s in (-1, 1):
        for y in (-.215, .215):
            m.bloco((s * .315, y, .1625), (.075, .075, .325), DOURADO, DOURADO2, .018)
        m.bloco((s * .15, -.24, .17), (.06, .018, .28), DOURADO, DOURADO2, .007)
    m.gira([(.07, .235, .8), (.07, .262), (.055, .272, 1.05), (.0, .272)], 14, DOURADO2, None, M=girar((0, 0, .24), 90), var=0)
    m.pe(.08, .75)
    no('body', m, pai=g)
    t = Toy(85, .06)
    a, b, n = .235, .15, 7
    q = lambda i, k=0: Vector((0, -(a + k) * math.cos(math.pi * i / n), .325 + (b + k) * math.sin(math.pi * i / n)))
    for i in range(n):
        p0, p1 = q(i), q(i + 1)
        d = p1 - p0
        t.bloco((p0 + p1) / 2, (.66, d.length * 1.03, .04), NOZ, NOZ2, .013, (math.degrees(math.atan2(d.z, d.y)), 0, 0))
    for s in (-1, 1):
        t.recorte([(q(n - i, -.012).y, q(n - i, -.012).z) for i in range(n + 1)], -.018, .018, '#8a5230', NOZ2, .006, girar((s * .31, 0, 0), 0, 0, 90), verso=True)
        for x, w in ((.15, .06), (.315, .055)):
            t.varre([(s * x, *q(i * n / 8, .022).yz) for i in range(9)], fita_ferro(w, .018), DOURADO, DOURADO2, ref=(1, 0, 0), ch=0)
    t.bloco((0, -.262, .3), (.075, .03, .1), DOURADO, DOURADO2, .012)
    t.bola((0, -.285, .285), (.026, .016, .026), TURQ, TURQ2, 10, 7)
    no('lid', t, (0, .235, .325), g)

    # tenda listrada
    m = Toy(86, .03)
    N, K, H = 32, 8, 1.72
    porta = lambda t: math.radians(34) * max(0, 1 - t / .74) ** .7 + .001
    raio = lambda t, a: (1.22 * (1 - t) ** .92 + .055) * (1 + .03 * math.cos(8 * a) * (1 - t))
    def ponto(t, i, k=1.0):
        p = porta(t)
        a = -math.pi / 2 + p + (math.tau - 2 * p) * i / N
        return Vector((raio(t, a) * k * math.cos(a), raio(t, a) * k * math.sin(a) * .95, H * t))
    cores = ('#e2705a', '#fff3dc')
    for i in range(N):
        c = rgb(cores[(i // 2) % 2])
        for k, sg in ((1, 1), (.975, 0)):
            vs = [ponto(j / K, i + e, k) for j in range(K + 1) for e in (0, 1)]
            fs = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(K)]
            m.add(vs, fs if sg else [f[::-1] for f in fs], [tom(c, (.86 + .2 * j / K) if sg else .6) for j in range(K + 1) for _ in (0, 1)], [ZERO] * len(vs))
    for i in (0, N):  # barra da porta e lencol preso
        m.tubao([ponto(j / 8 * .74, i, 1.0) for j in range(9)], .028, '#1fa79f', '#5fd8cb', 7)
    for a in range(5):  # varas
        t = math.tau * a / 5 + .3
        m.tubao([(.1 * math.cos(t), .1 * math.sin(t), 1.55), (-.09 * math.cos(t), -.09 * math.sin(t), 1.95 + .03 * (a % 2))], .024, TRONCO, '#c99462', 7)
    m.tubao([(.1 * math.cos(t), .1 * math.sin(t), 1.64) for t in (math.tau * i / 12 for i in range(13))], .022, TURQ, '#5fd8cb', 6, pontas=(0, 0))
    m.gira([(1.0, 0, .8), (1.0, .015), (.0, .02)], 24, '#d9a24a', '#f0c46c', M=Matrix.Diagonal((1, .9, 1, 1)))  # tapete
    m.gira([(.62, .018), (.62, .026), (.0, .028)], 20, '#1f9d98', '#3dbbb0', M=Matrix.Diagonal((1, .9, 1, 1)))
    m.bola((.28, .28, .14), (.24, .2, .13), '#ffb53d', '#ffe08a', 14, 8)
    m.bola((-.26, .32, .13), (.23, .19, .12), '#e2607e', '#ffa9b8', 14, 8)
    for s, z in ((1, 0), (-1, 0)):  # estacas
        for y in (-.62, .5):
            m.tubao([(s * 1.24, y, 0), (s * 1.17, y, .13)], .02, TRONCO, '#c99462', 6)
    simples('tenda', m)

    m = Toy(87, .08)  # moita seca
    r = m.r
    for i in range(20):
        a, e = i * 2.4, r.uniform(.75, 1.1)
        o = Vector((math.cos(a), math.sin(a), 0))
        k = .12 + .24 * ((i + .5) / 20) ** .6
        p = [o * .03, o * k * .55 + UP * .16 * e, o * k + UP * (.42 - .8 * k) * e * 1.25]
        q = p[2] + (o.lerp(UP.cross(o), .6) * .1 + UP * .05) * e
        m.tubo([Vector(x) for x in (*p, q)], (.017, .014, .011, .004), '#8a5a38', '#cf9d62', 5)
        for s in (1, -1):
            b = Vector(p[1]).lerp(p[2], .4 + .3 * (s > 0))
            m.tubo([b, b + (o * .4 + UP.cross(o) * s * .8 + UP * .7) * .1 * e, b + (o * .6 + UP.cross(o) * s + UP * 1.0) * .15 * e], (.01, .008, .003), '#9a6a42', '#d9ab70', 4)
        if i % 2:
            for j in range(3):
                b = Vector(p[1]).lerp(q, .35 + .3 * j)
                v = mistura(rgb('#a8973f'), rgb('#dcd070'), r.random())
                m.folha(b, (o + UP * .4 + UP.cross(o) * (j - 1)).normalized(), UP, .07, .024, tom(v, .75), v, (o + UP).normalized(), .2)
    m.pe(.1, .7)
    simples('moita_seca', m)
    m = Toy(88)
    for i in range(17):
        a = i * 137.5
        d = .015 + .05 * (i / 17)
        m.lamina((d * math.cos(math.radians(a)), d * math.sin(math.radians(a)), 0), a, r.uniform(.2, .34), .017, r.uniform(64, 84), -62, '#a8853f', '#f2d884' if i % 3 else '#c9cf6e', 4)
    m.pe(.06, .75)
    simples('tufo_seco', m)


# ---------- melhorias da vila ----------
def vila_canteiro():
    m = Toy(91, .05)
    n = 11
    for f, (r0, z) in enumerate(((.485, 0), (.468, .13))):
        for i in range(n):
            a = math.tau * (i + .5 * f) / n
            m.aduela([(r0, z), (r0, z + .1), (r0 - .025, z + .128), (r0 - .1, z + .128), (r0 - .115, z + .06)], a, a + math.tau / n, m.r.choice(ROSA), m.r.choice(ROSA[:4]), 1, .012)
    m.gira([(.4, .1, .8), (.39, .2), (.25, .225), (0, .235)], 20, '#c99a5c', AREIA2)
    for x, y, r, c in ((.3, -.18, .03, '#fff3dc'), (-.05, -.34, .026, '#dcae97'), (.18, -.3, .022, '#7fd8cc'), (-.33, .05, .028, '#fff3dc')):
        m.bola((x, y, .225), (r, r, r * .7), tom_hex(c, .85), c, 8, 5)
    p = [(-.04, .13, z) for z in (.24, .4, .56, .67)]
    k = [.105, .12, .115, .1]
    cacto_tubo(m, p, k, 9, (.15, .5, .9), .9)
    flor_cacto(m, (-.04, .11, .775), (0, -.35, 1), .115, '#ff6f9c', '#ffd2dc', 7)
    p = [(.2, .02, z) for z in (.24, .31, .38)]
    cacto_tubo(m, p, [.12, .135, .11], 9, (.1, .8), .8)
    flor_cacto(m, (.2, 0, .49), (.2, -.4, 1), .085, '#ffb53d', '#fff3b8', 6)
    p = [(-.21, -.11, z) for z in (.23, .28, .34)]
    cacto_tubo(m, p, [.1, .115, .09], 8, (.5,), .75)
    flor_cacto(m, (-.21, -.13, .43), (-.2, -.45, 1), .08, '#fff3ea', '#ffb3c4', 6)
    p = [(.05, -.2, .23), (.05, -.2, .28)]
    cacto_tubo(m, p, [.07, .068], 7, (.5,), .6)
    flor_cacto(m, (.05, -.215, .345), (.1, -.5, 1), .06, '#ff8a5c', '#ffe0b0', 6, 1)
    m.tufo(-.3, .2, 4, .14, .2)
    m.tufo(.33, .2, 4, .12, .2)
    m.pe(.08, .78)
    simples('vila_canteiro', m)


def vila_varal():
    g = group('vila_varal')
    m, w = Toy(92, .04), Toy(93, 0)
    X = 1.35
    for s in (1, -1):
        x = s * X
        m.gira([(.125, 0, .75), (.13, .05), (.11, .09, 1.05), (.06, .1, .8)], 14, ROSA[2], ROSA[3], (x, 0, 0))
        m.gira([(.045, .09, .8), (.05, .2), (.038, .3), (.036, 1.0), (.034, 1.7), (.042, 1.76, 1.1), (.05, 1.8, 1.1), (.036, 1.84, .9)], 12, '#bf8a55', '#f0c891', (x, 0, 0))
        m.bola((x, 0, 1.885), .055, '#e2705a', '#ff9f86', 12, 8)
        m.gira([(.0385, .62), (.043, .64), (.043, .72), (.038, .74)], 12, TURQ, '#5fd8cb', (x, 0, 0), tampa=False)
        m.tufo(x + s * .02, -.12, 4, .15, .03, '#ff86ac' if s > 0 else '#ffd257')
    fio = lambda t: Vector((-X + 2 * X * t, 0, 1.81 - .12 * math.sin(math.pi * t)))
    m.tubao([fio(i / 14) for i in range(15)], .009, '#8a6248', '#b98a62', 5)
    cores = ('#e2705a', '#ffcf5a', '#2bb3a8', '#ff9ec2', '#8fd05e')
    n = 10
    for i in range(n):  # bandeirinhas de ponta redonda
        a, b = fio((i + .13) / n), fio((i + .87) / n)
        c, d = (a + b) / 2, rgb(cores[i % 5])
        L = (b - a).length
        pts = [(-.5, 0), (.5, 0), (.36, -.55), (.1, -.93), (-.1, -.93), (-.36, -.55)]
        for sg in (-1, 1):
            vs = [Vector((c.x + x * L, sg * .004 - .018 * math.sin((x + .5) * 6 + i) * (-z), c.z + z * .2 + (x * (b - a).z))) for x, z in pts]
            f = (0, 5, 4, 3, 2, 1)
            m.add(vs, [f if sg < 0 else f[::-1]], [tom(d, 1.1 if z > -.5 else 1) for _, z in pts], [(0, sg * .6, .8)] * 6)
        m.bloco(c - Vector((0, 0, .004)), (L, .02, .022), '#fffaf0', None, .006, (0, -math.degrees(math.atan2((b - a).z, L)), 0))
    for i in range(1, n):  # luzinhas entre as bandeirinhas
        p = fio(i / n)
        m.gira([(.014, -.035, .8), (.016, -.01), (.01, 0)], 7, '#5a8f86', None, tuple(p))
        w.gira([(0, -.108), (.018, -.1), (.031, -.075), (.027, -.05), (.013, -.034)], 9, '#ffc95a', '#fff6c9', tuple(p))
    no('body', m, pai=g)
    no('windows', w, pai=g)


def vila_estatua():
    m = Toy(94, .03)
    m.gira([(.49, 0, .75), (.49, .06), (.46, .09, 1.08), (.4, .1, .85)], 8, ROSA[2], ROSA[3])
    m.gira([(.4, .1, .8), (.385, .13), (.37, .36), (.385, .39, .9), (.44, .42, 1.05), (.45, .47, 1.1), (.42, .5, 1.05)], 8, ROSA[0], '#f8e2cc')
    m.alvo()
    m.quadro((0, 0, .25), (0, -1, 0))
    m.cola([(.12, -.07), (.12, .07), (-.12, .07), (-.12, -.07)], DOURADO, DOURADO2, .006, .004)
    m.alvo().quadro((0, 0, .25), (0, -1, 0))
    sinal(m, 'caracol', .045, '#a8691c', .16, .006)
    m.copa([(-.36, -.24, .14, .11, .1, .1), (-.42, -.08, .24, .08, .1, .12), (.36, -.25, .13, .1, .09, .08)], 85, .085, .036, ('#2f7d3a', '#57ab47', '#a9e06b'), fundo=-.9)
    for x, y, z, c in ((-.38, -.36, .18, '#ff86ac'), (-.28, -.36, .12, '#fffaf0'), (.37, -.36, .15, '#ffd257')):
        m.florzinha((x, y, z), c, .045, (x * .5, -.8, .5))
    OURO1 = ('#dfa02e', '#e9b03c', '#d29428', '#f3c257', '#e4a836')
    t = Toy(95, .02)
    S = domo(-.7, .8, .74, .8, .42)
    t.gira([(.6, 0), (.66, .1), (.6, .3)], 18, '#b87a20', '#d9982c')
    casca(t, S, [0, .2, .36, .52, .68, .84, 1], .42, .055, OURO1, 2, '#9c6418')
    h = Toy(96, .02)
    cabeca_tatu(h, '#d2942a', '#ffdf80', '#a8691c', '#c98a24', True, False)
    h.alvo().quadro((0, -.97, .74), (0, -1, .42))
    for s in (1, -1):  # dormindo e sorrindo
        h.traco([(s * .235 - .07, .05), (s * .235 - .035, .018), (s * .235, .006), (s * .235 + .035, .018), (s * .235 + .07, .05)], .017, '#7a4712', .01)
    t.junta(h, Matrix.Translation((0, .12, -.42)))
    for s in (1, -1):  # maozinhas embaixo do queixo
        t.tubao([(s * .42, -.62, .12), (s * .26, -.98, .1)], [.13, .12], '#d2942a', '#ffdf80', 12)
    t.tubao([(.5, .5, .12), (.82, .2, .1), (.86, -.2, .09), (.66, -.52, .08)], [.15, .12, .09, .055], '#d2942a', '#ffdf80', 10)
    m.v = [(x, y, z * 1.25) for x, y, z in m.v]
    m.junta(t, girar((0, .1, .625)) @ Matrix.Diagonal((.44, .44, .57 * .9, 1)))
    m.pe(.08, .78)
    simples('vila_estatua', m)


TUDO = (espinhudo, cascudo, sopro, tatuzao, espada, escudo, miudezas, portal, cenario_cactos, cenario_rochas, cenario_ruinas, cenario_ossada,
        cenario_objetos, vila_canteiro, vila_varal, vila_estatua)

if __name__ == '__main__':
    reset()
    for f in TUDO:
        f()
    export('deserto')
