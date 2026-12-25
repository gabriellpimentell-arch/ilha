# Contrato da versão 0.3 (vale ACIMA do CLAUDE.md onde diferir)

**Pedido do criador (resumo fiel):** inventário em quadradinhos com um item por bloco; tirar a barra de baixo (subir/baixar blocos etc.) e deixar só direcional, "Agir" e o item que se clica para usar; uma pequena aba de ferramentas, e só ao pegar a PÁ aparecem subir/abaixar/piso; mapa maior com casas, barraquinhas e vilarejo; farmacinha (remédios), floricultura, hortifruti (frutas), prefeitura com prefeito, pescador; pescar com vara; todos os bichos e insetos coletáveis; animação do personagem abrindo uma bolsinha onde entra tudo que é coletado; mais personagens; mais cabelos, roupas e opções de OLHOS no armário; botão de edição dentro da casa para mover todos os móveis; mais pisos e gramas; personagens com visual melhor e mãozinha de luva (4 dedos juntos e polegar solto). "Evite erros", "não demore".

Arte, nomes e textos ORIGINAIS (nada da Nintendo, nem nomes, nem visual de personagens dela). Português do Brasil.

## Regras para agentes
- Escreva SÓ nos seus arquivos. Outros agentes escrevem os deles AGORA: módulos vizinhos podem estar quebrados por alguns minutos; confie neste contrato e use `?.` só onde faz sentido. Precisa de algo fora? Diga no resultado.
- Nada de git (o coordenador faz os commits). Nada de instalar pacote. Não crie documentos.
- Leia o CLAUDE.md, este contrato e os SEUS arquivos; não leia o resto à toa. Mantenha o estilo do código (comentários curtos em português).
- Teste a sua parte isolada (Node com mundo falso, ou esbuild do seu módulo para checar sintaxe). Navegador: no máximo o indispensável, a máquina é compartilhada (4 núcleos). Temporários só em `/tmp/claude-0/s/497096774076/scratchpad/<seu-nome>/`.
- Terminou: releia o que fez uma vez procurando erro, corrija e entregue. Resultado final em até 15 linhas: o que fez, o que testou, o que falta.

## Donos
| Agente | Arquivos |
| --- | --- |
| coordenador | `src/core.js`, `src/data/buildings.js`, `src/assets.js`, `src/main.js`, `tools/*`, docs |
| personagens | `blender/personagens.py`, `assets/personagens.glb`, `src/face.js`, `src/outfit.js` |
| objetos | `blender/objetos.py`, `assets/objetos.glb`, `src/props.js` |
| bichos | `blender/bichos.py` (novo), `assets/bichos.glb` (novo), `src/critters.js` |
| movimento | `src/anim.js`, `src/player.js`, `src/camera.js`, `src/bag.js` (novo), `src/fishing.js` (novo) |
| mundo | `src/world.js`, `src/data/map.js`, `src/terrain.js`, `src/sky.js`, `src/save.js` |
| tela | `src/ui.js`, `src/index.html`, `src/style.css` |
| icones | `src/icons.js` (novo), `src/audio.js` |
| regras | `src/data/items.js`, `src/shop.js`, `src/systems.js`, `src/interact.js`, `src/data/goals.js`, `src/progress.js` |
| vizinhos | `src/npc.js`, `src/data/npcs.js`, `src/data/dialogues.js` |
| interiores | `src/interior.js` |
| agrimensor | `tests/check.mjs` |

