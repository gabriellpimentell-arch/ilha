# Histórico da Ilha

Entradas novas vão no fim. Nunca apague as antigas.

## Regras aprendidas (para não repetir erros)
| Erro | Regra |
| --- | --- |
| Personagem pouco chibi | Cabeça com cerca de 52% da altura. |
| Ferramenta entrava no chão | A mão fica baixa: segurar pelo meio do cabo e reduzir a ferramenta. |
| Mão sumia atrás da cabeça ao acenar | Acenar com o braço aberto para o lado e à frente. |
| Poste na frente da caixa de vendas | Nada alto entre a câmera (sul) e um ponto de interação. |
| Sombra rasgada nos degraus | Conferir a sombra nos degraus ao mexer em terreno ou luz. |
| Camadas marrons apareciam sob a areia | Conferir a lateral do terreno também na praia. |
| Peças miúdas pesavam na sombra | Só objetos grandes projetam sombra (`SHADOW` em `src/props.js`). |

## Versão 0.1 — primeiro protótipo (2026-12-20)
**Pedido do criador:** "um jogo parecido com Animal Crossing, num estilo bem casual", para navegador e "o mais leve possível", com "uma demarcação bem pequena de mapa". Personagem chibi feito no Blender, que "consiga adicionar ou destruir terreno". Plantas, animais e uma pequena casa com cama e televisãozinha. Protótipo para ir "adicionando mais coisas".

**O que mudou:**
- Ilha de cerca de 16x16 que o jogador aumenta, diminui, eleva e pavimenta.
- Personagem, dois vizinhos, quatro tipos de animal, objetos e móveis feitos por scripts do Blender.
- Plantar, regar, colher, sacudir árvores, vender, comprar e cumprir 10 objetivos.
- Casa com cama, TV de 4 canais, sofá, rádio, luminária, cozinha e estante.
- Dia e noite, sons, conversas, salvamento automático e controles de toque.

**Arquivos:** projeto criado: `src/`, `blender/`, `assets/`, `tests/check.mjs`, `tools/`, `docs/` e `dist/index.html` (o jogo pronto, 1,46 MB).

**Conferido pelo coordenador:** uso no navegador sem erro de console, tela de 375x812, um dia simulado com 79 edições de terreno e `tests/check.mjs` com 10459 verificações e 0 erros.

**Erros encontrados e como foram resolvidos:** os da tabela acima, todos corrigidos na integração.

**Pendências (achadas lendo o código na revisão final; ainda não corrigidas quando esta entrada foi escrita):**
- Plantas novas e árvores não podem ser retiradas; quatro árvores na frente da porta prendem o jogador.
- Na lojinha, apertar E de novo logo após abrir pode vender uma semente sem querer.
- Os botões do topo abrem janelas no meio de uma conversa e o teclado continua indo para a conversa.
- Conversa que atravessa a meia-noite gasta o bônus de amizade do dia novo.
- Dormir depois da meia-noite pula um dia inteiro.
- Tecla de andar apertada durante a troca de cena é ignorada até soltar.
- Peso acima da meta: 30 a 33 mil triângulos (meta 25 mil) e 82 a 107 desenhos (meta 80), contando a sombra. Quadro medido em cerca de 4 ms.
- Dicas dos objetivos citam teclas mesmo no celular, e lá não há zoom.
- Falta testar em celular de verdade e em computador fraco.

## Versão 0.1.1 — correções da revisão final (2026-12-20)
**O que mudou:**
- Mão + usar arranca plantas (devolve a semente), arbustos e pedras: ninguém fica preso e toda célula pode virar terreno.
- A lojinha abre com "Fechar" marcado: apertar E de novo não vende nada.
- Nenhuma janela abre por cima de conversa ou troca de cena.
- Conversa que atravessa a meia-noite não gasta o bônus do dia novo.
- Dormir de madrugada acorda às 7h do mesmo dia.
- Andar continua valendo se a tecla for apertada durante a troca de cena.
- O jogador não atravessa mais os vizinhos. No toque, dicas próprias e zoom com dois dedos.

**Arquivos:** `src/systems.js`, `interact.js`, `ui.js`, `main.js`, `player.js`.
**Correção da tabela acima:** a sombra das peças dos personagens é decidida em `NO_SHADOW`, em `src/assets.js`.

**Pendências:** peso acima da meta (30 a 33 mil triângulos no mapa inicial, até ~44 mil numa ilha muito recortada; 82 a 107 desenhos), falta testar em celular de verdade (toque e pinça) e em computador fraco, e falta ouvir os sons para ajustar volumes.
