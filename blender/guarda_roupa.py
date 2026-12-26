"""Guarda-roupa do jogador -> assets/guarda_roupa.glb: bichos (focinho, orelha, cauda, mancha), cabelos, roupas, calcados e enfeites.
Tudo e' feito sobre a MESMA cabeca e o mesmo corpo do jogador (personagens.py): por isso toda peca serve em todo mundo.

Um modelo so' ("guarda_roupa") com um no' por peca, chamado <vaga>_<estilo>-<dono>. Quem veste e' src/outfit.js. Donos e pivos:
  cabeca, rosto (pescoco) | corpo (quadril) | braco, perna, orelha (so' o lado ESQUERDO; o jogo espelha) | cauda
Cores: a pintura e' um codigo, trocado no jogo pela cor escolhida (o escurecido das dobras continua):
  cinza (0,8 = a cor) -> cor 1 | FITA -> cor 2 | TERCEIRA -> cor 3 | PELE -> pele ou pelo. O resto fica como esta'.
Para conferir rapido: SO=chapeu,oculos (comeco do nome) SAIDA=/pasta python guarda_roupa.py
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import personagens as P
from personagens import *
from personagens import _smin
import lib

TERCEIRA = '#3fa9c9'
C1, SOMBRA, FUNDO, CLARO, MEIO, C2, C3 = G_COR, G_SOMBRA, G_FUNDO, G_CLARO, G_MEIO, FITA, TERCEIRA
C2E = '#b55a48'  # cor 2 mais escura
NARIZ, ROSA, OURO, COURO = '#4a2f28', '#f3a79b', '#f2c14e', '#9a6a43'
SO = tuple(filter(None, os.environ.get('SO', '').split(',')))
L = np.linspace
F = cabeca_jogador()
raiz = None
P.LEVE = .8  # pecas pequenas com um quinto a menos de triangulos: todas juntas cabem no orcamento
PIV_ORELHA, PIV_CAUDA = (.165, .010, .965), (0, .115, .235)


def quer(nome):
    return not SO or nome.startswith(SO)


def poe(nome, dono, ps, real=False):
    """Grava uma peca. real: ja' esta' no corpo de verdade (senao, na prancheta)."""
    if not ps:
        return
    if dono == 'braco':
        V, N, C, Q = junta(ps)
        o = parte('arm_', [move((*molda(V, N, MOLDE_BRACO), C, Q), braco_m())], (OMBRO_X, 0, B_OMBRO), raiz)
    elif dono == 'perna':
        o = parte('leg_', [move(junta(ps), T(PERNA_X, 0, 0))], (PERNA_X, 0, B_QUADRIL), raiz)
    elif dono == 'corpo':
        pv = molda(np.array([PIV_CORPO], float), np.array([[0, 0, 1.0]]), MOLDE)[0][0]
        o = parte('leg_', ps, tuple(pv), raiz) if real else parte('roupa', ps, PIV_CORPO, raiz)
    elif dono == 'orelha':
        o = parte('earL', ps, PIV_ORELHA, raiz)
    elif dono == 'cauda':
        o = parte('tail', ps, PIV_CAUDA, raiz)
    else:
        o = parte('hair_x', ps, PIV_CAB, raiz)
    o.name = f'{nome}-{dono}'
    o.data.name = o.name
    o.data.calc_loop_triangles()
    print(f'  {o.name}: {len(o.data.loop_triangles)}')


# ---------- pintura e formas a mais ----------

def funde(k, *fs):
    """O de personagens.py, mas com muitas formas so' faz a conta das que estao perto de cada ponto (cabelo: dezenas)."""
    tudo = P.funde(k, *fs)
    if len(fs) < 6:
        return tudo

    def f(Q):
        if len(Q) < 3000:
            return tudo(Q)
        lado = .06
        blocos, onde = np.unique(np.floor(Q / lado).astype(np.int64), axis=0, return_inverse=True)
        onde = onde.ravel()
        meio = (blocos + .5) * lado
        D = np.stack([g(meio) for g in fs])
        perto = D < D.min(0) + k + lado * 3.2
        d = np.full(len(Q), 9.0)
        for g, usa in zip(fs, perto):
            sel = usa[onde]
            if sel.any():
                e = np.full(len(Q), 9.0)
                e[sel] = g(Q[sel])
                d = _smin(d, e, k)
        return d
    return f


def torno(aneis, cores, seg=20, M=None):
    """O de personagens.py, mas a cor de um trecho pode ser fn(angulo em graus)."""
    if isinstance(cores, str) or callable(cores):
        cores = [cores] * (len(aneis) - 1)
    a = np.arange(seg) * 2 * math.pi / seg
    V = []
    for q in aneis:
        z, rx, ry, cx, cy = (*q, 0, 0)[:5]
        V.append(np.stack([cx + rx * np.sin(a), cy - ry * np.cos(a), np.full(seg, z)], 1))
    fs, fc = [], []
    for i, c in enumerate(cores):
        for j in range(seg):
            l = (j + 1) % seg
            fs.append((i * seg + j, i * seg + l, i * seg + seg + l, i * seg + seg + j))
            fc.append(c((j + .5) * 360 / seg) if callable(c) else c)
    p = monta(np.concatenate(V), fs, fc)
    return move(p, M) if M is not None else p


P.torno = torno  # as mangas e troncos de la' tambem aceitam estampa


def disco(sup, a, z, c, r=.012, n=8, off=.003, ka=None, kz=1.0):
    """Bolinha pintada na superficie sup(a, z, off): ka = graus por metro."""
    ka = ka or 380
    V = [sup(a, z, off)] + [sup(a + ka * r * math.sin(t), z + kz * r * math.cos(t), off) for t in np.arange(n) * 2 * math.pi / n]
    return monta(V, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], [c] * n)


def florzinha(sup, a, z, c, miolo, r=.017, ka=380):
    ps = [disco(sup, a + ka * r * .75 * math.sin(t), z + r * .75 * math.cos(t), c, r * .52, 6, .003, ka) for t in np.arange(5) * 2 * math.pi / 5]
    return ps + [disco(sup, a, z, miolo, r * .42, 6, .0045, ka)]


def flor(petala, miolo, M, r=.034, n=5):
    """A de personagens.py, com menos triangulos (tiaras e colares tem muitas)."""
    ps = [bola((math.cos(a) * r * .72, math.sin(a) * r * .72, 0), (r * .52, r * .52, r * .26)) for a in np.arange(n) * 2 * math.pi / n]
    return [move(massa(petala, P.funde(.004, *ps), 56, .0045, .2, alcance=.01), M), move(torno([(0, r * .36, r * .36), (r * .34, r * .24, r * .24), (r * .44, 0, 0)], miolo, 6), M)]


def no_braco(r0, r1, fim, off=.002):
    """Superficie da manga (angulo, altura negativa, off)."""
    def s(a, z, o):
        r = r1 + (r0 - r1) * (1 - z / fim) + off + o
        t = math.radians(a)
        return (r * math.sin(t), -r * math.cos(t), z)
    return s


def laco(c, x=.026, r=.018, no=None):
    g = funde(.006, bola((x, 0, 0), (x, r * .66, r), G('Y', -14)), bola((-x, 0, 0), (x, r * .66, r), G('Y', 14)), bola((0, -r * .2, 0), (r * .62, r * .72, r * .66)))
    return massa(c, g, 170, max(.005, r * .32), .3, alcance=.015)


def argola(c, r, e, M, n=16, seg=6):
    return tubo(c, [(*(M @ Vector((r * math.cos(t), r * math.sin(t), 0))), e) for t in np.arange(n) * 2 * math.pi / n], seg, 0, True)


# ---------- cabeca de bicho ----------
FRENTE = lambda P_: P_[:, 1] + .02
raso = lambda g: (lambda P_: np.maximum(g(P_ * (1, 0, 1)), FRENTE(P_)))  # desenho visto de frente
PELICULA, MANCHA_OFF = .005, .0080


def pele_de_rosto(reg, c=C2, tris=260, off=PELICULA):
    return massa(c, recorta(.0015, cresce(F, off), reg), tris, .008, 0, F)


def cabeca_bicho():
    """Cranio inteiro (o do jogador nao tem malha onde o cabelo cobre), orelhas de pessoa e nariz."""
    poe('cabeca_lisa', 'cabeca', [massa(PELE, F, 940, .0115, .10, sim=True)])

    def tinge(V, N):
        C = np.tile(cor(PELE), (len(V), 1))
        return C + (cor('#f2a48c') - C) * (.35 * np.clip((-V[:, 1] + .02) / .03, 0, 1))[:, None]
    for nome, extra in (('pessoa', None), ('elfo', gomo([(.285, .02, .775, .034), (.330, .050, .825, .020), (.375, .085, .880, .005)]))):
        ps = []
        for s in (1, -1):
            fora = bola((.278, .012, .762), (.032, .046, .058), G('Y', 12) @ G('Z', -18))
            if extra:
                fora = funde(.02, fora, extra)
            o = massa(PELE, tira(.012, fora, bola((.300, -.020, .764), (.016, .024, .034))), 150, .007, .1, F, tinge)
            ps.append(o if s > 0 else espelha(o))
        poe('orelha_' + nome, 'cabeca', ps)
    poe('nariz', 'cabeca', [massa('#f6bfa0', bola(frente(F, 0, .706, .001)[0], (.017, .015, .014)), 40, .005, 0, F)])


def focinhos():
    def faz(nome, foc, extra=(), pele=None, boca=.640, bm=.052, olho=(.108, .778, .092), bochecha=(.186, .688, .046), pelos=C2, tris=170):
        if quer('focinho_' + nome) or quer('rosto_' + nome):
            ps = [] if foc is None else [massa(pelos, foc, tris, .008, .12, F, alcance=.02)]
            poe('focinho_' + nome, 'cabeca', ps + ([pele_de_rosto(pele)] if pele else []) + list(extra))
            sup = cresce(F, MANCHA_OFF)
            poe_rosto(nome, sup, olho, (funde(0, sup, foc) if foc else sup, boca, bm), bochecha)

    nz = lambda y, z, rx=.022, ry=.015, rz=.015, c=NARIZ: massa(c, bola((0, y, z), (rx, ry, rz)), 48, .005, 0)
    duplo = lambda k=1.0, z=.674: funde(.016, bola((.034 * k, -.236, z), (.047 * k, .040, .038 * k)), bola((-.034 * k, -.236, z), (.047 * k, .040, .038 * k)), bola((0, -.212, z - .026), (.044, .045, .030)))
    bigodes = [tubo(NARIZ, [(s * .085, -.258, .672 + d, .0022), (s * .150, -.262, .676 + d * 2.0, .0016)], 4, 3) for s in (1, -1) for d in (-.008, .008)]
    poe_rosto('pessoa', cresce(F, MANCHA_OFF), (.106, .762, .094), (None, .648, .080), (.178, .682, .046))
    faz('cachorro', funde(.016, bola((0, -.232, .682), (.074, .064, .050)), bola((0, -.200, .648), (.052, .050, .030))), [nz(-.291, .706, .025, .016, .017)])
    faz('gato', duplo(.95), [nz(-.272, .696, .015, .010, .010, '#e98b86'), *bigodes], boca=.650, bm=.048)
    faz('coelho', duplo(1.0), [nz(-.277, .698, .019, .012, .013, '#ef8b8b')], boca=.650, bm=.050)
    baixo = funde(.03, bola((.150, 0, .640), (.125, 9, .075), G('Y', 24)), bola((-.150, 0, .640), (.125, 9, .075), G('Y', -24)), bola((0, 0, .61), (.16, 9, .09)))
    faz('raposa', funde(.03, gomo([(0, -.150, .682, .080), (0, -.270, .688, .040)]), bola((0, -.215, .660), (.062, .055, .040))),
        [nz(-.308, .702, .023, .017, .016)], raso(baixo), olho=(.110, .786, .092))
    faz('urso', bola((0, -.218, .678), (.088, .066, .060)), [nz(-.280, .702, .030, .018, .019)])
    faz('panda', bola((0, -.215, .674), (.074, .058, .050)), [nz(-.268, .694, .026, .016, .016)])
    faz('ovelha', bola((0, -.206, .672), (.070, .062, .048)), [nz(-.265, .692, .018, .010, .010, '#c9796f')], raso(funde(.05, bola((0, 0, .800), (.205, 9, .150)), bola((0, 0, .690), (.165, 9, .100)))), boca=.638)
    cap = funde(.05, recorta(.045, bola((0, -.175, .690), (.135, .180, .082)), plano((0, -1, .12), .418)), bola((0, -.170, .650), (.118, .116, .064)))
    faz('capivara', cap, [massa(NARIZ, bola(frente(cap, s * .042, .728, .004)[0], (.016, .009, .009), G('Y', s * -28)), 30, .005, 0) for s in (1, -1)], boca=.634, bm=.058, olho=(.128, .815, .084), bochecha=(.214, .715, .044), tris=240)
    bocoes = funde(.03, bola((.140, 0, .660), (.115, 9, .085), G('Y', 20)), bola((-.140, 0, .660), (.115, 9, .085), G('Y', -20)), bola((0, 0, .61), (.15, 9, .09)))
    faz('esquilo', duplo(.92), [nz(-.272, .698, .018, .012, .013)], raso(bocoes), boca=.650, bm=.048)
    tom = recorta(.012, gomo([(0, -.18, .690, .066), (0, -.32, .694, .056)]), plano((0, -1, .06), .322))
    faz('porco', tom, [massa(C2E, bola(frente(tom, s * .021, .694, .001)[0], (.010, .006, .016)), 34, .004, 0) for s in (1, -1)], boca=.622, bm=.050, tris=150)
    oculo = lambda rx, rz: funde(.03, bola((.098, 0, .765), (rx, 9, rz)), bola((-.098, 0, .765), (rx, 9, rz)), bola((0, 0, .665), (.140, 9, .080)))
    bico = lambda y=.302, z=.712: massa(C3, funde(.006, bola((0, -.258, z), (.040, .036, .020)), gomo([(0, -.266, z - .002, .018), (0, -y, z - .014, .007)])), 90, .006, .05)
    faz('pinguim', None, [bico()], raso(oculo(.128, .116)), boca=.648, bm=.044)
    faz('coruja', None, [massa(C3, gomo([(0, -.236, .730, .022), (0, -.280, .708, .015), (0, -.284, .684, .005)]), 80, .006, .05)], raso(oculo(.124, .122)), boca=.642, bm=.040)
    faz('tartaruga', bola((0, -.205, .670), (.092, .076, .054)), [massa(NARIZ, bola(frente(bola((0, -.205, .670), (.092, .076, .054)), s * .018, .696, .001)[0], (.006, .005, .007)), 14, .004, 0) for s in (1, -1)],
        raso(bola((0, 0, .610), (.200, 9, .085))), boca=.638)


