# Contrato da versão 0.7 (vale acima de todos os outros onde diferir)

**Pedido do criador (resumo fiel):** melhorar a grama; repaginar os objetos do mapa (cadeira e banco, luminárias, baú, chafariz) e as barracas de lanche e de peixe, que estão "com pouco polígono"; repaginação TOTAL dos pisos (areia, trilhas de terra e os outros) e mais opções de piso; mapa um pouco maior; mais tipos de árvore de fruta; o jogo identifica sozinho computador, celular ou tablet e ajusta a tela; menu principal com Continuar, Novo jogo e Opções; durante o jogo, uma única janela com abas para mochila, coleções, mapa, objetivos e opções; tela principal o mais limpa possível: só a hora e se é dia ou noite; ícones novos e melhores, inclusive os de ferramentas, dentro dessa janela. "Rápido, mas muito bom visualmente."

Arte, nomes e textos ORIGINAIS (nada da Nintendo). Português do Brasil, frases curtas.

## Regras para agentes
- Cada um trabalha na SUA cópia (`/home/user/upload/w/<nome>`, um worktree com branch próprio) e só nos SEUS arquivos. O resto do jogo na cópia continua funcionando como na 0.6. Precisa de algo fora? Diga no resultado.
- Ao terminar: `git add` só dos seus arquivos e UM commit no seu branch (sem `dist/`, sem push). Mensagem curta em português.
- Leia deste contrato, do CLAUDE.md e dos seus arquivos só o necessário. Mantenha o estilo do código (comentários curtos em português). Nada de instalar pacote nem criar documento.
- Blender: `/tmp/claude-0/s/497096774076/scratchpad/bvenv/bin/python blender/<arquivo>.py`. `blender/lib.py`, `folhas.py` e `alvenaria.py` têm as ferramentas prontas (esferas, tornos, tábuas, telhas, pedras, folhas uma a uma); veja como `objetos.py` faz.
- Ver o resultado no jogo: `node tools/build.mjs` e `node tools/foto.cjs saida.png '{"cx":33,"cz":22,"dist":7,"hora":10}'` (campos no topo do arquivo; já limita os navegadores da máquina). OLHE as fotos com Read e melhore até ficar bonito de verdade: 2 a 4 rodadas, não mais. Temporários só em `/tmp/claude-0/s/497096774076/scratchpad/<nome>/`.
- A câmera fica sempre ao sul e do alto (~42°), a 7 a 18 m: capriche na frente, no topo e na silhueta. Pivôs, tamanho da pegada, nomes dos modelos e dos nós (`body`, `bulb`, `water`, `windows`...) não mudam.
- O chefe é o **Diretor do Jogo**: ele vê as fotos finais e aprova ou devolve com correções. Dúvida de verdade: decida pelo contrato e registre no resultado.
- Resultado final em até 15 linhas: o que fez, o que testou, o que falta, e os caminhos de 1 a 3 fotos finais.

## Donos
| Agente (ficha em `.claude/agents/`) | Arquivos |
| --- | --- |
| level | `src/core.js`, `src/world.js`, `src/data/map.js`, `src/data/npcs.js`, `src/data/buildings.js`, `src/save.js`, `src/critters.js`, `src/npc.js`, `src/sky.js`, `src/fishing.js`, `tests/check.mjs` |
| sistemas | `src/systems.js`, `src/interact.js`, `src/data/items.js`, `src/data/goals.js`, `src/progress.js`, `src/shop.js` |
| pisos | `src/terrain.js` (e só os campos `cor` de `KINDS` em `core.js`) |
| exteriores | `blender/flora.py`, `blender/folhas.py`, `assets/flora.glb`, `src/grass.js`, `src/props.js` |
| objetos | `blender/praca.py` → `assets/praca.glb`; em `blender/moveis.py` só `chair` e `floorlamp` → `assets/moveis.glb` |
| barracas | `blender/barracas.py` → `assets/barracas.glb` |
| interface | `src/ui.js`, `src/index.html`, `src/style.css` |
| menu-e-aparelhos | `src/main.js`, `src/camera.js`, `src/audio.js`, novos `src/device.js`, `src/options.js`, `src/menu.js`, `src/menu.css` |
| icones | `src/icons.js`, novo `src/mapview.js` |
| diretor-do-jogo | não escreve: aprova ou devolve |
| agrimensor, tecnico | conferência do mapa, testes (`tests/jogo.cjs`) e desempenho, depois da junção |
| coordenador | `src/assets.js`, `blender/objetos.py`, `tools/*`, docs, integração |

`praca.glb` e `barracas.glb` já são carregados depois de `objetos.glb`: um modelo com o mesmo nome substitui o antigo.

