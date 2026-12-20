"""Jogador, vizinhos e criaturas -> assets/personagens.glb (rig e nomes no CLAUDE.md).
Frente = -Y, esquerda do personagem = +X, sola em z=0.
Cada modelo e' montado na origem e so' no fim vai para o seu lugar na fila.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *

PELE, ESCURO, DESTAQUE = '#f7d0ae', '#4a3a35', '#ffcf5a'
BLUSH, BOCA = '#f39a8e', '#9c4a3e'


# ---------- formas ----------

def surf(C, R, x, z, off=0.0):
    """Ponto da FRENTE do elipsoide (centro C, raios R) em x,z relativos a C, afastado off pela normal."""
    q = (x / R[0]) ** 2 + (z / R[2]) ** 2
    if q > 0.92:  # nunca passa da borda
        k = math.sqrt(0.92 / q)
        x, z, q = x * k, z * k, 0.92
    y = -R[1] * math.sqrt(1 - q)
    n = Vector((x / R[0] ** 2, y / R[1] ** 2, z / R[2] ** 2)).normalized()
    return Vector(C) + Vector((x, y, z)) + n * off


def decal(cor, C, R, x, z, rx, rz, alt=0.009, boj=0.004, lo=-0.014, n=8, top=None):
    """Botao oval que acompanha a superficie: a borda entra na cabeca (lo), a face fica para fora (alt).
    3*n triangulos."""
    vs = []
    for esc, off in ((1.0, lo), (0.92, alt)):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            vs.append(surf(C, R, x + rx * esc * math.cos(a), z + rz * esc * math.sin(a), off))
    vs.append(surf(C, R, x, z, alt + boj))
    fs = []
    for i in range(n):
        j = (i + 1) % n
        fs += [(i, j, n + j, n + i), (n + i, n + j, 2 * n)]
    return poly(cor, vs, fs, True, top)


def sorriso(cor, C, R, z, w, sobe, esp=0.0055, alt=0.005, lo=-0.014, n=4):
    """Fita curva com os cantos para cima. 6*n triangulos."""
    vs = []
    for i in range(n + 1):
        t = 2 * i / n - 1
        zc, e = z + sobe * t * t, esp * (1 - 0.5 * t * t)
        for dz, off in ((-e, lo), (-e, alt), (e, alt), (e, lo)):
            vs.append(surf(C, R, w * t, zc + dz, off))
    fs = [(4 * i + r, 4 * i + 4 + r, 4 * i + 5 + r, 4 * i + 1 + r) for i in range(n) for r in range(3)]
    return poly(cor, vs, fs, True)


def an(z, rx, ry, x=0.0, y=0.0):
    """Anel horizontal para tubo(reto=True)."""
    return ((x, y, z), rx, ry)


def tubo(cor, aneis, seg=6, cap0=False, cap1=False, ref=(1, 0, 0), reto=False, top=None,
         cor2=None, k=None):
    """Tubo por aneis (centro, raio em U, raio em V); raio 0 = ponta. U segue ref.
    reto=True: aneis horizontais, listados de BAIXO para CIMA. cor2 vale do anel k em diante.
    Devolve LISTA de pecas."""
    pts = [Vector(a[0]) for a in aneis]
    m = len(pts)
    voltas = []
    for i, (_, ru, rv) in enumerate(aneis):
        if ru == 0:
            voltas.append([pts[i]])
            continue
        T = Vector((0, 0, 1)) if reto else (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
        r = Vector(ref)
        U = (r - T * r.dot(T)).normalized()
        V = T.cross(U)
        voltas.append([pts[i] + U * (ru * math.cos(2 * math.pi * j / seg))
                       + V * (rv * math.sin(2 * math.pi * j / seg)) for j in range(seg)])

    def trecho(c, a, b, c0, c1):
        vs, ini, fs = [], [], []
        for v in voltas[a:b + 1]:
            ini.append(len(vs))
            vs += v
        for i in range(b - a):
            p, q = ini[i], ini[i + 1]
            for j in range(seg):
                l = (j + 1) % seg
                if len(voltas[a + i]) == 1:
                    fs.append((p, q + l, q + j))
                elif len(voltas[a + i + 1]) == 1:
                    fs.append((p + j, p + l, q))
                else:
                    fs.append((p + j, p + l, q + l, q + j))
        if c0:
            fs.append(tuple(reversed(range(seg))))
        if c1:
            fs.append(tuple(range(ini[-1], ini[-1] + seg)))
        return poly(c, vs, fs, True, top)

    if cor2:
        return [trecho(cor, 0, k, cap0, False), trecho(cor2, k, m - 1, False, cap1)]
    return [trecho(cor, 0, m - 1, cap0, cap1)]


def convexo(cor, vs, fs, smooth=False, top=None):
    """Malha convexa pequena: vira sozinho as faces que apontarem para dentro."""
    vs = [Vector(v) for v in vs]
    meio = sum(vs, Vector()) / len(vs)
    ok = []
    for f in fs:
        n = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]])
        c = sum((vs[i] for i in f), Vector()) / len(f)
        ok.append(tuple(f) if n.dot(c - meio) >= 0 else tuple(reversed(f)))
    return poly(cor, vs, ok, smooth, top)


def octa(cor, c, a, b, d, top=None):
    """Octaedro: centro c e tres semi-eixos. 8 triangulos."""
    c, a, b, d = (Vector(v) for v in (c, a, b, d))
    return convexo(cor, [c + a, c - a, c + b, c - b, c + d, c - d],
                   [(i, j, k) for i in (0, 1) for j in (2, 3) for k in (4, 5)], True, top)


def espeto(cor, base4, ponta):
    """Piramide sem base (a base fica escondida ou no chao). 4 triangulos."""
    return convexo(cor, [*base4, ponta], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])


# ---------- partes comuns dos tres bonecos ----------

QUADRIL, OMBRO, PESCOCO = 0.16, 0.445, 0.542  # alturas dos pivos (queixo em ~0.53)

def olhos(C, R, x, z, rx, rz, n, pai):
    ps = []
    for s in (1, -1):
        ps.append(decal('#7a5040', C, R, s * x, z, rx, rz, 0.009, 0.007, n=n, top='#2b201e'))
        # brilho do mesmo lado nos dois olhos
        ps.append(decal('#ffffff', C, R, s * x + 0.011, z + rz * 0.40, 0.013, 0.017, 0.016, 0.002, 0.004, 7))
        ps.append(decal('#ffffff', C, R, s * x - 0.012, z - rz * 0.42, 0.008, 0.009, 0.016, 0.001, 0.004, 4))
    return part('eyes', ps, (0, surf(C, R, x, z).y, C[2] + z), pai)


def bochechas(C, R, x, z):
    return [decal(BLUSH, C, R, s * x, z, 0.032, 0.021, 0.010, 0.002, n=7) for s in (1, -1)]


def bracos(manga, braco, mao, corpo, detalhado):
    for s, nome in ((1, 'armL'), (-1, 'armR')):
        # a manga nasce dentro do ombro
        an_m = [((s * 0.100, 0, 0.470), 0.030, 0.030), ((s * 0.200, 0, 0.345), 0.060, 0.060)]
        if detalhado:
            an_m.insert(1, ((s * 0.145, 0, 0.422), 0.054, 0.054))
        ps = tubo(manga, an_m, 6, cap1=True)
        ps += tubo(braco, [((s * 0.190, 0, 0.360), 0.038, 0.038), ((s * 0.236, 0, 0.278), 0.036, 0.036)], 6)
        ps.append(ico(mao, 0.055, (s * 0.250, 0, 0.257), smooth=True))
        a = part(nome, ps, (s * 0.130, 0, OMBRO), corpo)
        if s < 0:
            group('handR', (-0.250, -0.005, 0.252), a)


def pernas(calca, raiz, perna=None, sapato=None, sola=None, seg=6):
    """perna=None: calca comprida. sola=None: patinha no lugar do sapato."""
    for s, nome in ((1, 'legL'), (-1, 'legR')):
        x = s * 0.080
        fim = 0.095 if perna or not sola else 0.060
        # a perna cabe inteira no fundo chato do quadril (z=0.13): juncao limpa
        ps = tubo(calca, [an(fim, 0.070, 0.072, x), an(0.20, 0.066, 0.068, x)], 6, cap0=True, reto=True)
        if perna:
            ps += tubo(perna, [an(0.045, 0.046, 0.046, x), an(0.12, 0.046, 0.046, x)], 6, reto=True)
        if sola:
            ps += tubo(sola, [an(0, 0.058, 0.078, x, -0.022), an(0.024, 0.068, 0.090, x, -0.022)],
                       seg, cap0=True, reto=True)
            ps += tubo(sapato, [an(0.024, 0.068, 0.090, x, -0.022), an(0.078, 0.050, 0.062, x, -0.010)],
                       seg, cap1=True, reto=True)
        else:  # pata e canela numa peca so'
            ps += tubo(sapato, [an(0, 0.058, 0.078, x, -0.022), an(0.026, 0.068, 0.090, x, -0.022),
                                an(0.070, 0.054, 0.064, x, -0.010), an(0.115, 0.047, 0.047, x)],
                       seg, cap0=True, reto=True)
        part(nome, ps, (x, 0, QUADRIL), raiz)


def quadril(cor, seg):
    return tubo(cor, [an(0.13, 0.165, 0.142), an(0.165, 0.187, 0.162), an(0.225, 0.190, 0.163)],
                seg, cap0=True, reto=True)


def encaixa_cabeca(cab, e):
    """Amplia a cabeca pronta (o rosto vai junto) e assenta no tronco. Orelhas mudam so' de lugar."""
    m = Matrix.Diagonal((*e, 1))
    cab.data.transform(m)
    for o in cab.children:
        if not o.name.startswith('ear'):
            o.data.transform(m)
        o.location = [a * b for a, b in zip(o.location, e)]
    cab.location = (0, 0, PESCOCO - QUADRIL)
    bpy.context.view_layer.update()


