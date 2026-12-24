"""Bichos coletaveis, rede, vara, boia e bolsa -> assets/bichos.glb (nomes no docs/contrato-0.3.md).
Frente = -Y, esquerda = +X. Quem anda tem a sola em z=0; quem voa tem a origem no centro do corpo.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *

ESCURO, OLHO, BOCA = '#4a3a35', '#2b201e', '#9c4a3e'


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


def mancha(cor, C, R, d, r, n=6, off=.003, esc=1.0):
    """Disco colado no elipsoide (centro C, raios R), na direcao d. esc achata na vertical. n triangulos."""
    C, d = Vector(C), Vector(d)
    q = Matrix.Diagonal((1 / R[0], 1 / R[1], 1 / R[2]))
    p = d / (q @ d).length
    no = (q @ (q @ p)).normalized()
    u = Vector((0, 0, 1)).cross(no)
    u = u.normalized() if u.length > .05 else Vector((1, 0, 0))
    v = no.cross(u)
    vs = []
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n
        k = p + u * (r * math.cos(a)) + v * (r * esc * math.sin(a))
        vs.append(C + k / (q @ k).length + no * off)
    vs.append(C + p + no * (off * 1.6))
    return poly(cor, vs, [(i, (i + 1) % n, n) for i in range(n)], True)


def olho(c, r, lado=0.0, rings=3, brilho=True):
    """Olhinho redondo escuro com brilho. lado: quanto o brilho olha para o lado."""
    ps = [ball(OLHO, (r, r, r * 1.2), c, seg=5, rings=rings)]
    if brilho:
        ps.append(mancha('#ffffff', c, (r, r, r * 1.2), (.35 + lado, -.75, .75), r * .42, 4, .003))
    return ps


def loft(cor, voltas, cap0=False, cap1=False, top=None):
    """Casca ligando voltas com o mesmo numero de pontos (anti-horario visto de cima, de baixo para cima)."""
    n = len(voltas[0])
    vs = [p for v in voltas for p in v]
    fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
          for i in range(len(voltas) - 1) for j in range(n)]
    if cap0:
        fs.append(tuple(reversed(range(n))))
    if cap1:
        fs.append(tuple(range(len(vs) - n, len(vs))))
    return poly(cor, vs, fs, True, top)


def arruma(o):
    """Casca fechada: vira todas as faces para fora."""
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()
    return o


def elitro(cor, C, R, s, top=None, nu=5, nv=4, folga=.002):
    """Meia carapaca (lado s): 1/4 de elipsoide acima do chao, emenda no meio das costas."""
    vs, fs = [], []
    for i in range(nu + 1):
        a = math.pi * i / nu            # frente -> tras
        for j in range(nv + 1):
            b = math.pi / 2 * j / nv * 1.12   # meio das costas -> lado, passa um pouco para baixo
            vs.append(Vector(C) + Vector((s * (folga + R[0] * math.sin(a) * math.sin(b)),
                                          -R[1] * math.cos(a), R[2] * math.sin(a) * math.cos(b))))
    m = nv + 1
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
            f = (a, b, c) if i == 0 else (a, b, d) if i == nu - 1 else (a, b, c, d)
            if i == 0:
                f = (a, c, d)
            fs.append(f if s > 0 else tuple(reversed(f)))
    return poly(cor, vs, fs, True, top)


def ovo(cx, cy, comp, larg, ang, n=10, bico=.25):
    """Contorno de asa: oval mais larga na ponta. ang em graus a partir de +X (positivo = para a frente)."""
    a, pts = math.radians(ang), []
    for i in range(n):
        t = 2 * math.pi * i / n
        u, v = (1 - math.cos(t)) / 2 * comp, math.sin(t) * larg * (1 - bico * math.cos(t))
        pts.append((cx + u * math.cos(a) + v * math.sin(a), cy - u * math.sin(a) + v * math.cos(a)))
    return pts


def lamina(cor, pts, s, z, esc=1.0):
    """Asa chata com duas faces, a z da linha do meio."""
    mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    out = []
    for lado in (1, -1):
        vs = [(s * (mx + (x - mx) * esc), my + (y - my) * esc, lado * z) for x, y in pts]
        f = list(range(len(vs)))
        area = sum(vs[i][0] * vs[(i + 1) % len(vs)][1] - vs[(i + 1) % len(vs)][0] * vs[i][1] for i in f)
        out.append(poly(cor, vs, [tuple(f if area * lado > 0 else reversed(f))]))
    return out


def sobe(ps, d):
    """Desloca pecas por d."""
    for p in ps:
        p.data.transform(Matrix.Translation(Vector(d)))
    return ps


def antenas(cor, s, base, ponta, r=.004, bola=0.0):
    ps = tubo(cor, [(base, r, r), (ponta, r * (.8 if bola else 0), r * (.8 if bola else 0))], 3)
    if bola:
        ps.append(octa(cor, ponta, (bola, 0, 0), (0, bola, 0), (0, 0, bola)))
    return ps


def patas(cor, s, xs, ys, z, alcance):
    """Tres patinhas de inseto do lado s, em cunha ate' o chao."""
    return [espeto(cor, [(s * xs, y - .010, z), (s * xs, y + .010, z), (s * xs, y + .010, z + .02), (s * xs, y - .010, z + .02)],
                   (s * alcance, y * 1.35, 0)) for y in ys]


