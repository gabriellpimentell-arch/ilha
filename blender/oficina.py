"""Coisas pequenas da ilha com historia -> assets/oficina.glb: madeira, pedra, bancada, cama de folhas, machadinho,
picareta, a prefeitura destruida por dentro e a horta. Frente = -Y, origem no chao no centro da pegada.
Conferencia rapida: SO=toco,axe SAIDA=/pasta python oficina.py (nao toca em assets/).
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
import lib
from lojas import *   # kit Movel/Obra, cores da prefeitura; nao constroi nada ao importar
from praca import FERRO, FERRO2, NOZ, NOZ2
import bmesh

CASCA, CASCA2 = '#7d5236', '#b98a5e'      # casca da arvore (flora.py)
LENHO, LENHO2 = '#eec48b', '#fbe0b0'      # madeira recem-cortada
ANEL = '#cf9a60'
PEDRA3 = ('#7f8587', '#adb3b1', '#dcdfd8')  # as tres cores de `rock`
ACO, ACO2, FIO = '#93a5b0', '#cfdbe1', '#eaf1f4'
FOLHA3 = ('#3f8a3c', '#7cc65a', '#b9e678')


# ---------- formas ----------
def plano_de(d):
    """Dois eixos perpendiculares a d (u x v = d)."""
    d = Vector(d).normalized()
    u = d.cross(UP) if abs(d.z) < .9 else Vector((1, 0, 0))
    u = (u - d * u.dot(d)).normalized()
    return u, d.cross(u)


class Oficina(Movel):
    """Movel com madeira partida, toras com aneis e pedra talhada."""

    def disco(self, c, d, r, n=12, faixas=((1, LENHO), (.7, ANEL), (.62, LENHO), (.36, ANEL), (.28, LENHO2)), raios=None, giro=.5, M=None):
        """Topo de tora com aneis. faixas = (raio de fora, cor), de fora para dentro. raios(i) multiplica a borda."""
        c, (u, v) = Vector(c), plano_de(d)
        d = Vector(d).normalized()
        anel = lambda k: [c + (u * math.cos(math.tau * (i + giro) / n) + v * math.sin(math.tau * (i + giro) / n)) * r * k * (1 + ((raios(i) if raios else 1) - 1) * k * k) for i in range(n)]
        for q, (k, cor) in enumerate(faixas):
            prox = faixas[q + 1][0] if q + 1 < len(faixas) else 0
            a = anel(k)
            if prox:
                vs, fs = a + anel(prox), [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
            else:
                vs, fs = a, [tuple(range(n))]
            if M is not None:
                vs = [M @ p for p in vs]
            self.add(vs, fs, [rgb(cor) if isinstance(cor, str) else cor] * len(vs), [ZERO] * len(vs))

    def tora(self, a, b, r, r2=None, n=10, cor=CASCA, cor2=CASCA2, pontas=(1, 1), miolo=((1, '#8f623f'), (.87, LENHO), (.6, ANEL), (.5, LENHO), (.26, ANEL)), M=None, nos=0, lis=.16):
        """Tora com casca riscada e as pontas cortadas."""
        a, b, r2 = Vector(a), Vector(b), r2 or r
        d = (b - a).normalized()
        u, v = plano_de(d)
        L = (b - a).length
        ch = min(.012, L * .1)
        est = [(0, .93), (ch / L, 1), (.5, 1 + nos), (1 - ch / L, 1), (1, .93)] if nos else [(0, .93), (ch / L, 1), (1 - ch / L, 1), (1, .93)]
        onda = [self.r.uniform(.95, 1.05) for _ in range(n)]
        vs, cs = [], []
        A, B = rgb(cor), rgb(cor2)
        for t, k in est:
            for i in range(n):
                g = math.tau * (i + .5) / n
                w = u * math.cos(g) + v * math.sin(g)
                vs.append(a + (b - a) * t + w * (r + (r2 - r) * t) * k * (onda[i] if k > .93 else 1))
                cs.append(tom(mistura(A, B, .45 + .4 * w.z + (lis if i % 2 else -lis)), .85 if k < 1 else 1))
        fs = [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for j in range(len(est) - 1) for i in range(n)]
        if M is not None:
            vs = [M @ p for p in vs]
        self.add(vs, fs, cs, [ZERO] * len(vs))
        for quer, c, e, q in ((pontas[0], a, -d, r), (pontas[1], b, d, r2)):
            if quer:
                self.disco(c, e, q * .93, n, miolo[:2] if quer == 2 else miolo, M=M)

    def farpas(self, a, b, nor, e, d, comp, n=4, cor=LENHO, ponta=LENHO2, M=None):
        """Madeira lascada: n cunhas na beira a->b; nor*e = espessura; d = para onde as lascas apontam."""
        a, b, nor, d = Vector(a), Vector(b), Vector(nor), Vector(d).normalized()
        cortes = [0] + sorted((i + self.r.uniform(-.28, .28)) / n for i in range(1, n)) + [1]
        for t0, t1 in zip(cortes, cortes[1:]):
            p, q = a.lerp(b, t0), a.lerp(b, t1)
            pt = p.lerp(q, self.r.uniform(.2, .8)) + d * comp * self.r.uniform(.35, 1.1) + nor * e * self.r.uniform(.25, .75)
            vs = [p, q, q + nor * e, p + nor * e, pt]
            if M is not None:
                vs = [M @ x for x in vs]
            fs = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]
            m_ = sum(vs[:4], Vector()) / 4
            fs = [f if (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]).dot(sum((vs[i] for i in f), Vector()) / 3 - (m_ + vs[4]) / 2) > 0 else f[::-1] for f in fs]
            c = tom(rgb(cor), self.r.uniform(.9, 1.05))
            for f in fs:  # cada face com a sua normal: lasca viva
                self.add([vs[i] for i in f], [(0, 1, 2)], [c if i < 4 else rgb(ponta) for i in f], [ZERO] * 3)

    def prancha(self, L, w, e, M, cor=MEL, top=MEL2, qa=0.0, qb=0.0, veios=2, ch=.008, dentes=4, lasca=LENHO):
        """Tabua ao longo de X, apoiada em z=0..e. qa/qb: comprimento das lascas na ponta -X/+X (0 = serrada)."""
        ch = min(ch, e * .45)
        s = [(-w / 2 + ch, 0), (w / 2 - ch, 0), (w / 2, ch), (w / 2, e - ch), (w / 2 - ch, e), (-w / 2 + ch, e), (-w / 2, e - ch), (-w / 2, ch)]
        vs = [Vector((x, y, z)) for x in (-L / 2, L / 2) for y, z in s]
        fs = [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)]
        fs = [f[::-1] for f in fs]
        if not qa:
            fs.append(tuple(range(8)))
        if not qb:
            fs.append(tuple(range(8, 16))[::-1])
        self.peca(vs, fs, cor, top, M)
        for q, x, d in ((qa, -L / 2, -1), (qb, L / 2, 1)):
            if q:
                self.farpas((x, -w / 2, 0), (x, w / 2, 0), UP, e, (d, 0, 0), q, dentes, lasca, M=M)
        if veios:
            self.veio((0, 0, e), DIR, (0, 1, 0), L * .92, w - 2 * ch, top, veios, M=M)

    def pedra(self, M, raio, cortes=10, semente=1, cores=PEDRA3, fendas=(), ch=.012, fresca='#f4eedd', lum=1.0, base=False):
        """Pedra talhada por planos, com quinas gastas (chanfro). fendas = [(normal, distancia)...] ficam claras, de quebra fresca."""
        r = random.Random(semente)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2.0)
        pl = []
        for i in range(cortes):
            z = 1 - 2 * (i + .5) / cortes
            a, k = i * 2.39996 + r.uniform(-.45, .45), math.sqrt(1 - z * z)
            pl.append((Vector((k * math.cos(a), k * math.sin(a), z)), r.uniform(.72, .95), False))
        pl += [(Vector(n).normalized(), h, True) for n, h in fendas]
        for n, h, _ in pl:
            q = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * h, plane_no=n, clear_outer=True)
            es = [g for g in q['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]
            if es:
                bmesh.ops.edgeloop_fill(bm, edges=es)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.12)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(8), verts=bm.verts[:], edges=bm.edges[:])
        for v in bm.verts:
            v.co = Vector(v.co[i] * raio[i] for i in range(3))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=ch, segments=1, profile=.6, affect='EDGES', clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.verts.index_update()
        c0, c1, c2 = (rgb(c) for c in cores)
        zs = [v.co.z for v in bm.verts]
        lo, hi = min(zs), max(zs)
        vs, cs = [], []
        for v in bm.verts:
            t = .42 * (v.co.z - lo) / (hi - lo) + .4 * max(0, v.normal.z) + .1 * r.random()
            vs.append(M @ v.co)
            cs.append(tom(mistura(c0, c1, t * 2) if t < .5 else mistura(c1, c2, t * 2 - 1), lum))
        fs = []
        for f in bm.faces:
            q = [Vector(v.co[i] / raio[i] for i in range(3)) for v in f.verts]
            if any(cl and all(n.dot(p) > h - .035 for p in q) for n, h, cl in pl) and f.calc_area() > 4 * ch * ch:  # quebra fresca: cor propria
                k = len(vs)
                vs += [M @ v.co for v in f.verts]
                cs += [tom(rgb(fresca), r.uniform(.97, 1.03))] * len(q)
                fs.append(tuple(range(k, k + len(q))))
            else:
                fs.append(tuple(v.index for v in f.verts))
        bm.free()
        if base:  # o que fica debaixo da terra nao se desenha
            fs = [f for f in fs if max(vs[i].z for i in f) > 0]
            vs = [Vector((p.x, p.y, max(0, p.z))) for p in vs]
        self.add(vs, fs, cs, [ZERO] * len(vs))

    def folha2(self, base, d, nor, comp, larg, c0, c1, cai=.25, k=.78):
        """Folha vista dos dois lados (8 triangulos)."""
        base, d = Vector(base), Vector(d).normalized()
        nor = Vector(nor)
        nor = (nor - d * nor.dot(d)).normalized()
        a, b = (rgb(c) if isinstance(c, str) else c for c in (c0, c1))
        self.folha(base, d, nor, comp, larg, a, b, (nor + UP * .3).normalized(), cai)
        self.folha(base, d, -nor, comp, larg, tom(a, k), tom(b, k), (UP * .2 - nor).normalized(), -cai)

    def folhao(self, eixo, larg, c0, c1, nervura, lados_=3, conc=.25, nor=UP, recorte_=None, verso=True, lateral=0):
        """Folha grande: superficie ao longo de `eixo` (pontos), larg(t) = meia largura. Dois lados e nervura."""
        P = [Vector(p) for p in eixo]
        n = len(P) - 1
        A, B = rgb(c0), rgb(c1)
        vs, cs = [], []
        us = [i / lados_ - 1 for i in range(2 * lados_ + 1)]
        for i, p in enumerate(P):
            T = (P[min(i + 1, n)] - P[max(i - 1, 0)]).normalized()
            s = T.cross(Vector(nor)).normalized()
            q = s.cross(T)
            w = larg(i / n)
            for u in us:
                vs.append(p + s * u * w - q * (conc * w * u * u))
                cs.append(tom(mistura(A, B, .15 + .5 * i / n + .35 * abs(u)), 1.0 if (round(u * lados_) % 2) else .9))
        m_ = len(us)
        fs = [(i * m_ + j, i * m_ + j + 1, i * m_ + m_ + j + 1, i * m_ + m_ + j) for i in range(n) for j in range(m_ - 1)]
        fs = [f for f in fs if (vs[f[0]] - vs[f[1]]).length + (vs[f[2]] - vs[f[3]]).length > 1e-4]
        cima = sum(((vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]).dot(Vector(nor)) for f in fs))
        fs = fs if cima > 0 else [f[::-1] for f in fs]
        self.add(vs, fs, cs, [ZERO] * len(vs))
        if verso:
            self.add(vs, [f[::-1] for f in fs], [tom(c, .8) for c in cs], [ZERO] * len(vs))
        # nervura do meio, um fio acima
        nn = [((P[min(i + 1, n)] - P[max(i - 1, 0)]).normalized().cross(Vector(nor))).normalized() for i in range(n + 1)]
        up = [s.cross((P[min(i + 1, n)] - P[max(i - 1, 0)]).normalized()) for i, s in enumerate(nn)]
        k = max(larg(t / 10) for t in range(11)) * .055
        vs = [p + u * .004 + s * e * k * (1 - .7 * i / n) for i, (p, s, u) in enumerate(zip(P, nn, up)) for e in (-1, 1)]
        fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]
        if (vs[1] - vs[0]).cross(vs[2] - vs[0]).dot(Vector(nor)) < 0:
            fs = [f[::-1] for f in fs]
        self.add(vs, fs, [rgb(nervura)] * len(vs), [ZERO] * len(vs))


# ---------- madeira e pedra ----------
def base_toco(m, h=.27, n=12):
    """A base da `tree` (mesma conta de flora.tronco), cortada em z=h, com aneis no topo."""
    alt, r0, r1 = 1.35, .2, .105
    a, b = rgb(CASCA), rgb(CASCA2)
    raio = lambda z, i: (r1 + (r0 - r1) * (1 - z / alt) ** 1.5) * (1 + max(0, 1 - z / .26) ** 2 * (.55 + .5 * math.cos(5 * math.tau * i / n + .6)))
    d = lambda i: Vector((math.cos(math.tau * i / n), math.sin(math.tau * i / n), 0))
    topo = lambda p: p.x * .10 + p.y * .10    # corte um pouco inclinado para a frente
    vs, cs = [], []
    for z in (0, .055, .14, h - .02, h + .008):
        for i in range(n):
            p = d(i) * raio(z, i) * (1.0 if z < h else .985)
            if z > .2:
                p.z = topo(p)
            vs.append(p + UP * z)
            cs.append(tom(mistura(a, b, .25 + .5 * z / alt + (.24 if i % 3 == 0 else -.12 if i % 3 == 1 else 0)), 1.08 if z > h else 1))
    fs = [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for k in range(4) for i in range(n)]
    m.add(vs, fs, cs, [ZERO] * len(vs))
    # aneis: casca, borda clara, dois aneis finos e o cerne fora do centro
    R = raio(h, 0)
    faixas = ((.985, .008, '#8f623f'), (.86, .002, LENHO), (.64, .002, ANEL), (.56, .002, LENHO2), (.33, .002, ANEL), (.24, .002, LENHO))
    cerne = Vector((.022, -.012, 0))

    def anel(k, z):
        r = []
        for i in range(n):
            p = d(i) * R * k * (1 + .035 * (1 - k) * math.sin(3 * i)) + cerne * (1 - k)
            r.append(p + UP * (h + z + topo(p)))
        return r
    for q, (k, z, cor) in enumerate(faixas):
        A = anel(k, z)
        if q + 1 < len(faixas):
            m.add(A + anel(faixas[q + 1][0], faixas[q + 1][1]), [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], [rgb(cor)] * 2 * n, [ZERO] * 2 * n)
        else:
            m.add(A, [tuple(range(n))], [rgb(cor)] * n, [ZERO] * n)
    # rachadura do corte
    g = math.radians(152)
    u, s = Vector((math.cos(g), math.sin(g), 0)), Vector((-math.sin(g), math.cos(g), 0))
    vs = [cerne + u * .03, cerne + u * .165 - s * .011, cerne + u * .165 + s * .011]
    m.add([p + UP * (h + .0055 + topo(p)) for p in vs], [(0, 1, 2)], [rgb('#a9703f')] * 3, [UP] * 3)
    return lambda x, y: h + topo(Vector((x, y, 0)))


def broto_toco(m, p, h, folhas, comp, giro=0):
    """Ramo novo: haste e folhas aos pares."""
    x, y, z = p
    pt = Vector((x * 1.25, y * 1.25, z + h))
    m.tubo([(x, y, z), (x * 1.05, y * 1.05, z + h * .5), pt], (.011, .009, .006), '#6db04a', '#a4dc6c', 4)
    for i in range(folhas):
        t = 1 if i < 2 else .82 - .3 * ((i - 2) // 2) / max(1, folhas / 2 - 1)
        g = math.radians(giro + 180 * (i % 2) + 78 * (i // 2))
        e = comp * (1 if i < 2 else 1.08)
        o = Vector((x, y, z)).lerp(pt, t)
        d = Vector((math.cos(g), math.sin(g), .5 if i < 2 else .28))
        m.folha2(o, d, UP * 1 - d * .2, e, e * .36, '#5fae45', '#c0ee7e', .3)


def orelhas(m, lugares):
    """Orelhas-de-pau: prateleirinhas de cogumelo na casca. (angulo, z, raio do tronco, tamanho)"""
    for g, z, r, e in lugares:
        a = math.radians(g)
        o, s = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        c = o * (r - .012) + UP * z
        arco_ = [c + s * e * math.cos(math.pi * i / 5) + o * e * .95 * math.sin(math.pi * i / 5) for i in range(6)]
        dentro = [c + (p - c) * .62 + UP * e * .26 for p in arco_]
        baixo = c - UP * e * .3
        m.add(arco_ + dentro, [(i + 1, i, 6 + i, 7 + i) for i in range(5)] + [(11, 10, 9, 8, 7, 6)], [rgb('#fff0cf')] * 6 + [rgb('#e8a566')] * 6, [ZERO] * 12)
        m.add(arco_ + [baixo], [(i, i + 1, 6) for i in range(5)], [rgb('#f6dcb0')] * 6 + [rgb('#c98d5c')], [ZERO] * 7)


def toco():
    m = Oficina(3)
    z = base_toco(m)
    broto_toco(m, (.105, .07, z(.105, .07) - .005), .085, 2, .105, 25)
    orelhas(m, ((-100, .185, .185, .06), (-76, .135, .21, .048), (-122, .125, .215, .04)))
    modelo('toco', [m.obj()])


def toco_broto():
    m = Oficina(3)
    z = base_toco(m)
    broto_toco(m, (.075, .06, z(.075, .06) - .005), .27, 8, .17, 20)
    broto_toco(m, (-.12, .03, z(-.12, .03) - .005), .12, 4, .115, 100)
    orelhas(m, ((-100, .185, .185, .06), (-76, .135, .21, .048), (-122, .125, .215, .04)))
    modelo('toco_broto', [m.obj()])


def tronco_item():
    """Tora deitada, virada para mostrar os aneis de um dos lados."""
    m = Oficina(8)
    g = math.radians(-38)
    u = Vector((math.cos(g), math.sin(g), 0))
    m.tora(-u * .29 + UP * .115, u * .29 + UP * .118, .118, .122, 12, nos=.03, pontas=(2, 1), miolo=((1, '#8f623f'), (.87, LENHO), (.64, ANEL), (.54, LENHO2), (.3, ANEL), (.2, LENHO)))
    s = Vector((-u.y, u.x, 0))
    p = u * -.07 + UP * .2
    m.tora(p, p + (UP * .8 - s * .55 - u * .25).normalized() * .085, .038, .032, 6, pontas=(0, 1), miolo=((1, '#8f623f'), (.78, LENHO), (.35, ANEL)))
    o = p + (UP * .8 - s * .55 - u * .25).normalized() * .05
    m.folha2(o, u * .6 - s * .9 + UP * .5, UP, .12, .045, '#4f9a42', '#a9e06b')
    m.folha2(o, -u * .9 - s * .2 + UP * .7, UP, .1, .04, '#4f9a42', '#a9e06b')
    m.pe(.07, .75)
    modelo('tronco', [m.obj()])


def galho():
    m = Oficina(4)
    c, t = '#8a5c3c', '#c08f62'
    z = .032
    m.varre([(-.27, -.07, z), (-.15, -.035, z + .008), (-.02, .0, z + .002), (.12, .02, z + .012), (.27, .075, z + .03)], redondo(.027, 7), c, t, ref=UP, esc=[1.1, 1, .92, .74, .5], ch=.004)
    m.varre([(-.05, -.008, z), (.05, -.065, z + .014), (.15, -.15, z + .035)], redondo(.02, 6), c, t, ref=UP, esc=[1, .8, .5], ch=0)
    m.varre([(-.13, -.03, z), (-.09, .05, z + .03), (-.03, .12, z + .055)], redondo(.017, 5), c, t, ref=UP, esc=[1, .8, .55], ch=0)
    m.disco((-.271, -.0705, z), (-1, -.3, .0), .027, 7, ((1, LENHO), (.45, ANEL)))
    for p, d, e in (((.265, .074, .062), (.8, .5, .25), 1.1), ((.2, .05, .05), (.35, .9, .35), .95), ((.15, -.15, .066), (.7, -.75, .25), 1.1), ((.09, -.1, .055), (-.35, -.85, .4), .85), ((-.03, .12, .086), (.35, .8, .35), 1)):
        m.folha2(p, d, UP, .125 * e, .047 * e, '#4f9a42', '#a9e06b')
    modelo('galho', [m.obj()])


def pedrinha():
    """Tres pedras talhadas, irmas das que ficam ao pe' de `rock`."""
    m = Oficina(5)
    for x, y, r, s, g, n in ((-.045, .035, (.135, .115, .1), 4, 20, 11), (.115, -.04, (.078, .068, .06), 9, 70, 9), (-.05, -.125, (.05, .045, .038), 2, 10, 7)):
        m.pedra(girar((x, y, r[2] * .72), 0, 0, g), r, n, s, ch=.1 * r[0], base=True)
    modelo('pedrinha', [m.obj()])