## Mundo
- `N` passa de 48 para **64**. A ilha da 0.6 (48x48) entra inteira num deslocamento fixo (`OFFSET_V2`, múltiplo de 4, ex. 8,8), com as mesmas construções e caminhos. Terra nova em volta, coerente e bonita, ~+35% de terra: um **pomar** com todas as árvores de fruta, uma praia com píer a leste e mais respiro entre a vila e as beiradas (é para ficar "mais fácil" de andar). Use alguns pisos novos no mapa (pisantes no jardim, cascalho ou seixos em trilhas, mosaico em volta do chafariz, folhas secas no bosque, areia rosa numa praia pequena).
- `KINDS` já tem os 20 pisos (índices 12 a 19 novos). Nada de `48` nem de `12 pisos` fixos no código: use `N` e `KINDS.length`.
- Save: `v: 3`, chave `ilha-prototipo-v3`; migra v2 (desloca posição, terreno, objetos; terreno que o jogador mudou é mantido) e v1. Chaves antigas não são apagadas, exceto no reset.
- **Árvores de fruta:** continuam `type:'tree'`, com campo opcional `fruta`: ausente = maçã (`fruit`), ou `orange | pear | cherry | peach | banana`. Salva, valida e migra. Sacudir, arrancar e colher dão o item certo; `ITEMS[seed].fruta` diz o que a semente planta (sementes `seed_orange` etc. já estão em `items.js`). O objetivo e as regras de maçã continuam valendo. No mapa novo: ao menos 2 de cada, já adultas.
- O `state` ganha `visto: {}` (ids de itens que já passaram pela mochila) para o catálogo: `systems.addItem` marca; o save antigo começa com o que há na mochila e no álbum.

## Plantas (flora)
- Modelos adultos `tree_orange tree_pear tree_cherry tree_peach tree_banana` (cada um reconhecível de longe pela copa: cerejeira rosa em flor, bananeira de folhas enormes, pereira alta e estreita, pessegueiro baixo e aberto, laranjeira redonda e escura) e frutas `fruit_orange` ... `fruit_banana` (origem no centro, como `fruit`). Muda e broto servem para todas. `props.js` escolhe por `obj.fruta` e pendura a fruta certa.
- Grama: lâminas com curva e ponta fina, variação de altura, cor e densidade em manchas naturais, touceiras, base mais escura, ponta iluminada, bordas que se misturam com os pisos vizinhos. Nada de aparência de tapete repetido. `grass.quality` 0..1 continua; `grass.setLevel('leve'|'medio'|'alto')` novo (chamado pelas Opções).

## Pisos (terrain)
- Repaginar os 12 e desenhar os 8 novos no shader, com relevo falso (luz e sombra nas pedras, juntas, sulcos), variação grande de cor em manchas e **transição natural entre pisos vizinhos** (areia que invade a grama em borda irregular, terra batida com beirada gasta, trilhas com pegadas e pedrinhas), areia com ondulação, brilho úmido perto da água e conchinhas. Água e espuma podem melhorar junto. Sem textura de imagem, sem custo por quadro novo na CPU.
- `topColor`, `warpX`, `warpZ` continuam exportados (o gramado usa).

## Objetos (praca) e barracas
- `praca`: `bench lamp sellbox mailbox fountain barrel crate fence fence_white sign parasol shell` (baú = `sellbox`: baú de verdade, com tampa abaulada, ferragens e moedas ou itens aparecendo). Teto de triângulos: chafariz 12 mil, baú 5 mil, banco 2500, poste 2500, guarda-sol 2500, correio 2500, barril e caixote 1500, placa 1500, cercas 900, concha 600, `chair` e `floorlamp` 2000. O poste mantém a altura da lâmpada (~1,6 m) e o nó `bulb`; o banco mantém a altura do assento.
- `barracas`: `stall_food` e `stall_fish`, até 18 mil triângulos cada: toldo de lona com caimento e babado, tábuas uma a uma, telhado ou varal, produtos modelados de verdade (sanduíche em camadas, suqueira de vidro com suco, casquinhas de sorvete, chapa; peixes com escamas e barbatanas no gelo, latinhas de isca, rede, boias, varas, caranguejo no balde), placa com símbolo, luzinhas. O dono fica atrás ou ao lado como hoje; o balcão continua atendendo pelo sul.

