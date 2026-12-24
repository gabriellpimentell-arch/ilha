import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from objetos import *

# Barracas da vila (3 x 2 celulas) -> assets/barracas.glb. Frente = -Y, origem no centro da pegada.
# Tudo e' montado numa malha so' (Monte), com cor por vertice e sombra de contato pintada no fim (sombreia).
# Balcao em z=.8. O vendedor fica em pe' no chao atras dele, em VENDEDOR: o meio (x de -.47 a .47) e' livre do balcao ate'
# a rua de tras, e o toldo e' alto o bastante para a camera (42 graus) ver o rosto dele. Bonita dos quatro lados (0.9).

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
FRENTE = -Y


def C(c):
    return rgb(c) if isinstance(c, str) else tuple(c)


def T(x=0, y=0, z=0, rx=0, ry=0, rz=0, e=1.0):
    """Matriz: escala, gira em X, Y, Z (graus) e desloca."""
    e = e if isinstance(e, tuple) else (e, e, e)
    return (Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y')
            @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Diagonal((*e, 1)))


def base_de(n):
    """Matriz 3x3 com Z apontando para n."""
    n = Vector(n).normalized()
    a = (Z if abs(n.z) < .9 else X).cross(n).normalized()
    return Matrix((a, n.cross(a), n)).transposed()