def rocha_lascas():
    """A `rock` depois da picareta: base rachada em gomos, topo de quebra clara e lascas em volta."""
    m = Oficina(5)
    escuro = ('#6f7578', '#9aa1a1', '#e4e7e0')
    for x, y, h, r, s, g, tomba, fe in (
            (-.2, .1, .13, (.25, .25, .21), 31, 15, (6, -8), [((-.25, -.2, 1), .42), ((.9, -.2, .75), .6)]),
            (.13, .17, .1, (.24, .21, .17), 12, 80, (-6, 9), [((.15, -.4, 1), .38), ((-.8, -.3, .8), .62)]),
            (-.02, -.13, .09, (.2, .17, .15), 7, 140, (9, 4), [((.1, .35, 1), .4), ((.2, -.9, .7), .62)])):
        m.pedra(girar((x, y, h), *tomba, g), r, 11, s, PEDRA3, fe, .02, base=True)
    # lascas soltas: cunhas claras de um lado
    for x, y, e, s, g, rx in ((.33, -.2, 1, 3, 30, 24), (-.37, -.2, .85, 8, 110, -20), (.22, -.36, .62, 15, 200, 12), (-.16, -.36, .7, 21, 300, 18), (.42, .06, .55, 27, 75, -14)):
        m.pedra(girar((x, y, .042 * e), rx, 0, g), (.105 * e, .075 * e, .058 * e), 7, s, PEDRA3, [((.2, -.5, 1), .5)], .008, base=True)
    for i in range(6):
        a = i * 2.4 + .4
        x, y = .4 * math.cos(a), .38 * math.sin(a) - .03
        m.pedra(girar((x, y, .012), 0, 0, i * 50), (.022, .018, .016), 3, i, PEDRA3, (), .002, base=True)
    m.musgo((-.3, .14, .25), 5, .06, (-.4, 0, .9))
    m.tufo(-.42, .0, 4, .15)
    modelo('rocha_lascas', [m.obj()])


def bancada():
    """Mesa de carpinteiro: prancha de tronco com casca, pes de tora amarrados com corda, torninho, serrote, martelo e serragem."""
    m = Oficina(11, .04)
    H = .56   # altura do tampo
    # prancha: contorno ondulado, casca na beira e topo claro
    n, borda = 18, []
    for i in range(n):
        a = math.tau * (i + .5) / n
        c, s = math.cos(a), math.sin(a)
        x = math.copysign(abs(c) ** .36, c) * .47
        y = math.copysign(abs(s) ** .36, s) * (.285 + .018 * math.sin(x * 9 + 1) * (1 if s < 0 else -1) + .01 * math.sin(x * 21))
        borda.append(Vector((x, y, 0)))
    an = [(.95, H - .075, '#6d452d'), (1.0, H - .055, CASCA), (1.0, H - .018, CASCA2), (.975, H, '#d9a468')]
    vs, cs = [], []
    for k, z, cor in an:
        for p in borda:
            t = m.r.uniform(.93, 1.06)
            vs.append(Vector((p.x * k if abs(p.x) < .4 else p.x - math.copysign((1 - k) * .3, p.x), p.y * k, z)))
            cs.append(tom(rgb(cor), t))
    m.add(vs, [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for j in range(3) for i in range(n)] + [tuple(range(n))[::-1]], cs, [ZERO] * len(vs))
    m.add(vs[-n:], [tuple(range(n))], [rgb('#eebd80')] * n, [ZERO] * n)
    m.veio((0, 0, H), DIR, (0, 1, 0), .86, .5, '#eebd80', 6, .012, .84)
    # pes de tora, travessas e corda
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.tora((sx * .36, sy * .19, 0), (sx * .345, sy * .175, H - .07), .054, .047, 7, pontas=(0, 0))
        m.tora((sx * .355, -.27, .17), (sx * .355, .27, .17), .03, None, 6, '#94623f', '#c79663', miolo=((1, LENHO),))
        for sy in (-1, 1):
            m.gira([(.055, .135, .8), (.066, .155), (.057, .172, .8), (.066, .19), (.055, .21, .85)], 6, '#d9b679', '#f6e2b4', (sx * .356, sy * .186, 0), tampa=False, giro=.5 if sy < 0 else 0)
    # prateleira com toras guardadas
    for y in (-.1, .1):
        m.prancha(.7, .17, .022, girar((0, y, .195)), MEL, MEL2, veios=0)
    for x, y, z, r in ((.1, -.06, .278, .062),):
        m.tora((x - .15, y, z), (x + .15, y + .02, z), r, None, 7, pontas=(1, 1), miolo=((1, LENHO), (.5, ANEL)))
    # torninho na frente
    X = -.27
    m.bloco((X, -.31, H - .035), (.2, .045, .15), MEL, MEL2, .01)
    m.bloco((X, -.385, H - .035), (.2, .035, .15), MEL, MEL2, .01)
    m.varre([(X, -.33, H - .055), (X, -.475, H - .055)], redondo(.019, 6), ACO, ACO2, ref=(1, 0, 0), ch=0)
    m.varre([(X - .06, -.46, H - .11), (X + .06, -.46, H)], redondo(.0085, 4), PAU, PAU2, ref=(0, 1, 0), ch=0)
    for s in (-1, 1):
        m.bola((X + s * .062, -.46, H - .055 + s * .057), .017, CORAL, CORAL2, 5, 3)
    # serrote cravado numa tora
    m.tora((.05, .06, H + .062), (.4, .1, H + .062), .064, None, 9, miolo=((1, '#8f623f'), (.86, LENHO), (.5, ANEL)))
    M = girar((.235, .08, H + .085), 0, -9, 82)
    lam = [(-.23, 0), (.14, -.012), (.14, .1), (-.23, .055)]
    dentes = [p for i in range(8) for p in ((-.23 + .37 * i / 8 + .023, -.014 - .012 * i / 8), (-.23 + .37 * (i + 1) / 8, -.012 * (i + 1) / 8))]
    pts = [lam[0]] + dentes[:-1] + [lam[1], lam[2], lam[3]]
    for y, f in ((-.004, 1), (.004, -1)):
        m.peca([(x, y, z) for x, z in pts], [tuple(range(len(pts)))[::f]], ACO, FIO, M, solto=None, var=0)
    m.varre([(.13, 0, .005), (.215, 0, -.008), (.245, 0, .04), (.215, 0, .095), (.13, 0, .09)], ret(.036, .03, .009), CORAL, CORAL2, ref=(0, 1, 0), ch=0, M=M)
    m.bloco((.135, 0, .046), (.035, .032, .108), CORAL, CORAL2, .006, M=M)
    # martelo deitado
    M = girar((-.13, .03, H + .024), 0, 0, 28)
    m.varre([(-.17, 0, 0), (-.05, 0, .004), (.1, 0, .008)], redondo(.0165, 6), PAU, PAU2, esc=[1.15, .85, .85], ch=0, M=M)
    m.varre([(.1, -.065, .012), (.1, -.035, .012), (.1, .05, .012)], ret(.05, .05, .012), ACO, ACO2, ref=(1, 0, 0), esc=[1.1, .9, .85], ch=0, M=M)
    # serragem: montinhos, aparas enroladas e po' no chao
    for x, y, z, r, h in ((.13, -.1, H, .085, .04), (.24, -.02, H, .06, .03), (.2, -.3, 0, .1, .03)):
        m.gira([(r, z + .001, .9), (r * .55, z + h * .7), (0, z + h)], 8, '#e8bd7c', '#ffe9b8', (x, y, 0), onda=lambda a, q: 1 + .14 * math.sin(3 * a + x * 40)) if z else m.gira([(r, .001, .9), (r * .5, h), (0, h * 1.15)], 7, '#e8bd7c', '#ffe9b8', (x, y, 0))
    for x, y, z, g in ((-.04, -.17, H + .024, 20), (.33, -.17, H + .024, 130), (.32, -.33, .024, 160)):
        M = girar((x, y, z), 0, 0, g)
        ps = [Vector(((i - 3) * .01, .026 * math.cos(i * 1.15) * (1 - .06 * i), .026 * math.sin(i * 1.15) * (1 - .06 * i))) for i in range(7)]
        vs = [M @ (p + Vector((s * .014, 0, 0))) for p in ps for s in (-1, 1)]
        fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(6)]
        for q, c in ((1, '#ffe6b0'), (-1, '#e0ae6c')):
            m.add(vs, [f[::q] for f in fs], [rgb(c)] * len(vs), [ZERO] * len(vs))
    m.tufo(-.42, -.2, 3, .14)
    m.tufo(.42, .22, 3, .12)
    m.pe(.12, .74)
    modelo('bancada', [m.obj()])


