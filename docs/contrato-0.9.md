# Contrato da versão 0.9

Pedido do criador: ícones e mapa mais bonitos; uma **plaquinha** que abre a **edição da ilha inteira**; **estações** e **clima**; **painel de testes**; vendedores **sempre nas lojas** e gente nova passeando; **pontes** e cercas que **giram**; **câmera em 360°**; **gaveta de ferramentas** na lateral; ilha maior com **cercado de galinha, vaca, boi e porco**; **enxada** e **mudas** que caem ao sacudir. Jogo calmo e infantil; o foco é a cidade. Arte, nomes e textos originais. Nada além do pedido.

Quem trabalhou na 0.9: o time de 30 chefes, que saiu em 25/12/2026 (os números da tabela do fim são dele). A equipe atual está em `docs/equipe.md`. Cada arquivo tem **um** dono (tabela no fim). Precisa de algo em arquivo alheio? Escreva no relatório, em "O que outra área precisa saber".

## 1. Base pronta (não refaça; dono: 21)
- `core.js`: `ARADA` e `PONTE` (índices de piso, `oculto: true`: nunca aparecem na escolha de pisos), `isTillable(k)`.
- `data/buildings.js`: `rot` 0..3 = quartos de volta, `yaw = rot * PI/2` (frente +Z, +X, -Z, -X). `(cx,cz)` = canto noroeste da pegada **já girada**. Use `footprint(o)`, `cellAt(o,i,j)` (célula de um ponto local), `frontOf(o)` → `[dx,dz]`, `doorOf(o)`, `lotOf(o)`, `stripOf(o)`, `yawOf(o)`. Nunca suponha que a frente é +Z.
- `world.js`:
  - `world.house`, `world.spawn`, `world.points.*` e `building.door` são **sempre os mesmos objetos** e mudam de valor quando uma construção anda (os pontos ao lado de uma loja andam com ela). Não copie valores no início; leia na hora ou refaça em `object:move`.
  - Construção: `obj.n` = número entre as iguais; `world.building(type, n?)`.
  - Edição: `fits(obj,cx,cz,rot)` → `{ok,reason,saem}`; `settle(obj,cx,cz,rot)` → `{ok,reason,saiu}` (move quem está na ilha ou põe quem veio da bandeja; construção aplaina o chão); `lift(id)` → objeto ou null (não vale para construção); `sculpt(op,cx,cz,floor?,dry?)` com `raise lower floor land beach water bridge unbridge` → `{ok,reason,saiu}`; `load(serialize())` desfaz; `isBridge(cx,cz)`.
  - Personagem: `edit('till'|'untill',cx,cz,occupied)` para a enxada.
  - Eventos: `terrain {op,cx,cz}` ou, em lote, `{op,cells:[[cx,cz],...],cx:-1,cz:-1}`; `object:move {obj,from}` (from null = veio da bandeja), sempre depois de `object:change`/`object:add`.
  - Tipos novos: `placa_ilha`, `cocho`, `feno` (bloqueiam), `porteira` (não bloqueia o jogador), construção `celeiro` (4x3, `acao: null`). `pine`, `palm` e `bush` podem ter `stage` 0 ou 1 (muda plantada; sem o campo = adulta).
- **Ponte**: célula com nível 1 e piso `PONTE`. Para andar é chão; para desenhar, o terreno a trata como **água** (sem barranco, com o mar por baixo) e `pontes.js` põe tábuas e corrimão (corrimão nos lados que dão para a água).
- `tempo.js` / `ctx.tempo`: `estacao` 0..3 (primavera, verão, outono, inverno), `id`, `clima` `'sol'|'ameno'|'chuva'`, `neve` (inverno: a chuva é neve), `nuvens` e `cai` 0..1 suaves, `setEstacao(i)`, `setClima(c|null)`, `setHora(h)`. Eventos `estacao {estacao}`, `clima {clima,neve}`; `hour {hour,pulo:true}` quando o painel pula a hora. Cada estação dura 5 dias; nomes em `ESTACOES`.
- `state` novo: `tempo`, `mapa` (versão do mapa já recebida), `bandeja` (objetos fora do lugar; salvar com ela cheia é seguro: ao carregar, voltam para perto da placa). Ferramenta nova: `'hoe'`.
- Mapa: `CERCADO` (cerca e porteira), `PLACA`, `V5_OBJECTS`, pontos `fazenda`, `praiaFazenda`, `ponteLonga`. Fazendinha ao sul (linhas 47 a 60); pontes em (23..31,45) e (40,12..14).
- Ligação em `main.js` já feita para `tempo`, `clima`, `pontes`, `fazenda`, `editor` (arquivos com esqueleto: complete mantendo o nome da função).

