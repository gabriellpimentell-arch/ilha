# Ilha — protótipo (contrato do projeto)

> **Versão 1.0 (em construção):** `docs/contrato-1.0.md` (dois saves e a ilha com história) vale acima de tudo para o que é novo. Ideia e números: `docs/prompt/08-ilha-nova.md`.
>
> **Versão 0.9 (atual, a vila pronta):** `docs/contrato-0.9.md` vale para o resto.
>
> **Versão 0.8:** `docs/contrato-0.8.md` vale acima de tudo; nele, o "Ajuste do criador" vale primeiro (jogo calmo, a cidade é o foco).
>
> **Versão 0.7:** `docs/contrato-0.7.md` vale no que a 0.8 não mudou.
>
> **Versão 0.3:** leia também `docs/contrato-0.3.md` (mapa 48x48, vila, itens, ferramentas, pesca, bolsa, edição da casa). Onde os dois diferirem, vale o 0.3. Versão 0.4 (salas das lojas e bolsa nas costas): `docs/contrato-0.4.md`, que vale sobre os dois. Testes: `node tests/check.mjs` (regras e modelos) e, depois de `node tools/build.mjs`, `node tests/jogo.cjs [pasta-fotos] [cenários]` (navegador).

**Equipe (só ela):** 22 agentes em `.claude/agents/`, regras em `docs/equipe.md`: os 15 do criador, o Crítico (só sugere), o de Prompt, que mantém `docs/prompt/PROMPT.md`, e os 4 que dividem a parte técnica (`testes`, `telas`, `som`, `aplicativo-pc`) e o `interprete`, que transforma a fala do criador em missões, itens e números. Tudo o que for construído segue esse prompt; nele só entra o que o criador confirmou. Nenhum outro agente.

Descrição completa do jogo (para ler, não é contrato): `docs/JOGO.md`.

**Aplicativo de PC** (`app/pc/`, `.github/workflows/`): `docs/aplicativos.md`. O de Android está parado a pedido do criador: não mexa nele sem ele pedir. Tudo o que entra na `main` e passa nos testes chega sozinho a quem joga.

Jogo casual de vida numa ilha minúscula, inspirado no gênero de Animal Crossing. **Arte, nomes e textos originais** (nada da Nintendo).
**Estilo:** 3D cartoon chibi de formas arredondadas e sombreamento suave (poucos polígonos, mas sem facetas aparentes), rosto em sprite, cores suaves e quentes. **Motor:** HTML + Three.js 0.187, módulos ES, sem framework.
**Prioridades:** leve, sem erros, pequeno mas completo, fácil de expandir. Textos do jogo em português do Brasil. Comentários curtos em português.
É um PROTÓTIPO: não aumente o escopo além do seu arquivo.

## Regras de trabalho
- Só escreva nos SEUS arquivos (tabela). Precisa de algo em outro? Diga no resultado final.
- Siga os nomes e assinaturas abaixo à risca: os arquivos são escritos ao mesmo tempo.
- Se você não tiver terminal, entregue o código revisado com cuidado e diga o que falta testar. O coordenador executa.
- Nada de `Math.random()` em geração de mapa; pode em efeitos. Nada de alocar objetos em massa por quadro.
- Documentos curtos. Resultado final: no máximo 15 linhas.

## Medidas
- 1 unidade = 1 m. Y para cima. Frente de TODO modelo = **+Z** no jogo (= **-Y** no Blender). Esquerda do personagem = +X.
- Mapa `N=24` células de 1 m (máximo); ilha inicial ~16x16 no centro. Célula `(cx,cz)`, índice `cz*N+cx`, cz cresce para +Z (para perto da câmera, "sul").
- Altura por nível: `LEVEL_H=0.5`. Nível 0 = água (fundo), 1 = chão, 2 e 3 = platôs. Topo da célula = `nivel*0.5`. Superfície da água `WATER_Y=0.3`.
- Jogador e vizinhos ~1,3 m (cabeça ~44% da altura; referência em `docs/fotos/referencia_personagem.png`). Joelho, cotovelo e tornozelo dobram na malha (`makeLimb` em `anim.js`). Raio de colisão 0,28. Passagem livre ≥1 m.
- Casa: 5x4 células, porta no centro da face sul (+Z), ~1,3 m de altura e 0,9 de largura. Altura total ~3,2 m.
- Sobe/desce 1 nível com pulinho automático. Diferença ≥2 bloqueia. Nível 0 bloqueia.