## Mundo
- `N = 48`. `KINDS` (12 pisos) e `isGrass(k)` em `core.js`; `BUILDINGS` e `isBuilding(type)` em `data/buildings.js` (prontos, leia-os).
- `serialize()`: `kinds` = 1 letra por célula em base 36 (`k.toString(36)`); `heights` igual a antes.
- `world.edit(op,cx,cz,occupied,kind)` e `canEdit(op,cx,cz,occupied,kind)`: `op` = `'raise' | 'lower' | 'floor'` (o antigo `path` acabou). `floor` aplica `kind`; se já for esse piso: `{ok:false, reason:'Já é esse piso.'}`. Evento `terrain{op,cx,cz}` com op novo.
- Construções: objeto `{type,cx,cz}` ocupa `w x d` células, bloqueia, não se remove nem se edita embaixo; a faixa de 3 células em frente à porta (cz+d) é reservada (todas as construções com `acao`). `world.house` como antes; novo `world.buildings` = lista dos objetos construção com `{obj, def, door:{cx,cz}}`; `world.building(type)` → o primeiro ou null.
- Tipos novos de 1 célula: bloqueiam `palm pine flowerpot sign fence_white parasol barrel crate`; não bloqueiam `flower_pink flower_white flower_purple`. `palm`/`pine`: decorativas, arrancáveis como `bush`, sem estágio.
- Mapa: a ilha antiga fica inteira (casa, jardim, praça, mirante) numa parte do mapa novo; ao lado, ligada por terra, a **vila** com praça, chafariz, prefeitura, 3 lojas, 2 barraquinhas; e um bairro com 3 a 4 chalés, um bosque e uma praia com píer (piso `madeira` avançando no mar, para pescar) e um lago. Caminhos ≥2 células na vila. Terra: 900 a 1200 células; ≤ 26 árvores (`tree`+`palm`+`pine`), ≤ 45 flores.
- `points` (todos alcançáveis a pé a partir do spawn): `praia jardim praca mirante casaCoelho casaRaposa` + `vila` (praça da vila), `prefeitura farmacia floricultura hortifruti pesca lanches` (célula em frente ao balcão/porta, 1 para o lado para não tapar), `pier bosque lago casaCapivara casaGato casaCoruja casaOvelha casaPorco casaUrso casaCachorra` (perto dos chalés; podem repetir a vizinhança, não a célula).
- `OLD_OFFSET = {x,z}` exportado de `map.js`: onde a grade antiga 24x24 caiu na nova.

## Estado (save)
`state` ganha: `tool` (`'hand'|'shovel'|'can'|'net'|'rod'`), `shovel` (`'raise'|'lower'|'floor'`), `floor` (índice em KINDS, padrão 2), `hold` (id de item na mão ou null; substitui `seed`), `room` (`{}` ou `{ [idMovel]: {x,z,rot} }`), `album` (`{ [itemId]: vezes }` peixes e bichos já pegos), `prizes` (`{ [marco]: true }`), `buff` (`{ [tipo]: minutosDeJogoRestantes }`), `look.eyes`, `look.eyesColor`.
Save novo: `v: 2`, chave `ilha-prototipo-v2`. `loadState` sem v2 lê o v1 e MIGRA: moedas, itens, amizade, objetivos, visual, posição (deslocada); terreno e objetos da ilha antiga são copiados na posição `OLD_OFFSET` (só onde o mapa novo não pôs construção/caminho novo). Nunca derruba o jogo. A chave v1 não é apagada (exceto no reset).

## Itens (`ITEMS` em data/items.js) — ids fechados
Campos: `nome, venda, compra|null, tipo, desc` + `planta`/`coloca`. (`icone` emoji some: o desenho vem de `icons.js`.)
- `tipo:'fruta'` (comer: corre mais por pouco tempo): `fruit`(Maçã) `orange pear grape banana watermelon strawberry`
- `tipo:'lanche'`: `suco sanduiche sorvete`
- `tipo:'remedio'`: `med_vitamina` (corre mais, 3 h), `med_cha` (bichos não fogem, 3 h), `med_tonico` (peixe morde logo, 3 h), `med_adubo` (a planta à frente cresce um estágio na hora)
- `tipo:'achado'`: `shell flower boot`(bota velha) ; `bouquet` (buquê: presente, +amizade)
- `tipo:'semente'`: `seed_tree seed_red seed_yellow seed_blue seed_pink seed_white seed_purple` (`planta:'flower_pink'` etc.)
- `tipo:'enfeite'` (`coloca:true`): `fence fence_white lamp bench flowerpot parasol`
- `tipo:'isca'`: `isca` (gasta 1 por arremesso, se tiver; morde mais rápido e melhora o peixe)
- `tipo:'peixe'`: `fish_sardinha fish_tilapia fish_palhaco fish_baiacu fish_dourado fish_polvo fish_lua fish_tubarao`; campos `onde:'mar'|'lago'|'tudo'`, `horas:[ini,fim]|null`, `raro:0..1`
- `tipo:'bicho'`: `bicho_<modelo>` para cada modelo de criatura; `modelo:'<modelo>'`
- Modelos de criatura (12): `pato borboleta borboleta_azul caranguejo passarinho joaninha libelula besouro vagalume sapo caracol abelha`.
- `SHOPS = { lojinha, farmacia, floricultura, hortifruti, pesca, lanches }`, cada uma `{ nome, itens:[ids] }`. `lojinha` é a caixa de vendas de casa (compra tudo do jogador, vende sementes/enfeites). Em qualquer loja se pode vender. `floricultura`: sementes, `bouquet`, `flowerpot`, `flower`; `pesca`: `isca`.
- Ferramentas não são itens; ícones `tool_hand tool_shovel tool_can tool_net tool_rod`.

