# Laudo de quadros: rodada 1 (26/12/2026)

Ilha do Recomeço, 30 quadros por segundo de jogo, frente, lado direito, costas e três quartos, jogador a 1 m do centro do alvo (z negativo = lado dele, x positivo = esquerda dele, y a partir do chão).
**Medidas em cm.** "Impacto" = quadro em que `onHit` roda. Gravidade: **grave** (parece errado de longe), **médio**, **leve** (só de perto).
"Antes" = commit 8d0ba7b. "Agora" = código com o conserto do Movimento e as espécies do Visual, regravado no mesmo dia.
Folhas nesta pasta: `machado_antes`, `machado_depois`, `machado_quadros`, `regar_antes`, `regar_depois`, `correr_regador` (C1), `colher` (P1), `sacudir` (S1), `vara` (V1, N1), `cachorro_regar` (B1).
Gravar: `node tests/quadros.cjs <pasta> machado,regar` (`lista` mostra as ações; `LOOK=cachorro` ou `LOOK='{"top":"vestido"}'` veste antes).

## Fila para cada agente (o que ainda está aberto, do pior para o menor)
- **Movimento:** C1, P1, S1, A1, V1, R2, N1, T1, D1, V2, L1, M4, M7, R6, R8, E1, F1, H1.
- **Objetos:** M6, T2, J1.
- **Visual:** B1, B2, B3; mão fechada para M4, se o Movimento pedir.
- **Sistemas:** S2, G1, J2.

## 1. Machado (`axe`)
| nº | o que se via | antes | agora | gravidade | estado | dono e sugestão |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | o golpe passava ao lado e parava no ar | 16,8 do tronco; 11,6 do toco | gume entra 4,1 no tronco e 2,5 no toco | grave | **resolvido** | |
| M2 | gume virado para longe da árvore | 109° com o rumo da árvore | 65°, encosta de lado | grave | **resolvido** | |
| M3 | mãos empilhadas na ponta do cabo, braço direito cruzando a barriga | 14 entre as mãos no impacto | braço direito do lado dele, mão perto da lâmina; 21 no impacto | grave | **resolvido** | |
| M4 | mão aberta, o cabo entra pelo punho e sai entre os dedos | centro da mão a 0,1 a 1,2 do cabo | a mão direita ficou atravessada no cabo; a esquerda ainda deixa o pomo sair por dentro dela (mãos, q0 a q9) | grave | **continua, agora leve** | Movimento: descer a mão esquerda 3 a 4 |
| M5 | golpe em 2 quadros, não se via | ponta anda 74 num quadro | no máximo 31, em 4 quadros, impacto em 0,33 s | médio | **resolvido** | |
| M6 | lascas maiores que a mão, penduradas no ar por 10 quadros | ~10 cada, longe do gume | nascem junto do gume, mas o tamanho e a queda são os mesmos e tapam o golpe | médio | **continua** | Objetos (`golpe` em `props.js`): metade do tamanho, mais queda, 5 quadros |
| M7 | os pés deslizam ao abrir a base (q1, q2) | até 3,3 por quadro | **6,8 e 5,4**: piorou, por causa do passo à frente | leve | **continua, agora médio** | Movimento: o passo começa em q1 com os pés no chão; levantar o pé já em q1 |

## 2. Regador (`water` e `encher`)
| nº | o que se via | antes | agora | gravidade | estado | dono e sugestão |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | não saía água | nada | gotas do crivo à planta, de q13 a q34 | grave | **resolvido** | leve: em q13 a q17 as gotas saem deitadas e grudadas, como manchas |
| R2 | bico longe da planta | crivo a z -44, x -16 (27 a 32 da planta) | z -29, x -15 (15 da planta); as gotas caem na planta | grave | **continua, agora médio** | Movimento: de frente ainda se vê o regador fora do canteiro. Girar o tronco ou o punho 10 a 15° para a esquerda |
| R3 | alça atravessando o punho | alça ao longo do braço | mão no alto da alça, atravessada nela | grave | **resolvido** | |
| R4 | braço esquerdo duro, aberto | mão a 42 a 47 do regador | joelhos dobram e a mão esquerda vai ao joelho | médio | **resolvido** | |
| R5 | duas balançadas sem o corpo | crivo sobe e desce 3 a 4 | firme (0,5 por quadro) | médio | **resolvido** | |
| R6 | na volta, o regador empina para trás | 7 a 13 por quadro | já não empina, mas dá um tranco em q28 | médio | **continua, leve** | Movimento: 16,3 num quadro só; espalhar em 3 |
| R7 | contorno vermelho logo após regar | vermelho em q33 | claro | leve | **resolvido** | |
| R8 | regador encosta na perna | 0,5 a 1 | até 1,8, em q3 a q5 | leve | **continua** | Movimento: abrir o braço direito 2 |
| R9 | encher era "regar o lago" | mesma animação de regar | agacha e mergulha o regador (11 abaixo da borda) | grave | **resolvido** | |
| R10 | pés deslizam em q1 e q2 | não havia | **12,0 e 7,7** | médio | **novo** | Movimento, junto com M7 |

