import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from objetos import *  # formas extras, cores e modelo(); nao constroi nada ao importar

# Mobilia das lojas e da prefeitura -> assets/lojas.glb. Frente = -Y, origem no chao no centro da pegada.
# sala_cartaz_* e sala_brasao: origem no centro, costas em y=0 (z=0 no jogo).

VERDE, VERDE2, MENTA = '#3f9482', '#63c0ac', '#e3f0e2'
ROSA, ROSA2 = '#e383a8', '#ffb9d0'
AZUL, AZUL2 = '#5b7fae', '#7b9cc6'
COUROS = ('#a8483f', '#c9665a')


def pes(cor, hx, hy, h=.08, t=.09):
    return [box(cor, (t, t, h), (a * hx, b * hy, h / 2)) for a in (-1, 1) for b in (-1, 1)]


def balcao(w, corpo, corpo2, tampo_, tampo2, painel, painel2):
    """Balcao de atendimento: 0,56 de fundo e 0,66 de altura (o dono aparece por cima)."""
    p = [box(TRONCO, (w - .1, .44, .08), (0, .01, .04)),
         box(corpo, (w, .5, .54), (0, 0, .33), bevel=.03, top=corpo2),
         box(tampo_, (w + .12, .6, .07), (0, 0, .625), bevel=.025, top=tampo2)]
    n = max(2, round(w / .6))
    for i in range(n):
        p.append(box(painel, (w / n - .1, .03, .36), ((i - (n - 1) / 2) * w / n, -.25, .32), bevel=.012, top=painel2))
    return p


def caixa_registradora(x, y, z):
    return [box('#c9665a', (.3, .26, .12), (x, y, z + .06), bevel=.02, top='#ec8068'),
            box('#c9665a', (.26, .13, .12), (x, y + .05, z + .17), bevel=.02, top='#ec8068'),
            box('#dff3ea', (.18, .02, .07), (x, y - .02, z + .19)),
            box(BRANCO, (.2, .1, .02), (x, y - .07, z + .125), (18, 0, 0)),
            gema(OURO, .022, (x + .165, y, z + .08))]


# ---------- farmacinha ----------
def farmacia_balcao():
    p = balcao(1.9, BRANCO, '#ffffff', VERDE, VERDE2, MENTA, BRANCO)
    p.append(cruz('#43b56e', 0, -.27, .33, .14, '#6fd394'))
    p += caixa_registradora(.62, .02, .66)
    # pote de balas e pilao
    p += [torno('#bfe6ee', [(.08, 0), (.1, .06), (.09, .15), (.06, .17)], 8, (-.66, .0, .66), top='#e6f8fb'),
          torno(CORAL, [(.07, .17), (.07, .2), (0, .23)], 8, (-.66, .0, .66), base=True)]
    p += [torno('#cfd8d6', [(.05, 0), (.045, .03), (.075, .11)], 8, (-.36, .06, .66), top=BRANCO, tampa=False),
          torno('#8b9599', [(.06, .08), (0, .07)], 8, (-.36, .06, .66)),
          cone(MADEIRA, .012, .018, .17, (-.33, .06, .8), (0, 28, 0), 5, smooth=False)]
    modelo('sala_balcao_farmacia', p)


def farmacia_estante():
    p = [box('#cfe3da', (1.36, .03, 1.5), (0, .15, .8), top='#e9f5ee')]
    p += [box(BRANCO, (.05, .36, 1.6), (s * .69, 0, .8)) for s in (-1, 1)]
    p += [box(BRANCO, (1.36, .34, .045), (0, 0, z), top='#ffffff') for z in (.42, .82, 1.2, 1.58)]
    p.append(prisma(VERDE, espelha([(.75, 1.6), (.75, 1.68), (.4, 1.76), (.14, 1.79)]), -.2, .18, top=VERDE2))
    p.append(cruz('#ffffff', 0, -.2, 1.68, .06))
    # gavetinhas de botica embaixo
    p.append(box('#cfe3da', (1.32, .3, .4), (0, 0, .2), top='#e3f0e2'))
    for i in range(4):
        for z in (.12, .29):
            p.append(box(BRANCO, (.28, .03, .13), ((i - 1.5) * .32, -.16, z), top='#ffffff'))
            p.append(gema(OURO, .017, ((i - 1.5) * .32, -.185, z)))
    cores = ('#f2845f', '#6fb8e8', OURO, '#b58ae0', '#7fd08a', '#f29ab6')
    k = 0
    for j, z in enumerate((.44, .84, 1.22)):
        for i in range(5):
            h = (.24, .2, .27, .22)[(i + j) % 4]
            p += vidro_remedio(cores[k % 6], (i - 2) * .25, -.02, z, h, (.06, .075, .055)[(i * 2 + j) % 3], (BRANCO, TRONCO)[(i + j) % 2])
            k += 5 if i % 2 else 1
    modelo('sala_estante_farmacia', p)