def orelha(nome, P, W, fora, ponta, dentro, pai):
    """P: centros (o ultimo e' a ponta), W: meia largura. Miolo rosa so' na frente."""
    P = [Vector(p) for p in P]
    f = (0, -1, 0)
    ps = tubo(fora, [(p, w * 0.45, w) for p, w in zip(P, W)], 5, ref=f, top=ponta)
    frente = lambda w: Vector((0, -0.55 * 0.45 * w, 0))
    m = [(P[0].lerp(P[1], 0.7) + frente(W[1] * 0.6), 0, 0)]
    m += [(p + frente(w), 0.73 * 0.45 * w, 0.6 * w) for p, w in zip(P[1:-1], W[1:-1])]
    m.append((P[-2].lerp(P[-1], 0.6) + frente(W[-2] * 0.6), 0, 0))
    ps += tubo(dentro, m, 5, ref=f)
    part(nome, ps, P[0], pai)


# ---------- jogador ----------

# Altura (graus) da borda do cabelo a cada 15 graus, da frente para a esquerda (+X) e dando a volta.
FRANJA = [28, 20, 27, 18, 11, 4, 8, 2, -14, -30, -25, -38, -31,
          -38, -25, -30, -14, 2, 8, 4, 12, 22, 33, 21]


def cabelo(C, R, cor, top):
    n = len(FRANJA)

    def anel(t, s):
        vs = []
        for j, b in enumerate(FRANJA):
            th, a = math.radians(b + (90 - b) * t), 2 * math.pi * j / n
            vs.append((C[0] + s * R[0] * math.cos(th) * math.sin(a),
                       C[1] - s * R[1] * math.cos(th) * math.cos(a), C[2] + s * R[2] * math.sin(th)))
        return vs

    # primeiro anel fica dentro da cabeca: da espessura a borda
    vs = anel(0, 0.94) + anel(0, 1.12) + anel(0.25, 1.12) + anel(0.5, 1.11) + anel(0.75, 1.10)
    vs.append((C[0], C[1], C[2] + 1.10 * R[2]))
    fs = []
    for j in range(n):
        l = (j + 1) % n
        fs += [(i * n + j, i * n + l, i * n + n + l, i * n + n + j) for i in range(4)]
        fs.append((4 * n + j, 4 * n + l, 5 * n))
    ps = [poly(cor, vs, fs, True, top)]
    # topete: tres mechas que nascem dentro do cabelo
    f = (0, 1, 0)
    for m in (
        [((-0.02, -0.05, 1.02), .065), ((0.01, -0.09, 1.080), .052), ((0.07, -0.115, 1.108), .030), ((0.125, -0.11, 1.092), 0)],
        [((0, 0.02, 1.03), .060), ((0.02, 0, 1.090), .044), ((0.065, -0.01, 1.125), .024), ((0.115, -0.005, 1.12), 0)],
        [((-0.03, 0.07, 1.01), .052), ((-0.045, 0.10, 1.068), .038), ((-0.085, 0.12, 1.096), .020), ((-0.125, 0.125, 1.09), 0)],
    ):
        ps += tubo(top, [(p, r, r) for p, r in m], 5, ref=f)
    return ps


