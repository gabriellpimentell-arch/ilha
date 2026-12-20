import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from lib import *
from objetos import *  # formas extras, cores e modelo(); nao constroi nada ao importar

# Moveis da casa -> assets/moveis.glb. Frente = -Y, origem no chao no centro da pegada.
# picture e window: origem no centro, costas em y=0 (z=0 no jogo).

CREME, TURQUESA, TURQUESA2 = '#f3e2c0', '#4fb4c2', '#8fe0e6'


def cama():
    modelo('bed', [
        prisma(MADEIRA, espelha([(.55, 0), (.55, .62), (.42, .78), (.2, .84)]), .88, .95, top=MADEIRA2),
        prisma(MADEIRA, espelha([(.55, 0), (.55, .36), (.42, .46), (.2, .49)]), -.95, -.88, top=MADEIRA2),
        box(TRONCO, (1.04, 1.8, .18), (0, 0, .19)),
        box(BRANCO, (1.0, 1.76, .16), (0, 0, .32), bevel=.04),
        box(CORAL, (1.06, 1.15, .17), (0, -.295, .335), bevel=.04, top=CORAL2),
        box(CREME, (1.08, .18, .035), (0, .23, .4275), top=BRANCO),
        ball('#dfeef2', (.32, .17, .08), (0, .62, .45), seg=8, rings=5, top=BRANCO)])


def tv():
    p = [box(CORAL, (.7, .36, .46), (0, 0, .29), bevel=.05, top=CORAL2),
         box(BRANCO, (.47, .03, .35), (-.08, -.178, .29)),
         disco(BRANCO, .035, -.185, .25, .4, .04, 6),
         disco(OURO, .035, -.185, .25, .29, .04, 6),
         box(ESCURO, (.1, .02, .02), (.25, -.182, .19)),
         box(ESCURO, (.1, .02, .02), (.25, -.182, .15))]
    for s in (-1, 1):
        p.append(box(TRONCO, (.07, .26, .08), (s * .22, 0, .04)))
        p.append(cone(ESCURO, .009, .009, .3, (s * .07, 0, .65), (0, s * 25, 0), 4, smooth=False))
        p.append(gema(OURO, .028, (s * .135, 0, .79)))
    modelo('tv', p, screen=([box('#9fdde4', (.4, .03, .28), (-.08, -.19, .29), top='#d8f6f4')],
                            (-.08, -.19, .29)))


def rack():
    p = [box(MADEIRA, (1, .45, .06), (0, 0, .37), top=MADEIRA2),
         box(TRONCO, (.92, .4, .25), (0, 0, .22), top='#b8845a')]
    for s in (-1, 1):
        p.append(box(MADEIRA, (.42, .03, .19), (s * .225, -.2, .22), top=MADEIRA2))
        p.append(gema(OURO, .025, (s * .07, -.225, .23)))
        p += [box(TRONCO, (.07, .07, .12), (s * .4, y, .06)) for y in (-.14, .14)]
    modelo('tvstand', p)


def sofa():
    p = [box('#5f9f55', (1.4, .62, .22), (0, -.01, .11)),
         box('#69b055', (1.4, .2, .64), (0, .25, .34), bevel=.05, top='#8fce70')]
    for s in (-1, 1):
        p.append(box('#7fc263', (.6, .5, .14), (s * .305, -.085, .25), bevel=.03, top='#a3da82'))
        p.append(box('#62a852', (.17, .68, .46), (s * .665, -.01, .23), bevel=.04, top='#8fce70'))
    modelo('sofa', p)


def mesa():
    p = [box(MADEIRA, (.9, .9, .07), (0, 0, .465), bevel=.03, top=MADEIRA2),
         box(TRONCO, (.7, .7, .07), (0, 0, .41)),
         box(BRANCO, (.46, .46, .012), (0, 0, .506), (0, 0, 45)),
         box('#ff9d89', (.26, .26, .012), (0, 0, .518), (0, 0, 45))]
    for x in (-.33, .33):
        p += [cone(TRONCO, .032, .045, .45, (x, y, .225), seg=6, top=MADEIRA) for y in (-.33, .33)]
    modelo('table', p)


def cadeira():
    p = [box(MADEIRA, (.44, .42, .06), (0, 0, .25), bevel=.02, top=MADEIRA2),
         box('#ff9d89', (.36, .32, .04), (0, -.02, .285), bevel=.015),
         prisma(MADEIRA, espelha([(.2, .24), (.21, .56), (.15, .65), (.06, .68)]), .155, .205, top=MADEIRA2)]
    for x in (-.17, .17):
        p += [box(TRONCO, (.05, .05, .24), (x, y, .12)) for y in (-.16, .16)]
    modelo('chair', p)


