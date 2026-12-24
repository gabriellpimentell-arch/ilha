import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from objetos import *  # formas extras, cores e modelo(); nao constroi nada ao importar
from praca import Obra, ret, redondo, girar, arco, coracao, MEL, MEL2, DOURADO, DOURADO2

# Moveis da casa -> assets/moveis.glb (0.8). Frente = -Y, origem no chao no centro da pegada.
# picture e window: origem no centro, costas em y=0 (z=0 no jogo). O kit `Movel` tambem serve a lojas.py.

# Alturas que servem ao corpo de ~1,3 m. Mudou aqui? Acerte as mesmas em src/interior.js.
ASSENTO = .34   # sofa e cadeira
CAMA = .43      # topo da colcha
MESA = .55      # tampo da mesa (o radio fica em cima)
RACK = .4       # tampo do rack (a TV fica em cima)

PAU, PAU2 = '#a9683a', '#dc9f63'        # madeira da casa: a mesma da cadeira
PAU_E, PAU_E2 = '#7d4a2b', '#a9683a'    # a mesma, na sombra
CLARO, CLARO2 = '#ecd0a0', '#fff1d6'    # creme de tecido e de pintura
TERRACOTA, TERRACOTA2 = '#d9674f', '#ff9d84'
SALVIA, SALVIA2 = '#6f9f72', '#a9cf98'
MENTA, MENTA2 = '#86c9bd', '#c3ebdd'
TEAL, TEAL2 = '#3f97a0', '#7fcfcd'
MOSTARDA, MOSTARDA2 = '#e0a02e', '#ffd36b'
ROSINHA, ROSINHA2 = '#ec9aa2', '#ffc9c6'
LOMBADAS = ('#c9584a', '#3f97a0', '#e0a02e', '#6f9f72', '#8a78b8', '#e8d3a8', '#d98a5b', '#4c6f9e', '#d97f97')
FRENTE = Vector((0, -1, 0))
DIR = Vector((1, 0, 0))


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

class Movel(Obra):
    """Obra com estofados, paineis, veios, livros, vasinhos e frutas."""

    def fofa(self, c, d, cor, top=None, r=.05, n=2, M=None, tampa=True, **k):
        """Caixa de cantos bem redondos em todas as arestas. c = centro, d = medidas."""
        hx, hy, hz = d[0] / 2, d[1] / 2, d[2] / 2
        rz = min(r, hz * .98)
        an = []
        for s in (-1, 1):
            for i in (range(n + 1) if s < 0 else range(n, -1, -1)):
                g = math.radians(90 * i / n)
                f = rz * (1 - math.sin(g))
                an.append((hx - f, hy - f, max(.003, r - f), s * (hz - rz * (1 - math.cos(g)))))
        vs, fs = anel_macio(an, 0, n)
        m = girar(c)
        self.peca(vs, fs, cor, top, M @ m if M is not None else m, **k)

    def fofo(self, c, hx, hy, h, cor, top=None, r=.06, M=None, debrum=None, botoes=(), n=3, funda=.55):
        """Almofada estufada: c = centro da base. debrum = cor do vivo na emenda; botoes = [(x,y)...]."""
        an = [(hx * .9, hy * .88, r * .7, 0), (hx * .985, hy * .98, r, h * .2), (hx, hy, r, h * .42), (hx * .975, hy * .97, r, h * .7),
              (hx * .9, hy * .87, r * .9, h * .9), (hx * funda, hy * funda, r * .6, h), (hx * .12, hy * .12, .01, h * 1.02)]
        vs, fs = anel_macio(an, 0, n)
        m = girar(c)
        M = M @ m if M is not None else m
        self.peca(vs, fs, cor, top, M)
        if debrum:
            self.vivo(hx + .002, hy + .002, r, h * .42, debrum, M)
        for x, y in botoes:
            self.prego((x, y, h * .97), (0, 0, 1), .016, debrum or cor, .6, 7, M)

    def vivo(self, hx, hy, r, z, cor, M=None, e=.0085, n=3):
        """Cordao de costura em volta de um retangulo de cantos redondos."""
        vs = []
        for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for i in range(n + 1):
                a = math.radians(90 * q + 90 * i / n)
                vs.append((sx * (hx - r) + r * math.cos(a), sy * (hy - r) + r * math.sin(a), z))
        self.varre(vs, redondo(e, 4), cor, ref=(0, 0, 1), ciclo=True, M=M, var=0)

    def veio(self, o, u, v, w, h, cor, n=3, esp=.007, k=.78, M=None):
        """Veios da madeira numa face plana: riscos finos ao longo de u (u x v aponta para fora)."""
        o, u, v = Vector(o), Vector(u), Vector(v)
        nn = u.cross(v)
        c = tom(rgb(cor) if isinstance(cor, str) else cor, k)
        for i in range(n):
            L = w * self.r.uniform(.28, .62)
            a = self.r.uniform(-(w - L) / 2, (w - L) / 2)
            b = ((i + .5) / n - .5) * h * .9 + self.r.uniform(-.2, .2) * h / n
            e = esp * self.r.uniform(.5, 1)
            f = self.r.uniform(-1, 1) * e * 1.5
            vs = [o + u * (a + x * L) + v * (b + y) + nn * .0018 for x, y in ((-.5, 0), (-.15, f - e / 2), (.2, f - e / 2), (.5, 0), (.2, f + e / 2), (-.15, f + e / 2))]
            if M is not None:
                vs = [M @ p for p in vs]
            self.add(vs, [tuple(range(6))], [c] * 6, [ZERO] * 6)

    def tabua(self, c, d, cor=PAU, top=PAU2, ch=.012, n=3, frente=False, M=None):
        """Tabua chanfrada com veios em cima (e na frente)."""
        self.bloco(c, d, cor, top, ch, M=M)
        x, y, z = c
        if d[0] >= d[1]:
            self.veio((x, y, z + d[2] / 2), DIR, (0, 1, 0), d[0] * .94, d[1] - 2 * ch, top or cor, n, M=M)
        else:
            self.veio((x, y, z + d[2] / 2), (0, 1, 0), (-1, 0, 0), d[1] * .94, d[0] - 2 * ch, top or cor, n, M=M)
        if frente:
            self.veio((x, y - d[1] / 2, z), DIR, UP, d[0] * .92, d[2] - 2 * ch, mistura(rgb(cor), rgb(top or cor), .5), 2, M=M)

    def painel(self, c, w, h, cor, top=None, b=.035, r=DIR, miolo=None, miolo2=None, M=None, esp=.02):
        """Porta ou gaveta com moldura e almofada no meio. c = centro na face; r = direita (UP = cima)."""
        c, r = Vector(c), Vector(r)
        o = r.cross(UP)
        self.ripa(c, r, UP, w, h, esp * .5, tom(rgb(cor), .72), .004, M=M)
        for s in (-1, 1):
            self.ripa(c + UP * s * (h - b) / 2, r, UP, w, b, esp, cor, .006, top, M=M)
            self.ripa(c + r * s * (w - b) / 2, r, UP, b, h - 2 * b, esp, cor, .006, top, M=M)
        self.ripa(c + o * .004, r, UP, w - 2 * b - .018, h - 2 * b - .018, esp * .95, miolo or cor, min(.016, h * .12), miolo2 or top, M=M)

    def puxador(self, c, o=(0, -1, 0), r=.018, cor=DOURADO, top=DOURADO2, M=None):
        c, o = Vector(c), Vector(o)
        self.prego(c, o, r * .95, cor, .5, 8, M)
        self.bola(c + o * r * 1.15, r, cor, top, 7, 4, M)

    def alca(self, c, w, o=(0, -1, 0), r=DIR, cor=DOURADO, top=DOURADO2, sai=.035, e=.0085, M=None):
        """Puxador em arco."""
        c, o, r = Vector(c), Vector(o), Vector(r)
        self.varre([c + r * x * w / 2 + o * y * sai for x, y in ((-1, 0), (-.92, .7), (-.6, 1), (.6, 1), (.92, .7), (1, 0))], redondo(e, 5), cor, top, ref=UP if abs(r.z) < .5 else o, ch=0, M=M)

    def livro(self, x, y, z, w, d, h, cor, M=None, faixa_=True, tomba=0):
        """Livro em pe', lombada redonda para a frente; miolo claro em cima."""
        m = girar((x, y, z), 0, tomba, 0)
        M = M @ m if M is not None else m
        p = [(w / 2, d / 2), (-w / 2, d / 2), (-w / 2, -d / 2 + .012), (-w * .28, -d / 2), (w * .28, -d / 2), (w / 2, -d / 2 + .012)]
        self.varre([(0, 0, 0), (0, 0, h)], p, tom_hex(cor, .82), cor, ref=DIR, ch=0, M=M, var=.06)
        a, b = w * .34, d * .42
        self.peca([(-a, -b + .008, h + .0015), (a, -b + .008, h + .0015), (a, b, h + .0015), (-a, b, h + .0015)], [(0, 1, 2, 3)], '#fff3d8', None, M, solto=None, var=0)
        if faixa_:
            claro = '#ffe9b8' if cor != '#e8d3a8' else '#c9584a'
            for q in (.18, .8):
                self.chapa([(-w * .28, h * q - .006), (w * .28, h * q - .006), (w * .28, h * q + .006), (-w * .28, h * q + .006)], -d / 2 - .0015, claro, None, M)

    def livros(self, x0, x1, y, z, hmax, d=.2, tomba_no_fim=True):
        """Fileira de livros de alturas e cores variadas."""
        x, i, ult = x0, self.r.randrange(9), None
        while True:
            w = self.r.uniform(.05, .076)
            if x + w > x1 - (.07 if tomba_no_fim else 0):
                break
            i = (i + self.r.choice((1, 2, 4))) % len(LOMBADAS)
            self.livro(x + w / 2, y + self.r.uniform(-.008, .008), z, w * .95, d, hmax * self.r.uniform(.72, 1), LOMBADAS[i], faixa_=self.r.random() < .7)
            x += w
        if tomba_no_fim:
            self.livro(x + .045, y, z + .004, .042, d, hmax * .78, LOMBADAS[(i + 3) % 9], tomba=-13)

    def pote(self, c, r, h, cor, top, seg=12, faixa_=None):
        """Vaso de barro com borda e terra."""
        x, y, z = c
        self.gira([(r * .62, 0, .8), (r * .7, h * .05), (r * .92, h * .7), (r * .94, h * .74, .85), (r * 1.06, h * .77, 1.05), (r * 1.08, h * .94, 1.08), (r * 1.0, h, 1.1), (r * .86, h * .98, .9), (r * .84, h * .86, .6)], seg, cor, top, (x, y, z), tampa=False, var=.02)
        self.gira([(r * .86, h * .88), (0, h * .92)], seg, '#6b4630', '#8a5f42', (x, y, z), var=0)
        if faixa_:
            self.gira([(r * .815, h * .34), (r * .85, h * .5)], seg, faixa_, loc=(x, y, z), tampa=False, var=0, onda=lambda a, q: 1.012)

    def arredonda_folha(self, base, giro, comp, larg, sobe, cai, c0, c1, partes=4):
        """Folha larga com nervura, vista dos dois lados."""
        k = len(self.v)
        self.lamina(base, giro, comp, larg, sobe, cai, c0, c1, partes, .45)
        fs = [f for f in self.f if f[0] >= k]
        n = len(self.v)
        self.v += self.v[k:n]
        self.c += [tom(c, .7) for c in self.c[k:n]]
        self.n += [tuple(-v for v in p) for p in self.n[k:n]]
        self.f += [tuple(i - k + n for i in f)[::-1] for f in fs]

    def maca(self, c, r, cor='#cf3f38', top='#ff8168', folha_=True, n=8):
        x, y, z = c
        g = r / .092
        self.gira([(.02 * g, -.07 * g, .75), (.066 * g, -.062 * g, .85), (.093 * g, -.012 * g), (.086 * g, .045 * g, 1.05), (.045 * g, .068 * g, 1.05), (0, .05 * g, .7)], n, cor, top, (x, y, z), var=.07)
        self.varre([(x, y, z + .045 * g), (x + .01 * g, y, z + .1 * g)], redondo(.009 * g, 3), '#6b4526', ch=0)
        if folha_:
            self.folha(Vector((x + .01 * g, y, z + .085 * g)), Vector((.8, -.4, .35)).normalized(), Vector((-.2, -.3, .9)).normalized(), .09 * g, .034 * g, rgb('#4d9a43'), rgb('#a4dc66'), UP, .3)

    def grade(self, S, nu, nv, cor, top=None, tinta=None, M=None):
        """Pano aberto: S(u, v) com u para a direita e v para cima (ou para o fundo). tinta(u, v) -> brilho ou cor."""
        vs = [Vector(S(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
        a, b = rgb(cor), rgb(top or cor)
        cs = []
        for j in range(nv + 1):
            for i in range(nu + 1):
                k = tinta(i / nu, j / nv) if tinta else 1
                cs.append(tom(mistura(a, b, j / nv), k) if isinstance(k, (int, float)) else k)
        if M is not None:
            vs = [M @ v for v in vs]
        w = nu + 1
        self.add(vs, [(j * w + i, j * w + i + 1, j * w + w + i + 1, j * w + w + i) for j in range(nv) for i in range(nu)], cs, [ZERO] * len(vs))

    def chapa(self, pts, y, cor, top=None, M=None):
        """Recorte fininho pregado num plano y (so' a frente): enfeite pintado."""
        self.peca([(x, y, z) for x, z in pts], [tuple(range(len(pts)))], cor, top, M, solto=None, var=0)

    def florida(self, x, z, r, y, cor, miolo=MOSTARDA2, folhas=True):
        """Florzinha pintada numa face da frente."""
        if folhas:
            for g in (200, 335):
                a = math.radians(g)
                p = Vector((x + math.cos(a) * r * .7, z + math.sin(a) * r * .7))
                d, q = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a)))
                self.chapa([tuple(p), tuple(p + d * r * .8 - q * r * .32), tuple(p + d * r * 1.5), tuple(p + d * r * .8 + q * r * .32)], y - .001, SALVIA, SALVIA2)
        self.chapa(curva(lambda a: r * (.72 + .3 * abs(math.sin(2.5 * a))), 20, x, z), y - .002, tom_hex(cor, .92), cor)
        self.chapa(curva(lambda a: r * .32, 8, x, z), y - .003, miolo)