def farmacia_balanca():
    p = [box(VERDE, (.5, .5, .1), (0, 0, .05), bevel=.03, top=VERDE2), box('#8b9599', (.38, .34, .02), (0, -.05, .108)),
         cone(BRANCO, .035, .03, .95, (0, .18, .56), seg=8),
         disco(VERDE, .19, .16, 0, 1.12, .1, 12), disco(BRANCO, .155, .105, 0, 1.12, .03, 12),
         box(CORAL, (.02, .02, .13), (.03, .085, 1.16), (0, 25, 0)), gema(ESCURO, .02, (0, .08, 1.12))]
    p += [box('#8b9599', (.015, .01, .035), (.12 * math.sin(a), .087, 1.12 + .12 * math.cos(a)), (0, math.degrees(a), 0))
          for a in (-1.9, -1.1, -.4, .4, 1.1, 1.9)]
    modelo('sala_balanca', p)


# ---------- floricultura ----------
def flor_balcao():
    p = balcao(1.9, '#f9e3dc', '#fff6ee', MADEIRA, MADEIRA2, ROSA, ROSA2)
    p.append(prisma('#fffaf0', curva(lambda a: .07 + .05 * abs(math.sin(2.5 * a)), 20, 0, .33), -.285, -.25, fundo=False))
    p.append(tampo(OURO, .04, -.295, 0, .33, 8))
    p += caixa_registradora(.62, .02, .66)
    # rolo de papel com fita e buque sendo embrulhado
    p.append(cone('#f7c1cb', .055, .055, .44, (-.55, .16, .715), (0, 90, 0), 8, top='#ffe0e6'))
    p.append(poly('#fff0c6', [(-.72, -.18, .672), (-.3, -.2, .672), (-.34, .1, .672), (-.7, .1, .672)], [(0, 1, 2, 3)]))
    p.append(folha('#fffaf0', (-.66, -.06, .73), .3, .11, 0, 0, .05, .7, top=ROSA2))
    for dx, dy, cor in ((.02, -.05, '#ff8a76'), (.06, .04, '#ffd75e'), (.1, -.02, '#c79bea')):
        ramo(p, -.42 + dx, -.06 + dy, .77, cor, r=.075)
    modelo('sala_balcao_flor', p)


def flor_expositor():
    """Arquibancada de tres degraus cheia de baldes."""
    p = []
    for i, (y, h) in enumerate(((-.26, .18), (.02, .42), (.28, .68))):
        p.append(box(MADEIRA, (1.3, .27, .05), (0, y, h - .025), top=MADEIRA2))
        p += [box('#f9e3dc', (.06, .24, h - .05), (s * .6, y, (h - .05) / 2), top='#fff6ee') for s in (-1, 1)]
        p.append(box('#f9e3dc', (1.18, .03, h - .05), (0, y - .09, (h - .05) / 2), top='#fff6ee'))
    vasos = ('#8fc7cf', '#e8bd88', '#b9c6cc', '#e09a76')
    cores = (('#fffaf0', '#ff9ec2', '#ffd75e'), ('#ff8a76', '#93aef5', '#c79bea'), ('#ffd75e', '#ff8a76', '#fffaf0'))
    for j, (y, h) in enumerate(((-.26, .18), (.02, .42), (.28, .68))):
        for i in range(3):
            cor = cores[j][i]
            balde_flores(p, (i - 1) * .41, y, h, vasos[(i + j) % 4], cor, OURO if cor != '#ffd75e' else '#e58a3c')
    modelo('sala_expositor_flor', p)


