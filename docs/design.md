# Ilha: documento de design (versão 0.3)

Jogo casual de vida numa ilha minúscula, em 3D chibi, para navegador. Passear, plantar, conversar, enfeitar e mudar o tamanho da ilha, sem pressa e sem perder nada. Arte, nomes e textos próprios. Medidas e contratos técnicos ficam no `CLAUDE.md`.

## Controles
| Ação | Teclado | Toque |
| --- | --- | --- |
| Andar / correr | WASD ou setas / Shift | direcional / arrastar até a borda |
| Agir (conversar, colher, entrar) | E | Agir |
| Usar a ferramenta ou o item na mão | Espaço | Usar |
| Ferramentas: mão, pá, regador, rede, vara | 1 a 5 | aba Ferramentas |
| Com a pá: subir, abaixar, piso | Z, X, C | barrinha que aparece ao lado |
| Trocar piso ou item na mão | Q e R | amostras / mochila |
| Mochila, objetivos, coleção, ajuda, som | I, O, B, H, M | botões do topo |
| Zoom | roda do mouse | pinça com dois dedos |

## Regras decididas
- **Terreno:** grátis, na célula à frente. Altura de 0 (água) a 3. Subir a água cria areia; o Piso troca grama, caminho e areia. Limite: 48x48, sem a borda. São 12 pisos; plantas crescem em qualquer um dos 5 de grama.
- **Protegido:** casa, frente da porta, célula com objeto, jogador ou vizinho. Sobe-se um degrau por vez.
- **Plantas:** só na grama. Regada, cresce um estágio por dia; nada morre. Mão + usar arranca qualquer planta (devolve a semente), arbusto e pedra. Árvore adulta dá 3 frutas por dia.
- **Tempo:** 1 hora do jogo = 30 s. Dormir leva às próximas 7h: de dia ou de noite vira o dia; de madrugada, continua no mesmo.
- **Dinheiro:** vender achados, comprar sementes e enfeites. Revender dá prejuízo.
- **Vila:** prefeitura (Barnabé guarda a coleção e dá prêmios com 3, 6, 10, 15 e 20 espécies), farmacinha (Dra. Olívia), floricultura (Flora), hortifruti (Chico), barraca de pesca (Nino) e de lanches (Tião). As lojas e a prefeitura têm interior: o dono atende lá dentro no horário, e fora dele o cliente se serve no balcão. As barraquinhas atendem ao ar livre.
- **Remédios:** vitamina corre mais, chá acalma os bichos, tônico ajuda na pesca, adubo faz a planta crescer na hora. Frutas e lanches dão um gás curto.
- **Coleta:** 12 bichos (rede) e 8 peixes (vara). Tudo que se pega voa para a bolsinha. Bichos podem ser soltos.
- **Casa:** o botão "Editar casa" move e gira todos os móveis de chão; quadros e janelas são fixos. Não se pode bloquear a porta, a cama e o guarda-roupa.
- **Presentes:** um por vizinho por dia (buquê, fruta ou lanche).
- **Vizinhos:** nove, com agenda própria (Pipoca, Tobias, Mel e os seis acima). Só a primeira conversa do dia aumenta a amizade.
- **Salvar:** automático, no próprio navegador.
- **Visual:** no guarda-roupa: 8 olhos, 11 cabelos, 8 blusas e 6 partes de baixo, com cores. Vale na hora e fica salvo.
- **Rosto:** olhos, boca e bochechas são desenhos (sprites) que mudam com a ação: esforço ao cavar, risada ao comemorar, olhos fechados ao dormir, boca que fala.

## Como adicionar
Depois de qualquer mudança: `node tests/check.mjs` e `node tools/build.mjs`. Mudou modelo: rode antes o arquivo `.py` no Blender para refazer o `.glb`.
- **Objeto:** modelo em `blender/objetos.py`; tipo em `TYPES` (e em `BLOCKING`, se bloquear) em `src/world.js`; posição em `src/data/map.js`. Para vender e colocar: `ITEMS` com `coloca: true` e o mesmo nome do modelo, mais `SHOP`, em `src/data/items.js`. Sombra: `SHADOW` em `src/props.js`. Ação própria no E: `considerObject` em `src/interact.js`.
- **Sala:** uma entrada em `src/data/rooms.js`; móveis em `blender/lojas.py`.
- **Móvel:** modelo em `blender/moveis.py`; linha em `FURNITURE` em `src/interior.js` (`w` e `d` só se bloquear). Para interagir, linha em `interactables`; frases em `LINES`.
- **Vizinho:** modelo com o mesmo esqueleto em `blender/personagens.py`; entrada em `NPCS` (`src/data/npcs.js`); ponto da casa em `points` (`src/data/map.js`); falas em `CONVERSAS` (`src/data/dialogues.js`), incluindo `primeira`, `ja`, `hora` e `amizade`.
- **Roupa ou penteado:** modele a peça em `jogador()` (`blender/personagens.py`) com o nome `top_<estilo>` etc., pintada com os cinzas `G_COR`, `G_SOMBRA`, `G_FUNDO` e `G_CLARO`; acrescente o estilo em `LOOK` (`src/outfit.js`). Cor nova: só a linha em `LOOK`.
- **Expressão:** desenhe o quadro em `src/face.js` (lista `EYES`, `MOUTHS` ou `CHEEKS`, até 8 por linha) e use com `rig.mood({...})` ou num canal de ação em `src/anim.js`.
- **Fala:** copie uma entrada em `src/data/dialogues.js` e mude o `id`. Até 3 falas de 110 letras, em linguagem neutra para o jogador.

## Ideias futuras (NÃO feitas)
- Interior das casas dos vizinhos.
- Comprar móveis novos; mover quadros e janelas; girar enfeites do lado de fora.
- Chapéus, óculos, sapatos e cor de pele no guarda-roupa.
- Estações do ano, missões dos vizinhos, pontes e escadas.
