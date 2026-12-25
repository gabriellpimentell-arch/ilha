"""Telhas, pedras, tijolos e rochas feitos um a um. Usa a Malha de folhas.py (cor por vertice);
normal zero = lib.suaviza() calcula a normal da face."""
from folhas import *
from mathutils import noise

ZERO = (0, 0, 0)
PEDRAS = ('#b7b1a5', '#cbc5b7', '#a8a398', '#d8d1c2', '#bfb6a4')
TIJOLOS = ('#c9785c', '#d98c6c', '#bd6b52', '#e09d7c')


# ---------- telhas ----------
TELHA = [(-.485, 1.3), (-.485, .34), (-.4, .13), (-.22, .02), (0, 0), (.22, .02), (.4, .13), (.485, .34), (.485, 1.3)]


def escamas(m, S, fiadas, faixa_u, larg, cor, cor2, ciclo=False, alto=.05):
    """Telhas arredondadas sobre a superficie S(u, v) -> (ponto, normal). fiadas: limites em v, do beiral a' cumeeira.
    faixa_u(v) -> (u0, u1). ciclo: a fiada da' a volta e fecha."""
    a, b = rgb(cor), rgb(cor2)
    for k, (v0, v1) in enumerate(zip(fiadas, fiadas[1:])):
        u0, u1 = faixa_u(v0)
        n = max(3, round((u1 - u0) / larg))
        w = (u1 - u0) / n
        for i in range(n + (0 if ciclo or k % 2 == 0 else 1)):
            uc = u0 + w * (i + (.5 if k % 2 == 0 else (1 if ciclo else 0)))
            base = tom(mistura(a, b, m.r.uniform(0, 1)), m.r.uniform(.93, 1.06))
            topo, borda = [], []
            for x, y in TELHA:
                u = uc + x * w
                if not ciclo:
                    u = max(u0, min(u1, u))
                p, nn = S(u, v0 + (v1 - v0) * y)
                topo.append(p + nn * alto * (1.12 - .8 * y))
                borda.append(p + nn * alto * (.1 - .3 * y))
            e = m.r.uniform(-.004, .006)
            topo = [p + S(uc, v0)[1] * e for p in topo]
            c = [tom(base, .7 if y > 1 else 1.05 if y < .2 else 1) for _, y in TELHA]
            cara = tuple(range(9))
            nf = (topo[6] - topo[2]).cross(topo[0] - topo[4])
            vira = nf.dot(S(uc, v0)[1]) < 0
            m.add(topo, [cara[::-1] if vira else cara], c, [ZERO] * 9)
            vs = [q for j in range(9) for q in (topo[j], borda[j])]
            fs = [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(1, 7)]  # as beiradas de cima ficam sob a fiada seguinte
            m.add(vs, [f[::-1] if vira else f for f in fs], [tom(base, .74 if j % 2 else .9) for j in range(18)], [ZERO] * 18)


def corta(total, passo):
    n = max(2, round(total / passo))
    return [total * i / n for i in range(n + 1)]


def agua(fora, lado=1):
    """Superficie de uma agua do telhado: u = y, v = distancia desde o beiral sobre o perfil [(x,z)...]. -> (S, comprimento)"""
    ps = [Vector((x * lado, 0, z)) for x, z in fora]
    ds = [(b - a).length for a, b in zip(ps, ps[1:])]
    ns = [Vector(((b - a).z * lado, 0, -(b - a).x * lado)).normalized() for a, b in zip(ps, ps[1:])]

    def S(u, v):
        i, s = 0, v
        while i < len(ds) - 1 and s > ds[i]:
            s -= ds[i]
            i += 1
        t = s / ds[i]
        viz = ns[min(i + 1, len(ns) - 1)] if t > .5 else ns[max(i - 1, 0)]
        n = ns[i].lerp(viz, abs(t - .5) if 0 <= t <= 1 else 0).normalized()
        return ps[i] + (ps[i + 1] - ps[i]) * min(t, 1.02) + Vector((0, u, 0)), n
    return S, sum(ds)