# ---------- quarto ----------
def cama():
    m = Movel(21, .035)
    for s in (-1, 1):
        for y, h in ((.89, .86), (-.89, .56)):  # colunas torneadas
            m.gira([(.03, 0, .75), (.036, .03), (.026, .06, .85), (.04, .11, 1.05), (.04, .33), (.028, .36, .85), (.042, .395, 1.08), (.03, .43, .9), (.036, h - .1), (.025, h - .06, .85), (.04, h - .035, 1.08)], 8, PAU, PAU2, (s * .5, y, 0), tampa=False)
            m.bola((s * .5, y, h + .022), .04, DOURADO, DOURADO2, 8, 5)
        m.tabua((s * .5, 0, .235), (.05, 1.72, .14), PAU, PAU2, .014, 2)
        m.veio((s * .525, 0, .235), (0, s, 0), UP, 1.6, .1, PAU, 3)
    # cabeceira: arco com moldura, ripas claras e coracao
    fora = lambda k, z0: espelha([(.47 - k, z0), (.47 - k, .66 - k * .6), (.4 - k * .9, .735 - k), (.3 - k * .6, .775 - k), (.2 - k * .4, .845 - k), (.1, .885 - k), (0, .895 - k)])
    m.recorte(fora(0, .26), .86, .92, PAU, PAU2, .014, verso=True)
    m.recorte(fora(.055, .3), .85, .865, PAU_E, PAU, .006, fundo=False)
    for i in range(6):
        x = (i - 2.5) * .13
        m.ripa((x, .862, .53 + .055 * math.cos(x * 4.4)), DIR, UP, .1, .44 + .11 * math.cos(x * 4.4), .024, MEL, .012, '#ffdca6')
    m.recorte(coracao(0, .67, .068), .815, .845, TERRACOTA, TERRACOTA2, .012)
    # peseira
    pe = lambda k, z0: espelha([(.47 - k, z0), (.47 - k, .4 - k * .6), (.36 - k, .455 - k), (.2, .49 - k), (0, .5 - k)])
    m.recorte(pe(0, .14), -.92, -.86, PAU, PAU2, .014, verso=True)
    m.recorte(pe(.05, .19), -.926, -.91, PAU_E, PAU, .005, fundo=False)
    for x in (-.28, 0, .28):
        m.ripa((x, -.926, .31), DIR, UP, .24, .2, .014, MEL, .012, '#f3c58c')
    m.recorte(coracao(0, .315, .045, 4), -.952, -.938, TERRACOTA, TERRACOTA2, .008, fundo=False)
    # colchao e lencol
    m.fofa((0, 0, .31), (.96, 1.7, .2), CLARO, '#fffaf0', .06, 2)
    # colcha de retalhos: cada quadrado e' estufado e tem a sua estampa
    perfil = [(0, CAMA), (.2, CAMA - .001), (.37, CAMA - .004), (.45, CAMA - .02), (.505, CAMA - .06), (.53, .29), (.548, .17)]
    ds = [0]
    for a, b in zip(perfil, perfil[1:]):
        ds.append(ds[-1] + math.dist(a, b))

    def corte(t):
        d = abs(t) * ds[-1]
        i = next(i for i in range(len(ds) - 1) if d <= ds[i + 1] + 1e-9)
        k = (d - ds[i]) / (ds[i + 1] - ds[i])
        a, b = perfil[i], perfil[i + 1]
        n = Vector((b[1] - a[1], a[0] - b[0])).normalized() * -1
        return Vector(((a[0] + (b[0] - a[0]) * k), a[1] + (b[1] - a[1]) * k)), n, math.copysign(1, t)
    cores = [TERRACOTA2, '#fff0cf', TEAL2, MOSTARDA2, ROSINHA2, '#b4d99a', '#fff0cf', '#f3b28a']
    nu, nv, y0, y1 = 8, 7, -.845, .34

    def colcha(u, v, sobe=0.0):
        p, n, s = corte(2 * u - 1)
        y = y0 + (y1 - y0) * v
        onda = max(0, abs(2 * u - 1) - .7) * .05 * math.sin(v * 24 + s)
        return Vector((s * (p.x + n.x * sobe + onda), y, p.y + n.y * sobe))
    ant = {}
    for i in range(nu):
        for j in range(nv):
            q = [c for c in range(len(cores)) if cores[c] not in (ant.get((i - 1, j)), ant.get((i, j - 1)), ant.get((i - 1, j - 1)))]
            c = cores[q[(i * 3 + j * 5) % len(q)]]
            ant[i, j] = c
            alto = lambda a, b: .013 * (1 - (2 * a - 1) ** 4) * (1 - (2 * b - 1) ** 4)
            m.grade(lambda a, b: colcha((i + a) / nu, (j + b) / nv, alto(a, b) - .002), 3, 3, tom_hex(c, .97), c, lambda a, b: .84 if min(a, b, 1 - a, 1 - b) < .01 else m.r.uniform(.98, 1.03))
            if 1 < i < 6 and (i + j) % 2 == 0:  # florzinha aplicada
                p = colcha((i + .5) / nu, (j + .5) / nv, .0145)
                k = 10
                cor = '#ffffff' if c not in ('#fff0cf',) else (TERRACOTA, TEAL)[j % 2]
                m.add([p + Vector(((.042 if t % 2 else .024) * math.cos(math.tau * t / k), (.042 if t % 2 else .024) * math.sin(math.tau * t / k), 0)) for t in range(k)], [tuple(range(k))], [tom(rgb(cor), .97)] * k, [UP] * k)
                m.add([p + Vector((.013 * math.cos(math.tau * t / 6), .013 * math.sin(math.tau * t / 6), .0015)) for t in range(6)], [tuple(range(6))], [rgb(MOSTARDA)] * 6, [UP] * 6)
    for s in (0, 1):
        m.varre([colcha(s, v / 8) for v in range(9)], redondo(.011, 4), TERRACOTA, ref=(0, 0, 1), ch=0, var=0)
    m.varre([colcha(u / 12, 0, .004) for u in range(13)], redondo(.011, 4), TERRACOTA, ref=(0, 1, 0), ch=0, var=0)
    # dobra do lencol sobre a colcha, com barra bordada
    dob = [(y1 - .035, .012), (y1 - .045, .026), (y1 - .02, .034), (y1 + .07, .032), (y1 + .15, .02), (y1 + .17, .002)]
    for a, b, c, t in ((0, 1, CLARO, None), (1, 2, '#fff6e2', None), (2, 3, TERRACOTA2, None), (3, 5, '#fff6e2', '#ffffff')):
        def S(u, v, a=a, b=b):
            k = a + (b - a) * v
            i = min(int(k), b - 1)
            f = k - i
            y, h = dob[i][0] + (dob[i + 1][0] - dob[i][0]) * f, dob[i][1] + (dob[i + 1][1] - dob[i][1]) * f
            p, n, s = corte(2 * u - 1)
            return Vector((s * (p.x + n.x * h), y + .004 * math.sin(u * 40), p.y + n.y * h))
        m.grade(S, 14, b - a, c, t)
    # travesseiros: um grande e a almofadinha
    T = girar((0, .66, CAMA - .035), 14, 0, 0)
    m.fofo((0, 0, 0), .37, .165, .15, '#f4e3c4', '#fffdf6', .09, T, '#f0b7a6')
    T = girar((-.3, .47, CAMA + .02), 38, 0, -14)
    m.fofo((0, 0, 0), .12, .1, .075, TERRACOTA, TERRACOTA2, .05, T, '#ffe6b8', [(0, 0)])
    m.pe(.12, .74)
    modelo('bed', [m.obj()])