def cama_folhas():
    """Ninho de folhas: cesto de gravetos, colchao verde, travesseiro e uma folha grande de telhadinho. Cabeceira ao norte."""
    m = Oficina(14, .05)
    A, B = .40, .86   # meio eixo do ninho
    r = m.r
    # borda: tres cordoes de palha trancados
    N = 24
    sup = lambda a, k=1.0: Vector((math.copysign(abs(math.cos(a)) ** .72, math.cos(a)) * A * k, math.copysign(abs(math.sin(a)) ** .72, math.sin(a)) * B * k, 0))
    for q, (c, t) in enumerate((('#a5743f', '#dcb06a'), ('#c4934f', '#f3d592'))):
        ps = []
        for i in range(N):
            a, f = math.tau * i / N, math.pi * q + math.pi * i / 2 + .6
            ps.append(sup(a, 1 + .045 * math.cos(f)) * 1.0 + UP * (.095 + .042 * math.sin(f)))
        m.varre(ps, redondo(.06, 4), c, t, ref=(0, 0, 1), ciclo=True)
    # colchao abaulado
    col = lambda u, v: Vector(((2 * u - 1) * (A - .02) * math.sqrt(max(.0, 1 - abs(2 * v - 1) ** 5)), (2 * v - 1) * (B - .03), .1 + .07 * (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 4)))
    m.grade(col, 6, 8, '#5aa548', '#7cc65a', lambda u, v: .9 + .14 * r.random())
    # folhas soltas do colchao, todas para fora
    for j in range(8):
        for i in range(4):
            u, v = (i + .5 + .24 * (j % 2 * 2 - 1)) / 4, .36 + .62 * (j + .5) / 8
            if v > .74 and .12 < u < .88:
                continue
            p = col(u, v)
            g = r.uniform(0, math.tau)
            d = Vector((math.cos(g), math.sin(g), .1))
            c1 = mistura(rgb('#8fd05e'), rgb('#dcf09a'), r.random())
            m.folha(p + UP * .012 - d * .1, d.normalized(), (UP - d * .1).normalized(), .24 * r.uniform(.85, 1.15), .085, tom(c1, .72), c1, (UP + d * .3).normalized(), .1)
    # folhas grandes enfiadas na borda
    for i in range(26):
        a = math.tau * (i + .5) / 26 + r.uniform(-.06, .06)
        p, o = sup(a, 1.0), Vector((math.cos(a), math.sin(a), 0))
        k = i % 3
        d = (o * (.9, .55, .2)[k] + Vector((-o.y, o.x, 0)) * (.5, -.8, .9)[k] + UP * (-.25, .2, .1)[k]).normalized()
        c1 = mistura(rgb('#5fae45'), rgb('#c4e874'), r.random()) if i % 6 else rgb('#f2b04e')
        m.folha2(p + UP * (.1, .15, .15)[k] - o * .03, d, UP + o * .6, r.uniform(.2, .26), .08, tom(c1, .72), c1, .4)
    # travesseiro de pano cru com remendo
    T = girar((0, .55, .15), 13, 0, 4)
    an = [(.2, .1, .05, .0), (.235, .13, .07, .035), (.235, .13, .07, .06), (.17, .085, .06, .098), (.06, .03, .02, .107)]
    vs, fs = anel_macio(an, 0, 2)
    m.peca(vs, fs, '#f0dcb8', '#fffaf0', T)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.bola((sx * .225, sy * .12, .045), (.024, .02, .018), TERRACOTA, TERRACOTA2, 5, 3, T)
    # cobertor: folha larga dobrada nos pes
    m.folhao([(0.0, -.83, .16), (.01, -.62, .215), (.0, -.38, .225), (-.015, -.14, .22), (-.02, .03, .2)], lambda t: .36 * math.sin(math.pi * (.2 + .74 * t)) ** .6 * (1 if t < .99 else .2), '#3f8f4a', '#8fd46a', '#d8f0a0', 3, .18, verso=False)
    # telhadinho: folha enorme num galho curvo
    m.varre([(.17, .87, 0), (.15, .9, .35), (.09, .86, .68), (.0, .72, .9), (-.03, .5, .955)], redondo(.026, 6), '#5d8f3c', '#a8c964', ref=(1, 0, 0), esc=[1.25, 1, .85, .65, .4], ch=0)
    m.folhao([(.02, .88, .8), (.0, .76, .905), (-.02, .58, .955), (-.03, .38, .94), (-.04, .2, .86), (-.045, .06, .75)], lambda t: .46 * max(0, math.sin(math.pi * (.14 + .86 * t))) ** .62 * (1.0 if t < .99 else .0), '#3a8a48', '#93d666', '#e2f5a8', 3, .3)
    for x, y, h in ((-.36, .8, .2), (.42, -.7, .15), (-.42, -.5, .13)):
        m.tufo(x, y, 4, h, flor='#ffd36b' if y > 0 else None)
    m.florzinha((.3, .72, .2), '#ff9fb2', .05)
    m.pe(.1, .75)
    modelo('cama_folhas', [m.obj()])


# ---------- ferramentas: irmas da pa' (bichos.py). Origem no punho, cabo para baixo, corte para a frente (-Y) ----------
def cabo(m, z1, r=1.0, n=9):
    """Punho coral, argola dourada e haste torneada da pa' ate' z1."""
    m.gira([(0, .034), (.012, .031), (.0205, .020), (.0215, .004), (.0195, -.020), (.019, -.052), (.015, -.058)][::-1], n, CORAL, CORAL2, tampa=False, var=0)
    m.gira([(.017, -.072, .8), (.0225, -.070), (.0225, -.058, 1.05), (.017, -.056, .8)], n, OURO, '#ffe49a', tampa=False, var=0)
    h = -.07 - z1
    m.gira([(q * r, -.07 - h * t) for t, q in ((1, .0175), (.72, .0185), (.45, .0195), (.2, .0178), (0, .0175))], n, MADEIRA, '#e8bd88', var=0)


def lamina_machado(m, S, nu, nv, cor, top, fio, u_fio=.78):
    """S(u, v, lado) nos dois lados da lamina; a faixa do fio tem cor propria."""
    for s in (-1, 1):
        for us, a, b in (([u_fio * i / nu for i in range(nu + 1)], cor, top), ([u_fio, 1.0], fio, '#ffffff')):
            vs = [Vector(S(u, 2 * j / nv - 1, s)) for u in us for j in range(nv + 1)]
            w = nv + 1
            fs = [(i * w + j, i * w + j + 1, i * w + w + j + 1, i * w + w + j) for i in range(len(us) - 1) for j in range(nv)]
            f = fs[0]
            if (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]).x * s < 0:
                fs = [f[::-1] for f in fs]
            A, B = rgb(a), rgb(b)
            m.add(vs, fs, [mistura(A, B, .25 + .75 * j / nv) for _ in us for j in range(nv + 1)], [ZERO] * len(vs))
    for v in (-1, 1):  # dorso de cima e de baixo
        us = [i / (nu + 1) for i in range(nu + 2)]
        vs = [Vector(S(u, v, s)) for u in us for s in (-1, 1)]
        fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(us) - 1)]
        if (vs[1] - vs[0]).cross(vs[2] - vs[0]).z * v < 0:
            fs = [f[::-1] for f in fs]
        m.add(vs, fs, [rgb(top)] * len(vs), [ZERO] * len(vs))


def fecha_ferramenta(nome, m, ponta):
    raiz = group(nome)
    part('body', [m.obj()], (0, 0, 0), raiz)
    group('tip', ponta, raiz)


def machadinho():
    """Machadinho do prefeito: lamina pequena e arredondada, cunha dourada e um lenco amarrado."""
    m = Oficina(21, 0)
    cabo(m, -.62)
    zc = -.535
    # olho do machado: luva de aco em volta da haste e o martelinho de tras
    m.gira([(.019, zc - .052, .8), (.031, zc - .048), (.034, zc - .02), (.034, zc + .02), (.031, zc + .048, 1.05), (.019, zc + .053, .85)], 10, ACO, ACO2, tampa=False)
    m.varre([(0, .02, zc), (0, .062, zc), (0, .078, zc)], ret(.05, .066, .014), ACO, ACO2, ref=(1, 0, 0), esc=[.9, .86, 1.0], ch=.007)
    def S(u, v, s):
        h = .034 + .012 * u + .052 * u ** 2.2          # a lamina abre para o fio
        y = -.022 - .150 * u * (1 - .17 * v * v * u)    # fio arredondado
        z = zc + v * h - .02 * u * u * (1 - v) * .5
        t = .024 * (1 - u) ** .8 * (1 - .35 * v * v) + .0012
        return (s * t, y, z)
    lamina_machado(m, S, 4, 6, ACO, ACO2, FIO)
    for s in (-1, 1):  # florzinha gravada
        c = Vector((s * .0155, -.075, zc))
        m.add([c + Vector((0, (.02 if i % 2 else .011) * math.cos(math.tau * i / 10), (.02 if i % 2 else .011) * math.sin(math.tau * i / 10))) + Vector((s * .0035, 0, 0)) for i in range(10)], [tuple(range(10))[::s]], [rgb(OURO)] * 10, [(s, 0, 0)] * 10)
    # cunha no topo da haste
    m.gira([(.0165, -.628, .8), (.0165, -.62)], 9, '#a9703f', tampa=False)
    m.add([(.0165 * math.cos(-math.tau * i / 9), .0165 * math.sin(-math.tau * i / 9), -.6275) for i in range(9)], [tuple(range(9))], [rgb(LENHO)] * 9, [(0, 0, -1)] * 9)
    # lenco vermelho amarrado abaixo da cabeca
    z = -.455
    m.gira([(.019, z - .02, .8), (.027, z - .012), (.0285, z), (.026, z + .013), (.019, z + .02, .85)], 9, '#c9483f', '#f07a62', tampa=False)
    m.bola((.022, .016, z), (.013, .013, .014), '#c9483f', '#f07a62', 6, 4)
    for g, e in ((18, 1), (58, .85)):
        a = math.radians(g)
        d = Vector((math.cos(a), math.sin(a), .62)).normalized()   # com o machado em uso, as pontas caem para tras
        m.folha2((.024, .018, z), d, (.4, -.8, .5), .085 * e, .02, '#c9483f', '#ff8f74', -.25, .85)
    fecha_ferramenta('axe', m, (0, -.172, zc))


def picareta():
    """Picareta: dois bicos em arco, luva de aco com cravos dourados."""
    m = Oficina(22, 0)
    cabo(m, -.625)
    zc = -.565
    m.gira([(.019, zc - .046, .8), (.0325, zc - .04), (.035, zc - .012), (.035, zc + .014), (.031, zc + .034, 1.05), (.026, zc + .062), (.0185, zc + .066, .85)], 10, ACO, ACO2, tampa=False)
    for s in (-1, 1):  # bico da frente pontudo, o de tras em cunha
        pts, esc = [], []
        for i in range(7):
            t = i / 6
            a = t * math.radians(50)
            pts.append((0, s * (.02 + .205 * math.sin(a) / math.sin(math.radians(50))), zc + .205 * (1 - math.cos(a)) * 1.05 - .004))
            esc.append(1.05 - .72 * t ** 1.3)
        n0 = len(m.v)
        m.varre(pts[:6], ret(.04, .052, .013), ACO, ACO2, ref=(1, 0, 0), esc=esc[:6], ch=0)
        a, b = Vector(pts[5]), Vector(pts[6])
        q = ret(.04 * esc[5], .052 * esc[5], .013 * esc[5])
        T = (b - a).normalized()
        X = Vector((1, 0, 0))
        Y = T.cross(X)
        anel = [a + X * x * 1.02 + Y * y * 1.02 for x, y in q]
        fim = [b + T * (.03 if s < 0 else 0) + X * x * (.1 if s < 0 else 1.15) + Y * y * (.1 if s < 0 else .22) for x, y in q]
        m.peca(anel + fim, [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)] + [tuple(range(8, 16))], '#c9d6dd', FIO, solto=True)
    for s in (-1, 1):
        m.prego((s * .034, 0, zc), (s, 0, 0), .011, OURO, .6, 7)
    m.add([(.0165 * math.cos(-math.tau * i / 9), .0165 * math.sin(-math.tau * i / 9), -.6255) for i in range(9)], [tuple(range(9))], [rgb(LENHO)] * 9, [(0, 0, -1)] * 9)
    # punho de baixo: tira de couro enrolada
    for i in range(5):
        z = -.30 - i * .017
        m.gira([(.0185, z - .0085, .75), (.0222, z), (.0185, z + .0085, .95)], 9, '#3f9a94', '#7fd0c2', tampa=False)
    fecha_ferramenta('pick', m, (0, -.225, zc + .07))


# ---------- a prefeitura por dentro, depois da enchente ----------
NB, NB2, NB3 = NOBRE, NOBRE2, '#c17a5a'   # madeira da mesa do prefeito
PAPEL, PAPEL2 = '#f0dfbc', '#fffaf0'


def folha_papel(m, x, y, z, g, w=.17, h=.23, dobra=.02, cor=PAPEL2, linhas=4, selo=None, M=None):
    """Papel deitado com um cantinho levantado, linhas escritas e, se pedir, um carimbo."""
    T = girar((x, y, z), 0, 0, g)
    T = M @ T if M is not None else T
    alto = lambda a, b: dobra * max(0, a * b * 4) + .004
    P = lambda a, b, s=0: T @ Vector((a * w, b * h, alto(a, b) + s))
    q = [(-.5, -.5), (0, -.5), (.5, -.5), (-.5, .5), (0, .5), (.5, .5), (0, 0), (-.5, 0), (.5, 0)]
    m.add([P(*p) for p in q], [(0, 1, 6, 7), (1, 2, 8, 6), (7, 6, 4, 3), (6, 8, 5, 4)], [tom(rgb(cor), .93 + .07 * (i % 2)) for i in range(9)], [ZERO] * 9)
    for i in range(linhas):
        b, a1 = .3 - .15 * i, .36 if i < linhas - 1 else .08
        m.add([P(-.36, b, .002), P(a1 if a1 < .1 else 0, b, .002), P(a1, b, .002), P(a1, b + .035, .002), P(a1 if a1 < .1 else 0, b + .035, .002), P(-.36, b + .035, .002)],
              [(0, 1, 4, 5)] if a1 < .1 else [(0, 1, 4, 5), (1, 2, 3, 4)], [rgb('#a59274')] * 6, [ZERO] * 6)
    if selo:
        m.add([P(.26 + .13 * math.cos(math.tau * i / 7), -.34 + .1 * math.sin(math.tau * i / 7), .003) for i in range(7)], [tuple(range(7))], [rgb(selo)] * 7, [ZERO] * 7)


def livro_solto(m, M, cor, w=.16, h=.22, e=.045):
    """Livro fechado deitado: capa, miolo e duas faixas na lombada."""
    m.bloco((0, 0, e / 2), (w, h, e), tom_hex(cor, .85), cor, .008, M=M)
    for q, f in ((w / 2 + .001, 1),):  # miolo aparece no lado aberto e nas pontas
        m.peca([(q, -h * .46, e * .2), (q, h * .46, e * .2), (q, h * .46, e * .8), (q, -h * .46, e * .8)], [(0, 1, 2, 3)], '#fff3d8', None, M, solto=None, var=0)
    for y in (-1, 1):
        q = [(-w * .4, y * (h / 2 + .001), e * .2), (w * .46, y * (h / 2 + .001), e * .2), (w * .46, y * (h / 2 + .001), e * .8), (-w * .4, y * (h / 2 + .001), e * .8)]
        m.peca(q, [(0, 1, 2, 3)[::-y]], '#fff3d8', None, M, solto=None, var=0)
    m.peca([(-w * .28, -h * .3, e + .001), (w * .3, -h * .3, e + .001), (w * .3, h * .3, e + .001), (-w * .28, h * .3, e + .001)], [(0, 1, 2, 3)], '#ffe9b8' if cor != '#e8d3a8' else '#c9584a', None, M, solto=None, var=0)