def jogador():
    raiz = group('player')
    C, R = (0, 0, 0.80), (0.265, 0.240, 0.245)
    camisa, faixa, short = DESTAQUE, '#fff6e0', '#4f7fb5'

    ps = tubo(camisa, [an(0.215, 0.200, 0.172), an(0.295, 0.193, 0.166)], 10, reto=True)
    ps += tubo(faixa, [an(0.295, 0.193, 0.166), an(0.360, 0.180, 0.155)], 10, reto=True)
    ps += tubo(camisa, [an(0.360, 0.180, 0.155), an(0.460, 0.148, 0.128), an(0.525, 0.110, 0.096),
                        an(0.565, 0.060, 0.054)], 10, reto=True)
    corpo = part('body', ps + quadril(short, 10), (0, 0, QUADRIL), raiz)

    # cabeca aberta no alto: o cabelo cobre (economiza triangulos)
    an_c = [((0, 0, C[2] - R[2]), 0, 0)]
    for g in (-65, -40, -15, 10, 35):
        c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
        an_c.append(an(C[2] + R[2] * s, R[0] * c, R[1] * c))
    g = math.radians(55)
    an_c.append(an(C[2] + R[2] * math.sin(g), R[0] * math.cos(g), R[1] * math.cos(g)))
    ps = tubo(PELE, an_c, 14, reto=True)
    ps += [ico(PELE, (0.030, 0.038, 0.045), (s * 0.262, 0.01, C[2] - 0.037), smooth=True) for s in (1, -1)]
    ps += bochechas(C, R, 0.168, -0.098)
    ps += cabelo(C, R, '#7d4630', '#a9683f')
    cab = part('head', ps, (0, 0, 0.565), corpo)
    olhos(C, R, 0.098, -0.030, 0.040, 0.058, 12, cab)
    part('mouth', [sorriso(BOCA, C, R, -0.108, 0.032, 0.012)], surf(C, R, 0, -0.105), cab)
    encaixa_cabeca(cab, (1.15, 1.11, 1.11))

    bracos(camisa, PELE, PELE, corpo, True)
    pernas(short, raiz, PELE, '#d95f4b', '#fff6e0', 7)
    return raiz