def poe_rosto(nome, sup, olho, boca, bochecha):
    if quer('rosto_' + nome):
        o = rosto(sup, olho, boca, bochecha, PIV_CAB, raiz)
        o.name = f'rosto_{nome}-rosto'


def manchas():
    def faz(nome, *regs, tris=130, c=C3):
        if quer('mancha_' + nome):
            poe('mancha_' + nome, 'cabeca', [pele_de_rosto(r, c, tris, MANCHA_OFF - .001) for r in regs])
    olho = lambda s, r=(.096, 9, .118): bola((s * .112, 0, .800), r, G('Y', s * 14))
    faz('olho', raso(olho(1)))
    faz('panda', raso(bola((.112, 0, .778), (.086, 9, .102), G('Y', 30))), raso(bola((-.112, 0, .778), (.086, 9, .102), G('Y', -30))))
    faz('mascara', raso(funde(.04, bola((.140, 0, .772), (.130, 9, .078), G('Y', 14)), bola((-.140, 0, .772), (.130, 9, .078), G('Y', -14)))), tris=230)
    risco = lambda x0, z0, x1, z1, r=.017: gomo([(x0, 0, z0, r), (x1, 0, z1, r * .5)])
    lado = [risco(s * x0, z0, s * x1, z1) for s in (1, -1) for x0, z0, x1, z1 in ((.300, .800, .222, .786), (.300, .738, .226, .732))]
    topo = [risco(0, 1.05, 0, .925, .020), risco(.062, 1.04, .050, .940), risco(-.062, 1.04, -.050, .940)]
    faz('listras', *[raso(g) for g in lado + topo], tris=34)
    faz('pintas', *[(lambda q, r: bola(q, r))(na_cabeca(F, a, e), r) for a, e, r in ((24, 40, .030), (-30, 48, .038), (-62, 22, .026), (70, 30, .036), (4, 66, .034), (110, 10, .042), (-108, 28, .046), (150, 34, .044), (-160, 6, .040), (180, 58, .040))], tris=26)
    faz('testa', raso(funde(.02, gomo([(0, 0, 1.06, .052), (0, 0, .90, .034), (0, 0, .74, .020)]))), c=C2)
    faz('siames', raso(funde(.05, bola((0, 0, .705), (.120, 9, .105)), bola((0, 0, .800), (.070, 9, .080)))), tris=170)
    faz('gorrinho', lambda Q: .905 + .10 * np.cos(np.arctan2(Q[:, 0], -Q[:, 1]) * 1) * .55 - .05 * np.exp(-(Q[:, 0] / .05) ** 2) * (Q[:, 1] < 0) - Q[:, 2], tris=300)


def orelhas():
    def faz(nome, ps):
        poe('orelha_' + nome, 'orelha', ps)
    ponta = lambda pts, y0, k, z: massa(C3, recorta(.004, cresce(achata(gomo(curva(pts, 9)), y0, k), .010), plano((0, 0, -1), -z)), 60, .008, 0)
    q = lambda n: quer('orelha_' + n)
    if q('gato'):
        faz('gato', orelha([(.150, .01, .965, .076), (.172, .01, 1.050, .050), (.190, .01, 1.125, .012)], C1, ROSA, 120, .01, 1.8))
    if q('cachorro_caida'):
        faz('cachorro_caida', orelha([(.180, .020, .985, .044), (.262, .020, .965, .058), (.318, .015, .855, .068), (.316, .010, .740, .040)], C3, None, 160, .015, 1.5))
    if q('cachorro_pe'):
        faz('cachorro_pe', orelha([(.155, .01, .960, .070), (.180, .01, 1.060, .054), (.200, -.01, 1.130, .040), (.232, -.030, 1.125, .016)], C1, ROSA, 150, .01, 1.7))
    if q('coelho'):
        faz('coelho', orelha([(.095, 0, .990, .036), (.108, 0, 1.10, .052), (.124, 0, 1.22, .056), (.134, 0, 1.33, .030)], C1, ROSA, 130))
    if q('coelho_caida'):
        faz('coelho_caida', orelha([(.100, 0, 1.00, .036), (.160, 0, 1.085, .050), (.262, 0, 1.075, .054), (.340, 0, .960, .056), (.355, 0, .820, .032)], C1, ROSA, 190))
    if q('raposa'):
        pts = [(.150, .01, .955, .080), (.180, .01, 1.055, .058), (.205, .01, 1.160, .014)]
        faz('raposa', orelha(pts, C1, C2, 130, .01, 1.8) + [ponta(pts, .01, 1.8, 1.088)])
    if q('urso'):
        faz('urso', [massa(C1, tira(.012, bola((.188, .010, 1.000), (.078, .044, .078)), bola((.194, -.040, 1.004), (.045, .034, .045))), 140, .009, .2, alcance=.02), massa(C2, bola((.192, -.008, 1.002), (.045, .012, .045)), 44, .008, 0)])
    if q('panda'):
        faz('panda', [massa(C3, tira(.012, bola((.186, .010, .998), (.074, .042, .074)), bola((.192, -.044, 1.002), (.040, .030, .040))), 140, .009, .2, alcance=.02)])
    if q('ovelha'):
        faz('ovelha', orelha([(.230, .0, .860, .032), (.310, .0, .850, .046), (.385, .0, .795, .028)], C2, ROSA, 120, 0, 1.7))
    if q('capivara'):
        faz('capivara', [massa(C1, tira(.010, bola((.200, .030, .990), (.052, .032, .052), G('Y', 30)), bola((.207, .002, .993), (.028, .018, .028))), 110, .007, .3, alcance=.02)])
    if q('esquilo'):
        pts = [(.150, .02, .955, .062), (.182, .02, 1.040, .048), (.200, .02, 1.115, .020)]
        faz('esquilo', orelha(pts, C1, ROSA, 110, .02, 1.8) + [massa(C3, achata(funde(.006, gomo([(.196, .02, 1.095, .025), (.210, .02, 1.180, .008)]), gomo([(.190, .02, 1.09, .021), (.182, .02, 1.160, .007)])), .02, 1.6), 60, .007, .1)])
    if q('porco'):
        faz('porco', orelha([(.150, .0, .970, .062), (.196, -.02, 1.050, .054), (.226, -.070, 1.052, .034), (.236, -.105, 1.010, .010)], C1, C2, 150, -.02, 1.6))
    if q('coruja'):
        faz('coruja', [massa(C1, funde(.01, gomo([(.135, .0, .985, .044), (.185, .0, 1.075, .026), (.228, .02, 1.140, .006)]), gomo([(.165, .02, .970, .040), (.225, .03, 1.030, .022), (.268, .05, 1.070, .006)])), 130, .008, .2)])
    if q('dragao'):
        faz('dragao', [torno([(0, .040, .040), (.030, .040, .040), (.036, .033, .033), (.066, .032, .032), (.072, .025, .025), (.100, .023, .023), (.140, 0, 0)], [C2, C2E, C2, C2E, C2, C2], 12, T(.120, .0, 1.010) @ G('Y', 18) @ G('X', -12))])


def caudas():
    q = lambda n: quer('cauda_' + n)
    faz = lambda n, ps: poe('cauda_' + n, 'cauda', ps)
    if q('cachorro'):
        faz('cachorro', [massa(C3, gomo(curva([(0, .100, .240, .028), (.010, .190, .280, .036), (.030, .235, .370, .040), (.060, .220, .465, .014)], 9)), 150, .009, .1)])
    if q('curta'):
        faz('curta', [massa(C1, bola((0, .165, .232), (.044, .052, .044)), 80, .008, .1)])
    if q('gato'):
        faz('gato', [massa(C1, gomo(curva([(0, .100, .230, .022), (.015, .210, .215, .023), (.055, .300, .280, .023), (.070, .310, .400, .023), (.030, .300, .490, .022), (-.020, .320, .550, .018)], 16)), 230, .008, .05,
                         pinta=lambda V, N: np.where((V[:, 2] > .478)[:, None], cor(C3), cor(C1)))])
    if q('coelho'):
        faz('coelho', [massa(C2, funde(.01, *[bola((x, .155 + y, .235 + z), .038) for x, y, z in ((0, .030, 0), (.028, .012, .014), (-.028, .012, .014), (0, .012, .036), (0, .014, -.026))]), 150, .008, .4)])
    if q('raposa'):
        rab = gomo(curva([(0, .110, .230, .034), (.050, .235, .230, .070), (.110, .330, .320, .098), (.140, .355, .455, .084), (.135, .335, .580, .016)], 12))
        corte = lambda Q: .430 + .016 * np.sin(np.arctan2(Q[:, 1] - .34, Q[:, 0] - .13) * 5) - Q[:, 2]
        faz('raposa', [massa(C1, recorta(0, rab, lambda Q: -corte(Q)), 200, .010, .15), massa(C2, recorta(0, cresce(rab, .001), corte), 130, .010, .15)])
    if q('esquilo'):
        rab = [(0, .110, .230, .036), (0, .215, .215, .060), (0, .320, .300, .092), (0, .345, .440, .108), (0, .325, .590, .110), (0, .350, .710, .092), (0, .430, .755, .062), (0, .470, .710, .034)]
        faz('esquilo', [massa(C1, gomo(curva(rab, 14)), 320, .012, .12)])
    if q('guaxinim'):
        rab = curva([(0, .110, .230, .030), (.030, .230, .225, .058), (.080, .330, .300, .072), (.105, .360, .425, .066), (.092, .345, .520, .034), (.086, .335, .545, .004)], 58)
        faz('guaxinim', [tubo(C3 if i % 2 else C1, rab[i * 7:i * 7 + 9], 12, 5) for i in range(8)])
    if q('porco'):
        pts = [(.026 * math.sin(t), .128 + t * .0085, .240 + .026 * math.cos(t) - .02, .0115 - t * .0006) for t in L(0, 9, 26)]
        faz('porco', [tubo(C1, pts, 6, 24)])
    if q('dragao'):
        pts = [(0, .090, .230, .050), (0, .200, .170, .044), (.030, .310, .150, .032), (.080, .390, .200, .018)]
        faz('dragao', [massa(C1, gomo(curva(pts, 12)), 180, .009, .1), massa(C2, achata(gomo([(.080, .385, .200, .020), (.100, .420, .262, .034), (.112, .440, .325, .005)]), .41, .6), 60, .008, 0),
                       *[torno([(-.012, .018, .018), (.026, 0, 0)], C2, 6, T(x, y, z) @ G('X', g)) for x, y, z, g in ((0, .170, .232, -25), (.008, .240, .200, -10), (.034, .312, .180, 5))]])