# ---------- criaturas ----------

def ave(nome, e, barriga, dorso, asa, bico, pe, bico_w, cauda, crista=None):
    """Pato e passarinho: mesma receita, medidas do pato multiplicadas por e."""
    def v(x, y, z):
        return Vector((x, y, z)) * e
    raiz = group(nome)
    corpo = part('body', [
        ball(barriga, v(.105, .140, .088), v(0, .02, .14), seg=7, rings=4, top=dorso),
        espeto(asa, [v(-.045, .115, .17), v(.045, .115, .17), v(.035, .130, .13), v(-.035, .130, .13)], v(*cauda)),
    ], v(0, .02, .11), raiz)
    C, R = v(0, -.07, .272), v(.088, .082, .082)
    ps = [ball(dorso, R, C, seg=7, rings=4),
          cone(bico, bico_w * e, 0, .075 * e, v(0, -.172, .258), (90, 0, 0), 5, scale=(1, .55, 1))]
    for s in (1, -1):
        d = Vector((s * .52, -.80, .20))
        ps += [mancha(OLHO, C, R, d, .021 * e, 7, .004 * e, 1.25),
               mancha('#ffffff', C, R, d + Vector((.07, 0, .10)), .0075 * e, 4, .008 * e),
               mancha('#ffa58c', C, R, (s * .78, -.75, -.18), .017 * e, 5, .003 * e, .75)]
    if crista:
        ps.append(espeto(crista, [v(-.028, -.09, .330), v(.028, -.09, .330), v(.028, -.04, .335), v(-.028, -.04, .335)],
                         v(0, -.005, .405)))
    else:
        ps.append(espeto(dorso, [v(-.016, -.08, .345), v(.016, -.08, .345), v(.016, -.05, .345), v(-.016, -.05, .345)],
                         v(.012, -.035, .392)))
    part('head', ps, v(0, -.06, .20), corpo)
    for s, l in ((1, 'L'), (-1, 'R')):
        part('wing' + l, [octa(asa, v(s * .095, .035, .155), v(0, .090, .012), v(0, -.008, .046), v(.020, 0, 0))],
             v(s * .090, -.02, .175), corpo)
        x = s * .045
        part('leg' + l, [espeto(pe, [v(x - .030, -.060, 0), v(x + .030, -.060, 0), v(x + .012, .02, 0),
                                     v(x - .012, .02, 0)], v(x, .01, .088))], v(x, .01, .08), raiz)
    return raiz


def borboleta(nome, borda, cima, baixo, pinta, cauda=False):
    """Origem no centro do corpo (quem voa decide a altura). Asas abertas na horizontal."""
    raiz = group(nome)
    ps = tubo('#5a4038', [((0, -.058, 0), .012, .012), ((0, -.02, 0), .016, .016),
                          ((0, .040, 0), .011, .011), ((0, .085, 0), 0, 0)], 5)
    ps.append(ball('#6b4d42', .024, (0, -.070, .004), seg=5, rings=4))
    for s in (1, -1):
        ps += antenas('#5a4038', s, (s * .008, -.080, .018), (s * .042, -.135, .050), .004, .010)
        ps.append(octa(OLHO, (s * .017, -.084, .010), (.007, 0, 0), (0, .008, 0), (0, 0, .010)))
    corpo = part('body', ps, (0, 0, 0), raiz)
    A = ovo(.004, -.010, .170, .058, 32)
    B = ovo(.004, .012, .135, .046, -42, 9) if not cauda else \
        [(.004, .010), (.055, .000), (.105, .025), (.118, .062), (.098, .085), (.112, .150), (.092, .152), (.070, .100), (.030, .075)]
    for s, l in ((1, 'L'), (-1, 'R')):
        ps = lamina(borda, B, s, .001) + lamina(baixo, B, s, .004, .74)
        ps += lamina(borda, A, s, .003) + lamina(cima, A, s, .006, .78)
        ps += lamina(pinta, ovo(.104, -.066, .034, .015, 32, 6), s, .009)
        ps += lamina(pinta, ovo(.066, .058, .024, .011, -42, 5), s, .007)
        part('wing' + l, ps, (s * .005, 0, 0), corpo)
    return raiz


def caranguejo():
    raiz = group('caranguejo')
    casco, claro, escuro = '#e8604c', '#ff9a7a', '#c9483a'
    C, R = (0, 0, .085), (.110, .080, .055)
    ps = [ball('#f7b48e', R, C, seg=8, rings=4, top=casco), sorriso(BOCA, C, R, -.008, .024, .009, .0045, n=2)]
    for s in (1, -1):
        ps += tubo(casco, [((s * .034, -.042, .105), .009, .009), ((s * .038, -.050, .165), .008, .008)], 3)
        ps += olho((s * .038, -.052, .178), .021)
        ps.append(mancha('#ff8f86', C, R, (s * .62, -1, .22), .016, 5))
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