def armario():
    m = Movel(22, .035)
    cr, cr2 = '#f0d8ac', '#fff4dc'
    for s in (-1, 1):
        for y in (-.17, .2):
            m.gira([(.026, 0, .75), (.04, .03), (.045, .06, 1.05), (.034, .1, .85), (.05, .13)], 10, PAU, PAU2, (s * .41, y, 0))
    m.bloco((0, .02, .15), (.98, .48, .07), PAU_E, PAU, .014)
    m.bloco((0, .03, .72), (.92, .43, 1.1), PAU, PAU2, .02)
    for s in (-1, 1):  # colunas da frente e laterais com almofadas
        m.gira([(.03, .19), (.036, .22, 1.05), (.024, .25, .85), (.028, .72), (.024, 1.18, .85), (.036, 1.21, 1.05), (.03, 1.25)], 8, PAU, PAU2, (s * .455, -.19, 0), tampa=False)
        for z, h in ((.94, .56), (.42, .34)):
            m.painel((s * .46, .03, z), .36, h, PAU, PAU2, .05, (0, s, 0), MEL, '#f3c58c')
        # portas creme com moldura
        m.painel((s * .212, -.186, .82), .405, .8, cr, cr2, .042, miolo='#f6e3bd', miolo2='#fffaf0')
        m.painel((s * .212, -.186, .3), .405, .19, cr, cr2, .03, miolo='#f6e3bd', miolo2='#fffaf0')
        m.alca((s * .212, -.205, .3), .1)
        m.puxador((s * .04, -.204, .8))
        for z in (.55, 1.1):
            m.bloco((s * .418, -.2, z), (.016, .012, .06), DOURADO, DOURADO2, .004)
    # ramo pintado: porta esquerda; espelho oval na direita
    y = -.207
    m.varre([(-.21, y, .52), (-.235, y, .66), (-.19, y, .82), (-.215, y, 1.0), (-.205, y, 1.1)], redondo(.006, 4), SALVIA, ch=0, ref=(1, 0, 0))
    for x, z, r, c in ((-.205, 1.08, .05, TERRACOTA2), (-.25, .93, .042, ROSINHA2), (-.165, .86, .048, MOSTARDA2), (-.25, .72, .05, TERRACOTA2), (-.175, .62, .042, '#ffffff')):
        m.florida(x, z, r, y - .003, c, MOSTARDA if c != MOSTARDA2 else TERRACOTA)
    o = lambda k: [(.212 + .125 * k * math.cos(math.tau * i / 22), .84 + .27 * k * math.sin(math.tau * i / 22)) for i in range(22)]
    m.recorte(o(1.1), y - .014, y + .006, DOURADO, DOURADO2, .008, fundo=False)
    m.chapa(o(.95), y - .0155, '#8fc7d6', '#dff6f6')
    for d, w in ((-.05, .03), (.0, .012)):
        m.chapa([(.17 + d, .74), (.17 + d + w, .74), (.27 + d + w, .97), (.27 + d, .97)], y - .0165, '#f4fffd')
    # cornija em arco com flor entalhada
    m.bloco((0, .02, 1.29), (1.0, .5, .05), PAU, PAU2, .016)
    m.recorte(espelha([(.49, 1.31), (.5, 1.36), (.4, 1.38), (.3, 1.42), (.16, 1.475), (0, 1.49)]), -.235, .23, PAU, PAU2, .018, verso=True)
    m.recorte(espelha([(.4, 1.325), (.3, 1.375), (.15, 1.425), (0, 1.44)]), -.246, -.23, PAU_E, PAU, .005, fundo=False)
    m.recorte(coracao(0, 1.385, .038, 4), -.262, -.24, TERRACOTA, TERRACOTA2, .008, fundo=False)
    # em cima: caixa de chapeu com laco
    m.gira([(.125, 1.44, .75), (.13, 1.46), (.13, 1.56), (.138, 1.562, .8), (.14, 1.6, 1.05), (.13, 1.612, 1.05), (0, 1.618)], 18, MENTA, MENTA2, (.27, .06, 0))
    m.gira([(.1325, 1.49), (.1325, 1.52)], 18, '#fff4dc', loc=(.27, .06, 0), tampa=False, var=0)
    for g in (0, 90):
        m.varre([Vector((.27, .06, 0)) + Vector((math.cos(math.radians(g)) * x, math.sin(math.radians(g)) * x, z)) for x, z in ((-.143, 1.57), (-.141, 1.612), (0, 1.624), (.141, 1.612), (.143, 1.57))], ret(.022, .006, .002), TERRACOTA2, ref=(-math.sin(math.radians(g)), math.cos(math.radians(g)), 0), ch=0, var=0)
    for s in (-1, 1):
        m.bola((.27 + s * .035, .06, 1.64), (.036, .018, .02), TERRACOTA, TERRACOTA2, 8, 4)
    # manta dobrada
    for i, (c, t) in enumerate(((ROSINHA, ROSINHA2), (CLARO, CLARO2))):
        m.fofa((-.23, .06, 1.44 + i * .045), (.34 - i * .02, .3, .05), c, t, .022)
    m.pe(.14, .72)
    modelo('wardrobe', [m.obj()])


# ---------- sala ----------
def tv():
    m, s_ = Movel(23, .03), Movel(1, 0)
    for s in (-1, 1):  # pes de palito
        for y in (-.09, .1):
            m.varre([(s * .19, y, .09), (s * .25, y * 1.25, 0)], redondo(.018, 7), PAU, PAU2, ref=(0, 1, 0), esc=[1.1, .7], ch=.004)
    m.fofa((0, .01, .3), (.7, .33, .44), TERRACOTA, TERRACOTA2, .08, 4)
    # costas e respiro
    m.fofa((0, .16, .3), (.5, .08, .3), '#a5473a', TERRACOTA, .05, 2)
    for i in range(4):
        m.bloco((0, .2, .22 + i * .05), (.3, .012, .018), '#6d3029', ch=.005)
    # moldura da tela: retangulo de cantos redondos com aro creme; a tela fica atras dela
    def rr(hx, hz, r, x, z, n=4):
        return [(x + sx * (hx - r) + r * math.cos(math.radians(90 * q + 90 * i / n)), z + sz * (hz - r) + r * math.sin(math.radians(90 * q + 90 * i / n)))
                for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for i in range(n + 1)]
    A, B, C_ = rr(.232, .178, .06, -.08, .3), rr(.222, .168, .055, -.08, .3), rr(.187, .127, .045, -.08, .3)
    n = len(A)
    vs = [(x, y, z) for q, y in ((A, -.13), (A, -.18), (B, -.2), (C_, -.216), (C_, -.17)) for x, z in q]
    m.peca(vs, [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for k in range(4) for i in range(n)], '#ecd3a4', '#fff6e0', solto=None,
           tons=[.8] * n + [.95] * n + [1.04] * n + [.95] * n + [.4] * n, var=0)
    s_.bloco((-.08, -.19, .3), (.4, .02, .28), '#7fb9c4', '#c5e8e8', .003)
    # painel de botoes
    m.fofa((.245, -.158, .3), (.13, .03, .34), '#ecd3a4', '#fff6e0', .014)
    for z, r in ((.41, .036), (.31, .028)):
        m.gira([(r, 0, .8), (r * 1.02, .014), (r * .8, .024, 1.1), (0, .026, 1.1)], 12, DOURADO, DOURADO2, M=girar((.245, -.172, z), 90))
        m.bloco((.245, -.201, z + r * .4), (.007, .006, r * .8), '#7d4a2b', ch=.002)
    for i in range(4):
        m.bloco((.245, -.174, .235 - i * .024), (.08, .006, .01), '#a5784c', ch=.003)
    # antena de bigode com bolinhas e a flor em cima
    m.gira([(.055, .5, .8), (.05, .53), (.025, .55), (0, .555)], 10, '#a5473a', TERRACOTA)
    for s in (-1, 1):
        m.varre([(s * .012, 0, .54), (s * .14, 0, .78)], redondo(.0065, 4), '#9aa7a5', '#dfe7e2', ref=(0, 1, 0), ch=0)
        m.bola((s * .145, 0, .79), .021, DOURADO, DOURADO2, 8, 5)
    m.pe(.08, .8)
    modelo('tv', [m.obj()], screen=([s_.obj()], (-.08, -.19, .3)))


