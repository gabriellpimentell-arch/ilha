# 01. O mundo: ilha, personagem, plantas, bichos e lugares

Parte 1 do prompt mestre: **o que o jogo tem hoje, na versão 0.9**. Conferido no código. O que não deu para conferir tem a marca **[não conferido]**.

## 1. O jogo em números

| O quê | Quantos |
| --- | --- |
| Tamanho do mapa | 64 x 64 blocos de 1 metro |
| Terra no começo | 2016 blocos (12 são ponte) |
| Construções no mapa | 14, de 13 tipos |
| Objetos no mapa inicial, contando as construções | 299 |
| Vizinhos | 12 (6 atendem, 6 passeiam) |
| Salas com interior | 5: sua casa, farmacinha, floricultura, hortifruti e prefeitura |
| Itens | 72 |
| Peixes e bichos para a coleção | 8 e 12 |
| Bichos da fazendinha | 7: 3 galinhas, 1 vaca, 1 boi e 2 porquinhos |
| Pisos | 20 na lista, mais terra arada e ponte |
| Objetivos | 29 |
| Conversas | 420 |
| Monstrinhos do deserto | 3 tipos pequenos, mais o Tatuzão |
| Estações | 4, de 5 dias cada |

## 2. Controles

O jogo aceita teclado e mouse ou toque, e troca sozinho quando a pessoa muda de um para o outro. **Agir** é usar o que está perto (gente, porta, árvore). **Usar** é usar o que está na mão.

### Computador

| Tecla | O que faz |
| --- | --- |
| W A S D ou setas | Andar. "Para cima" é sempre para longe da câmera, em qualquer giro |
| Shift | Correr |
| E ou Enter | Agir |
| Espaço | Usar a ferramenta ou o item na mão. Segurar repete só com pá, regador e enxada |
| 1, 2, 3, 4, 5, 6 | Mão, pá, regador, rede, vara, enxada |
| Z, X, C | Pá: subir, abaixar, piso |
| R | Gira o enfeite da mão ou da frente. Sem nada para girar, troca o piso da pá ou o item da mão |
| Q e E (segurar) | Giram a câmera. O E só gira quando não há nada por perto para usar |
| Botão direito do mouse, arrastando | Gira a câmera (no deserto, é o escudo) |
| Roda do mouse | Aproxima e afasta |
| Tab ou Esc | Abre a janela na última aba; os dois também fecham |
| I, B, N, O, H | Mochila, Coleção, Mapa, Objetivos e Ajuda |
| M | Liga e desliga o som |

**Nas janelas:** setas ou WASD andam pelos botões e mudam os controles deslizantes; Enter e Espaço confirmam; Q e E trocam de aba; Esc fecha. **No editor da casa:** Q e E escolhem o móvel, setas movem 10 cm, R gira, Esc termina.

### Celular e tablet

| Gesto ou botão | O que faz |
| --- | --- |
| Arrastar no lado esquerdo | Um direcional surge onde o dedo encosta. Até a borda, corre |
| Agir | Só aparece perto de algo que se usa |
| Usar | Só aparece com algo útil na mão. O texto muda: Regar, Pescar, Plantar, Bater |
| Botãozinho ao lado de Usar | Com a pá: troca entre subir, abaixar e piso |
| Girar | Só aparece com um enfeite que gira (com a pá na mão, não) |
| Botão embaixo do relógio | Abre a gaveta das 6 ferramentas |
| Relógio | Abre a janela |
| Arrastar um dedo na tela livre | Gira a câmera |
| Dois dedos | Aproximam, afastam e, ao torcer, giram |
| Setas redondas à direita | Cada toque gira a câmera 45 graus |

No toque, as dicas dos objetivos escondem as teclas, e a hora de puxar o peixe é mais longa.

## 3. Personagem

### Corpo e movimento
- Estilo chibi: cerca de 1,3 m de altura, cabeça com perto de 44% da altura, tronco e membros finos, mãos em luva (dedos juntos e polegar solto), tênis com cadarço. Joelho, cotovelo e tornozelo dobram.
- Anda a **2,1 m/s** e corre a **3,9 m/s**. Com fruta, lanche ou vitamina, 25% a mais. Com o escudo erguido, 1,3 m/s.
- Vai sempre para onde o corpo aponta. Numa meia-volta freia, gira e arranca. O pé de apoio não escorrega. A cabeça olha antes para onde vai virar.
- Sobe e desce **um degrau** (0,5 m) com pulinho automático. Degrau de dois ou mais, água e objetos bloqueiam. Não há botão de pular nem natação.
- Ocupa um círculo de 28 cm de raio e desliza nas quinas. Precisa de 1 m para passar.
- Se o lugar onde está deixar de servir, vai sozinho ao ponto bom mais próximo. "Voltar para casa" tira de qualquer aperto.
- O que fica entre a câmera e ele abre um furo pontilhado: nunca some atrás de telhado ou copa.
- Parado, respira, pisca a cada 3 a 5 s e olha em volta.