def joaninha():
    """Elitros = wingL/wingR: abrem para cima ao voar."""
    raiz = group('joaninha')
    C, R = (0, .025, .045), (.112, .125, .105)
    H, RH = (0, -.098, .066), (.064, .052, .054)
    ps = [ball('#3d3230', (.102, .114, .100), C, seg=5, rings=4), ball('#3d3230', RH, H, seg=6, rings=4)]
    for s in (1, -1):
        ps += [mancha('#fffaf0', H, RH, (s * .60, -.80, .22), .023, 7, .003, 1.15),
               mancha(OLHO, H, RH, (s * .54, -.84, .20), .013, 6, .007, 1.2)]
        ps += antenas('#3d3230', s, (s * .022, -.105, .110), (s * .045, -.135, .150), .005, .010)
        ps.append(mancha('#ff9e8f', H, RH, (s * .75, -.85, -.25), .010, 5))
    corpo = part('body', ps, (0, .02, .045), raiz)
    for s, l in ((1, 'L'), (-1, 'R')):
        ps = [elitro('#d63a34', C, R, s, top='#ff6a54')]
        for d, r in (((s * .55, -.55, .75), .021), ((s * .95, .15, .55), .023), ((s * .42, .60, .80), .022)):
            ps.append(mancha('#3a2b2b', C, R, d, r, 7, .003))
        part('wing' + l, ps, (0, -.045, .115), corpo)
        part('leg' + l, patas('#3a2b2b', s, .060, (-.05, .02, .08), .035, .125), (s * .06, .02, .04), raiz)
    return raiz


def besouro():
    """Besouro de chifre, costas verde-azuladas."""
    raiz = group('besouro')
    C, R = (0, .045, .050), (.108, .135, .105)
    H, RH = (0, -.105, .068), (.074, .060, .056)
    ps = [ball('#2f3a4a', (.098, .124, .100), C, seg=5, rings=4),
          ball('#2b5d6b', RH, H, seg=6, rings=4, top='#3f8f94')]
    ps += tubo('#e0a24a', [((0, -.140, .090), .018, .018), ((0, -.190, .125), .013, .013), ((0, -.195, .175), .009, .009),
                           ((0, -.170, .215), 0, 0)], 5)
    for s in (1, -1):
        ps += olho((s * .048, -.140, .078), .017, s * .1)
        ps += antenas('#2f3a4a', s, (s * .040, -.140, .045), (s * .075, -.180, .055), .005, .010)
    corpo = part('body', ps, (0, .03, .05), raiz)
    for s, l in ((1, 'L'), (-1, 'R')):
        ps = [elitro('#1f7f78', C, R, s, top='#58cfae'),
              mancha('#c9f5dc', C, R, (s * .50, -.35, .85), .020, 6, .003, 1.5)]
        part('wing' + l, ps, (0, -.040, .125), corpo)
        part('leg' + l, patas('#2f3a4a', s, .060, (-.055, .025, .09), .035, .145), (s * .06, .03, .04), raiz)
    return raiz


def libelula():
    """Origem no centro do torax."""
    raiz = group('libelula')
    ps = tubo('#35b5c6', [((0, -.055, 0), .018, .018), ((0, -.025, .004), .029, .029), ((0, .015, .002), .024, .024),
                          ((0, .040, 0), .012, .012)], 6, cap0=True)
    ps += tubo('#7fe0dc', [((0, .036, 0), .013, .013), ((0, .100, -.002), .012, .012), ((0, .100, -.002), .013, .013)], 5)
    ps += tubo('#2f97b5', [((0, .098, -.002), .014, .014), ((0, .160, -.006), .013, .013), ((0, .205, -.010), .016, .016),
                           ((0, .225, -.012), 0, 0)], 5)
    ps.append(ball('#46c7cf', (.026, .020, .022), (0, -.070, .002), seg=5, rings=3))
    for s in (1, -1):
        c = (s * .024, -.080, .010)
        ps += [ball('#d9534f', (.022, .021, .024), c, seg=5, rings=4),
               mancha('#ffe3dc', c, (.022, .021, .024), (s * .3 + .2, -.7, .7), .008, 4)]
    corpo = part('body', ps, (0, 0, 0), raiz)
    for s, l in ((1, 'L'), (-1, 'R')):
        ps = []
        for pts in (ovo(.012, -.022, .185, .022, 14, 9, .3), ovo(.012, .012, .165, .026, -16, 9, .3)):
            ps += lamina('#8fd3de', pts, s, .001) + lamina('#eafcff', pts, s, .004, .84)
        part('wing' + l, sobe(ps, (0, 0, .024)), (s * .012, 0, .024), corpo)
    return raiz