# ---------- cabelos ----------
LINHA = simetrica([(0, 40), (30, 36), (55, 24), (70, 15), (84, 11), (99, 7), (112, -14), (128, -30), (150, -36), (180, -38)])
BAIXA = simetrica([(0, 40), (30, 36), (55, 20), (70, 0), (80, -20), (100, -30), (140, -38), (180, -40)])


def cabelos_novos():
    M = lambda *pts, n=7: mecha(F, pts, n)
    nuca = [M((a, -8, .012, .040), (a, -28, .012, .038), (a + d, -45, .012, .010)) for a, d in ((112, -6), (135, -4), (158, -3), (180, 5), (202, 3), (225, 4), (248, 6))]
    tampa = [bola((s * .272, .015, .775), (.050, .062, .075)) for s in (1, -1)]
    cost = [M((s * 66, 24, .014, .036), (s * 73, 6, .016, .026), (s * 76, -16, .010, .008)) for s in (1, -1)]
    lado = [M((38, 62, .016, .050), (30, 40, .020, .050), (8, 27, .020, .036), (-10, 22, .012, .008)), M((44, 58, .014, .048), (46, 36, .018, .044), (34, 21, .018, .030), (20, 14, .010, .007)),
            M((50, 46, .012, .044), (60, 26, .016, .038), (58, 10, .014, .024), (52, 2, .008, .006)), M((20, 70, .014, .050), (-8, 48, .020, .050), (-32, 31, .018, .038), (-46, 21, .010, .008)),
            M((0, 74, .012, .048), (-36, 50, .018, .048), (-56, 28, .016, .036), (-64, 12, .008, .008))]
    reta = [M((a * .8, 66, .012, .044), (a, 40, .018, .040), (a * 1.02, 24, .018, .032), (a * 1.02, t, .012, .014)) for a, t in ((-54, 7), (-36, 11), (-18, 13), (0, 14), (18, 13), (36, 11), (54, 7))]
    meio = [q for s in (1, -1) for q in (M((s * 4, 72, .012, .048), (s * 20, 48, .020, .048), (s * 42, 28, .020, .038), (s * 56, 10, .012, .010)), M((s * 20, 66, .012, .046), (s * 46, 42, .018, .046), (s * 62, 18, .018, .036), (s * 70, -4, .010, .010)))]

    def faz(nome, fs, tris, extra=(), k=.012, sombra=.42):
        if quer('hair_' + nome):
            poe('hair_' + nome, 'cabeca', [massa(C1, funde(k, *fs), round(tris * .8), .009, sombra, cresce(F, -.004), pinta_cabelo, alcance=.03), *(extra() if callable(extra) else extra)])

    cai = lambda x, y, z1, r=.05, ond=0.0: gomo([(x * (1 + .10 * math.sin(t * 3.0)) + ond * math.sin(t * 13 + x * 9), y * (1 + .16 * math.sin(t * 3)) + ond * .6 * math.cos(t * 13), .86 + (z1 - .86) * t, r * (1 - .72 * max(0, t - .62) / .38)) for t in L(0, 1, 12)])
    # ondulado: comprido, em ondas, repartido no meio
    faz('ondulado', [calota(F, .028, BAIXA), *tampa, *meio, *[cai(x, y, z, r, .018) for x, y, z, r in ((-.225, .10, .43, .062), (-.130, .185, .37, .066), (0, .215, .35, .070), (.130, .185, .37, .066), (.225, .10, .43, .062), (.262, .0, .47, .046), (-.262, .0, .47, .046))]], 1700)
    # black power: nuvem grande e redonda, de cachinhos
    ca = []
    for i in range(70):
        el, az = math.degrees(math.asin(1 - 1.55 * (i + .5) / 70)), (i * 137.508) % 360
        d = min(az, 360 - az)
        if el >= (36 if d < 46 else 36 - (d - 46) * .9 if d < 100 else -12 - (d - 100) * .3):
            ca.append(bola(na_cabeca(F, az, el, .085 + .03 * max(0, math.sin(math.radians(el)))), .062))
    faz('black', [calota(F, .085, simetrica([(0, 42), (40, 36), (70, 14), (95, -2), (120, -22), (180, -32)]), .03), *ca], 2100, k=.010, sombra=.5)
    # dreads: cordoes grossos com contas
    dr = [(a, y) for a, y in ((62, .54), (84, .50), (104, .47), (126, .45), (150, .44), (180, .43), (210, .44), (234, .45), (256, .47), (276, .50), (298, .54))]
    cd = []
    for i, (a, z) in enumerate(dr):
        t = math.radians(a)
        cd.append(gomo(curva([(*na_cabeca(F, a, 45, .02), .030), (*na_cabeca(F, a, 16, .042), .031), (.292 * math.sin(t), -.268 * math.cos(t), .74, .029), (.262 * math.sin(t), -.245 * math.cos(t), z + .06, .026), (.250 * math.sin(t), -.235 * math.cos(t), z, .017)], 9)))
    contas = lambda: [move(P.torno([(-.014, .031, .031), (.014, .031, .031)], C2, 10), T(.254 * math.sin(math.radians(a)), -.238 * math.cos(math.radians(a)), z + .040)) for a, z in dr[::2]]
    faz('dreads', [calota(F, .030, BAIXA), *cd, *[M((a * .7, 70, .014, .034), (a, 46, .024, .032), (a * 1.2, 26, .018, .016)) for a in (-50, -30, -10, 10, 30, 50)]], 1750, contas, .006, .55)
    # samurai: preso em cima, solto atras
    faz('samurai', [calota(F, .026, LINHA), *[M((a, 30, .012, .036), (a * .8, 58, .018, .036), (a * .3, 82, .014, .030)) for a in (-60, -36, -12, 12, 36, 60)], bola((0, .075, 1.125), (.062, .062, .056)), gomo([(0, .080, 1.13, .034), (.012, .150, 1.150, .020), (.02, .190, 1.115, .006)]), *nuca,
                    *[cai(x, y, z, .050) for x, y, z in ((-.150, .175, .52), (0, .210, .48), (.150, .175, .52))]], 1350, lambda: [argola(C2, .046, .014, T(0, .070, 1.082) @ G('X', -8))])
    # mullet
    faz('mullet', [calota(F, .028, LINHA), *lado, *cost, *[M((a, 10, .016, .046), (a, -22, .022, .046), (a, -48, .040, .036), (a + 4, -62, .080, .008)) for a in (118, 138, 158, 180, 202, 222, 242)]], 1350)
    # duas trancas nas costas dos ombros
    tr = []
    for s in (1, -1):
        tr += [gomo(curva([(s * .205, .12, .78, .050), (s * .262, .07, .660, .046), (s * .268, .02, .575, .040)], 6))]
        tr += [bola((s * (.262 - .004 * i) + (.012 if i % 2 else -.012), -.010 - .020 * i, .555 - .034 * i), (.038 - .002 * i, .038 - .002 * i, .032)) for i in range(5)]
        tr.append(gomo([(s * .244, -.108, .375, .020), (s * .242, -.114, .345, .025), (s * .238, -.122, .312, .005)]))
    faz('duas_trancas', [calota(F, .026, BAIXA), *tampa, *reta, *tr], 1600, lambda: [argola(C2, .020, .011, T(s * .244, -.104, .388) @ G('X', -12)) for s in (1, -1)], .009, .5)
    # dois coques
    faz('coquinhos', [calota(F, .026, LINHA), *reta, *cost, *nuca[1:-1], *[bola((s * .165, .02, 1.075), .076) for s in (1, -1)]], 1300, lambda: [argola(C2, .058, .013, T(s * .148, .018, 1.030) @ G('Y', s * 32)) for s in (1, -1)])
    # ondinha lateral, com o lado raspado
    if quer('hair_undercut'):
        r = massa(C1, calota(F, .009, LINHA, .012), 420, .012, 0, cresce(F, -.004), lambda Q, N: np.full((len(Q), 3), .60))
        on = [M((-40, 40, .010, .040), (-20, 62, .030, .052), (20, 60, .044, .056), (50, 36, .040, .048), (62, 12, .024, .012), n=9), M((-60, 50, .010, .044), (0, 84, .034, .058), (70, 54, .044, .056), (80, 22, .030, .040), (78, -2, .016, .008), n=9),
              M((-100, 62, .010, .044), (160, 78, .030, .056), (110, 48, .036, .054), (104, 14, .022, .036), (100, -8, .012, .008), n=9), M((-150, 60, .010, .040), (170, 48, .026, .050), (140, 20, .024, .040), (134, -6, .012, .010), n=8)]
        poe('hair_undercut', 'cabeca', [r, massa(C1, funde(.012, *on), 760, .009, .42, cresce(F, -.004), pinta_cabelo, alcance=.03)])
    # bagunca: mechas para todo lado
    ba = []
    for i in range(30):
        el, az = math.degrees(math.asin(1 - 1.35 * (i + .5) / 30)), (i * 137.508 + 20) % 360
        d = min(az, 360 - az)
        if el > (30 if d < 50 else 30 - (d - 50) * .9 if d < 100 else -15 - (d - 100) * .25):
            g = 26 * math.sin(i * 2.1)
            a, b, c = na_cabeca(F, az, el, -.01), na_cabeca(F, az + g * .5, el - 5, .035), na_cabeca(F, az + g, el - 14 + 10 * math.sin(i * 1.3), .085)
            ba.append(gomo(curva([(*a, .060), (*b, .048), (*c, .006)], 5)))
    faz('bagunca', [calota(F, .028, LINHA), *ba, *lado[:4], *cost], 1500, k=.010)
    # rabo baixo, de lado
    faz('rabo_baixo', [calota(F, .026, LINHA), *lado, *cost, gomo(curva([(.10, .215, .70, .050), (.170, .225, .620, .046), (.225, .150, .560, .044), (.250, .050, .500, .044), (.245, -.030, .420, .034), (.225, -.075, .350, .006)], 12))], 1300,
        lambda: [argola(C2, .042, .014, T(.150, .222, .642) @ G('Y', 60) @ G('X', 20))])
    # repicado: medio, com pontas viradas para fora
    faz('repicado', [calota(F, .028, BAIXA), *tampa, *lado, *[M((a, 30, .014, .048), (a, -6, .026, .048), (a, -32, .036, .042), (a + g, -44, .100, .006)) for a, g in ((66, -4), (84, 4), (104, -4), (126, 5), (150, -4), (180, 4), (210, 4), (234, -5), (256, 4), (276, -4), (294, 4))]], 1600)
    # la': nuvem de ovelha, serve para qualquer um
    nu = []
    for i in range(24):
        el, az = math.degrees(math.asin(1 - 1.45 * (i + .5) / 24)), (i * 137.508) % 360
        d = min(az, 360 - az)
        if el >= (42 if d < 45 else 42 - (d - 45) if d < 95 else -8 - (d - 95) * .28):
            nu.append(bola(na_cabeca(F, az, el, .022), .096 + .012 * math.sin(i * 2.4)))
    nu += [bola(na_cabeca(F, a, e, .022), r) for a, e, r in ((0, 42, .066), (30, 38, .060), (-30, 38, .060), (56, 26, .052), (-56, 26, .052), (76, 8, .044), (-76, 8, .044))]
    faz('la', [calota(F, .032, LINHA), *nu], 900, k=.014, sombra=.35)
    # crista de penas / juba
    ju = [gomo(curva([(*na_cabeca(F, a, e, .0), .062), (*na_cabeca(F, a, e, .075), .050), (*(na_cabeca(F, a, e, .150) + (0, .03, -.03)), .008)], 5)) for a, e in
          [(a, 12 + 34 * math.cos(math.radians(a))) for a in range(-160, 181, 20)] + [(a, -26) for a in (100, 130, 160, 200, 230, 260)]]
    faz('juba', [calota(F, .030, simetrica([(0, 48), (45, 38), (75, 12), (95, -10), (120, -32), (180, -40)])), *ju], 1500, k=.012)


# ---------- roupa de cima ----------

