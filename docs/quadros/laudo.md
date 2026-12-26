# Laudo de quadros: rodada 2 (26/12/2026)

**Não resta nenhum erro GRAVE nas ações gravadas.** Dos 13 graves da rodada 1, 12 foram resolvidos e um (M4) caiu para leve. Restam 3 médios e 9 leves.

Código de hoje (commit 1c47ecd), 30 quadros por segundo de jogo, frente, lado direito, costas e três quartos, jogador a 1 m do centro do alvo (z negativo = lado dele, x positivo = esquerda dele, y a partir do chão). **Medidas em cm.** "Impacto" = quadro em que `onHit` roda. Gravidade: **grave** (parece errado de longe), **médio** (dá para notar), **leve** (só de perto).
Gravar: `node tests/quadros.cjs <pasta> machado,regar` (`lista` mostra as ações; `LOOK=gato` ou `LOOK='{"top":"vestido"}'` veste antes).
Folhas: `machado`, `machado_impacto`, `regar`, `regar_impacto`, `catar`, `sacudir`, `puxar_e_correr_regador`, `dormir`, `sentar`, `gato_regar`.

## O que ainda está aberto
| nº | ação, quadros, ângulo | o que se vê | medida | gravidade | dono e sugestão |
| --- | --- | --- | --- | --- | --- |
| D1 | dormir na cama de folhas, q1 a q8, todos | Aparece em pé em cima da cama e tomba reto para trás; a cabeça atravessa a folha do telhadinho. Deitado, está certo. | folha cortando o rosto em q7 e q8 | médio | Movimento: começar sentado na beira e deitar por baixo da folha |
| N1 | puxar a vara, q13 a q17 (o carretel cobre o olho visto de lado); jogar, q7 a q12 | O carretel entra na bochecha. | até 5,0 ao puxar; 4,8 ao jogar | médio | Movimento: mão direita 8 mais para fora do rosto |
| V2 | andar e correr com a vara, lado | O cabo corre colado no antebraço, na cor da pele: parece um braço comprido. | mão a 1,5 a 1,9 do cabo | médio | Movimento: inclinar a vara para fora. Objetos: cabo mais escuro |
| T1 | pá fazendo morro, q11 a q14, lado | A lâmina agora leva a terra e a joga no bloco (bom), mas na volta atravessa o morro. | até 29 dentro do bloco (q13) | leve | Movimento: recolher por cima |
| T2 | pá cavando grama, q7 a q17 | A terra na lâmina está certa; os torrões que voam continuam brancos. | | leve | Mundo ou Objetos: torrão marrom |
| F1 | rede, q6 para q7 | O golpe quase não aparece. | ponta anda 96 num quadro | leve | Movimento: 3 quadros de descida |
| E1 | enxada, q13 a q16, lado | Ainda puxa um pouco além da beira da célula (z -50), enterrada na grama. | até z -60, a 3 a 6 de fundo | leve | Movimento: soltar em z -50 |
| M4 | machado, q0 a q7, de frente e de perto | O pomo vermelho aparece através da mão esquerda. As mãos estão no lugar certo. | centro da mão a 0,3 a 1,2 do cabo | leve | Movimento: mão esquerda mais 2 para baixo |
| H1 | correr, qualquer ferramenta | O pé apoiado escorrega um pouco. | 3,0 por quadro (andando 1,1) | leve | Movimento |
| R8 | encher, q28 e q29 | O regador encosta na perna ao levantar. | 3,2 na perna (ao regar, 0,7) | leve | Movimento |
| B2 | vestido correndo, q5 a q7, frente | A coxa marca a frente da saia. | | leve | Visual: 2 de folga |
| B3 | capa correndo | Não atravessa nada, mas não balança. | | leve | Visual e Movimento |

## O que foi resolvido
| nº | erro | rodada 1 | agora |
| --- | --- | --- | --- |
| M1 | machado passava ao lado da árvore e do toco | 16,8 e 11,6 de distância | crava 4,5 no tronco e 2,4 no toco |
| M2, M3 | gume para longe; mãos empilhadas na ponta do cabo | 109°; 14 entre as mãos | encosta de lado; mão direita perto da lâmina, braço do lado certo |
| M5 | golpe em 2 quadros | 74 num quadro | 31 no máximo |
| M6 | lascas maiores que a mão, penduradas no ar | ~10 cada | pequenas, saem do gume |
| M7, R10 | pés deslizando ao dar o passo | 6,8 no machado; 12,0 ao regar | 1,7 e 1,1: o pé levanta |
| R1 | não saía água | nada | gotas do crivo à planta |
| R2 | bico longe da planta | 27 a 32 da planta | crivo a z -16 e x -5, encostado nas folhas (0,4) |
| R3, R4, R5 | alça no punho, braço duro, balançada sem motivo | | mão no alto da alça, joelhos dobrados, regador firme |
| R6 | tranco na volta | 16,3 | 9,7 |
| R7, S2 | contorno vermelho em ação certa | | claro ao regar, plantar e sacudir |
| R9 | encher era "regar o lago" | | agacha e mergulha o regador |
| C1 | correndo, o regador batia no queixo | 4,9 dentro da cabeça | fica baixo e em pé, não toca em nada |
| P1 | catar e colher sem tocar | mão a 41 a 54 do alvo | passo à frente e mão a 5,8 (galho) e 1,5 (cenoura); a figurinha sai da mão |
| A1 | plantar no ar | mãos a 70 do centro e 21 do chão | mãos na terra, a 11 do centro |
| S1 | sacudir o ar | 50 a 70 do tronco | uma mão de cada lado do tronco, a 0,6 e 3,4 |
| V1 | vara despencava antes do arremesso | 149 num quadro, no começo | sobe de lado, 18 a 30 por quadro (o arremesso em si anda 148, e é esperado) |
| L1 | rede dentro do cabelo | 4,7 | não encosta |
| J1, J2 | estaca flutuando; em pé no assento do banco | | a estaca cresce do chão; ele vira de costas e senta pela frente |
| G1 | aba da bolsa no cabelo | | abre para trás, fora do cabelo |
| B1 | cauda atravessando a bolsa | cachorro | a bolsa vai para o lado: certo no cachorro e no gato |
| outros | picareta na base da pedra, pá fora da célula, martelo no ar | | cravam onde devem |

**Certo:** picareta nas lascas, "ganhei!", mostrar o peixe, andar e correr com machado, pá, picareta, enxada, rede e regador: nada raspa no chão nem entra no corpo.
**Bichos:** gato e urso com machado e regador, e cachorro com regador: mesmas medidas da pessoa, nada atravessa.
**Vila pronta:** regador numa flor recém-plantada: crivo na planta, água certa, mesmas medidas. O machado não existe na vila, então não há o que gravar lá.

## O que não vi
- Distâncias diferentes de 1 m, na diagonal e com a câmera girada.
- Visual além de cachorro, gato, urso, vestido e capa nesta rodada (mochila e altura 1,10 foram vistas na rodada 1, sem erro).
- Na vila, só o regador.
- Sacudir a árvore com ele atrás dela: o tronco fica transparente para não tapar o personagem, e as mãos parecem segurar o vazio. É o efeito de transparência do jogo, não a pose.
- Gravei os quatro ângulos de todas as ações e medi todos os quadros, mas olhei as folhas principalmente de lado e em três quartos; de frente e de costas, só nas que tinham erro ali.
- `src/interact.js` e `src/props.js` mudaram depois da gravação (17h32): não regravei.
- Medidas por amostra de pontos: erro de até ~1 cm.