## 3. Correr e andar com a ferramenta na mão
| nº | ação, quadros, ângulo | o que se vê | medida | gravidade | dono e sugestão |
| --- | --- | --- | --- | --- | --- |
| C1 | correr com o regador, q1 a q4 de cada passada, todos | **O regador sobe até o rosto:** o bico encosta no queixo e a boca do regador vira para o corpo. Nos dois códigos. | bico entra 2,2 a 4,9 na cabeça; ponta anda 27,6 por quadro | grave | Movimento: braço direito quase parado (`load` 0,9) e o regador sempre em pé, compensando o giro do braço como a vara faz |
| V2 | andar e correr com a vara, todos | O cabo da vara corre colado no antebraço, da mesma cor da pele: parece um braço comprido. | mão a 1,8 a 2,1 do cabo | médio | Movimento: vara inclinada para fora; cabo de cor mais escura ajudaria (Objetos) |
| L1 | rede parada e andando, lado | A malha da rede entra no cabelo e na orelha. Correndo, não. | 3,4 a 4,7 na cabeça | médio | Movimento: `parado` da rede 6 a 8 mais para a direita, como no `correndo` |
| H1 | correr, todos | O pé apoiado escorrega um pouco. | 3,0 por quadro (andando 1,1) | leve | Movimento |

Certo: andar e correr de mãos vazias, com machado, picareta, pá e enxada: nada raspa no chão nem entra no corpo.

## 4. Mãos vazias
| nº | ação, quadros, ângulo | o que se vê | medida | gravidade | dono e sugestão |
| --- | --- | --- | --- | --- | --- |
| P1 | catar (q8 a q17) e colher, lado e 3/4 | **A mão nunca chega na coisa.** O item some do chão, aparece como figurinha voando sozinha, e a mão sobe vazia até a bochecha. | no impacto a mão está a 41 a 54 do alvo e a 23 do chão | grave | Movimento: meio passo e mão no chão em z -10. A figurinha nasce na mão (Sistemas, `bag.js`) |
| A1 | plantar, q9 a q17, lado | **Planta sem tocar a terra:** as mãos param no ar, na frente dos joelhos, e a muda brota longe delas. Não se vê semente. | mãos a 70 do centro da célula e a 21 do chão | grave | Movimento: agachar com meio passo, mãos a z -15 e y 3 |
| S1 | sacudir árvore, q3 a q17, lado | **Sacode o ar:** as mãos vão e vêm sem encostar no tronco. | 50 a 70 do tronco | grave | Movimento: passo à frente e mãos nos dois lados do tronco (z -20, x -12 e +12), sem soltar |
| S2 | sacudir, antes e durante; plantar, no fim | Contorno vermelho, como erro, enquanto a ação dá certo. | todos os quadros | leve | Sistemas (`interact.js`) |