def pezinho(m, x, y, h, r=.032, seg=9):
    """Pe' torneado de movel baixo."""
    m.gira([(r * .62, 0, .75), (r * .8, h * .15), (r * .6, h * .3, .85), (r * 1.1, h * .6, 1.06), (r * .8, h * .85, .9), (r * 1.15, h)], seg, PAU, PAU2, (x, y, 0), tampa=False)


def rack():
    m = Movel(24, .04)
    for s in (-1, 1):
        for y in (-.15, .15):
            pezinho(m, s * .42, y, .1)
    m.bloco((0, 0, .235), (.94, .4, .27), PAU, PAU2, .018)
    m.tabua((0, 0, RACK - .025), (1.0, .46, .05), PAU, '#e8ae74', .018, 6, True)
    for s in (-1, 1):  # portas de palhinha e nicho no meio
        m.painel((s * .325, -.2, .235), .25, .22, PAU, PAU2, .03, miolo='#efd6a2', miolo2='#fbe9c2')
        for i in range(5):  # trama
            m.ripa((s * .325 + (i - 2) * .034, -.2225, .235), DIR, UP, .006, .14, .003, '#c9a05f', .001, var=0)
        for i in range(4):
            m.ripa((s * .325, -.2235, .235 + (i - 1.5) * .034), DIR, UP, .17, .006, .003, '#c9a05f', .001, var=0)
        m.puxador((s * .215, -.221, .235), r=.014)
        m.painel((s * .47, 0, .235), .33, .2, PAU, PAU2, .035, (0, s, 0), MEL, '#f3c58c')
    m.bloco((0, -.195, .235), (.36, .02, .23), '#5f3820', '#7d4a2b', .004)
    m.bloco((0, -.2, .24), (.36, .03, .014), MEL, MEL2, .004)
    for i, c in enumerate((TEAL, MOSTARDA, TERRACOTA)):  # discos e fitas no nicho
        m.bloco((-.08, -.208, .137 + i * .024), (.16 - i * .015, .03, .02), c, None, .005)
    m.livro(.08, -.2, .125, .03, .03, .09, SALVIA)
    m.livro(.115, -.2, .125, .032, .03, .1, '#8a78b8')
    m.fofa((-.04, -.21, .275), (.15, .03, .05), '#5b6670', '#98a6ac', .01)
    m.prego((-.085, -.226, .275), FRENTE, .009, TERRACOTA2)
    m.varre([(.05, -.21, .26), (.085, -.21, .265), (.12, -.21, .262)], redondo(.014, 6), '#5b6670', '#98a6ac', ref=(0, 1, 0))
    # paninho de croche' sob a TV
    k = 40
    m.add([Vector((.4 * (1 if q else .0) * 1 * math.cos(math.tau * i / k) * (1 + (.035 * math.cos(math.tau * i * 10 / k) if q else 0)), .19 * (1 if q else 0) * math.sin(math.tau * i / k) * (1 + (.05 * math.cos(math.tau * i * 10 / k) if q else 0)), RACK + (.003 if q else .004))) for q in (0, 1) for i in range(k)],
          [(i, k + i, k + (i + 1) % k) for i in range(k)], [rgb('#fff6e2')] * k + [tom(rgb('#f6dfb4'), 1.02)] * k, [UP] * (2 * k))
    m.pe(.12, .7)
    modelo('tvstand', [m.obj()])


def sofa():
    m = Movel(25, .025)
    for s in (-1, 1):
        for y in (-.24, .24):
            pezinho(m, s * .58, y, .09, .036)
    m.fofa((0, .01, .155), (1.28, .6, .15), tom_hex(SALVIA, .85), SALVIA, .035)
    # encosto curvo: corpo e dois almofadoes
    m.fofa((0, .235, .42), (1.26, .17, .6), SALVIA, SALVIA2, .08, 3)
    m.varre([(x, .235 - .003, .722 + .001) for x in (-.55, -.2, .2, .55)], redondo(.01, 4), CLARO, ref=(0, 1, 0), ch=0, var=0)
    E = lambda s: girar((s * .278, .15, .5), 82)
    for s in (-1, 1):
        m.fofo((0, 0, 0), .275, .195, .085, SALVIA, SALVIA2, .08, E(s), CLARO, [(-.1, .04), (.1, .04), (0, -.05)], 3)
        # assento
        m.fofo((s * .279, -.075, ASSENTO - .145), .277, .235, .142, '#79aa79', '#b9dba6', .07, None, CLARO, n=3, funda=.7)
        # braco enrolado: contorno de voluta, com vivo e roseta
        X = s * .625
        cont = [(.06, .09), (.062, .4)] + [(.018 + .088 * math.cos(math.radians(a)), .445 + .088 * math.sin(math.radians(a))) for a in (-25, 5, 35, 65, 95, 125, 155, 185, 215)] + [(-.062, .38), (-.06, .09)]
        P = [(X + s * x, z) for x, z in cont]
        P = P if s > 0 else P[::-1]
        m.recorte(P, -.305, .27, SALVIA, SALVIA2, .022, verso=True)
        m.varre([(x, -.3, z) for x, z in P], redondo(.0085, 4), CLARO, ref=(0, 1, 0), ch=0, var=0)
        m.prego((X + s * .018, -.305, .445), FRENTE, .032, CLARO2, .4, 10)
        m.prego((X + s * .018, -.316, .445), FRENTE, .014, TERRACOTA, .6, 6)
    # costas (o sofa vive de costas para a camera): costura e botoes
    for x in (-.4, -.13, .13, .4):
        m.prego((x, .32, .5), (0, 1, 0), .02, CLARO, .5, 8)
    for x in (-.265, 0, .265):
        m.varre([(x, .322, .2), (x, .325, .42), (x, .322, .64)], redondo(.0055, 4), tom_hex(SALVIA, .78), ref=(1, 0, 0), ch=0, var=0)
    # manta listrada caida sobre o encosto, com franja dos dois lados
    x0, x1 = .18, .5
    per = [(.118, .47), (.12, .6), (.135, .7), (.18, .743), (.25, .748), (.31, .72), (.334, .62), (.337, .47), (.336, .34)]
    lis = [TERRACOTA2, '#fff3d8', MOSTARDA2, '#fff3d8', TERRACOTA2, '#fff3d8', MOSTARDA2]
    for k in range(7):
        S = lambda u, v: (x0 + (x1 - x0) * (k + u) / 7 + .012 * math.sin(v * 9), *[a + (b - a) * (v * 8 - min(7, int(v * 8))) for a, b in zip(per[min(7, int(v * 8))], per[min(7, int(v * 8)) + 1])])
        m.grade(S, 1, 8, lis[k], lis[k], lambda u, v: .92 + .1 * abs(math.sin(v * 20)))
        for u in (.25, .75):
            for v, q in ((0, -1), (1, 1)):
                p = Vector(S(u, v))
                m.varre([p, p + Vector((0, q * .004, -.045))], redondo(.007, 3), lis[k], ref=(1, 0, 0), ch=0, var=0)
    # almofadas soltas
    m.fofo((0, 0, 0), .125, .12, .09, MOSTARDA, MOSTARDA2, .045, girar((-.42, .06, ASSENTO + .1), 70, 0, 16), '#fff3d8', [(0, 0)])
    m.fofo((0, 0, 0), .105, .1, .08, TERRACOTA, TERRACOTA2, .05, girar((-.24, .02, ASSENTO + .075), 62, 0, -14), '#fff3d8', [(0, 0)])
    m.pe(.12, .7)
    modelo('sofa', [m.obj()])


def tapete():
    """Tapete de croche' em aneis, com petalas e barrado."""
    m = Movel(26, .02)
    n = 48

    def anel(r0, r1, cor, cor2, onda=None, z=.03, voltas=2):
        """Faixa de croche': cada volta tem a cristinha no meio."""
        vs, cs = [], []
        pr = []
        for k in range(voltas):
            a, b = r0 + (r1 - r0) * k / voltas, r0 + (r1 - r0) * (k + 1) / voltas
            pr += [(a, z - .005, .88), ((a + b) / 2, z + .003, 1.03)]
        pr.append((r1, z - .005, .88))
        for q, h, t in pr:
            for i in range(n):
                g = math.tau * i / n
                f = 1 + (onda(g) * (q - r0) / (r1 - r0) if onda else 0)
                vs.append(Vector((q * f * math.cos(g), q * f * math.sin(g), h)))
                cs.append(tom(mistura(rgb(cor), rgb(cor2), i % 2 * .6), t))
        m.add(vs, [(j * n + i, j * n + n + i, j * n + n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(pr) - 1) for i in range(n)], cs, [ZERO] * len(vs))
    anel(.001, .12, MOSTARDA, MOSTARDA2)
    anel(.12, .4, '#f6e2b8', '#fff3d6', voltas=4, z=.026)
    anel(.4, .5, TERRACOTA, TERRACOTA2, voltas=2)
    anel(.5, .66, '#f6e2b8', '#fff3d6', voltas=3, z=.028)
    anel(.66, .74, MOSTARDA, MOSTARDA2, voltas=1)
    anel(.74, .85, TEAL, TEAL2, voltas=2)
    # barrado de leques
    k = 36
    for i in range(k):
        a = math.tau * i / k
        c = Vector((.85 * math.cos(a), .85 * math.sin(a), 0))
        vs = [c + UP * .027] + [c + Vector((.052 * math.cos(a + math.radians(g)), .052 * math.sin(a + math.radians(g)), .012)) for g in (-95, -50, 0, 50, 95)]
        t = rgb('#fff3d6' if i % 2 else TEAL2)
        m.add(vs, [(0, j, j + 1) for j in range(1, 5)], [tom(t, .85)] + [t] * 5, [UP] * 6)
        m.add([v for v in vs[1:]] + [Vector((v.x, v.y, 0)) for v in vs[1:]], [(j + 1, j, j + 5, j + 6) for j in range(4)], [tom(t, .7)] * 10, [ZERO] * 10)
    # flor de oito petalas no centro
    for i in range(8):
        a = math.tau * i / 8
        d, q = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        pts = [(.13, 0), (.19, -.05), (.27, -.062), (.335, -.035), (.35, 0), (.335, .035), (.27, .062), (.19, .05)]
        c0, c1 = (TEAL, TEAL2) if i % 2 else (TERRACOTA, TERRACOTA2)
        vs = [d * x + q * y + UP * .0315 for x, y in pts]
        m.add(vs + [d * .245 + UP * .037], [(j, (j + 1) % 8, 8) for j in range(8)], [tom(rgb(c0), .95)] * 8 + [rgb(c1)], [ZERO] * 9)
    modelo('rug', [m.obj()])