def livro_aberto(m, M, cor):
    """Livro caido aberto, de paginas para cima."""
    m.peca([(-.17, -.115, .004), (.17, -.115, .004), (.17, .115, .004), (-.17, .115, .004)], [(0, 1, 2, 3)], cor, None, M, solto=None)
    for s in (-1, 1):
        m.grade(lambda u, v: ((u if s > 0 else u - 1) * .155, -.103 + .206 * v, .008 + .034 * math.sin(math.pi * min(1, .12 + .88 * (u if s > 0 else 1 - u))) ** .7), 4, 1, '#fff3d8', '#fffdf4', M=M)
        m.grade(lambda u, v: ((u if s > 0 else u - 1) * .155, -.103, .004 + v * (.004 + .034 * math.sin(math.pi * min(1, .12 + .88 * (u if s > 0 else 1 - u))) ** .7)), 4, 1, '#e8d3a8', M=M)
        for i in range(3):
            x0, x1, y = s * .05, s * .13, .05 - i * .045
            a, b = min(x0, x1), max(x0, x1)
            z = .046
            m.peca([(a, y, z), (b, y, z - .008), (b, y + .012, z - .008), (a, y + .012, z)] if s > 0 else [(a, y, z - .008), (b, y, z), (b, y + .012, z), (a, y + .012, z - .008)], [(0, 1, 2, 3)], '#b09c7c', None, M, solto=None, var=0)


def tapa(m, pts, cor, top=None, M=None):
    """Face plana solta."""
    m.peca(pts, [tuple(range(len(pts)))], cor, top, M, solto=None, var=.02)


def caixa_aberta(m, M, w, d, h, cor, top, dentro, e=.018):
    """Gaveta: caixa sem tampa, com espessura."""
    o = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    i = [(x - math.copysign(e, x), y - math.copysign(e, y)) for x, y in o]
    vs = [(x, y, 0) for x, y in o] + [(x, y, h) for x, y in o]
    m.peca(vs, [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)] + [(3, 2, 1, 0)], cor, top, M, solto=None)
    vs = [(x, y, h) for x, y in o] + [(x, y, h) for x, y in i]
    m.peca(vs, [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)], top, None, M, solto=None)
    vs = [(x, y, h) for x, y in i] + [(x, y, e) for x, y in i]
    m.peca(vs, [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)] + [(4, 5, 6, 7)], dentro, None, M, solto=None, tons=[1.1] * 4 + [.8] * 4)


def banquinho():
    """O banquinho do prefeito: assento de veludo a 0,42 m, tachas douradas; um pe' enfaixado e outro calcado com um livro."""
    m = Oficina(31, .03)
    for k, g in enumerate((-135, -45, 45, 135)):
        a = math.radians(g)
        o = Vector((math.cos(a), math.sin(a), 0))
        z0 = .046 if k == 1 else 0
        p0, p1 = o * .205 + UP * z0, o * .135 + UP * .34
        d = p1 - p0
        L = d.length
        M = Matrix.Translation(p0) @ UP.rotation_difference(d.normalized()).to_matrix().to_4x4()
        m.gira([(.018, 0, .8), (.029, .02), (.021, .05, .85), (.034, L * .42, 1.05), (.024, L * .62, .9), (.034, L * .72, 1.08), (.024, L * .8, .85), (.03, L)], 8, NB, NB3, M=M, tampa=False)
        if k == 0:  # curativo de pano
            for z, e in ((.085, 0), (.115, .003), (.145, 0)):
                m.gira([(.031 + e, z - .018, .85), (.037 + e, z), (.031 + e, z + .018, .95)], 8, '#efe0c0', '#fffaf0', M=M, tampa=False)
            t = M @ Vector((.0, -.035, .12))
            for s in (-1, 1):
                m.folha2(t, (s * .8, -.5, .25 * s + .1), (0, -.7, .7), .06, .02, '#efe0c0', '#fffaf0', .3)
    livro_solto(m, girar((.145, -.145, 0), 0, 0, 28), '#4d72a8', .17, .13, .046)
    for z, r in ((.165, .165),):  # travessas em cruz
        for g in (45, 135):
            u = Vector((math.cos(math.radians(g)), math.sin(math.radians(g)), 0))
            m.varre([u * -r + UP * z, u * r + UP * z], redondo(.012, 5), NB, NB3, ref=UP, ch=0)
    # assento redondo com moldura entalhada e almofada
    n = 18
    m.gira([(.15, .318, .7), (.198, .326, .85), (.208, .34), (.208, .358, 1.05), (.196, .368)], n, NB, NB3, tampa=False)
    m.gira([(.19, .362, .8), (.204, .378), (.2, .398, 1.04), (.165, .416, 1.08), (.09, .423, 1.1), (.02, .418, .9)], n, CARMIM, '#ea7f6c')
    m.gira([(.201, .3635), (.2115, .3685, 1.1), (.202, .3745)], n, DOURADO, DOURADO2, tampa=False)
    m.prego((0, 0, .417), UP, .017, DOURADO2, .6, 7)
    for i in range(9):
        a = math.tau * i / 9
        o = Vector((math.cos(a), math.sin(a), 0))
        m.prego(o * .207 + UP * .349, o, .0105, DOURADO2, .6, 5)
    # borlinhas nas quinas da frente
    for g in (-62, -118, 62, 118):
        a = math.radians(g)
        o = Vector((math.cos(a), math.sin(a), 0)) * .207
        m.gira([(0, .277), (.016, .283, .9), (.015, .308), (.008, .318, .85), (.014, .328, 1.1), (.007, .342)], 7, DOURADO, DOURADO2, tuple(o), tampa=False)
    m.pe(.1, .78)
    modelo('banquinho', [m.obj()])


def gaveteiro(m, M, gavetas, w=.5, d=.5, h=.62):
    """Lado da mesa do prefeito. gavetas: de baixo para cima, 1 = no lugar, 0 = vazia (buraco escuro), 2 = meio aberta."""
    m.bloco((0, .02, .045), (w - .03, d - .04, .09), PAU_E, NB, .012, M=M)
    m.bloco((0, .01, h / 2 + .045), (w, d, h - .09), NB, NB2, .02, M=M)
    a = (h - .16) / 3
    for i, g in enumerate(gavetas):
        z = .12 + a * (i + .5)
        if g == 0:
            m.ripa((0, -d / 2 + .009, z), DIR, UP, w - .09, a - .03, .004, '#3f2620', .001, M=M)
            continue
        y = -d / 2 + .008 - (.11 if g == 2 else 0)
        if g == 2:
            m.bloco((0, y + .06, z), (w - .11, .12, a - .05), '#a5674a', '#d59a72', .006, M=M)
        m.ripa((0, y, z), DIR, UP, w - .07, a - .02, .028, NB2, .012, '#d08d69', M=M)
        m.prego((0, y - .027, z), FRENTE, .024, DOURADO, .8, 7, M=M)
    for s in (-1, 1):
        m.ripa((s * w / 2, .01, h / 2 + .045), (0, s, 0), UP, d - .12, h - .2, .014, NB2, .01, '#c98062', M=M)


def mesa_quebrada():
    """A mesa do prefeito partida ao meio: tampo em V com lascas, gaveta no chao e a plaquinha caida."""
    m = Oficina(32, .04)
    ME = girar((-.60, .02, 0), 0, 19, 2) @ girar((-.25, 0, 0))
    MD = girar((.55, .03, 0), 0, -23, -4) @ girar((.25, 0, 0))
    gaveteiro(m, ME, (1, 0, 2))
    gaveteiro(m, MD, (0, 1, 1))
    # tampos: cada metade desce ate' o meio
    for s, T in ((1, ME @ girar((.19, -.01, .617))), (-1, MD @ girar((-.19, 0, .617)))):
        m.prancha(.98, .62, .062, T, NB, NB3, *((0, .17) if s > 0 else (.17, 0)), veios=0, ch=.018, dentes=7, lasca='#e0a274')
        x0, x1 = (-.38, .47) if s > 0 else (-.47, .38)
        for k, (c, z) in enumerate((('#e6b044', .0635), ('#4f8f6c', .065))):  # couro verde com filete
            e = .012 * k
            q = [(x0 + (e if s > 0 else 0), -.25 + e), (x1 - (e if s < 0 else 0), -.25 + e)]
            topo = [(x, .25 - e) for x, _ in q[::-1]]
            dentes = [(x1 - .04 * ((i % 2) + .4 * (i % 3)), -.25 + e + (.5 - 2 * e) * i / 7) for i in range(1, 7)] if s > 0 else []
            volta = [(x0 + .04 * ((i % 2) + .4 * (i % 3)), .25 - e - (.5 - 2 * e) * i / 7) for i in range(1, 7)] if s < 0 else []
            tapa(m, [(x, y, z) for x, y in q + dentes + topo + volta], c, None, T)
    # painel da frente quebrado, encostado
    m.prancha(.5, .3, .03, girar((.05, -.28, .2), 62, 14, 8), NB, NB2, .1, .13, veios=2, dentes=4, lasca='#e0a274')
    m.prancha(.36, .09, .03, girar((-.03, .24, .06), 8, -16, 60), NB, NB2, .07, .1, veios=1, dentes=2, lasca='#e0a274')
    # gaveta no chao, com papeis
    G = girar((-.3, -.5, .005), 0, 0, 24)
    caixa_aberta(m, G, .36, .28, .115, '#a5674a', '#d59a72', '#8a523b')
    m.ripa((0, -.14, .06), DIR, UP, .4, .14, .024, NB2, .01, '#d08d69', M=G)
    m.prego((0, -.163, .06), FRENTE, .022, DOURADO, .8, 7, M=G)
    folha_papel(m, .01, .02, .085, 14, .2, .24, .05, linhas=3, M=G)
    folha_papel(m, .06, -.55, .0, -32, linhas=3, selo=CARMIM2)
    folha_papel(m, .3, -.44, .0, 18, linhas=3)
    # plaquinha dourada com a cartola
    P = girar((.4, -.6, .012), -84, 0, -16)
    m.recorte([(-.12, -.035), (.12, -.035), (.11, .035), (-.11, .035)], -.01, .01, DOURADO, DOURADO2, .006, P)
    m.chapa([(-.04, -.02), (.04, -.02), (.04, -.012), (.022, -.012), (.02, .022), (-.02, .022), (-.022, -.012), (-.04, -.012)], -.0115, NB, None, P)
    for x, y, e, g in ((.12, -.32, .06, 30), (-.02, -.36, .05, 110), (.0, .36, .06, 70)):
        m.bloco((x, y, .012), (e, .022, .02), '#e0a274', '#f0c096', .005, (0, 0, g))
    m.pe(.1, .76)
    modelo('mesa_quebrada', [m.obj()])


def estante_caida():
    """Estante tombada de costas sobre uma pilha de livros: prateleira partida e livros derramados."""
    m = Oficina(33, .04)
    # local: x largura, frente -Y, z altura; deitada com a frente para cima e o pe' para a esquerda
    M = girar((-.60, .12, .2), 0, 0, 0) @ girar((0, 0, 0), 14, 0, 0) @ girar((0, 0, 0), 0, -9, 0) @ Matrix.Rotation(math.radians(-90), 4, 'Z') @ Matrix.Rotation(math.radians(-90), 4, 'X')
    W, D, H = .84, .3, 1.24
    for s in (-1, 1):
        m.bloco((s * (W / 2 - .02), 0, H / 2), (.045, D, H), PAU, PAU2, .012, M=M)
    m.peca([(-W / 2 + .03, .13, .02), (W / 2 - .03, .13, .02), (W / 2 - .03, .13, H - .02), (-W / 2 + .03, .13, H - .02)], [(0, 1, 2, 3)], '#8a5433', '#a5683e', M, solto=None)
    m.bloco((0, .145, H / 2), (W, .02, H), PAU_E, PAU_E2, .006, M=M)
    m.bloco((0, 0, H - .02), (W + .09, D + .06, .05), PAU, '#efb97f', .016, M=M)
    m.bloco((0, 0, .05), (W - .04, D, .04), PAU, '#efb97f', .01, M=M)
    m.recorte([(-W / 2, 0), (W / 2, 0), (W / 2, .08), (.12, .055), (-.12, .055), (-W / 2, .08)], -D / 2 - .012, -D / 2 + .01, PAU, PAU2, .006, M, fundo=False)
    for s in (-1, 1):
        for y in (-.1, .11):
            m.bola((s * .36, y, -.03), .032, PAU_E, PAU, 6, 4, M)
    m.bloco((0, .0, .46), (W - .08, D - .03, .032), PAU, '#efb97f', .008, M=M)
    # prateleira de cima partida: duas metades tortas (X da prancha = largura; Z da prancha = altura da estante)
    m.prancha(.36, D - .04, .03, M @ girar((-.2, .0, .84), 0, 11), PAU, '#efb97f', 0, .1, veios=0, dentes=5)
    m.prancha(.26, D - .04, .03, M @ girar((.25, -.02, .79), 0, -20), PAU, '#efb97f', .1, 0, veios=0, dentes=5)
    # livros que ficaram: deitados e tombados
    for x, z, t, h, c in ((-.33, .485, 0, .27, 1), (-.265, .485, 0, .24, 4), (-.2, .485, 4, .28, 0), (-.12, .487, 14, .25, 2), (.3, .09, -6, .26, 6), (.23, .09, -10, .3, 7), (.13, .1, -24, .24, 3)):
        m.livro(x, -.0, z, .058, .2, h, LOMBADAS[c], M, faixa_=False, tomba=t)
    # pilha que segura o topo
    for i, (c, g) in enumerate(((7, 8), (2, -14), (0, 20))):
        livro_solto(m, girar((.62, .1, i * .052), 0, 0, 90 + g), LOMBADAS[c], .19, .25, .052)
    # derramados na frente
    for x, y, g, c in ((-.42, -.42, 25, 3), (.38, -.45, -38, 4), (.6, -.24, 70, 6)):
        livro_solto(m, girar((x, y, 0), 0, 0, g), LOMBADAS[c])
    livro_solto(m, girar((.3, -.36, .045), 0, 9, 12), LOMBADAS[8])
    livro_aberto(m, girar((-.04, -.45, 0), 0, 0, -12), LOMBADAS[0])
    folha_papel(m, -.24, -.55, 0, 40, .15, .2, linhas=3)
    m.pe(.08, .78)
    modelo('estante_caida', [m.obj()])