def tapete():
    # faixas lado a lado, sem sobrepor
    modelo('rug', [
        torno(TURQUESA, [(.9, 0), (.88, .03), (.72, .03)], 20, tampa=False, smooth=False),
        torno(BRANCO, [(.72, .03), (.6, .03)], 20, tampa=False, smooth=False),
        torno(TURQUESA2, [(.6, .03), (.3, .03)], 20, tampa=False, smooth=False),
        torno(OURO, [(.3, .03), (0, .03)], 20, smooth=False)])


def vaso():
    p = [torno(CORAL, [(.14, 0), (.2, .25), (.21, .31), (.17, .31), (.16, .25)], 8,
               tampa=False, top=CORAL2),
         torno('#7a5638', [(.165, .26), (0, .27)], 8)]
    for i in range(7):
        a = i * 360 / 7
        cor = FOLHA if i % 2 else '#6bb954'
        p.append(folha(cor, (0, 0, .25), .52 if i % 2 else .44, .1, a, 68 if i % 2 else 48, .025, top='#9ada72'))
    modelo('plantpot', p)


def estante():
    p = [box(TRONCO, (.94, .03, 1.2), (0, .135, .65))]
    p += [box(MADEIRA, (.04, .35, 1.3), (s * .48, 0, .65), top=MADEIRA2) for s in (-1, 1)]
    p += [box(MADEIRA2, (.94, .33, .04), (0, 0, z)) for z in (.05, .45, .86, 1.27)]
    livros = [(-.38, .47, .26, CORAL), (-.295, .47, .3, TURQUESA), (-.21, .47, .24, OURO), (-.125, .47, .28, FOLHA),
              (.2, .88, .25, '#8f8fd0'), (.285, .88, .29, BRANCO), (.37, .88, .23, CORAL)]
    for x, z, h, cor in livros:
        p.append(box(cor, (.075, .2, h), (x, -.02, z + h / 2 - .005)))
    p += [box('#e8c48f', (.36, .24, .22), (-.22, -.02, .175), top='#f5dcb0'),
          box(TURQUESA2, (.34, .24, .18), (.22, -.02, .155), top='#c5f1f0'),
          torno(TURQUESA, [(.05, .465), (.09, .55), (.04, .66)], 6, (.22, -.02, 0), top=TURQUESA2),
          gema('#ff9d89', .08, (-.25, -.02, .95), BRANCO)]
    modelo('shelf', p)


def abajur():
    corpo = [torno(TRONCO, [(.17, 0), (.16, .05), (.05, .09)], 8, smooth=False, top='#b8845a'),
             torno(MADEIRA, [(.025, .06), (.02, 1.1)], 6, tampa=False),
             torno(CORAL, [(.235, 1.0), (.23, 1.04)], 10, tampa=False),
             gema(OURO, .035, (0, 0, 1.39))]
    cupula_luz = [torno(LUZ, [(.22, 1.01), (.13, 1.36)], 10, base=True, top='#fff6d2')]
    modelo('floorlamp', corpo, bulb=(cupula_luz, (0, 0, 1.18)))


def quadro():
    modelo('picture', [
        box(MADEIRA, (.62, .04, .47), (0, -.02, 0), top=MADEIRA2),
        box('#a9e3ea', (.52, .03, .37), (0, -.037, 0), top='#e6f8f4'),
        disco(OURO, .055, -.052, .13, .08, .02, 8),
        prisma(FOLHA2, [(-.26, -.185), (.26, -.185), (.26, -.05), (.12, -.01), (-.06, -.09), (-.26, -.03)],
               -.074, -.04),
        torno(TRONCO, [(.012, -.1), (.012, -.02)], 3, (-.15, -.075, 0), tampa=False),
        gema(FOLHA, .05, (-.15, -.07, .01))])