### Rosto
Olhos, boca e bochechas são desenhos colados na cabeça, trocados conforme o momento: 7 olhos (aberto, meio fechado, fechado, feliz, surpreso, triste, tonto), 7 bocas (sorriso, aberta, bem aberta, risada, "o", reta, triste) e 3 bochechas (normal, forte, nenhuma). Cavar faz cara de esforço; comemorar faz rir; dormir fecha os olhos. Vale para o jogador e para todos os vizinhos.

### Guarda-roupa
Fica na sua casa. Quatro abas; cada toque vale na hora e fica salvo. A câmera chega perto e o personagem olha para ela. São 33.792.000 combinações.

| Parte | Modelos | Cores |
| --- | --- | --- |
| Olhos | 8: Redondos, Brilhantes, Gatinho, Sonolentos, Pontinhos, Estrelas, Cílios, Serenos | 8: Castanho `#6b4030`, Mel `#a9742f`, Verde `#3f8f5b`, Azul `#3f7fc4`, Violeta `#7f62c4`, Rosa `#d0598a`, Cinza `#7d8794`, Rubi `#c4503c` |
| Cabelo | 11: Topete, Curtinho, Rabo de cavalo, Coque, Chiquinhas, Cacheado, Longo, Franjinha, Trança, Espetado, Moicano | 10: Castanho `#a9683f`, Preto `#4a3a3c`, Loiro `#f0c75e`, Ruivo `#e0773d`, Rosa `#f29ab6`, Azul `#6e9bd8`, Menta `#7fd1b0`, Grisalho `#dcd6cf`, Lilás `#a583d8`, Chocolate `#7a4632` |
| Blusa | 8: Listrada, Manga longa, Regata, Moletom, Jardineira, Colete, Social, Vestido | 10: Amarelo `#ffcf5a`, Coral `#f08a76`, Azul `#5b8fd8`, Verde `#7cc65a`, Lilás `#a58fd6`, Rosa `#f5a6c0`, Branco `#f4efe6`, Grafite `#5a5560`, Turquesa `#5fc0b8`, Vermelho `#d9574f` |
| Calça | 6: Bermuda, Calça, Saia, Shortinho, Saia longa, Jogger | 10: Jeans `#4f7fb5`, Marinho `#3d4f78`, Bege `#d8b48a`, Marrom `#6f5140`, Verde `#7cc65a`, Coral `#f08a76`, Lilás `#a58fd6`, Preto `#4a4548`, Branco `#f4efe6`, Vermelho `#d9574f` |

Visual inicial: olhos redondos castanhos, topete castanho, blusa listrada amarela, bermuda jeans. Com o vestido, as saias não aparecem. Não existem hoje: cor de pele, chapéu, óculos e sapato para escolher.

### Mochila nas costas
Bolsa de couro com alças. Tudo o que se pega voa num arco por cima da cabeça e entra nela, que abre e fecha em cerca de 1 s sem parar o jogador. Some ao sentar e dormir. Não tem limite de espaço.

### Animações
Cavar e construir 0,5 s; enxada 0,68; regar 1,1; plantar 0,8; sacudir 0,72; pegar 0,65; acenar 1,25; comemorar 0,62; rede 0,62; lançar a linha 0,95; puxar 0,8; mostrar o que pegou 1; comer 1,15; golpe 0,32; susto 0,35; cair tonto 1,2. Sentar, dormir e pescar duram até a pessoa andar. Pá, enxada e rede são seguradas com as duas mãos.

## 4. Câmera
- Olha de cima, a 42 graus. Distância normal de 11 m, de 7 a 18 m no zoom. Com o aparelho em pé, o campo abre e ela afasta.
- Gira **360 graus** em volta do jogador, na ilha e no deserto. Dentro das casas fica fixa e mostra a sala inteira; com o celular em pé, chega mais perto e acompanha.
- Segue com leve atraso e se adianta para onde se anda. Aproxima nas conversas e no guarda-roupa.
- O mundo é um pouco curvado no horizonte (só no desenho). Dentro de casa e na edição, é plano.
- No deserto olha mais de cima (50 graus) e dá tremidinhas leves nos golpes.
- No menu passeia pela ilha: vila, lago, pomar, bosque, jardim e praias. Ao entrar no jogo, desce até o jogador em 2 a 3 s.

## 5. A ilha e suas regiões
O norte fica no alto do mapa. O anel de fora é mar e não se constrói nele. O mapa bloco a bloco está no [anexo do mapa](anexo-mapa.md).

