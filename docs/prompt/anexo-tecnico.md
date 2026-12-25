# Anexo técnico

Para quem programa. O resto do prompt serve em qualquer tecnologia; este anexo descreve a de hoje.

## 1. Base
HTML com Three.js 0.187, módulos ES, sem framework. Modelos feitos por scripts do Blender (`blender/*.py`, com `bpy`) e exportados em `assets/*.glb`. Som em WebAudio, sintetizado. `tools/build.mjs` (esbuild) junta tudo em `dist/index.html`.

| Tarefa | Comando |
| --- | --- |
| Testar regras e modelos | `node tests/check.mjs` |
| Montar o jogo | `node tools/build.mjs` |
| Testar no navegador | `node tests/jogo.cjs [pasta-fotos] [cenários ou parte=N]`; com `lista`, mostra as partes |
| Testar os aplicativos | `node tests/app-pc.cjs` e `node tests/app-android.cjs` ([aplicativos.md](../aplicativos.md)) |
| Tirar foto | `node tools/foto.cjs saida.png '{"cx":33,"cz":22,"dist":7,"hora":10}'` |
| Ver um modelo de perto | `node tools/vitrine.mjs`, depois `dist/vitrine.html?m=player,coelho&d=3` |
| Refazer modelos | `python blender/<arquivo>.py` num ambiente com `bpy` |

Abrir com `?teste` pula o menu e mostra quadros por segundo; `window.__jogo` e `await window.__passo(segundos)` servem aos testes.

## 2. Convenções
- 1 unidade = 1 m; Y para cima; frente do modelo = +Z no jogo (-Y no Blender); esquerda do personagem = +X.
- Bloco `(cx, cz)`, índice `cz*N+cx`, `N = 64`. Altura do nível: 0,5. Superfície da água: 0,3.
- `rot` 0 a 3 = quartos de volta: frente para +Z, +X, -Z, -X. Nunca supor que a frente é +Z nem que a câmera está ao sul: `frontOf`, `doorOf`, `cellAt`, `ctx.cam.yaw`.
- `world.house`, `world.points` e `building.door` são objetos vivos: ler na hora, não copiar.
- Movimento e efeito usam o `dt` do jogo, nunca relógio real. Nada de sorteio na geração do mapa.
- Todo material de fora passa por `curve()`; o das estações, por `estacoes()`, nunca no `toon`.
- `icon()` devolve uma imagem dentro do SVG: CSS não pinta os traços.
- Ids nunca mudam nem são reaproveitados: estão nos jogos salvos. Pisos novos entram só no fim da lista.

## 3. Arquivos por assunto
O dono de cada arquivo durante a construção está na [parte 05, seção 6](05-a-construir.md).

| Assunto | Arquivos |
| --- | --- |
| Entrada e laço | `src/main.js`, `src/core.js`, `src/assets.js` |
| Mundo, mapa e edição | `src/world.js`, `src/data/map.js`, `src/data/buildings.js`, `src/editor.js`, `src/editor.css`, `src/mapview.js`, `src/mapa/`, `src/mapa.css` |
| Itens, plantas, tempo, pesca, lojas | `src/data/items.js`, `src/systems.js`, `src/interact.js`, `src/tempo.js`, `src/fishing.js`, `src/shop.js`, `src/bag.js` |
| Deserto | `src/deserto.js`, `src/combate.js`, `src/monstros.js` |
| Objetivos e melhorias | `src/data/goals.js`, `src/progress.js`, `src/data/vila.js` |
| Vizinhos e bichos | `src/data/npcs.js`, `src/data/dialogues.js`, `src/npc.js`, `src/critters.js`, `src/fazenda.js` |
| Chão, céu e clima | `src/terrain.js`, `src/grass.js`, `src/sky.js`, `src/clima.js`, `src/material.js` |
| Salas e casa | `src/interior.js`, `src/rooms.js`, `src/data/rooms.js` |
| Corpo, rosto, movimento, câmera | `src/face.js`, `src/outfit.js`, `src/anim.js`, `src/player.js`, `src/camera.js`, `src/empunha.js` |
| Desenho dos objetos, cercas, pontes, ícones | `src/props.js`, `src/cercas.js`, `src/pontes.js`, `src/icons.js`, `src/icones/` |
| Interface, menu, som, salvar | `src/ui.js`, `src/index.html`, `src/style.css`, `src/menu.js`, `src/menu.css`, `src/options.js`, `src/device.js`, `src/audio.js`, `src/save.js` |
| Testes | `tests/check.mjs`, `tests/jogo.cjs`, `tests/robo-deserto.js` |

| Script do Blender | Gera |
| --- | --- |
| `personagens.py` | jogador, roupas e 12 vizinhos |
| `objetos.py` | casa, lojas, prefeitura, chalés, celeiro |
| `barracas.py` | as duas barracas |
| `praca.py` | banco, poste, baú, correio, chafariz, barril, cercas, porteira, cocho, feno, plaquinha, pontes |
| `flora.py` | plantas e frutas |
| `moveis.py`, `lojas.py` | móveis da casa e das salas |
| `bichos.py` | bichos, fazendinha, ferramentas, mochila |
| `deserto.py` | portal, monstrinhos, cenário, espada e escudo |