def vagalume():
    """Origem no centro. glow = luzinha da barriga; halo = brilho em volta (critters.js troca o material)."""
    raiz = group('vagalume')
    H, RH = (0, -.072, .010), (.048, .042, .043)
    ps = tubo('#5b4a52', [((0, -.05, .004), .030, .030), ((0, -.02, .004), .042, .040), ((0, .025, 0), .042, .040)], 7, cap1=True)
    ps.append(ball('#e8745c', RH, H, seg=6, rings=4))
    for s in (1, -1):
        ps += [mancha(OLHO, H, RH, (s * .60, -.8, .12), .013, 6, .003, 1.3),
               mancha('#ffffff', H, RH, (s * .60 + .10, -.8, .26), .005, 4, .006)]
        ps += antenas('#5b4a52', s, (s * .016, -.080, .046), (s * .040, -.120, .085), .004, .009)
    corpo = part('body', ps, (0, 0, 0), raiz)
    part('glow', [ball('#ffe45c', (.043, .060, .042), (0, .055, -.004), seg=5, rings=5)], (0, .055, -.004), corpo)
    part('halo', [ico('#ffe45c', .125, (0, .055, -.004), sub=1)], (0, .055, -.004), corpo)
    for s, l in ((1, 'L'), (-1, 'R')):
        pts = ovo(.010, -.012, .125, .036, -28, 8)
        part('wing' + l, sobe(lamina('#c9b3a8', pts, s, .001) + lamina('#fff3df', pts, s, .004, .8), (0, 0, .040)), (s * .012, -.01, .040), corpo)
    return raiz


def abelha():
    """Origem no centro. Bem gordinha."""
    raiz = group('abelha')
    H, RH = (0, -.088, .008), (.062, .050, .056)
    y0 = [-.060, -.018, .020, .058, .092]
    r = [.054, .072, .074, .058, .030]
    ps = []
    for i in range(4):
        cor = '#ffc93f' if i % 2 == 0 else '#5a4038'
        ps += tubo(cor, [((0, y0[i], 0), r[i], r[i]), ((0, y0[i + 1], 0), r[i + 1], r[i + 1])], 9)
    ps += tubo('#5a4038', [((0, .092, 0), .030, .030), ((0, .135, -.006), 0, 0)], 5)
    ps.append(ball('#ffd663', RH, H, seg=6, rings=4))
    for s in (1, -1):
        d = Vector((s * .52, -.85, .12))
        ps += [mancha(OLHO, H, RH, d, .015, 6, .003, 1.35),
               mancha('#ffffff', H, RH, d + Vector((.07, 0, .14)), .006, 4, .006),
               mancha('#ff9e7d', H, RH, (s * .80, -.80, -.25), .012, 4, .003, .8)]
        ps += antenas('#5a4038', s, (s * .020, -.095, .056), (s * .048, -.135, .098), .005, .011)
    ps.append(sorriso(BOCA, H, RH, -.018, .015, .006, .0035, n=2))
    corpo = part('body', ps, (0, 0, 0), raiz)
    for s, l in ((1, 'L'), (-1, 'R')):
        ps = []
        for pts in (ovo(.006, -.012, .135, .040, 6, 9), ovo(.006, .018, .095, .028, -34, 8)):
            ps += lamina('#a9d8e6', pts, s, .001) + lamina('#f3fcff', pts, s, .004, .82)
        part('wing' + l, sobe(ps, (0, 0, .066)), (s * .010, 0, .066), corpo)
    return raiz


def sapo():
    raiz = group('sapo')
    verde, claro, escuro = '#58ad4a', '#8bd669', '#3f8d3e'
    C, R = (0, 0, .108), (.132, .128, .098)
    ps = [ball(verde, R, C, seg=8, rings=4, top=claro),
          mancha('#f6f3c4', C, R, (0, -1, -.42), .082, 8, .006, .62),
          sorriso('#2f5c34', C, R, .004, .070, .026, .0055, n=3)]
    for s in (1, -1):
        E, RE = (s * .066, -.052, .196), (.042, .040, .042)
        ps += [ball(claro, RE, E, seg=5, rings=4),
               mancha('#fffdf2', E, RE, (s * .22, -1, .18), .031, 7, .003),
               mancha(OLHO, E, RE, (s * .16, -1, .18), .019, 6, .008, 1.2),
               mancha('#ffffff', E, RE, (s * .16 + .22, -1, .48), .007, 4, .013),
               mancha('#ff9e8a', C, R, (s * .85, -1, .10), .017, 5, .003, .8),
               espeto(claro, [(s * .128, -.150, 0), (s * .050, -.160, 0), (s * .055, -.090, 0), (s * .112, -.085, 0)],
                      (s * .080, -.070, .080))]
    ps += [mancha(escuro, C, R, d, r, 6, .002) for d, r in (((.35, .45, 1), .024), ((-.45, .25, 1), .018))]
    corpo = part('body', ps, (0, 0, .02), raiz)
    for s, l in ((1, 'L'), (-1, 'R')):
        part('leg' + l, [ball(verde, (.040, .072, .052), (s * .122, .055, .058), (0, 0, s * -12), seg=5, rings=4, top=claro),
                         espeto(claro, [(s * .105, -.055, 0), (s * .200, -.045, 0), (s * .175, .070, 0), (s * .120, .070, 0)],
                                (s * .140, .060, .035))],
             (s * .110, .080, .050), raiz)
    return raiz