| Região | Onde | O que tem |
| --- | --- | --- |
| **Sua casa, jardim e pracinha** | Oeste | A casa coral, o baú de vendas, o correio, a **plaquinha da ilha**, o jardim da Pipoca, um banco e o mirante em três degraus |
| **Jardim do oeste e praia rosa** | Beirada oeste | Trilha de pedras na grama até uma prainha de areia rosa |
| **Bosque** | Noroeste | Pinheiros, chão de mata e de folhas secas, clareira com banco, um alto e um chalé azul |
| **Lago** | Norte | Água doce com deque e uma pontezinha de 3 blocos; patos, sapo, libélula |
| **Pomar** | Norte e nordeste | Alameda de cascalho entre macieiras, laranjeiras, pereiras, cerejeiras, pessegueiros e bananeiras |
| **Campo florido** | Nordeste | Morrinho de flores, bom para borboletas |
| **Vila** | Centro | Prefeitura ao norte, chafariz no meio do mosaico, farmacinha, floricultura, hortifruti, duas barracas e o portal |
| **Bairro** | Sul da vila | Três chalés, cercas brancas, flores e grama dourada |
| **Orla e píer leste** | Leste | Trilha de seixos, praia, cantinho de taco com guarda-sol e um píer |
| **Praia do sul** | Sul | Larga, com coqueiros e guarda-sóis |
| **Píer e ilhota** | Sudoeste | Deque comprido até uma ilhota de areia |
| **Ponte comprida** | Sul | 9 blocos sobre o mar, da ilhota até a praia do sul, na chegada da fazendinha |
| **Fazendinha** | Extremo sul | Celeiro, cercado, horta de 8 blocos de terra arada, feno e praia própria. Também se chega por terra, pelo bairro |

Os caminhos deixam dar a volta toda a pé. O jogador começa em frente à casa.

## 6. Terreno e pisos

### Níveis
Nível 0 é água; 1 é o chão; 2 e 3 são degraus de 0,5 m. No começo há 2080 blocos de água, 1957 no chão, 51 no segundo degrau e 8 no terceiro. A superfície do mar fica 20 cm abaixo do chão. Água que não chega à borda do mapa conta como **lago**.

### O que o personagem faz
Tudo é grátis e vale no bloco à frente, marcado com um contorno claro. Se não puder, o contorno fica vermelho, treme e aparece o motivo.

| Ação | Ferramenta | Regra |
| --- | --- | --- |
| Subir | Pá | Um nível por vez, até 3. Água vira areia: **é assim que a ilha cresce** |
| Abaixar | Pá | Um nível por vez. Do 1, vira água |
| Trocar piso | Pá | Qualquer um dos 20 da lista, fora da água |
| Arar e desfazer | Enxada | Só grama, terra batida e terra fofa. Desfazer devolve grama |

**Não pode:** no anel de fora ("O mar é fundo demais aqui."); em cima de construção; nos 3 blocos em frente a uma porta ("A frente da porta fica livre."); onde há objeto, gente ou bicho da fazendinha; em ponte; nos lugares guardados para as melhorias da vila ("O prefeito guardou este lugar para a vila.").

### Os pisos

| Nº | Piso | Cores | Som do passo | Planta cresce? | Dá para arar? | Blocos no mapa inicial |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Grama | `#8fcf5f` `#74b84e` | grama | sim | sim | 404 |
| 2 | Areia | `#f2dfae` `#e8d19b` | areia | não | não | 392 |
| 3 | Terra batida | `#d9b98a` `#cba877` | chão duro | não | sim | 202 |
| 4 | Grama clara | `#b7e07a` `#9fd165` | grama | sim | sim | 239 |
| 5 | Grama da mata | `#5fa850` `#4b9145` | grama | sim | sim | 97 |
| 6 | Grama florida | `#94d468` `#7cc258` | grama | sim | sim | 102 |
| 7 | Grama dourada | `#dccb6a` `#c9b457` | grama | sim | sim | 38 |
| 8 | Pedra | `#c3c1bb` `#a9a7a3` | chão duro | não | não | 151 |
| 9 | Tijolinho | `#d98a6a` `#c47457` | chão duro | não | não | 29 |
| 10 | Deque de madeira | `#d8a56c` `#c08e58` | madeira | não | não | 56 |
| 11 | Lajota clara | `#f4e7cf` `#cfe0dc` | chão duro | não | não | 43 |
| 12 | Terra fofa | `#a5764c` `#8d623e` | areia | não | sim | 8 |
| 13 | Cascalho | `#d6cfc2` `#b9b0a2` | chão duro | não | não | 62 |
| 14 | Seixos | `#a9b7bd` `#8d9ba3` | chão duro | não | não | 39 |
| 15 | Mosaico | `#5fb3c4` `#f3ead6` | chão duro | não | não | 28 |
| 16 | Rodelas de tronco | `#c9935c` `#8fbf62` | madeira | não | não | 13 |
| 17 | Taco de madeira | `#c88a55` `#b0713f` | madeira | não | não | 9 |
| 18 | Pedras na grama | `#8fcf5f` `#cfcabd` | chão duro | não | não | 17 |
| 19 | Folhas secas | `#d98f4a` `#b9683a` | grama | não | não | 30 |
| 20 | Areia rosa | `#f8cfc8` `#efb8b2` | areia | não | não | 37 |
| 21 | Terra arada (fora da lista) | `#8a5a38` `#6f4629` | areia | sim | não | 8 |
| 22 | Ponte (fora da lista) | `#c9935c` `#a87343` | madeira | não | não | 12 |