## Regras do terreno
Ferramentas agem na célula à frente do jogador. `raise` (+1, máx. 3), `lower` (-1, mín. 0 = vira água), `path` (troca piso grama→caminho→areia). Grátis.
Não pode: anel externo do mapa (0 e N-1), célula com objeto, casa e as 3 células em frente à porta, célula com jogador ou vizinho.
Água que sobe vira nível 1 de areia. `kinds`: 0 grama, 1 areia, 2 caminho.

## Orçamento de leveza
**Vegetação sem limite apertado (pedido do criador, 0.5):** árvore ≤ 8000 tri, arbusto ≤ 5500, pinheiro e palmeira ≤ 3500, flor ≤ 2500. Vista mais cheia com sombra e gramado: ver `LIMITE`/`LONGE` em `tests/jogo.cjs`. Para o resto: Jogador ≤ 5000 tri (visual inicial), vizinho ≤ 4500, criatura ≤ 300, **prédio ≤ 21 mil (casa e floricultura 27 mil) e pedra ≤ 5000 (0.6, também a pedido)**, móvel ≤ 600.
Suavidade (em `blender/lib.py`): esferas, cones e tornos ganham `LADOS`x lados; na exportação toda malha fica suave até `SUAVE` graus entre faces, com normal ponderada pela área (faces grandes continuam retas).
Sem texturas de imagem nos GLB: cor por vértice e o material `toon`. Única exceção: o material do rosto (`src/face.js`), com um atlas desenhado por código. Uma única luz com sombra (mapa 1024).

## Paleta
grama `#8fcf5f`/`#74b84e`, terra `#b98a5a`, areia `#f2dfae`, caminho `#d9b98a`, água `#59c9d6`, folha `#58a84f`/`#7cc65a`, tronco `#9a6b45`, madeira clara `#d8a56c`, telhado `#e2705a`, parede `#fbf0d9`, pele `#f7d0ae`, escuro `#4a3a35`, destaque `#ffcf5a`.

## Arquivos e donos
| Arquivo | Dono |
| --- | --- |
| `src/core.js`, `src/material.js`, `src/assets.js`, `blender/lib.py`, `tools/build.mjs`, `tools/vitrine.*` | coordenador (prontos) |
| `src/face.js` (rosto em sprite), `src/outfit.js` (guarda-roupa) | personagens |
| `src/main.js`, `src/save.js` | tecnico |
| `src/world.js` | level |
| `src/interact.js` | sistemas |
| `src/ui.js`, `src/menu.js`, `src/options.js`, `src/index.html`, `src/style.css`, `src/menu.css` | telas |
| `blender/personagens.py` → `assets/personagens.glb` | personagens |
| `blender/objetos.py` → `assets/objetos.glb`; `blender/moveis.py` → `assets/moveis.glb` | objetos |
| `blender/folhas.py` (folhas, pétalas, caules), `blender/flora.py` → `assets/flora.glb`; `src/grass.js` (gramado 3D) | exteriores |
| `blender/alvenaria.py` (telhas, pedras, tijolos, rochas, um a um) | objetos |
| `src/data/map.js` | level |
| `src/terrain.js`, `src/sky.js`, `src/props.js` | exteriores |
| `src/interior.js` | interiores |
| `src/anim.js`, `src/player.js`, `src/camera.js` | movimento |
| `src/empunha.js` | pá e rede seguradas com as duas mãos: tabela de poses (parado, correndo, cada ação) no espaço do tronco; os braços alcançam o cabo sozinhos (`rig.hold` e `grab` em `anim.js`) |
| `src/npc.js`, `src/critters.js`, `src/data/npcs.js` | simulacao |
| `src/systems.js` | sistemas |
| `src/data/items.js`, `src/shop.js` | economia |
| `src/data/goals.js`, `src/progress.js` | progressao |
| `src/data/dialogues.js` | roteirista |
| `src/audio.js` | som |
| `tests/` | testes |