def caracol():
    """Concha em espiral de pe', antenas com olhinhos."""
    raiz = group('caracol')
    pele, claro = '#f0c08a', '#ffe0b5'
    ps = tubo(pele, [((0, .185, .006), 0, 0), ((0, .12, .022), .032, .020), ((0, .02, .030), .048, .030),
                     ((0, -.08, .034), .044, .034), ((0, -.115, .060), .036, .036)], 7, top=claro)
    # concha: disco gordinho de pe', com a espiral desenhada nos dois lados
    C, R = (0, .045, .128), (.056, .094, .094)
    ps.append(ball('#e8744f', (.094, .094, .056), C, (0, 90, 0), seg=8, rings=4))
    for s in (1, -1):
        vs, m = [], 13
        for i in range(m):
            t = i / (m - 1)
            a, d = math.radians(200 - 560 * t), .010 + .066 * t
            for k in (-1, 1):
                q = d + k * (.0045 + .0045 * t)
                y, z = q * math.cos(a), q * math.sin(a)
                x = R[0] * math.sqrt(max(0, 1 - (y * y + z * z) / R[1] ** 2)) + .0035
                vs.append((s * x, C[1] + y, C[2] + z))
        ps.append(poly('#ffd9a0', vs, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) if s > 0 else (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)
                                       for i in range(m - 1)], True))
        ps.append(mancha('#ffd9a0', C, R, (s, 0, 0), .013, 5, .004))
    corpo = part('body', ps, (0, .02, .03), raiz)
    H, RH = (0, -.128, .082), (.046, .042, .044)
    ps = [ball(pele, RH, H, seg=5, rings=4, top=claro), sorriso(BOCA, H, RH, -.008, .016, .007, .0035, n=2)]
    for s in (1, -1):
        p = (s * .038, -.150, .172)
        ps += tubo(pele, [((s * .018, -.128, .110), .010, .010), (p, .007, .007)], 3) + olho(p, .018)
        ps.append(mancha('#ff9e8a', H, RH, (s * .75, -.85, -.05), .010, 5))
    part('head', ps, (0, -.110, .060), corpo)
    return raiz


# ---------- ferramentas e apetrechos (pivo no cabo, pendendo para -Z, como a pa') ----------

TRONCO, MADEIRA, CORAL, OURO, METAL = '#9a6b45', '#d8a56c', '#e2705a', '#ffcf5a', '#8a9aa3'
CORAL2 = '#ff9a80'


def grade(cor, linhas, top=None, vira=False):
    """Superficie lisa por linhas de pontos (todas com o mesmo numero)."""
    m = len(linhas[0])
    fs = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(linhas) - 1) for k in range(m - 1)]
    return poly(cor, [v for l in linhas for v in l], [f[::-1] for f in fs] if vira else fs, True, top)


def virada(cor, vs, fs, fora, top=None):
    """poly com cada face virada para fora(centro)."""
    ok = []
    for f in fs:
        q = [vs[i] for i in f]
        c = sum(q, Vector()) / len(q)
        nor = (q[2] - q[0]).cross(q[3] - q[1])
        ok.append(f if nor.dot(fora(c)) >= 0 else f[::-1])
    return poly(cor, vs, ok, True, top)