Quando o mesmo modelo existe em dois arquivos, vale o carregado por último (`src/assets.js`).

## 4. Jogo salvo
Chave `ilha-prototipo-v3` no `localStorage`; `ilha-prototipo-v2` e `ilha-prototipo-v1` são convertidas. Opções em `ilha-opcoes`.

Campos: `v`, `minutes`, `day`, `coins`, `inv`, `tool`, `shovel`, `floor`, `hold`, `friendship`, `talkedDay`, `goals`, `stats`, `room`, `album`, `prizes`, `buff`, `visto`, `deserto`, `vila`, `tempo`, `mapa` (até que versão do mapa a ilha já recebeu; hoje 5), `bandeja`, `world` (`heights`, `kinds` em base 36, `objects`), `pos`, `muted`, `look`.

**Para a A2:** o arquivo guardado deve levar um cabeçalho com tipo, versão e data, e o mesmo conteúdo do jogo salvo; ao abrir, passa por `validState`, `migrateV2` ou `migrateV1`, como hoje. Texto de arquivo nunca entra na página como HTML.

**Para a A1:** `tests/check.mjs` lê os `.glb` direto; comprimidos, ele precisa ler os originais ou descomprimir. Cuidado com os nomes dos nós, com os pivôs, com a cor por vértice, com o atributo `nalvo` e com o UV do rosto.

## 5. Números das regras
Copiados de `RULES`, em `src/systems.js`. Minutos são do jogo: 2 por segundo real.

```json
{
 "minutesPerSecond": 2,
 "wakeHour": 7,
 "nightStart": 18,
 "nightEnd": 6,
 "treeAdult": 2,
 "flowerAdult": 1,
 "maxFruit": 3,
 "seedChance": 0.5,
 "mudaChance": 0.25,
 "aradaGrow": 1,
 "maxShells": 8,
 "shellFromSea": 2,
 "shellEveryHours": 3,
 "maxFriend": 100,
 "maxBuff": 720,
 "bootChance": 0.07,
 "fishPower": 1.6,
 "fishHelp": 0.6,
 "heal": {
  "fruta": 2,
  "lanche": 4
 }
}
```

## 6. Nomes internos

**Pisos:** 0 `grama`, 1 `areia`, 2 `caminho`, 3 `grama_clara`, 4 `grama_mata`, 5 `grama_florida`, 6 `grama_seca`, 7 `pedra`, 8 `tijolo`, 9 `madeira`, 10 `lajota`, 11 `terra`, 12 `cascalho`, 13 `seixos`, 14 `mosaico`, 15 `rodelas`, 16 `parquet`, 17 `pisantes`, 18 `folhas`, 19 `areia_rosa`, 20 `arada`, 21 `ponte`.

**Objetivos, na ordem:** `oi_vizinho`, `sacudir_arvore`, `usar_item`, `primeira_venda`, `pegar_bicho`, `criar_terreno`, `remover_terreno`, `trocar_piso`, `plantar`, `regar`, `arar_terra`, `plantar_muda`, `visitar_vila`, `falar_prefeito`, `comprar_vila`, `pescar_peixe`, `entrar_em_casa`, `mover_movel`, `editar_ilha`, `trocar_visual`, `dormir`, `dois_vizinhos`, `cinco_especies`, `tres_frutas`, `plantar_pomar`, `piso_novo`, `atravessar_portal`, `amigos_deserto`, `melhorar_vila`.

**Ícones que não são de item:** `tool_hand`, `tool_shovel`, `tool_can`, `tool_net`, `tool_rod`, `tool_hoe`, `ui_sword`, `ui_shield`, `hoe`, `ui_raise`, `ui_lower`, `ui_floor`, `ui_bag`, `ui_book`, `ui_map`, `ui_goals`, `ui_options`, `ui_edit`, `ui_rotate`, `ui_check`, `ui_close`, `ui_reset`, `ui_back`, `ui_play`, `ui_new`, `ui_help`, `ui_home`, `ui_leaf`, `ui_star`, `ui_catalog`, `ui_calendar`, `ui_coin`, `ui_heart`, `ui_heart_half`, `ui_heart_empty`, `ui_empty`, `ui_sound`, `ui_mute`, `ui_music`, `ui_screen`, `ui_phone`, `ui_tablet`, `ui_monitor`, `ui_sun`, `ui_moon`, `ui_sol`, `ui_ameno`, `ui_chuva`, `ui_neve`, `ui_primavera`, `ui_verao`, `ui_outono`, `ui_inverno`, `ui_manha`, `ui_dia`, `ui_tarde`, `ui_noite`, `ui_girar_esq`, `ui_girar_dir`, `ui_girar`, `ui_ferramentas`, `ui_testes`, `ed_mover`, `ed_terra`, `ed_praia`, `ed_agua`, `ed_subir`, `ed_descer`, `ed_piso`, `ed_ponte`, `ed_sem_ponte`, `ed_desfazer`, `ed_pronto`, `ed_bandeja`.

**Itens:**