## Tela
- **Na tela do jogo só ficam a hora e o sinal de dia ou noite**, num relógio pequeno e bonito no alto. Ele é também o botão que abre a janela (no teclado: Tab ou Esc). Moedas, dia, objetivo, botões e ferramentas saem da tela.
- Aparecem só quando servem, discretos: a dica "E ..." perto de algo; avisos curtos; no toque, direcional flutuante (surge onde o dedo encosta no lado esquerdo, some ao soltar), `Agir` só quando há o que fazer e `Usar` só com ferramenta ou item na mão. Trocar de ferramenta no teclado mostra o ícone por ~1,5 s. Com a pá na mão no toque, um botãozinho troca Subir/Abaixar/Piso.
- **Janela única com abas** (ícone e nome): **Mochila** (ferramentas em cima, com modo da pá e pisos quando a pá é a escolhida; itens; moedas e dia), **Coleção** (Peixes, Bichos, Itens = catálogo de todos os itens do jogo, Prêmios), **Mapa**, **Objetivos**, **Opções** (também Ajuda, Voltar para casa, Voltar ao menu, Recomeçar). Lembra a última aba. Teclas: I, B, N (mapa), O, H abrem direto; Q e E trocam de aba. Loja, guarda-roupa, conversa e editor da casa continuam janelas próprias, no mesmo estilo novo.
- **Menu principal** ao abrir, sobre a ilha viva com câmera passeando devagar e a interface do jogo escondida: título "Ilha" desenhado (original), Continuar (só com jogo salvo, mostra dia e moedas), Novo jogo (confirma se já houver um), Opções. Teclado, mouse e toque. Com `?teste` o menu é pulado, a não ser com `&menu`.
- **device.js**: `device = { tipo:'computador'|'celular'|'tablet', deitado, toque }`, detectado sozinho (ponteiro, toques, tamanho físico da tela) e refeito ao girar ou redimensionar; aplica classes no `#ui`, escala da interface (`--k`), distância e campo da câmera, resolução e nível de grama. Nada cortado de 320x568 a 2560x1440, em pé e deitado, com recortes de tela.
- **options.js**: guarda em `ilha-opcoes` (fora do save): volumes de música, efeitos e ambiente, som ligado, aparelho (Automático, Computador, Celular, Tablet), tamanho da interface (Pequeno, Normal, Grande), gráficos (Automático, Leve, Médio, Alto), tela cheia. Vale na hora. Gráficos: resolução, sombra e `grass.setLevel?.()`. `audio.setVolume(grupo, 0..1)` novo.
- **Ligação entre interface e menu** (os dois trabalham ao mesmo tempo): `main.js` cria `ctx.options = createOptions(ctx)` e `ctx.device = createDevice(ctx)` ANTES de `createUI`. `options` = `{ list, get(id), set(id, valor), on(fn) }`, com `list = [{ id, nome, tipo:'escolha'|'deslizante'|'liga', valores?:[[valor,nome]], grupo }]`. `options.js` também exporta `optionsPanel(options)` → elemento pronto com todos os controles (visual em `menu.css`, classes `.opcoes .opcao`), usado no menu e na aba Opções. Volta ao menu: `ctx.toMenu()` (salva e mostra o menu, em `main.js`). Recomeçar: `ctx.newGame()`. O `ui` oferece `ui.show()`, `ui.hide()`, `ui.hub(aba?)`, `ui.isOpen`, `ui.releaseTouch()`, `ui.key(e)`. Na interface use `ctx.options?.` e `ctx.device?.` e um substituto simples para testar sozinho. O `#ui` já recebe do `device` as classes `computador|celular|tablet`, `deitado|em-pe`, `toque` e a variável CSS `--k`. O mapa: `import { createMapView } from './mapview.js'` (há um provisório; o de verdade é do agente icones). `tools/build.mjs` junta `style.css` e `menu.css`. O menu usa marcação própria criada em `menu.js`.
- Ids usados pelos testes e que continuam: `#tela #ui #relogio #hora #astro #dica #dicaTexto #direcional #btUsar #btAgir #conversa #fala #escolhas #fundo #janela #titulo #corpo #fechar #avisos #btEditar #editor #btPronto #carregando #erro #erroTexto`.

## Ícones
- `icons.js`: mesma API (`icon(id,px)`, `iconURL`, `kindIcon(k)`), desenhos novos e mais ricos: volume com luz, sombra e brilho, contorno macio, legíveis a 28 px e bonitos a 64 px. Todos os itens (com `cherry peach seed_orange seed_pear seed_cherry seed_peach seed_banana`), as 5 ferramentas, os 20 pisos e `ui_*` (os atuais e os novos `ui_map ui_options ui_goals ui_home ui_help ui_play ui_new ui_music ui_screen ui_phone ui_tablet ui_monitor ui_leaf ui_catalog ui_back ui_calendar ui_coin ui_sun ui_moon`).
- `mapview.js`: `createMapView(ctx)` → `{ canvas, draw() }`: mapa ilustrado visto de cima, lido de `ctx.world` (então mostra o que o jogador mudou), com prédios em símbolos, árvores, você (seta), vizinhos (carinhas ou pontos coloridos) e legenda dos lugares por `BUILDINGS[..].nome`; nítido em telas de alta densidade; usa `N`, nunca 48.