## Objeto `ctx` (criado em main.js, passado a todos)
`ctx = { scene, camera, renderer, assets, state, events, world, terrain, props, sky, player, cam, npcs, critters, systems, shop, progress, interior, audio, ui, grass, mode, input }`
- `mode`: `'fora'` ou `'dentro'`. `scene` é sempre a cena externa; a interna é `interior.scene`.
- Ordem de criação: state, world, terrain, props, sky, systems, audio, ui, player, cam, npcs, critters, shop, progress, interior, interact. Nos construtores use só o que já existe; no resto leia de `ctx` na hora do uso.
- `input = { x, z, run }`: direção já na tela (x direita, z para baixo), -1..1.
- Todo `update(dt)` recebe segundos (já limitado a 0.05).

### `state` (é o que se salva)
`{ v:1, minutes, day, coins, inv:{id:qtd}, tool, friendship:{npcId:0..100}, talkedDay:{}, goals:{}, stats:{}, world:{...}, pos:{x,z}, muted, look:{hair,hairColor,top,topColor,bottom,bottomColor} }`
Início: `minutes=480` (8h), `day=1`, `coins` e `inv` vêm de `START` em `data/items.js`.

### Eventos (`events.on(nome,fn)`, `events.emit(nome,dados)`)
`terrain{op,cx,cz}` `object:add{obj}` `object:remove{obj}` `object:change{obj}` `item{id,qtd}` (ganhou) `coins{delta}` `sell{id,qtd}` `buy{id,qtd}` `talk{npc}` `water{obj}` `plant{obj}` `shake{obj}` `enter` `exit` `day{day}` `hour{hour}` `goal{goal}` `step{kind,run}` `jump` `land` `sleep` `friend{npc,value}` `look{...}` (trocou de roupa)

### Tipos de objeto do mundo = nome do modelo em objetos.glb
`{ id, type, cx, cz, rot(0..3, x90°), stage?, watered?, fruit?, day? }`. `house` usa (cx,cz) = canto noroeste; o resto ocupa 1 célula.
- Bloqueiam passagem: `house tree sapling rock sellbox mailbox lamp fence bench bush`. Não bloqueiam: `sprout flower_* shell`.
- Plantas: árvore `stage` 0→modelo `sprout`, 1→`sapling`, 2→`tree` (`type:'tree'` sempre; `fruit` 0..3 frutas). Flor: `type` `flower_red|flower_yellow|flower_blue`, stage 0→`sprout`, 1→a flor.
- Crescem 1 estágio por dia do jogo se regadas.

### Modelos (nome do nó raiz em cada GLB)
- **personagens.glb**: `player`, `coelho`, `raposa` (vizinhos); `pato`, `borboleta`, `caranguejo`, `passarinho` (criaturas).
  Rig dos três primeiros: raiz → `body`(pivô quadril), `legL`, `legR`(pivô quadril, filhos da raiz); `body` → `head`(pivô pescoço), `armL`, `armR`(pivô ombro, braço apontando para BAIXO em repouso), `tail`(se tiver); `head` → `face`, `earL`, `earR`(se tiver); `armR` → `handR`(nó vazio na mão).
  `face` = adesivos do rosto (olho esquerdo, olho direito, boca, duas bochechas) colados na cabeça, com UV `u = 2*vaga + 0..1`, `v = 0..1` (vagas 0 a 4, nessa ordem). `face.js` desenha o atlas e troca o quadro de cada vaga; nada de olho ou boca em 3D.
  Jogador: peças do guarda-roupa `hair_<estilo>` (filho de `head`), `top_<estilo>` (de `body`, `armL`, `armR`) e `bottom_<estilo>` (de `body`, `legL`, `legR`), com o MESMO pivô da parte. Pintadas em cinza: `outfit.js` troca o cinza pela cor (0,8 = a cor, abaixo escurece, acima clareia) e junta a peça à malha da parte. Estilos e cores ficam em `LOOK` (`src/outfit.js`).
  Criaturas: raiz → `body`; opcionais `head`, `wingL`, `wingR`, `legL`, `legR`, `clawL`, `clawR`.
  No GLB os nomes de nós repetidos viram `head.001` etc.; assets.js corta o sufixo.