def pa():
    """Segurada com as duas maos: origem na travessa do cabo; a face que cava (concava) olha para a frente (-Y)."""
    raiz = group('shovel')
    aco, fio, claro = '#93a5b0', '#eaf1f4', '#cfdbe1'
    # cabo em D: travessa, dois bracos e o no' em que se juntam
    ps = tubo(CORAL, [((x, 0, 0), r, r) for x, r in ((-.066, 0), (-.063, .013), (-.045, .0175), (0, .019), (.045, .0175), (.063, .013), (.066, 0))],
              8, ref=(0, 1, 0), top=CORAL2)
    for s in (-1, 1):
        ps += tubo(MADEIRA, [((s * x, 0, z), r, r) for x, z, r in ((.055, .012, .012), (.056, -.02, .0135), (.045, -.055, .0135), (.022, -.082, .0145), (0, -.10, .016))],
                   7, True, ref=(0, 1, 0), top='#e8bd88')
    # haste torneada, com barriguinha onde a mao de baixo segura
    ps += tubo(MADEIRA, [((0, 0, z), r, r) for z, r in ((-.085, .016), (-.12, .020), (-.17, .0175), (-.25, .0195), (-.33, .0185), (-.42, .0185))], 9, True, top='#e8bd88')
    ps += tubo(OURO, [((0, 0, z), r, r) for z, r in ((-.112, .017), (-.114, .0225), (-.126, .0225), (-.128, .017))], 9, ref=(1, 0, 0))
    # alvado: o tubo de aco que abraca a haste e vira a espinha da lamina
    ps += tubo(aco, [((0, y, z), a, b) for y, z, a, b in ((0, -.375, .0195, .0195), (0, -.378, .025, .025), (0, -.395, .0255, .0255), (0, -.40, .0225, .0225), (0, -.445, .0245, .0235),
                                                          (0, -.475, .026, .014), (.003, -.52, .017, .010), (.007, -.57, .004, .004))], 9, ref=(1, 0, 0), top=claro)
    ps += [ball(OURO, (.0065, .0055, .0065), (0, -.0235, -.418), seg=6, rings=4)]
    # lamina
    Z0, ALT, E = -.452, .232, .0075
    meia = lambda v: .094 * (min(1, (v / .06 + .55) / 1.55) ** .5 if v < .06 else 1) * (1 if v < .5 else math.sqrt(max(0, 1 - ((v - .5) / .5) ** 2.6)))
    def linha(v, d, folga=0.0, us=[k / 6 - 1 for k in range(13)]):
        w = max(.004, meia(v) - folga)
        return [Vector((u * w, .013 - .034 * u * u * min(1, w / .07) - .020 * v * v + d, Z0 - v * (ALT - folga * .9))) for u in us]
    vs = [0, .03, .06, .15, .27, .4, .52, .64, .75, .84, .91, .96, .99]
    ps.append(grade(aco, [linha(v, 0) for v in vs], claro, True))                 # frente (-Y)
    ps.append(grade(aco, [linha(v, E) for v in vs], '#a3b3bc'))        # costas
    borda = [(linha(v, 0)[k], linha(v, E)[k]) for k in (0,) for v in vs] + [(linha(v, 0)[-1], linha(v, E)[-1]) for v in vs[::-1]]
    borda.append(borda[0])
    ps.append(virada(fio, [p for par in borda for p in par], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(borda) - 1)],
                     lambda c: c - Vector((0, c.y, Z0 - .5 * ALT))))
    # fio claro, gasto de cavar: faixa que acompanha o contorno de baixo
    vb = [.05, .15, .27, .4, .52, .64, .75, .84, .91, .96, .99]
    fora = [linha(v, -.0012)[0] for v in vb] + [linha(v, -.0012)[-1] for v in vb[::-1]]
    dentro = []
    for q in fora:
        c = Vector((0, 0, Z0 - .45 * ALT))
        d = Vector((c.x - q.x, 0, c.z - q.z)).normalized() * (.004 + .014 * clamp01((Z0 - q.z) / ALT / .75))
        dentro.append(Vector((q.x + d.x, 0, q.z + d.z)))
    for q in dentro:  # encosta na superficie concava
        v = clamp01((Z0 - q.z) / ALT)
        w = max(.004, meia(v))
        u = max(-1, min(1, q.x / w))
        q.y = .013 - .034 * u * u * min(1, w / .07) - .020 * v * v - .0016
    m = len(fora)
    ps.append(virada(fio, fora + dentro, [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)], lambda c: Vector((0, -1, 0))))
    # degrau para o pe', dobrado nos ombros
    for s in (-1, 1):
        ps += tubo(claro, [((s * x, y, Z0 + z), .0062, .0085) for x, y, z in ((.022, .006, .0), (.045, .002, .001), (.068, -.006, -.001), (.084, -.013, -.007))], 6, True, True, ref=(0, 1, 0))
    part('body', ps, (0, 0, 0), raiz)
    return raiz


def clamp01(v):
    return max(0.0, min(1.0, v))


def rede():
    """Origem na ponta do cabo. Aro no plano XZ; a boca olha para a frente (-Y) e o saco, de fios, fica para tras."""
    raiz = group('net')
    zc, ra, n, FIO = -.655, .165, 14, '#fbfdf6'
    # cabo de madeira com punho enrolado, ponteira e casquilho
    ps = tubo(MADEIRA, [((0, 0, z), r, r) for z, r in ((-.02, .0165), (-.12, .0175), (-.22, .0185), (-.34, .0175), (-.47, .016))], 9, top='#e8bd88')
    ps += tubo(CORAL, [((0, 0, z), r, r) for z, r in ((.036, 0), (.033, .013), (.022, .0205), (.006, .0215), (-.006, .0205), (-.016, .017))], 9, ref=(1, 0, 0), top=CORAL2)
    volta = [((0, 0, z), r, r) for i in range(7) for z, r in ((-.012 - i * .0165, .0185), (-.0195 - i * .0165, .0222))]
    ps += tubo('#3f9a94', volta + [((0, 0, -.13), .0185, .0185)], 9, ref=(1, 0, 0), top='#7fd0c2')
    ps += tubo(OURO, [((0, 0, z), r, r) for z, r in ((-.43, .017), (-.433, .0235), (-.447, .0235), (-.455, .021), (-.478, .0195), (-.492, .014))], 9, ref=(1, 0, 0), top='#ffe49a')
    # aro com emenda em V no casquilho
    aro = [((ra * math.sin(a), 0, zc + ra * math.cos(a)), .0125, .0125) for a in [math.tau * i / 36 for i in range(37)]]
    ps += tubo('#3f9a94', aro, 7, ref=(0, 1, 0), top='#7fd0c2')
    for s in (-1, 1):
        ps += tubo('#3f9a94', [((s * .006, 0, -.475), .010, .010), ((s * .030, 0, -.488), .011, .011), ((s * .062, 0, zc + ra * math.cos(math.asin(.062 / ra))), .0105, .0105)], 6, ref=(0, 1, 0))
    # saco: malha de fios, com o fundo caido para baixo (perto do cabo quando a rede esta' em pe')
    perfil = [(.004, .160, 0), (.060, .157, .004), (.120, .140, .016), (.172, .106, .036), (.205, .060, .056), (.216, .016, .066)]
    ponto = lambda k, i: Vector((perfil[k][1] * math.sin(math.tau * i / n), perfil[k][0], zc + perfil[k][2] + perfil[k][1] * math.cos(math.tau * i / n)))
    for i in range(n):
        ps += tubo(FIO, [(ponto(k, i), .0043, .0043) for k in range(len(perfil))], 3, ref=(1, .3, .2))
    for k in range(1, len(perfil)):
        ps += tubo(FIO, [(ponto(k, i), .0043, .0043) for i in range(n + 1)], 3, ref=(0, 1, 0))
    # costura da boca
    for i in range(n):
        a = math.tau * (i + .5) / n
        ps.append(ball('#ffe49a', (.0085, .0165, .0085), (ra * math.sin(a), .002, zc + ra * math.cos(a)), seg=5, rings=3))
    part('body', ps, (0, 0, 0), raiz)
    group('tip', (0, 0, zc), raiz)
    return raiz