- São desenhados por conta, sem imagem: areia com ondinhas, pedras com relevo, tábuas, mosaico. Entre dois pisos a borda é irregular; areia e terra invadem a grama.
- Nas cinco gramas nasce capim em 3D, que balança com o vento e abre onde alguém pisa.
- A ponte só se faz e se desfaz na edição da ilha.

## 7. Ferramentas e ações

| Nº | Ferramenta | Usar | Detalhes |
| --- | --- | --- | --- |
| 1 | Mão | Guarda enfeites; sacode flor aberta; arranca plantas, arbustos, pinheiros, coqueiros e pedras | Planta arrancada devolve a semente ou a muda. Pedra não dá nada. Com um item na mão, planta ou coloca |
| 2 | Pá | Sobe, abaixa ou troca o piso | O modo escolhido fica lembrado |
| 3 | Regador | Rega a planta à frente ou embaixo | Nunca acaba a água. "Já está regada." |
| 4 | Rede | Golpe curto à frente, que pega bichos num raio de 1,1 m | Errou: "Quase! Chegue mais perto." |
| 5 | Vara | Pesca de frente para a água, de 1 a 3 blocos | Seção 9 |
| 6 | Enxada | Ara a terra; de novo, desfaz | Segurar repete a mesma coisa |

As ferramentas existem desde o começo, não quebram e não se compram. Dentro das casas ficam guardadas. No deserto só há espada e escudo.

**Agir, conforme o que está perto:** conversar (até 1,7 m); entrar; atravessar o portal; bater na porta; sacudir; colher flor; pegar concha; girar cerca, guarda-sol, placa, porteira, cocho, feno e caixote; sentar no banco; abrir a lojinha (baú de vendas); ver objetivos (caixa de correio); editar a ilha (plaquinha); fazer carinho. Vale o mais perto e mais à frente. O banco só gira pelo comando Girar.

**Enfeites:** Segurar na mochila, escolher o bloco (aparece o próprio modelo meio transparente), Girar se quiser, Usar. Mão vazia e Usar guarda de volta. Cercas vizinhas se emendam sozinhas em reta, canto, T e cruz.

## 8. Plantas

| Planta | Estágios | Depois de adulta |
| --- | --- | --- |
| Árvore de fruta (6 tipos) | broto, muda, árvore | 3 frutas, repostas todo dia |
| Flor (6 cores) | broto, flor | Colher dá 1 flor e tira a planta; metade das vezes vem também a semente |
| Pinheiro, coqueiro, arbusto | muda, adulto | Só enfeite e mudas |

- **Onde:** grama (as cinco) e terra arada. Coqueiro também na areia. Um por bloco.
- **Crescer na grama:** 1 estágio por noite, se foi regada. Sem rega, espera. **Nada morre.**
- **Na terra arada:** 1 estágio por noite sozinha e 2 se foi regada.
- **Semente de árvore, na grama e regada todo dia:** muda no 2º dia, árvore no 3º, frutas no 4º. Muda plantada pula o primeiro passo.
- **Adubo:** 1 estágio na hora, uma vez por frasco.
- **Chuva** rega tudo o que ainda cresce. **Neve não rega.** Rega de chuva não conta para objetivo.
- **Sacudir:** caem as frutas maduras e, com 25% de chance, uma muda da mesma planta (flor aberta: a semente dela). A sorte da muda é tentada uma vez por planta por dia.
- Muda que cresceria em cima de alguém espera o dia seguinte.
- **Conchas:** até 8 ao mesmo tempo, na areia a até 2 blocos do mar. Uma nova a cada 3 horas do jogo, e completa ao virar o dia.
- Cada árvore se reconhece pela copa: macieira cheia, laranjeira redonda e escura, pereira alta e estreita, cerejeira rosa em flor, pessegueiro baixo e aberto, bananeira de folhas enormes. Cada pé varia de tom, tamanho e giro.

**Não existe hoje:** verdura ou legume para plantar, planta que murcha, regador que esvazia.

## 9. Pesca e bichos soltos

### Pescar, passo a passo
1. Com a vara, olhar para a água a até uns 3 m e Usar. Senão: "Chegue perto da água e olhe para ela."
2. A boia cai. Se houver isca na mochila, **uma é gasta sozinha**.
3. Uma sombra de peixe chega. Pode haver até 2 beliscões falsos.
4. A boia afunda, com som, respingo e um "!" sobre a cabeça. Puxar em até 0,9 s (1,2 s em aparelho de toque).
5. O peixe salta até as mãos, o personagem mostra para a câmera e guarda.

Puxou cedo: "Cedo demais! Espere a boia afundar." Andar ou trocar de ferramenta cancela, sem castigo; peixe já fisgado é sempre entregue. Isca e Tônico da sorte apressam a mordida e melhoram a sorte. Em 7% das vezes (3,5% com isca) vem uma **bota velha**.