## APIs novas
- **icons.js**: `icon(id, px=40)` → string SVG (inline, viewBox 0 0 48 48, original, contorno `#4a3a35`, cores vivas e legíveis a 32 px); cobre TODO id de item, ferramentas e `ui_raise ui_lower ui_floor ui_bag ui_edit ui_rotate ui_check ui_close ui_reset ui_sound ui_mute ui_book ui_star ui_empty`; id desconhecido → um pacotinho. `iconURL(id)` → data URL do SVG (com `width`/`height`, serve para textura). `kindIcon(k)` → amostra do piso k.
- **audio.js** sons novos: `cast bite reel catch net bag_open bag_close eat camera place_furniture rotate`; e `step` respeita `KINDS[k].som` (dentro de casa kind = 9, madeira).
- **anim.js** ações novas do rig: `net` (golpe da rede, onHit no impacto), `cast` (arremesso, onHit quando a boia cai), `fishing` (pose parada, loop), `reel` (puxa), `show` (ergue o que pegou e sorri, ~1 s), `bag` (abre a bolsa na frente do corpo com as duas mãos e olha para dentro, ~1,1 s, onHit em 0,55 s), `eat` (leva à boca, mastiga). Loops param com `rig.stop()`.
- **player.js**: ferramenta na mão por `state.tool`: shovel→`shovel`, can→`can`, net→`net`, rod→`rod` (modelos em objetos.glb: shovel/can; bichos.glb: net/rod). `speedBonus` lido de `ctx.systems.buff('correr')` (×1,25). `floor` usa a ação `build`.
- **bag.js** `createBag(ctx)` → `{ update(dt), collect(id, n=1, from=null) → Promise, busy }`. Bolsinha (modelo `bag`, partes `body` e `flap`) sempre pendurada no quadril do jogador; em `collect` o jogador faz a ação `bag` virado para a câmera, a bolsa vem para a frente e abre a aba, o ícone do item (sprite com `iconURL`) voa de `from` (Vector3 ou {x,y,z}; senão de cima da cabeça) em arco para dentro, some com partículas, a aba fecha. NÃO mexe no inventário (quem dá o item é systems). Pedidos seguidos entram na fila; com mais de 1 na fila, os ícones entram juntos numa animação só. Trava o jogador no máximo 1,2 s e sempre destrava (try/finally); respeita `rig.playing` sit/sleep (aí só o ícone voa). Funciona dentro e fora de casa (sprite sem curva dentro).
- **fishing.js** `createFishing(ctx)` → `{ update(dt), use(), cancel(), active }`. `use()` com a vara: sem estar pescando, exige água (nível 0) a 1–3 células na direção do olhar → arremessa boia (`bobber`), sombra de peixe se aproxima, beliscadas falsas (0–2), mordida (boia afunda, som `bite`, "!" sobre a cabeça, janela de 0,9 s; 1,2 s no toque); `use()` ou Agir na janela → `reel` → `show` com ícone grande sobre a cabeça → `ctx.systems.addCatch(id)` → `ctx.bag.collect(id,1,pos)`. Errou/puxou cedo: aviso simpático, sem punição. Sorteio em `ctx.systems.pickFish({lago:boolean})`. Andar ou trocar de ferramenta cancela. Água interna (não ligada à borda do mapa) = lago.
- **critters.js** → `{ update(dt), list, catchAt(x,z,r) → {model,pos}|null, release(model,x,z) → bool }`. `catchAt` tira a criatura mais próxima no raio (some com "puf"); outra nasce longe do jogador depois de 60–120 s. 14 a 18 criaturas no mapa, só perto das áreas certas (abelha/borboleta/joaninha em flores, libélula/sapo/pato em água doce ou margem, caranguejo na areia, vagalume só à noite, besouro/caracol no bosque). `ctx.systems.buff('calma')` → não fogem. Longe do jogador (>18 m): invisível e sem cálculo caro.
- **systems.js** novos: `buff(tipo)→bool` (`'correr'|'calma'|'sorte'`), `addCatch(id)` (dá o item, soma no `album`, emite `catch{id,novo}`), `pickFish({lago})→id`, `useItem(id)→{ok,reason,hold?}`, `album()→[{id,vezes}]`, `claimPrizes()→[...]`. `collect/shakeTree/uproot` continuam dando os itens e chamam `ctx.bag?.collect(id,n,pos)`. Compras não abrem a bolsa. Eventos novos: `catch{id,novo}`, `eat{id}`, `gift{npc,id}`, `prize{marco}`, `buff{tipo}`.
- **shop.js**: `open(shopId='lojinha')`, `buy(id,n,shopId='lojinha')`, `sell`, `sellAll` (não vende sementes, enfeites, remédios, iscas, buquê).
- **interact.js**: `act()` (E/Agir), `useTool()` (Espaço/Usar), `useItem(id)` (clicar no inventário: comer, remédio, semente/enfeite → `state.hold=id`, `state.tool='hand'`; bicho → solta à frente; buquê/fruta/lanche com vizinho perto → presente), `get usingLabel`→ texto curto do que "Usar" faz agora. Com `state.hold`: Usar planta/coloca na célula à frente (contorno como hoje). Rede: golpe → `critters.catchAt` à frente → `addCatch` + bolsa. Vara → `ctx.fishing.use()`. Pá → op `state.shovel`, piso `state.floor`. Portas de `world.buildings`: casa entra; loja abre a loja; prefeitura → `ui.collection()`; `bater` → toast. Também com água à frente e E: dica "Pescar" se a vara estiver na mão. Segurar Espaço repete só pá e regador.
- **npc.js / npcs.js**: 9 vizinhos (ids = modelos): `coelho` Pipoca, `raposa` Tobias, `capivara` Prefeito Barnabé, `gato` Nino (pescador, `loja:'pesca'`), `coruja` Dra. Olívia (`loja:'farmacia'`), `ovelha` Flora (`loja:'floricultura'`), `porco` Chico (`loja:'hortifruti'`), `urso` Tião (`loja:'lanches'`), `cachorra` Mel (moradora, corre pela vila). Lojistas passam o dia (8h–18h) no ponto da loja. NPC a mais de 20 m do jogador: `group.visible=false` e simulação barata. Nino pesca de verdade na aparência (`rod` na mão, ação `fishing`).
- Conversa: `interact.talkTo` mostra as falas de `getDialogue`; se `npc.data.loja`, oferece antes as escolhas `Ver a loja` / `Conversar`; se `npc.id==='capivara'`: `Ver coleção` / `Conversar`.
- **interior.js** `edit`: `{ active, selected, start(), stop(), pick(id|null), move(dx,dz), rotate(), reset(), onChange }`. Em edição o jogador fica travado num canto livre (ou some), a câmera mostra a sala toda. Toque/clique num móvel no `canvas #tela` seleciona e arrastar move (o próprio interior.js escuta os ponteiros enquanto `active`), com encaixe de 0,1 m, contorno verde/vermelho; posição inválida volta à última válida ao soltar. Todo móvel de chão se move (cama, armário, TV com rack, rádio com mesa, sofá, luminária, fogão, geladeira, estante, cadeiras, vasos, tapete); quadros e janelas deslizam? NÃO: ficam fixos. Regra: dentro da sala, sem sobrepor outro que bloqueia, porta/tapete da entrada livre, e ainda dá para chegar da porta à cama e ao guarda-roupa. Salva em `state.room` e `ctx.save?.mark()`. Pontos de interação seguem os móveis.
- **ui.js**: `shop(id)`, `collection()` (álbum: peixes e bichos em quadradinhos, silhueta se ainda não pegou, prêmios do prefeito), `bag()` (inventário em grade de blocos), `wardrobe(spot)`, resto igual. Janela da mochila: grade com no mínimo 24 blocos, quantidade no canto; clicar no bloco seleciona e mostra nome, descrição e o botão da ação (`Comer`, `Segurar`, `Usar`, `Soltar`, `Dar para X`), duplo clique usa direto.
- HUD: topo como hoje. Embaixo: direcional à esquerda, à direita `Agir` e `Usar` (mostra o ícone da ferramenta ou do item na mão), SEMPRE visíveis (também no computador, menores). Uma pequena aba de ferramentas (`#btFerramentas`, ícone da atual) que abre/fecha um painelzinho com as 5; com a pá escolhida aparece ao lado a barrinha `Subir / Abaixar / Piso`, e com Piso, as amostras dos 12 pisos. Com item na mão, um botão pequeno "Guardar". Teclas: 1 a 5 ferramentas, Z/X/C modo da pá, Q/R troca piso ou item na mão, I mochila, O objetivos, B coleção, H ajuda, M som.
- Dentro de casa: botão `#btEditar` (ícone `ui_edit`, texto "Editar casa"); em edição, a barra `#editor` com Girar, setas ◀ ▲ ▼ ▶, Restaurar, Pronto. Teclas: setas movem, R gira, Esc termina. `ui.isOpen` é true durante a edição.