def saia(aneis, loc):
    """Superficie de um loft de cantos redondos: u = 0..1 da volta, v = altura inclinada. -> (S, comprimento, perimetro(v))"""
    ds = [math.hypot(b[3] - a[3], (a[0] - b[0] + a[1] - b[1]) / 2) for a, b in zip(aneis, aneis[1:])]

    def anel(v):
        i, s = 0, v
        while i < len(ds) - 1 and s > ds[i]:
            s -= ds[i]
            i += 1
        t = min(1, s / ds[i])
        return [p + (q - p) * t for p, q in zip(aneis[i], aneis[i + 1])]

    def P(u, v):
        hx, hy, r, z = anel(v)
        r = min(r, hx, hy)
        a, b, arco = 2 * (hx - r), 2 * (hy - r), math.pi / 2 * r
        d = (u % 1) * (2 * a + 2 * b + 4 * arco)
        # comeca no meio da frente (-Y) e anda para +X
        for ox, oy, dx, dy, comp, reto in (
                (0, -hy, 1, 0, a / 2, 1), (hx - r, -hy + r, -90, 0, arco, 0), (hx, -hy + r, 0, 1, b, 1), (hx - r, hy - r, 0, 0, arco, 0),
                (hx - r, hy, -1, 0, a, 1), (-hx + r, hy - r, 90, 0, arco, 0), (-hx, hy - r, 0, -1, b, 1), (-hx + r, -hy + r, 180, 0, arco, 0),
                (-hx + r, -hy, 1, 0, a / 2 + 1, 1)):
            if d <= comp:
                break
            d -= comp
        if reto:
            x, y = ox + dx * d, oy + dy * d
        else:
            g = math.radians(dx) + d / r
            x, y = ox + r * math.cos(g), oy + r * math.sin(g)
        return Vector((x + loc[0], y + loc[1], z + loc[2]))

    def S(u, v):
        p = P(u, v)
        n = (P(u + .004, v) - P(u - .004, v)).cross(P(u, v + .02) - P(u, max(0, v - .02)))
        return p, n.normalized() if n.length > 1e-9 else UP

    def volta(v):
        hx, hy, r, _ = anel(v)
        r = min(r, hx, hy)
        return 4 * (hx + hy - 2 * r) + math.tau * r
    return S, sum(ds), volta


def telhas_saia(m, aneis, loc, cor, cor2, larg=.36, passo=.3):
    S, comp, volta = saia(aneis, loc)
    fi = corta(comp, passo)
    for a, b in zip(fi, fi[1:]):  # cada fiada tem o seu numero de telhas
        k = fi.index(a)
        n = max(5, round(volta(a) / larg))
        escamas(m, lambda u, v: S(u + (.5 / n if k % 2 else 0), v), [a, b], lambda v: (0, 1), 1 / n, cor, cor2, True)


def cumeeira(m, x, z, y0, y1, r, cor, cor2):
    """Telhas de meia cana encaixadas ao longo de Y."""
    a, b = rgb(cor), rgb(cor2)
    n = max(3, round((y1 - y0) / .36))
    p = (y1 - y0) / n
    for i in range(n):
        c = mistura(a, b, m.r.uniform(0, 1))
        vs, cs = [], []
        for y, k in ((y0 + i * p, 1.0), (y0 + i * p + .05, 1.1), (y0 + (i + 1.12) * p, .9)):
            for j in range(9):
                g = math.pi * (-.08 + 1.16 * j / 8)
                vs.append(Vector((x + r * k * math.cos(g), min(y, y1), z + r * k * math.sin(g) * .9)))
                cs.append(tom(c, .82 + .3 * math.sin(max(0, math.pi * j / 8))))
        fs = [(q * 9 + j, q * 9 + j + 1, q * 9 + j + 10, q * 9 + j + 9) for q in (0, 1) for j in range(8)]
        m.add(vs, [f[::-1] for f in fs] + [tuple(range(9))], cs, [ZERO] * len(vs))