| Peixe | Onde | Quando | Raridade | Venda | Texto |
| --- | --- | --- | --- | --- | --- |
| Sardinha | mar | qualquer hora | comum (0,05) | 15 | Pequena, prateada e muito simpática. |
| Tilápia | lago | qualquer hora | comum (0,05) | 16 | A moradora mais tranquila do lago. |
| Peixe-palhaço | mar | das 6h às 18h | incomum (0,4) | 32 | Listrado e brincalhão. |
| Baiacu | mar | qualquer hora | incomum (0,35) | 28 | Ficou todo inchadinho de susto. |
| Dourado | lago | das 5h às 19h | raro (0,65) | 60 | Brilha como uma moeda no sol. |
| Polvo | mar | das 16h às 6h | raro (0,55) | 48 | Oito braços e muita vergonha. |
| Peixe-lua | mar e lago | das 19h às 5h | muito raro (0,75) | 90 | Redondo e calmo. Só sai quando escurece. |
| Tubarãozinho | mar | das 17h às 9h | raríssimo (0,92) | 160 | Parece bravo, mas só queria um abraço. |

Chance de cada peixe, sem contar a bota: **sem ajuda / com isca / com isca e tônico**.

| Peixe | Mar, meio-dia | Mar, 22h | Lago, meio-dia | Lago, 22h |
| --- | --- | --- | --- | --- |
| Sardinha | 49% / 43% / 37% | 50% / 40% / 28% | não aparece | não aparece |
| Tilápia | não aparece | não aparece | 83% / 73% / 60% | 89% / 79% / 63% |
| Peixe-palhaço | 24% / 27% / 31% | não aparece | não aparece | não aparece |
| Baiacu | 27% / 30% / 32% | 27% / 27% / 24% | não aparece | não aparece |
| Dourado | não aparece | não aparece | 17% / 27% / 40% | não aparece |
| Polvo | não aparece | 15% / 19% / 21% | não aparece | não aparece |
| Peixe-lua | não aparece | 6% / 11% / 16% | não aparece | 11% / 21% / 37% |
| Tubarãozinho | não aparece | 1% / 3% / 10% | não aparece | não aparece |

### Bichos soltos

| Bicho | Quantos na ilha | Onde | Quando | Jeito | Venda | Texto |
| --- | --- | --- | --- | --- | --- | --- |
| Pato | 2 | lago | sempre | nada; assustado, nada depressa ou voa para outro canto do lago | 30 | Quá! Adora um laguinho. |
| Borboleta | 3 | em volta de flores abertas | dia | voa em zigue-zague de flor em flor | 14 | Vive passeando de flor em flor. |
| Borboleta azul | 1 | em volta de flores abertas | dia | igual, mais ligeira e mais rara | 40 | Rara e brilhante como o céu. |
| Caranguejo | 3 | areia e areia rosa | sempre | anda de lado; some na areia | 20 | Só anda de lado. Cuidado com o dedo! |
| Passarinho | 3 | grama livre | dia | pula e bica; voa embora | 34 | Canta logo cedo, sem despertador. |
| Joaninha | 1 | em volta de flores abertas | dia | anda; voa para outra flor | 16 | Dizem que dá sorte. Conte as pintinhas! |
| Libélula | 1 | sobre o lago e a beira | sempre | para no ar e dispara | 26 | Um helicóptero de brinquedo. |
| Besouro | 1 | perto de 3 ou mais árvores | sempre | anda devagar | 36 | Casca lustrosa e muita pose. |
| Vagalume | 5 | bosque e beira do lago | noite | pisca uma luz amarela devagar | 30 | Uma lanterninha que só acende à noite. |
| Sapo | 1 | beira do lago | sempre | pula; mergulha no lago | 24 | O cantor oficial do lago. |
| Caracol | 1 | perto de 3 ou mais árvores | sempre | quase não anda e nunca foge; encolhe a cabeça | 14 | Sem pressa nenhuma, e com a casa nas costas. |
| Abelha | 1 | em volta de flores abertas | dia | voa e pousa nas flores | 22 | Trabalhadora e fofinha. Zum! |

- Fogem quando o jogador chega: a 1,9 m se ele corre, 1,35 m se anda, 0,85 m se está quase parado. Com Chá calmante, ninguém foge por 3 horas.
- Pegou: some com um "puf" e outro do mesmo tipo aparece longe depois de 60 a 120 s.
- Usar um bicho da mochila **solta** ele de volta, até 8 além dos normais. Fora do lugar dele, vai embora em poucos segundos.
- Quem perde o seu lugar (secaram o lago, tiraram as flores) some e volta quando houver.