- **objetos.glb**: `tree`, `sapling`, `sprout`, `fruit`, `bush`, `flower_red`, `flower_yellow`, `flower_blue`, `rock`, `shell`, `house`(nós `body`, `door` com pivô na dobradiça, `windows` malha das janelas), `sellbox`, `mailbox`, `lamp`(nós `body`, `bulb`), `fence`, `bench`, e ferramentas `can`, `brush` (a pá `shovel` fica em bichos.glb, com a rede; pivô no cabo, pendendo para baixo -Y do jogo/ -Z do Blender).
  Origem no chão, no centro da célula. `tree` sem frutas (props pendura `fruit`).
- **flora.glb** (0.5): todas as plantas saíram de objetos.glb para cá, com os mesmos nomes. `tree_b` e `bush_b` são desenhos alternativos que `props.js` sorteia pela célula (o tipo salvo não muda). `relva_*` são miudezas do gramado, só enfeite. As normais das folhas são as do volume da copa (atributo `nalvo`, aplicado em `lib.suaviza`).
- **Prédios (0.6):** `enxuga` apaga o que nunca se vê (a câmera fica sempre ao sul); por isso o lado norte não tem telhas nem pedras. A sombra dos prédios desenha só os triângulos grandes (`bigFirst` em props.js). `rock_b` e `rock_c` são desenhos alternativos de `rock`, sorteados pela célula.
- **moveis.glb**: `bed`, `tv`(nós `body`, `screen`), `tvstand`, `sofa`, `table`, `chair`, `rug`, `plantpot`, `shelf`, `floorlamp`(nós `body`, `bulb`), `picture`, `stove`, `fridge`, `radio`, `wardrobe`, `window`, `doormat`. Origem no chão, centro da pegada; `picture` e `window`: origem no centro, costas em z=0 encostando na parede.

## Blender
Sem Blender instalado: `python3 -m venv bvenv && bvenv/bin/pip install bpy` (testado com 5.3) e rode `bvenv/bin/python blender/<arquivo>.py`. Para ver de perto: `node tools/vitrine.mjs` e abra `dist/vitrine.html?m=player,coelho&d=3&look=coque,f29ab6,moletom,a58fd6,saia,4a4548&face=feliz,risada,forte`.

## Módulos prontos
- `core.js`: `N, LEVEL_H, WATER_Y, cellX(cx), cellZ(cz), toCell(x), idx(cx,cz), inMap(cx,cz), clamp, lerp, damp(a,b,k,dt), dampAngle(a,b,k,dt), hash(x,y,s)` (0..1 fixo), `makeEvents(), pick(arr)`.
- `material.js`: `toon` (Lambert, cor por vértice, mundo curvo), `curve(mat)` (aplica a curvatura a outro material; use em TODO material da cena externa), `curveUniform`.
- `assets.js`: `await loadAssets()` → `{ make(nome) → Group clonado (geometria compartilhada; filhos em userData.parts por nome), geo(nome) → BufferGeometry única com tudo junto (para InstancedMesh), has(nome) }`.