# ---------- vizinhos ----------

CV, RV = (0, 0, 0.76), (0.255, 0.230, 0.235)  # cabeca dos vizinhos


def coelho():
    raiz = group('coelho')
    pelo, branco, rosa = '#f7efe2', '#fffdf8', '#f2a3a0'
    macacao, blusa = '#8f7cc8', '#f7b3aa'

    # macacao inteirico, sem emenda no quadril
    ps = tubo(macacao, [an(0.13, 0.165, 0.142), an(0.175, 0.190, 0.164), an(0.270, 0.196, 0.169),
                        an(0.360, 0.180, 0.155)], 9, cap0=True, reto=True)
    ps += tubo(blusa, [an(0.360, 0.180, 0.155), an(0.460, 0.148, 0.128), an(0.525, 0.110, 0.096),
                       an(0.565, 0.060, 0.054)], 9, reto=True)
    ps.append(box(macacao, (0.130, 0.036, 0.095), (0, -0.145, 0.395), (-15, 0, 0)))  # peitilho
    ps += [box(DESTAQUE, (0.020, 0.014, 0.020), (s * 0.044, -0.158, 0.420), (-15, 0, 0)) for s in (1, -1)]
    corpo = part('body', ps, (0, 0, QUADRIL), raiz)

    Cf, Rf = (0, -0.200, 0.685), (0.085, 0.045, 0.055)  # focinho
    ps = [ball(pelo, RV, CV, seg=14, rings=8), ball(branco, Rf, Cf, seg=8, rings=4)]
    ps.append(decal('#e9807f', Cf, Rf, 0, 0.024, 0.019, 0.013, 0.006, 0.006, n=6))
    ps.append(box('#ffffff', (0.022, 0.018, 0.020), surf(Cf, Rf, 0, -0.030)))  # dentinho
    ps += bochechas(CV, RV, 0.165, -0.078)
    cab = part('head', ps, (0, 0, 0.535), corpo)
    olhos(CV, RV, 0.105, -0.005, 0.038, 0.055, 10, cab)
    part('mouth', [sorriso(BOCA, Cf, Rf, -0.015, 0.028, 0.009, 0.0045)], surf(Cf, Rf, 0, -0.012), cab)
    # uma orelha em pe', outra dobrada: marca do personagem
    W = (0.034, 0.050, 0.052, 0.040, 0)
    orelha('earL', [(0.075, 0, 0.955), (0.098, 0.010, 1.06), (0.118, 0.018, 1.16), (0.128, 0.020, 1.25),
                    (0.130, 0.018, 1.32)], W, pelo, '#c9987a', rosa, cab)
    orelha('earR', [(-0.075, 0, 0.955), (-0.100, 0.010, 1.07), (-0.140, 0.005, 1.165), (-0.205, -0.010, 1.165),
                    (-0.255, -0.020, 1.095)], W, pelo, '#c9987a', rosa, cab)

    encaixa_cabeca(cab, (1.22, 1.20, 1.20))

    part('tail', [ball(branco, 0.062, (0, 0.198, 0.240), seg=7, rings=4)], (0, 0.155, 0.240), corpo)
    bracos(blusa, pelo, pelo, corpo, False)
    pernas(macacao, raiz, None, '#f08f86', '#fffdf8')
    return raiz