def cadeira_quebrada():
    """A cadeira da casa caida de lado, sem um pe' e com a almofada estourada."""
    m = Oficina(34, .05)
    c, t = '#a9683a', '#dc9f63'
    # local em pe'; tomba para a direita
    M = girar((-.2, .2, .222), 0, 0, -50) @ girar((0, 0, 0), 0, 87, 0)
    perna = [(.02, 0, .8), (.027, .02), (.02, .05, .85), (.033, .12, 1.05), (.026, .19), (.03, .29)]
    for s, y in ((1, -.15), (1, .15), (-1, .15)):
        m.gira(perna, 7, c, t, M=M @ girar((s * .17, y, 0)))
    m.gira([(.03, .29), (.028, .2), (.03, .195)][::-1], 7, c, t, M=M @ girar((-.17, -.15, 0)), tampa=False)
    for i in range(3):
        a = i * 2.1
        m.farpas((-.17 + .024 * math.cos(a), -.15 + .024 * math.sin(a), .2), (-.17 + .024 * math.cos(a + 2), -.15 + .024 * math.sin(a + 2), .2), (-math.cos(a + 1), -math.sin(a + 1), 0), .014, (0, 0, -1), .055, 1, M=M)
    m.varre([(.17, -.15, .13), (.17, .15, .13)], redondo(.012, 5), c, t, ch=0, M=M)
    m.varre([(-.165, .15, .13), (.165, .15, .13)], redondo(.012, 5), c, t, ref=(0, 1, 0), ch=0, M=M)
    m.peca(*anel_macio([(.2, .195, .06, .275), (.222, .215, .07, .29), (.222, .215, .07, .31), (.205, .2, .06, .32)], 0, 2), c, t, M)
    m.peca(*anel_macio([(.18, .17, .06, .32), (.19, .18, .06, .335), (.16, .15, .05, .36), (.05, .05, .03, .365)], -.01, 2), '#e2705a', '#ffa590', M)
    # encosto: um poste inteiro, outro partido, travessa pendurada
    m.varre([(.17, .17, .3), (.178, .185, .5), (.188, .205, .72)], redondo(.024, 7), c, t, esc=[1.05, .95, .8], ch=0, M=M)
    m.bola((.189, .207, .735), .03, DOURADO, DOURADO2, 7, 5, M)
    m.varre([(-.17, .17, .3), (-.175, .18, .44)], redondo(.024, 7), c, t, ch=0, M=M)
    m.farpas((-.195, .16, .44), (-.155, .16, .44), (0, 1, 0), .036, (0, 0, 1), .08, 3, M=M)
    for x in (-.09, -.03, .03, .09):
        L = (.12, .07, .3, .32)[round((x + .09) / .06)]
        m.varre([(x, .175, .31), (x * 1.05, .185 + .03 * L, .31 + L)], redondo(.0115, 5), c, t, ch=0, M=M)
    m.varre([(.185, .2, .64), (.09, .215, .665), (-.02, .222, .665), (-.1, .222, .65)], ret(.03, .105, .012), MEL, '#f3c58c', ref=(0, 1, 0), ch=0, M=M)
    m.farpas((-.1, .207, .6), (-.1, .207, .7), (0, 1, 0), .03, (-1, 0, -.1), .07, 4, M=M)
    m.recorte(coracao(.05, .665, .035, 3), .19, .2, TERRACOTA, TERRACOTA2, .005, M, fundo=False)
    # espuma saindo da almofada
    for x, y, z, r in ((-.09, -.17, .35, .05), (-.05, -.21, .355, .042), (-.13, -.2, .335, .036)):
        m.bola((x, y, z), r, '#efe2c4', '#fffdf6', 6, 4, M)
    m.bola((-.02, -.4, .03), (.05, .04, .035), '#efe2c4', '#fffdf6', 6, 4)
    # o pe' que se soltou e uma travessa
    m.gira(perna[:-1], 7, c, t, M=girar((.2, -.3, .03), 0, 88, -28))
    m.farpas((.36, -.41, .012), (.385, -.365, .012), UP, .04, (.88, -.47, 0), .05, 3)
    m.varre([(-.34, -.36, .015), (-.1, -.3, .015)], redondo(.0125, 5), c, t, ref=UP, ch=0)
    modelo('cadeira_quebrada', [m.obj()])


def quadro_torto():
    """Retrato da vila antiga, torto no prego, com o vidro rachado e uma ponta da tela solta. Origem no centro, costas em y=0."""
    m = Oficina(35, .03)
    M = girar((0, 0, -.015), 0, 13, 0)
    # prego e barbante
    m.prego((0, -.0, .36), FRENTE, .016, FERRO2, 1.6, 6)
    for s in (-1, 1):
        a = M @ Vector((s * .22, -.012, .235))
        m.varre([a, (0, -.014, .362)], redondo(.005, 3), '#c9a86a', ref=(0, 1, 0), ch=0)
    for (x0, z0, x1, z1) in ((-.31, -.21, .31, -.21), (-.31, .21, .31, .21), (-.285, -.235, -.285, .235)):
        m.varre([(x0, -.026, z0), (x1, -.026, z1)], ret(.05, .052, .014), NB, NB3, ref=(0, 1, 0), ch=.012, M=M)
    m.varre([(.285, -.026, .235), (.285, -.026, -.02)], ret(.05, .052, .014), NB, NB3, ref=(0, 1, 0), ch=0, M=M)   # lado direito partido
    m.farpas((.26, -.05, -.02), (.31, -.05, -.02), (0, 1, 0), .046, (0, 0, -1), .06, 3, cor='#e0a274', M=M)
    m.varre([(.29, -.03, -.09), (.325, -.03, -.255)], ret(.05, .05, .014), NB, NB3, ref=(0, 1, 0), ch=0, M=M)
    m.farpas((.268, -.052, -.09), (.312, -.052, -.082), (0, 1, 0), .044, (-.2, 0, 1), .05, 3, cor='#e0a274', M=M)
    for sx, sz in ((-1, -1), (-1, 1), (1, 1)):
        m.prego((sx * .285, -.05, sz * .21), FRENTE, .032, DOURADO, .45, 8, M)
    # tela: ceu, sol, morro, a prefeitura de telhado azul e o mar
    tapa(m, [(-.262, -.008, -.19), (.262, -.008, -.19), (.262, -.008, .19), (-.262, -.008, .19)], '#c9b48e', None, M)
    m.chapa([(-.26, -.188), (.13, -.188), (.262, -.05), (.262, .188), (-.26, .188)], -.02, '#ffe0ae', '#a6dfe9', M)
    m.chapa(curva(lambda a: .04, 12, .16, .1), -.0215, '#ffd257', '#fff0a8', M)
    m.chapa([(-.26, -.1), (.2, -.1), (.262, -.048), (.262, -.02), (.12, .0), (-.06, .035), (-.2, .01), (-.26, -.02)], -.022, '#5fae52', '#a5db72', M)
    m.chapa([(-.26, -.188), (.13, -.188), (.205, -.11), (.08, -.095), (-.1, -.115), (-.26, -.09)], -.023, '#3f9fbd', '#8fe0e2', M)
    m.recorte([(-.14, -.045), (.06, -.045), (.06, .045), (-.14, .045)], -.034, -.022, '#e9dcc0', '#fffaf0', .004, M, fundo=False)
    m.recorte([(-.165, .04), (.085, .04), (.045, .1), (-.125, .1)], -.038, -.022, '#4d72a8', '#86a9d6', .005, M, fundo=False)
    m.recorte([(-.075, .095), (-.005, .095), (-.04, .155)], -.038, -.022, '#4d72a8', '#86a9d6', .004, M, fundo=False)
    m.chapa([(-.06, -.045), (-.02, -.045), (-.02, .005), (-.04, .018), (-.06, .005)], -.0355, '#a9683a', None, M)
    for x in (-.115, .02):
        m.chapa([(x, -.015), (x + .03, -.015), (x + .03, .02), (x, .02)], -.0355, '#7fc7de', '#c8eef2', M)
    # ponta da tela enrolada
    m.peca([(.13, -.02, -.188), (.262, -.02, -.05), (.215, -.075, -.075), (.155, -.075, -.14)], [(0, 1, 2, 3)], '#e8d3a8', '#fff3d8', M, solto=None)
    m.peca([(.13, -.021, -.188), (.262, -.021, -.05), (.215, -.076, -.075), (.155, -.076, -.14)], [(3, 2, 1, 0)], '#d8bf90', None, M, solto=None)
    # rachadura do vidro
    for a, b, c in (((-.26, .12), (-.17, .07), (-.262, .105)), ((-.17, .07), (-.07, .125), (-.165, .06)), ((-.17, .07), (-.19, -.03), (-.162, .068)), ((-.07, .125), (-.02, .185), (-.066, .118)), ((-.07, .125), (.02, .115), (-.07, .117))):
        f = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        m.chapa([a, b, c] if f > 0 else [a, c, b], -.0395, '#ffffff', None, M)
    modelo('quadro_torto', [m.obj()])


def papeis():
    """Papeis espalhados e duas bolinhas amassadas, rente ao chao."""
    m = Oficina(36, .03)
    for i, (x, y, g, c, l, s) in enumerate(((-.3, .2, 20, PAPEL2, 3, None), (.02, .3, -35, '#fff3d8', 3, CARMIM2), (.31, .16, 70, PAPEL2, 3, None), (-.12, -.02, -12, '#fff3d8', 3, '#4d72a8'), (.17, -.08, 28, PAPEL2, 3, None),
                                            (-.03, -.32, 8, '#fff3d8', 3, None), (.32, -.29, -24, PAPEL2, 3, CARMIM2))):
        folha_papel(m, x, y, .001 * i, g, .19, .25, .035, c, l, s)
    # planta da prefeitura: papel azul com uma casinha
    T = girar((-.28, -.15, .008), 0, 0, -62)
    tapa(m, [(-.13, -.09, 0), (.13, -.09, .0), (.13, .09, .018), (-.13, .09, 0)], '#5f8fc9', '#7fb0e2', T)
    for a, b in (((-.06, -.05), (.06, -.05)), ((.06, -.05), (.06, .015)), ((.06, .015), (0, .06)), ((0, .06), (-.06, .015)), ((-.06, .015), (-.06, -.05))):
        a, b = Vector((*a, .009)), Vector((*b, .009))
        d = (b - a).normalized() * .004
        n_ = Vector((-d.y, d.x, 0))
        tapa(m, [a - n_ - d, b - n_ + d, b + n_ + d, a + n_ - d], '#f2faff', None, T)
    for x, y, r in ((.4, -.06, .05), (-.2, -.4, .042)):
        m.pedra(girar((x, y, r * .8), 20, 10, x * 90), (r, r * .9, r * .85), 8, 4, ('#e2d4b4', '#fff3da', '#ffffff'), ch=.004)
    modelo('papeis', [m.obj()])


def balde_goteira():
    """Balde de lata quase cheio embaixo da goteira: argolas na agua, pingos e uma pocinha."""
    m = Oficina(37, .02)
    n = 16
    # pocinha
    onda = lambda a: 1 + .09 * math.sin(3 * a + .6) + .05 * math.sin(5 * a)
    for r, z, c in ((.30, .003, '#8fd6e2'), (.26, .005, '#59c9d6')):
        m.add([Vector((r * onda(math.tau * i / 24) * math.cos(math.tau * i / 24) + .05, r * onda(math.tau * i / 24) * math.sin(math.tau * i / 24) - .06, z)) for i in range(24)], [tuple(range(24))], [rgb(c)] * 24, [UP] * 24)
    lata, lata2 = '#8fa9b0', '#dcebea'
    m.gira([(.125, .0, .8), (.13, .012), (.147, .1), (.153, .104, 1.1), (.155, .118, 1.1), (.152, .122, .85), (.17, .235), (.18, .24, 1.1), (.183, .255, 1.12), (.172, .258, 1.1), (.166, .24, .7), (.158, .2, .6)], n, lata, lata2, tampa=False)
    # agua com argolas do pingo
    for a, b, c in ((.161, .118, '#4fbccb'), (.118, .1, '#c4f0f2'), (.1, .062, '#5fcbd8'), (.062, .046, '#d8f8f8'), (.046, 0, '#7fdbe2')):
        A = [Vector((a * math.cos(math.tau * i / n), a * math.sin(math.tau * i / n), .212)) for i in range(n)]
        B = [p * (b / a) for p in A] if b else []
        for p in B:
            p.z = .212
        m.add(A + B, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] if b else [tuple(range(n))], [rgb(c)] * (len(A) + len(B)), [UP] * (len(A) + len(B)))
    # coroa do pingo
    for i in range(5):
        a = math.tau * i / 5 + .3
        p = Vector((.03 * math.cos(a), .03 * math.sin(a), .235 + .012 * (i % 2)))
        m.bola(tuple(p), (.0085, .0085, .012), '#8fe0e6', '#f0ffff', 4, 3)
    # alca caida para a frente, com cabinho de madeira
    pts = [(.178 * math.cos(math.radians(a)), -.03 - .15 * math.sin(math.radians(a)) * .75, .248 - .0 * a + .075 * math.sin(math.radians(a))) for a in range(0, 181, 30)]
    pts = [(x, y + .03 if k in (0, 6) else y, z) for k, (x, y, z) in enumerate(pts)]
    m.varre(pts, redondo(.008, 5), FERRO, FERRO2, ref=(0, 0, 1), ch=0)
    m.varre([(-.05, -.142, .323), (.05, -.142, .323)], redondo(.0165, 6), PAU, PAU2, ref=UP, ch=.005)
    for s in (-1, 1):
        m.prego((s * .178, 0, .245), (s, 0, 0), .022, FERRO2, .5, 6)
    for x, y, r in ((.33, -.2, .035), (-.27, -.24, .028), (.2, .24, .025)):
        m.add([Vector((x + r * math.cos(math.tau * i / 8), y + r * .8 * math.sin(math.tau * i / 8), .004)) for i in range(8)], [tuple(range(8))], [rgb('#74d2de')] * 8, [UP] * 8)
    modelo('balde_goteira', [m.obj()])


def tabuas_soltas():
    """Tabuas arrancadas, cruzadas, com pregos tortos."""
    m = Oficina(38, .07)
    T = [(girar((-.02, .13, 0), 0, 0, 7), .8, .13, 0, .11, MEL, MEL2), (girar((.05, -.17, 0), 0, 0, -14), .66, .12, .1, .08, PAU, PAU2),
         (girar((-.12, -.02, .036), 0, -1.5, 66), .68, .125, .09, 0, '#b9824c', '#e6b478'), (girar((.22, .01, .037), 0, 4, 118), .5, .11, .07, .09, MEL, '#f3c58c')]
    for M, L, w, qa, qb, c, t in T:
        m.prancha(L, w, .036, M, c, t, qa, qb, 3, .009, 3)
        for s in (-1, 1):
            m.prego(M @ Vector((s * (L / 2 - .05), .025 * s, .036)), M.to_3x3() @ UP, .0105, FERRO2, .7, 6)
    # um prego torto em pe'
    p = T[2][0] @ Vector((.12, -.02, .036))
    m.varre([p, p + UP * .045 + DIR * .006, p + UP * .07 + DIR * .03], redondo(.006, 4), FERRO, FERRO2, ch=0)
    m.prego(p + UP * .072 + DIR * .032, (.7, 0, .7), .013, FERRO2, .5, 6)
    for x, y, g in ((-.36, -.2, 40), (.34, -.33, 100), (.02, -.36, 10)):
        m.farpas((x, y, .001), (x + .012, y + .02, .001), UP, .014, (math.cos(math.radians(g)), math.sin(math.radians(g)), 0), .08, 1)
    modelo('tabuas_soltas', [m.obj()])