def vaso():
    """Costela-de-adao num vaso de barro pintado, com pratinho."""
    m = Movel(27, .03)
    m.gira([(.13, 0, .75), (.185, .012), (.195, .035, 1.05), (.18, .035, .8), (.13, .02, .6)], 18, '#b5533c', '#e58f70')
    m.gira([(.12, .02, .7), (.13, .04), (.165, .17), (.178, .235), (.18, .24, .8), (.2, .25, 1.05), (.203, .3, 1.08), (.19, .315, 1.1), (.17, .31, .85), (.165, .28, .6)], 20, '#c56247', '#f0a27f', tampa=False)
    m.gira([(.166, .285), (.08, .3), (0, .305)], 16, '#5d3b27', '#7d5539', var=0)
    for i in range(12):  # triangulinhos pintados
        a0, a1 = math.tau * (i + .08) / 12, math.tau * (i + .92) / 12
        p = lambda a, q, z: Vector((q * math.cos(a), q * math.sin(a), z))
        am = (a0 + a1) / 2
        m.add([p(a0, .1445, .085), p(a1, .1445, .085), p(am, .1705, .165)], [(0, 1, 2)], [rgb('#fff0cf')] * 3, [ZERO] * 3)
    m.gira([(.1735, .188), (.1775, .205)], 20, '#fff0cf', tampa=False, var=0)

    def monstera(b, giro, incl, e, talo):
        g = math.radians(giro)
        rad = Vector((math.cos(g), math.sin(g), 0))
        lado = UP.cross(rad)
        ponta = Vector(b) + rad * talo[0] + UP * talo[1]
        m.varre([b, Vector(b) + rad * talo[0] * .35 + UP * talo[1] * .6, ponta], redondo(.0085, 4), '#4d8a3e', '#8cc85a', ref=lado, ch=0, var=0)
        meia = [(-.05, .0), (-.07, .06), (-.02, .12), (.045, .135), (.05, .07), (.075, .068), (.095, .125), (.15, .11), (.145, .055), (.168, .052), (.195, .085), (.245, .045), (.29, 0)]
        i0 = math.radians(incl)
        c0, c1 = rgb('#2f7a3c'), rgb('#86cc5c')
        k = m.r.uniform(.88, 1.12)
        for s in (-1, 1):
            vs, cs = [], []
            for x, y in meia + [(x, 0) for x, _ in meia[1:-1]][::-1]:
                gg = i0 - max(0, x) * 2.6
                d = rad * math.cos(gg) + UP * math.sin(gg)
                nn = UP * math.cos(gg) - rad * math.sin(gg)
                vs.append(ponta + (d * x + lado * s * y - nn * (y * y * 2.2) + nn * y * .22) * e)
                cs.append(tom(mistura(c0, c1, .25 + 2.2 * x + (0 if y else .35)), k))
            n1 = len(meia)
            # triangulos entre a borda e a nervura
            fs = []
            for q in range(n1 - 1):
                a, b_ = q, q + 1
                ma = 0 if q == 0 else (n1 - 1 if q == n1 - 1 else len(vs) - q)
                mb = n1 - 1 if q + 1 == n1 - 1 else len(vs) - (q + 1)
                f = tuple(dict.fromkeys((a, b_, mb, ma)))
                if len(f) > 2:
                    fs.append(f if s < 0 else f[::-1])
            luz = (UP * .8 + rad * .5).normalized()
            m.add(vs, fs, cs, [luz] * len(vs))
            m.add(vs, [f[::-1] for f in fs], [tom(c, .62) for c in cs], [(rad * .6 - UP * .3).normalized()] * len(vs))
    for giro, incl, e, t in ((-90, 30, .78, (.085, .2)), (-30, 34, .8, (.1, .3)), (30, 40, .78, (.08, .36)), (95, 40, .72, (.06, .42)), (150, 36, .78, (.09, .34)), (212, 32, .82, (.1, .26)),
                             (-62, 55, .78, (.05, .46)), (178, 60, .72, (.04, .5)), (55, 62, .66, (.03, .54)), (-120, 48, .74, (.07, .38))):
        e *= .84
        monstera((.03 * math.cos(math.radians(giro)), .03 * math.sin(math.radians(giro)), .3), giro, incl, e, t)
    m.pe(.06, .75)
    modelo('plantpot', [m.obj()])


def globo(m, x, y, z, e=1.0):
    m.gira([(.055 * e, 0, .8), (.05 * e, .014 * e), (.014 * e, .025 * e), (.012 * e, .05 * e)], 10, PAU, PAU2, (x, y, z))
    c = Vector((x, y, z + .125 * e))
    m.bola(c, .07 * e, '#4b9fc4', '#a5e0ea', 10, 6)
    for lon, lat, r in ((-95, 25, .034), (-60, -10, .028), (-120, -25, .024), (-20, 30, .03)):  # ilhas
        a, b = math.radians(lon), math.radians(lat)
        o = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)))
        m.prego(c + o * .0675 * e, o, r * e, '#7cc65a', .16, 7)
    m.varre([c + Vector((q[0] * e, 0, q[1] * e)) for q in arco(0, 0, .083, -80, 100, 9)], ret(.012 * e, .008 * e, .002), DOURADO, DOURADO2, ref=(0, 1, 0), ch=0)


def cacto(m, x, y, z, e=1.0, vaso_=(TERRACOTA, TERRACOTA2)):
    m.pote((x, y, z), .055 * e, .075 * e, *vaso_, 9)
    m.gira([(.03 * e, .06 * e, .8), (.044 * e, .09 * e), (.046 * e, .13 * e), (.034 * e, .17 * e, 1.08), (0, .185 * e, 1.12)], 10, '#4f9a55', '#a2d57f', (x, y, z), onda=lambda a, h: 1 + .1 * math.cos(5 * a))
    m.flor((x, y - .005 * e, z + .182 * e), (0, -.4, 1), 5, .028 * e, .014 * e, '#f0709a', '#ffc0d4', 30, -10, ('#f2a52e', '#ffe38a'), .009 * e, .008 * e)


def cesto(m, c, d, cor='#c99654', top='#f0cb8b', recheio=None):
    """Cesto trancado de cantos redondos, com alcas."""
    x, y, z = c
    hx, hy, h = d[0] / 2, d[1] / 2, d[2]
    voltas = 3
    for k in range(voltas):
        z0, z1 = z + h * k / voltas, z + h * (k + 1) / voltas
        q = .9 + .1 * k / voltas
        vs, fs = anel_macio([(hx * q - .006, hy * q - .006, .04, z0), (hx * q + .003, hy * q + .003, .045, (z0 + z1) / 2), (hx * q - .004, hy * q - .004, .04, z1)], y, 2)
        vs = [(vx + x, vy, vz) for vx, vy, vz in vs]
        m.peca(vs, fs[:-2] + ([fs[-1]] if k == voltas - 1 else []), cor, top if k == voltas - 1 else None, tons=[(.8 if (i + k) % 2 else 1.06) for _ in range(3) for i in range(12)], solto=None)
    m.vivo(hx, hy, .045, h, tom_hex(top, .95), girar((x, y, z)), .013, 2)
    if recheio:
        m.fofo((x, y, z + h - .02), hx * .82, hy * .8, .05, *recheio, .04)