## 10. Fazendinha
- **Celeiro** vermelho-tijolo de telhado redondo, portão em X e janela de feno: é enfeite, não abre.
- **Cercado** de 8 x 7 blocos contando a cerca, com porteira a leste, cocho e feno. Os vizinhos não entram; o jogador passa pela porteira.
- **3 galinhas** (uma clara, uma caramelo e uma rosada), **1 vaca** clara de manchas marrons, com sininho, **1 boi** marrom de chifres curtos, **2 porquinhos** rosa. Andam, pastam, ciscam, comem no cocho, deitam, espantam mosca, olham para quem chega. Dormem mais ou menos das 20h às 6h.
- **Carinho** (Agir): o bicho fecha os olhos, dá dois pulinhos, solta coraçõezinhos e fala. Só isso: **não dão ovo, leite nem dinheiro**, não passam fome e não ficam tristes.
- Não atravessam nada nem prendem o jogador. Se a cerca muda de lugar, procuram outro cercado fechado com porteira; se não houver, ficam por perto.

## 11. Construções por fora

| Construção | Quantas | Tamanho (largura x fundo) | Frente | O que faz | Lugar inicial (coluna, linha) |
| --- | --- | --- | --- | --- | --- |
| Sua casa | 1 | 5 x 4 | sul | entra na sua casa | 16,21 |
| Prefeitura | 1 | 7 x 5 | sul | entra; o prefeito atende | 38,17 |
| Farmacinha | 1 | 5 x 4 | sul | compra e vende | 31,18 |
| Floricultura | 1 | 5 x 4 | sul | compra e vende | 47,18 |
| Hortifruti | 1 | 5 x 4 | sul | compra e vende | 30,30 |
| Barraca de pesca | 1 | 3 x 2 | sul | compra e vende | 48,30 |
| Barraca de lanches | 1 | 3 x 2 | sul | compra e vende | 48,25 |
| Casa de vizinho azul | 2 | 4 x 4 | sul | "Toc, toc! Ninguém atendeu. Deve estar passeando." | 31,37 e 22,13 |
| Casa de vizinho mostarda | 1 | 4 x 4 | sul | "Toc, toc! Ninguém atendeu. Deve estar passeando." | 36,36 |
| Casa de vizinho cogumelo | 1 | 4 x 4 | sul | "Toc, toc! Ninguém atendeu. Deve estar passeando." | 45,37 |
| Portal | 1 | 3 x 2 | sul | leva ao Deserto Dourado | 31,25 |
| Chafariz | 1 | 3 x 3 | sul | só enfeite | 40,26 |
| Celeiro | 1 | 4 x 3 | sul | enfeite; marca a fazendinha | 41,50 |

Todas têm telhas, pedras e tijolos feitos um a um, portas de tábua com ferragens, janelas com cortina que acendem à noite e fundos caprichados, porque a câmera dá a volta. Letreiros só com símbolo, sem texto.

| Construção | Aparência |
| --- | --- |
| Sua casa | Telhado redondo coral, reboco creme com tijolos aparentes, hera florida, janelinha redonda no sótão, floreiras, chaminé, lampião. Atrás: lenha e barril de chuva |
| Prefeitura | A maior: escada, quatro colunas, telhado azul, brasão com sol, morro e mar, torre, canteiros |
| Farmacinha | Telhado redondo verde-água, cruz verde na placa, toldo verde e branco, vidrinhos coloridos |
| Floricultura | Telhado rosa, porta roxa, flor na placa, toldo rosa, baldes de flores na calçada, trepadeiras |
| Hortifruti | Fachada alta e recortada laranja, telhado verde, maçã na placa, toldo laranja, caixotes de frutas |
| Barraca de pesca | Toldo de lona, gelo com peixes, polvo, caranguejo no balde, balança, iscas, rede, boias e varas |
| Barraca de lanches | Toldo de lona, chapa, sanduíche em camadas, suqueira de vidro, casquinhas, lousa só com desenhos, luzinhas |
| Chalé azul | Telhado azul bem inclinado, vigas de madeira, porta amarela |
| Chalé mostarda | Telhado mostarda, tábuas verde-claras, porta coral, janelinha saindo do telhado |
| Chalé cogumelo | Casinha gorducha, chapéu roxo de bolinhas claras, porta verde |
| Portal | Arco redondo de pedra rosada sobre dois degraus, aro dourado, sinais turquesa e um redemoinho de luz laranja |
| Chafariz | Pedra clara, com água caindo |
| Celeiro | Seção 10 |

## 12. Construções por dentro
Todas atendem **dia e noite, sem fechar**. O dono fica atrás do balcão. As barracas atendem ao ar livre, pela frente.

| Sala | Tamanho | O que tem |
| --- | --- | --- |
| Farmacinha | 6 x 5 m | Xadrez branco e menta, azulejo, balcão, três estantes de vidrinhos, balança, cadeiras de espera, relógio, ervas penduradas |
| Floricultura | 6 x 5 m | Tábuas claras, papel de flores, balcão, treliças de rosas, expositores de baldes, tapete |
| Hortifruti | 6 x 5 m | Ladrilho de barro com flor, papel de frutas, balcão, estantes, duas bancas de feira, barris, lousa |
| Prefeitura | 7,2 x 5,6 m | Tábuas escuras, papel dourado, mesa com o livro da coleção, poltrona alta, duas bandeiras, brasão, duas vitrines, estantes, cadeiras, tapete longo |

