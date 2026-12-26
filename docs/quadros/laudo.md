# Laudo de quadros: rodada 1 (26/12/2026)

Gravado na Ilha do Recomeço (código do commit 8d0ba7b), 30 quadros por segundo, 4 ângulos, jogador a 1 m do centro do alvo, com o corpo para +Z.
Gravar de novo: `node tests/quadros.cjs <pasta> machado,regar`. Folhas: `docs/quadros/*.jpg`.
**Medidas em cm.** "Eixo" = centro da célula-alvo: x positivo é a esquerda do personagem, z negativo é o lado dele, y a partir do chão. "Impacto" = quadro em que `onHit` roda.
Gravidade: **grave** (parece errado de longe), **médio** (dá para notar), **leve** (só de perto). Tudo aqui está **aberto**.

## 1. Machado (`axe`, árvore e toco)

| nº | quadros | ângulo | o que se vê | medida | gravidade | dono | sugestão |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | q7 a q11 | frente, costas | **O golpe não acerta a árvore.** A lâmina passa na frente do tronco e para no ar, à esquerda dele. | no impacto (q8) o ponto do machado mais perto do tronco está a 16,8 dele; ponta em x +34, z -39, y 32. No toco: 11,6 do toco e passando por cima | grave | Movimento | o golpe tem de PARAR no tronco. Alvo no impacto: gume em x -18 a 0, z -20 a -18, y 35 a 45, entrando 1 a 3. Hoje a soma `body.ry` +0,3 com a direção (-0,02; 0; 1) leva o cabo 17° para a esquerda: parar com o cabo uns 15 a 20° para a DIREITA do alvo e dar meio passo à frente (faltam uns 10 de alcance). Para o toco, uma pose mais baixa (y 10 a 20) |
| M2 | q8 a q11 | frente, 3/4 | **Gume virado para o lado errado**: olha para a esquerda e um pouco para trás, não para a árvore. | direção do gume (0,84; -0,43; -0,32): faz 109° com a direção da árvore | grave | Movimento | com M1 certo (cabeça do machado à direita do tronco), o gume para +x encosta de lado. O gume não pode ter z negativo no impacto |
| M3 | q0, q7 a q20 | frente, lado | **Mãos quase uma em cima da outra na ponta do cabo**, com o braço direito cruzando a barriga inteira. Parece que ele segura só o pomo. | mãos em x +12 (E) e +4 (D) em repouso; no impacto as duas em x +12, a 14 uma da outra, num cabo de 62 | grave | Movimento | mão direita mais perto da lâmina (25 a 30 da esquerda; `pega` hoje 0,19) e `parado` com o cabo mais para o centro ou para a direita (mão E em x 0 a 4), para o braço direito não cruzar o corpo |
| M4 | todos | mãos de perto | **As mãos não fecham no cabo.** São abertas: o cabo entra pelo punho e sai entre os dedos, e no impacto a mão direita aponta reta ao longo do cabo. O pomo vermelho aparece através da mão esquerda. | centro da mão a 0,1 a 1,2 da superfície do cabo: o lugar está certo, a orientação não | grave | Movimento (girar a mão) e Visual (mão fechada) | a palma deve ficar atravessada no cabo (dedos perpendiculares a ele). Ou girar a mão no punho em `grab`, ou uma mão fechada (`handR`/`handL` de punho) que Visual modela e Movimento troca quando há cabo. Descer a mão esquerda 4 para mostrar o pomo |
| M5 | q5 a q7 | todos | O golpe acontece em 2 quadros: quase não se vê. | a ponta anda 74 num quadro (q5 para q6) e 44 no seguinte; já chega parada ao impacto | médio | Movimento | dar 4 a 5 quadros à descida (impacto em ~0,33 s, ação em ~0,65 s), acelerando até o impacto |
| M6 | q8 a q17 | lado, 3/4 | Lascas nascem em fila no ar, longe do gume, e ficam quase penduradas. São maiores que a mão. | nascem em z -30, y 45 e x 0; o gume está em x +34. ~10 cada, visíveis 10 quadros | médio | Objetos (`golpe` em `props.js`) | nascer no ponto onde o gume encosta (`player.toolTip`), metade do tamanho e com mais queda |
| M7 | q2 a q4, q12 a q15 | lado | Pés deslizam ao abrir e fechar a base, sem sair do chão. | 1,1 a 3,3 por quadro, ~7 no total | leve | Movimento | levantar 1 a 2 o pé que anda |

Bom, não mexer: rosto (esforço no golpe), cabeça olhando para a árvore, nenhuma lâmina atravessando corpo ou cabeça em nenhum quadro, pés sempre no chão.

## 2. Regador (`water`, regar a horta e encher)

| nº | quadros | ângulo | o que se vê | medida | gravidade | dono | sugestão |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | q12 a q26 | todos | **Não sai água nenhuma.** Só o som toca e a terra escurece de uma vez. | nenhum código desenha gotas: o evento `water` só tem som e contagem | grave | Objetos (gotas) com Movimento (posição do bico) | jato de gotas do crivo até a planta enquanto o bico está baixo (0,40 a 0,85 s), com respingo na terra. A terra escurece quando a primeira gota chega |
| R2 | q12 a q26 | lado, 3/4 | **O bico não chega na planta:** a água cairia na grama, antes do canteiro. | crivo a 44 antes do centro da planta, 16 à direita dela e a 26 do chão; distância à planta 27 a 32 | grave | Movimento | crivo em z -10 a -20, x -5 a +5, y 35 a 45. Faltam uns 30 para a frente: esticar o braço, inclinar mais o tronco (hoje 0,2 rad) e meio passo; e virar o tronco para trazer o bico ao centro |
| R3 | q12 a q26 | lado, mãos | **Mão mal posta na alça:** a barra da alça corre ao longo do braço e atravessa o punho; os dedos ficam esticados para fora. | centro da mão a 1,2 a 1,6 da alça (0,4 em repouso) | grave | Movimento (girar a mão) e Visual (mão fechada) | igual a M4: dedos em volta da barra. A alça precisa ficar atravessada na palma também com o regador inclinado |
| R4 | todos | frente, 3/4 | O braço esquerdo só abre para o lado, duro, sem ajudar. Ele rega de pé, sem se importar. | mão esquerda a 42 a 47 do regador; o joelho não dobra | médio | Movimento | mão esquerda apoiando o fundo do regador, ou no joelho, com agachadinha leve |
| R5 | q13 a q25 | lado | O regador dá duas balançadas iguais sem o corpo acompanhar: parece defeito, não gesto. | crivo sobe e desce 3 a 4, em 0,46, 0,58, 0,70 e 0,82 s | médio | Movimento | uma inclinação só, segura, com um vaivém de lado de ~8 sobre a planta |
| R6 | q28 a q31 | lado | Na volta o regador empina para trás: o fundo aponta para a planta e o bico para o céu. | ponta anda 7 a 13 por quadro | médio | Movimento | `handR.rx` volta depois do braço (zera em 1,02 s): fechar os dois juntos |
| R7 | q33 em diante | todos | Assim que rega, o contorno da célula fica vermelho, como erro. | logo no 1º quadro depois da ação | leve | Sistemas (`interact.js`) | sem vermelho quando a planta já está regada: neutro ou nenhum contorno |
| R8 | q0 a q5 | frente, costas | Em repouso o regador encosta na perna direita. | entra 0,5 a 1 na perna | leve | Movimento | abrir o braço direito mais 2 quando `can` está na mão |

Encher na água usa a mesma animação, então repete R1 a R6 (ver o item 4).