def estante():
    m = Movel(28, .035)
    xs = .47
    for s in (-1, 1):
        for y in (-.12, .13):
            pezinho(m, s * .43, y, .07, .03, 6)
        m.bloco((s * (xs - .02), .005, .68), (.04, .33, 1.22), PAU, PAU2, .012)
        m.painel((s * .47, .005, .68), .27, 1.1, PAU, PAU2, .04, (0, s, 0), MEL, '#f3c58c', esp=.014)
    m.bloco((0, .15, .68), (.88, .03, 1.2), PAU_E, '#a5683e', .006)
    zs = (.08, .47, .86)
    for z in zs:
        m.tabua((0, 0, z + .015), (.88, .32, .034), PAU, '#efb97f', .008, 3)
    m.tabua((0, .003, 1.285), (.985, .36, .045), PAU, '#efb97f', .016, 5)
    # barra recortada
    n = 7
    pts = [(-.43, 1.265), (-.43, 1.225)] + [p for i in range(n) for p in [(-.43 + .86 * (i + (1 - math.cos(math.radians(a))) / 2) / n, 1.225 - .028 * math.sin(math.radians(a))) for a in (50, 130, 180)]] + [(.43, 1.265)]
    m.recorte(pts, -.165, -.145, PAU, PAU2, .004)
    # em baixo: cestos
    cesto(m, (-.215, -.01, .115), (.37, .25, .2), recheio=(TERRACOTA, TERRACOTA2))
    cesto(m, (.215, -.01, .115), (.37, .25, .17), '#b98a5a', '#e8c08a', (TEAL, TEAL2))
    for x, y, c in ((.13, -.04, MOSTARDA2), (.23, .02, ROSINHA2), (.3, -.05, '#fff3d8')):  # novelos
        m.bola((x, y, .32), .055, tom_hex(c, .85), c, 8, 5)
        for g in (20, 110):
            a = math.radians(g)
            m.varre([Vector((x, y, .32)) + (Vector((math.cos(a), math.sin(a), 0)) * math.cos(t) + UP * math.sin(t)) * .056 for t in [math.pi * i / 5 for i in range(6)]], redondo(.004, 3), tom_hex(c, .78), ref=UP.cross(Vector((math.cos(a), math.sin(a), .01))), ch=0, var=0)
    # meio: livros e globo
    m.livros(-.42, .13, -.01, .505, .28)
    globo(m, .3, -.02, .505, 1.15)
    # em cima: cacto, porta-retrato, livros
    m.livros(.02, .43, -.01, .895, .27)
    cacto(m, -.34, -.03, .895, 1.05)
    M = girar((-.14, -.03, .895), -10)
    m.bloco((0, 0, .1), (.17, .02, .2), DOURADO, DOURADO2, .008, M=M)
    m.chapa([(-.065, .03), (.065, .03), (.065, .17), (-.065, .17)], -.0115, '#8fd3ea', '#e4f7f2', M)
    m.chapa([(-.065, .03), (.065, .03), (.065, .075), (.01, .095), (-.065, .06)], -.0125, '#6bb558', '#9ad66e', M)
    m.chapa(coracao(.0, .125, .026, 3), -.013, TERRACOTA, TERRACOTA2, M)
    # no topo: jarro com ramos secos e livros deitados
    for i, (c, w) in enumerate((('#4c6f9e', .22), (MOSTARDA, .2), (TERRACOTA, .18))):
        z = 1.308 + i * .036
        m.bloco((.25, .0, z + .018), (w, .2 - i * .01, .034), c, None, .008, (0, 0, i * 7 - 6))
        m.bloco((.25, -.004, z + .018), (w - .02, .2 - i * .01, .022), '#fff3d8', None, .004, (0, 0, i * 7 - 6))
    m.gira([(.04, 0, .8), (.07, .02), (.08, .06), (.06, .11, .95), (.03, .14, .9), (.036, .16, 1.1), (.028, .162, .7)], 12, MENTA, MENTA2, (-.26, .0, 1.308))
    for i in range(4):
        a = math.tau * i / 4 + .5
        p = Vector((-.26, 0, 1.45))
        q = p + Vector((math.cos(a) * .06, math.sin(a) * .04, .13 + .03 * (i % 3)))
        m.varre([p, (p + q) / 2 + UP * .02, q], redondo(.004, 3), '#a98a4a', '#d9bf72', ch=0, var=0)
        m.bola(q, (.02, .02, .03), ('#e8b04a', '#f0a08a', '#fff0cf')[i % 3], ('#ffdc86', '#ffd0bd', '#ffffff')[i % 3], 6, 4)
    m.pe(.12, .72)
    modelo('shelf', [m.obj()])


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
    """Paisagem em camadas: mar, sol, ilha com arvore e barquinho."""
    m = Movel(29, .03)
    # moldura: perfil arredondado correndo em volta
    for (x0, z0, x1, z1) in ((-.31, -.21, .31, -.21), (-.31, .21, .31, .21), (-.285, -.235, -.285, .235), (.285, -.235, .285, .235)):
        m.varre([(x0, -.026, z0), (x1, -.026, z1)], ret(.05, .052, .014), PAU, PAU2, ref=(0, 1, 0), ch=.012)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.prego((sx * .285, -.05, sz * .21), FRENTE, .03, DOURADO, .45, 8)
    m.chapa([(-.265, -.19), (.265, -.19), (.265, .19), (-.265, .19)], -.02, '#ffd9a0', '#9fdcea')
    m.recorte(curva(lambda a: .052, 14, .1, .07), -.03, -.02, '#ffb347', '#ffe38a', .006, fundo=False)
    for x, z, e in ((-.14, .12, 1), (.2, .135, .7)):  # nuvens
        m.recorte([(x - .07 * e, z - .015 * e)] + [(x + (.07 * e) * math.cos(math.radians(a)), z - .015 * e + .045 * e * math.sin(math.radians(a)) * (1 + .2 * math.cos(math.radians(3 * a)))) for a in range(0, 181, 20)][:-1], -.032, -.02, '#fff0dc', '#ffffff', .005, fundo=False)
    m.recorte([(-.265, -.19), (.265, -.19), (.265, -.045)] + [(.265 - .053 * i, -.045 + .006 * (-1) ** i) for i in range(1, 10)] + [(-.265, -.045)], -.03, -.02, '#3f9fbd', '#8fe0e2', .004, fundo=False)
    m.recorte([(-.23, -.1), (.02, -.1), (-.01, -.055), (-.08, -.02), (-.15, -.015), (-.21, -.05)], -.04, -.03, '#5fae52', '#a5db72', .006, fundo=False)
    m.varre([(-.13, -.042, -.02), (-.125, -.042, .045)], redondo(.008, 5), PAU_E, PAU, ref=(1, 0, 0), ch=0)
    for x, z, r in ((-.15, .05, .034), (-.1, .055, .034), (-.125, .085, .036)):
        m.recorte(curva(lambda a: r, 10, x, z), -.052, -.04, '#4f9a4c', '#9ad66e', .008, fundo=False)
    m.recorte([(.08, -.105), (.16, -.105), (.185, -.075), (.055, -.075)], -.042, -.03, TERRACOTA, TERRACOTA2, .004, fundo=False)
    m.recorte([(.122, -.068), (.175, -.068), (.122, .01)], -.04, -.03, '#fff0d0', '#ffffff', .003, fundo=False)
    m.recorte([(.112, -.01), (.112, -.068), (.075, -.068)][::-1], -.04, -.03, '#fff0d0', '#ffffff', .003, fundo=False)
    for x in (-.2, -.02, .06, .21):  # marolas
        m.chapa([(x - .03, -.15), (x + .03, -.15), (x + .02, -.143), (x - .02, -.143)], -.0315, '#e9fbf6')
    modelo('picture', [m.obj()])


VIDRO = (.36, -.36, .34)   # meia largura, base e altura onde comeca o arco (o vidro e' desenhado por src/interior.js)


def janela_dentro():
    """Moldura de topo curvo, peitoril com vasinhos e cortina de linho presa dos lados."""
    m = Movel(30, .02)
    a, b, c = VIDRO
    cont = lambda d: espelha([(a + d, b - d), (a + d, c - .08), (a * .9 + d, c + .0 + d * .4), (a * .55 + d * .6, c + .055 + d * .9), (0, c + .075 + d)])
    n = len(cont(0))
    vs = [(x, y, z) for q, y in ((cont(.075), 0), (cont(.075), -.04), (cont(.06), -.055), (cont(.012), -.055), (cont(0), -.045), (cont(0), 0)) for x, z in q]
    m.peca(vs, [(k * n + (i + 1) % n, k * n + i, k * n + n + i, k * n + n + (i + 1) % n) for k in range(5) for i in range(n)], '#f3e3c4', '#fffaf0', solto=None, tons=[.8] * n + [.92] * n + [1.03] * 2 * n + [.9] * n + [.75] * n, var=0)
    m.varre([(0, -.03, b), (0, -.03, c + .07)], ret(.03, .03, .008), '#f3e3c4', '#fffaf0', ch=0, var=0)
    m.varre([(-a, -.028, .02), (a, -.028, .02)], ret(.03, .03, .008), '#fff3dc', '#fffaf0', ref=(0, 1, 0), ch=0, var=0)
    # peitoril e vasinhos
    m.tabua((0, -.085, b - .085), (.98, .17, .04), PAU, '#efb97f', .014, 3)
    m.bloco((0, -.04, b - .125), (.86, .07, .045), PAU, PAU2, .014)
    zp = b - .065
    for x, cor in ((-.2, TERRACOTA2), (.21, '#fff3d8')):
        m.pote((x, -.095, zp), .05, .075, *((TERRACOTA, TERRACOTA2) if x > 0 else (MENTA, MENTA2)), 9)
        m.copa([(x, -.095, zp + .1, .055, .05, .04)], 14, .055, .024, ('#3d8a3c', '#6bb954', '#b4e56c'), fundo=-.5)
        for i, (dx, dz) in enumerate(((-.03, .13), (.035, .125), (.0, .155))):
            m.flor((x + dx, -.125 + .01 * i, zp + dz), (dx * 4, -.7, .7), 5, .03, .016, tom_hex(cor, .85), cor, 18, -25, (MOSTARDA, MOSTARDA2), .008, .007)
    # varao com argolas
    zv = c + .15
    m.varre([(-.6, -.12, zv), (.6, -.12, zv)], redondo(.014, 6), PAU_E, PAU, ref=(0, 1, 0), ch=0)
    for s in (-1, 1):
        m.bola((s * .615, -.12, zv), .028, DOURADO, DOURADO2, 8, 5)
        m.varre([(s * .56, 0, zv), (s * .56, -.12, zv)], redondo(.009, 5), PAU_E, PAU, ref=(1, 0, 0), ch=0)
        # cortina: pregas que se juntam na presilha
        zt, zm, zb = zv - .02, -.08, b - .06
        dentro_ = [(0, .13), (.35, .2), (.62, .385), (.7, .4), (1, .33)]

        def larg(v):
            for (v0, x0), (v1, x1) in zip(dentro_, dentro_[1:]):
                if v <= v1:
                    k = (v - v0) / (v1 - v0)
                    return x0 + (x1 - x0) * k * k * (3 - 2 * k)
            return x1
        pr = 5

        def S(u, v):
            x0, x1 = larg(v), .565 - .035 * math.exp(-((v - .68) / .14) ** 2)
            z = zt + (zb - zt) * v
            f = .022 * (1 - .55 * math.exp(-((v - .68) / .12) ** 2))
            uu = u if s > 0 else 1 - u
            return (s * (x0 + (x1 - x0) * uu), -.115 - f * math.cos(uu * pr * math.tau), z)
        T = lambda u, v: (.86 + .16 * (.5 + .5 * math.cos((u if s > 0 else 1 - u) * pr * math.tau))) * (.82 if abs(v - .68) < .04 else 1)
        m.grade(lambda u, v: S(u, 1 - v), pr * 4, 9, '#fbe9cb', '#fffaf0', lambda u, v: T(u, 1 - v))
        m.varre([S(u / 20, 1) for u in range(21)], redondo(.007, 4), TERRACOTA2, ref=(0, 0, 1), ch=0, var=0)
        xm = (larg(.68) + .53) / 2  # presilha
        m.varre([(s * (xm - .09), -.105, zm - .055), (s * (xm - .06), -.15, zm - .05), (s * (xm + .05), -.155, zm - .02), (s * (xm + .1), -.1, zm + .01)], ret(.032, .012, .004), DOURADO, DOURADO2, ref=(0, 0, 1), ch=0)
        for i in range(4):
            m.gira([(.019, -.005), (.021, .0, 1.1), (.019, .005)], 8, DOURADO, DOURADO2, M=girar((s * (.17 + i * .11), -.12, zv), 0, 90), tampa=False)
    modelo('window', [m.obj()])