## Guarda-roupa (`LOOK` em outfit.js; `LOOK_SLOTS = ['eyes','hair','top','bottom']`)
Estilos existentes ficam com os mesmos ids. Total: 11 cabelos (novos: `cacheado longo franjinha tranca espetado moicano`), 8 blusas (novas: `jardineira colete social vestido`), 6 de baixo (novos: `shortinho saia_longa jogger`), 8 olhos (`redondo` padrão, `brilhante gatinho sonolento pontinho estrela cilios sereno`), cores de olhos (6+). `validLook` completa o que faltar.
`createFace(mesh, kind, {style, color}={})`, com `setStyle(style,color)`; o jogador tem material/atlas próprio (redesenhado ao trocar), os vizinhos dividem um só. `rig.face.setStyle` é chamado por `createOutfit(group).apply(look)` → devolve o look válido; player.js liga os dois (`rig.face?.setStyle?.(look.eyes, look.eyesColor)`).

## Modelos
- **Rig** (jogador e 9 vizinhos): os mesmos nós de hoje; `handL` e `handR` nós vazios na mão. Mãos em luva: palma+4 dedos numa peça arredondada e polegar separado. Jogador ≤ 4000 tri (visual padrão), vizinho ≤ 3700, criatura ≤ 350.
- **bichos.glb**: as 12 criaturas (as 4 antigas SAEM de personagens.glb e vêm para cá), `net`, `rod` (mesmo pivô/orientação de `shovel`: pivô no cabo, pendendo para -Z do Blender), `bobber`, `bag` (partes `body`, `flap` com pivô na dobradiça de cima; ~0,24 m de largura, frente +Z).
- **objetos.glb** novos: todas as `BUILDINGS` (origem = CENTRO da pegada no chão; casa como hoje; nós `body`, `windows`, e `door` se tiver), e os tipos de 1 célula novos. Prédio ≤ 1800 tri, barraca ≤ 900, resto ≤ 500 (`palm`/`pine` ≤ 600). Cada loja com cara própria e letreiro com símbolo (cruz verde, flor, maçã, peixe, sanduíche, brasão), sem texto.
- Desempenho (com sombra): zoom normal ≤ 165 draw calls e 135 mil tri; câmera toda afastada (18 m) ≤ 225 e 180 mil. `tests/jogo.cjs desempenho` confere 96 vistas.
- `props.js` só desenha o chão que a câmera vê e abre um furo no que tapa o jogador (`seeThrough`).