class Monte:
    """Acumula a barraca inteira. `m` e' a matriz aplicada ao que entra (use `com`)."""

    def __init__(self, semente=1):
        self.v, self.f, self.c, self.n = [], [], [], []
        self.r = random.Random(semente)
        self.m = Matrix()

    def com(self, mat, fn, *a, **k):
        velha, self.m = self.m, self.m @ mat
        try:
            return fn(self, *a, **k)
        finally:
            self.m = velha

    def var(self, cor, k=.07):
        """Mesma cor com variacao de peca para peca: claridade e um tico de calor."""
        a, b = self.r.uniform(1 - k, 1 + k), self.r.uniform(-k, k) * .5
        c = C(cor)
        return (min(1, c[0] * a * (1 + b)), min(1, c[1] * a), min(1, c[2] * a * (1 - b)), 1.0)

    def add(self, verts, faces, cores, normais=None):
        k = len(self.v)
        self.v += [tuple(self.m @ Vector(p)) for p in verts]
        self.f += [tuple(k + i for i in f) for f in faces]
        self.c += [C(c) for c in cores] if isinstance(cores, list) else [C(cores)] * len(verts)
        r = self.m.to_3x3()
        self.n += [tuple((r @ Vector(n)).normalized()) for n in normais] if normais else [(0, 0, 0)] * len(verts)

    def grade(self, S, nu, nv, cor, fecha=False, centro=None, rumo=None):
        """Superficie S(u,v) com u,v em 0..1. centro ou rumo dizem para que lado fica o lado de fora."""
        us = nu if fecha else nu + 1
        ps = [Vector(S(i / nu, j / nv)) for j in range(nv + 1) for i in range(us)]
        cs = [cor(i / nu, j / nv) if callable(cor) else cor for j in range(nv + 1) for i in range(us)]
        fs = []
        for j in range(nv):
            for i in range(nu):
                a, b = j * us + i, j * us + (i + 1) % us
                q = []
                for k in (a, b, b + us, a + us):
                    if not any((ps[k] - ps[o]).length < 1e-6 for o in q):
                        q.append(k)
                if len(q) > 2:
                    fs.append(q)
        if centro is not None or rumo is not None:
            s = 0
            for q in fs:
                n = (ps[q[1]] - ps[q[0]]).cross(ps[q[2]] - ps[q[0]])
                s += n.dot(rumo if rumo is not None else (ps[q[0]] + ps[q[2]]) / 2 - Vector(centro))
            if s < 0:
                fs = [q[::-1] for q in fs]
        self.add(ps, fs, cs)

    def torno(self, prof, seg, loc=(0, 0, 0), cor='#ffffff', onda=None):
        """Perfil [(raio, z[, cor])...] de baixo para cima por fora (descendo = lado de dentro). onda(a, k)->fator do raio."""
        seg = round(seg * .8) if seg > 11 else seg  # economia: a barraca inteira tem teto de triangulos
        vs, cs, aneis, atual = [], [], [], cor
        for k, p in enumerate(prof):
            atual = p[2] if len(p) > 2 else atual
            aneis.append((len(vs), p[0] < 1e-5, p[0], p[1]))
            for i in range(1 if p[0] < 1e-5 else seg):
                a = math.tau * (i + .5) / seg
                r = p[0] * (onda(a, k) if onda else 1)
                vs.append((loc[0] + r * math.cos(a), loc[1] + r * math.sin(a), loc[2] + p[1]))
                cs.append(atual)
        fs = []
        for (a, pa, ra, za), (b, pb, rb, zb) in zip(aneis, aneis[1:]):
            if abs(ra - rb) + abs(za - zb) < 1e-6:
                continue
            for i in range(seg):
                j = (i + 1) % seg
                if pa:
                    fs.append((a, b + j, b + i))
                elif pb:
                    fs.append((a + i, a + j, b))
                else:
                    fs.append((a + i, a + j, b + j, b + i))
        self.add(vs, fs, cs)

    def bola(self, c, r, seg=10, an=6, cor='#ffffff', topo=None, z0=-1.0):
        """Elipsoide; topo = cor de cima (degrade); z0 corta a parte de baixo (-1 = inteira)."""
        r = r if isinstance(r, (tuple, list)) else (r, r, r)
        seg = round(seg * .85) if seg > 8 else seg
        a0 = math.asin(z0)
        k0, k1 = C(cor), C(topo or cor)
        vs, cs, aneis = [], [], []
        for k in range(an + 1):
            g = a0 + (math.pi / 2 - a0) * k / an
            q, z = math.cos(g), math.sin(g)
            aneis.append((len(vs), q < 1e-5))
            for i in range(1 if q < 1e-5 else seg):
                a = math.tau * (i + .5 * (k % 2)) / seg
                vs.append((c[0] + r[0] * q * math.cos(a), c[1] + r[1] * q * math.sin(a), c[2] + r[2] * z))
                cs.append(mistura(k0, k1, (z + 1) / 2))
        fs = []
        for k, ((a, pa), (b, pb)) in enumerate(zip(aneis, aneis[1:])):
            for i in range(seg):
                j = (i + 1) % seg
                if pa:
                    fs.append((a, b + j, b + i))
                elif pb:
                    fs.append((a + i, a + j, b))
                elif k % 2:
                    fs += [(a + i, a + j, b + j), (a + i, b + j, b + i)]
                else:
                    fs += [(a + i, a + j, b + i), (a + j, b + j, b + i)]
        self.add(vs, fs, cs)

    def tubo(self, pts, raios, cor, n=6, cor2=None, pontas=True, cores=None):
        pts = [Vector(p) for p in pts]
        q = len(pts)
        raios = raios if isinstance(raios, (list, tuple)) else [raios] * q
        k0, k1 = C(cor), C(cor2 or cor)
        vs, cs, a = [], [], None
        for i, (p, r) in enumerate(zip(pts, raios)):
            d = (pts[min(i + 1, q - 1)] - pts[max(i - 1, 0)]).normalized()
            a = (a - d * a.dot(d)).normalized() if a is not None and (a - d * a.dot(d)).length > .05 else d.orthogonal().normalized()
            b = d.cross(a)
            for k in range(n):
                g = math.tau * k / n
                vs.append(p + (a * math.cos(g) + b * math.sin(g)) * r)
                cs.append(C(cores[i]) if cores else mistura(k0, k1, i / (q - 1)))
        fs = [(i * n + k, i * n + (k + 1) % n, i * n + n + (k + 1) % n, i * n + n + k) for i in range(q - 1) for k in range(n)]
        if pontas:
            fs += [tuple(range(n))[::-1], tuple((q - 1) * n + k for k in range(n))]
        self.add(vs, fs, cs)

    def tabua(self, c, ex, ey, w, h, d, cor, ch=.009, seg=1, tras=False, veio=.05):
        """Tabua: c = centro, ex/ey = eixos do comprimento w e da altura h; a face boa olha para ex x ey. Quinas chanfradas."""
        c, ex, ey = Vector(c), Vector(ex).normalized(), Vector(ey).normalized()
        ez = ex.cross(ey)
        xs = [-w / 2, *[-w / 2 + ch + (w - 2 * ch) * i / seg for i in range(seg + 1)], w / 2]
        reta = seg == 1 and ch <= .01  # ripa fina: chanfro so' ao comprido
        if reta:
            xs = [-w / 2, w / 2]
        cor = C(cor)
        linhas = [(-h / 2, -d / 2), (-h / 2, d / 2 - ch), (-h / 2 + ch, d / 2), (h / 2 - ch, d / 2), (h / 2, d / 2 - ch), (h / 2, -d / 2)]
        vs, cs, k = [], [], len(linhas)
        for i, x in enumerate(xs):
            t = tom(cor, self.r.uniform(1 - veio, 1 + veio))
            for y, z in linhas:
                pz = min(z, d / 2 - ch) if i in (0, len(xs) - 1) and not reta else z
                vs.append(c + ex * x + ey * y + ez * pz)
                cs.append(tom(t, 1.07) if z == d / 2 else tom(t, .86) if z < 0 else t)
        fs = [(i * k + j, i * k + k + j, i * k + k + j + 1, i * k + j + 1) for i in range(len(xs) - 1) for j in range(k - 1)]
        u = (len(xs) - 1) * k
        fs += [(0, 1, 4, 5), (u + 5, u + 4, u + 1, u)]
        if tras:
            fs.append((0, 5, u + 5, u))
        fs = [f[::-1] for f in fs]
        fs = [f for f in fs if len({tuple(round(q, 6) for q in vs[i]) for i in f}) > 2]
        # confere o lado: a face da frente tem de olhar para ez
        n = (vs[fs[2][1]] - vs[fs[2][0]]).cross(vs[fs[2][2]] - vs[fs[2][0]])
        if n.dot(ez) < 0 and fs[2][0] % k in (2, 3):
            fs = [f[::-1] for f in fs]
        self.add(vs, fs, cs)

    def caixa(self, c, s, cor):
        """Caixa lisa (miolo escuro que faz a sombra)."""
        x, y, z = (q / 2 for q in s)
        vs = [(c[0] + a * x, c[1] + b * y, c[2] + e * z) for e in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            self.add([vs[i] for i in f], [(0, 1, 2, 3)], cor)

    def prego(self, p, n=FRENTE, r=.012, cor='#77675c'):
        q = base_de(n)
        vs = [Vector(p) + q @ Vector((r * math.cos(a), r * math.sin(a), 0)) for a in (i * math.tau / 5 for i in range(5))]
        self.add(vs + [Vector(p) + Vector(n) * r * .7], [(i, (i + 1) % 5, 5) for i in range(5)], [cor] * 5 + [tom(C(cor), 1.5)])

    def grao(self, p, n, comp, larg, giro, cor, alto=.5):
        """Gergelim, granulado, gota: 6 triangulos deitados sobre a superficie."""
        q = base_de(n) @ Matrix.Rotation(giro, 3, 'Z')
        o = [(comp, 0), (0, larg), (-comp * .8, 0), (0, -larg)]
        c = C(cor)
        self.add([Vector(p) + q @ Vector((a, b, 0)) for a, b in o] + [Vector(p) + q @ Vector((0, 0, larg * alto))],
                 [(i, (i + 1) % 4, 4) for i in range(4)], [tom(c, .85)] * 4 + [c])

    def fita(self, pts, larg, n, cor):
        """Risco chapado colado numa superficie: pts com a mesma normal n (ou lista de normais)."""
        pts = [Vector(p) for p in pts]
        ns = n if isinstance(n, list) else [Vector(n)] * len(pts)
        ls = larg if isinstance(larg, list) else [larg] * len(pts)
        vs = []
        for i, (p, k, w) in enumerate(zip(pts, ns, ls)):
            s = k.cross(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized() * w / 2
            vs += [p - s, p + s]
        self.add(vs, [(2 * i + 1, 2 * i, 2 * i + 2, 2 * i + 3) for i in range(len(pts) - 1)], cor, [k for k in ns for _ in (0, 1)])

    def obj(self):
        o = poly('#ffffff', self.v, self.f, smooth=True)
        o.data.color_attributes['Col'].data.foreach_set('color', [x for c in self.c for x in c])
        o.data.attributes.new(NALVO, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [x for n in self.n for x in n])
        return o


def sombreia(o, forca=.42, alcance=.22):
    """Escurece de leve os cantos e os encontros das pecas (sombra de contato na cor do vertice)."""
    me = o.data
    arv = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    dirs = []
    for i in range(26):
        z = 1 - (i + .5) / 26
        r, a = math.sqrt(1 - z * z), i * 2.39996
        dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    at = me.color_attributes['Col'].data
    for v in me.vertices:
        n = v.normal
        if n.length < .5:
            continue
        q, p, s = base_de(n), v.co + n * .006, 0
        for d in dirs:
            h = arv.ray_cast(p, q @ d, alcance)
            if h[0] is not None:
                s += 1 - h[3] / alcance
        k = 1 - forca * min(1, 1.5 * s / len(dirs))
        c = at[v.index].color
        at[v.index].color = (c[0] * k, c[1] * k ** 1.15, c[2] * k ** 1.15, 1)


def so_o_visto(o):
    """Apaga as faces pequenas que nenhuma vista alcanca (a camera da' a volta inteira, sempre de cima)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    arv = BVHTree.FromBMesh(bm)
    vistas = [Vector((math.sin(math.radians(g)) * math.cos(math.radians(e)), -math.cos(math.radians(g)) * math.cos(math.radians(e)), math.sin(math.radians(e))))
              for e in (42, 20, 62) for g in range(0, 360, 30)]
    fora = []
    for f in bm.faces:
        if f.calc_area() > .03:
            continue
        n, c = f.normal, f.calc_center_median()
        vs = [v.co for v in f.verts]
        pts = [c, *(c + (a - c) * k for a in vs for k in (.94, .5)), *(c + ((a + b) / 2 - c) * .94 for a, b in zip(vs, vs[1:] + vs[:1]))]
        if not any(d.dot(n) > .02 and any(arv.ray_cast(q + n * .0015, d)[0] is None for q in pts) for d in vistas):
            fora.append(f)
    bmesh.ops.delete(bm, geom=fora, context='FACES')
    bm.to_mesh(o.data)
    bm.free()


# ---------- estrutura ----------
Z0, Z1, YC, YB = 2.04, 2.5, .3, -.9     # beira e cumeeira do toldo
VENDEDOR = (0, -.13)                    # ponto do chao em que ele fica (no jogo: x = 0, z = +.13)


def perfil_toldo(t):
    """Agua da frente: t=0 na cumeeira, 1 na beira. -> (y, z)"""
    return YC + (YB - YC) * t, Z1 + (Z0 - Z1) * (.55 * t + .45 * t ** 2.4)


def toldo_lona(p, cores, x0=-1.5, x1=1.5, n=9):
    """Lona em gomos fofos, com risquinhos, bainha, franja arredondada com vies e forro (que faz a sombra)."""
    cor, risco, clara, vies = (C(c) for c in cores)
    w = (x1 - x0) / n

    def S(x, t, frente=True):
        s = ((x - x0) / w) % 1
        s = 0 if s > .9999 or s < .0001 else s
        if frente:
            y, z = perfil_toldo(t)
        else:
            y, z = YC + .68 * t, Z1 - .36 * (.7 * t + .3 * t * t)
        pano = -.028 * math.sin(math.pi * t) * abs(math.sin(math.pi * (x - x0) / (x1 - x0) * 2))
        return Vector((x, y, z + .034 * max(0, math.sin(math.pi * s)) ** .7 * (.35 + .65 * math.sin(math.pi * min(1, t * .9 + .05))) + pano))

    def N(x, t, f):
        e = 1e-3
        k = (S(x + e, t, f) - S(x - e, t, f)).cross(S(x, min(1, t + e), f) - S(x, max(0, t - e), f))
        return (k if k.z > 0 else -k).normalized()

    for g in range(n):
        a = x0 + g * w
        if g % 2 == 0:
            tiras = [(0, .14, cor), (.14, .2, risco), (.2, .5, cor), (.5, .8, cor), (.8, .86, risco), (.86, 1, cor)]
        else:
            tiras = [(0, .25, clara), (.25, .5, clara), (.5, .75, clara), (.75, 1, clara)]
        k = p.r.uniform(.96, 1.04)
        for f, linhas in ((True, 5), (False, 3)):
            for s0, s1, c in tiras:
                vs, cs, ns = [], [], []
                for j in range(linhas + 1):
                    t = j / linhas
                    for s in (s0, s1):
                        x = a + w * min(max(s, .001), .999)
                        vs.append(S(x, t, f))
                        ns.append(N(x, t, f))
                        costura = .84 if s in (0, 1) else 1
                        cs.append(tom(c, k * costura * (1.1 - .2 * t if f else .95)))
                fs = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(linhas)]
                p.add(vs, [q[::-1] for q in fs] if f else fs, cs, ns)
        # franja: aba arredondada com vies e espessura
        q = 6
        c = tom(cor if g % 2 == 0 else clara, k)
        for v0, v1, tinta in ((0, .5, c), (.5, .86, c), (.86, 1, vies)):
            vs, cs, ns = [], [], []
            for v in (v0, v1):
                for i in range(q + 1):
                    s = i / q
                    comp = .055 + .115 * max(0, math.sin(math.pi * s)) ** .62
                    vs.append((a + w * s, YB - .012 - .022 * math.sin(math.pi * s) - .012 * v, Z0 + .012 - comp * v))
                    cs.append(tom(tinta, (.98 - .14 * v) * (.8 if i in (0, q) and v < .86 else 1)))
                    ns.append((.55 * (s - .5), -1, .35 - .2 * v))
            p.add(vs, [(i, q + 1 + i, q + 2 + i, i + 1) for i in range(q)], cs, ns)
        borda = [(a + w * i / q, YB - .024 - .022 * math.sin(math.pi * i / q), Z0 + .012 - .055 - .115 * max(0, math.sin(math.pi * i / q)) ** .62) for i in range(q + 1)]
        p.add(borda + [(x, y + .016, z) for x, y, z in borda], [(i, q + 1 + i, q + 2 + i, i + 1) for i in range(q)], tom(vies, .7))
    # bainha roliça na beira da frente, vies dos lados e forro
    p.tubo([(x0 + (x1 - x0) * i / 9, YB - .004, Z0 + .012) for i in range(10)], .017, vies, 6)
    for x in (x0, x1):
        p.tubo([S(x, j / 6) + Vector((0, 0, -.006)) for j in range(7)], .017, vies, 5)
        p.tubo([S(x, j / 3, False) + Vector((0, 0, -.006)) for j in range(4)], .017, vies, 5)
    p.tubo([(x0, YC + .68, Z1 - .36), (x1, YC + .68, Z1 - .36)], .017, vies, 5)
    fundo = mistura(tom(cor, .5), C('#6b4a38'), .25)
    pf = [perfil_toldo(t) for t in (0, .4, .75, 1)]
    linha = [(YC + .68, Z1 - .36)] + pf
    vs = [(x, y, z - .035) for y, z in linha for x in (x0 + .03, x1 - .03)]
    p.add(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(linha) - 1)], fundo)


def estrutura(p, pintura, pintura2, toldo, madeira=(TRONCO, '#b8845a', MADEIRA, MADEIRA2)):
    """Postes, travessas, balcao de tabuas com degrau atras, parede do fundo e toldo."""
    esc, med, cla, cla2 = madeira
    for s in (-1, 1):
        for y, h in ((-.8, 2.0), (.86, 2.11)):
            x = s * 1.2
            p.torno([(.062, 0, tom(C(esc), .85)), (.062, .1, esc), (.052, .13, esc), (.048, h * .5, p.var(med)), (.046, h, p.var(med))], 8, (x, y, 0))
            if y < 0:
                for z in (.13, 1.3):  # corda enrolada no poste
                    p.torno([(.05, z, '#cfae78'), (.062, z + .015, '#f0d9a8'), (.062, z + .045, '#e6c88e'), (.05, z + .06, '#b9935c')], 8, (x, y, 0))
                p.tubo([(x, y - .01, 1.64), (x - s * .09, y - .01, 1.8), (x - s * .22, y - .01, 1.91)], .026, p.var(med), 6)  # mao francesa
    p.tabua((0, -.8, 1.95), X, Z, 2.66, .075, .07, p.var(med), seg=2, tras=True)
    p.tubo([(-1.55, YC, Z1 - .058), (1.55, YC, Z1 - .058)], .04, med, 7)
    for s in (-1, 1):
        p.bola((s * 1.57, YC, Z1 - .055), .06, 8, 5, OURO, '#ffe9a8')
    # balcao: miolo escuro, tabuas pintadas, rodape e tampo
    p.caixa((0, -.64, .37), (2.16, .34, .72), '#8a6242')
    n = 10
    for i in range(n):
        w = 2.2 / n
        c = p.var(pintura if i % 2 else pintura2, .06)
        p.tabua((-1.1 + w * (i + .5), -.825, .39), Z, -X, .62, w - .012, .05, c, .012)
        for z in (.17, .62):
            p.prego((-1.1 + w * (i + .5) + p.r.uniform(-.01, .01), -.85, z), r=.013)
    p.tabua((0, -.84, .05), X, Z, 2.26, .1, .08, p.var(esc), .014, 2)
    p.tabua((0, -.86, .725), X, Z, 2.26, .05, .05, p.var(cla), .012, 2)
    for s in (-1, 1):  # lados do balcao, ate' o fim do degrau
        for i in range(5):
            p.tabua((s * 1.1, -.74 + i * .165, .38 + .08 * (i > 2)), Z, Y * -s if s > 0 else Y, .7 + .16 * (i > 2), .155, .04, p.var(pintura2, .06), .01)
    for i, d in enumerate((.17, .155, .165)):  # tampo: tres tabuas compridas; a quarta e' so' dos lados, para o vendedor chegar perto
        y = (-.965, -.79, -.63)[i] + d / 2
        p.tabua((p.r.uniform(-.012, .012), y, .765), X, Y, 2.36, d - .006, .07, p.var((cla2, cla)[i % 2], .06), .014, 10)
        for s in (-1, 1):
            p.prego((s * 1.1, y, .8), Z, .013)
    for s in (-1, 1):  # degrau de cada lado (segunda fila de produtos) e, do lado de dentro, tabuas claras
        x, w = s * .795, .61
        p.tabua((x, -.385, .765), X, Y, w + .06, .15, .07, p.var(cla, .06), .014, 3)
        p.tabua((x, -.295, .87), X, Z, w, .14, .03, p.var(cla), .008, 2)
        p.tabua((x, -.13, .955), X, Y, w + .04, .34, .04, p.var(cla2, .04), .012, 3)
        p.caixa((x, -.21, .47), (w - .05, .44, .9), '#8a6242')
        for i in range(3):
            p.tabua((x - w / 3 + i * w / 3, .02, .47), Z, X, .88, w / 3 - .012, .03, p.var(med, .09), .009)
        for i in range(3):
            p.tabua((s * .5, -.36 + i * .15, .47), Z, Y * s if s > 0 else -Y, .88, .138, .03, p.var(med, .09), .009)
        # estante de tras, encostada no poste: duas prateleiras vistas dos dois lados
        x, w = s * .84, .62
        for k in (-1, 1):
            p.tabua((x + k * w / 2, .79, .52), Z, Y, 1.04, .24, .035, p.var(med, .06), .008, tras=True)
        for z in (.12, .58, 1.02):
            p.tabua((x, .79, z), X, Y, w + (.08 if z > 1 else 0), .26, .035, p.var(cla2 if z > 1 else cla, .05), .009, 2, tras=True)
        for z in (.3, .76):
            p.tubo([(x - w / 2, .69, z - .16), (x + w / 2, .69, z + .22)], .012, med, 4)
    toldo_lona(p, toldo)


def luzinhas(p, v, fio='#4a3a35', cores=('#ffe9a0',)):
    """Cordao de luzinhas em tres barrigas na frente da franja, mais o lampiao."""
    y, z = YB - .055, Z0 - .01
    for b in range(3):
        a, c = -1.46 + b * .9733, -1.46 + (b + 1) * .9733
        pt = lambda t: Vector((a + (c - a) * t, y, z - .5 * .28 * math.sin(math.pi * t)))
        p.tubo([pt(i / 8) for i in range(9)], .0055, fio, 3, pontas=False)
        for i in range(4):
            q = pt((i + .5) / 4)
            p.torno([(.013, -.03, fio), (.015, -.004), (0, .004)], 5, q)
            v.bola(q + Vector((0, 0, -.052)), (.027, .027, .033), 6, 4, cores[(b * 4 + i) % len(cores)], '#fffbe0')
    for s in (-1, 1):
        p.bola((s * 1.46, y + .02, z + .005), .024, 6, 4, OURO, '#ffe9a8')


def lampiao_pendurado(p, v, x, y=-.72, z=1.5):
    p.tubo([(x, y, z + .32), (x, y, z + .17)], .006, ESCURO, 4, pontas=False)
    p.torno([(.1, .08, '#4a3a35'), (.092, .1, '#7d675c'), (.045, .15, '#5a4840'), (.016, .175)], 8, (x, y, z))
    p.torno([(.05, -.12, '#4a3a35'), (.075, -.105), (.075, -.08, '#7d675c'), (.05, -.075)], 8, (x, y, z))
    for i in range(4):
        a = math.tau * (i + .5) / 4
        p.tubo([(x + .068 * math.cos(a), y + .068 * math.sin(a), z - .085), (x + .078 * math.cos(a), y + .078 * math.sin(a), z + .085)], .007, ESCURO, 4, pontas=False)
    v.torno([(.05, -.08, '#ffc76a'), (.064, -.02, '#ffe39a'), (.066, .05, '#fff3c4'), (.05, .08, '#ffe39a')], 8, (x, y, z))


def placa_redonda(p, borda, fundo, fundo2, x=0, y=-.76, z=2.52, r=.35):
    """Letreiro de tabuas com aro de corda, inclinado para a camera. Devolve a matriz do rosto (frente = -Y local)."""
    for s in (-1, 1):
        p.tubo([(x + s * .16, y + .05, 2.08), (x + s * .16, y + .07, z)], .022, TRONCO, 6)
    m = T(x, y, z, rx=-14)

    def faz(p):
        n = 28
        c = [(r * .97 * math.cos(math.tau * i / n), r * .97 * math.sin(math.tau * i / n)) for i in range(n)]
        p.add([(a, .035, b) for a, b in c] + [(a, -.035, b) for a, b in c] + [(a, .035, b) for a, b in c],
              [(i, n + i, n + (i + 1) % n, (i + 1) % n)[::-1] for i in range(n)], tom(C(borda), .8))
        p.add([(a, -.034, b) for a, b in c], [tuple(range(n))], tom(C(borda), .45))
        p.add([(a, .036, b) for a, b in c], [tuple(range(n))[::-1]], C(fundo))  # verso pintado, com dois sarrafos
        for z0 in (-.14, .14):
            p.tabua((0, .036, z0), -X, Z, r * 1.5, .06, .03, p.var(MADEIRA), .008)
        # rosto em tres tabuas pintadas
        for z0, z1 in ((-.31, -.11), (-.1, .1), (.11, .31)):
            f = lambda b: math.sqrt(max(0, (r * .9) ** 2 - b * b))
            k = p.var(fundo, .03)
            p.grade(lambda u, w: (f(z0 + (z1 - z0) * w) * (2 * u - 1), -.042, z0 + (z1 - z0) * w), 6, 4,
                    lambda u, w: mistura(k, C(fundo2), (z0 + (z1 - z0) * w + .31) / .62), rumo=FRENTE)

        def aro(u, w):
            a, b = math.tau * u, math.tau * w
            q = r * .93 + .036 * math.cos(b)
            return (q * math.cos(a), -.04 - .036 * math.sin(b), q * math.sin(a))
        p.grade(aro, 28, 5, lambda u, w: tom(C(borda), 1.3 if round(u * 28 + w * 4) % 4 < 2 else .92), True)
    p.com(m, faz)
    return m


def caixote_feira(p, x, y, z, w, d, h, giro=0, cor=MADEIRA):
    """Caixote de ripas aberto em cima."""
    def faz(p):
        p.caixa((0, 0, h * .4), (w - .05, d - .05, h * .7), '#6b4a35')
        for i in range(2):
            zz = h * (i + .5) / 2
            p.tabua((0, -d / 2 + .012, zz), X, Z, w - .02, h / 2 - .018, .024, p.var(cor, .09), .007)
            for s in (-1, 1):
                p.tabua((s * (w / 2 - .012), 0, zz), Y * s, Z, d - .02, h / 2 - .018, .024, p.var(cor, .09), .007)
        p.tabua((0, d / 2 - .012, h * 3 / 4), X, Z, w - .02, h / 2 - .018, .024, p.var(cor, .09), .007, tras=True)
        for s in (-1, 1):
            p.tabua((s * (w / 2 - .02), -d / 2 - .006, h / 2), Z, -X, h + .01, .045, .024, p.var(MADEIRA2, .06), .007)
            for k in (.2, .8):
                p.prego((s * (w / 2 - .02), -d / 2 - .018, h * k), r=.009)
    p.com(T(x, y, z, rz=giro), faz)


# ---------- comidas ----------
def sanduiche(p, r=.16, gergelim=10, folhas=18):
    """Pao, alface, carne, queijo derretido, tomate, alface e pao com gergelim. Altura ~1,35 r."""
    e = r / .16
    rnd = p.r
    p.torno([(q * e, z * e, c) for q, z, c in ((.125, 0, '#b9753a'), (.152, .01, '#cf8b48'), (.16, .032, '#e3a862'), (.152, .05, '#f0c587'), (.146, .052, '#fbe6bd'), (.08, .054, '#fbe6bd'))], 18)

    def alface(z, ra, fase, n):
        def S(u, v):
            a = math.tau * u
            q = ra * (.62 + .38 * v) * (1 + (.05 * math.sin(a * 9 + fase) + .035 * math.sin(a * 5 + fase * 2)) * v)
            return Vector((q * math.cos(a), q * math.sin(a), z + v * v * (.017 * math.sin(a * 9 + fase + 1.3) + .009 * math.sin(a * 14)) - .012 * v)) * e
        p.grade(S, n, 2, lambda u, v: mistura(C('#4f9e3c'), C('#b6e56a'), v ** 1.3 * (.75 + .25 * math.sin(u * 40))), True, rumo=Z)
        p.grade(lambda u, v: S(u, .5 + v / 2) - Vector((0, 0, .004)), n, 1, '#3f8a38', True, rumo=-Z)
    alface(.062, .19, 0, folhas)
    p.torno([(q * e, z * e, c) for q, z, c in ((.13, .062, '#4f2b1c'), (.158, .07, '#6b3b25'), (.162, .088, '#824a2d'), (.15, .102, '#935634'), (.1, .104, '#935634'))], 18,
            onda=lambda a, k: 1 + .02 * math.sin(a * 7 + k))
    # queijo: quadrado amolecido que escorre pelas quinas

    def Q(u, v):
        x, y = (u - .5) * .35, (v - .5) * .35
        d = max(0, math.hypot(x, y) - .15)
        k = 1 - .25 * min(1, d / .08)
        return (Matrix.Rotation(.62, 3, 'Z') @ Vector((x * k, y * k, .112 - d * .95 - (.01 if d > .012 else 0)))) * e
    p.grade(Q, 8, 8, lambda u, v: mistura(C('#ffd24a'), C('#ffa918'), max(0, math.hypot(u - .5, v - .5) - .4) * 2.5), rumo=Z)
    for i in range(4):  # rodelas de tomate, uma por cima da outra
        a = i * math.tau / 4 - 1.2
        p.torno([(.082 * e, 0, '#b9281f'), (.09 * e, .009 * e, '#e2402f'), (.083 * e, .021 * e, '#f05a41'), (.07 * e, .022 * e, '#ff8f6b'), (0, .022 * e, '#ff7a58')], 12,
                (.098 * e * math.cos(a), .098 * e * math.sin(a), (.114 + .004 * i) * e))
    alface(.152, .166, 2, folhas)
    tz = .03
    p.torno([(q * e, (z + tz) * e, c) for q, z, c in ((.13, .136, '#f6d9a0'), (.153, .143, '#e2a257'), (.161, .166, '#cf8136'), (.155, .196, '#d58b3e'), (.13, .23, '#e5a14f'),
                                               (.088, .256, '#f3ba69'), (.043, .268, '#fbcd84'), (0, .271, '#fdd592'))], 20)
    for i in range(gergelim):
        t = (i + .6) / gergelim
        a = i * 2.39996 + rnd.uniform(-.2, .2)
        q = .128 * math.sqrt(t)
        z = .302 - .041 * (q / .13) ** 2.2 + .002
        n = Vector((math.cos(a) * q * 4.5, math.sin(a) * q * 4.5, 1)).normalized()
        p.grao(Vector((q * math.cos(a), q * math.sin(a), z)) * e, n, .0125 * e, .0075 * e, rnd.uniform(0, 3), '#fff4d8', .8)


def reflexo(p, r0, r1, z0, z1, giro=-115, larg=16, cor='#ffffff', seg=2):
    """Brilho do vidro: tira clara colada num cone de raio r0..r1."""
    a = math.radians(giro)

    def S(u, v):
        g = a + math.radians(larg) * (u - .5) * (math.sin(math.pi * (.12 + .76 * v)) ** .5)
        r = r0 + (r1 - r0) * v + .004
        return (r * math.cos(g), r * math.sin(g), z0 + (z1 - z0) * v)
    p.grade(S, seg, 5, cor, centro=(0, 0, (z0 + z1) / 2))


def suqueira(p):
    """Suqueira de vidro com suco de laranja, rodelas boiando e torneirinha. Base em z=0, altura .46."""
    p.torno([(.15, 0, '#8d5f3e'), (.158, .012, '#b8845a'), (.158, .034, '#d8a56c'), (.145, .046, '#e8bd88'), (.1, .047)], 16)
    vidro, suco = '#dff3f4', '#ff9a26'
    p.torno([(.1, .047, '#c9e4e6'), (.128, .055, vidro), (.134, .07, '#f08414'), (.138, .13, suco), (.142, .22, '#ffb03a'), (.144, .275, '#ffc65c'),
             (.146, .278, '#ffe7b0'), (.146, .29, '#f4fbf8'), (.148, .33, vidro), (.14, .35, '#ffffff'), (.146, .358, '#ffffff'), (.146, .366, '#cfe8ea')], 18)
    p.torno([(.156, .362, '#d9695a'), (.16, .372, '#e2705a'), (.156, .388, '#f08a72'), (.1, .41, '#f49a82'), (.04, .418, '#f7a994'), (0, .42, '#f7a994')], 16)
    p.torno([(.02, .415, '#e8bd88'), (.034, .436, '#f2cfa0'), (.03, .456, '#ffe2b8'), (0, .464, '#fff0d2')], 10)
    reflexo(p, .136, .147, .075, .33, -128, 24, '#fff6e2')
    reflexo(p, .136, .147, .09, .3, -106, 7, '#fff0cf', 1)
    for a, z, r in ((-72, .215, .046), (-38, .125, .04), (-150, .115, .036), (-20, .235, .038)):  # rodelas de laranja no vidro
        g = math.radians(a)
        n = Vector((math.cos(g), math.sin(g), .04)).normalized()
        q = base_de(n)
        c = Vector((math.cos(g) * .139, math.sin(g) * .139, z))
        k = 12
        anel = lambda f, h: [c + q @ Vector((r * f * math.cos(math.tau * i / k), r * f * math.sin(math.tau * i / k), h)) for i in range(k)]
        p.add(anel(1, .002) + anel(.82, .006) + [c + n * .006],
              [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)] + [(k + i, k + (i + 1) % k, 2 * k) for i in range(k)],
              ['#ff8a1c'] * k + [('#fff1c0', '#ffd25a')[i % 2] for i in range(k)] + ['#fff1c0'])
    # torneirinha
    p.tubo([(0, -.13, .095), (0, -.185, .095), (0, -.205, .085), (0, -.207, .05)], [.017, .017, .017, .014], '#a9b8bf', 7, '#dfe8eb')
    p.tubo([(0, -.178, .1), (0, -.178, .135)], .009, '#c3ced3', 5)
    p.tubo([(-.03, -.178, .14), (.03, -.178, .14)], .012, '#d9503f', 6, '#ee7a62')


def copo(p, suco, suco2, canudo, fruta=None, r=.05, h=.16, giro=0):
    """Copo de vidro cheio, com canudo listrado e fatia na borda."""
    p.torno([(r * .72, 0, '#d6eef0'), (r * .78, .012, '#e9f7f7'), (r * .8, .02, suco), (r * .97, h * .74, suco2), (r * .98, h * .76, '#fffdf4'),
             (r * 1.06, h, '#eef9f8'), (r * 1.02, h + .003, '#ffffff'), (r * .96, h - .004, '#d3ecee'), (r * .92, h * .8, '#e2f3f2'), (r * .9, h * .8, suco2), (0, h * .81, tom(C(suco2), 1.15))], 12)
    reflexo(p, r * .8, r * 1.04, .025, h * .93, -118, 26, '#ffffff', 1)
    a = Vector((-.012, .012, h * .75))
    b = a + Vector((.045, .01, .13))
    pts = [a + (b - a) * i / 6 for i in range(7)] + [b + Vector((.04, -.01, .018))]
    p.tubo(pts, .0095, canudo, 6, cores=[canudo if i % 2 else '#ffffff' for i in range(8)])
    if fruta:
        k = 10
        c = Vector((-r * .85, -r * .5, h + .008))
        n = Vector((-.25, -.9, .35)).normalized()
        q = base_de(n)
        for lado in (1, -1):
            anel = lambda f: [c + q @ Vector((.036 * f * math.cos(math.tau * i / k), .036 * f * math.sin(math.tau * i / k), .005 * lado)) for i in range(k)]
            fs = [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)] + [(k + i, k + (i + 1) % k, 2 * k) for i in range(k)]
            if lado > 0:
                p.add(anel(1) + anel(.78) + [c + n * .005], fs, [fruta[0]] * k + [fruta[1]] * (k + 1))


def casquinha(p, cor, cor2, cor3=None, enfeite='granulado'):
    """Casquinha quadriculada com uma ou duas bolas. Ponta em z=0, boca em z=.15."""
    n, L = 12, 5
    vs, cs = [], []
    for j in range(L + 1):
        t = j / L
        for i in range(n):
            a = math.tau * (i + .5 * j) / n
            r = .008 + .05 * t
            vs.append((r * math.cos(a), r * math.sin(a), .15 * t))
            cs.append(('#c98742', '#eebb74')[(i + j) % 2])
    p.add(vs, [f for j in range(L) for i in range(n) for f in
               ((j * n + i, j * n + (i + 1) % n, j * n + n + i), (j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i))], cs)
    p.torno([(.058, .138, '#d99a52'), (.066, .146, '#efbd7a'), (.066, .162, '#f6cd90'), (.055, .166, '#d99a52')], 12)
    bolas = [(.196, .066, cor, cor2)] + ([(.275, .055, cor3[0], cor3[1])] if cor3 else [])
    for z, r, a, b in bolas:
        p.torno([(r * .9, z - r * .62, tom(C(a), .85)), (r * 1.16, z - r * .46, a), (r * 1.12, z - r * .22, a), (r * 1.0, z, mistura(C(a), C(b), .4)), (r * .86, z + r * .5, b),
                 (r * .5, z + r * .86, b), (0, z + r, tom(C(b), 1.1))], 14, onda=lambda g, k: 1 + (.07 * math.sin(g * 6 + z * 30) if k in (1, 2) else 0))
    z, r = bolas[-1][:2]
    if enfeite == 'granulado':
        for i in range(12):
            g, q = i * 2.4, math.sqrt((i + .7) / 13) * .85
            nn = Vector((q * math.cos(g), q * math.sin(g), math.sqrt(1 - q * q)))
            p.grao(Vector((0, 0, z)) + nn * r * 1.01, nn, .012, .0045, i * 1.7, ('#ff6f91', '#ffd84f', '#6ec6e8', '#8bd06a', '#ffffff')[i % 5], 1.2)
    elif enfeite == 'cereja':
        p.bola((0, 0, z + r + .012), .02, 8, 5, '#c9252f', '#ff6a63')
        p.tubo([(0, 0, z + r + .028), (.006, 0, z + r + .05), (.02, 0, z + r + .064)], .0035, '#5f8a3c', 4)
    elif enfeite == 'calda':
        p.torno([(r * .97, z + r * .28, '#5b3020'), (r * .93, z + r * .5, '#74402a'), (r * .52, z + r * .92, '#8a5236'), (0, z + r * 1.06, '#a86a48')], 14,
                onda=lambda g, k: 1.02 + (.05 * math.sin(g * 5) if k == 0 else 0))
        p.tubo([(r * .35, .01, z + r * .6), (r * .9, .02, z + r * 1.75)], .011, '#e0a860', 6, '#f5d096')


def chapa(p, w=.5, d=.4):
    """Chapa quente com forninho embaixo: hamburgueres, salsichas e espatula. Base em z=0."""
    p.caixa((0, .01, .06), (w - .02, d - .04, .1), '#59606b')
    p.tabua((0, -d / 2 + .02, .06), X, Z, w, .1, .03, '#7a8492', .01)
    for i, c in enumerate(('#e2705a', '#ffcf5a', '#ffcf5a')):  # botoes
        k = Vector((-.17 + i * .085, -d / 2 + .004, .062))
        p.com(T(*k, rx=90), Monte.torno, [(.024, 0, '#4a3a35'), (.022, .012, c), (.016, .018, tom(C(c), 1.2)), (0, .019)], 9)
    p.tabua((.14, -d / 2 + .004, .062), X, Z, .15, .055, .014, '#3a3436', .006)  # visor do forninho
    p.fita([(.085, -d / 2 - .005, .05), (.195, -d / 2 - .005, .05)], .012, FRENTE, '#ff9a3c')
    p.com(T(0, 0, .11), lambda p: p.add(*bandeja(w, d, .035, '#5a5f69', '#3d4047')))
    z = .122
    for x, y in ((-.15, .07), (-.02, .09), (-.12, -.075)):
        p.torno([(.052, 0, '#4f2b1c'), (.06, .008, '#6b3b25'), (.058, .02, '#8a4f30'), (.045, .026, '#9c5c39'), (0, .027, '#9c5c39')], 12, (x, y, z))
        for k in (-.02, 0, .02):
            c = math.sqrt(.045 ** 2 - k * k)
            p.fita([(x - c * .7 + k, y - c * .7 - k, z + .0285), (x + c * .7 + k, y + c * .7 - k, z + .0285)], .007, Z, '#4a2718')
    # queijo derretendo num deles
    p.grade(lambda u, v: (-.02 + (u - .5) * .1, .09 + (v - .5) * .1, z + .032 - 1.6 * max(0, math.hypot(u - .5, v - .5) - .45) * .1), 4, 4, '#ffc53a', rumo=Z)
    for i in range(3):
        y0, x0 = -.1 + i * .052, .115 + .012 * (i % 2)
        pts = [(x0 - .075 + .15 * t, y0 + .012 * math.sin(math.pi * t), z + .02) for t in (0, .08, .3, .5, .7, .92, 1)]
        p.tubo(pts, [.008, .018, .021, .021, .021, .018, .008], p.var('#c9502f', .08), 8, cores=['#8f3320', '#c9502f', '#d9653c', '#b8432a', '#d9653c', '#c9502f', '#8f3320'])
    # espatula encostada
    p.tubo([(.2, .16, z + .02), (.23, .08, z + .06), (.262, -.04, z + .13)], [.006, .008, .015], '#c3ced3', 6, cores=['#c3ced3', '#c3ced3', TRONCO])
    p.tabua((.18, .15, z + .012), X, Y, .09, .1, .008, '#d5dfe3', .003)


def bandeja(w, d, b, fora, dentro):
    """Retangulo de borda alta: (verts, faces, cores) para Monte.add."""
    aneis = [(0, 0, fora), (0, b, fora), (.014, b, tom(C(fora), 1.3)), (.022, .01, dentro)]
    vs, cs = [], []
    for r, z, c in aneis:
        vs += [(sx * (w / 2 - r), sy * (d / 2 - r), z) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        cs += [c] * 4
    fs = [(k * 4 + i, k * 4 + (i + 1) % 4, k * 4 + 4 + (i + 1) % 4, k * 4 + 4 + i) for k in range(3) for i in range(4)] + [(12, 13, 14, 15)]
    return vs, fs, cs


def bisnaga(p, cor, cor2, tampa='#fffaf0'):
    p.torno([(.034, 0, tom(C(cor), .8)), (.042, .008, cor), (.043, .05, cor), (.036, .064, cor2), (.036, .076, cor2), (.043, .09, cor2), (.041, .12, cor2), (.026, .142, cor2),
             (.026, .15, tampa), (.022, .158, tampa), (.007, .195, tampa), (0, .197, cor)], 12)
    reflexo(p, .042, .042, .012, .115, -120, 26, tom(C(cor2), 1.35), 1)


def cardapio(p, w=.62, h=.42):
    """Lousa so' com desenhos em relevo: sanduiche, suco e sorvete. Centro na origem, frente = -Y."""
    p.tabua((0, 0, 0), X, Z, w, h, .03, '#3f5a4e', .006, 1, veio=.02)
    for s in (-1, 1):
        p.tabua((0, -.008, s * h / 2), X, Z, w + .05, .04, .04, p.var(MADEIRA2), .01)
        p.tabua((s * w / 2, -.008, 0), Z, -X, h, .04, .036, p.var(MADEIRA2), .01)
        p.prego((s * w / 2, -.03, h / 2), r=.011)
        p.prego((s * w / 2, -.03, -h / 2), r=.011)
    p.com(T(-.185, -.01, -.075, e=(.52, .28, .52)), sanduiche, gergelim=8, folhas=20)
    p.com(T(.005, -.02, -.095, e=(1, .4, 1)), copo, '#ff8a1c', '#ffb84a', '#ff6f91')
    p.com(T(.18, -.02, -.145, e=(.9, .4, .9)), casquinha, '#ff8fb8', '#ffc4da', None, 'cereja')
    for x in (-.095, .09):
        p.fita([(x, -.017, -.13), (x + .004, -.017, 0), (x, -.017, .12)], .006, FRENTE, '#a9c4b4')
    for x, k in ((-.185, 3), (.005, 1), (.18, 2)):  # preco em moedinhas
        for i in range(k):
            p.com(T(x + (i - (k - 1) / 2) * .036, -.014, -.155, rx=90), Monte.torno, [(.014, 0, '#d99a2b'), (.014, .007, '#ffcf5a'), (0, .009, '#ffe9a8')], 8)


def bola_pao(p, c, r, giro=0):
    """Paozinho comprido com pestana."""
    def faz(p):
        p.bola((0, 0, 0), (r * 1.7, r, r * .85), 10, 6, '#d98d42', '#ffd38a', -.3)
        for i in range(3):
            x = (i - 1) * r * .85
            zz = r * .85 * math.sqrt(max(0, 1 - (x / (r * 1.7)) ** 2)) + .003
            p.grao((x, 0, zz), Vector((x * .5 / r, 0, 1)), r * .2, r * .62, .35, '#fff0cc', .1)
    p.com(T(*c, rz=giro), faz)


def folhagem(lobos, n, comp, larg, semente, cores=('#3d8a3c', '#5fb04c', '#a6dd6c')):
    return Malha(semente).copa(lobos, n, comp, larg, cores, fundo=-.5)


def vaso(p, x, y, z, r=.12, h=.2, cor='#c97a58', cor2='#e09a76'):
    p.torno([(r * .7, 0, tom(C(cor), .85)), (r * .92, h * .72, cor), (r * 1.08, h * .74, cor2), (r * 1.1, h, cor2), (r * .96, h + .004, tom(C(cor2), 1.1)), (r * .9, h - .02, '#6b4a35'), (0, h - .012, '#7d5a40')], 14, (x, y, z))


def barraca_lanches():
    p, v = Monte(3), Monte(4)
    estrutura(p, '#d9584a', '#e5705a', ('#f2643c', '#ffc34a', '#fff3dc', '#ffb93b'))
    luzinhas(p, v, cores=('#ffeab0', '#ffdcb8', '#fff4cc'))
    lampiao_pendurado(p, v, 1.03)
    zb, zd = .8, .975
    # tabua com os sanduiches
    p.tabua((-.75, -.7, zb + .016), X, Y, .78, .4, .034, '#b06f3c', .012, 4)
    p.torno([(.03, 0, '#b06f3c'), (.03, .03, '#c98a50'), (0, .03)], 8, (-1.14, -.7, zb))
    for x, g in ((-.94, 0), (-.55, 70)):
        p.torno([(.12, 0, '#e8dcc4'), (.185, .012, '#ffffff'), (.19, .018, '#ffffff'), (.178, .018, '#e2705a'), (.165, .014, '#fffaf0'), (.1, .008, '#fffaf0')], 18, (x, -.7, zb + .034))
        p.com(T(x, -.7, zb + .042, rz=g, e=1.02), sanduiche)
    # suqueira com copos na frente
    p.com(T(-.93, -.12, zd, rz=-6, e=.98), suqueira)
    for x, y, a, b, c, f in ((-.17, -.84, '#e8485a', '#ff8593', '#ff5f7e', ('#d92f3c', '#ff8f8a')), (-.02, -.8, '#ffb01f', '#ffd75e', '#53b3d9', ('#ffc21f', '#fff2a8')),
                             (.13, -.84, '#79b83e', '#b6e07a', '#f28a3c', ('#5fa83a', '#d8f2a0'))):
        p.com(T(x, y, zb), copo, a, b, c, f)
    # chapa no degrau, a direita
    p.com(T(.79, -.135, zd, e=(1.15, .84, .9)), chapa)
    # degrau: bisnagas, guardanapos, paes, porta-casquinhas
    for i, (a, b) in enumerate((('#d8352c', '#f0584a'), ('#f0a91c', '#ffcf45'), ('#efe2c2', '#fffaf0'))):
        p.com(T(-.7 + i * .09, -.17 - .02 * (i % 2), zd, e=1.05), bisnaga, a, b, '#fffaf0' if i < 2 else '#f08a72')
    p.tabua((-.61, -.02, zd + .035), X, Z, .15, .07, .06, '#8fb8c4', .012, tras=True)  # guardanapos
    for i in range(3):
        y = -.04 + i * .018
        q = [(-.675, y, zd + .06), (-.545, y, zd + .06), (-.552, y + .01, zd + .15 - i * .004), (-.668, y + .01, zd + .15 - i * .004)]
        p.add(q, [(0, 1, 2, 3)], ['#e9e0d2', '#e9e0d2', '#ffffff', '#ffffff'])
        p.add(q, [(3, 2, 1, 0)], ['#e9e0d2', '#e9e0d2', '#ffffff', '#ffffff'])
    p.torno([(.12, 0, '#a86f3f'), (.17, .06, '#d8a56c'), (.176, .075, '#f0c88e'), (.16, .075, '#c08a55'), (.1, .035, '#8d5f3e'), (0, .035)], 16, (-.84, .79, 1.04),
            onda=lambda a, k: 1 + .02 * math.sin(a * 8))
    for x, y, z, g in ((-.92, .77, .075, 20), (-.79, .74, .075, -25), (-.83, .85, .08, 5), (-.85, .78, .135, -8)):
        bola_pao(p, (x, y, 1.04 + z), .052, g)
    # casquinhas no balcao
    p.tabua((.73, -.62, zb + .075), X, Y, .72, .16, .025, p.var(MADEIRA2), .01, 4)
    for s in (-1, 1):
        p.tabua((.73 + s * .33, -.62, zb + .035), Y * -s if s < 0 else Y, Z, .14, .07, .03, p.var(MADEIRA), .008, tras=True)
    for i, (a, b, c, f) in enumerate((('#ff8fb8', '#ffc4da', None, 'granulado'), ('#f7e6b4', '#fffaf0', ('#8a5236', '#b67a52'), 'cereja'), ('#8fd3a4', '#cdf2d4', None, 'calda'),
                                      ('#b79be8', '#dccbfa', ('#ff9e6e', '#ffd0ae'), 'granulado'))):
        p.com(T(.475 + i * .172, -.655, zb + .008, rx=-18, e=1.18) @ T(rz=i * 40), casquinha, a, b, c, f)
    # cardapio na frente do balcao
    p.com(T(-.68, -.885, .4, rx=-5), cardapio)
    # bandeirinhas na frente do balcao
    cd = lambda t: Vector((-.3 + 1.36 * t, -.9, .69 - .07 * math.sin(math.pi * t * 2) ** 2))
    p.tubo([cd(i / 12) for i in range(13)], .007, '#fff3dc', 4, pontas=False)
    for i in range(8):
        a, b = cd((i + .1) / 8), cd((i + .9) / 8)
        c = p.var(('#ffcf5a', '#fffaf0', '#8fd3a4', '#ffb09a')[i % 4], .03)
        p.add([a, b, (a + b) / 2 + Vector((0, -.012, -.15))], [(0, 2, 1)], [c, c, tom(c, 1.05)])
    # caixotes do lado esquerdo e vaso do direito
    caixote_feira(p, -1.335, -.74, 0, .31, .4, .3, 2)
    for i, (x, y) in enumerate(((-1.41, -.85), (-1.27, -.84), (-1.4, -.71), (-1.26, -.7), (-1.41, -.6), (-1.28, -.59), (-1.33, -.77))):
        z = .29 if i < 6 else .36
        p.bola((x, y, z), .062, 9, 6, '#c9301f', '#ff6a4a', -.4)
        for k in range(4):
            a = k * math.tau / 4 + i
            p.grao((x + .012 * math.cos(a), y + .012 * math.sin(a), z + .062), Z, .02, .007, a, '#4f9a3c', .3)
    caixote_feira(p, -1.335, -.3, 0, .31, .4, .3, -3)
    caixote_feira(p, -1.335, -.27, .3, .3, .36, .26, 4, '#e0b07a')
    plantas = [folhagem([(-1.4, -.36, .6, .085, .09, .075), (-1.27, -.37, .6, .085, .09, .075), (-1.33, -.22, .62, .11, .1, .08)], 60, .1, .05, 7, ('#4c9a3c', '#86c84c', '#cdf08a'))]
    vaso(p, 1.35, -.72, 0, .13, .22)
    f = folhagem([(1.35, -.72, .34, .14, .14, .13)], 60, .1, .042, 9)
    for dx, dy, dz, cor in ((-.09, -.09, .4, '#ff8a76'), (.07, -.1, .42, '#ffd75e'), (0, .0, .49, '#ff9ec2'), (.1, .03, .43, '#fffaf0'), (-.08, .04, .45, '#ffb03a')):
        f.flor((1.35 + dx, -.72 + dy, dz), (dx * 3, -.6, .8), 6, .062, .034, tom_hex(cor, .85), cor, 18, -28, ('#ffb83d', '#ffe9a8'), .018, .014)
    plantas.append(f)
    caixote_feira(p, 1.34, -.28, 0, .3, .38, .28, -4)
    for i in range(5):
        x, y = 1.28 + .12 * (i % 2), -.4 + .1 * (i // 2)
        p.bola((x, y, .27), .058, 9, 5, '#f08a1c', '#ffc65c', -.3)
    # estantes de tras: potes de conserva, sacos de farinha e caixinhas
    for x, z, a, b in ((-1.02, .6, '#e8505a', '#ff8a86'), (-.84, .6, '#f0a91c', '#ffd75e'), (-.66, .6, '#79b83e', '#c6e87a'), (.7, 1.04, '#8a5cc0', '#c79bea'), (.9, 1.04, '#f0a91c', '#ffd75e')):
        pote(p, x, .79, z, a, b)
    for x, y, e in ((-.98, .8, 1), (-.7, .79, .9)):
        saco(p, x, y, .14, e)
    for x, z, w, k in ((.72, .6, .24, '#f2b03a'), (.99, .6, .2, '#8fd3a4'), (.84, .14, .4, '#e2806a')):
        p.tabua((x, .81, z + .1), X, Y, w, .18, .2, p.var(k), .012, tras=True)
        p.tabua((x, .81, z + .205), X, Y, w * .3, .182, .012, '#fffaf0', .004)
    # letreiro: sanduiche de verdade, meio embutido
    m = placa_redonda(p, '#c9503c', '#ffe9b4', '#fff6dc')
    p.com(m @ T(0, -.135, -.2, rx=4, e=(1.42, .52, 1.42)), sanduiche, gergelim=14, folhas=22)
    fecha('stall_food', p, v, plantas)


def pote(p, x, y, z, cor, cor2, r=.07, h=.17):
    """Vidro de conserva com tampa de pano."""
    p.torno([(r * .9, 0, cor), (r, .02), (r, h * .7, cor2), (r * .75, h * .82, '#fffaf0'), (r * 1.12, h * .8, '#e2705a'), (r * .95, h, '#ff9d86'), (0, h * 1.04)], 8, (x, y, z))


def saco(p, x, y, z, e=1.0, cor='#e6d2ab'):
    p.torno([(.1 * e, 0, cor), (.135 * e, .07 * e), (.125 * e, .2 * e, '#f6e8c8'), (.06 * e, .27 * e, '#c9a873'), (.085 * e, .34 * e, '#f6e8c8'), (0, .31 * e)], 8, (x, y, z))


def rolo_corda(p, x, y, z, r=.11, cor='#cfae78'):
    for i in range(2):
        p.torno([(r * .55, .045 * i, tom(C(cor), .7)), (r * (1 - .04 * i), .045 * i, cor), (r * (1.04 - .04 * i), .045 * i + .022, tom(C(cor), 1.2)), (r * (.96 - .04 * i), .045 * i + .045, cor), (r * .55, .045 * i + .045, tom(C(cor), .7))], 9, (x, y, z))


# ---------- do mar ----------
TS = (0, .03, .1, .22, .4, .58, .76, .9, 1)
HS = (.1, .36, .66, .9, 1, .9, .62, .36, .28)
WS = (.12, .4, .72, .96, 1, .84, .52, .26, .15)


def tabela(tab, t):
    for i in range(len(TS) - 1):
        if t <= TS[i + 1]:
            return tab[i] + (tab[i + 1] - tab[i]) * (t - TS[i]) / (TS[i + 1] - TS[i])
    return tab[-1]


def peixe_gordo(p, L, H, W, cores, nad, padrao=None, esc=True, cheio=False, fino=False):
    """Peixe roliço de lado: cabeca em +X, costas em +Z, flanco visto por -Y. cores = (costas, meio, barriga)."""
    dorso, meio, bar = (C(c) for c in cores)
    nad = C(nad)

    def corpo(t, a, sobe=0.0):
        """a em graus a partir das costas, passando pela frente (-Y)."""
        g = math.radians(a)
        h, w = H / 2 * tabela(HS, t) + sobe, W / 2 * tabela(WS, t) + sobe
        return Vector((L * (.5 - .76 * t), -w * math.sin(g), h * math.cos(g) - .04 * H * math.sin(math.pi * t)))

    def cor(t, a):
        k = (1 - math.cos(math.radians(max(0, min(180, a if a <= 180 else 360 - a))))) / 2
        c = mistura(dorso, meio, k * 2.2) if k < .45 else mistura(meio, bar, (k - .45) * 2.6)
        if padrao:
            c = padrao(t, a, c)
        return tom(c, 1.05) if t < .2 else c
    nt, na = len(TS) - 1, (14 if cheio else 10 if fino else 8)
    a0, a1 = (0, 360) if cheio else (-14, 194)
    vs = [corpo(t, a0 + (a1 - a0) * i / na) for t in TS for i in range(na + 1)]
    cs = [cor(t, a0 + (a1 - a0) * i / na) for t in TS for i in range(na + 1)]
    m = na + 1
    fs = [(j * m + m + i, j * m + m + i + 1, j * m + i + 1, j * m + i) for j in range(nt) for i in range(na)]
    p.add(vs + [corpo(0, 90) + Vector((L * .012, W * .03, 0))], fs + [(i, i + 1, len(vs)) for i in range(na)], cs + [tom(cor(0, 90), .9)])
    # escamas: conchinhas sobrepostas, da cauda para a cabeca
    if esc:
        dt, da = (.082, 23) if fino else (.1, 27)
        n = int(.56 / dt)
        for k in range(n):
            t = .88 - k * dt
            for i in range(6):
                a = 32 + i * da + (da / 2 if k % 2 else 0)
                if a > 156:
                    continue
                c = cor(t, a)
                arco = [(t - dt * .55, a - da * .42), (t + dt * .1, a - da * .5), (t + dt * .5, a - da * .28), (t + dt * .62, a), (t + dt * .5, a + da * .28), (t + dt * .1, a + da * .5), (t - dt * .55, a + da * .42)]
                q = [corpo(min(1, x), y, .002 if j in (0, 6) else .055 * H * dt * 3) for j, (x, y) in enumerate(arco)]
                p.add(q + [corpo(t, a, .05 * H * dt * 3)], [(j, j + 1, 7) for j in range(6)],
                      [c] + [tom(c, 1.28)] * 5 + [c, tom(c, .93)])
    lados = (1, -1) if cheio else (1,)
    for s in lados:
        e = lambda q: Vector((q.x, q.y * s, q.z))
        # guelra
        pts = [e(corpo(.285 + .055 * math.sin(math.radians((a - 46) * 2.05)), a, .004)) for a in (46, 62, 80, 98, 116, 134)]
        p.fita(pts, [k * L / .4 for k in (.003, .008, .011, .011, .008, .003)], [Vector((0, -s, .1))] * 6, tom(meio, .66))
        # olho grande
        o, r = e(corpo(.13, 64)), H * .125
        q = T(*o, rx=0)
        p.bola(o + Vector((0, -s * r * .15, 0)), (r, r * .62, r), 9, 5, '#fffdf6', '#ffffff')
        p.bola(o + Vector((r * .12, -s * r * .5, 0)), (r * .62, r * .42, r * .66), 7, 4, '#2c2430', '#4a3d4c')
        p.bola(o + Vector((r * .32, -s * r * .84, r * .26)), r * .2, 5, 3, '#ffffff')
        # boca
        b = [e(corpo(t, a, .005)) for t, a in ((.012, 104), (.04, 119), (.08, 121), (.118, 106))]
        p.fita(b, .0095 * L / .4, Vector((.3, -s, 0)).normalized(), tom(dorso, .3))
        # barbatana do peito
        k = corpo(.36, 102, .01)

        def pec(u, w):
            a = math.radians(-34 + 68 * u)
            q = L * .17 * w * (1 - .25 * abs(u - .5) * 2)
            return e(k + Vector((-q * math.cos(a), -.1 * W * w - .16 * W * math.sin(math.pi * u) * w, q * math.sin(a) - .25 * q)))
        p.grade(pec, 6, 2, lambda u, w: tom(nad, (1.18 if round(u * 6) % 2 else .92) * (.82 + .25 * w)), rumo=Vector((0, -s, 0)))
    # costas, barriga e cauda (planas, com raios)

    def leque(f, n, rot=2):
        def S(s):
            return lambda u, w: f(u, w) + Vector((0, -s * .06 * W * math.sin(math.pi * u) * (1 - w * .5) - s * .004, 0))
        for s in (1, -1) if cheio else (1,):
            p.grade(S(s), n, rot, lambda u, w: tom(nad, (1.2 if round(u * n) % 2 else .88) * (.78 + .3 * w)), rumo=Vector((0, -s, 0)))
    leque(lambda u, w: corpo(.24 + .52 * u, 0, -.02 * H) + Vector((-w * L * .07, 0, w * H * (.13 + .2 * math.sin(math.pi * (.15 + .75 * u)) + (.03 if round(u * 8) % 2 else 0)))), 8)
    leque(lambda u, w: corpo(.56 + .24 * u, 180, -.02 * H) + Vector((-w * L * .08, 0, -w * H * (.1 + .13 * math.sin(math.pi * (.2 + .6 * u))))), 4)

    def cauda(u, w):
        z = (u - .5) * 2
        q = corpo(.97, 90)
        base = Vector((q.x, 0, q.z + z * H * .13))
        ponta = Vector((-L * (.5 - .1 * (1 - abs(z) ** 1.2) - .02 * (round(u * 8) % 2)), 0, q.z + z * H * .47))
        return base + (ponta - base) * w
    leque(cauda, 8, 3)


def listras(cor, n, k=1.0):
    c = C(cor)
    return lambda t, a, b: mistura(b, c, k * (1 if 10 > a or a > 0 else 0) * max(0, math.sin(t * math.pi * n)) ** 2) if a < 95 and t > .24 else b


def faixa_lado(cor):
    c = C(cor)
    return lambda t, a, b: mistura(b, c, max(0, 1 - abs(a - 78) / 24)) if t > .2 else b


def pintas(cor):
    c = C(cor)
    return lambda t, a, b: c if (round(a / 23) + TS.index(t) if t in TS else round(a / 27) + round(t * 10)) % 3 == 0 and 5 < a < 110 and t > .15 else b


def gelo(p, x0, x1, S, n):
    """Pedrinhas de gelo soltas sobre a rampa S(x, k)."""
    for i in range(n):
        x, k = p.r.uniform(x0, x1), p.r.choice((p.r.uniform(.02, .32), p.r.uniform(.02, .98), p.r.uniform(.72, .98)))
        c = Vector(S(x, k))
        s = p.r.uniform(.017, .034)
        q = Matrix.Rotation(p.r.uniform(0, 6), 3, 'Z') @ Matrix.Rotation(p.r.uniform(-.7, .7), 3, 'X') @ Matrix.Rotation(p.r.uniform(-.7, .7), 3, 'Y')
        vs = [c + q @ Vector((a * s * p.r.uniform(.75, 1.1), b * s * p.r.uniform(.75, 1.1), e * s * p.r.uniform(.6, .95))) for e in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        t = p.r.uniform(0, 1)
        cs = [mistura(C('#b4e4f5'), C('#def6fd'), t)] * 4 + [mistura(C('#ecfaff'), C('#ffffff'), t)] * 4
        for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)):
            p.add([vs[j] for j in f], [(0, 1, 2, 3)], [cs[j] for j in f])


def caranguejo(p):
    """Caranguejo sorridente que espia do balde. Origem no centro do casco, olha para -Y."""
    a, b = '#e0452f', '#ff8a5c'
    p.bola((0, 0, 0), (.125, .095, .07), 14, 8, '#c9381f', b)
    p.bola((0, -.02, -.022), (.112, .085, .05), 12, 5, '#f7b98c', '#ffd9b0')
    for x, y, r in ((-.05, .02, .014), (.055, .015, .012), (.0, .045, .015), (-.02, -.02, .009)):
        z = .07 * math.sqrt(max(0, 1 - (x / .125) ** 2 - (y / .095) ** 2))
        p.torno([(r, 0, '#ffb48a'), (r * .6, .004), (0, .005)], 7, (x, y, z - .001))
    for s in (-1, 1):
        p.tubo([(s * .036, -.05, .045), (s * .042, -.062, .085), (s * .044, -.066, .105)], [.012, .01, .012], a, 6)
        p.bola((s * .045, -.07, .122), .027, 9, 6, '#ffffff')
        p.bola((s * .042, -.092, .124), (.014, .009, .016), 7, 4, '#2c2430')
        p.bola((s * .042 + .005, -.1, .13), .005, 4, 3, '#ffffff')
        # pinca: braco, palma e dois dedos
        p.tubo([(s * .1, -.03, .01), (s * .165, -.055, .03), (s * .185, -.075, .075)], [.02, .021, .024], a, 7, b)
        c = Vector((s * .185, -.085, .115))
        p.bola(c, (.046, .034, .044), 10, 6, a, b)
        for d, comp in ((-1, .058), (1, .05)):
            q = [c + Vector((d * .02, 0, .025)), c + Vector((d * .045, -.004, .055)), c + Vector((d * .034, -.008, .055 + comp * .55)), c + Vector((d * .008, -.01, .05 + comp))]
            p.tubo(q, [.022, .021, .014, .003], a, 7, '#ffd0a8')
        for i in range(3):  # patinhas por cima da borda
            y = -.03 + i * .042
            p.tubo([(s * .1, y, -.01), (s * .165, y + .01, .02), (s * .195, y + .012, -.05)], [.012, .012, .003], a, 5, '#f7a07a')
    p.fita([(-.03, -.106, -.008), (-.014, -.112, -.02), (.014, -.112, -.02), (.03, -.106, -.008)], .009, FRENTE, '#5e130c')


def balde(p, r=.15, h=.2):
    """Balde de aduelas com aros e alca de corda."""
    n = 12
    for i in range(n):
        a0, a1 = math.tau * (i + .04) / n, math.tau * (i + .96) / n
        c = p.var('#6fb3c9' if i % 2 else '#86c4d6', .06)
        f = lambda a, q, z: (q * math.cos(a), q * math.sin(a), z)
        p.add([f(a0, r * .82, 0), f(a1, r * .82, 0), f(a1, r, h), f(a0, r, h), f(a1, r * .92, h), f(a0, r * .92, h), f(a1, r * .86, h * .7), f(a0, r * .86, h * .7)],
              [(0, 1, 2, 3), (3, 2, 4, 5), (5, 4, 6, 7)], [tom(c, .85)] * 2 + [tom(c, 1.05)] * 2 + [tom(c, 1.2)] * 2 + [tom(c, .55)] * 2)
    for z in (.16, .74):
        q = r * (.82 + .18 * z)
        p.torno([(q - .002, h * z, '#7f8c93'), (q + .008, h * z + .004, METAL), (q + .01, h * z + .022, '#e2eaed'), (q, h * z + .026, '#8d9aa1')], n, onda=lambda a, k: 1.01)
    p.torno([(r * .87, h * .72, '#3c8fae'), (0, h * .74, '#5ab4cc')], n)


def polvo(p):
    """Polvo roxo de cabeca redonda; os tentaculos escorrem pela beira. Origem na base da cabeca."""
    a, b, v = '#a9558f', '#e79ac4', '#ffd3e2'
    p.bola((0, .02, .105), (.1, .1, .115), 13, 7, a, b)
    for x, y, r in ((-.05, -.03, .02), (.055, .0, .017), (.0, .03, .024), (.03, -.045, .012)):
        n = Vector((x / .1, y / .1, math.sqrt(max(.05, 1 - (x / .1) ** 2 - (y / .1) ** 2)))).normalized()
        p.com(Matrix.Translation(Vector((n.x * .099, .02 + n.y * .099, .105 + n.z * .114))) @ base_de(n).to_4x4(), Monte.torno, [(r, -.002, '#f7bdd8'), (r * .6, .003), (0, .004)], 8)
    for s in (-1, 1):
        p.bola((s * .04, -.072, .092), (.024, .017, .028), 9, 6, '#ffffff')
        p.bola((s * .038, -.087, .09), (.013, .008, .017), 7, 4, '#2c2430')
        p.bola((s * .038 + .005, -.094, .097), .005, 4, 3, '#ffffff')
    p.fita([(-.014, -.082, .056), (0, -.085, .05), (.014, -.082, .056)], .006, FRENTE, '#6b2a55')
    for i in range(7):  # tentaculos em leque, com a ponta enrolada
        g = math.radians(-172 + i * 27.3)
        d = Vector((math.cos(g), math.sin(g), 0))
        q = d.cross(Z) * (1 if i % 2 else -1)
        comp = .2 + .035 * (i % 3)
        pts = []
        for k in range(9):
            t = k / 8
            enr = max(0, t - .62) / .38
            pts.append(Vector((0, .0, .035)) + d * (.05 + comp * min(t, .62 + .2 * math.sin(enr * 2.6))) + q * (.022 * math.sin(t * 5) + .055 * enr ** 1.2 * math.cos(enr * 1.4))
                       + Z * (-.02 * math.sin(min(1, t * 2) * math.pi / 2) + .035 * math.sin(math.pi * enr) + .005))
        p.tubo(pts, [.034, .031, .027, .023, .02, .017, .014, .01, .005], a, 6, b)
        for k in (2, 3, 4, 5):
            n = Vector((d.x * .2, -.55, .8)).normalized()
            p.grao(pts[k] + n * (.027 - .0035 * k + .0035), n, .009, .009, 0, v, .5)


def balanca(p, x, y, z):
    """Balanca de gancho pendurada na travessa, com um peixinho no prato."""
    p.tubo([(x, y, 1.82), (x, y, z + .14)], .008, '#8a6a48', 4, '#c9a878', pontas=False)
    p.com(T(x, y, z, rx=90), Monte.torno, [(.115, -.045, '#3f86a8'), (.125, -.03, '#4a9fc4'), (.125, .02, '#5fb8d8'), (.112, .032, '#8ad4ea'), (.1, .026, '#e8dcc4'), (.096, .024, '#fffaf0'), (0, .024, '#fffaf0')], 18)
    for i in range(9):
        a = math.radians(-120 + i * 30)
        d = Vector((math.sin(a), 0, math.cos(a)))
        c = Vector((x, y - .026, z))
        p.fita([c + d * .068, c + d * .088], .01 if i % 2 == 0 else .006, FRENTE, ESCURO)
    a = math.radians(38)
    d = Vector((math.sin(a), 0, math.cos(a)))
    p.fita([Vector((x, y - .03, z)) - d * .02, Vector((x, y - .03, z)) + d * .078], [.02, .004], FRENTE, '#e2503c')
    p.com(T(x, y - .026, z, rx=90), Monte.torno, [(.014, 0, '#c23c2c'), (.01, .008, '#ff7a62'), (0, .009)], 8)
    zz = z - .13
    p.tubo([(x, y, zz + .02), (x, y, zz - .02), (x + .018, y, zz - .04), (x + .016, y, zz - .062), (x - .006, y, zz - .068), (x - .018, y, zz - .055)], .0075, '#8d9aa1', 5, '#dfe8eb')
    zp = z - .4
    for i in range(3):
        g = math.radians(90 + i * 120)
        p.tubo([(x, y, zz - .06), (x + .125 * math.cos(g), y + .125 * math.sin(g), zp + .035)], .004, '#9aa7ae', 3, pontas=False)
    p.torno([(.05, 0, '#8d9aa1'), (.11, .012, METAL), (.14, .04, '#e2eaed'), (.146, .044, '#ffffff'), (.13, .04, '#aebbc2'), (.07, .018, '#c9d4d9'), (0, .015, '#d5dfe3')], 15, (x, y, zp))
    p.com(T(x, y - .02, zp + .055, rx=-62, rz=-16), peixe_gordo, .25, .1, .08, ('#f0a020', '#ffcb45', '#fff0b8'), '#ff8a3c', None, False)


def latinha(p, cor, cor2, tampa=True, isca='#d97a6a', simbolo=True):
    """Lata de isca aberta, com minhocas de fora e um peixinho no rotulo."""
    p.torno([(.064, 0, '#9aa7ae'), (.07, .004, '#dfe8eb'), (.07, .012, cor), (.07, .075, cor2), (.07, .083, '#dfe8eb'), (.072, .09, '#ffffff'), (.064, .09, '#b9c6cc'), (.062, .068, '#5b4032'), (0, .072, '#7d5a40')], 16)
    if tampa:
        p.com(T(0, .066, .092, rx=68), Monte.torno, [(.062, -.004, '#aebbc2'), (.068, 0, '#eef3f5'), (.06, .004, '#c9d4d9'), (0, .003, '#dfe8eb')], 14)
        p.com(T(0, .066, .092, rx=68), Monte.torno, [(0, -.004, '#c9d4d9'), (.066, -.003, '#aebbc2')], 14)
    for i in range(3):
        g = i * 2.3
        c = Vector((.024 * math.cos(g), .024 * math.sin(g), .07))
        p.tubo([c, c + Vector((.008, -.012, .024)), c + Vector((.028 * math.cos(g), -.03, .03)), c + Vector((.045 * math.cos(g + .5), -.045, .014))], [.009, .0095, .009, .004], isca, 6, tom(C(isca), 1.3))
    if simbolo:
        p.bola((.004, -.066, .044), (.026, .012, .015), 9, 4, '#fff0d0', '#fffaf0')
        p.add([(-.016, -.0725, .044), (-.04, -.07, .06), (-.034, -.071, .044), (-.04, -.07, .028)], [(0, 1, 2), (0, 2, 3)], '#fffaf0')
        p.bola((.016, -.077, .048), .0035, 4, 3, ESCURO)


def rede(p, x0, x1, z0, z1, y=-.875):
    """Rede de losangos em barriga, com corda e boias em cima."""
    topo = lambda x: z1 - .055 * math.sin(math.pi * (x - x0) / (x1 - x0)) ** 2

    def S(x, k):  # k = 0 em cima
        t = (x - x0) / (x1 - x0)
        comp = (z1 - z0) * (.72 + .28 * math.sin(math.pi * t) - .1 * math.sin(t * 9))
        return Vector((x + .02 * math.sin(k * 5 + t * 7), y - .02 * math.sin(math.pi * k) - .012 * math.sin(t * 16), topo(x) - comp * k))
    n, q = 14, 5
    dx = (x1 - x0) / n
    for s in (-1, 1):
        for i in range(-q, n + q + 1):
            pts = [(x0 + (i + s * j / 2) * dx, j / q / 2) for j in range(2 * q + 1)]
            pts = [S(x, k) for x, k in pts if x0 - 1e-6 <= x <= x1 + 1e-6]
            if len(pts) > 1:
                p.fita(pts[::2] if len(pts) > 4 and len(pts) % 2 else pts, .0085, FRENTE, '#f3e3bd' if s > 0 else '#e2cc9a')
    p.tubo([S(x0 + (x1 - x0) * i / 12, 0) for i in range(13)], .014, '#c99a5c', 6, cores=[('#d8ab6c', '#b98549')[i % 2] for i in range(13)])
    for i in range(6):
        c = S(x0 + (x1 - x0) * (i + .5) / 6, 0) + Vector((0, -.02, -.005))
        a, b = (('#e2503c', '#ff8a6c'), ('#f7f0df', '#ffffff'), ('#ffb52e', '#ffdc7a'))[i % 3]
        p.bola(c, (.042, .034, .034), 8, 5, a, b)
    for i in range(1, 6):  # chumbinhos embaixo
        p.bola(S(x0 + (x1 - x0) * i / 6, 1), .014, 5, 3, '#6d7880', '#a9b5bb')


def boia_salva(p, x, y, z, r=.19, rr=.052):
    """Boia salva-vidas com corda em volta."""
    n, k = 28, 7
    vs, cs = [], []
    for i in range(n):
        a = math.tau * i / n
        for j in range(k):
            b = math.tau * j / k
            q = r + rr * math.cos(b) - rr
            vs.append((x + q * math.cos(a), y - rr * .9 * math.sin(b), z + q * math.sin(a)))
            verm = ((i + 2) % 7) < 3
            cs.append(tom(C('#e8523c' if verm else '#fffaf0'), .88 + .14 * max(0, math.sin(b))))
    p.add(vs, [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)], cs)
    for q in range(4):  # corda presa em quatro pontos
        a0 = math.radians(45 + q * 90)
        pts = [(x + (r + .012 + .03 * math.sin(math.pi * t)) * math.cos(a0 + t * math.pi / 2), y - .035, z + (r + .012 + .03 * math.sin(math.pi * t)) * math.sin(a0 + t * math.pi / 2)) for t in (0, .2, .5, .8, 1)]
        p.tubo(pts, .009, '#d8ab6c', 5, '#f0cf96', pontas=False)
    p.prego((x, y - .01, z + r - rr * 2 + .01), r=.02)


def vara(p, x, y, inc, cor, cor2, h=1.72, dx=0.0):
    """Vara encostada, com cabo de cortica, molinete e boinha na linha."""
    q = lambda t: Vector((x + dx * t, y + inc * t, h * t))
    p.tubo([q(0), q(.02), q(.04), q(.24), q(.25)], [.016, .024, .024, .021, .015], '#c99a5c', 7, cores=['#8d5f3e', '#8d5f3e', '#d9ad74', '#e8c491', '#5a4840'])
    p.tubo([q(.25), q(.6), q(1)], [.014, .011, .006], cor, 6, cor2)
    for t in (.45, .65, .83):
        p.torno([(.014, -.012, '#ffcf5a'), (.014, .012, '#ffe08a')], 5, q(t))
    c = q(.3) + Vector((0, -.045, 0))
    p.com(T(*c, ry=90), Monte.torno, [(.036, -.03, '#4a5660'), (.04, -.02, '#8d9aa1'), (.024, -.016, '#f3ead8'), (.024, .016, '#f3ead8'), (.04, .02, '#aebbc2'), (.036, .03, METAL), (0, .032, METAL)], 8)
    p.tubo([c + Vector((.035, 0, 0)), c + Vector((.055, -.01, .03)), c + Vector((.075, -.01, .03))], [.006, .006, .011], ESCURO, 5)
    a, b = q(1), q(.52) + Vector((0, -.06, 0))
    p.tubo([a, (a + b) / 2 + Vector((0, -.03, 0)), b], .003, '#fffaf0', 3, pontas=False)
    p.torno([(0, -.035, '#fffaf0'), (.02, -.018, '#fffaf0'), (.024, 0, '#fffaf0'), (.024, 0, '#e2503c'), (.018, .02, '#ff7a62'), (0, .034, '#ff7a62')], 8, b)


def barraca_pesca():
    p, v = Monte(8), Monte(9)
    estrutura(p, '#3f8db4', '#59a9ca', ('#3d9fd0', '#1f6f9f', '#f7fbf6', '#ffd15e'), (TRONCO, '#b8845a', '#dcb07c', '#efcb9a'))
    luzinhas(p, v, cores=('#ffeab0', '#e4f6ff', '#fff4cc'))
    lampiao_pendurado(p, v, -1.03)
    zb, zd = .8, .975
    # caixa de gelo inclinada para a rua
    x0, x1, ya, yf = -1.09, -.14, -.95, -.42
    rampa = lambda x, k: (x, ya + .02 + (yf - ya - .04) * k, zb + .055 + .1 * k + .008 * math.sin(x * 31) * math.cos(k * 9))
    p.tabua(((x0 + x1) / 2, ya, zb + .035), X, Z, x1 - x0 + .03, .075, .03, '#d9eef4', .008, 6)
    p.tabua(((x0 + x1) / 2, yf, zb + .09), X, Z, x1 - x0 + .03, .18, .03, '#cfe6ee', .008, 6, tras=True)
    for x, s in ((x0, -1), (x1, 1)):
        k = s * .012
        q = [(x + k, ya, zb), (x + k, yf, zb), (x + k, yf, zb + .18), (x + k, ya, zb + .075)]
        d = [(x - k, a, b) for _, a, b in q]
        p.add(q, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], '#c3dfe8')
        p.add(d, [(3, 2, 1, 0) if s > 0 else (0, 1, 2, 3)], '#b0d3df')
        p.add([q[3], d[3], d[2], q[2]], [(0, 1, 2, 3)[::-1] if s > 0 else (0, 1, 2, 3)], '#f0fafc')
    p.grade(lambda u, k: rampa(x0 + (x1 - x0) * u, k), 14, 6, lambda u, k: mistura(C('#c9eefa'), C('#ffffff'), .5 + .5 * math.sin(u * 71 + k * 23)), rumo=Z)
    gelo(p, x0 + .03, x1 - .03, rampa, 56)
    cardume = [  # x, k, giro, L, H, W, cores, nadadeira, desenho
        (-.965, .5, -66, .42, .17, .115, ('#2f5fa8', '#5f9ddb', '#e9f4ff'), '#3f78c2', listras('#1f3f78', 9)),
        (-.75, .47, -62, .43, .235, .14, ('#d43f35', '#f56f55', '#ffd6bd'), '#e8503c', None),
        (-.535, .52, -67, .39, .245, .125, ('#eaa51c', '#ffd23f', '#fff4b8'), '#3f86c2', listras('#3a4f8a', 5)),
        (-.31, .5, -65, .41, .21, .135, ('#2f9a7c', '#62cf9c', '#eaffd0'), '#ffa53c', pintas('#1f7a68')),
    ]
    inc = math.degrees(math.atan2(.1, yf - ya))
    for x, k, g, L, H, W, cor, nad, des in cardume:
        a, b, c = rampa(x, k)
        p.com(T(a, b, c + W * .32) @ T(rx=inc) @ T(rz=g) @ T(rx=-78), peixe_gordo, L, H, W, cor, nad, des)
    # rodelas de limao e salsa no gelo
    for x, k in ((-.86, .12), (-.42, .1), (-.64, .93)):
        a, b, c = rampa(x, k)
        p.com(T(a, b, c + .022, rx=24, ry=p.r.uniform(-20, 20)), Monte.torno, [(.045, 0, '#f0c21f'), (.047, .01, '#ffdf4a'), (.039, .014, '#fff6c0'), (.034, .014, '#ffe873'), (0, .015, '#fff3a8')], 12)
    # balde com o caranguejo, balanca
    p.com(T(.6, -.74, zb), balde)
    p.com(T(.6, -.76, zb + .215, rx=14), caranguejo)
    balanca(p, .93, -.66, 1.5)
    # degrau: polvo na bacia, latinhas, carreteis
    p.com(T(-.8, -.15, zd, rz=0, e=1.12), polvo)
    p.com(T(.6, -.18, zd, rz=8, e=1.1), latinha, '#d9503f', '#f0745e')
    p.com(T(.78, -.14, zd, rz=-10, e=1.1), latinha, '#e8a020', '#ffc84a', True, '#c98a5a')
    p.com(T(.97, -.18, zd, rz=5, e=1.1), latinha, '#4f9a5a', '#7cc67a', True, '#e88a9a')
    for i, (c1, c2) in enumerate((('#ff7a62', '#ffb09a'), ('#ffd04a', '#fff0a8'), ('#6ec6e8', '#c4ecfa'))):  # carreteis de linha
        x = .06 + i * .12
        p.torno([(.045, 0, '#c08a55'), (.05, .008, '#d8a56c'), (.046, .018, '#f0c88e'), (.03, .02, c1), (.036, .045, c2), (.03, .07, c1), (.046, .072, '#d8a56c'), (.05, .082, '#e8bd88'), (.044, .092, '#f6d9a8'), (.012, .092, '#8d5f3e'), (0, .08, '#5b4032')], 7, (x, -.84 + .03 * (i % 2), zb))
    # frente do balcao: rede com boias e salva-vidas
    rede(p, -1.06, -.16, .14, .67, -.9)
    boia_salva(p, .52, -.9, .39)
    # varas do lado direito, caixotes do esquerdo
    vara(p, 1.31, -.86, .1, '#d9503f', '#ffb09a', 1.74, -.02)
    vara(p, 1.42, -.78, .04, '#4f9a5a', '#c3e8b8', 1.68, .03)
    vara(p, 1.36, -.66, .02, '#8a5fb8', '#dcc4f5', 1.7, .0)
    caixote_feira(p, 1.35, -.72, 0, .28, .36, .2, 0, '#c99a66')
    caixote_feira(p, -1.335, -.74, 0, .31, .4, .3, 2, '#c99a66')
    r2 = lambda x, k: (x, -.92 + .36 * k, .27 + .015 * math.sin(x * 40 + k * 9))
    p.grade(lambda u, k: r2(-1.47 + .27 * u, k), 5, 5, '#dff5fb', rumo=Z)
    gelo(p, -1.46, -1.21, r2, 16)
    for i, (x, y, g, c1, c2) in enumerate(((-1.4, -.84, 20, '#f49a7a', '#ffe0c8'), (-1.26, -.75, -30, '#e8b46a', '#fff0c8'), (-1.39, -.65, 50, '#e58aa8', '#ffe0ea'))):  # vieiras
        def concha3(p, c1=c1, c2=c2):
            def S(u, w):
                a = math.radians(-70 + 140 * u)
                q = .085 * w * (1 + .05 * (1 if round(u * 10) % 2 else -1) * w)
                return (q * math.sin(a), -q * math.cos(a) + .04, .035 * math.sin(math.pi * w * .85) + (.008 if round(u * 10) % 2 else 0) * w)
            p.grade(S, 10, 3, lambda u, w: mistura(C(c1), C(c2), (.2 + .6 * w) * (1 if round(u * 10) % 2 else .55)), rumo=Z)
        p.com(T(x, y, .3, rz=g, rx=16), concha3)
    caixote_feira(p, -1.335, -.3, 0, .31, .4, .3, -3)
    caixote_feira(p, -1.335, -.27, .3, .3, .36, .26, 4, '#e0b07a')
    for i, (a, b) in enumerate((('#e2503c', '#ff8a6c'), ('#ffb52e', '#ffdc7a'), ('#f7f0df', '#ffffff'), ('#4a9fc4', '#8fd4ea'))):  # boias de vidro e cortica
        p.bola((-1.4 + .13 * (i % 2), -.35 + .14 * (i // 2), .58 + .02 * (i % 3)), .068, 10, 6, a, b, -.5)
    # vaso de capim da praia
    vaso(p, 1.35, -.26, 0, .13, .2, '#4f8fae', '#7fbdd6')
    f = Malha(31)
    for i in range(16):
        f.lamina((1.35 + .05 * math.cos(i), -.26 + .05 * math.sin(i), .17), i * 137.5, f.r.uniform(.26, .4), .02, f.r.uniform(62, 84), -70, '#3f8a5c', '#a6dd8c', 4)
    for dx, dy, dz, cor in ((-.07, -.1, .3, '#fffaf0'), (.08, -.09, .33, '#ffd75e'), (.0, -.03, .4, '#fffaf0')):
        f.flor((1.35 + dx, -.26 + dy, dz), (dx * 3, -.6, .8), 6, .055, .03, tom_hex(cor, .88), cor, 18, -28, ('#ffb83d', '#ffe9a8'), .017, .013)
    # estantes de tras: cordas, boias, caixas de isca e botas
    for x, z in ((-1.0, .14), (-.7, .14), (.98, .6)):
        rolo_corda(p, x, .79, z)
    for x, z, a, b in ((-1.0, .6, '#4f9a5a', '#a6dd8c'), (-.82, .6, '#e2705a', '#ff9d86'), (-.66, .6, '#4a9fc4', '#8fd4ea')):
        pote(p, x, .79, z, a, b)
    for x, z, w, k in ((.72, .6, .26, '#59a9ca'), (.84, .14, .44, '#c99a66')):
        p.tabua((x, .81, z + .1), X, Y, w, .18, .2, p.var(k), .012, tras=True)
        p.tabua((x, .81, z + .205), X, Y, w * .3, .182, .012, '#fffaf0', .004)
    for i, (a, b) in enumerate((('#e2503c', '#ff8a6c'), ('#f7f0df', '#ffffff'), ('#ffb52e', '#ffdc7a'))):
        p.bola((-1.02 + .18 * i, .79, 1.1), .08, 9, 6, a, b, -.7)
    p.com(T(.84, .79, 1.04, e=.85), balde)
    # letreiro: o peixao gordinho
    m = placa_redonda(p, '#eebb62', '#86d3f0', '#dcf6ff')
    ondas = [(-.25 + .02 * i, -.047, -.2 + .016 * math.sin(i * .95)) for i in range(26)]
    p.com(m, lambda p: (p.fita(ondas, .026, FRENTE, '#3f9ccb'), p.fita([(a * .72, b, c - .055) for a, b, c in ondas], .02, FRENTE, '#5fb8dc')))
    p.com(m @ T(.012, -.055, .015, ry=8), peixe_gordo, .58, .33, .25, ('#e8502f', '#ff8a4a', '#ffe2b0'), '#ffb02e', None, True, False, True)
    for x, z, r in ((.23, .16, .02), (.2, .215, .014)):
        p.com(m, Monte.bola, (x, -.05, z), r, 7, 5, '#8ad4ea', '#ffffff')
    fecha('stall_fish', p, v, [f])


def fecha(nome, p, v, plantas=()):
    c = part('tmp', [p.obj(), *[q.obj() for q in plantas]])
    sombreia(c)
    so_o_visto(c)
    bpy.context.view_layer.update()
    modelo(nome, [c], windows=([v.obj()], (0, 0, 0)))


if __name__ == '__main__':
    reset()
    barraca_pesca()
    barraca_lanches()
    export('barracas')