# ---------- cozinha ----------
def mesa():
    m = Movel(31, .035)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.gira([(.022, 0, .75), (.03, .03), (.022, .06, .85), (.036, .13, 1.05), (.03, .28), (.024, .33, .85), (.042, .37, 1.06), (.03, .4, .9), (.042, .43)], 10, PAU, PAU2, (sx * .33, sy * .33, 0), tampa=False)
        m.bloco((sx * .33, 0, .45), (.03, .62, .08), PAU, PAU2, .01)
        m.bloco((0, sx * .33, .45), (.62, .03, .08), PAU, PAU2, .01)
    m.fofa((0, 0, MESA - .038), (.9, .9, .05), PAU, '#efb97f', .06, 3)
    for i in range(5):
        m.veio((0, (i - 2) * .17, MESA - .013), DIR, (0, 1, 0), .8, .15, '#efb97f', 2)
    # toalha em losango, com barra e pontas caindo
    H, k = .535, 14

    def T(u, v, h=0):
        a, b = (u - .5) * 2, (v - .5) * 2
        x, y = (a - b) / 2 * H, (a + b) / 2 * H
        x, y = x * 1.0, y * 1.0
        z = MESA - .01 + h
        for e in (0, 1):
            q = (x, y)[e]
            if abs(q) > .455:
                d = abs(q) - .455
                z -= d * 1.0
                q = math.copysign(.455 + d * .12, q)
                x, y = (q, y) if e == 0 else (x, q)
        return Vector((x, y, z))

    def cor(u, v):
        d = min(u, v, 1 - u, 1 - v)
        return rgb('#fff6e2') if d > .16 or d < .03 else rgb(TERRACOTA2) if d < .1 else rgb('#ffe3c4')
    borda = [0, .03, .031, .1, .101, .16, .161, .4, .5, .6, .839, .84, .899, .9, .969, .97, 1]
    vs = [T(u, v) for v in borda for u in borda]
    w = len(borda)
    med = lambda i: (borda[i] + borda[i + 1]) / 2
    for j in range(w - 1):
        for i in range(w - 1):
            if borda[i + 1] - borda[i] < .002 or borda[j + 1] - borda[j] < .002:
                continue
            c = cor(med(i), med(j))
            q = [vs[j * w + i], vs[j * w + i + 1], vs[j * w + w + i + 1], vs[j * w + w + i]]
            m.add(q, [(0, 1, 2, 3)], [c] * 4, [ZERO] * 4)
    z = MESA - .006
    # tigela de frutas
    x, y = -.23, .02
    m.gira([(.05, 0, .75), (.055, .012), (.1, .035), (.135, .075, 1.03), (.14, .085, 1.08), (.128, .083, .9), (.1, .05, .7)], 16, TEAL, TEAL2, (x, y, z), tampa=False)
    m.gira([(.12, .062), (0, .07)], 12, '#2f7078', loc=(x, y, z), var=0)
    m.maca((x - .055, y - .03, z + .105), .055)
    m.maca((x + .055, y - .035, z + .1), .052, '#e8812a', '#ffc05e', False)
    m.maca((x + .005, y + .055, z + .105), .055, '#7fae3e', '#cbe67a')
    m.maca((x, y + .0, z + .155), .05, '#e8a52e', '#ffe07a')
    # dois pratinhos com biscoito e canecas
    for sy in (-1, 1):
        yy = sy * .325
        m.gira([(.05, 0, .8), (.085, .008), (.1, .016, 1.05), (.092, .017), (.06, .009, .93), (0, .009, .97)], 16, '#f3e3c4', '#fffdf6', (.02, yy, z))
        for i, (dx, dy) in enumerate(((-.03, .015), (.03, .01), (0, -.03))):
            m.gira([(.03, 0, .8), (.032, .01), (.022, .018, 1.08), (0, .02, 1.1)], 8, '#b9743f', '#eab06a', (.02 + dx, yy + dy, z + .01 + .004 * i))
        X = .2 * -sy
        c, c2 = ((TERRACOTA, TERRACOTA2), (MOSTARDA, MOSTARDA2))[sy > 0]
        m.gira([(.034, 0, .8), (.042, .01), (.043, .07, 1.05), (.038, .072, 1.1), (.036, .055, .7)], 12, c, c2, (X, yy, z), tampa=False)
        m.gira([(.037, .058), (0, .058)], 10, '#7a4a2c', '#8d5a38', (X, yy, z), var=0)
        m.varre([(X + .04, yy, z + .058), (X + .07, yy, z + .052), (X + .072, yy, z + .025), (X + .04, yy, z + .018)], redondo(.007, 5), c, c2, ref=(0, 1, 0), ch=0)
    m.pe(.1, .74)
    modelo('table', [m.obj()])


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
    for i, (x, y, z) in enumerate(m.v):  # assento na altura nova: so' as pernas crescem
        m.v[i] = (x, y, z + (ASSENTO - .307) * min(1, z / .2))
    m.pe(.08, .78)
    modelo('chair', [m.obj()])

def fogao():
    m = Movel(32, .02)
    e, e2 = '#f0dcb6', '#fffaf0'
    for sx in (-1, 1):
        for y in (-.2, .2):
            m.gira([(.022, 0, .7), (.03, .02), (.026, .07)], 8, '#6d6a66', '#a9a7a0', (sx * .28, y, 0), tampa=False)
    m.fofa((0, .01, .34), (.68, .54, .57), e, e2, .035, 3)
    m.bloco((0, -.005, .095), (.6, .5, .05), '#8a7a64', ch=.01)
    # tampo e espelho com reloginho e temperos
    m.fofa((0, 0, .635), (.7, .58, .035), '#6d7478', '#a4adae', .017)
    m.fofa((0, .25, .75), (.68, .07, .24), e, e2, .03, 3)
    for r, y, c in ((.055, .212, DOURADO), (.045, .206, '#fffdf4')):
        m.gira([(r, 0, .85), (r, .008, 1), (0, .009, 1)], 16, c, M=girar((0, y, .78), 90), var=0)
    for g, w in ((0, .03), (110, .022)):
        a = math.radians(g)
        m.varre([(0, .195, .78), (w * math.sin(a), .195, .78 + w * math.cos(a))], redondo(.004, 3), ESCURO, ref=(0, 1, 0), ch=0, var=0)
    # bocas com grelha
    for x, y in ((-.165, -.11), (.165, -.11), (-.165, .1), (.165, .1)):
        m.gira([(.095, 0), (.09, .006), (.05, .004), (.042, .012, 1.4), (0, .016, 1.5)], 14, '#4f565a', '#5f676b', (x, y, .652), var=0)
        for g in (0, 45, 90, 135):
            a = math.radians(g)
            d = Vector((math.cos(a), math.sin(a), 0)) * .092
            m.varre([Vector((x, y, .655)) - d, Vector((x, y, .672)) - d * .85, Vector((x, y, .672)) + d * .85, Vector((x, y, .655)) + d], redondo(.007, 4), '#3b4246', '#59646a', ref=UP, ch=0, var=0)
    # botoes
    for i, x in enumerate((-.24, -.12, .0, .12, .24)):
        m.gira([(.03, 0, .75), (.031, .012), (.024, .026, 1.08), (0, .029, 1.1)], 11, TERRACOTA, TERRACOTA2, M=girar((x, -.262, .575), 90))
        m.bloco((x, -.291, .582), (.006, .005, .022), '#fff3d8', ch=.002)
    # forno: porta com janela redonda e luz quente
    m.fofa((0, -.265, .33), (.58, .035, .37), MENTA, MENTA2, .016, 2)
    janela_ = [(sx * .15 + .05 * math.cos(math.radians(90 * q + 30 * i)), .32 + sz * .05 + .05 * math.sin(math.radians(90 * q + 30 * i))) for q, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for i in range(4)]
    m.recorte([(x * 1.12, .32 + (z - .32) * 1.2) for x, z in janela_], -.294, -.28, '#fff3d8', '#fffdf4', .006, fundo=False)
    m.chapa(janela_, -.2955, '#e8752e', '#ffd36b')
    m.chapa([(-.11, .27), (.11, .27), (.09, .315), (.04, .34), (-.04, .345), (-.09, .318)], -.2965, '#a55a28', '#e0954a')  # pao assando
    for d in (-.05, .03):
        m.chapa([(d, .39), (d + .022, .39), (d - .05, .25), (d - .072, .25)], -.2975, '#ffe7ae')
    m.alca((0, -.283, .475), .44, cor='#b9b4a6', top='#fbf6e8', sai=.045, e=.012)
    # pano de prato na alca
    for i in range(6):
        c = (TERRACOTA2, '#fffaf0')[i % 2]
        m.grade(lambda u, v: (.08 + (i + u) * .024, -.342 - .006 * math.sin((i + u) * 2), .32 + .165 * v), 1, 3, c, c, lambda u, v: .92 + .1 * v)
    m.varre([(.075, -.335, .487), (.23, -.335, .487)], redondo(.016, 5), '#fff3d8', ref=(0, 1, 0), ch=.004)
    # gaveta de panelas
    m.painel((0, -.262, .115), .56, .07, e, e2, .014, esp=.012)
    # panela de sopa com colher e tampa ao lado; chaleira
    X, Y, Z = -.165, -.1, .678
    m.gira([(.09, 0, .7), (.105, .015), (.108, .11), (.115, .118, 1.1), (.112, .126, 1.12), (.1, .122, .9), (.098, .095, .7)], 18, TERRACOTA, TERRACOTA2, (X, Y, Z), tampa=False)
    m.gira([(.1, .098), (.04, .104), (0, .102)], 14, '#e58a2e', '#ffbe5c', (X, Y, Z), var=0)
    for i, c in enumerate(('#ff7a3c', '#7fbf4f', '#fff0c0', '#ff7a3c', '#7fbf4f')):
        a = i * 2.4
        m.bola((X + .055 * math.cos(a), Y + .055 * math.sin(a), Z + .102), .016, c, None, 6, 4)
    for s in (-1, 1):
        m.varre([(X + s * .108, Y - .025, Z + .085), (X + s * .14, Y - .02, Z + .09), (X + s * .14, Y + .02, Z + .09), (X + s * .108, Y + .025, Z + .085)], redondo(.01, 5), '#fff3d8', ref=UP, ch=0)
    m.varre([(X + .02, Y + .02, Z + .1), (X + .1, Y + .06, Z + .26)], redondo(.009, 5), PAU, PAU2, ref=(0, 1, 0), ch=.004)
    X, Y = .165, .09
    m.gira([(.085, 0, .75), (.1, .02), (.098, .06), (.075, .105, 1.05), (.045, .12, 1.1), (.047, .124, .8), (.03, .135, 1.05), (0, .14, 1.1)], 16, TEAL, TEAL2, (X, Y, Z))
    m.bola((X, Y, Z + .152), .015, DOURADO, DOURADO2, 7, 5)
    m.varre([(X - .08, Y, Z + .045), (X - .125, Y, Z + .075), (X - .145, Y, Z + .115)], redondo(.018, 6), TEAL, TEAL2, ref=(0, 1, 0), esc=[1.2, .9, .7], ch=0)
    m.varre([(X + sx * .075, Y, Z + zz) for sx, zz in ((-1, .1), (-.9, .17), (0, .205), (.9, .17), (1, .1))], redondo(.009, 5), PAU, PAU2, ref=(0, 1, 0), ch=0)
    m.pe(.1, .7)
    modelo('stove', [m.obj()])