def vara():
    """Vara com cabo de cortica, molinete (lado +Y, embaixo quando aponta para a frente) e no' vazio `tip` na ponta."""
    raiz = group('rod')
    ps = [cone('#d9a878', .026, .023, .20, (0, 0, .03), seg=6, top='#f0cda0'),
          cone(CORAL, .029, .029, .030, (0, 0, .138), seg=6),
          cone(CORAL, .024, .024, .022, (0, 0, -.080), seg=6),
          box(METAL, (.020, .050, .020), (0, .035, -.115)),
          cone(METAL, .044, .044, .014, (.024, .075, -.115), (0, 90, 0), 8),
          cone(METAL, .044, .044, .014, (-.024, .075, -.115), (0, 90, 0), 8),
          cone('#f6f1e4', .034, .034, .040, (0, .075, -.115), (0, 90, 0), 8),
          box('#6b7a83', (.012, .012, .055), (.040, .075, -.135)),
          ball(OURO, .016, (.052, .075, -.162), seg=5, rings=3)]
    ps += tubo('#2f8f8a', [((0, 0, -.55), .0135, .0135), ((0, 0, -.09), .018, .018)], 6)
    ps += tubo('#ffcf5a', [((0, 0, -.575), .0150, .0150), ((0, 0, -.545), .0155, .0155)], 6)
    ps += tubo('#48b3a4', [((0, .004, -.98), .006, .006), ((0, 0, -.57), .0128, .0128)], 5)
    ps.append(ball(CORAL, .014, (0, .004, -.985), seg=5, rings=3))
    for z, r in ((-.30, .020), (-.56, .017), (-.80, .014)):   # passadores da linha
        ps += tubo(OURO, [((0, .012 + r + r * math.sin(a), z + r * math.cos(a)), .004, .004)
                          for a in [math.pi / 3 * i for i in range(7)]], 3, ref=(1, 0, 0))
    part('body', ps, (0, 0, 0), raiz)
    group('tip', (0, .010, -.985), raiz)
    return raiz


def boia():
    """Origem na linha d'agua."""
    raiz = group('bobber')

    def an_(lst):
        return [((0, 0, z), r, r) for z, r in lst]
    ps = tubo('#fffaf0', an_([(-.085, 0), (-.070, .040), (-.035, .070), (0, .078), (.016, .078)]), 12, reto=True)
    ps += tubo('#e84a3f', an_([(.016, .078), (.052, .062), (.076, .034), (.084, .014)]), 12, reto=True, top='#ff7a66')
    ps += tubo('#fffaf0', an_([(.080, .012), (.130, .010)]), 6, reto=True)
    ps.append(ball('#e84a3f', .019, (0, 0, .138), seg=6, rings=4))
    part('body', ps, (0, 0, 0), raiz)
    return raiz


TORSO = [(.200, .139, .121), (.250, .145, .126), (.300, .144, .125), (.350, .140, .120), (.400, .134, .113),
         (.440, .125, .104), (.475, .109, .090), (.500, .088, .074), (.525, .066, .060)]  # z, rx, ry (= personagens.py)
QUADRIL = .16  # altura do pivo do corpo: origem do modelo


def no_torso(a, z, off):
    """Ponto do tronco (a: 0 = frente, 90 = lado, 180 = costas) e a normal para fora."""
    for (z0, x0, y0), (z1, x1, y1) in zip(TORSO, TORSO[1:]):
        if z <= z1:
            break
    t = (z - z0) / (z1 - z0)
    rx, ry, a = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, math.radians(a)
    n = Vector((math.sin(a) / rx, -math.cos(a) / ry, max(0, (z - .43) * 90))).normalized()
    return Vector((rx * math.sin(a), -ry * math.cos(a), z - QUADRIL)) + n * off, n