def raposa():
    raiz = group('raposa')
    pelo, creme, meia = '#e8823a', '#fff3df', '#5a3c30'
    colete, short, lenco = '#2f858c', '#6f5140', '#fff0c9'

    ps = tubo(colete, [an(0.215, 0.200, 0.172), an(0.340, 0.185, 0.159), an(0.460, 0.148, 0.128),
                       an(0.565, 0.060, 0.054)], 9, reto=True)
    ps += quadril(short, 9)
    ps += tubo(lenco, [an(0.470, 0.134, 0.116), an(0.515, 0.172, 0.152), an(0.575, 0.125, 0.112)], 9, reto=True)
    ps.append(box(lenco, (0.060, 0.034, 0.110), (0.055, -0.130, 0.435), (-14, 0, 8), top='#f0c987'))
    corpo = part('body', ps, (0, 0, QUADRIL), raiz)

    Cf, Rf = (0, -0.205, 0.690), (0.075, 0.085, 0.050)
    ps = [ball(pelo, RV, CV, seg=14, rings=8), ball(creme, Rf, Cf, seg=8, rings=4, top=pelo)]
    ps += [decal(creme, CV, RV, s * 0.115, -0.085, 0.085, 0.070, 0.005, 0.0, n=8) for s in (1, -1)]
    ps.append(decal('#3a2a27', Cf, Rf, 0, 0.012, 0.022, 0.016, 0.006, 0.008, n=6))
    ps += bochechas(CV, RV, 0.165, -0.080)
    cab = part('head', ps, (0, 0, 0.535), corpo)
    olhos(CV, RV, 0.105, -0.005, 0.038, 0.055, 10, cab)
    part('mouth', [sorriso(BOCA, Cf, Rf, -0.021, 0.028, 0.009, 0.0045)], surf(Cf, Rf, 0, -0.018), cab)
    for s, nome in ((1, 'earL'), (-1, 'earR')):
        orelha(nome, [(s * 0.125, 0, 0.90), (s * 0.155, 0.005, 1.00), (s * 0.180, 0.010, 1.09),
                      (s * 0.195, 0.012, 1.16)], (0.085, 0.064, 0.034, 0), pelo, meia, creme, cab)

    # rabo grande, curvado para a esquerda: aparece ate' de frente
    encaixa_cabeca(cab, (1.22, 1.20, 1.20))
    rabo = tubo(pelo, [((0, 0.130, 0.240), 0.032, 0.032), ((0.06, 0.235, 0.255), 0.066, 0.066),
                       ((0.15, 0.330, 0.345), 0.086, 0.086), ((0.21, 0.360, 0.455), 0.074, 0.074),
                       ((0.24, 0.350, 0.540), 0.046, 0.046), ((0.23, 0.330, 0.600), 0, 0)],
                6, cor2=creme, k=3)
    part('tail', rabo, (0, 0.145, 0.240), corpo)
    bracos(colete, pelo, meia, corpo, False)
    pernas(short, raiz, None, meia)
    return raiz