def geladeira():
    m = Movel(33, .015)
    g, g2 = '#74bdb6', '#bfeadd'
    for sx in (-1, 1):
        for y in (-.16, .2):
            m.gira([(.024, 0, .7), (.03, .02), (.022, .07)], 8, '#8a8478', '#d0cabb', (sx * .24, y, 0), tampa=False)
    m.fofa((0, .035, .68), (.65, .5, 1.24), g, g2, .09, 4)
    for z, h in ((.47, .76), (1.055, .37)):  # portas estufadas com aro
        m.fofa((0, -.235, z), (.615, .075, h), g, g2, .036, 3)
        m.fofa((0, -.205, z), (.63, .03, h + .015), '#efe6d0', '#fffaf0', .014)
    for z, h in ((.72, .22), (1.0, .15)):  # puxadores cromados
        m.varre([(-.225, -.268, z - h / 2), (-.225, -.31, z - h / 2 + .03), (-.225, -.314, z), (-.225, -.31, z + h / 2 - .03), (-.225, -.268, z + h / 2)], ret(.032, .022, .007), '#c9c2b0', '#fffdf6', ref=(1, 0, 0), ch=0)
    m.fofa((.17, -.272, 1.14), (.16, .012, .05), DOURADO, DOURADO2, .006)
    # bilhete, desenho e imas
    y = -.2745
    def papel(x, z, w, h, cor, giro=0):
        M = girar((x, 0, z), 0, giro, 0)
        m.chapa([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], y, cor, None, M)
        return M
    M = papel(.08, .62, .17, .2, '#fffaf0', -5)
    m.chapa([(-.07, -.085), (.07, -.085), (.07, -.05), (.0, -.03), (-.07, -.05)], y - .001, '#7cc65a', '#a9e07c', M)
    m.chapa([(-.03, -.045), (.03, -.045), (.03, .01), (-.03, .01)], y - .002, '#ffd36b', None, M)
    m.chapa([(-.042, .008), (.042, .008), (0, .045)], y - .002, TERRACOTA, None, M)
    m.chapa(curva(lambda a: .015, 8, .05, .06), y - .001, '#ffb347', None, M)
    m.prego((.08, y, .705), FRENTE, .016, TERRACOTA, .7, 8)
    M = papel(-.1, .53, .1, .12, '#ffeaa0', 6)
    for i in range(3):
        m.chapa([(-.035, .025 - i * .026), (.03 - .02 * (i == 2), .025 - i * .026), (.03 - .02 * (i == 2), .031 - i * .026), (-.035, .031 - i * .026)], y - .001, '#b98a5a', None, M)
    m.prego((-.1, y, .58), FRENTE, .014, TEAL, .7, 8)
    m.recorte(coracao(.2, 1.02, .028, 4), y - .014, y, TERRACOTA, TERRACOTA2, .005, fundo=False)
    m.florida(.21, .42, .034, y, '#ffffff', MOSTARDA, False)
    m.recorte(curva(lambda a: .026, 10, .06, .98), y - .012, y, MOSTARDA, MOSTARDA2, .005, fundo=False)
    # em cima: cesto de paes e pote de vidro com biscoitos
    cesto(m, (-.12, .06, 1.295), (.32, .24, .09), recheio=('#fff0d6', '#ffffff'))
    for x, yy, gg in ((-.2, .05, 20), (-.11, .09, -15), (-.04, .04, 30)):
        m.bola((x, yy, 1.425), (.045, .085, .04), '#b5682f', '#f0b368', 10, 6)
        for k in (-.035, 0, .035):
            m.ripa((x, yy + k, 1.4625 - abs(k) * .22), (1, 0, 0), (0, 1, 0), .035, .01, .003, '#ffdfa6', .001, var=0)
    m.gira([(.06, 0, .8), (.075, .015), (.075, .1), (.055, .125), (.055, .13, .9)], 14, '#d9a86a', '#d8efe9', (.19, .05, 1.295), var=0)
    m.gira([(.06, .125, .85), (.064, .135), (.06, .15, 1.05), (0, .155, 1.05)], 14, TERRACOTA, TERRACOTA2, (.19, .05, 1.295))
    m.bola((.19, .05, 1.46), .016, DOURADO, DOURADO2, 7, 5)
    m.pe(.12, .74)
    modelo('fridge', [m.obj()])


def radio():
    m = Movel(34, .02)
    for s in (-1, 1):
        for y in (-.045, .045):
            m.gira([(.012, 0, .75), (.016, .012), (.014, .026)], 7, DOURADO, DOURADO2, (s * .12, y, 0), tampa=False)
    m.fofa((0, 0, .125), (.36, .155, .205), PAU, PAU2, .05, 4)
    m.fofa((0, -.072, .125), (.31, .02, .155), CLARO, '#fff8e6', .009, 2)
    # alto-falante com tela trancada
    X, Z = -.078, .125
    m.gira([(.064, 0, .8), (.066, .01, 1.05), (.056, .014, 1.05), (.054, .006, .6), (0, .006, .75)], 18, DOURADO, DOURADO2, M=girar((X, -.08, Z), 90))
    for k in range(-3, 4):
        h = math.sqrt(max(0, .053 ** 2 - (k * .014) ** 2))
        m.ripa((X + k * .014, -.086, Z), DIR, UP, .004, 2 * h, .003, '#e8c48a', .001, var=0)
        m.ripa((X, -.0865, Z + k * .014), DIR, UP, 2 * h, .004, .003, '#e8c48a', .001, var=0)
    # visor aceso e botoes
    m.fofa((.075, -.084, .168), (.125, .012, .045), '#c98a3a', '#ffe9a8', .005)
    m.chapa([(.078, .15), (.082, .15), (.082, .186), (.078, .186)], -.0915, TERRACOTA)
    for i in range(6):
        m.chapa([(.024 + i * .02, .152), (.027 + i * .02, .152), (.027 + i * .02, .163), (.024 + i * .02, .163)], -.091, '#7d4a2b')
    for x, r in ((.042, .024), (.108, .024)):
        m.gira([(r, 0, .75), (r, .012), (r * .75, .022, 1.08), (0, .024, 1.1)], 12, TERRACOTA, TERRACOTA2, M=girar((x, -.082, .093), 90))
        m.bloco((x, -.107, .1), (.004, .004, .014), '#fff3d8', ch=.001)
    # alca e antena
    m.varre([(s * .13, 0, z) for s, z in ((-1, .21), (-.96, .25), (-.7, .268), (.7, .268), (.96, .25), (1, .21))], ret(.026, .012, .004), PAU_E, PAU, ref=(0, 1, 0), ch=0)
    m.varre([(.14, .045, .21), (.19, .045, .4)], redondo(.005, 4), '#b9b4a6', '#fffaf0', ref=(0, 1, 0), ch=0)
    m.bola((.191, .045, .405), .011, DOURADO, DOURADO2, 6, 4)
    modelo('radio', [m.obj()])


def capacho():
    """Fibra de coco com barra trancada e um coracao entre folhinhas."""
    m = Movel(35, .06)
    m.fofa((0, 0, .012), (.78, .48, .024), '#8f5e34', '#b97f48', .012)
    r = m.r
    nx, ny = 26, 15
    for i in range(nx):  # tufinhos
        for j in range(ny):
            x, y = (i - (nx - 1) / 2) * .0275 + (.007 if j % 2 else -.007), (j - (ny - 1) / 2) * .0275
            b = i < 2 or j < 2 or i >= nx - 2 or j >= ny - 2
            hx, hy = x / .125, (y + .01) / .125
            co = (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 < 0
            fl = any(((x - s * .22) / .085) ** 2 + ((y + s * (x - s * .22) * .4 + q) / .03) ** 2 < 1 for s in (-1, 1) for q in (-.045, .045))
            c = rgb(TERRACOTA if co else '#6a9a56' if fl else '#a9683a' if b else '#e2b577')
            k = r.uniform(.88, 1.12)
            q = .0155
            z = .03 + r.uniform(0, .004)
            vs = [Vector((x - q, y - q, .022)), Vector((x + q, y - q, .022)), Vector((x + q, y + q, .022)), Vector((x - q, y + q, .022)), Vector((x + r.uniform(-.004, .004), y + r.uniform(-.004, .004), z))]
            m.add(vs, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], [tom(c, k * .8)] * 4 + [tom(c, k * 1.08)], [UP] * 5)
    modelo('doormat', [m.obj()])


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