def flor_arara():
    """Bancada dos fundos com trelica e trepadeira."""
    p = [box('#8a6bb8', (1.5, .34, .06), (0, 0, .62), top='#a98bd4'), box(BRANCO, (1.42, .28, .52), (0, .01, .33), top='#fff6ee')]
    p += pes(TRONCO, .62, .1)
    for i in range(3):
        p.append(box('#f9e3dc', (.42, .03, .4), ((i - 1) * .46, -.14, .34), top=ROSA2))
        p.append(gema(OURO, .02, ((i - 1) * .46, -.165, .46)))
    for i in range(6):
        p.append(box(BRANCO, (.03, .02, 1.02), ((i - 2.5) * .27, .14, 1.14)))
    p += [box(BRANCO, (1.44, .02, .03), (0, .125, z)) for z in (.85, 1.15, 1.45, 1.64)]
    for x, z, r in ((-.6, 1.52, .17), (-.3, 1.6, .15), (.05, 1.56, .14), (.35, 1.62, .16), (.62, 1.5, .18), (-.66, 1.2, .13), (.68, 1.16, .13)):
        p.append(ball(FOLHA, (r, .08, r * .85), (x, .1, z), seg=5, rings=4, top=FOLHA2))
    for x, z, cor in ((-.52, 1.5, '#ff9ec2'), (-.18, 1.62, '#fffaf0'), (.22, 1.56, '#ff9ec2'), (.55, 1.55, '#fffaf0'), (.68, 1.2, '#ff9ec2')):
        ramo(p, x, .0, z, cor, r=.075)
    for x, cor, c2 in ((-.5, '#e09a76', '#c79bea'), (0, '#8fc7cf', '#ff8a76'), (.5, '#e8bd88', '#ffd75e')):
        p.append(vasinho(cor, x, -.02, .65, .09, .13))
        p.append(meia_fruta(FOLHA, .1, x, -.02, .77, FOLHA2))
        ramo(p, x, -.05, .9, c2, r=.08)
    modelo('sala_trelica', p)


# ---------- hortifruti ----------
def hort_balcao():
    p = balcao(1.9, '#e8b878', '#f3cf98', '#6aa84f', '#93cc66', MADEIRA, MADEIRA2)
    p += caixa_registradora(.62, .02, .66)
    # balanca de prato com macas
    p += [box('#e2705a', (.26, .22, .14), (-.5, .04, .73), bevel=.03, top='#ec8068'), disco(BRANCO, .06, -.085, -.5, .74, .03, 10),
          box(ESCURO, (.012, .02, .05), (-.49, -.1, .755), (0, 25, 0)),
          torno(METAL, [(.03, .8), (.06, .82), (.17, .86)], 10, (-.5, .04, 0), tampa=False, top='#e4ecef'),
          torno(METAL, [(.165, .855), (0, .83)], 10, (-.5, .04, 0))]
    for dx, dy in ((-.06, 0), (.06, .02), (0, -.06)):
        p.append(ball('#e0483f', .055, (-.5 + dx, .04 + dy, .89), seg=5, rings=4, top='#ff7a62'))
    modelo('sala_balcao_fruta', p)


def hort_banca(nome, frutas):
    """Banca em dois andares de caixotes inclinados."""
    p = [box(TRONCO, (1.36, .32, .52), (0, .16, .26), top='#b8845a'), box(TRONCO, (1.36, .3, .24), (0, -.16, .12), top='#b8845a')]
    p += [box('#6aa84f', (.06, .66, .1), (s * .69, 0, .3), (20, 0, 0), top='#93cc66') for s in (-1, 1)]
    caixote_frutas(p, 0, .15, .54, 1.26, .29, frutas[:2], r=.1)
    caixote_frutas(p, 0, -.17, .26, 1.26, .29, frutas[2:], r=.1)
    modelo(nome, p)