def cortina_rasgada():
    """Cortina azul da prefeitura: um lado preso e rasgado, o outro escorregou do varao. Origem no CHAO, costas (parede) em y=0; varao a 2,2 m."""
    m = Oficina(39, .02)
    Z, Y = 2.2, -.085
    # varao meio solto
    e = lambda x: Z - .1 * max(0, x - .1)
    m.varre([(-.76, Y, e(-.76)), (.1, Y, e(.1)), (.76, Y, e(.76))], redondo(.018, 7), DOURADO, DOURADO2, ref=UP, ch=0)
    for s in (-1, 1):
        m.bola((s * .785, Y, e(s * .785)), .036, DOURADO, DOURADO2, 8, 5)
        m.varre([(s * .68, 0, e(s * .68) + .03), (s * .68, Y, e(s * .68))], redondo(.014, 5), DOURADO, DOURADO2, ref=UP, ch=0)
    nu = 14

    def pano(S, cor, top, barra, nu=nu, nv=6, corte=None):
        """Pano pregueado: frente, e barra dourada na beira de baixo (se inteira)."""
        tinta = lambda u, v: .84 + .22 * (.5 + .5 * math.cos(u * nu * math.pi)) + .04 * v
        m.grade(S, nu, nv, cor, top, tinta)
        if barra:
            m.grade(lambda u, v: Vector(S(u, v * .045)) + Vector((0, -.006, 0)), nu, 1, DOURADO, DOURADO2, tinta)
    prega = lambda u: .026 * math.cos(u * nu * math.pi)
    # lado esquerdo: preso, com rasgos em ponta na barra
    rasgo = [.0, .16, .05, .3, .02, .12, .42, .2, .03, .22, .08, .34, .1, .0, .12]
    esq = lambda u, v: (-.7 + (.5 - .1 * (1 - v) * math.sin(math.pi * u)) * u, Y - .012 + prega(u), .62 + rasgo[min(nu, round(u * nu))] * (1 - v) ** 1.0 + (Z - .02 - .62) * v - rasgo[min(nu, round(u * nu))] * 0)
    pano(esq, '#3f629a', '#7fa5d8', False)
    m.grade(lambda u, v: Vector(esq(1 - u, v)) + Vector((0, .008, 0)), nu, 6, '#304f80', '#5578ad')
    # remendo claro e um furo costurado
    for i in range(5):
        x = -.7 + .5 * i / 4 + .0
        m.gira([(.017, -.006, .8), (.026, 0), (.017, .006)], 7, DOURADO, DOURADO2, M=girar((x, Y, e(x)), 0, 90), tampa=False)
    # lado direito: solto na ponta, cai em curva ate' o chao
    def dir_(u, v):
        x = .24 + .46 * u + .05 * (1 - v)
        topo = e(.24) - .05 if u < .08 else e(.24) - .05 - .95 * min(1, u * 1.25) ** .7 + .1 * math.sin(u * 7)
        z = .015 + (topo - .015) * v
        frente = .11 * (1 - v) ** 3 + .05 * (1 - v)
        return (x, Y - .015 + prega(u) * (1.1 - .4 * v) - frente, max(.012, z))
    pano(dir_, '#3f629a', '#7fa5d8', True)
    m.grade(lambda u, v: Vector(dir_(1 - u, v)) + Vector((0, .008, 0)), nu, 6, '#304f80', '#5578ad')
    for x in (.25, .47, .66):
        m.gira([(.017, -.006, .8), (.026, 0), (.017, .006)], 7, DOURADO, DOURADO2, M=girar((x, Y, e(x)), 0, 90), tampa=False)
    # tira rasgada no chao
    m.grade(lambda u, v: (-.5 + .42 * u, -.29 + .09 * v + .03 * math.sin(u * 5), .012 + .014 * (1 + math.sin(u * 11 + v))), 6, 1, '#4d72a8', '#86a9d6', None)
    modelo('cortina_rasgada', [m.obj()])


def vaso_tombado():
    """Vaso de barro tombado: terra derramada, plantinha teimosa ainda verde e tres cacos."""
    m = Oficina(40, .03)
    # vaso deitado, boca para a direita e um pouco para a frente
    M = girar((-.21, .06, .165), 0, 0, -22) @ girar((0, 0, 0), 0, 82, 0)
    n = 14
    m.gira([(0, 0, .8), (.105, 0, .8), (.115, .012), (.158, .2), (.16, .212, .85), (.182, .22, 1.05), (.186, .27, 1.08), (.172, .278, 1.1), (.156, .27, .75), (.15, .21, .55)], n, TERRACOTA, '#f08e74', M=M, tampa=False)
    m.gira([(.139, .11), (.1425, .15)], n, '#fff0cf', M=M, tampa=False, var=0, onda=lambda a, q: 1.012)
    m.gira([(.152, .235), (.09, .25), (0, .262)], n, '#6b4630', '#8a5f42', M=M, var=0)
    # terra derramada
    onda = lambda a, z: 1 + .07 * math.sin(3 * a + 1) + .05 * math.sin(5 * a)
    m.gira([(.21, .001, .85), (.18, .03), (.11, .065), (0, .085, 1.05)], 16, '#6b4630', '#96694a', (.17, -.09, 0), onda=onda)
    for x, y, r in ((.38, -.2, .024), (.05, -.29, .02), (.36, .06, .02), (.27, -.31, .017)):
        m.bola((x, y, r * .7), r, '#6b4630', '#8a5f42', 5, 3)
    # planta: folhas compridas que se curvam para a luz
    base = M @ Vector((0, 0, .24))
    for g, c, s, q in ((-28, .34, 28, -20), (-62, .36, 44, -85), (8, .34, 52, -80), (-100, .27, 50, -90), (48, .28, 58, -90), (-35, .3, 78, -70), (-20, .24, 12, -30)):
        m.arredonda_folha(base, g, c, .048, s, q, '#4d9a43', '#b4e07a', 4)
    m.florzinha(tuple(base + Vector((.2, -.1, .2))), ROSINHA2, .055, (.3, -.5, .8))
    m.tubo([base, base + Vector((.1, -.04, .12)), base + Vector((.2, -.1, .195))], (.008, .007, .006), '#5fae45', '#a4dc6c', 4)
    # cacos
    for x, y, g, e in ((-.3, -.24, 20, 1), (-.12, -.3, 130, .8), (-.42, -.12, 250, .65)):
        m.recorte([(-.055 * e, -.03 * e), (.02 * e, -.05 * e), (.06 * e, .0), (.015 * e, .05 * e), (-.04 * e, .035 * e)], -.009, .009, TERRACOTA, '#f08e74', .004, girar((x, y, .012), -90, 0, g))
    m.pe(.05, .85)
    modelo('vaso_tombado', [m.obj()])


# ---------- achados e cadeado ----------
def vidrinho():
    """Vidro do mar polido: tres pecinhas foscas, verde, azul e agua, claras na beira."""
    m = Oficina(50, .02)
    r = m.r
    for x, y, a, b, h, g, c in ((-.06, .035, .1, .075, .042, 25, ('#2f9e86', '#6fd6b4', '#d6fff0')), (.085, -.01, .08, .062, .038, 110, ('#3a8fc0', '#7cc8ea', '#e2f8ff')),
                                (-.02, -.095, .058, .046, .03, 60, ('#45a86a', '#9be0a0', '#ecffe6'))):
        M = girar((x, y, 0), 0, 0, g)
        n = 11
        q = [1 + .1 * math.sin(3 * math.tau * i / n + x * 30) + .07 * math.sin(2 * math.tau * i / n + 1) for i in range(n)]
        vs, cs = [], []
        A, B, C = (rgb(k) for k in c)
        for k, z, cor in ((.8, 0, A), (1, h * .38, mistura(A, B, .7)), (.88, h * .8, C), (.6, h, mistura(B, C, .35))):
            for i in range(n):
                t = math.tau * i / n
                vs.append(M @ Vector((a * k * q[i] * math.cos(t), b * k * q[i] * math.sin(t), z)))
                cs.append(cor)
        vs.append(M @ Vector((0, 0, h * 1.04)))
        cs.append(mistura(A, B, .75))
        fs = [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for j in range(3) for i in range(n)] + [(3 * n + i, 3 * n + (i + 1) % n, 4 * n) for i in range(n)]
        m.add(vs, fs, cs, [ZERO] * len(vs))
        # brilho
        m.add([M @ Vector((a * u, b * v, h * 1.05 + .0015)) for u, v in ((-.42, .1), (-.2, .38), (-.08, .3), (-.3, .05))], [(3, 2, 1, 0)], [rgb('#ffffff')] * 4, [UP] * 4)
    modelo('vidrinho', [m.obj()])


def cadeado():
    """Corrente e cadeado de latao. A origem e' a MESMA da placa_ilha: basta por os dois no mesmo lugar e giro."""
    m = Oficina(51, .02)

    def elo(c, d, de_pe, L=.078, w=.024, r=.0085):
        d = Vector(d).normalized()
        n = d.cross(UP).normalized()
        s = (UP if de_pe else n)
        s = (s - d * s.dot(d)).normalized()
        o = d.cross(s)
        P = [Vector(c) + d * (L * u) + s * (w * v) for u, v in ((.62, 0), (.42, 1), (-.42, 1), (-.62, 0), (-.42, -1), (.42, -1))]
        m.varre(P, redondo(r, 3), FERRO, '#a9bcc0', ref=o, ciclo=True, var=.04)
    # a corrente da' a volta no quadro, caida no meio de cada lado
    for s in (-1, 1):
        for i in range(10):
            t = (i + .5) / 10
            f = lambda t: Vector((s * (-.46 + .92 * t), s * (.075 + .055 * math.sin(math.pi * t)), .74 - .72 * t * (1 - t)))
            elo(f(t), f(t + .02) - f(t - .02), i % 2 == 0)
        elo((s * .468, 0, .735), (0, 1, 0), True)
    # cadeado
    Y = -.165
    m.varre([(x, Y, z) for x, z in [(-.05, .45), (-.05, .52)] + arco(0, .535, .05, 150, 30, 4) + [(.05, .52), (.05, .45)]], redondo(.0125, 7), ACO, FIO, ref=(0, 1, 0), ch=0)
    corpo = espelha([(.05, .29), (.085, .305), (.096, .34), (.096, .42), (.082, .455), (.05, .465)])
    m.recorte(corpo, Y - .034, Y + .034, '#d8982a', '#ffdf7d', .012, verso=True)
    m.recorte([(x * .72, .378 + (z - .378) * .72) for x, z in corpo], Y - .04, Y - .03, '#c98a24', '#f2c04c', .005, fundo=False)
    for g in (0, 180):  # fechadura dos dois lados
        M = girar((0, Y, 0), 0, 0, g)
        q = -.0415 if g == 0 else -.0355
        m.chapa(curva(lambda a: .019, 9, 0, .392), q, '#5a3a1c', None, M)
        m.chapa([(-.008, .388), (-.013, .34), (.013, .34), (.008, .388)], q, '#5a3a1c', None, M)
    for s in (-1, 1):
        m.prego((s * .072, Y - .034, .32), FRENTE, .008, DOURADO2, .6, 5)
        m.prego((s * .072, Y - .034, .436), FRENTE, .008, DOURADO2, .6, 5)
    modelo('cadeado', [m.obj()])