| Sala | Ação | Frases (sorteadas) |
| --- | --- | --- |
| Farmacinha | Subir na balança | A balança marcou: exatamente uma pessoa.<br>A balança piscou e disse que você está ótimo.<br>Deu o peso de sete melancias. Melhor não contar ao Chico. |
| Farmacinha | Olhar a estante | "Chás para tudo, menos para pressa."<br>Um manual de curativos com desenhos de patinhas.<br>Tudo em ordem alfabética. Até os clipes. |
| Floricultura | Cheirar as flores | Cheirinho de manhã de domingo.<br>Uma abelha saiu daqui muito satisfeita.<br>Atchim! Valeu a pena. |
| Floricultura | Cheirar as flores | Esta tem cheiro de chuva. Boa chuva.<br>A plaquinha diz: "fale baixo, estão desabrochando".<br>Você elogiou uma flor. Ela ficou mais rosa. |
| Hortifruti | Olhar as frutas | As maçãs foram lustradas uma por uma.<br>Tem um bilhete: "aperte com carinho".<br>As uvas estão mais bem penteadas que você. |
| Hortifruti | Olhar as frutas | Cheiro de laranja recém-descascada.<br>Uma pera com formato de lâmpada. Ou o contrário.<br>As bananas estão em reunião. Melhor não interromper. |
| Prefeitura | Ver a coleção | abre a coleção |
| Prefeitura | Ver a coleção | abre a coleção |
| Prefeitura | Olhar os livros | "Atas da ilha, volume 1: discussão sobre o lanche."<br>"Atas da ilha, volume 2: ainda o lanche."<br>Um mapa antigo, com um X e a palavra "bolinhos". |
| Prefeitura | Olhar os livros | "Mil e um discursos curtos". Tem oitocentas páginas.<br>"Etiqueta para capivaras". Muito grifado.<br>Um álbum com fotos de todos os vizinhos sorrindo. |

Os quatro chalés não têm interior.

## 13. Sua casa
Uma sala de 6 x 5 m, aberta para a câmera. O céu nas três janelas muda com a hora e o sol entra pelo chão.

| Móvel | O que faz |
| --- | --- |
| Cama | Dorme até as 7h: "Bom dia! Você dormiu feito pedra." |
| TV | 4 canais desenhados: previsão do tempo, peixes, música e novela |
| Sofá e duas cadeiras | Sentar |
| Rádio (na mesa) | Liga e desliga uma musiquinha |
| Luminária | Acende sozinha à noite; dá para mudar |
| Guarda-roupa | Troca o visual |
| Fogão, geladeira, estante | Uma frase engraçada, sorteada entre três |

**Editar casa:** 14 móveis de chão se movem e giram de 90 em 90 graus: guarda-roupa, TV com rack, sofá, fogão, geladeira, estante, cama, mesa com rádio, duas cadeiras, dois vasos, tapete e luminária. Encaixe de 10 cm; contorno verde ou vermelho. Regras: não sobrepor, entrada livre, e sempre dar para chegar à cama e ao guarda-roupa. "Restaurar" volta ao começo. Quadros, janelas e capacho são fixos. **Não existe** comprar móvel novo.

## 14. Edição da ilha inteira
Abre só pela **plaquinha** ao lado da casa. A câmera sobe até a ilha toda caber na tela; relógio, gente e bichos param e somem. Na primeira vez, um aviso explica.

| Botão | O que faz |
| --- | --- |
| Mover | Toca em qualquer coisa, inclusive casas, leva, gira e confirma |
| Passear | Arrasta a vista |
| Terra, Praia, Água | Pinta terra com grama, pinta areia, ou tira a terra |
| Subir, Descer | Um degrau por passada |
| Piso | Os 20 da lista |
| Ponte, Sem ponte | Faz sobre a água; desfaz |
| Desfazer, Desfazer tudo | Até 40 passos; o segundo volta ao que era ao entrar |
| Pronto | Sai |

- **Só move; nunca cria nem apaga objeto.** Pincel de 1 ou de 3 x 3 blocos.
- Quem perde o lugar vai para a **bandeja** e **não se sai com ela cheia**. Construção nunca vai para a bandeja: só troca de lugar.
- Construção aplaina o chão embaixo e na porta. Não cabe na água, em cima de outra, fora do mapa nem na frente de outra porta. O cantinho dos vizinhos ao lado dela anda junto.
- Cores: verde cabe, amarelo é a calçada da porta, laranja vai para a bandeja, vermelho não pode.
- Ao sair, avisa se da plaquinha não se chega a pé a alguma porta. A pessoa escolhe arrumar ou sair assim.
- Mexer aqui não paga objetivo de terreno. Fechar o jogo no meio não perde nada.
- Computador: arrastar, botão direito para passear, roda no ponto do mouse, Q e E, R, Enter, Esc, Ctrl+Z, + e -. Toque: um dedo pega ou pinta; dois arrastam, aproximam e giram.