# ---------- criaturas ----------

def ave(nome, e, barriga, dorso, asa, bico, pe, bico_w, cauda, crista=None):
    """Pato e passarinho: mesma receita, medidas do pato multiplicadas por e."""
    def v(x, y, z):
        return Vector((x, y, z)) * e
    raiz = group(nome)
    corpo = part('body', [
        ball(barriga, v(.100, .140, .085), v(0, .02, .14), seg=7, rings=4, top=dorso),
        espeto(asa, [v(-.045, .115, .17), v(.045, .115, .17), v(.035, .130, .13), v(-.035, .130, .13)], v(*cauda)),
    ], v(0, .02, .11), raiz)
    C, R = v(0, -.07, .262), v(.078, .075, .075)
    ps = [ball(dorso, R, C, seg=7, rings=4),
          cone(bico, bico_w * e, 0, .075 * e, v(0, -.160, .250), (90, 0, 0), 5, scale=(1, .55, 1))]
    ps += [decal('#2b201e', C, R, s * .038 * e, .014 * e, .014 * e, .019 * e, .004 * e, .003 * e, -.018 * e, 4 if crista else 5)
           for s in (1, -1)]
    if crista:
        ps.append(espeto(crista, [v(-.025, -.09, .315), v(.025, -.09, .315), v(.025, -.04, .315), v(-.025, -.04, .315)],
                         v(0, -.015, .385)))
    part('head', ps, v(0, -.06, .20), corpo)
    for s, l in ((1, 'L'), (-1, 'R')):
        part('wing' + l, [octa(asa, v(s * .092, .035, .155), v(0, .085, .012), v(0, -.008, .042), v(.018, 0, 0))],
             v(s * .088, -.02, .175), corpo)
        x = s * .045
        part('leg' + l, [espeto(pe, [v(x - .028, -.055, 0), v(x + .028, -.055, 0), v(x + .012, .02, 0),
                                     v(x - .012, .02, 0)], v(x, .01, .088))], v(x, .01, .08), raiz)
    return raiz


def borboleta():
    """Origem no centro do corpo (quem voa decide a altura). Asas abertas na horizontal."""
    raiz = group('borboleta')
    ps = tubo('#5a4038', [((0, -.062, 0), 0, 0), ((0, -.045, 0), .015, .015), ((0, 0, 0), .012, .012),
                          ((0, .040, 0), .010, .010), ((0, .068, 0), 0, 0)], 5)
    for s in (1, -1):
        ps += tubo('#5a4038', [((s * .005, -.050, .006), .004, .004), ((s * .030, -.100, .030), 0, 0)], 3)
    corpo = part('body', ps, (0, 0, 0), raiz)

    cima = [(.005, -.005), (.050, -.085), (.110, -.100), (.135, -.070), (.120, -.025), (.060, .004)]
    baixo = [(.005, .004), (.060, .005), (.100, .035), (.090, .080), (.055, .090), (.020, .050)]
    pinta = [(.085, -.070), (.107, -.072), (.107, -.050), (.085, -.048)]

    def folha(cor, pts, z, s, esc=1.0):
        """Uma face virada para o lado do sinal de z."""
        mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        vs = [(s * (mx + (x - mx) * esc), my + (y - my) * esc, z) for x, y in pts]
        f = tuple(range(len(vs)))
        return poly(cor, vs, [f if s * z > 0 else tuple(reversed(f))])

    for s, l in ((1, 'L'), (-1, 'R')):
        ps = []
        for lobo, cor in ((cima, '#ff9ec4'), (baixo, '#ffc46b')):
            for z in (1, -1):
                ps.append(folha('#7a4a6e', lobo, z * .001, s))
                ps.append(folha(cor, lobo, z * .004, s, 0.78))
        ps.append(folha('#fffdf8', pinta, .007, s))
        part('wing' + l, ps, (s * .005, 0, 0), corpo)
    return raiz