# ---------- horta: 1 broto, 2 crescendo, 3 pronta; item_X = o que se colhe ----------
class Horta(Oficina):
    def cova(self, r=.17, h=.1):
        """Montinho de terra fofa, um pouco mais alto que as leiras (0,085)."""
        self.gira([(r, -.02, .8), (r * .94, h * .4), (r * .62, h * .88, 1.05), (0, h * 1.02, 1.05)], 12, '#5f3d26', '#86583a', onda=lambda a, z: 1 + .07 * math.sin(3 * a), var=0)

    def folhona(self, base, giro, comp, larg, sobe, curva_, c0, c1, nerv, partes=4, lados_=1, cabo=0.0, conc=.25, forma=None, ondas=0.0):
        """Folha com cabo: sai de `base` no rumo `giro`, comeca a `sobe` graus e dobra `curva_`."""
        g = math.radians(giro)
        rad = Vector((math.cos(g), math.sin(g), 0))
        p, ps, tot = Vector(base), [Vector(base)], partes + (1 if cabo else 0)
        for i in range(tot):
            e = math.radians(sobe + curva_ * i / tot)
            L = comp * cabo if cabo and i == 0 else comp * (1 - cabo) / partes
            p = p + (rad * math.cos(e) + UP * math.sin(e)) * L
            ps.append(p)
        nor = (UP * math.cos(math.radians(sobe)) - rad * math.sin(math.radians(sobe)) + UP * .35).normalized()
        if cabo:
            self.tubo(ps[:2], (.0125 * larg / .06 * .8, .009 * larg / .06 * .8), nerv, nerv, 4)
            ps = ps[1:]
        f = forma or (lambda t: max(.0, math.sin(math.pi * (.16 + .84 * t))) ** .7)
        k = len(self.v)
        self.folhao(ps, lambda t: larg * f(t), c0, c1, nerv, lados_, conc, nor)
        if ondas:  # beira crespa
            m_ = 2 * lados_ + 1
            for rep in (0, 1):
                for i in range(len(ps)):
                    for j in (0, m_ - 1):
                        q = k + rep * m_ * len(ps) + i * m_ + j
                        v = Vector(self.v[q]) + nor * ondas * (1 if (i + (j > 0)) % 2 else -1)
                        self.v[q] = tuple(v)

    def pena(self, base, giro, comp, sobe, curva_, c0, c1, pares=4, e=1.0):
        """Folha recortada de cenoura."""
        g = math.radians(giro)
        rad = Vector((math.cos(g), math.sin(g), 0))
        lado_ = UP.cross(rad)
        p, ps, ds = Vector(base), [Vector(base)], []
        for i in range(pares + 1):
            a = math.radians(sobe + curva_ * i / pares)
            d = rad * math.cos(a) + UP * math.sin(a)
            p = p + d * comp / (pares + 1)
            ps.append(p)
            ds.append(d)
        self.tubo([ps[0], ps[len(ps) // 2], ps[-1]], (.009, .007, .003), c0, c1, 3)
        for i in range(1, pares + 1):
            t = i / pares
            for s in (-1, 1):
                d = (lado_ * s + ds[i] * .75).normalized()
                self.folha2(ps[i], d, UP - ds[i] * .3, comp * .3 * e * (1.15 - .6 * t), .026 * e, c0, c1, .15)
        self.folha2(ps[-1], ds[-1], UP + rad * .2, comp * .22 * e, .024 * e, c0, c1, .1)

    def tomate_(self, c, r, cor='#d8342c', top='#ff7a5c', n=8):
        x, y, z = c
        self.gira([(0, -.82 * r, .8), (.62 * r, -.7 * r, .88), (r, -.05 * r), (.86 * r, .5 * r, 1.05), (.4 * r, .74 * r, 1.05), (0, .64 * r, .9)], n, cor, top, (x, y, z), var=.03)
        for i in range(5):
            a = math.tau * i / 5 + x * 9
            d = Vector((math.cos(a), math.sin(a), .1))
            self.folha(Vector((x, y, z + .76 * r)), d.normalized(), UP, r * .8, r * .17, rgb('#3f8a3c'), rgb('#8fd05e'), UP, .22)
        self.tubo([(x, y, z + .7 * r), (x + r * .08, y, z + 1.15 * r)], (r * .1, r * .08), '#4d8f3c', '#7fbf52', 3)

    def morango(self, c, r, d=(0, 0, -1), verde=0.0, n=7):
        """Morango pendurado; d = para onde aponta a ponta."""
        q = UP.rotation_difference(-Vector(d).normalized()).to_matrix().to_4x4()
        M = Matrix.Translation(Vector(c)) @ q
        a, b = mistura(rgb('#d3202f'), rgb('#cfe08a'), verde), mistura(rgb('#ff5a50'), rgb('#eef5c0'), verde)
        self.gira([(0, -1.25 * r, .95), (.5 * r, -.95 * r, .95), (.93 * r, -.15 * r), (.9 * r, .3 * r, 1.04), (.45 * r, .58 * r, 1.05), (0, .55 * r)], n, a, b, M=M, var=.03)
        if r > .03:
            for k in range(9 if n > 7 else 6):  # sementinhas
                h = (-.62, -.2, .2)[k % 3] * r
                w = {0: .74, 1: .93, 2: .94}[k % 3] * r
                g = math.tau * (k // 3 + (k % 3) * .37) / 3 + .3
                o = Vector((math.cos(g), math.sin(g), -.3)).normalized()
                t = Vector((-math.sin(g), math.cos(g), 0))
                p = Vector((w * math.cos(g), w * math.sin(g), h)) + o * r * .035
                self.add([M @ (p + t * r * .07), M @ (p + UP * r * .12), M @ (p - t * r * .07), M @ (p - UP * r * .1)], [(0, 1, 2, 3)], [rgb('#ffe38a')] * 4, [M.to_3x3() @ o] * 4)
        for i in range(5):
            g = math.tau * i / 5
            o = Vector((math.cos(g), math.sin(g), .1)).normalized()
            self.folha(M @ Vector((0, 0, .6 * r)), M.to_3x3() @ o, M.to_3x3() @ UP, r * .95, r * .25, rgb('#3f8a3c'), rgb('#a4dc6c'), (M.to_3x3() @ UP + UP).normalized(), .35)

    def trevo(self, base, p, e, c0='#357f3b', c1='#8fd05e'):
        """Folha de morango: cabinho e tres foliolos."""
        base, p = Vector(base), Vector(p)
        rad = Vector((p.x - base.x, p.y - base.y, 0)).normalized()
        self.tubo([base, (base + p) / 2 + UP * .02, p], (.008, .007, .006), '#6fae4c', '#a4dc6c', 3)
        for a in (-68, 0, 68):
            d = Matrix.Rotation(math.radians(a), 3, 'Z') @ rad
            self.folha2(p, d + UP * .22, UP, e, e * .46, c0, c1, .3)

    def elipse(self, c, r, cor_, n=16, an=8, gomos=0, fundo=.0, giro=0.0, M=None):
        """Fruta grande de casca rajada: normais exatas, cada gomo com a sua cor. cor_(i, v) -> cor linear."""
        C = Vector(c)
        for i in range(n):
            vs, cs, ns = [], [], []
            for j in range(an + 1):
                v = math.pi * j / an
                for k in (0, 1):
                    a = math.tau * (i + k) / n + giro
                    q = Vector((math.sin(v) * math.cos(a), math.sin(v) * math.sin(a), -math.cos(v)))
                    p, nn = Vector((q.x * r[0], q.y * r[1], q.z * r[2])), Vector((q.x / r[0], q.y / r[1], q.z / r[2])).normalized()
                    if M is not None:
                        p, nn = M.to_3x3() @ p, M.to_3x3() @ nn
                    vs.append(C + p)
                    ns.append(nn)
                    cs.append(cor_(i, j / an))
            fs = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(an)]
            fs[0], fs[-1] = (0, 3, 2), (2 * an - 2, 2 * an - 1, 2 * an)
            self.add(vs, fs, cs, ns)

    def rama(self, pts, r=.012, c0='#4d8f3c', c1='#9ad66e'):
        self.tubo(pts, [r] * (len(pts) - 1) + [r * .5], c0, c1, 4)

    def gavinha(self, p, giro, e=1.0):
        """Molinha verde."""
        g = math.radians(giro)
        d = Vector((math.cos(g), math.sin(g), .5))
        s = Vector((-math.sin(g), math.cos(g), 0))
        ps = [Vector(p) + (d * .011 * i + (s * math.cos(i * 1.25) + UP * math.sin(i * 1.25)) * .02) * e for i in range(9)]
        self.tubo(ps, [.0055 * e] * 9, '#6fae4c', '#c0ee7e', 3)

    def folha_lobada(self, base, p, e, c0='#2f7d42', c1='#86cc62', n=5):
        """Folha larga de abobora ou melancia: cabo e lobos em volta."""
        base, p = Vector(base), Vector(p)
        rad = Vector((p.x - base.x, p.y - base.y, 0))
        rad = rad.normalized() if rad.length > .01 else Vector((0, -1, 0))
        self.tubo([base, (base + p) / 2 + UP * .03, p], (.011, .009, .008), '#6fae4c', '#a4dc6c', 4)
        g0 = math.atan2(rad.y, rad.x)
        vs, cs = [p + UP * .012], [tom(rgb(c0), 1.1)]
        A, B = rgb(c0), rgb(c1)
        q = 2 * n
        for i in range(q + 1):
            a = g0 + math.radians(-155 + 310 * i / q)
            R_ = e * ((1.0 if i % 2 else .72) * (1.12 - .3 * abs(i / q - .5) * 2))
            d = Vector((math.cos(a), math.sin(a), 0))
            vs.append(p + d * R_ + UP * (e * (.16 if i % 2 == 0 else -.08) - .12 * R_) + rad * e * .12)
            cs.append(mistura(A, B, .95 if i % 2 else .6))
        fs = [(0, i, i + 1) for i in range(1, q + 1)]
        self.add(vs, fs, cs, [ZERO] * len(vs))
        self.add([v - UP * .003 for v in vs], [f[::-1] for f in fs], [tom(c, .75) for c in cs], [ZERO] * len(vs))

    def corola(self, p, cor='#ffb62e', cor2='#ffe06a', r=.06, eixo=(0, -.5, .85)):
        self.flor(p, eixo, 5, r, r * .5, cor, cor2, 32, -20, ('#e08a1c', '#ffd257'), r * .22, r * .3)


def planta(nome, k, f, semente=70):
    m = Horta(semente, .03)
    f(m)
    modelo(f'horta_{nome}_{k}' if k else f'item_{nome}', [m.obj()])


BET, BET2 = '#8d1f4f', '#d8487f'


def beterrabas():
    def folhas(m, z, n, comp, larg, sobe, g0=0):
        for i in range(n):
            m.folhona((.02 * math.cos(i * 2.4), .02 * math.sin(i * 2.4), z), g0 + 360 * i / n + (i % 3) * 9, comp * (1 - .12 * (i % 3)), larg, sobe + 9 * (i % 2), -72, '#2f7d3a', '#86cc5c', '#c2356c', 4, 1, .3)

    def raiz(m, z, r):
        m.gira([(r * .62, z - r * .8, .75), (r * .97, z - r * .25, .9), (r, z + r * .1), (r * .78, z + r * .52, 1.05), (r * .36, z + r * .78, 1.1), (r * .16, z + r * .9, .85)], 13, BET, BET2, tampa=False, var=0)
        for k, q in ((.965, .25), (.88, .42)):  # aneis da casca
            m.gira([(r * k + .001, z + r * q), (r * (k - .035) + .002, z + r * (q + .06))], 13, '#f07fa6', tampa=False, var=0)
    planta('beterraba', 1, lambda m: (m.cova(.13), folhas(m, .08, 4, .13, .035, 58, 20)))
    planta('beterraba', 2, lambda m: (m.cova(.16), folhas(m, .08, 7, .27, .06, 66)))
    planta('beterraba', 3, lambda m: (m.cova(.24, .1), raiz(m, .15, .145), folhas(m, .27, 9, .36, .08, 68, 12)))

    def item(m):
        m.gira([(0, -.0, .8), (.012, .02, .85), (.02, .05), (.085, .09, .9), (.125, .16), (.115, .215, 1.05), (.06, .255, 1.1), (.028, .268, .9)], 12, BET, BET2, tampa=False, var=0)
        folhas(m, .262, 5, .2, .05, 72, 20)
    planta('beterraba', 0, item)


def cenouras():
    C0, C1 = '#2f8a3c', '#9be05e'

    def tufo(m, z, n, comp, sobe, pares, e):
        for i in range(n):
            m.pena((.015 * math.cos(i * 2.4), .015 * math.sin(i * 2.4), z), 360 * i / n + 14 * (i % 2), comp * (1 - .1 * (i % 3)), sobe + 10 * (i % 2), -58, C0, C1, pares, e)
    planta('cenoura', 1, lambda m: (m.cova(.12), tufo(m, .08, 4, .13, 62, 2, .8)))
    planta('cenoura', 2, lambda m: (m.cova(.15), tufo(m, .08, 7, .27, 68, 3, 1)))

    def pronta(m):
        m.cova(.22, .1)
        m.gira([(.105, .04, .75), (.122, .1, .95), (.128, .16), (.112, .205, 1.05), (.06, .23, 1.08), (.03, .222, .8)], 13, '#f0761c', '#ffa53f', tampa=False, var=0)
        for z, r, a, b in ((.125, .1265, 200, 330), (.17, .1275, 20, 120), (.165, .1275, 255, 340)):  # risquinhos
            m.varre([(r * math.cos(math.radians(g)), r * math.sin(math.radians(g)), z) for g in (a, (a + b) / 2 - 20, (a + b) / 2 + 20, b)], ret(.004, .006, .001), '#d05e10', ref=(0, 0, 1), ch=0, var=0)
        tufo(m, .215, 9, .37, 70, 4, 1.15)
    planta('cenoura', 3, pronta)

    def item(m):
        M = girar((0, 0, .066), 0, 0, 28) @ girar((0, 0, 0), 0, 90, 0)   # deitada
        m.gira([(0, -.2, .9), (.022, -.17, .92), (.045, -.06), (.062, .06), (.066, .11, 1.04), (.045, .14, 1.05), (.02, .143, .85)], 11, '#f0761c', '#ffa53f', M=M @ girar((0, 0, 0), 180), tampa=False, var=0)
        for z, r in ((-.1, .0375), (-.02, .0515), (.06, .0632)):
            m.gira([(r + .0002, z - .0025), (r + .0012, z + .0025)], 11, '#dc6712', M=M @ girar((0, 0, 0), 180), tampa=False, var=0)
        u = (M @ girar((0, 0, 0), 180)).to_3x3() @ UP
        o = Vector((0, 0, .066)) + u * .135
        g = math.degrees(math.atan2(u.y, u.x))
        for a, b in ((-32, 25), (0, 48), (30, 22)):
            m.pena(o, g + a, .2, b, -34, C0, C1, 3, .85)
    planta('cenoura', 0, item)


def couves():
    C0, C1, N = '#2b7f6a', '#9ad7a0', '#e4f6d2'

    def rosa(m, z, aneis):
        for n, comp, larg, sobe, cu, c0, c1, g0 in aneis:
            for i in range(n):
                m.folhona((.012 * math.cos(math.tau * i / n), .012 * math.sin(math.tau * i / n), z), g0 + 360 * i / n, comp * (1 + .06 * (i % 2)), larg, sobe, cu, c0, c1, N, 4, 1, 0, -.35, lambda t: (.35, .8, 1.0, .82, .3)[round(t * 4)], larg * .13)
    planta('couve', 1, lambda m: (m.cova(.12), rosa(m, .08, ((4, .12, .05, 48, -35, C0, C1, 20),))))
    planta('couve', 2, lambda m: (m.cova(.16), rosa(m, .08, ((6, .23, .085, 32, -38, C0, C1, 0), (5, .17, .07, 62, -25, '#3f9a72', '#b4e6a4', 30)))))

    def cabeca(m, z, r):
        m.gira([(r * .55, z - r * .7, .8), (r * .98, z - r * .2, .92), (r * .95, z + r * .35), (r * .6, z + r * .78, 1.05), (0, z + r * .9, 1.08)], 11, '#8fd08a', '#eafac0', onda=lambda a, q: 1 + .04 * math.sin(5 * a), var=0)
        for g in (15, 135, 255):  # folhas que abracam
            a = math.radians(g)
            o = Vector((math.cos(a), math.sin(a), 0))
            t = Vector((-o.y, o.x, 0))
            S = lambda u, v: Vector((0, 0, z)) + (o * math.cos((u - .5) * 2.1) + t * math.sin((u - .5) * 2.1)) * r * 1.05 * math.cos((v * 1.25 - .3) * 1.02) + UP * r * 1.0 * math.sin((v * 1.25 - .3) * 1.02) + o * .008
            m.grade(S, 5, 4, '#5fb884', '#d4f2ae', lambda u, v: .92 + .16 * (abs(u - .5) < .12))
    planta('couve', 3, lambda m: (m.cova(.2), rosa(m, .07, ((7, .4, .15, 16, -30, C0, C1, 0), (6, .31, .13, 40, -40, '#3a9474', '#aee2a4', 26))), cabeca(m, .19, .145)))
    planta('couve', 0, lambda m: (cabeca(m, .125, .125), rosa(m, .03, ((5, .2, .1, 35, 20, C0, C1, 0),))))


def morangos():
    def moita(m, n, raio_, alto, e):
        for i in range(n):
            a = i * 2.39996
            q = raio_ * math.sqrt((i + .6) / n)
            m.trevo((.02 * math.cos(a), .02 * math.sin(a), .07), (q * math.cos(a), q * math.sin(a), alto * (1.05 - .55 * (q / raio_) ** 2) + .05), e * (1 - .1 * (i % 3)))
    planta('strawberry', 1, lambda m: (m.cova(.12), moita(m, 3, .08, .1, .065)))

    def meio(m):
        m.cova(.18)
        moita(m, 11, .24, .2, .115)
        for g, q, z in ((-100, .17, .25), (-40, .22, .21), (30, .15, .26), (150, .2, .23), (-155, .23, .2)):
            a = math.radians(g)
            p = Vector((q * math.cos(a), q * math.sin(a), z))
            m.flor(p, (math.cos(a) * .5, math.sin(a) * .5 - .2, .8), 5, .042, .025, '#f4f0e4', '#ffffff', 12, -18, ('#f2a52c', '#ffe06a'), .017, .014, ponta=.6)
    planta('strawberry', 2, meio)

    def pronta(m):
        m.cova(.2)
        moita(m, 11, .27, .25, .135)
        for i, (g, q, z, r) in enumerate(((-92, .31, .13, .07), (-42, .32, .15, .064), (-145, .32, .14, .066), (15, .33, .13, .062), (80, .31, .14, .064), (150, .32, .13, .064))):
            a = math.radians(g)
            o = Vector((math.cos(a), math.sin(a), 0))
            p = o * q + UP * z
            m.tubo([o * .12 + UP * .23, o * (q - .04) + UP * .26, p + UP * r * .5], (.006, .006, .006), '#6fae4c', '#a4dc6c', 3)
            m.morango(p, r, o * .35 - UP)
        for g, z in ((-70, .33), (110, .33)):
            a = math.radians(g)
            m.flor((.1 * math.cos(a), .1 * math.sin(a), z), (0, -.3, .9), 5, .04, .024, '#f4f0e4', '#ffffff', 12, -18, ('#f2a52c', '#ffe06a'), .016, .013, ponta=.6)
    planta('strawberry', 3, pronta)

    def item(m):
        m.morango((-.045, .02, .085), .068, (-.25, 0, -1), n=11)
        m.morango((.07, -.03, .066), .054, (.5, -.3, -1), n=11)
    planta('strawberry', 0, item)


def tomates():
    def ramo_(m, p, giro, e, c0='#2f7d3a', c1='#86cc5c'):
        """Folha composta de tomateiro."""
        g = math.radians(giro)
        d = Vector((math.cos(g), math.sin(g), .1)).normalized()
        s = UP.cross(d).normalized()
        p = Vector(p)
        q = p + d * e * .55 + UP * e * .08
        m.tubo([p, q], (.008, .005), '#5c9a45', '#8fd05e', 3)
        m.folha2(q, d - UP * .3, UP, e * .55, e * .2, c0, c1, .3)
        for k in (-1, 1):
            m.folha2(p.lerp(q, .75), s * k + d * .5 - UP * .12, UP, e * .46, e * .17, c0, c1, .3)

    def pe(m, h, n, e, estaca):
        m.cova(.15)
        m.varre([(0, .05, -.02), (.01, .05, estaca)], redondo(.018, 6), PAU, '#e6b980', esc=[1.1, .9])
        ps = [Vector((.035 * math.sin(t * 7), .02 - .03 * math.cos(t * 7), .06 + (h - .06) * t)) for t in [i / 5 for i in range(6)]]
        m.tubo(ps, (.017, .015, .014, .012, .01, .007), '#4d8f3c', '#8fd05e', 5)
        at = lambda t: ps[min(4, int(t * 5))].lerp(ps[min(5, int(t * 5) + 1)], t * 5 - min(4, int(t * 5)))
        for i in range(n):
            t = .22 + .78 * i / max(1, n - 1)
            ramo_(m, at(min(t, .999)), i * 137.5 + 30, e * (1.12 - .42 * t))
        for t in (.45, .8) if h > .3 else ():  # amarrilho
            z = at(t).z
            m.gira([(.03, z - .011, .85), (.036, z), (.03, z + .011)], 7, '#d9b679', '#f6e2b4', (.012, .035, 0), tampa=False)
        return at
    planta('tomate', 1, lambda m: pe(m, .2, 4, .13, .36))

    def meio(m):
        at = pe(m, .52, 10, .22, .66)
        for g, t in ((-80, .55), (-20, .75), (100, .65), (200, .8)):
            a = math.radians(g)
            m.flor(at(t) + Vector((math.cos(a), math.sin(a), .1)) * .08, (math.cos(a), math.sin(a) - .3, .2), 5, .04, .014, '#f2b01e', '#ffe35a', 10, -30, ('#e08a1c', '#ffd257'), .011, .02, ponta=.15)
    planta('tomate', 2, meio)

    def pronta(m):
        at = pe(m, .8, 10, .29, .92)
        for i, (g, z, q, r) in enumerate(((-95, .27, .15, .084), (-35, .44, .15, .076), (-150, .47, .15, .074), (25, .28, .16, .076), (110, .38, .15, .078), (-85, .64, .12, .062))):
            a = math.radians(g)
            p = Vector((q * math.cos(a), q * math.sin(a), z))
            t = at(min(.99, max(0, (z - .02) / .8)))
            m.tubo([t, p + UP * r * 1.35, p + UP * r * .9], (.007, .006, .006), '#4d8f3c', '#8fd05e', 3)
            m.tomate_(p, r, *(('#e8a02c', '#ffd35a') if i == 5 else ()))
    planta('tomate', 3, pronta)
    planta('tomate', 0, lambda m: (m.tomate_((-.045, .02, .075), .092, n=12), m.tomate_((.095, -.04, .055), .067, n=11)))


def milhos():
    C0, C1 = '#2f8038', '#a6dc5c'

    def folha_(m, base, g, comp, larg, sobe, cai, partes=5):
        m.arredonda_folha(base, g, comp, larg, sobe, cai, C0, C1, partes)

    def espiga(m, M, L, r, aberta=1):
        n = 12
        pf = ((.72, 0), (.98, .16), (1.03, .32), (1.0, .48), (.93, .63), (.79, .78), (.55, .91), (.22, .99))
        k0 = len(m.v)
        m.gira([(r * k, L * t) for k, t in pf], n, '#ffc52e', '#ffe262', M=M, onda=None, var=0)
        for q in range(k0, len(m.v)):  # graos: xadrez de claro e escuro
            i, j = (q - k0) % n, (q - k0) // n
            m.c[q] = tom(m.c[q], (1.06 if i % 2 else .78) * (1 if j % 2 else .93))
        for i in range(4 if aberta else 0):  # palha
            a = math.tau * i / 4 + .5
            o = Vector((math.cos(a), math.sin(a), 0))
            t = Vector((-o.y, o.x, 0))
            pts = [o * r * .5 - UP * L * .1, o * r * 1.2 + UP * L * .22, o * r * 1.55 + UP * L * .5, o * r * 2.1 + UP * L * .66]
            vs = [M @ (p + t * s * w * r) for p, w in zip(pts, (.6, 1.0, .75, .05)) for s in (-1, 1)]
            fs = [(2 * q, 2 * q + 1, 2 * q + 3, 2 * q + 2) for q in range(3)]
            cs = [rgb(c) for c in ('#6fae4c', '#8fc85a', '#b9e07e', '#e2f0b0') for _ in (0, 1)]
            m.add(vs, fs, cs, [ZERO] * 8)
            m.add(vs, [f[::-1] for f in fs], [tom(c, .85) for c in cs], [ZERO] * 8)

    def pe(m, h, n, comp, larg, r=.024):
        m.cova(.16)
        m.tubo([(0, 0, .04), (.01, 0, h * .4), (-.005, 0, h * .75), (0, 0, h)], (r * 1.25, r, r * .8, r * .5), '#5c9a45', '#b4d96c', 7)
        for i in range(n):
            t = .1 + .78 * i / max(1, n - 1)
            folha_(m, (0, 0, h * t), 180 * (i % 2) + 32 * (i // 2) - 18, comp * (1 - .28 * abs(t - .45)), larg, 66, -118)
    planta('milho', 1, lambda m: (m.cova(.12), [folha_(m, (0, 0, .07), g, c, .026, 72, -75, 4) for g, c in ((-30, .17), (140, .18), (60, .12), (250, .12))]))
    planta('milho', 2, lambda m: (pe(m, .56, 7, .36, .042), folha_(m, (0, 0, .52), 80, .22, .03, 82, -50)))

    def pronta(m):
        pe(m, 1.02, 9, .5, .05, .03)
        for i in range(7):  # pendao
            a = math.tau * i / 6
            q = 0 if i == 6 else 1
            b = Vector((0, 0, 1.0))
            f = b + Vector((.09 * q * math.cos(a), .09 * q * math.sin(a), .16 - .03 * q))
            m.tubo([b, (b + f) / 2 + UP * .03 * q, f], (.007, .011, .004), '#d9a441', '#ffe49a', 4)
        for g, z, L in ((-62, .4, .3), (150, .5, .28)):
            a = math.radians(g)
            M = girar((.035 * math.cos(a), .035 * math.sin(a), z)) @ Matrix.Rotation(math.radians(33), 4, Vector((-math.sin(a), math.cos(a), 0)))
            espiga(m, M, L, .062)
    planta('milho', 3, pronta)
    planta('milho', 0, lambda m: espiga(m, girar((-.15, .06, .066), 0, 0, -22) @ girar((0, 0, 0), 0, 84, 0), .29, .06))


def melancias():
    A, B, C = rgb('#1f6b3a'), rgb('#4fae4a'), rgb('#b8e07a')

    def fruta_(m, c, r, giro=0, ry=78):
        cor = lambda i, v: tom((A, B, C, B)[i % 4], .8 + .3 * v)
        m.elipse(c, (r * .92, r * .92, r * 1.15), cor, 24 if r > .12 else 16, 8 if r > .12 else 6, M=girar((0, 0, 0), 0, ry, giro))

    def ramas(m, pts, e):
        for g, q, z in pts:
            a = math.radians(g)
            b = Vector((q * .45 * math.cos(a + .3), q * .45 * math.sin(a + .3), .07))
            m.folha_lobada(b, (q * math.cos(a), q * math.sin(a), z), e, '#2f7f4c', '#8ccf74', 5)
    planta('watermelon', 1, lambda m: (m.cova(.12), ramas(m, ((-60, .07, .15), (130, .07, .16)), .075), m.folha2((0, 0, .08), (.3, -.2, 1), (1, 0, .2), .08, .025, '#4f9a42', '#c0ee7e')))

    def cipos(m, q=1.0):
        for a, b in ((-35, .36), (75, .32), (200, .36)):
            g = math.radians(a)
            m.rama([Vector((0, 0, .08)), Vector((b * .5 * q * math.cos(g), b * .5 * q * math.sin(g), .1)), Vector((b * q * math.cos(g + .5), b * q * math.sin(g + .5), .05))])

    def meio(m):
        m.cova(.16)
        cipos(m)
        ramas(m, ((-85, .2, .2), (-20, .3, .17), (45, .22, .22), (110, .3, .17), (170, .24, .2), (235, .32, .16)), .115)
        m.corola((.12, -.17, .2), '#ffc42e', '#fff08a', .045)
        m.corola((-.2, .08, .24), '#ffc42e', '#fff08a', .04)
        m.gavinha((.32, .1, .08), 40)
    planta('watermelon', 2, meio)

    def pronta(m):
        m.cova(.2, .08)
        cipos(m, 1.15)
        fruta_(m, (.02, -.06, .235), .225, 12)
        fruta_(m, (-.29, .24, .12), .1, 70)
        ramas(m, ((25, .37, .17), (75, .33, .27), (125, .24, .36), (172, .4, .15), (222, .42, .12), (-32, .43, .11)), .13)
        m.rama([(.24, .0, .24), (.3, .08, .2), (.3, .18, .1)], .014)
        m.gavinha((-.12, -.35, .06), 230, 1.2)
        m.gavinha((.36, -.12, .1), -20, 1.1)
    planta('watermelon', 3, pronta)

    def item(m):
        fruta_(m, (0, 0, .15), .15, 20)
        m.rama([(.155, .056, .16), (.185, .06, .175), (.2, .05, .2)], .009)
    planta('watermelon', 0, item)


def aboboras():
    L0, L1 = '#2c7a3a', '#83c856'

    def fruta_(m, c, r, h, cor='#e8701a', top='#ffa23c', n=27):
        x, y, z = c
        gomo_ = lambda a, q: 1 - .1 * (1 - abs(math.sin(a * 9 / 2))) ** 1.6
        k0 = len(m.v)
        m.gira([(r * .5, 0, .7), (r * .86, h * .12, .82), (r, h * .4), (r * .97, h * .62, 1.03), (r * .76, h * .86, 1.06), (r * .4, h * .98, 1.0), (r * .14, h * .9, .8)], n, cor, top, c, onda=gomo_, var=0, giro=0)
        for i in range(k0, len(m.v)):  # sulcos mais escuros
            p = m.v[i]
            a = math.atan2(p[1] - y, p[0] - x)
            m.c[i] = tom(m.c[i], .8 + .2 * min(1, abs(math.sin(a * 9 / 2)) * 1.6))
        m.varre([(x, y, z + h * .88), (x + r * .03, y, z + h * 1.1), (x + r * .16, y - r * .05, z + h * 1.28), (x + r * .3, y - r * .08, z + h * 1.32)], [(q * (1.25 if i % 2 else .9), w * (1.25 if i % 2 else .9)) for i, (q, w) in enumerate(redondo(r * .1, 8))], '#5a8a3a', '#b4cf6a', ref=(0, 1, 0), esc=[1.6, 1, .85, 1.0], ch=0)

    def ramas(m, pts, e):
        for g, q, z in pts:
            a = math.radians(g)
            m.folha_lobada((q * .4 * math.cos(a + .3), q * .4 * math.sin(a + .3), .07), (q * math.cos(a), q * math.sin(a), z), e, L0, L1, 4)
    planta('abobora', 1, lambda m: (m.cova(.13), ramas(m, ((-70, .08, .15), (110, .08, .16)), .095), m.folha2((0, 0, .08), (.2, -.3, 1), (1, 0, .2), .1, .035, '#5fae45', '#c0ee7e')))

    def meio(m):
        m.cova(.17)
        for a, b in ((-30, .34), (100, .34), (215, .36)):
            g = math.radians(a)
            m.rama([Vector((0, 0, .08)), Vector((b * .5 * math.cos(g), b * .5 * math.sin(g), .1)), Vector((b * math.cos(g + .5), b * math.sin(g + .5), .05))], .015)
        ramas(m, ((-90, .22, .22), (-25, .31, .19), (50, .24, .27), (115, .31, .19), (180, .26, .24), (232, .33, .17)), .145)
        m.corola((.1, -.12, .3), '#ff9d1c', '#ffd34a', .085)
        m.corola((-.14, .14, .32), '#ff9d1c', '#ffd34a', .07)
        m.gavinha((.32, .12, .08), 30, 1.2)
    planta('abobora', 2, meio)

    def pronta(m):
        m.cova(.24, .07)
        for a, b in ((20, .44), (160, .44), (262, .4)):
            g = math.radians(a)
            m.rama([Vector((.0, .1, .07)), Vector((b * .75 * math.cos(g), b * .75 * math.sin(g), .1)), Vector((b * math.cos(g + .35), b * math.sin(g + .35), .06))], .015)
        fruta_(m, (0, -.04, .05), .3, .37)
        ramas(m, ((18, .4, .2), (65, .38, .33), (115, .38, .35), (165, .41, .21), (215, .43, .13), (-38, .44, .12)), .15)
        m.corola((.3, .24, .4), '#ff9d1c', '#ffd34a', .075)
        m.gavinha((-.12, -.36, .06), 240, 1.3)
        m.gavinha((.2, -.08, .44), 10, 1.2)
    planta('abobora', 3, pronta)
    planta('abobora', 0, lambda m: fruta_(m, (0, 0, 0), .17, .21, n=18))


HORTA = {'beterraba': beterrabas, 'cenoura': cenouras, 'couve': couves, 'strawberry': morangos, 'tomate': tomates, 'milho': milhos, 'watermelon': melancias, 'abobora': aboboras}
FAZ = {'vidrinho': vidrinho, 'cadeado': cadeado, **HORTA, 'banquinho': banquinho, 'mesa_quebrada': mesa_quebrada, 'estante_caida': estante_caida, 'cadeira_quebrada': cadeira_quebrada, 'quadro_torto': quadro_torto, 'papeis': papeis,
       'balde_goteira': balde_goteira, 'tabuas_soltas': tabuas_soltas, 'cortina_rasgada': cortina_rasgada, 'vaso_tombado': vaso_tombado,
       'bancada': bancada, 'cama_folhas': cama_folhas, 'axe': machadinho, 'pick': picareta, 'toco': toco, 'toco_broto': toco_broto, 'tronco': tronco_item, 'galho': galho, 'pedrinha': pedrinha, 'rocha_lascas': rocha_lascas}


if __name__ == '__main__':
    reset()
    so = os.environ.get('SO')
    if so:
        lib.OUT = os.environ['SAIDA']
    for f in (so.split(',') if so else FAZ):
        FAZ[f]()
    export('oficina')