## 2. Câmera 360° (`ctx.cam`)
- `cam.yaw` (rad, suave; 0 = câmera ao sul, como hoje), `cam.gira(rad)` soma ao alvo, `cam.setYaw(rad)`. Vale do lado de fora e no deserto; dentro das casas a câmera segue fixa.
- Girar: teclas Q e E, arrastar com o botão direito (só fora do deserto, onde ele é o escudo) ou com o dedo na metade livre da tela, e botões na tela.
- `ctx.input.x/z` já chega **girado para o mundo** (cima na tela = longe da câmera). Quem lê `ctx.input` não muda nada.
- Vista de edição: `cam.edicao(on)`; ligada: ilha inteira vista do alto (referência do criador: ilha toda na tela, inclinada, mar em volta), `cam.panEdicao(dx,dz)` em m na tela, `cam.zoomEdicao(fator)`, `gira` também vale. Mundo sem curva enquanto ligada.
- Nada no jogo pode depender de "a câmera está ao sul": transparência em volta do jogador, luz favorecida, nuvens, sombra, grama, frutas, fundos das construções.

## 3. Modo edição (`ctx.editor`)
- Só abre pela placa (`interact.js` chama `ctx.editor.entra()`). `editor.ativo`. Enquanto ativo, `main.js` congela relógio, jogador, vizinhos e bichos e os esconde; atualiza só câmera, props, terreno, pontes, céu, clima, áudio, interface e o editor. Ao sair, jogador ao lado da placa e vizinhos reposicionados (`npcs.volta()`).
- **Só move, nunca cria** objeto. Quem perde o lugar vai para a bandeja (`state.bandeja`); não dá para sair com a bandeja cheia. Terreno, piso, praia, relevo e pontes: livres.

## 4. Regras de jogo
- **Enxada** (`hoe`): ara grama, terra batida ou terra fofa (`till`); de novo na terra arada vazia, desfaz (`untill`). Na terra arada, plantas e mudas crescem mais rápido que na grama.
- **Mudas** (itens): `muda_tree` (macieira), `muda_orange`, `muda_pear`, `muda_cherry`, `muda_peach`, `muda_banana`, `muda_pine`, `muda_palm`, `muda_bush`. Plantadas, nascem no estágio 1 (árvore) e crescem. Sacudir árvore, pinheiro, coqueiro, arbusto ou flor aberta às vezes derruba a muda (flor: a semente da cor dela), no máximo uma por planta por dia.
- **Chuva** rega tudo. **Cerca** (e todo enfeite com lado) gira antes de pôr e depois de posta.
- **Vendedores** (coruja, ovelha, porco, gato, urso, capivara) ficam sempre no balcão, dia e noite; as lojas não fecham.
- **Gente nova passeando**: `esquilo` (Zeca, carteiro ligeirinho), `tartaruga` (Dona Lentilha, contadora de histórias), `pinguim` (Picolé, vende simpatia: só conversa). Coelho, raposa e cachorra seguem passeando.
- **Fazendinha**: `galinha` (3), `vaca` (1), `boi` (1), `porquinho` (2) vivem dentro do cercado; dá para fazer carinho.

## 5. Ícones combinados (`icons.js`)
`hoe`; as 9 mudas; `ui_ferramentas`, `ui_testes`, `ui_girar_esq`, `ui_girar_dir`, `ui_girar`, `ui_primavera`, `ui_verao`, `ui_outono`, `ui_inverno`, `ui_sol`, `ui_ameno`, `ui_chuva`, `ui_neve`, `ui_manha`, `ui_dia`, `ui_tarde`, `ui_noite`; edição: `ed_mover`, `ed_terra`, `ed_praia`, `ed_agua`, `ed_subir`, `ed_descer`, `ed_piso`, `ed_ponte`, `ed_sem_ponte`, `ed_desfazer`, `ed_pronto`, `ed_bandeja`.

## 6. Donos
| Área | Chefes | Arquivos |
| --- | --- | --- |
| motor | 21, 23, 18 | `camera.js`, `main.js`, `props.js`, `device.js`, `deserto.js`, `menu.js` |
| luz | 17, 14 | `sky.js`, `clima.js`, `terrain.js`, `grass.js`, `material.js` |
| construções | 14, 18 | `blender/objetos.py`, `barracas.py`, `praca.py`, `alvenaria.py`, `flora.py`, os `.glb` deles, `pontes.js` |
| edição | 22, 11 | `editor.js`, `editor.css` |
| sistemas | 04, 06, 22 | `systems.js`, `interact.js`, `data/items.js`, `shop.js`, `progress.js`, `data/goals.js`, `bag.js` |
| vizinhos | 09, 10 | `npc.js`, `data/npcs.js`, `data/dialogues.js`, `rooms.js`, `data/rooms.js` |
| bichos | 13, 19 | `blender/bichos.py`, `blender/personagens.py` e `.glb`, `fazenda.js`, `critters.js`, `anim.js`, `player.js`, `empunha.js`, `face.js`, `assets.js` |
| ícones | 16, 12 | `icons.js` |
| mapa | 11, 12 | `mapview.js`, `mapa.css` |
| interface | 11, 27 | `ui.js`, `index.html`, `style.css` |
| áudio | 25 | `audio.js` |
| testes | 26 | `tests/` |
| base | 21, 01 | `core.js`, `world.js`, `save.js`, `tempo.js`, `data/map.js`, `data/buildings.js`, `docs/` |