def hort_estante():
    """Prateleira dos fundos: melancias, abacaxis, potes e bananas penduradas."""
    p = [box(MADEIRA, (.06, .36, 1.5), (s * .68, 0, .75), top=MADEIRA2) for s in (-1, 1)]
    p += [box(MADEIRA, (1.32, .36, .05), (0, 0, z), top=MADEIRA2) for z in (.12, .58, 1.02)]
    p.append(box('#6aa84f', (1.5, .44, .06), (0, 0, 1.52), top='#93cc66'))
    p.append(box(TRONCO, (1.3, .03, 1.0), (0, .16, .6), top='#b8845a'))
    for x in (-.42, 0, .42):
        p.append(ball('#3f8a45', (.17, .15, .15), (x, 0, .29), seg=7, rings=5, top='#7cc65a'))
        p += [box('#a9dc7c', (.02, .3, .02), (x + d, 0, .29 + .12), (0, 0, 0)) for d in (-.07, .07)]
    for x in (-.45, -.15):
        p.append(ball('#e8a23a', (.09, .09, .13), (x, 0, .73), seg=6, rings=5, top='#ffcf5a'))
        p += [folha(FOLHA, (x, 0, .84), .17, .035, a, 62, .02, top=FOLHA2) for a in (0, 90, 180, 270)]
    for x, cor in ((.18, '#e0483f'), (.36, '#ff9a4a'), (.54, '#8a5cc0')):
        p += [torno(cor, [(.07, 0), (.075, .13), (.06, .16)], 7, (x, 0, .605)), torno(BRANCO, [(.068, .16), (.068, .2)], 7, (x, 0, .605), base=True)]
    for x in (-.4, 0, .4):
        for i in range(4):
            p.append(folha('#f2c12e', (x + (i - 1.5) * .05, -.06, 1.42), .26, .035, 0 if i > 1 else 180, -62 - 12 * (i in (1, 2)), .035, .55, top='#ffe37a'))
        p.append(gema(TRONCO, .03, (x, -.06, 1.44)))
    modelo('sala_estante_fruta', p)


# ---------- prefeitura ----------
def pref_mesa():
    p = [box('#8a4f3c', (2.0, .62, .08), (0, .02, .62), bevel=.03, top='#a8664c'),
         box('#b98a5a', (1.5, .4, .012), (0, 0, .665), top='#6f9f74')]
    for s in (-1, 1):
        p.append(box('#7a4334', (.5, .52, .54), (s * .7, .02, .31), bevel=.02, top='#94553f'))
        for z in (.2, .43):
            p += [box('#a8664c', (.4, .03, .18), (s * .7, -.25, z), top='#bd7a5c'), gema(OURO, .025, (s * .7, -.275, z))]
    p += [box(TRONCO, (.42, .44, .06), (s * .7, .02, .03)) for s in (-1, 1)]
    p.append(box('#7a4334', (1.0, .04, .46), (0, -.16, .35), top='#94553f'))
    p.append(prisma(OURO, escudo(.42, 0, .37), -.2, -.17, top='#ffe08a'))
    # livro da colecao, papeis, tinteiro com pena, carimbo e placa com o nome
    p += [box(COUROS[0], (.44, .3, .03), (0, -.04, .685)), box(BRANCO, (.2, .26, .03), (-.105, -.04, .71), (0, -4, 0)),
          box(BRANCO, (.2, .26, .03), (.105, -.04, .71), (0, 4, 0)),
          box('#59c9d6', (.09, .012, .012), (-.1, .02, .73)), box('#ff9a4a', (.09, .012, .012), (.1, -.04, .73)),
          box(BRANCO, (.24, .3, .03), (-.55, .0, .68), (0, 0, 12)), box('#f3e2c0', (.24, .3, .02), (-.54, .01, .705), (0, 0, -6)),
          torno(AZUL, [(.05, 0), (.055, .05), (.03, .07)], 8, (.45, .12, .665)),
          folha(BRANCO, (.45, .12, .72), .3, .05, 30, 62, .012, .6, top='#cfe0f2'),
          cone(TRONCO, .035, .02, .05, (.62, -.02, .69), seg=6), gema(CORAL, .035, (.62, -.02, .74)),
          prisma(OURO, [(-.2, .665), (.2, .665), (.17, .75), (-.17, .75)], -.27, -.22, top='#ffe08a')]
    modelo('sala_mesa_prefeito', p)


