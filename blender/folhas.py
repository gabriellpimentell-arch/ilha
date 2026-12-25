"""Folhagem, petalas e caules com folhas de verdade (cada folha e' uma malhinha dobrada).
As normais sao as do VOLUME (copa, moita), nao as de cada folha: a luz corre macia pela copa.
Elas viajam no atributo NALVO e lib.suaviza() as aplica no fim.
"""
from lib import *
import random

NALVO = 'nalvo'
UP = Vector((0, 0, 1))


def mistura(a, b, t):
    t = max(0, min(1, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def tom(c, k):
    return (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1.0)


class Malha:
    """Junta milhares de pecinhas numa malha so', com cor e normal por vertice."""

    def __init__(self, semente=1):
        self.v, self.f, self.c, self.n = [], [], [], []
        self.r = random.Random(semente)

    def add(self, verts, faces, cores, normais):
        k = len(self.v)
        self.v += [tuple(p) for p in verts]
        self.f += [tuple(k + i for i in f) for f in faces]
        self.c += cores
        self.n += [tuple(p) for p in normais]

    def obj(self):
        o = poly('#ffffff', self.v, self.f, smooth=True)
        o.data.color_attributes['Col'].data.foreach_set('color', [x for c in self.c for x in c])
        o.data.attributes.new(NALVO, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [x for n in self.n for x in n])
        return o

    def fita(self, eixo, larguras, lado, cores, normal, vinco=0.0):
        """Tira de quads ao longo de `eixo` (pontos). lado = vetor da largura; vinco afunda o meio (3 pontos por linha)."""
        vs, cs, fs = [], [], []
        m = 3 if vinco else 2
        for p, w, c in zip(eixo, larguras, cores):
            linha = [p - lado * w, p + lado * w] if m == 2 else [p - lado * w, p - normal * vinco * w, p + lado * w]
            vs += linha
            cs += [c] * m if m == 2 else [c, tom(c, .86), c]
        for i in range(len(eixo) - 1):
            for j in range(m - 1):
                a = i * m + j
                fs.append((a, a + 1, a + m + 1, a + m))
        self.add(vs, fs, cs, [normal] * len(vs))

    def folha(self, base, d, nor, comp, larg, c0, c1, luz, cai=.25):
        """Folha redonda (4 triangulos) que sai de `base` na direcao d; nor = face de cima; luz = normal final."""
        s = d.cross(nor).normalized()
        p = lambda t, w: base + d * comp * t - nor * comp * cai * t * t + s * larg * w
        vs = [p(0, 0), p(.32, .84), p(.32, -.84), p(.72, .8), p(.72, -.8), p(1, 0)]
        m = mistura(c0, c1, .55)
        self.add(vs, [(0, 1, 2), (1, 3, 4, 2), (3, 5, 4)], [c0, m, m, c1, c1, c1], [luz] * 6)

    def copa(self, lobos, n, comp, larg, cores, centro=None, abre=.5, fundo=-.8):
        """Cobre os lobos [(x,y,z, rx,ry,rz)] com ~n folhas. cores = (sombra, meio, luz)."""
        r = self.r
        L = [(Vector(l[:3]), Vector(l[3:])) for l in lobos]
        lo, hi = min(c.z - q.z for c, q in L), max(c.z + q.z for c, q in L)
        cm = Vector(centro) if centro else sum((c for c, _ in L), Vector()) / len(L)
        area = [(q.x * q.y + q.x * q.z + q.y * q.z) for _, q in L]
        cor = [rgb(c) for c in cores]
        dentro = lambda p, k: any(j != k and sum(((p - c)[a] / q[a]) ** 2 for a in range(3)) < .78 for j, (c, q) in enumerate(L))
        for k, (c, q) in enumerate(L):
            m = round(n * area[k] / sum(area) * 1.5)
            for i in range(m):
                z = 1 - 2 * (i + .5) / m
                if z < fundo:
                    continue
                a, h = i * 2.39996 + r.uniform(-.25, .25), math.sqrt(1 - z * z)
                u = Vector((h * math.cos(a), h * math.sin(a), z))
                p = c + Vector((u.x * q.x, u.y * q.y, u.z * q.z)) * r.uniform(.94, 1.05)
                if dentro(p, k):
                    continue
                out = Vector((u.x / q.x, u.y / q.y, u.z / q.z)).normalized()
                t = -UP - out * (-UP).dot(out)
                if t.length < .15:
                    t = Vector((math.cos(a * 3), math.sin(a * 3), 0))
                t = Matrix.Rotation(r.uniform(-.9, .9), 3, out) @ t.normalized()
                d = (t + out * abre * r.uniform(.6, 1.5)).normalized()
                nor = (out - d * out.dot(d)).normalized()
                e = r.uniform(.8, 1.2)
                alt = .72 * (u.z + 1) / 2 + .28 * (p.z - lo) / (hi - lo) + r.uniform(-.13, .13)
                base = mistura(cor[0], cor[1], alt * 2) if alt < .5 else mistura(cor[1], cor[2], alt * 2 - 1)
                luz = (out * .95 + (p - cm).normalized() * .25 + UP * .15 + nor * .15).normalized()
                self.folha(p - d * comp * .4 * e, d, nor, comp * e, larg * e, tom(base, .74), tom(base, 1.06), luz)
        return self

    def petala(self, centro, eixo, radial, comp, larg, c0, c1, abre, curva, luz=.35, ponta=.4):
        """Petala arredondada (6 triangulos). abre: graus acima do plano da flor; curva: graus que ela dobra ate' a ponta."""
        s = eixo.cross(radial)
        p, ps, passos = Vector(centro), [], (0, .4, .35, .25)
        for i, k in enumerate(passos):
            g = math.radians(abre + curva * i / 3)
            p = p + (radial * math.cos(g) + eixo * math.sin(g)) * comp * k
            ps.append(p)
        vs = [q for p, w in zip(ps, (.28, .85, 1, ponta)) for q in (p - s * larg * w, p + s * larg * w)]
        cs = [c for t in (0, .45, .85, 1) for c in [mistura(c0, c1, t)] * 2]
        nn = (eixo + radial * luz).normalized()
        self.add(vs, [(i, i + 2, i + 3, i + 1) for i in (0, 2, 4)], cs, [nn] * 8)

    def botao(self, centro, eixo, r, alto, c0, c1, n=8):
        """Miolo em cupula."""
        a = eixo.orthogonal().normalized()
        b = eixo.cross(a)
        vs, cs, ns = [], [], []
        for k, h, c in ((1, 0, c0), (.75, .65, mistura(c0, c1, .6))):
            for i in range(n):
                g = math.tau * i / n
                d = a * math.cos(g) + b * math.sin(g)
                vs.append(centro + d * r * k + eixo * alto * h)
                cs.append(c)
                ns.append((d * k + eixo * (h + .3)).normalized())
        vs.append(centro + eixo * alto)
        cs.append(c1)
        ns.append(eixo)
        fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
        self.add(vs, fs, cs, ns)

    def flor(self, centro, eixo, n, comp, larg, c0, c1, abre=15, curva=-25, miolo=None, rm=.03, alto=.025, giro=0.0, camadas=1, ponta=.4):
        """Flor inteira. miolo = (cor de baixo, cor de cima)."""
        centro, eixo = Vector(centro), Vector(eixo).normalized()
        a = eixo.orthogonal().normalized()
        b = eixo.cross(a)
        c0, c1 = rgb(c0), rgb(c1)
        for k in range(camadas):
            for i in range(n):
                g = math.tau * (i + .5 * k) / n + giro
                e = (1 - .22 * k) * self.r.uniform(.93, 1.07)
                self.petala(centro + eixo * .006 * k, eixo, a * math.cos(g) + b * math.sin(g), comp * e, larg * e,
                            c0, tom(c1, self.r.uniform(.94, 1.04)), abre + 16 * k + self.r.uniform(-5, 5), curva, ponta=ponta)
        if miolo:
            self.botao(centro, eixo, rm, alto, rgb(miolo[0]), rgb(miolo[1]))

    def tubo(self, pts, raios, c0, c1, n=5):
        """Caule ou galho por pontos."""
        pts = [Vector(p) for p in pts]
        vs, cs, ns, fs = [], [], [], []
        c0, c1 = rgb(c0), rgb(c1)
        for i, (p, r) in enumerate(zip(pts, raios)):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized()
            b = d.cross(a)
            for k in range(n):
                g = math.tau * k / n
                u = a * math.cos(g) + b * math.sin(g)
                vs.append(p + u * r)
                ns.append(u)
                cs.append(mistura(c0, c1, i / (len(pts) - 1)))
        for i in range(len(pts) - 1):
            for k in range(n):
                j = (k + 1) % n
                fs.append((i * n + k, i * n + j, i * n + n + j, i * n + n + k))
        self.add(vs, fs, cs, ns)

    def caule(self, x, y, h, dx=0.0, dy=0.0, r=.011, c0='#4c8f3f', c1='#79bd52'):
        """Haste curva a partir do chao; devolve (ponta, direcao)."""
        ps = [Vector((x + dx * t * t, y + dy * t * t, h * t)) for t in (0, .35, .7, 1)]
        self.tubo(ps, (r * 1.2, r, r, r * .85), c0, c1, 5)
        return ps[-1], (ps[-1] - ps[-2]).normalized()

    def lamina(self, base, giro, comp, larg, sobe=70, curva=-75, c0='#3f8a3c', c1='#8fd05e', partes=5, meio=.4):
        """Folha comprida arqueada com vinco no meio."""
        g = math.radians(giro)
        rad = Vector((math.cos(g), math.sin(g), 0))
        s = UP.cross(rad)
        p, ps, ws, cs = Vector(base), [], [], []
        a, b = rgb(c0), rgb(c1)
        for i in range(partes + 1):
            t = i / partes
            if i:
                e = math.radians(sobe + curva * (t - .5 / partes))
                p = p + (rad * math.cos(e) + UP * math.sin(e)) * comp / partes
            ps.append(p)
            ws.append(larg * (.35 + .65 * min(1, t / meio) if t < meio else max(0, 1 - ((t - meio) / (1 - meio)) ** 1.8)))
            cs.append(mistura(a, b, t))
        self.fita(ps, ws, -s, cs, (UP * .9 + rad * .35).normalized(), .35)


def miolos(lobos, sombra, meio, k=.9, sub=3):
    """Volume escuro por dentro da folhagem: nao se ve o outro lado."""
    return [ico(sombra, tuple(k * r for r in l[3:]), l[:3], sub=sub, smooth=True, top=meio) for l in lobos]