## Assinaturas
- **world.js** (lógica pura, sem THREE nem DOM): `createWorld(map, saved, events)` → `{ heights, kinds, objects, house, spawn, points, h(cx,cz), kind(cx,cz), topY(cx,cz), groundY(x,z), objectAt(cx,cz), blocked(cx,cz), canStep(ax,az,bx,bz), canEdit(op,cx,cz,occupied)→{ok,reason}, edit(op,cx,cz,occupied)→{ok,reason}, canPlace(cx,cz)→bool, add(obj)→obj, remove(id), change(obj), find(id), path(ax,az,bx,bz)→[[cx,cz],...]|null, serialize() }`. Fora do mapa = nível 0. `occupied` = lista de `[cx,cz]`. Emite os eventos.
- **map.js**: `export const MAP = { rows:[24 strings de 24], objects:[...sem id], spawn:{cx,cz}, points:{nome:{cx,cz}} }`. Letras: `.` água, `a` areia n1, `g` grama n1, `c` caminho n1, `G` grama n2, `C` caminho n2, `H` grama n3. Pontos obrigatórios: `praia`, `jardim`, `praca`, `mirante`, `casaCoelho`, `casaRaposa` (lugares de descanso, sem prédio).
- **terrain.js**: `createTerrain(ctx)` → `{ group, rebuild(), update(dt) }` (ouve `terrain` e anima a célula). Cria água e espuma.
- **props.js**: `createProps(ctx)` → `{ group, update(dt), shake(id), openDoor(bool) }` (ouve `object:*`; instancia; `pop` ao nascer).
- **sky.js**: `createSky(ctx)` → `{ update(dt), night }` (`night` 0..1; luz, céu, névoa, nuvens; acende `lamp`/janelas via `ctx.props.setNight(n)`, também de props.js).
- **grass.js**: `createGrass(ctx)` → `{ group, update(dt), quality }`. Tufos instanciados em pedaços de 8x8 células, cor tirada de `topColor`; ouve `terrain` e `object:*`; abre onde alguém pisa; `quality` 0..1 cai sozinha em aparelho lento (`easeLoad` em main.js).
- **anim.js**: `createRig(group)` → `{ group, parts, face, update(dt, {speed, run, air, talking}), play(nome, {onHit,onDone}), playing, mood({eyes,mouth,cheeks}, s) }`. Ações: `dig build water plant shake pickup wave happy sit sleep`. Serve a jogador e vizinhos. Os canais `eyes`/`mouth` das ações escolhem o desenho do rosto (`faceFrames`).
- **face.js**: `faceMaterial()`, `createFace(mesh, modelo)` → `{ set(olhos, boca, bochechas), current }`. Olhos `aberto meio fechado feliz surpreso triste`; bocas `sorriso aberta aberta2 risada o reta triste` (a coelha tem dentinho); bochechas `normal forte nada`.
- **outfit.js**: `LOOK`, `DEFAULT_LOOK`, `validLook(raw)`, `createOutfit(group)` → `{ apply(look) }`.
- **player.js**: `createPlayer(ctx)` → `{ group, rig, pos(Vector3), rot, busy, locked, update(dt), cell()→[cx,cz], frontCell()→[cx,cz], act(nome,{onHit})→Promise, setTool(id), setLook(look), previewLook(look), teleport(x,z,rot), lookAt(x,z) }`. Colisão fora via `world`, dentro via `interior.colliders` e `interior.bounds`. `group` é movido entre cenas por main.js.
- **camera.js**: `createCam(ctx)` → `{ update(dt), snap(), zoom(delta), focus(x,y,z,{dist})|focus(null) }`.
- **npcs.js**: `NPCS=[{id, model, nome, voz(0.5..2), personalidade, casa, agenda:[{h, ponto, fazer}]}]` (ids `coelho`, `raposa`).
- **npc.js**: `createNpcs(ctx)` → `{ list:[{id,data,rig,pos,rot,talking}], update(dt), nearest(x,z,r)→npc|null, cells()→[[cx,cz]], startTalk(npc), endTalk(npc) }`.
- **critters.js**: `createCritters(ctx)` → `{ update(dt) }`. Fogem do jogador; respeitam o terreno que muda.
- **systems.js**: `createSystems(ctx)` → `{ update(dt), hour(), clock()→'08:30', isNight(), addFriend(id,n), water(obj), plant(itemId,cx,cz)→{ok,reason}, sleep(), collect(obj), shakeTree(obj), addItem(id,n), takeItem(id,n)→bool, addCoins(n) }`. 1 hora de jogo = 30 s reais. Dorme → 7h do dia seguinte, plantas crescem. Conchas reaparecem na praia.
- **items.js**: `ITEMS={id:{nome,icone(emoji),venda,compra|null,planta?}}`, `START={coins,inv}`, `SHOP=[ids]`. Ids: `fruit shell flower seed_tree seed_red seed_yellow seed_blue fence lamp bench`. (`fence/lamp/bench` são colocáveis: `coloca:true`.)
- **shop.js**: `createShop(ctx)` → `{ open(), sell(id,n)→bool, buy(id,n)→bool, sellAll()→ganho }` (`open` chama `ctx.ui.shop()`).
- **goals.js/progress.js**: `GOALS=[{id,titulo,dica,evento,alvo,filtro?,premio:{coins?,inv?}}]`; `createProgress(ctx)` → `{ list()→[{goal,valor,feito}], atual()→idem|null }`.
- **dialogues.js**: `getDialogue(npcId, {hour, night, friendship, firstEver, talkedToday, day, stats, goal})` → `{ lines:[...], choices?:[{texto, resposta:[...], amizade}] }`.
- **interior.js**: `createInterior(ctx)` → `{ scene, bounds:{x0,x1,z0,z1}, colliders:[{x0,z0,x1,z1}], spawn:{x,z,rot}, exit:{x,z,r}, interactables:[{id,x,z,r,label,run()}], update(dt) }`. Sala 6x5 m centrada na origem, piso y=0, sem parede sul (câmera vem do sul), saída no centro sul.
- **interact.js**: `createInteract(ctx)` → `{ update(dt), act(), useTool() }`. `act` = E (conversar, entrar, sacudir, colher, vender, móveis); `useTool` = Espaço (ferramenta atual na célula à frente).
- **ui.js**: `createUI(ctx)` → `{ toast(msg), say({name,lines,choices,voz})→Promise<indice|null>, prompt(texto|null), fade(fn)→Promise, shop(), wardrobe(lugar?), goals(), update(dt), isOpen }`. Barra de ferramentas, relógio, moedas, objetivo atual, ajuda, controles de toque.
- **audio.js**: `createAudio(ctx)` → `{ unlock(), play(nome,{vol,pitch}), voice(char,pitch), setMuted(b), update(dt) }`, tudo sintetizado em WebAudio. Sons: `step_grama step_areia step_caminho step_madeira jump land dig build splash water plant shake pickup coin door talk ui_open ui_close ui_select error goal sleep tv radio`. Ouve os eventos sozinho: os outros só chamam `play` para `door tv radio ui_* error`.