def pref_cadeira():
    p = [box('#8a4f3c', (.66, .56, .1), (0, 0, .3), top='#a8664c'), box(COUROS[0], (.56, .46, .1), (0, -.02, .38), bevel=.04, top=COUROS[1]),
         prisma('#8a4f3c', espelha([(.33, .3), (.35, 1.2), (.26, 1.36), (.1, 1.42)]), .2, .28, top='#a8664c'),
         prisma(COUROS[0], espelha([(.26, .44), (.28, 1.14), (.2, 1.26), (.08, 1.3)]), .15, .21, top=COUROS[1]),
         gema(OURO, .06, (0, .24, 1.45), '#ffe9a8')]
    p += [box('#7a4334', (.08, .08, .26), (a * .28, b * .22, .13)) for a in (-1, 1) for b in (-1, 1)]
    p += [box('#8a4f3c', (.09, .46, .07), (s * .33, -.02, .58), bevel=.02, top='#a8664c') for s in (-1, 1)]
    modelo('sala_cadeira_prefeito', p)


def bandeira(nome, cor, cor2, faixa_):
    """Mastro com a bandeira caida em dobras."""
    p = [torno('#c9c4b6', [(.17, 0), (.16, .05), (.05, .1)], 10, top=BRANCO), cone(OURO, .022, .022, 1.85, (0, 0, .98), seg=6),
         gema(OURO, .06, (0, 0, 1.95), '#ffe9a8')]
    v, n = [], 6
    for i in range(n + 1):
        x, y = .02 + i * .085, .05 * math.sin(i * 1.9)
        cai = .5 * (i / n) ** 1.3
        v += [(x, y - .01, 1.82 - cai * .55), (x, y - .01, 1.42 - cai * .7), (x, y - .01, 1.28 - cai * .75), (x, y - .01, .88 - cai * .6)]
    for k, c in enumerate((cor, faixa_, cor)):
        fs = [(4 * i + k + 1, 4 * i + 5 + k, 4 * i + 4 + k, 4 * i + k) for i in range(n)]
        p.append(dupla(c, v, fs, top=cor2 if k != 1 else None))
    modelo(nome, p)


def pref_vitrine():
    """Mostruario da colecao: peixe, borboleta e concha sobre veludo."""
    p = [box('#8a4f3c', (1.2, .5, .5), (0, 0, .29), bevel=.02, top='#a8664c'), box('#7a4334', (1.1, .4, .06), (0, 0, .03)),
         box('#f3e2c0', (1.1, .42, .04), (0, 0, .56), top='#fff4dd')]
    for a in (-1, 1):
        p += [box(OURO, (.03, .03, .42), (a * .57, b * .22, .74)) for b in (-1, 1)]
        p.append(box(OURO, (1.17, .03, .03), (0, a * .22, .95)))
        p.append(box(OURO, (.03, .47, .03), (a * .57, 0, .95)))
        p.append(box('#a8664c', (.44, .03, .28), (a * .28, -.25, .29), top='#bd7a5c'))
    p += peixe('#ff9a4a', '#ffd06a', -.32, 0, .72, .85, 0, False)
    p.append(cone(OURO, .012, .03, .1, (-.32, 0, .62), seg=5))
    for s in (-1, 1):
        p += [folha('#5ec3f2', (.02, 0, .72), .17, .07, 0 if s > 0 else 180, 40, .012, .6, top='#c9efff'),
              folha('#8f9cf0', (.02, 0, .71), .12, .05, 0 if s > 0 else 180, -20, .012, .6)]
    p += [ball(ESCURO, (.018, .018, .07), (.02, -.01, .72), seg=5, rings=4), cone(OURO, .012, .03, .08, (.02, 0, .61), seg=5)]
    p.append(cupula('#f7c1cb', .1, .1, (.35, 0, .58), 7, '#fff0ee'))
    p.append(gema('#fffaf0', .035, (.35, -.09, .61)))
    modelo('sala_vitrine', p)