## 15. Tempo, estações e clima
- **1 hora do jogo = 30 s; 1 dia = 12 minutos.** O jogo começa no dia 1, às 8h. O relógio corre também dentro das casas, no deserto e com janelas abertas. Para no menu, na edição da ilha e com a aba do navegador escondida.
- **Dormir** leva às próximas 7h. De dia ou à noite, vira o dia; depois da meia-noite, continua no mesmo.
- **Virar o dia:** plantas crescem, frutas voltam, conchas completam, presentes e a primeira conversa valem de novo, o baú e o Tatuzão do deserto se renovam.
- **Luzes** (postes, janelas) acendem das 18h às 6h. A noite é azulada, nunca preta.

| Estação | Dias | Chuva | Ameno (nublado) | O que muda na tela |
| --- | --- | --- | --- | --- |
| Primavera | 1 a 5 | 24% | 26% | Verde fresco, pétalas no vento |
| Verão | 6 a 10 | 14% | 14% | Luz dourada |
| Outono | 11 a 15 | 24% | 36% | Copas laranja e vermelhas, folhas caindo |
| Inverno | 16 a 20 | 34%, como **neve** | 36% | Chão, copas e telhados com neve; sons mais quietos |

Depois do dia 20, recomeça a primavera. O clima pode mudar a cada 6 horas do jogo. O primeiro dia é sempre de sol. Na chuva há respingos, poças e chão molhado, os vizinhos apertam o passo e não sentam nem regam. As estações mudam cores e falas, **não mudam** peixes, bichos nem o que cresce.

**Painel de testes** (botão à direita): muda na hora o período (Manhã 7h, Dia 12h, Tarde 17h30, Noite 21h), a hora, o clima e a estação. Pular a hora não conta para objetivos e não faz planta crescer.

## 16. Portal, Deserto Dourado e combate
**O que o criador disse:** "Quero mobs bem simplesinhos, bem infantis. Quero que esse jogo seja calmo. O foco principal é na cidade; isso seria apenas um complemento para ajudar na cidade." Depois: "Eu criei o portal, mas eu não gostei tanto". O destino dele está na [parte 3](07-em-aberto.md).

- O arco ao lado da praça leva a uma área de 46 x 38 m, com dia e noite: trilha, dunas, tenda, oásis com palmeiras, ossada, ruínas com baú e a clareira do Tatuzão. **Dá para atravessar tudo sem lutar.**
- Entra-se com espada de madeira e escudo redondo de folha, que só existem ali, e **4 corações**.
- **Bater** (Espaço, clique ou botão): golpe em arco de 1,15 m; segurar repete. **Defender** (segurar F, K, botão direito ou botão): de frente não perde nada; no instante certo, deixa o monstrinho tonto.
- Cada golpe levado tira **meio coração**, com 1 s de proteção depois. Sem corações, o jogador senta tonto e acorda em frente ao portal: "Que sono! Você acordou na vila, com tudo o que tinha." **Não perde nada.**
- Curar: beber no oásis enche tudo; fruta devolve 1 coração, lanche 2; corações caem às vezes.

| Monstrinho | Aparência | Jeito | Presente |
| --- | --- | --- | --- |
| **Espinhudo** (3) | Cacto verde gordinho, flor rosa na cabeça, botinhas laranja | Dança ou passeia; pula na direção de quem chega | Flor de cacto (75%) |
| **Cascudo** (2) | Besouro dourado de pintas claras | Um dorme, outro passeia; avisa e rola em linha reta. O casco protege; defendido ou batendo na parede, vira de barriga | Casca dourada (80%) |
| **Sopro** (2) | Redemoinho cor de pêssego com topete de chantili | Corre atrás de borboleta; some, reaparece e sopra bolinha de areia, que o escudo ou a espada devolve | Areia estelar (80%) |
| **Tatuzão** | Tatu enorme com casco de pedra e musgo florido, folha na cabeça | Dorme abraçado a uma flor. Acordado, fica de mau humor: pisa e rola devagar, com aviso longo | Âmbar, 16 moedas e um coração, 1 vez por dia |

- A cada visita há de 5 a 7 pequenos. Só ligam para quem chega a menos de 3,4 m, **um por vez**, avisam por cerca de 1 s e desistem logo. Dois golpes vencem cada um.
- Vencido, o bichinho fica tonto com estrelinhas, dá o presente, acena e mergulha na areia. Sem presente, solta 8 moedas.
- O Tatuzão fica de bom humor com 5 golpes ou 3 defesas certas.
- 11 vasos por visita podem ter coração ou 2 moedas. O **baú** dá 1 Âmbar e 12 moedas por dia. A tenda, a ossada, uma coluna e os arcos têm frases curtas.
- Com janela aberta, tudo espera.