## Ferramentas (`state.tool`)
`hand`, `raise`, `lower`, `path`, `can`, `plant` (planta/coloca o item escolhido em `state.seed`). Teclas 1 a 6. WASD/setas andam, Shift corre, E interage, Espaço usa, roda do mouse dá zoom.
Modelo na mão: raise/lower → `shovel`, path → `brush`, can → `can`, hand/plant → nada.

## Números decididos (da pesquisa, ver docs/pesquisa.md)
- Terreno: ação de 0,5 s com impacto em 0,2 s; segurar Espaço repete. Bloco nasce com escala 0 → 1,1 → 1 em 0,25 s + 6 partículas. Alvo à frente com contorno (vermelho e tremida de 0,2 s se não puder, com motivo curto). O contorno é de `interact.js`.
- Jogador cercado ou preso: botão "Voltar para casa" no menu de ajuda (ui chama `ctx.player.teleport` para `world.spawn`).
- Andar 2,1 m/s, correr 3,9 m/s; o jogador anda sempre para onde o corpo aponta (`steer` em `player.js`), freia e gira na meia-volta (~0,35 s). Passo calculado pela sola (`step` em `anim.js`): ritmo sobe com a velocidade, pé de apoio no chão. Transições de 0,15 s; respiração de 2,5 s; pisca 0,12 s a cada 3 a 5 s.
- Câmera: inclinação ~42°, FOV 35, distância 11 m (zoom 7 a 16), atraso 0,2 s. Dentro de casa: distância ~9,5, sala inteira visível.
- Curva 0,012; zero dentro de casa (main.js troca `curveUniform.value`).
- 5 a 7 árvores, 10 a 14 flores, 5 criaturas (fogem a menos de 1,5 m). Vizinhos andam 1 a 3 células, pausam 2 a 5 s, olham para o jogador a menos de 2 m.
- Luzes acesas das 18h às 6h. Passos com tom ±8%. Murmúrio: 0,07 s por letra. Pixel ratio máximo 1,5. Salva 1 s após a última mudança.