## 5. Outras ferramentas
| nº | ação, quadros, ângulo | o que se vê | medida | gravidade | dono e sugestão |
| --- | --- | --- | --- | --- | --- |
| V1 | jogar a vara, q0 a q4; e puxar | **A vara despenca antes do arremesso:** de em pé vira para o chão num quadro e só depois sobe. | ponta anda **149** num quadro (q0 para q1) | grave | Movimento: levar de `carry` para trás da cabeça direto, sem passar por baixo |
| N1 | jogar a vara, q6 a q12, lado | O carretel atravessa a bochecha e a orelha. | até 5 dentro da cabeça | médio | Movimento: mão 8 mais para fora |
| D1 | dormir na cama de folhas, q1 a q8 | Aparece de pé em cima da cama e tomba reto para trás; a cabeça atravessa a folha do telhadinho. | folha na frente do rosto em q7 e q8 | médio | Movimento: começar sentado na beira |
| T1 | pá fazendo morro, q5 a q12 | A lâmina sobe até o peito e o bloco nasce sozinho no chão; na volta ela atravessa o bloco. | lâmina a uns 80 do chão em q6; no impacto o bloco já nasce; 16 a 29 dentro do bloco em q12 e q13 | médio | Movimento: virar a lâmina para a célula no impacto e recolher por cima |
| T2 | pá, todos | A pá trabalha vazia, e os torrões de cavar grama são brancos. | | médio | Objetos: torrão marrom na lâmina entre cravar e jogar |
| E1 | enxada, q13 a q17, lado | Bate certo, mas puxa além da célula: a lâmina corre enterrada na grama, até os pés. | 8,7 abaixo do chão, da beira da célula (z -50) até z -61 (antes, -75) | leve | Movimento: parar de puxar em z -50 |
| F1 | rede, q6 para q7 | O golpe quase não aparece. | ponta anda 98 num quadro | leve | Movimento: 3 quadros de descida |
| J1 | martelar, q1 e q2 | Martelo e estaca surgem do nada; a estaca nasce flutuando. | | leve | Objetos ou Movimento: crescer a partir do chão |
| J2 | sentar no banco, q1 a q6 | Teleporta e fica **em pé no assento** antes de sentar; por trás do banco, atravessa o encosto. | 1 m num quadro, 4 quadros em pé | médio | Sistemas (`sitOn`) e Movimento: só pela frente, começar já de costas e baixando |
| G1 | ao guardar item, q12 a q17, lado e costas | A aba da bolsa abre para dentro do cabelo. | | leve | Sistemas (`bag.js`): abrir menos (`FLAP_OPEN` 1,9 para 1,2) |

**Resolvido na regravação:** picareta (a ponta batia na base da pedra e entrava 7,5; agora crava em cima, a 37 do chão, 4,9), pá de cavar (cravava 60 antes do centro, fora da célula; agora na borda dela, z -35), martelo (batia no ar a 25 do chão; agora na cabeça da estaca, visto nas fotos, sem medida).
**Certo desde o começo:** "olha o que ganhei" (`mostra`) e mostrar o peixe: mãos, olhos e boca combinam e nada atravessa.

## 6. Visual novo
| nº | o que gravei | o que se vê | gravidade | dono e sugestão |
| --- | --- | --- | --- | --- |
| B1 | cachorro com machado, regador e vara | As ferramentas ficam iguais às da pessoa (mesmas medidas). **A cauda atravessa a bolsa** e sai por cima dela, em todas as ações, de costas. | médio | Visual: cauda mais baixa e para trás, ou a bolsa afasta 5 quando há cauda |
| B2 | vestido correndo (saia) | A coxa marca e encosta na barra da frente em q5 a q7. De longe não se nota. | leve | Visual: 2 de folga na frente da saia |
| B3 | capa correndo | Não atravessa nada, mas é uma placa dura: não balança. | leve | Visual e Movimento: usar a mola da cauda |
| B4 | capa e mochila catando | A bolsa some como deve e nada se cruza. A mochila não abre ao guardar. | certo | nada a fazer |
| B5 | altura 1,10 com cabeça 1,06 na porta de casa | O topo do cabelo fica a 153 do chão e o vão tem 140 (com a altura normal, 136): a cabeça cobre o arco. O jogo escurece a tela antes de ele passar, então nada atravessa | leve | Visual e Objetos: não é erro hoje; só aparece se um dia ele atravessar a porta andando |

## O que não vi
- Do Visual, só o que foi pedido: cachorro, vestido, capa, mochila e altura 1,10. As outras espécies e peças não foram gravadas.
- Dormir por inteiro: o relógio da cama é de tempo real e não acompanha o gravador, então só valem os primeiros 9 quadros.
- Dormir, "ganhei", puxar o peixe, mostrar o peixe, picareta nas lascas e andar com pá, picareta, enxada, rede e vara são do código de antes.
- Distância de 1 m só. De mais perto e na diagonal, falta gravar. A vila pronta também não foi gravada.
- "Corpo" e "alvo" são medidos por amostra de pontos: erro de até ~1 cm.