# ---------- pedras e tijolos ----------
def almofada(m, c, r, u, o, w, h, d, cor, canto=.3, lados8=True, raso=False):
    """Bloco de face abaulada: c = centro na parede, r/u/o = direita, cima e para fora. raso: sem o degrau da borda (quase metade dos triangulos)."""
    k = canto * min(w, h)
    if lados8:
        q = [(w / 2, -h / 2 + k), (w / 2, h / 2 - k), (w / 2 - k, h / 2), (-w / 2 + k, h / 2),
             (-w / 2, h / 2 - k), (-w / 2, -h / 2 + k), (-w / 2 + k, -h / 2), (w / 2 - k, -h / 2)]
    else:
        q = [(w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2)]
    n, f = len(q), .16 * min(w, h)
    c, r, u, o = Vector(c), Vector(r), Vector(u), Vector(o)
    base = rgb(cor) if isinstance(cor, str) else cor
    vs, cs = [], []
    aneis = ((0, 0, .74), (d, f, 1.03)) if raso else ((0, 0, .72), (d * .6, 0, .9), (d, f, 1.04))
    for fora, kx, t in aneis:
        for x, y in q:
            vs.append(c + r * x * (1 - 2 * kx / w) + u * y * (1 - 2 * kx / h) + o * fora)
            cs.append(tom(base, t * (1 + .1 * y / h)))
    fs = [(k * n + i, k * n + (i + 1) % n, k * n + n + (i + 1) % n, k * n + n + i) for k in range(len(aneis) - 1) for i in range(n)]
    fs.append(tuple(range(len(vs) - n, len(vs))))
    if r.cross(u).dot(o) < 0:
        fs = [g[::-1] for g in fs]
    m.add(vs, fs, cs, [ZERO] * len(vs))


def fiada_pedras(m, a, b, z, h, d=.075, comp=.3, cores=PEDRAS, raso=False):
    """Pedras lado a lado de a ate' b (xy); o lado de fora fica 'a direita de quem anda."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    t = b - a
    L = t.length
    if L < .06:
        return
    t.normalize()
    o = Vector((t.y, -t.x, 0))
    n = max(1, round(L / comp))
    ws = [m.r.uniform(.72, 1.28) for _ in range(n)]
    s = 0
    for w in ws:
        w *= L / sum(ws)
        hh = h * m.r.uniform(.84, 1.1)
        almofada(m, a + t * (s + w / 2) + UP * (z + hh / 2), t, UP, o, w * .97, hh, d * m.r.uniform(.8, 1.2), tom(rgb(m.r.choice(cores)), m.r.uniform(.94, 1.05)), raso=raso)
        s += w


def tijolos(m, c, r, o, w=.19, h=.082, linhas=(2, 3, 3, 2), cores=TIJOLOS):
    """Mancha de tijolos onde o reboco caiu. c = centro."""
    c, r, o = Vector(c), Vector(r), Vector(o)
    for i, n in enumerate(linhas):
        for j in range(n):
            x = (j - (n - 1) / 2 + (.25 if i % 2 else -.25) * (n == linhas[max(0, i - 1)])) * w * 1.1
            almofada(m, c + r * x + UP * (i - (len(linhas) - 1) / 2) * h * 1.14, r, UP, o, w, h, .028, tom(rgb(m.r.choice(cores)), m.r.uniform(.94, 1.06)), .2)


def pilha(m, x, y, z0, z1, w, cores=TIJOLOS, h=.115):
    """Chamine' de tijolos aparentes nos quatro lados."""
    n = max(2, round((z1 - z0) / h))
    h = (z1 - z0) / n
    for o in (Vector((0, -1, 0)), Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((-1, 0, 0))):
        r = Vector((-o.y, o.x, 0))
        for i in range(n):
            for a, b in (((-.5, .06), (.06, .5)) if i % 2 else ((-.5, -.2), (-.2, .28), (.28, .5))):
                almofada(m, Vector((x, y, z0 + h * (i + .5))) + o * w / 2 + r * w * (a + b) / 2, r, UP, o, w * (b - a) * .95, h * .92, .025,
                         tom(rgb(m.r.choice(cores)), m.r.uniform(.94, 1.06)), lados8=False, raso=True)