| Nome | id |
| --- | --- |
| Maçã | `fruit` |
| Laranja | `orange` |
| Pera | `pear` |
| Uva | `grape` |
| Banana | `banana` |
| Melancia | `watermelon` |
| Morango | `strawberry` |
| Cereja | `cherry` |
| Pêssego | `peach` |
| Suco | `suco` |
| Sanduíche | `sanduiche` |
| Sorvete | `sorvete` |
| Vitamina | `med_vitamina` |
| Chá calmante | `med_cha` |
| Tônico da sorte | `med_tonico` |
| Adubo | `med_adubo` |
| Concha | `shell` |
| Flor | `flower` |
| Bota velha | `boot` |
| Buquê | `bouquet` |
| Flor de cacto | `flor_cacto` |
| Casca dourada | `casca_dourada` |
| Areia estelar | `areia_estelar` |
| Âmbar | `ambar` |
| Semente de macieira | `seed_tree` |
| Semente de laranjeira | `seed_orange` |
| Semente de pereira | `seed_pear` |
| Semente de cerejeira | `seed_cherry` |
| Semente de pessegueiro | `seed_peach` |
| Semente de bananeira | `seed_banana` |
| Semente de flor vermelha | `seed_red` |
| Semente de flor amarela | `seed_yellow` |
| Semente de flor azul | `seed_blue` |
| Semente de flor rosa | `seed_pink` |
| Semente de flor branca | `seed_white` |
| Semente de flor roxa | `seed_purple` |
| Muda de macieira | `muda_tree` |
| Muda de laranjeira | `muda_orange` |
| Muda de pereira | `muda_pear` |
| Muda de cerejeira | `muda_cherry` |
| Muda de pessegueiro | `muda_peach` |
| Muda de bananeira | `muda_banana` |
| Muda de pinheiro | `muda_pine` |
| Muda de coqueiro | `muda_palm` |
| Muda de arbusto | `muda_bush` |
| Cerca | `fence` |
| Cerca branca | `fence_white` |
| Poste de luz | `lamp` |
| Banco | `bench` |
| Vaso de flores | `flowerpot` |
| Guarda-sol | `parasol` |
| Isca | `isca` |
| Sardinha | `fish_sardinha` |
| Tilápia | `fish_tilapia` |
| Peixe-palhaço | `fish_palhaco` |
| Baiacu | `fish_baiacu` |
| Dourado | `fish_dourado` |
| Polvo | `fish_polvo` |
| Peixe-lua | `fish_lua` |
| Tubarãozinho | `fish_tubarao` |
| Pato | `bicho_pato` |
| Borboleta | `bicho_borboleta` |
| Borboleta azul | `bicho_borboleta_azul` |
| Caranguejo | `bicho_caranguejo` |
| Passarinho | `bicho_passarinho` |
| Joaninha | `bicho_joaninha` |
| Libélula | `bicho_libelula` |
| Besouro | `bicho_besouro` |
| Vagalume | `bicho_vagalume` |
| Sapo | `bicho_sapo` |
| Caracol | `bicho_caracol` |
| Abelha | `bicho_abelha` |

## 7. Rascunho da história
Ramo `v10-historia`, **não testado e anterior às confirmações do criador**: `src/data/historia.js` (receitas, terrenos, materiais, 18 passos, barco), `src/data/ilhota.js` (ilhazinha), `src/historia.js` (regras), `src/barco.js` (esqueleto: desembarca na hora), e mudanças em `world.js`, `save.js`, `main.js` e `buildings.js` (tipo `porto`). **Onde discordar da [parte 06](06-historia.md), vale a parte 06.**

| No rascunho | Na parte 06 |
| --- | --- |
| Prefeitura inteira no passo 3 | Telhado no 3, reforma no 14 |
| Só material em todos os pedidos | Uma brincadeira diferente em cada um |
| 224 madeiras e 122 pedras | 11 galhos, 69 pedras, 94 madeiras, 3 conchas, fora as peças dos pedidos |
| 10 galhos no chão para 11 necessários | 16 para 13 |
| Uma fila que se abre por pessoa | Dois pedidos abertos por vez |
| Sem cama, sem mar que traz, sem inauguração | Com os três |
| Terreno não vai sobre a água | Vai, e mostra o que falta |
| Terra nova nasce areia | Nasce grama |
| Plaquinha inteira | Só move |

**Falta nele, visto no código:** os itens que as receitas usam não existem em `src/data/items.js`; `systems.js`, `interact.js`, `ui.js`, `npc.js`, `audio.js`, modelos e testes não mudaram; o jogo novo ainda começa com 30 moedas, sementes e iscas; a cópia da ilha antiga é gravada, mas nada a abre de volta.

## 8. Documentos antigos que podem enganar
- `docs/JOGO.md` descreve a versão 0.6.
- `docs/design.md` descreve a 0.3 e cita Q e R para trocar piso; hoje Q gira a câmera.
- Os contratos (`docs/contrato-*.md`) contam como cada versão foi pedida, com donos de equipes que não existem mais.
- Partes de `CLAUDE.md` guardam medidas das primeiras versões (mapa 24 x 24, ferramentas antigas, zoom até 16).