def caranguejo():
    raiz = group('caranguejo')
    casco, claro, escuro = '#e8604c', '#ff9a7a', '#c9483a'
    C, R = (0, 0, .085), (.110, .080, .055)
    ps = [ball('#f7b48e', R, C, seg=8, rings=4, top=casco), sorriso(BOCA, C, R, -.008, .024, .009, .0045, n=2)]
    for s in (1, -1):
        ps += tubo(casco, [((s * .034, -.042, .105), .009, .009), ((s * .038, -.050, .165), .008, .008)], 3)
        ps.append(octa('#2b201e', (s * .038, -.052, .175), (.019, 0, 0), (0, .019, 0), (0, 0, .024)))
    corpo = part('body', ps, (0, 0, .085), raiz)
    for s, l in ((1, 'L'), (-1, 'R')):
        part('claw' + l, [
            octa(casco, (s * .135, -.080, .098), (s * .045, -.058, .012), (s * .030, .023, 0), (0, -.005, .030), top=claro),
            octa(claro, (s * .128, -.118, .118), (s * -.010, -.038, .014), (s * .015, 0, 0), (0, 0, .015)),
        ], (s * .095, -.030, .088), corpo)
        pe = []
        for y in (-.025, .015, .050):
            b = [(s * .070, y - .012, .070), (s * .070, y + .012, .070), (s * .070, y + .012, .098), (s * .070, y - .012, .098)]
            pe.append(espeto(escuro, b, (s * .160, y * 1.6, 0)))
        part('leg' + l, pe, (s * .080, .010, .080), raiz)
    return raiz


# ---------- montagem ----------

reset()
FILA = [
    (jogador(), 0.0, 1100), (coelho(), 1.1, 1000), (raposa(), 2.2, 1000),
    (ave('pato', 1.0, '#fff0b8', '#ffd964', '#f5bd45', '#f08a3c', '#f08a3c', .040, (0, .200, .215)), 3.0, 150),
    (borboleta(), 3.5, 150), (caranguejo(), 4.0, 150),
    (ave('passarinho', 0.62, '#fff3df', '#5b8fd8', '#3f6fb8', '#f5b03c', '#8a5a44', .024, (0, .290, .190), '#3f6fb8'), 4.45, 150),
]
for raiz, x, limite in FILA:
    raiz.location.x = x
    n = 0
    for o in raiz.children_recursive:
        if o.type == 'MESH':
            o.data.calc_loop_triangles()
            n += len(o.data.loop_triangles)
    if n > limite:
        print(f'ATENCAO {raiz.name}: {n} triangulos, limite {limite}')
bpy.context.view_layer.update()

export('personagens')

FILA[4][0].location.z = 0.35  # so' para a foto: borboleta voando
bpy.context.view_layer.update()
preview('personagens', (1600, 700), (2.2, 0, 0.6), 8, 8, 0, 5.6)
preview('personagens_jogo', (1600, 700), (2.2, 0, 0.5), 8, 42, 0, 5.6)
preview('jogador_frente', (900, 900), (0, 0, 0.6), 4, 8, -20, 1.45)
preview('jogador_costas', (900, 900), (0, 0, 0.6), 4, 15, 160, 1.45)
preview('vizinhos_perto', (1400, 900), (1.65, 0, 0.66), 5, 10, -18, 2.4)
preview('criaturas_perto', (1400, 700), (3.75, 0, 0.22), 4, 20, -20, 2.0)