def tapete_longo():
    p = [box(COUROS[0], (1.3, 3.3, .016), (0, 0, .008), top='#b9524a')]
    p += [box(OURO, (.05, 3.3, .02), (s * .56, 0, .01)) for s in (-1, 1)]
    p += [box(OURO, (1.3, .05, .02), (0, s * 1.56, .0101)) for s in (-1, 1)]
    modelo('sala_tapete', p)


# ---------- paredes ----------
def cartaz(nome, fundo, desenho, moldura=(MADEIRA, MADEIRA2)):
    p = [box(moldura[0], (.62, .04, .74), (0, -.02, 0), top=moldura[1]), box(fundo, (.52, .03, .64), (0, -.04, 0))]
    modelo(nome, p + desenho)


def paredes():
    cartaz('sala_cartaz_farmacia', '#dff3ea', [cruz('#43b56e', 0, -.07, .08, .16, '#6fd394'), box(VERDE, (.34, .02, .03), (0, -.06, -.16)),
                                               box(VERDE, (.24, .02, .03), (0, -.06, -.23))], (VERDE, VERDE2))
    c = []
    c.append(prisma('#f28fb4', curva(lambda a: .1 + .08 * abs(math.sin(2.5 * a)), 20, 0, .08), -.085, -.05, fundo=False, top=ROSA2))
    c += [tampo(OURO, .055, -.1, 0, .08, 8), box(FOLHA, (.025, .02, .26), (0, -.06, -.16)), folha(FOLHA, (0, -.065, -.2), .15, .015, 0, 35, .04, top=FOLHA2)]
    cartaz('sala_cartaz_flor', '#fff6ee', c, ('#8a6bb8', '#a98bd4'))
    maca = curva(lambda a: .15 * (1 + .1 * math.cos(2 * a)) - .04 * math.exp(-((a - math.pi / 2) / .35) ** 2), 20, 0, -.03)
    cartaz('sala_cartaz_fruta', '#fff0c6', [prisma('#e0483f', maca, -.09, -.05, fundo=False, top='#ff7a62'), box(TRONCO, (.02, .03, .1), (0, -.07, .13)),
                                             folha(FOLHA2, (.01, -.07, .13), .13, .015, 0, 30, .035)], ('#6aa84f', '#93cc66'))
    modelo('sala_brasao', [
        prisma(OURO, escudo(1.5, 0, 0), -.08, 0, top='#ffe08a'), prisma('#8fd6f0', escudo(1.27, 0, 0), -.1, -.05, top='#d5f1fa'),
        prisma('#6bb558', [(-.24, -.14), (.24, -.14), (.11, .03), (-.04, .09), (-.14, .0)], -.12, -.06, top='#8fd06a'),
        prisma('#3f94b8', [(0, -.32), (.15, -.23), (.245, -.11), (-.245, -.11), (-.15, -.23)], -.125, -.06),
        disco('#ff9a4a', .075, -.1, .1, .18, .05, 10)])


if __name__ == '__main__':
    reset()
    farmacia_balcao(); farmacia_estante(); farmacia_balanca()
    flor_balcao(); flor_expositor(); flor_arara()
    hort_balcao(); hort_estante()
    hort_banca('sala_banca_a', [('#e0483f', '#ff7a62'), ('#ffb03a', '#ffd06a'), ('#8a5cc0', '#b58ae0'), ('#f0545e', '#ff8a86')])
    hort_banca('sala_banca_b', [('#8cc84b', '#c6e87a'), ('#ff8a3a', '#ffb05e'), ('#ffd84f', '#ffe98a'), ('#4f9c49', '#8fd06a')])
    pref_mesa(); pref_cadeira(); pref_vitrine(); tapete_longo(); paredes()
    bandeira('sala_bandeira_ilha', AZUL, AZUL2, OURO)
    bandeira('sala_bandeira_vila', '#58a84f', '#8fd06a', BRANCO)
    nomes = [o.name for o in bpy.data.objects if o.parent is None]
    fila(nomes, 6, 2.4, 2.4)
    for n in nomes:
        if 'cartaz' in n or 'brasao' in n:
            bpy.data.objects[n].location.z = .5
    bpy.context.view_layer.update()
    export('lojas')
    preview('lojas', size=(1800, 1300), target=(0, 3.6, .3), dist=24, elev=36, azim=0, ortho=14.5)