def blusas():
    def faz(nome, corpo, manga_=None, real=False):
        poe('top_' + nome, 'corpo', corpo, real)
        if manga_:
            poe('top_' + nome, 'braco', manga_)
    q = lambda n: quer('top_' + n)
    s0 = no_tronco(.010)
    curta = lambda c=C1, b=None: manga(c, .048, .054, -.092, b)
    longa = lambda c=C1, b=SOMBRA, r=.0: manga(c, .048 + r, .040 + r, -.172, b, .024)
    mc, ml = no_braco(.048, .054, -.092), no_braco(.048, .040, -.172)
    fora = [90, 40, 140]  # angulos do braco que se ve

    if q('pelagem'):
        bar = lambda z: 52 * math.sqrt(max(.02, 1 - ((z - .325) / .165) ** 2))
        faz('pelagem', [torno([(.150, 0, 0), an(.156, -.040), an(.172, -.014), an(.206, .002), an(.255, .007), an(.300, .008), an(.350, .008), an(.400, .006), an(.450, .004), an(.500, .003), an(.545, .001)], PELE, 20),
                        pano(lambda u, z, o: no_tronco(.0115)(u * bar(z), z, o), L(-1, 1, 9), L(.172, .478, 9), C2, .006)])
    if q('bolinhas'):
        c = corpo_blusa([(.6, C1)], barra=SOMBRA, gola=C2)
        c += [disco(s0, a + (18 if i % 2 else 0), z, C2, .0115, off=.0025) for i, z in enumerate((.262, .308, .354, .400, .446)) for a in range(0, 360, 36)]
        faz('bolinhas', c, [curta(C1, C2)] + [disco(mc, a + 25 * i, z, C2, .0115, off=.002, ka=1050) for i, z in enumerate((-.022, -.058)) for a in range(0, 360, 60)])
    if q('xadrez'):
        zs = [.246, .270, .294, .318, .342, .366, .390, .414, .438, .462, .486, .6]
        tom = lambda i: (lambda a: ((CLARO, MEIO), (MEIO, C1))[i % 2][int(a // 15) % 2])
        c = corpo_blusa([(z, tom(i)) for i, z in enumerate(zs)], barra=C1, gola=C1, seg=24)
        c += [pano(no_tronco(.0135), L(-6, 6, 3), L(.222, .505, 7), C1, .006), *[botao(no_tronco(.0145), 0, z, CREME, .0062) for z in (.250, .305, .360, .415, .468)]]
        g = no_tronco(.020)
        for s in (1, -1):
            c.append(pano(lambda u, v, o: g(s * (4 + u * 174), .505 + .034 * v - .040 * max(0, 1 - u * 5) * (1 - v), o + .010 * (1 - v)), L(0, 1, 13) if s > 0 else L(1, 0, 13), L(0, 1, 3), C1))
        faz('xadrez', c, [torno([(-.142, .030, .030), (-.172, .032, .032), (-.173, .044, .044), (-.150, .044, .044), (-.148, .040, .040), *[(z, r, r) for z, r in ((-.124, .041), (-.108, .042), (-.092, .043), (-.070, .044), (-.035, .046), (0, .048))], (.023, .042, .042), (.040, .026, .026), (.048, 0, 0)],
                                  [C1] * 4 + [tom(i) for i in range(9)], 12)])
    if q('florida'):
        c = corpo_blusa([(.6, C1)], .014, .205, gola=SOMBRA)
        c += [p for a, z in ((38, .262), (-30, .300), (-62, .400), (56, .352), (100, .290), (-100, .335), (150, .400), (205, .300), (165, .250), (250, .425), (20, .420), (118, .440)) for p in florzinha(no_tronco(.014), a, z, C2, '#ffe08a', .021)]
        c += [disco(no_tronco(.014), a, z, CLARO, .008, 6) for a, z in ((8, .335), (-10, .245), (80, .425), (-80, .270), (130, .345), (182, .350), (-130, .265), (-45, .455))]
        c += [pano(no_tronco(.0165), L(-5, 5, 3), L(.210, .470, 6), SOMBRA, .006), *[botao(no_tronco(.0175), 0, z, CREME, .006) for z in (.240, .300, .360, .420)]]
        g = no_tronco(.024)
        for s in (1, -1):
            c.append(pano(lambda u, v, o: g(s * (6 + u * 60), .470 + .055 * u + .032 * v, o + .006 * (1 - v)), L(0, 1, 7) if s > 0 else L(1, 0, 7), L(0, 1, 3), CLARO))
        faz('florida', c, [manga(C1, .052, .062, -.098, SOMBRA)] + [p for a, z in ((60, -.040), (180, -.050), (300, -.045)) for p in florzinha(no_braco(.052, .062, -.098), a, z, C2, '#ffe08a', .019, 950)])
    if q('marinheiro'):
        c = corpo_blusa([(.6, C1)], barra=C2)
        g = no_tronco(.021)
        # gola quadrada nas costas e em V na frente, com friso
        gz = lambda a: .505 - .115 * (1 if abs(a) > 118 else max(0, 1 - abs(a) / 62) * .95 + .10)
        c.append(pano(lambda a, u, o: g(a, gz(a) + (.535 - gz(a)) * u, o + .008 * (1 - u)), [-180, -150, -126, -119, -116, -90, -62, -40, -20, -3, 3, 20, 40, 62, 90, 116, 119, 126, 150, 180], [0, .12, .20, .34, .62, 1], lambda i, j: C2 if j != 1 else CREME, .008))
        c.append(move(laco(C2E, .034, .022), T(0, -.128, .425)))
        c += [massa(C2E, gomo([(0, -.130, .420, .010), (s * .022, -.142, .372, .013)]), 40, .006, 0) for s in (1, -1)]
        faz('marinheiro', c, [longa(C1, C2), torno([(-.122, .0445, .0445), (-.121, .0475, .0475), (-.112, .0475, .0475), (-.111, .0445, .0445)], C2, 10)])
    if q('tricot'):
        s = no_tronco(.018)
        c = corpo_blusa([(.6, C1)], .018, .205, barra=SOMBRA, seg=24)
        zz = lambda z0, h, w, cc: pano(lambda a, v, o: s(a, z0 + h * abs(((a / w) % 2) - 1) + v, o + .003), L(-180, 180, 49), [-w * .0 - .010, .010], cc, .004)
        c += [zz(.385, .036, 15, C2), zz(.345, .036, 15, CREME), zz(.270, .030, 15, C2)]
        c.append(torno([an(.500, .010), an(.502, .026), an(.545, .024), an(.552, .012), an(.545, .000)], [SOMBRA, SOMBRA, MEIO, MEIO], 20))
        faz('tricot', c, [longa(C1, SOMBRA, .008), torno([(-.094, .049, .049), (-.093, .054, .054), (-.072, .055, .055), (-.071, .050, .050)], C2, 10)])
    if q('jaqueta'):
        c = corpo_blusa([(.6, C2)], .008, .222, gola=C2E)
        sc = no_tronco(.024)
        ab = lambda z: 10 + 20 * max(0, (z - .36) / .16)
        c.append(pano(lambda u, z, o: sc(ab(z) + (360 - 2 * ab(z)) * u, z, o + .006 * math.sin(min(1, max(0, (z - .235) / .1)) * math.pi)), L(0, 1, 29), [.232, .262, .30, .35, .40, .45, .50, .520], C1))
        c.append(pano(lambda u, z, o: no_tronco(.027)(12 + 336 * u, z, o), L(0, 1, 27), [.212, .222, .232, .242, .252], lambda i, j: (SOMBRA, CREME, SOMBRA, SOMBRA)[j]))
        c.append(gola_alta(SOMBRA, .030))
        for s in (1, -1):
            c.append(pano((lambda s: lambda u, z, o: no_tronco(.030)(s * 52 + u, z + s * u * .0006, o))(s), L(-4, 4, 3), L(.290, .345, 3), SOMBRA, .006))
            c += [botao(no_tronco(.030), s * (ab(z) + 4), z, CREME, .0070) for z in (.275, .325, .375)]
        faz('jaqueta', c, [manga(CREME, .054, .047, -.172, SOMBRA, .024)])
    if q('quimono'):
        c = corpo_blusa([(.6, C1)], .014, .30, seg=24)
        c.append(torno([an(.17, .010, 1, .200), (.130, .165, .178), (.110, .178, .196), (.108, .183, .202), (.124, .181, .200), (.18, .176, .190), (.22, .170, .176), (.265, .162, .156), an(.312, .014)], [FUNDO, FUNDO, C2, C2, C1, C1, C1, C1], 28))
        c.append(torno([an(.300, .012), an(.302, .024), an(.372, .024), an(.374, .012)], C2, 24))
        c.append(torno([an(.328, .022), an(.329, .029), an(.345, .029), an(.346, .022)], CREME, 24))
        g = no_tronco(.020)
        c.append(pano(lambda u, v, o: g(-52 + 74 * u, .528 - .152 * u + v, o), L(0, .60, 7), [-.014, .014], CREME))
        c.append(pano(lambda u, v, o: g(52 - 74 * u, .528 - .152 * u + v, o + .004), L(1, 0, 9), [-.014, .014], CREME))
        c.append(pano(no_tronco(.020), L(50, 310, 15), L(.500, .540, 3), CREME))
        c.append(massa(C2, funde(.01, bola((.034, .158, .345), (.040, .024, .034), G('Y', -16)), bola((-.034, .158, .345), (.040, .024, .034), G('Y', 16)), bola((0, .165, .340), (.018, .024, .022))), 160, .009, .3))
        st = lambda a, z, o: ((np.interp(z, [.11, .124, .18, .22, .265], [.183, .182, .177, .171, .163]) + o) * math.sin(math.radians(a)), -(np.interp(z, [.11, .124, .18, .22, .265], [.202, .201, .191, .177, .157]) + o) * math.cos(math.radians(a)), z)
        c += [p for a, z in ((38, .175), (-60, .215), (-130, .165), (110, .205), (178, .180), (-12, .225)) for p in florzinha(st, a, z, CLARO, C2, .022, 320)]
        faz('quimono', c, [torno([(-.140, .040, .034), (-.176, .066, .052), (-.180, .078, .062), (-.166, .078, .062), (-.164, .074, .059), (-.110, .064, .054), (-.070, .056, .051), (0, .050, .050), (.028, .040, .040), (.050, 0, 0)], [FUNDO, C2, C2, C2, C1, C1, C1, C1, C1], 14)])
    if q('esportiva'):
        c = corpo_blusa([(.6, C1)], barra=C2, gola=C2)
        c += [pano(no_tronco(.0125), L(s * 90 - 11, s * 90 + 11, 4), L(.240, .470, 7), C2, .006) for s in (1, -1)]
        for a0, k in ((0, 1), (180, 1.5)):  # numero 7 nas costas, pequeno na frente
            sup = lambda x, z, o, a0=a0, k=k: no_tronco(.0135)(a0 + x * 400 * k, .375 + z * k + (.02 if a0 else 0), o)
            c.append(pano(lambda x, z, o: sup(x, z, o), L(-.022, .022, 3), [.022, .036], CREME, .004))
            c.append(pano(lambda u, z, o: sup(.022 - .030 * (1 - (z + .036) / .058) + u, z, o), [-.014, 0], L(-.036, .024, 4), CREME, .004))
        faz('esportiva', c, [curta(C1, C2)] + [pano(lambda a, z, o: mc(a, z, o + .001), L(78, 102, 3), L(-.070, -.004, 3), C2, .004)])
    if q('capa_chuva'):
        ab = lambda z: 5
        sj = lambda off: (lambda a, z, o: (lambda b: (b[0] * (1 + .30 * max(0, .28 - z) / .1), b[1] * (1 + .36 * max(0, .28 - z) / .1), z))(no_tronco(off)(a, max(z, .20), o)))
        c = [torno([(q_[0], q_[1], q_[2]) for z in (.500, .140, .132, .128, .150, .20, .25, .30, .36, .42, .47, .51, .530) for q_ in [(z, abs(sj(.012 if i_ in (0, 1) else .020)(90, z, 0)[0]), abs(sj(.012 if i_ in (0, 1) else .020)(0, z, 0)[1])) for i_ in [0 if z in (.140,) else 2]]][1:], [FUNDO, SOMBRA, SOMBRA] + [C1] * 8, 26)]
        c.append(pano(sj(.023), L(-9, 9, 4), L(.136, .505, 9), SOMBRA, .006))
        c += [botao(sj(.026), 0, z, C2, .0105) for z in (.185, .255, .325, .395, .465)]
        c += [pano(sj(.025), L(s * 48 - 15, s * 48 + 15, 5), [.225, .262, .276], lambda i, j: C1 if j == 0 else SOMBRA, .006) for s in (1, -1)]
        capuz = tira(.012, bola((0, .075, .530), (.150, .105, .062)), bola((0, -.020, .575), (.115, .110, .075)))
        c.append(massa(C1, funde(.02, capuz, gomo([(math.sin(a) * .105, -.018 - math.cos(a) * .080, .508 + .012 * abs(math.sin(a)), .021) for a in L(-1.9, 1.9, 9)])), 340, .010, .35))
        faz('capa_chuva', c, [manga(C1, .056, .050, -.168, SOMBRA, .022)])
    if q('vestido_flor'):
        c = [torno([an(.30, .004), an(.312, .010), an(.345, .008), an(.39, .010), an(.445, .010), an(.470, .010), an(.500, .010), an(.520, .010)], C1, 26)]
        c.append(torno([an(.17, .010, 1, .200), (.130, .200, .210), (.118, .232, .244), (.116, .238, .250), (.128, .236, .247), (.160, .222, .231), (.162, .214, .222), (.200, .200, .202), (.24, .182, .176), (.275, .166, .152), an(.312, .010)],
                       [FUNDO, FUNDO, C2, C2, C2, FUNDO, C1, C1, C1, C1], 30))
        c.append(torno([an(.300, .010), an(.303, .021), an(.328, .021), an(.331, .010)], C2, 24))
        sa = lambda a, z, o: ((np.interp(z, [.162, .20, .24, .275], [.214, .200, .182, .166]) + o) * math.sin(math.radians(a)), -(np.interp(z, [.162, .20, .24, .275], [.222, .202, .176, .152]) + o) * math.cos(math.radians(a)), z)
        c += [p for i, a in enumerate(range(0, 360, 40)) for p in florzinha(sa, a + 12, .204 + .032 * (i % 2), CLARO, C2, .021, 300)]
        c += [p for a, z in ((24, .400), (-34, .440), (-70, .380), (76, .430), (140, .400), (215, .430), (185, .370)) for p in florzinha(s0, a, z, CLARO, C2, .015)]
        c += [torno([an(.505, .008), an(.507, .018), an(.530, .016), an(.536, .004)], CLARO, 22)]
        faz('vestido_flor', c, [torno([(-.060, .036, .036), (-.066, .056, .056), (-.056, .062, .062), (-.044, .060, .060), (-.030, .062, .062), (0, .060, .060), (.030, .046, .046), (.054, 0, 0)], [C2, C2, C2] + [C1] * 4, 14)])
    if q('pijama'):
        fa = lambda a: C1 if int(a // 15) % 2 else CLARO
        c = corpo_blusa([(.6, fa)], .014, .205, barra=C2, seg=24)
        c += [pano(no_tronco(.0185), L(-6, 6, 3), L(.212, .480, 6), C2, .006), *[botao(no_tronco(.0195), 0, z, CREME, .008) for z in (.250, .320, .390)], pano(no_tronco(.019), L(26, 54, 4), L(.365, .425, 3), C2, .006)]
        g = no_tronco(.024)
        for s in (1, -1):
            c.append(pano(lambda u, v, o: g(s * (5 + u * 172), .478 + .050 * min(1, u * 3) + .030 * v, o + .006 * (1 - v)), L(0, 1, 13) if s > 0 else L(1, 0, 13), L(0, 1, 3), C2))
        faz('pijama', c, [manga(lambda a: C1 if int(a // 36) % 2 else CLARO, .052, .048, -.170, C2, .022)])
    if q('heroi'):
        c = corpo_blusa([(.6, C1)], .007, .224, gola=C2)
        st = no_tronco(.0095)
        pts = [(0, .000)] + [((.052 if i % 2 == 0 else .023) * math.sin(i * math.pi / 5), (.052 if i % 2 == 0 else .023) * math.cos(i * math.pi / 5)) for i in range(10)]
        c.append(monta([st(x * 430, .405 + z, .002) for x, z in pts], [(0, 1 + (i + 1) % 10, 1 + i) for i in range(10)], [C2] * 10))
        c.append(torno([an(.232, .006), an(.234, .018), an(.262, .018), an(.264, .006)], C2, 22))
        c.append(botao(no_tronco(.018), 0, .248, OURO, .017))
        faz('heroi', c, [manga(C1, .046, .036, -.130), torno([(-.176, .034, .034), (-.178, .046, .046), (-.120, .049, .049), (-.118, .040, .040)], C2, 12)])


def gola_alta(c, off):
    g = no_tronco(off - .006)
    return pano(lambda u, v, o: g(16 + 328 * u, .496 + .050 * v, o + .006 * math.sin(v * math.pi)), L(0, 1, 21), L(0, 1, 4), c, .010)


# ---------- roupa de baixo e calcados ----------

def calcas():
    def faz(nome, quad, perna=None):
        poe('bottom_' + nome, 'corpo', quad)
        if perna:
            poe('bottom_' + nome, 'perna', perna)
    q = lambda n: quer('bottom_' + n)
    zs = lambda z0: [z for z in (.150, .185, .215, JOELHO, .270, .310) if z > z0 + .040]

    def tubo_calca(c, z0, r0, r1=.063, barra=None, boca=0.0, seg=14):
        b = barra or (c if isinstance(c, str) else C1)
        def a(z, o=0.0):
            r = np.interp(z, [z0, z0 + .12, B_QUADRIL], [r0 + boca, r0, r1]) + o
            return (z, r, r * np.interp(z, [.180, .340], [1.0, 1.22]))
        m = zs(z0) + [B_QUADRIL]
        return torno([(z0 + .032, .030, .030), (z0 + .03, *a(z0, -.010)[1:]), a(z0, -.008), (z0 - .001, *a(z0, .004)[1:]), a(z0 + .020, .004), a(z0 + .023), *[a(z) for z in m], (.420, r1 * .80, r1 * .95), (.432, r1 * .45, r1 * .50)],
                     [b] * 5 + ([c(i) if not isinstance(c, str) and c.__name__ == 'faixa' else c for i in range(len(m) + 2)]), seg)

    def saia(z0, r0, meio, cs_barra, cor_, k=1.29, seg=30):
        ans = [an(.165, .004, 1, .185), (z0 + .008, r0 - .012, r0 * k - .012), (z0 - .001, r0, r0 * k), (z0 + .004, r0 + .004, r0 * k + .004), (z0 + .020, r0 + .001, r0 * k + .001)]
        ans += [(z, r, r * k) for z, r in meio]
        return torno(ans + [an(.222, .004), an(.248, -.010)], [FUNDO, FUNDO, cs_barra, cs_barra] + [cor_] * (len(meio) + 1) + [SOMBRA], seg)
    base = [quadril(SOMBRA, .001)]
    MEIO_S = [(.127, .190), (.146, .176), (.166, .163), (.190, .154)]

    if q('pelagem'):
        faz('pelagem', [quadril(PELE, .003)], [torno([(.196, .030, .030), (.202, .0375, .0375), (.215, .038, .038), (JOELHO, .041, .042), (.270, .046, .048), (.320, .056, .062), (B_QUADRIL, .061, .072), (.420, .048, .058), (.432, .026, .030)], PELE, 12)])
    if q('xadrez'):
        def faixa(i):
            return lambda a: ((CLARO, C1), (C1, SOMBRA))[i % 2][int(a // 30) % 2]
        faz('xadrez', [quadril(C1)], [tubo_calca(faixa, .110, .056, barra=C2, seg=12)])
    if q('pantalona'):
        faz('pantalona', [quadril(C1), torno([an(.226, .004), an(.228, .014), an(.248, .014), an(.250, .002)], C2, 20)], [tubo_calca(C1, .070, .056, .066, SOMBRA, .024, 16)])
    if q('legging'):
        def faixa(i):
            return C2 if i % 2 else C1
        faz('legging', [quadril(C1, .003)], [torno([(z, r, r * np.interp(z, [.18, .34], [1, 1.18])) for z, r in ((.120, .034), (.121, .038), (.142, .039), (.144, .039), (.166, .040), (.168, .040), (.190, .042), (.192, .042), (.215, .044), (.217, .044), (JOELHO, .046), (.244, .046), (.270, .049), (.272, .049), (.300, .053), (.302, .053), (.335, .057), (.337, .057), (B_QUADRIL, .060), (.420, .048), (.432, .026))],
                                                                       [C1, C1] + [C2 if (i // 2) % 2 else C1 for i in range(18)], 12)])
    if q('cargo'):
        bolso = lambda a, z, o: ((.060 + o) * math.sin(math.radians(a)), -(.068 + o) * math.cos(math.radians(a)), z)
        faz('cargo', [quadril(C1, .008), torno([an(.226, .006), an(.227, .022), an(.247, .022), an(.249, .004)], COURO, 20), botao(no_tronco(.022), 0, .237, OURO, .012)],
            [tubo_calca(C1, .104, .054, .066, SOMBRA), pano(bolso, L(62, 128, 5), [.218, .262, .276], lambda i, j: C1 if j == 0 else SOMBRA, .010), botao(bolso, 95, .268, CREME, .006)])
    if q('plissada'):
        def prega(z0, r0, meio):
            n = 48
            V, fs, fc = [], [], []
            linhas = [(z0 + .010, r0 - .014, 1), (z0, r0, 1)] + [(z, r, 1) for z, r in meio] + [(.222, .143, 0)]
            for z, r, dobra in linhas:
                for j in range(n):
                    t = j * 2 * math.pi / n
                    rr = r + (.0075 if j % 3 == 0 else -.0065 if j % 3 == 2 else .002) * dobra * min(1, (.235 - z) / .06)
                    k = 1.24 if z < .2 else .92
                    V.append((rr * math.sin(t), -rr * k * math.cos(t), z))
            for i in range(len(linhas) - 1):
                for j in range(n):
                    l = (j + 1) % n
                    fs.append((i * n + j, i * n + l, i * n + n + l, i * n + n + j))
                    fc.append(FUNDO if i == 0 else C2 if i == 1 else SOMBRA if j % 3 == 2 else C1 if j % 3 else MEIO)
            return monta(V, fs, fc)
        faz('plissada', base + [prega(.112, .198, [(.121, .194), (.146, .180), (.170, .166), (.195, .155)]), torno([an(.208, .000), an(.212, .004), an(.234, .004), an(.250, -.008)], SOMBRA, 24)])
    if q('tule'):
        def babado(z0, r, c, fase):
            n = 48
            V, fs = [], []
            for (z, k, on) in ((.215, .62, 0), (z0 + .030, .86, .5), (z0, 1, 1), (z0 + .006, .97, 1), (.205, .58, 0)):
                for j in range(n):
                    t = j * 2 * math.pi / n
                    V.append((r * k * math.sin(t), -r * k * 1.12 * math.cos(t), z + .0045 * on * math.sin(t * 8 + fase)))
            for i in range(4):
                for j in range(n):
                    l = (j + 1) % n
                    fs.append((i * n + j, i * n + l, i * n + n + l, i * n + n + j)[::-1] if i < 2 else (i * n + j, i * n + l, i * n + n + l, i * n + n + j)[::-1])
            return monta(V, [f[::-1] for f in fs], [c] * len(fs))
        faz('tule', base + [babado(.118, .222, MEIO, 0), babado(.142, .236, C1, 2), babado(.168, .228, CLARO, 4), torno([an(.206, .002), an(.210, .012), an(.240, .012), an(.248, -.006)], C2, 24)])
    if q('saia_bolinhas'):
        st = lambda a, z, o: ((np.interp(z, [.112, .127, .146, .166, .190, .222], [.201, .190, .176, .163, .154, .144]) + o) * math.sin(math.radians(a)), -(np.interp(z, [.112, .127, .146, .166, .190, .222], [.259, .245, .227, .210, .199, .128]) + o) * math.cos(math.radians(a)), z)
        faz('saia_bolinhas', base + [saia(.112, .200, MEIO_S, C2, C1)] + [disco(st, a + 15 * (i % 2), z, C2, .0125, off=.0035, ka=300, kz=(.5, 1.2)[i]) for i, z in enumerate((.146, .182)) for a in range(0, 360, 30)])
    if q('hakama'):
        faz('hakama', base + [saia(.086, .206, [(.112, .196), (.140, .184), (.166, .170), (.190, .156)], C1, lambda a: SOMBRA if int(a // 12) % 3 == 0 else C1, 1.34),
                              torno([an(.214, .004), an(.215, .023), an(.248, .023), an(.251, .002)], C2, 22), move(laco(C2, .032, .018), T(0, -.150, .234))])
    if q('macaquinho'):  # bermuda fofa, com punho
        faz('macaquinho', [quadril(C1, .012)], [torno([(.292, .040, .046), (.262, .046, .050), (.258, .053, .058), (.272, .055, .060), (.276, .054, .058), (.292, .070, .078), (.330, .074, .086), (B_QUADRIL, .070, .084), (.420, .054, .064), (.432, .028, .032)], [FUNDO, C2, C2, C2] + [C1] * 5, 14)])


def calcados():
    q = lambda n: quer('sapato_' + n) or quer('perna')
    faz = lambda n, ps: poe('sapato_' + n, 'perna', ps)
    if quer('perna'):
        poe('perna_nua', 'perna', [canela(PELE, .060)])
    if q('pata'):
        faz('pata', pata(PELE, NARIZ))
    if q('pe'):
        f = recorta(.008, funde(.030, bola((0, -.052, .028), (.040, .058, .030)), bola((0, .008, .042), (.034, .038, .040)), gomo([(0, .004, .06, .032), (0, 0, .150, .031)])), plano((0, 0, -1), 0))
        ded = funde(.004, *[bola((x, y, .017), r) for x, y, r in ((-.022, -.104, .0175), (-.002, -.106, .0135), (.014, -.100, .0125), (.027, -.090, .0115))])
        faz('pe', [massa(PELE, funde(.004, f, ded), 260, .007, .25, alcance=.012)])
    if q('bota'):
        faz('bota', bota(C1, '#5b463c', .175, SOMBRA) + [argola(C2, .048, .008, T(0, .004, .118), 14, 5), move(torno([(-.004, .013, .013), (.004, .011, .011), (.006, 0, 0)], OURO, 8), T(.047, .004, .118) @ G('Y', 90))])
    if q('galocha'):
        faz('galocha', bota(C1, C2, .190) + [torno([(.176, .046, .046, 0, .006), (.178, .0505, .0505, 0, .006), (.194, .0515, .0515, 0, .006), (.196, .038, .038, 0, .006)], C2, 14)])
    if q('sandalia'):
        so = [torno([(0, 0, 0, 0, -.026), (0, .044, .076, 0, -.026), (.004, .049, .082, 0, -.026), (.016, .049, .082, 0, -.026), (.020, .045, .078, 0, -.026), (.020, 0, 0, 0, -.026)], COURO, 16)]
        f = funde(.030, bola((0, -.052, .044), (.038, .056, .030)), bola((0, .008, .056), (.034, .038, .040)), gomo([(0, .004, .07, .032), (0, 0, .150, .031)]))
        f = recorta(.004, f, plano((0, 0, -1), -.018))
        tira_ = lambda reg, c: massa(c, recorta(.003, cresce(f, .006), reg), 80, .006, 0, f)
        faz('sandalia', so + [massa(PELE, f, 200, .008, .15, alcance=.012), tira_(lambda Q: np.abs(Q[:, 1] + .066) - .017, C1), tira_(lambda Q: np.maximum(np.abs(Q[:, 2] - .086 + Q[:, 1] * .3) - .010, -9), C1)])
    if q('sapatilha'):
        f = funde(.035, bola((0, -.054, .036), (.044, .054, .034)), bola((0, .010, .046), (.042, .046, .042)))
        f = recorta(.005, f, plano((0, 0, -1), -.006), lambda Q: Q[:, 2] - (.050 + .9 * np.maximum(0, Q[:, 1] - .01)))
        pe = funde(.03, bola((0, -.045, .040), (.036, .046, .032)), gomo([(0, .006, .05, .036), (0, 0, .150, .032)]))
        faz('sapatilha', [massa(C1, f, 170, .007, .1), massa(PELE, recorta(.006, pe, plano((0, 0, -1), -.030)), 130, .008, .1), torno([(0, 0, 0, 0, -.022), (0, .040, .072, 0, -.024), (.010, .045, .080, 0, -.024), (.026, .042, .076, 0, -.024), (.030, .020, .050, 0, -.024)], SOMBRA, 16), move(laco(C2, .015, .012), T(0, -.078, .066) @ G('X', 35))])
    if q('pantufa'):
        f = recorta(.010, funde(.035, bola((0, -.050, .046), (.060, .072, .050)), bola((0, .010, .058), (.054, .054, .056))), plano((0, 0, -1), 0))
        ore = [massa(C1, gomo([(s * .022, -.046, .085, .013), (s * .034, -.040, .128, .016), (s * .040, -.030, .158, .008)]), 60, .006, .1) for s in (1, -1)]
        faz('pantufa', [massa(C1, f, 240, .009, .2), *ore, torno([(.090, .046, .046, 0, .012), (.092, .055, .055, 0, .012), (.112, .054, .054, 0, .012), (.114, .036, .036, 0, .012)], CLARO, 14),
                        massa(C2, bola((0, -.121, .056), (.009, .007, .007)), 30, .004, 0), *[massa(ESCURO, bola(frente(f, s * .026, .066, 0, -.3)[0], .0065), 26, .003, 0) for s in (1, -1)]])
    if q('bota_pelo'):
        faz('bota_pelo', bota(C1, '#5b463c', .165) + [massa(C2, funde(.010, *[bola((math.sin(t) * .036, .006 - math.cos(t) * .036, .172), .021) for t in np.arange(9) * 2 * math.pi / 9]), 190, .008, .4), *[move(massa(C2, bola((0, 0, 0), .014), 40, .005, .1), T(.040, -.030, .128 + .02 * i)) for i in (0,)]])


# ---------- cabeca: chapeus ----------
# Altura da borda de quem cobre o cabelo (a mesma conta esta' em src/outfit.js, que amassa o cabelo por baixo).
BORDA = lambda Q: .930 - .16 * Q[:, 1]
CIMA = lambda d=0.0: (lambda Q: (BORDA(Q) + d - Q[:, 2]) / 1.013)


def na_borda(az, off, dz=0.0):
    """Ponto da cabeca, inchada em off, na linha da borda."""
    lo, hi = 5.0, 60.0
    for _ in range(24):
        m = (lo + hi) / 2
        p = na_cabeca(F, az, m, off)
        if p[2] < .930 - .16 * p[1] + dz:
            lo = m
        else:
            hi = m
    return na_cabeca(F, az, lo, off)


def aro_borda(c, off, r, dz=0.0, n=28, seg=6, achat=1.0):
    return tubo(c, [(*na_borda(a, off, dz), r) for a in np.arange(n) * -360 / n], seg, 0, True)


def aba(c, dentro, fora, queda=.03, n=30, dz=0.0, baixo=None):
    """Aba de chapeu que segue a borda: dois lados."""
    V, fs, fc = [], [], []
    for off, dd in ((dentro, .004), (fora * .5 + dentro * .5, -queda * .25), (fora, -queda), (fora + .004, -queda - .006), (fora, -queda - .012), (fora * .5 + dentro * .5, -queda * .25 - .012), (dentro, -.012)):
        for a in np.arange(n) * 360 / n:
            p = na_borda(a, dentro, dz)
            d = direcao(a, 0)
            V.append(p + d * (off - dentro) + (0, 0, dd))
    for i in range(6):
        for j in range(n):
            l = (j + 1) % n
            fs.append((i * n + j, i * n + n + j, i * n + n + l, i * n + l))
            fc.append(c if i < 3 else baixo or c)
    return monta(V, fs, fc)


def copa(c, off, cresc=None, tris=300, pinta=None, dz=0.0, k=.010):
    f = cresce(F, off) if cresc is None else funde(.04, cresce(F, off), *cresc)
    return massa(c, recorta(k, f, CIMA(dz)), tris, .010, .08, pinta=pinta)


def chapeus():
    q = lambda n: quer('chapeu_' + n)
    faz = lambda n, ps: poe('chapeu_' + n, 'cabeca', ps)
    topo = lambda x=0, y=.02, z=1.06, gx=-6, gy=0: T(x, y, z) @ G('Y', gy) @ G('X', gx)
    if q('palha'):
        ps = [copa(C1, .040, tris=320, pinta=lambda V, N: np.where((np.floor((V[:, 2] + .16 * V[:, 1]) / .018) % 2 == 0)[:, None], cor(C1), cor(MEIO))), aba(C1, .034, .190, .035, baixo=SOMBRA), aro_borda(C2, .046, .017, .024)]
        faz('palha', ps)
    if q('bone'):
        ab_ = recorta(.006, tira(.004, bola((0, -.205, .945), (.180, .200, .046), G('X', 10)), bola((0, -.205, .915), (.172, .194, .044), G('X', 10))), plano((0, 1, 0), -.150))
        faz('bone', [copa(C1, .036), massa(C2, ab_, 130, .008, .1), aro_borda(SOMBRA, .034, .010, .004, seg=5), move(torno([(-.006, .018, .018), (.008, .016, .016), (.014, 0, 0)], C2, 10), T(0, .004, 1.108)),
                     disco(lambda a, z, o: frente(cresce(F, .036), a / 380, z, o)[0], 0, 1.012, CREME, .034, 14, .004)])
    if q('gorro'):
        can = lambda V, N: np.where((np.sin(np.arctan2(V[:, 0], -V[:, 1]) * 14) > .2)[:, None], cor(C1), cor(SOMBRA))
        pom = [bola((math.cos(k * 2.4) * .034 * math.sin(.5 + k * .37), .02 + math.sin(k * 2.4) * .034 * math.sin(.5 + k * .37), 1.150 + .036 * math.cos(.5 + k * .37)), .036) for k in range(8)]
        faz('gorro', [copa(C1, .040, [bola((0, .01, 1.06), (.12, .12, .07))], 420), aro_borda(MEIO, .040, .032, .012, 30, 8), massa(C2, funde(.006, *pom), 170, .009, .4)])
    if q('cartola'):
        faz('cartola', [torno([(-.02, .10, .10), (-.012, .150, .150), (-.006, .176, .172), (.004, .182, .178), (.012, .174, .170), (.014, .112, .110), (.018, .116, .114), (.050, .114, .112), (.053, .110, .108), (.170, .126, .124), (.184, .120, .118), (.186, 0, 0)], [SOMBRA] * 2 + [C1] * 3 + [C2] * 3 + [C1] * 3, 24, topo(.05, .0, 1.055, -6, 12))])
    if q('coroa'):
        n = 40
        V, fs, fc = [], [], []
        for i, (z, r, o) in enumerate(((0, .118, 0), (.012, .122, 0), (.028, .120, 0), (.05, .126, 1), (.05, .114, 1), (.0, .108, 0))):
            for j in range(n):
                t = j * 2 * math.pi / n
                ponta = .052 * abs(((j / 8) % 1) * 2 - 1) if o else 0
                V.append((r * math.sin(t), -r * math.cos(t), z + ponta))
        for i in range(5):
            for j in range(n):
                l = (j + 1) % n
                fs.append((i * n + j, i * n + l, i * n + n + l, i * n + n + j))
                fc.append(SOMBRA if i == 0 or i == 4 else C1)
        M = topo(0, -.005, 1.050, -8, 8)
        faz('coroa', [move(monta(V, fs, fc), M), *[move(massa(C2, bola((0, 0, 0), .013), 36, .005, 0), M @ T(.128 * math.sin(t), -.128 * math.cos(t), .108)) for t in np.arange(5) * 2 * math.pi / 5],
                      *[move(massa(C2, bola((0, 0, 0), (.012, .007, .012)), 30, .004, 0), M @ G('Z', math.degrees(t)) @ T(0, -.121, .030)) for t in np.arange(5) * 2 * math.pi / 5 + .628]])
    if q('laco'):
        faz('laco', [move(laco(C1, .074, .058), T(.168, -.125, 1.085) @ G('Y', 28) @ G('X', -18)), *[massa(SOMBRA, gomo([(.170, -.115, 1.075, .014), (.170 + d, -.10, .985 - abs(d) * .4, .021)]), 44, .007, 0) for d in (.075, .115)]])
    if q('flores'):
        ps = [aro_borda('#6fae5a', .050, .012, .012, 30, 5)]
        for i, a in enumerate(range(-100, 101, 25)):
            p = na_borda(a, .062, .016)
            ps += flor(C1 if i % 2 == 0 else C2, '#ffe08a', olha(p, direcao(a, 30)), .046 if i % 2 == 0 else .036)
        for a in (130, 180, 230):
            ps += flor(C1, '#ffe08a', olha(na_borda(a, .062, .016), direcao(a, 30)), .038)
        faz('flores', ps)
    if q('boina'):
        faz('boina', [massa(C1, recorta(.02, bola((.045, .02, 1.022), (.290, .278, .098), G('Y', 10)), CIMA(-.02)), 320, .011, .1), aro_borda(SOMBRA, .030, .016, .002), massa(C1, gomo([(.07, .02, 1.12, .014), (.078, .02, 1.158, .010)]), 30, .006, 0)])
    if q('bruxo'):
        cone = gomo(curva([(0, .01, 1.02, .200), (0, .02, 1.13, .130), (.02, .05, 1.25, .078), (.06, .10, 1.345, .042), (.125, .13, 1.375, .010)], 12))
        faz('bruxo', [massa(C1, recorta(.008, funde(.03, cresce(F, .036), cone), CIMA()), 420, .011, .15), aba(C1, .034, .215, .012, baixo=SOMBRA), aro_borda(C2, .044, .020, .026), move(massa(OURO, tira(.003, bola((0, 0, 0), (.036, .012, .036)), bola((0, 0, 0), (.020, .05, .020))), 90, .005, 0), T(*na_borda(0, .062, .028)))])
    if q('cogumelo'):
        ch = recorta(.030, bola((0, .01, .985), (.375, .365, .215)), lambda Q: .985 - .05 * Q[:, 1] - Q[:, 2])
        pt = []
        for a, e, r in ((0, 40, .062), (62, 30, .056), (-58, 28, .060), (125, 34, .058), (-125, 36, .062), (180, 26, .052), (30, 72, .052), (-150, 74, .046), (92, 10, .034), (-92, 10, .034), (28, 14, .036), (-28, 12, .034)):
            d = direcao(a, e)
            p = np.array([0, .01, .985]) + d * na_forma(ch, np.array([0, .01, .985]), d)
            pt.append(massa(C2, recorta(.003, cresce(ch, .006), bola(p, r)), 40, .010, 0, ch))
        faz('cogumelo', [massa(C1, ch, 420, .013, .05), *pt])
    if q('chef'):
        fofo = [bola((math.sin(t) * .115, .02 - math.cos(t) * .115, 1.175), .088) for t in np.arange(7) * 2 * math.pi / 7]
        faz('chef', [massa(C1, funde(.02, bola((0, .02, 1.17), (.15, .15, .10)), *fofo), 460, .011, .35), copa(C1, .036, [gomo([(0, .02, .99, .205), (0, .02, 1.12, .165)])], 260), aro_borda(C2, .042, .016, .012)])
    if q('fone'):
        arco = [(math.sin(t) * .325, .01, .800 + math.cos(t) * .325, .017) for t in L(-1.50, 1.50, 19)]
        ps = [tubo(C1, arco, 7, 19)]
        for s in (1, -1):
            ps += [move(torno([(-.034, .052, .060), (-.030, .068, .078), (.006, .070, .080), (.008, .058, .067), (.028, .054, .062), (.036, .040, .046), (.036, 0, 0)], [SOMBRA, SOMBRA, C1, C2, C2, C2], 18), T(s * .306, .010, .775) @ G('Y', s * 90))]
        faz('fone', ps)
    if q('tiara_gato'):
        arco = [(math.sin(t) * .306, .0, .800 + math.cos(t) * .314, .012) for t in L(-1.35, 1.35, 17)]
        o = [massa(C1, achata(gomo(curva([(.150, 0, 1.075, .064), (.178, 0, 1.150, .040), (.196, 0, 1.215, .010)], 8)), 0, 2.0), 90, .009, .1), massa(C2, recorta(.003, cresce(achata(gomo(curva([(.150, 0, 1.075, .064), (.178, 0, 1.150, .040), (.196, 0, 1.215, .010)], 8)), 0, 2.0), .005), gomo([(.156, -.04, 1.095, .036), (.180, -.03, 1.160, .012)])), 40, .007, 0)]
        faz('tiara_gato', [tubo(C1, arco, 6, 17), *o, *[espelha(p) for p in o]])
    if q('tiara_coelho'):
        arco = [(math.sin(t) * .306, .0, .800 + math.cos(t) * .314, .012) for t in L(-1.35, 1.35, 17)]
        o = orelha([(.080, 0, 1.095, .034), (.096, 0, 1.19, .050), (.116, 0, 1.30, .050), (.130, 0, 1.40, .022)], C1, C2, 120)
        faz('tiara_coelho', [tubo(C1, arco, 6, 17), *o, *[espelha(p) for p in o]])
    rosto_livre = lambda Q: -funde(.02, bola((0, -.30, .765), (.232, .26, .205)), bola((0, -.12, .60), (.17, .20, .08)))(Q)
    if q('capuz_urso'):
        cap = recorta(.014, cresce(F, .046), rosto_livre)
        o = [massa(C1, bola((.205, .0, 1.055), (.078, .045, .078)), 110, .010, .15), massa(C2, bola((.208, -.030, 1.058), (.046, .024, .046)), 50, .008, 0)]
        faz('capuz_urso', [massa(C1, cap, 620, .011, .2), *o, *[espelha(p) for p in o]])
    if q('capuz_sapo'):
        cap = recorta(.014, cresce(F, .046), rosto_livre)
        o = [massa(C1, bola((.135, -.060, 1.085), .072), 110, .010, .15), massa('#fffaf0', recorta(.003, bola((.137, -.067, 1.088), .0755), plano((-.12, 1, -.1), -.150)), 50, .007, 0), massa(ESCURO, bola((.140, -.134, 1.090), (.026, .010, .030)), 36, .006, 0)]
        faz('capuz_sapo', [massa(C1, cap, 620, .011, .2), *o, *[espelha(p) for p in o]])
    if q('viking'):
        o = [massa(CREME, gomo(curva([(.225, .0, 1.00, .050), (.325, .0, 1.030, .040), (.380, .0, 1.110, .026), (.385, .0, 1.190, .006)], 10)), 130, .009, .1), move(torno([(-.012, .046, .046), (-.010, .058, .058), (.012, .056, .056), (.016, .046, .046)], C2, 12), T(.258, 0, 1.006) @ G('Y', 72))]
        faz('viking', [copa(C1, .038), aro_borda(C2, .040, .020, .010), tubo(C2, [(*na_cabeca(F, a, e, .040), .018) for a, e in ((0, 38), (0, 60), (0, 85), (180, 65), (180, 38))], 6, 12), *o, *[espelha(p) for p in o]])
    if q('unicornio'):
        pts = [(0, -.135 - .045 * t, 1.055 + .20 * t, .034 * (1 - t) + .003) for t in L(0, 1, 9)]
        es = [(.030 * (1 - t) * math.sin(t * 20), -.135 - .045 * t - .030 * (1 - t) * math.cos(t * 20), 1.060 + .195 * t, .0075 * (1 - t * .6)) for t in L(0, .95, 30)]
        faz('unicornio', [tubo(C1, pts, 9, 9), tubo(C2, es, 4, 30)])
    if q('antenas'):
        o = [tubo(ESCURO, [(.07, -.04, 1.04, .008), (.085, -.06, 1.16, .007), (.13, -.09, 1.24, .006)], 5, 8), massa(C1, bola((.135, -.094, 1.258), .034), 70, .007, 0)]
        faz('antenas', [*o, *[espelha(p) for p in o]])
    if q('aureola'):
        faz('aureola', [argola(C1, .135, .014, T(0, .02, 1.245) @ G('X', -8), 28, 6)])
    if q('bandana'):
        ch = recorta(.008, cresce(F, .036), CIMA(-.004))
        ps = [massa(C1, ch, 320, .010, .05)]
        for a, e in ((0, 40), (32, 50), (-32, 50), (70, 40), (-70, 40), (0, 72), (110, 48), (-110, 48), (150, 38), (-150, 38), (180, 62)):
            ps.append(massa(C2, recorta(.002, cresce(ch, .003), bola(na_cabeca(F, a, e, .036), .022)), 14, .007, 0, ch))
        ps.append(massa(C1, funde(.008, bola((0, .285, .905), .026), gomo([(0, .285, .905, .016), (.060, .320, .850, .024), (.070, .325, .815, .006)]), gomo([(0, .285, .905, .016), (-.045, .325, .845, .024), (-.050, .335, .805, .006)])), 130, .008, .2))
        faz('bandana', ps)


def na_forma(f, c, d):
    a, b = 0.0, 1.0
    for _ in range(24):
        m = (a + b) / 2
        a, b = (m, b) if f((c + d * m)[None])[0] < 0 else (a, m)
    return a


# ---------- rosto ----------

def oculos():
    q = lambda n: quer('oculos_' + n)
    faz = lambda n, ps: poe('oculos_' + n, 'cabeca', ps)
    f = cresce(F, .004)
    na = lambda x, z, off=.030: frente(f, x, z, off)[0]

    def armacao(c, forma, e=.0075, off=.030, lente=None, n=22, cx=.108, cz=.772):
        ps = []
        for s in (1, -1):
            pts = [forma(t) for t in np.arange(n) * 2 * math.pi / n]
            # aro quase plano, afastado do rosto
            c0 = na(s * cx, cz, off)
            g = -.38 * s
            P3 = lambda x, z, d=0: (s * cx + s * x, c0[1] + abs(x) * (.42 if x > 0 else .02) + max(0, -z) * .06 - d, cz + z)
            ps.append(tubo(c, [(*P3(x, z), e) for x, z in (pts if s > 0 else pts[::-1])], 6, 0, True))
            if lente:
                V = [P3(0, 0, .002)] + [P3(x * .97, z * .97) for x, z in pts]
                ps.append(monta(V, [((0, 1 + i, 1 + (i + 1) % n) if s > 0 else (0, 1 + (i + 1) % n, 1 + i)) for i in range(n)], [lente] * n))
            xm = max(p[0] for p in pts)
            h = P3(xm, .012)
            ps.append(tubo(c, [(*h, e * .9), (s * .272, -.110, .790, e * .85), (s * .292, .010, .792, e * .8)], 5, 5))
        xi = -min(p[0] for p in pts)
        a = (cx - xi, c0[1], cz + .014)
        ps.append(tubo(c, [(*a, e), (0, c0[1] - .006, cz + .026, e), (-a[0], a[1], a[2], e)], 5, 5))
        return ps
    red = lambda r=.074, k=1.0: (lambda t: (r * math.cos(t), r * k * math.sin(t)))
    quad = lambda a, b, p=.45: (lambda t: (a * math.copysign(abs(math.cos(t)) ** p, math.cos(t)), b * math.copysign(abs(math.sin(t)) ** p, math.sin(t))))
    cor_ = lambda t: (.0050 * 16 * math.sin(t) ** 3 * 1.0, .0052 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) + .006)
    if q('redondo'):
        faz('redondo', armacao(C1, red(.080)))
    if q('quadrado'):
        faz('quadrado', armacao(C1, quad(.082, .066), .009))
    if q('sol'):
        faz('sol', armacao(C1, lambda t: (.084 * math.cos(t), .062 * math.sin(t) * (1.12 if math.sin(t) < 0 else .82) - .004), .008, lente=C2))
    if q('coracao'):
        faz('coracao', armacao(C1, lambda t: cor_(-t), .009, .036, C2, 20))
    if q('estrela'):
        faz('estrela', armacao(C1, lambda t: (lambda r: (r * math.sin(-t), r * math.cos(-t)))(.066 + .024 * math.cos(5 * t)), .009, .036, C2, 20))
    if q('monoculo'):
        c0 = na(.108, .772, .028)
        pts = [(.108 + .078 * math.cos(t), c0[1] + max(0, math.cos(t)) * .032, .772 + .078 * math.sin(t), .0085) for t in np.arange(20) * 2 * math.pi / 20]
        faz('monoculo', [tubo(C1, pts, 6, 0, True), tubo(C1, [(.186, c0[1] + .032, .760, .004), (.235, -.17, .690, .004), (.262, -.06, .650, .004), (.268, .04, .690, .004)], 4, 10)])
    if q('tapa_olho'):
        reg = lambda Q: np.maximum(bola((.110, 0, .774), (.090, 9, .096))(Q * (1, 0, 1)), FRENTE(Q))
        ps = [massa(C1, recorta(.006, cresce(F, .018), reg), 130, .009, 0, F)]
        volta = [na_cabeca(F, a, 20 * math.cos(math.radians(a - 60)) + 6, .016) for a in np.arange(30) * -12]
        faz('tapa_olho', ps + [tubo(C1, [(*p, .009) for p in volta], 5, 0, True)])
    if q('mascara'):
        buraco = lambda Q: -np.minimum(bola((.108, 0, .772), (.066, 9, .078))(Q * (1, 0, 1)), bola((-.108, 0, .772), (.066, 9, .078))(Q * (1, 0, 1)))
        reg = funde(.03, bola((.120, 0, .778), (.140, 9, .096), G('Y', -10)), bola((-.120, 0, .778), (.140, 9, .096), G('Y', 10)))
        faz('mascara', [massa(C1, recorta(.003, cresce(F, .014), lambda Q: np.maximum(raso(reg)(Q), buraco(Q))), 420, .007, 0, F), tubo(C1, [(*na_cabeca(F, a, 2, .018), .010) for a in np.arange(24) * -15 if not (a > -60 or a < -300)], 5, 20)])
    if q('testa'):  # oculos de aviador, erguidos na testa
        ps = [aro_borda(COURO, .040, .018, -.006, 30, 5)]
        for s in (1, -1):
            p = na_borda(s * 24, .058, -.004)
            M = olha(p, direcao(s * 24, 22))
            ps += [move(torno([(-.02, .050, .046), (.010, .062, .056), (.022, .060, .054), (.024, .048, .042), (.016, .046, .040)], [C1, C1, C1, C1], 18), M), move(torno([(.016, .046, .040), (.022, .024, .020), (.024, 0, 0)], C2, 18), M)]
        faz('testa', ps)
    if q('bigode'):
        g = lambda s: gomo(curva([(s * .006, -.262, .692, .015), (s * .045, -.268, .682, .019), (s * .092, -.250, .686, .014), (s * .122, -.232, .710, .004)], 9))
        faz('bigode', [massa(C1, funde(.004, g(1), g(-1)), 150, .006, .2)])


# ---------- costas e pescoco ----------

def costas():
    q = lambda n: quer('costas_' + n)
    faz = lambda n, ps: poe('costas_' + n, 'corpo', ps)
    if q('capa'):
        def s(a, u, o, dentro=0):
            z = .520 - .400 * u
            k = math.sin(min(1, u * 1.6) * math.pi / 2)
            rx, ry = .108 + .100 * k + .012 * math.sin(math.radians(a) * 9) * u, .100 + .095 * k + .012 * math.sin(math.radians(a) * 9) * u
            a_ = math.radians(180 + (a) * (1 - .10 * (1 - u)))
            return ((rx + o - dentro) * math.sin(a_), -(ry + o - dentro) * math.cos(a_) + .010, z)
        us, vs = L(-98, 98, 25), [0, .12, .26, .42, .58, .74, .88, .94, 1]
        c = [monta_dupla(s, us, vs, C1, C2)]
        c.append(torno([an(.496, .008), an(.498, .026), an(.530, .026), an(.540, .012), an(.534, .004)], C2, 22))
        c.append(botao(no_tronco(.026), 0, .512, OURO, .018))
        faz('capa', c)
    if q('mochila'):
        cx = lambda c_, h, r: (lambda Q: np.linalg.norm(np.maximum(np.abs(Q - np.array(c_)) - np.array(h), 0), axis=1) - r)
        saco, bol = cx((0, .185, .385), (.078, .030, .078), .040), cx((0, .252, .345), (.052, .010, .026), .020)
        c = [massa(C1, saco, 260, .011, .12), massa(C2, bol, 110, .008, .15, saco), massa(C2, recorta(.006, cresce(saco, .008), lambda Q: .455 - Q[:, 2]), 170, .010, .05), massa(OURO, bola((0, .268, .372), (.012, .010, .012)), 30, .005, 0)]
        for s in (1, -1):
            c.append(tubo(SOMBRA, [(s * .085, .110, .505, .015), (s * .092, .030, .540, .015), (s * .098, -.070, .500, .014), (s * .112, -.108, .420, .013), (s * .134, -.050, .335, .012), (s * .070, .170, .335, .010)], 5, 14))
        faz('mochila', c)
    if q('asas'):
        o = []
        for i, (g, l, z) in enumerate(((34, .37, .450), (20, .36, .435), (5, .33, .420), (-11, .28, .405), (-29, .22, .392))):
            a = math.radians(g)
            p0, d = np.array([.030, .128 + .007 * i, z]), np.array([math.cos(a) * .92, .30, math.sin(a)])
            o.append(achata(gomo([(*p0, .040), (*(p0 + d * l * .55), .058), (*(p0 + d * l), .036)]), .17, 1.6))
        a_ = massa(C1, funde(.012, *o), 460, .009, .55, alcance=.03)
        faz('asas', [a_, espelha(a_)])
    if q('asas_fada'):
        def folha(g, l, w, z, c, n=14):
            a = math.radians(g)
            d, n_ = np.array([math.cos(a), .38, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
            p0 = np.array([.020, .130, z])
            bor = [(l * (.5 - .5 * math.cos(t)), w * math.sin(t) * (.55 + .45 * (.5 - .5 * math.cos(t)))) for t in np.arange(n) * 2 * math.pi / n]
            ps = []
            for k, cc, off in ((1, C1, 0), (.62, C2, .004)):
                for s in (1, -1):
                    V = [p0 + d * l * .55 + np.array([0, s * (off + .004), 0])] + [p0 + d * (l * .55 + (x - l * .55) * k) + n_ * y * k + np.array([0, s * (off + .001), 0]) for x, y in bor]
                    fs = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
                    v = np.cross(V[1] - V[0], V[2] - V[0])[1]
                    ps.append(monta(V, fs if v * s > 0 else [f[::-1] for f in fs], [cc] * n))
            return ps
        o = folha(24, .40, .120, .440, C1) + folha(-28, .27, .085, .390, C1)
        faz('asas_fada', [*o, *[espelha(p) for p in o]])
    if q('violao'):
        M = T(-.01, .195, .400) @ G('Y', -38)
        cx = lambda k, y: funde(.03, bola((0, y, -.090), (.110 * k, .032 * k, .094 * k)), bola((0, y, .045), (.084 * k, .032 * k, .076 * k)))
        f = recorta(.006, cx(1, 0), plano((0, 1, 0), .026), plano((0, -1, 0), .026))
        mv = lambda p: move(p, M)
        c = [mv(massa(C1, f, 260, .010, .05)), mv(torno([(.0265, .030, .030), (.029, .028, .028), (.030, 0, 0)], NARIZ, 14, G('X', -90) @ T(0, .0, 0))),
             mv(monta(*caixa((0, .012, .205), (.017, .012, .115), COURO))), mv(monta(*caixa((0, .012, .340), (.027, .014, .030), C2))), mv(monta(*caixa((0, .030, -.105), (.034, .007, .010), COURO))),
             *[mv(tubo(CREME, [(x, .031, -.10, .0016), (x, .029, .32, .0016)], 3, 2)) for x in (-.008, 0, .008)]]
        c.append(pano(lambda a, v, o: no_tronco(.024)(a, .372 + .112 * math.cos(math.radians(a + 66)) + v, o), L(-180, 180, 25), [-.012, .012], C2))
        faz('violao', c)
    if q('casco'):
        domo = recorta(.020, bola((0, .135, .355), (.200, .130, .195)), plano((0, -1, 0), -.095))
        tras = lambda x, z: frente(lambda Q: domo(Q * (1, -1, 1)), x, z, 0.0)
        c = [massa(C2, domo, 230, .012, .1), massa(CREME, recorta(.010, bola((0, .105, .355), (.226, .038, .222)), lambda Q: -bola((0, .105, .355), (.176, .2, .172))(Q)), 170, .010, .1)]
        for x, z, r in [(0, .355, .064), *[(math.sin(a) * .112, .355 + math.cos(a) * .112, .052) for a in np.arange(6) * math.pi / 3]]:
            p, n = tras(x, z)
            c.append(move(monta([(math.cos(t) * r * k, math.sin(t) * r * k, h) for k, h in ((1.0, -.010), (.93, .010), (.55, .019)) for t in np.arange(6) * math.pi / 3] + [(0, 0, .021)],
                                [(i + 6 * k, (i + 1) % 6 + 6 * k, (i + 1) % 6 + 6 * k + 6, i + 6 * k + 6) for k in range(2) for i in range(6)] + [(12 + i, 12 + (i + 1) % 6, 18) for i in range(6)], [C1] * 18), olha((p[0], -p[1], p[2]), (n[0], -n[1], n[2]))))
        c += [tubo(COURO, [(s * .085, .110, .500, .012), (s * .092, .030, .538, .012), (s * .098, -.072, .498, .012), (s * .112, -.108, .420, .012), (s * .134, -.060, .330, .012), (s * .110, .110, .300, .012)], 5, 14) for s in (1, -1)]
        faz('casco', c)


def caixa(c, h, co):
    q = [(c[0] + a * h[0], c[1] + b * h[1], c[2] + k * h[2]) for k in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return q, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [co] * 6


def monta_dupla(s, us, vs, fora, dentro):
    """Pano com frente e avesso de cores diferentes (capa)."""
    nu, nv, V, fs, fc = len(us), len(vs), [], [], []
    for d in (0, .007):
        for v in vs:
            V += [s(u, v, 0, d) for u in us]
    b = nu * nv
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i
            fs += [(a, a + nu, a + nu + 1, a + 1), (b + a, b + a + 1, b + a + nu + 1, b + a + nu)]
            fc += [dentro if j == nv - 2 else fora, dentro]
    for i in range(nu - 1):
        a = (nv - 1) * nu + i
        fs.append((a, b + a, b + a + 1, a + 1))
        fc.append(dentro)
    for j in range(nv - 1):
        for a, vira in ((j * nu, 1), (j * nu + nu - 1, 0)):
            f = (a, b + a, b + a + nu, a + nu)
            fs.append(f if vira else f[::-1])
            fc.append(dentro)
    return monta(V, fs, fc)


def pescoco():
    q = lambda n: quer('pescoco_' + n)
    faz = lambda n, ps: poe('pescoco_' + n, 'corpo', ps)
    rolo = lambda R, z, r, q_=.018: gomo([(math.sin(a) * R, -.004 - math.cos(a) * (R - .008), z - q_ * math.cos(a), r) for a in L(-math.pi, math.pi, 17)])
    if q('cachecol'):
        ponta = lambda dx, d: (lambda u, z, o: no_tronco(d)(20 + dx + u, z, o))
        faz('cachecol', [massa(C1, funde(.010, rolo(.108, .512, .034), bola((.048, -.118, .488), (.034, .028, .032))), 330, .010, .25, alcance=.02),
                         pano(ponta(0, .044), L(-10, 12, 4), L(.255, .478, 9), lambda i, j: C2 if j in (1, 3) else C1), pano(ponta(20, .036), L(-9, 10, 4), L(.330, .478, 6), lambda i, j: C2 if j == 1 else C1)])
    if q('lenco'):
        faz('lenco', [massa(C1, funde(.012, rolo(.100, .515, .024, .014), bola((0, -.118, .484), .019), gomo([(.008, -.122, .478, .014), (.050, -.140, .425, .021)]), gomo([(-.008, -.122, .478, .014), (-.050, -.140, .425, .021)])), 340, .009, .35, alcance=.02),
                      pano(lambda u, v, o: no_tronco(.030)(180 + u * (62 * (1 - v) + 1), .505 - .165 * v, o), L(-1, 1, 9), L(1, 0, 5), C1, .008), *[disco(no_tronco(.030), 180 + a, z, C2, .012, off=.004) for a, z in ((0, .470), (-26, .485), (26, .485), (-13, .435), (13, .435), (0, .395))]])
    if q('gravatinha'):
        faz('gravatinha', [torno([an(.500, .006), an(.502, .018), an(.518, .018), an(.520, .006)], SOMBRA, 20), move(laco(C1, .034, .025), T(0, -.122, .497))])
    if q('gravata'):
        larg = lambda z: np.interp(z, [.285, .315, .470], [1.5, 15, 7])
        faz('gravata', [pano(lambda u, z, o: no_tronco(.026)(u * larg(z), z, o), L(-1, 1, 4), L(.285, .478, 11), lambda i, j: C2 if j % 3 == 2 else C1), massa(C1, bola((0, -.108, .492), (.020, .016, .017)), 50, .006, 0)])
    if q('colar_flores'):
        ps = []
        for i, a in enumerate(np.arange(13) * 360 / 13):
            t = math.radians(a)
            r = .128
            p = (math.sin(t) * r, -math.cos(t) * r * .95, .498 - .040 * math.cos(t))
            ps += flor((C1, C2, CREME)[i % 3], '#ffe08a', olha(p, (math.sin(t), -math.cos(t), .55)), .036)
        faz('colar_flores', ps)
    if q('coleira'):
        guizo = [massa(OURO, bola((0, -.128, .482), .024), 90, .006, 0), massa(NARIZ, bola((0, -.148, .474), (.012, .006, .005)), 24, .004, 0), argola(OURO, .024, .0045, T(0, -.128, .484), 14, 4)]
        faz('coleira', [torno([an(.496, .006), an(.498, .020), an(.522, .019), an(.524, .006)], C1, 22), *[botao(no_tronco(.019), a, .510, C2, .0075) for a in range(35, 330, 29)], *guizo])


if __name__ == '__main__':
    reset()
    raiz = group('guarda_roupa')
    if SO:
        lib.OUT = os.environ['SAIDA']
    if quer('cabeca') or quer('orelha'):
        cabeca_bicho()
    for f in (focinhos, manchas, orelhas, caudas, cabelos_novos, blusas, calcas, calcados, chapeus, oculos, costas, pescoco):
        f()
    export('guarda_roupa')