def janela_dentro():
    p = [box(BRANCO, (.94, .07, .94), (0, -.035, 0)),
         box('#aee7ee', (.78, .07, .78), (0, -.05, 0), top='#e9faf6'),
         box(BRANCO, (.05, .07, .78), (0, -.064, 0)),
         box(BRANCO, (.78, .07, .05), (0, -.076, 0)),
         box(MADEIRA, (1.04, .16, .06), (0, -.08, -.49), top=MADEIRA2),
         box(TRONCO, (1.2, .04, .04), (0, -.14, .54))]
    for s in (-1, 1):
        q = [(.3, .53), (.36, -.1), (.42, -.4), (.58, -.4), (.56, .53)]
        pts = [(x, z) for x, z in reversed(q)] if s > 0 else [(-x, z) for x, z in q]
        p.append(prisma('#ff9d89', pts[::-1], -.175, -.125, top='#ffc2b0'))
        p.append(box(OURO, (.24, .08, .05), (s * .47, -.15, -.16)))
        p.append(box(TRONCO, (.04, .13, .03), (s * .52, -.065, .54)))  # suporte do varao
        p.append(gema(OURO, .04, (s * .61, -.14, .54)))
    modelo('window', p)


def fogao():
    p = [box(BRANCO, (.7, .56, .6), (0, 0, .34), bevel=.03),
         box(TRONCO, (.62, .48, .08), (0, 0, .04)),
         box('#8b9599', (.64, .5, .03), (0, 0, .64)),
         box(BRANCO, (.68, .06, .2), (0, .235, .72), top=CREME),
         box(TURQUESA, (.54, .03, .3), (0, -.28, .28), top=TURQUESA2),
         box('#ffb45e', (.36, .03, .14), (0, -.292, .27), top=OURO),
         box(METAL, (.44, .04, .03), (0, -.31, .4))]
    for x in (-.17, .17):
        p.append(torno(ESCURO, [(.11, .65), (.1, .67)], 8, (x, -.04, 0), smooth=False))
        p.append(gema(CORAL, .032, (x, -.285, .54)))
    # panelinha
    p.append(torno(CORAL, [(.1, .668), (.11, .78)], 8, (-.17, -.04, 0), top=CORAL2))
    p.append(gema(OURO, .025, (-.17, -.04, .795)))
    modelo('stove', p)


def geladeira():
    modelo('fridge', [
        box('#79c9d2', (.66, .52, 1.26), (0, .03, .67), bevel=.04, top='#b5ecec'),
        box(TRONCO, (.56, .42, .08), (0, .03, .04)),
        box('#8fd9df', (.6, .07, .74), (0, -.245, .46), bevel=.025, top='#b5ecec'),
        box('#a6e5e8', (.6, .07, .34), (0, -.245, 1.05), bevel=.025, top='#d0f5f3'),
        box(BRANCO, (.04, .05, .24), (-.23, -.295, .66)),
        box(BRANCO, (.04, .05, .16), (-.23, -.295, 1.02)),
        box(OURO, (.09, .02, .09), (.1, -.282, 1.06)),
        gema(CORAL, .03, (.19, -.285, .98))])


def radio():
    p = [box(MADEIRA, (.35, .16, .2), (0, 0, .12), bevel=.025, top=MADEIRA2),
         disco(CREME, .062, -.08, -.085, .12, .03, 8),
         disco(TRONCO, .035, -.09, -.085, .12, .03, 8),
         box(LUZ, (.12, .02, .05), (.075, -.08, .155)),
         gema(CORAL, .022, (.045, -.09, .085)),
         gema(CORAL, .022, (.11, -.09, .085)),
         cone(METAL, .005, .005, .18, (.15, .03, .29), (0, 20, 0), 4, smooth=False)]
    p += [box(TRONCO, (.05, .12, .04), (s * .11, 0, .02)) for s in (-1, 1)]
    modelo('radio', p)


def armario():
    p = [box(MADEIRA, (1, .5, 1.3), (0, .02, .73), bevel=.03, top=MADEIRA2),
         prisma(TRONCO, espelha([(.53, 1.34), (.53, 1.42), (.3, 1.5), (.1, 1.53)]), -.26, .28, top='#b8845a'),
         gema(CORAL, .05, (0, -.265, 1.44))]
    for s in (-1, 1):
        p.append(box(MADEIRA2, (.43, .04, .84), (s * .225, -.23, .9), top=CREME))
        p.append(box(MADEIRA2, (.43, .04, .24), (s * .225, -.23, .28)))
        p.append(gema(OURO, .028, (s * .06, -.265, .86)))
        p.append(gema(OURO, .028, (s * .225, -.265, .28)))
        p.append(box(TRONCO, (.1, .44, .1), (s * .42, .02, .05)))
    modelo('wardrobe', p)


def capacho():
    modelo('doormat', [
        box(TERRA, (.8, .5, .02), (0, 0, .01)),
        box('#e2bd86', (.68, .38, .02), (0, 0, .021)),
        folha(FOLHA, (-.14, 0, .033), .28, .08, 0, 0, .01, top=FOLHA2)])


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