# ---------- rochas ----------
def rocha(m, loc, raio, cortes, musgo=.5, cor=('#7f8587', '#adb3b1', '#dcdfd8'), sub=4):
    """Rocha talhada: bola cortada por planos sorteados, com quinas gastas, veios e musgo por cima."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    o = bpy.context.object
    r = m.r
    planos = []
    for i in range(cortes):
        z = 1 - 1.5 * (i + .5) / cortes
        a = i * 2.39996 + r.uniform(-.5, .5)
        k = math.sqrt(1 - z * z)
        planos.append((Vector((k * math.cos(a), k * math.sin(a), z)), r.uniform(.68, .9)))
    semente = Vector((r.uniform(0, 50), r.uniform(0, 50), 0))
    c0, c1, c2 = (rgb(c) for c in cor)
    vs, bordas = [], []
    for v in o.data.vertices:
        d = v.co.normalized()
        # minimo suave das distancias aos planos: quina arredondada
        ts = [h / max(d.dot(n), 1e-3) for n, h in planos if d.dot(n) > .15] + [1.08]
        q = 30
        k = -math.log(sum(math.exp(-q * t) for t in ts)) / q
        bordas.append(min(1, max(0, (min(ts) - k) * q / .75)))  # 1 = quina
        k *= 1 + .03 * noise.noise(d * 3.2 + semente)
        p = Vector((d.x * raio[0], d.y * raio[1], d.z * raio[2])) * k
        vs.append(p)
    fs = [tuple(p.vertices) for p in o.data.polygons]
    ns = [Vector() for _ in vs]
    for f in fs:
        n = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]])
        for i in f:
            ns[i] += n
    verdes, cs, zs = [], [], [p.z + loc[2] for p in vs]
    hi = max(zs)
    for i, p in enumerate(vs):
        n = ns[i].normalized()
        t = .5 * max(0, zs[i]) / hi + .5 * max(0, n.z) + .05 * noise.noise(p * 4 + semente)
        c = mistura(c0, c1, t * 2) if t < .5 else mistura(c1, c2, t * 2 - 1)
        c = mistura(c, c2, .5 * bordas[i])
        g = n.z * .9 + .55 * noise.noise(p * 5 + semente) + .25 * p.z / raio[2]
        lim = 1.18 - .5 * musgo
        if musgo and g > lim:
            e = min(1, (g - lim) / .06)
            c = mistura(c, rgb('#6fae4c'), e)
            verdes.append((p, n))
        if zs[i] < .07:
            c = tom(c, .8 + 2.8 * max(0, zs[i]))
        cs.append(c)
    L = Vector(loc)
    m.add([Vector((p.x + L.x, p.y + L.y, max(0, p.z + L.z))) for p in vs], fs, cs, [ZERO] * len(vs))
    bpy.data.objects.remove(o)
    for p, n in verdes:  # musgo: folhinhas deitadas na pedra
        for _ in range(2):
            a = r.uniform(0, math.tau)
            t = Vector((math.cos(a), math.sin(a), 0))
            d = (t - n * t.dot(n)).normalized()
            q = p + L + d.cross(n) * r.uniform(-.03, .03) + n * .012 - d * .03
            k = r.uniform(.75, 1.2)
            v = mistura(rgb('#4f9440'), rgb('#b2df70'), r.uniform(.15, 1))
            if q.z > .03:
                m.folha(q, (d + n * .3).normalized(), (n - d * .3).normalized(), .075 * k, .034 * k, tom(v, .78), v, (n + UP * .3).normalized(), .3)