def bolsa():
    """Bolsa de couro das costas. Origem no pivo do corpo do jogador; body gira pelo fundo, flap pela dobradica
    (em cima, do lado das costas); straps = alcas em volta dos ombros."""
    raiz = group('bag')
    n, y0, z0 = 20, .200, .325 - QUADRIL   # centro da bolsa
    couro, claro, escuro = '#c08a55', '#e6bd88', '#8a5a3a'

    def volta(w, d, z, y=0.0):
        """Retangulo bem arredondado (superelipse)."""
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            c, s = math.cos(a), math.sin(a)
            out.append(Vector((math.copysign(abs(c) ** .62, c) * w, y0 + y + math.copysign(abs(s) ** .62, s) * d, z0 + z)))
        return out
    ps = [loft(couro, [volta(.080, .040, -.112), volta(.106, .056, -.100), volta(.118, .064, -.060), volta(.118, .062, .015),
                       volta(.108, .054, .088)], cap0=True, top=claro),
          loft(escuro, [volta(.109, .055, .080), volta(.112, .058, .084), volta(.112, .058, .098), volta(.106, .052, .101),
                        volta(.098, .046, .098)]),
          loft('#5a3a2a', [volta(.098, .046, .098), volta(.094, .044, .005)], top='#7a5038'),
          loft('#33211b', [volta(.096, .045, .01), volta(.05, .02, .008)], cap1=True)]
    # bolso de fora e bolsinhos dos lados
    ps += [box('#d6a56e', (.150, .034, .088), (0, y0 + .066, z0 - .056), bevel=.014, top='#edc999'),
           box(escuro, (.154, .038, .016), (0, y0 + .066, z0 - .016), bevel=.006),
           ball(OURO, .011, (0, y0 + .087, z0 - .018), seg=5, rings=4)]
    ps += [ball('#b07a48', (.024, .038, .048), (s * .116, y0, z0 - .060), seg=6, rings=5, top='#d9a468') for s in (1, -1)]
    corpo = part('body', ps, (0, y0 - .05, z0 - .11), raiz)

    # aba: sai da dobradica (junto as costas), cobre a boca e desce por fora ate' o bolso
    perfil = [(-.052, .098, .104), (-.046, .114, .112), (0, .124, .119), (.050, .118, .119), (.070, .096, .118),
              (.077, .050, .113), (.077, .010, .096), (.075, -.014, .060)]   # y, z, meia largura
    secoes = []
    for i, (y, z, w) in enumerate(perfil):
        a, b = perfil[max(i - 1, 0)], perfil[min(i + 1, len(perfil) - 1)]
        t = Vector((0, b[0] - a[0], b[1] - a[1])).normalized()
        no = Vector((0, -t.z, t.y))           # para fora: cima e tras
        secoes.append([Vector((x * w, y0 + y, z0 + z)) + no * k for x, k in
                       ((-.94, .007), (-1, .001), (-.94, -.005), (.94, -.005), (1, .001), (.94, .007), (.4, .011), (-.4, .011))])
    ps = [arruma(loft('#a9713f', secoes, cap0=True, cap1=True, top='#d9a468')),
          box(escuro, (.034, .014, .070), (0, y0 + .086, z0 + .012), bevel=.005),
          box(OURO, (.056, .016, .042), (0, y0 + .092, z0 + .018), bevel=.007, top='#ffe08a')]
    part('flap', ps, (0, y0 - .052, z0 + .098), corpo)

    # alcas: fita que sai de tras, passa por cima do ombro e volta por baixo do braco
    ps = []
    for s in (1, -1):
        cam = [(158, .425), (150, .462), (138, .495), (112, .518), (80, .518), (58, .497), (46, .462), (42, .420), (43, .375),
               (50, .330), (64, .295), (84, .275), (108, .266), (135, .264), (152, .268)]
        pts = [no_torso(a, z, .027) for a, z in cam]
        voltas = []
        for i, (c, no) in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)][0] - pts[max(i - 1, 0)][0]).normalized()
            la = t.cross(no).normalized()
            w = .017 if i < 9 else .012  # larga no ombro
            q = [c + la * w - no * .005, c + la * w * .8 + no * .006, c - la * w * .8 + no * .006, c - la * w - no * .005]
            voltas.append([Vector((v.x * s, v.y, v.z)) for v in q])
        ps.append(arruma(loft('#a9713f', voltas, cap0=True, cap1=True, top='#c98f5a')))
        c, no = pts[9]
        ps.append(ball(OURO, .015, ((c + no * .004).x * s, (c + no * .004).y, c.z), seg=5, rings=4))
    part('straps', ps, (0, 0, 0), raiz)
    return raiz


# ---------- montagem ----------

def modelos():
    return [
        ave('pato', 1.0, '#fff0b8', '#ffd964', '#f5bd45', '#f08a3c', '#f08a3c', .042, (0, .200, .215)),
        ave('passarinho', 0.68, '#fff3df', '#5b8fd8', '#3f6fb8', '#f5b03c', '#8a5a44', .026, (0, .290, .190), '#3f6fb8'),
        borboleta('borboleta', '#7a4a6e', '#ff9ec4', '#ffc46b', '#fffdf8'),
        borboleta('borboleta_azul', '#2f3f73', '#5ec3f2', '#8f9cf0', '#fff6c2', cauda=True),
        caranguejo(), joaninha(), besouro(), sapo(), caracol(), libelula(), vagalume(), abelha(),
        pa(), rede(), vara(), boia(), bolsa()]


if __name__ == '__main__':
    reset()
    todos = modelos()
    for i, raiz in enumerate(todos):
        n = 0
        for o in raiz.children_recursive:
            if o.type == 'MESH':
                o.data.calc_loop_triangles()
                n += len(o.data.loop_triangles)
        if i < 12 and n > 350:
            print(f'ATENCAO {raiz.name}: {n} triangulos, limite 350')
        raiz.location.x = i * .8   # assets.js zera a posicao
    bpy.context.view_layer.update()
    export('bichos')
