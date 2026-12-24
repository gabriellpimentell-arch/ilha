# Ilha: tudo o que existe no jogo (versão 0.6)

> **Aviso:** daqui para baixo o texto descreve a versão 0.6. O que mudou depois está em `HISTORICO.md` (0.7 e 0.8), `docs/contrato-0.7.md` e `docs/contrato-0.8.md`.

Este documento descreve o jogo como ele está hoje. As tabelas de itens, preços, horários, objetivos, falas, mapa e modelos foram tiradas direto dos arquivos do jogo. No fim há anexos com o mapa completo e todas as conversas.

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Como abrir e jogar](#2-como-abrir-e-jogar)
3. [Controles](#3-controles)
4. [Tela, janelas e avisos](#4-tela-janelas-e-avisos)
5. [A ilha e seus lugares](#5-a-ilha-e-seus-lugares)
6. [Tempo, luz e céu](#6-tempo-luz-e-céu)
7. [Terreno e pisos](#7-terreno-e-pisos)
8. [Ferramentas e ações](#8-ferramentas-e-ações)
9. [Plantas e vegetação](#9-plantas-e-vegetação)
10. [Bichos](#10-bichos)
11. [Pesca](#11-pesca)
12. [Coleção e prêmios](#12-coleção-e-prêmios)
13. [Itens e efeitos](#13-itens-e-efeitos)
14. [Lojas e dinheiro](#14-lojas-e-dinheiro)
15. [Prédios por fora](#15-prédios-por-fora)
16. [Prédios por dentro](#16-prédios-por-dentro)
17. [Sua casa](#17-sua-casa)
18. [Guarda-roupa](#18-guarda-roupa)
19. [Os nove vizinhos](#19-os-nove-vizinhos)
20. [Conversas, amizade e presentes](#20-conversas-amizade-e-presentes)
21. [Objetivos](#21-objetivos)
22. [Personagem, movimento e animações](#22-personagem-movimento-e-animações)
23. [Rostos e expressões](#23-rostos-e-expressões)
24. [Câmera](#24-câmera)
25. [Sons e música](#25-sons-e-música)
26. [Salvamento](#26-salvamento)
27. [Como o jogo é feito](#27-como-o-jogo-é-feito)
28. [Peso e desempenho](#28-peso-e-desempenho)
29. [Testes](#29-testes)
30. [História das versões](#30-história-das-versões)
31. [O que falta conferir e o que não existe](#31-o-que-falta-conferir-e-o-que-não-existe)
- [Anexo A: mapa inicial](#anexo-a-mapa-inicial)
- [Anexo B: tamanho dos modelos](#anexo-b-tamanho-dos-modelos)
- [Anexo C: todas as conversas](#anexo-c-todas-as-conversas)

---

## 1. Visão geral

**Ilha** é um jogo casual de vida numa ilha pequena. Você mora numa casinha, conversa com vizinhos bichinhos, planta, pesca, coleciona bichos, molda o terreno e decora a casa. Não há como perder: nada morre, nada estraga e nenhum objetivo tem prazo.

- **Gênero:** vida tranquila, inspirado no estilo de Animal Crossing, com arte, nomes e textos originais.
- **Visual:** 3D em estilo cartoon chibi (cabeça grande, corpo pequeno), formas arredondadas, cores quentes e o mundo levemente curvado no horizonte.
- **Plataforma:** navegador, no computador ou no celular, num único arquivo que abre sem internet.
- **Idioma:** português do Brasil.
- **Situação:** protótipo, versão 0.6.

### O jogo em números

| O que | Quantidade |
| --- | --- |
| Tamanho do mapa | 48 x 48 células de 1 m |
| Vizinhos | 9 |
| Prédios | 11, mais o chafariz |
| Interiores | 5 (sua casa, três lojas e a prefeitura) |
| Lojas | 6 |
| Itens | 52 |
| Bichos | 12 espécies |
| Peixes | 8 espécies |
| Plantas para semear | 1 árvore e 6 flores |
| Pisos | 12 |
| Objetivos | 20 |
| Conversas | 234, com 274 falas |
| Modelos de olhos, cabelo, blusa e calça | 8, 11, 8 e 6 |

### Como é um dia típico

1. Você acorda às 7h, com as plantas regadas já crescidas.
2. Sacode árvores, junta conchas e colhe flores.
3. Vai à vila, vende os achados e compra sementes, lanches ou enfeites.
4. Conversa com os vizinhos e entrega um presente.
5. Pesca, caça bichinhos e leva a coleção ao prefeito.
6. Molda o terreno, planta, rega e arruma a casa.
7. À noite as luzes acendem, os vagalumes aparecem e surgem peixes diferentes. Depois é só dormir.

---

## 2. Como abrir e jogar

- **Abrir:** dois cliques em `dist/index.html`. Tudo está dentro dele: código, modelos, sons e textos.
- **Tamanho:** 14,0 MB.
- **Primeira tela:** aparece "Arrumando a ilha..." enquanto carrega.
- **Início de uma partida nova:** dia 1, às 8h, com 30 moedas, 2x Semente de flor vermelha, 1x Semente de flor amarela, 1x Semente de árvore, 3x Isca. Na mão, nenhuma ferramenta. Você começa perto da porta da sua casa.
- **Se algo falhar ao abrir:** a tela de erro oferece "Tentar de novo" e "Apagar progresso e recomeçar".
- **Salvar:** automático, no próprio navegador (veja a [seção 26](#26-salvamento)).

---

## 3. Controles

### Teclado e mouse

| Tecla | O que faz |
| --- | --- |
| W A S D ou setas | Andar |
| Shift | Correr |
| E ou Enter | **Agir:** conversar, entrar, sacudir, colher, sentar, abrir balcão |
| Espaço | **Usar** a ferramenta ou o item da mão |
| 1 | Mão livre |
| 2 | Pá |
| 3 | Regador |
| 4 | Rede |
| 5 | Vara de pesca |
| Z, X, C | Com a pá: Subir, Abaixar, Piso |
| Q, R | Trocar o item da mão, ou o piso quando a pá está em Piso |
| I | Mochila |
| O | Objetivos |
| B | Coleção |
| H ou Esc | Ajuda (Esc também fecha janelas) |
| M | Ligar ou desligar o som |
| Roda do mouse | Aproximar ou afastar |

Segurar Espaço repete a ação com a pá e com o regador.

**Dentro das janelas:** setas escolhem, E, Enter ou Espaço confirmam e Esc fecha. Tudo pode ser feito sem mouse. Na mochila, dois cliques num item usam o item na hora.

**No editor da casa:** Q e E escolhem o móvel, setas movem 10 cm, R gira e Esc termina. Também dá para arrastar com o mouse.

### Celular e tablet

- **Direcional** na tela: arrastar anda; levar até a borda corre.
- Botões **Agir** e **Usar**.
- Botão **Ferramentas**, que abre a escolha de ferramenta.
- **Dois dedos** aproximam e afastam.
- Funciona em pé e deitado. No guarda-roupa, a janela fica embaixo com o aparelho em pé.
- As dicas dos objetivos escondem as teclas quando a tela é de toque.
- A janela para puxar o peixe é maior no toque (1,2 s em vez de 0,9 s).

---

## 4. Tela, janelas e avisos

### O que fica sempre à vista

- **Relógio** com sol ou lua, número do dia e moedas.
- **Objetivo atual** numa faixa curta.
- **Botões:** Mochila, Coleção, Som e Ajuda.
- **Dica de ação:** um "E" com o texto do que dá para fazer ali ("Sacudir", "Entrar", "Conversar").
- **Avisos** curtos, que somem em 2,8 s ("+1 concha", "Já está regada.").
- **Ferramenta atual** numa aba. A barra de Subir, Abaixar e Piso aparece só com a pá na mão, e as 12 amostras de piso, só em Piso.
- **"Na mão":** mostra a semente, o enfeite ou outro item segurado, com o botão Guardar.
- **Contorno** na célula à frente: claro quando a ação é possível, vermelho e com tremida quando não é, junto com o motivo.

### Janelas

| Janela | O que tem |
| --- | --- |
| **Mochila** | Itens em blocos com desenho e quantidade, 6 por linha e no mínimo 24 espaços à vista. Mostra a descrição e o botão certo para cada item (comer, segurar, soltar). |
| **Loja** | Comprar 1 ou 5, vender 1 ou todos e "Vender achados", que vende tudo menos sementes, enfeites, remédios, iscas e buquês. Abre com "Fechar" marcado, para ninguém vender sem querer. |
| **Coleção** | Abas Peixes, Bichos e Prêmios. O que falta aparece como silhueta "???" com uma pista de onde procurar. |
| **Guarda-roupa** | Olhos, Cabelo, Blusa e Calça, cada um com modelos e cores. O personagem muda na hora. |
| **Objetivos** | A lista completa, com o que já foi feito, dicas e prêmios. |
| **Ajuda** | Controles, "Ver objetivos", "Voltar para casa" (se você ficar preso) e "Recomeçar do zero", que pede confirmação. |

### Conversas na tela

O nome do vizinho e o texto aparecem numa caixa. As letras surgem uma a uma (0,035 s cada), com pausas na pontuação e um murmúrio na voz de cada vizinho. Agir completa a fala e, depois, passa para a próxima. Quando há escolhas, setas ou toque selecionam a resposta.

---

## 5. A ilha e seus lugares

O mapa tem 48 x 48 células de 1 metro. No começo, 1.199 células são terra e 1.105 são água, e você pode mudar quase todas. O norte fica no alto da tela e a câmera olha sempre do sul.

| Região | Onde | O que tem |
| --- | --- | --- |
| **Bosque** | Noroeste | Pinheiros, arbustos, chão de mata, uma parte alta e a casa da Dra. Olívia |
| **Lago** | Norte | Água doce com um deque; patos, sapo, libélula e peixes próprios |
| **Campo florido** | Nordeste | Muitas flores e um morrinho; bom para borboletas e abelha |
| **Ilha antiga** | Oeste | Sua casa, o jardim, a pracinha e o mirante no alto |
| **Vila** | Centro e leste | Prefeitura ao norte, chafariz no meio da praça, lojas e barracas em volta |
| **Bairro** | Sul | Três chalés de vizinhos, floridos e com grama dourada |
| **Praias** | Beiradas | Conchas e caranguejos. A maior fica abaixo da sua casa |
| **Píer e ilhota** | Sudoeste | Um deque comprido que sai da praia e chega a uma ilhota de areia |

O caminho da pracinha leva à estrada que corta o mapa de norte a sul e entra na praça da vila, na linha do chafariz. Os becos dos lados da prefeitura vão ao lago e ao campo florido, e a avenida desce até a praia do sul.

### Prédios no mapa

| Prédio | Posição | Tamanho em células |
| --- | --- | --- |
| Sua casa | 8, 13 | 5 x 4 |
| Prefeitura | 30, 9 | 7 x 5 |
| Chafariz | 32, 18 | 3 x 3 |
| Farmacinha | 23, 10 | 5 x 4 |
| Floricultura | 39, 10 | 5 x 4 |
| Hortifruti | 22, 22 | 5 x 4 |
| Barraca de lanches | 40, 17 | 3 x 2 |
| Barraca de pesca | 40, 22 | 3 x 2 |
| Casa de vizinho (azul) | 23, 29 | 4 x 4 |
| Casa de vizinho (mostarda) | 28, 28 | 4 x 4 |
| Casa de vizinho (cogumelo) | 37, 29 | 4 x 4 |
| Casa de vizinho (azul) | 14, 5 | 4 x 4 |

A posição é a do canto noroeste, em células (coluna, linha).

### Objetos espalhados no começo

| Objeto | Quantos |
| --- | --- |
| Arbusto | 14 |
| Poste de luz | 13 |
| Árvore | 11 |
| Pedra | 9 |
| Vaso de flores | 9 |
| Concha | 8 |
| Flor branca | 8 |
| Flor roxa | 8 |
| Pinheiro | 8 |
| Banco | 7 |
| Flor rosa | 7 |
| Flor vermelha | 6 |
| Flor amarela | 6 |
| Cerca branca | 6 |
| Palmeira | 6 |
| Flor azul | 5 |
| Placa de madeira | 4 |
| Cerca | 3 |
| Barril | 3 |
| Caixote | 3 |
| Guarda-sol | 3 |
| Caixa de correio | 1 |
| Caixa de vendas (lojinha) | 1 |
| Muda de árvore | 1 |

### Pontos de encontro usados pelos vizinhos

| Ponto | Coluna, linha |
| --- | --- |
| Praia de casa | 10, 26 |
| Jardim | 7, 20 |
| Pracinha | 11, 21 |
| Mirante | 16, 14 |
| Cantinho de Pipoca | 6, 16 |
| Cantinho de Tobias | 18, 18 |
| Praça da vila | 31, 21 |
| Frente da prefeitura | 34, 14 |
| Frente da farmacinha | 26, 14 |
| Frente da floricultura | 42, 14 |
| Frente do hortifruti | 25, 26 |
| Barraca de pesca | 42, 24 |
| Barraca de lanches | 42, 19 |
| Píer | 12, 32 |
| Bosque | 12, 8 |
| Lago | 28, 5 |
| Frente do chalé de Prefeito Barnabé | 32, 33 |
| Cantinho de Nino | 12, 26 |
| Frente do chalé de Dra. Olívia | 17, 9 |
| Cantinho de Flora | 39, 8 |
| Cantinho de Chico | 29, 24 |
| Frente do chalé de Tião | 39, 34 |
| Frente do chalé de Mel | 26, 34 |

---

## 6. Tempo, luz e céu

| Medida | Valor |
| --- | --- |
| 1 hora do jogo | 30 segundos reais |
| 1 dia do jogo | 12 minutos reais |
| Noite | das 18h às 6h |
| Virada do dia | meia-noite |

- **Céu:** clareia por volta das 5h às 6h, fica diurno das 8h às 16h, entardece perto das 18h e fecha em noite perto das 19h30.
- **Sol e lua:** o sol vai de leste a oeste, com sombras que giram junto. À noite, a luz é azulada, de lua.
- **Nuvens:** oito, passeando devagar. Uma névoa clara esconde o que está longe.
- **Luzes:** postes, janelas e luminárias acendem sozinhos à noite e clareiam o chão e a grama em volta.
- **Dormir:** leva às próximas 7h. Se você dormir depois da meia-noite, acorda no mesmo dia.
- **Pausa:** o jogo para quando a aba do navegador fica escondida.

Não há chuva, vento forte nem estações do ano.

---

## 7. Terreno e pisos

### Níveis

| Nível | O que é |
| --- | --- |
| 0 | Água |
| 1 | Chão comum |
| 2 e 3 | Morros |

Cada nível tem meio metro. O personagem sobe e desce um nível com um pulinho automático. Diferença de dois níveis ou mais bloqueia.

### O que dá para fazer

- **Subir:** aumenta um nível, até 3. Subir a água cria uma praia de areia, e é assim que a ilha cresce.
- **Abaixar:** diminui um nível, até virar água. Dá para abrir lagos e canais.
- **Piso:** troca o chão por um dos 12 modelos.

Tudo é grátis e sem limite de uso. O bloco nasce com um pulinho de 0,25 s e partículas, e as quinas do terreno são arredondadas.

### Onde não dá, e o que o jogo responde

| Situação | Aviso |
| --- | --- |
| Borda do mapa | "O mar é fundo demais aqui." |
| Célula com objeto | "Tem algo em cima." |
| Célula com você ou um vizinho | "Tem alguém aqui." |
| Já está no nível 3 | "Já está bem alto." |
| Já é água | "Aqui já é água." |
| Piso na água | "Não dá para pôr piso na água." |
| Mesmo piso | "Já é esse piso." |
| Sua casa ou outro prédio | "A casa está aqui." ou "Tem uma construção aqui." |
| As três células em frente às portas | "A frente da porta fica livre." |

### Os 12 pisos

| Piso | Cores | Dá para plantar | Células no começo |
| --- | --- | --- | --- |
| Grama | `#8fcf5f` `#74b84e` | Sim | 203 |
| Areia | `#f2dfae` `#e8d19b` | Não | 189 |
| Terra batida | `#d9b98a` `#cba877` | Não | 171 |
| Grama clara | `#b7e07a` `#9fd165` | Sim | 192 |
| Grama da mata | `#5fa850` `#4b9145` | Sim | 82 |
| Grama florida | `#94d468` `#7cc258` | Sim | 57 |
| Grama dourada | `#dccb6a` `#c9b457` | Sim | 38 |
| Pedra | `#c3c1bb` `#a9a7a3` | Não | 132 |
| Tijolinho | `#d98a6a` `#c47457` | Não | 29 |
| Deque de madeira | `#d8a56c` `#c08e58` | Não | 30 |
| Lajota clara | `#f4e7cf` `#cfe0dc` | Não | 68 |
| Terra fofa | `#a5764c` `#8d623e` | Não | 8 |

Os desenhos são feitos por código, sem imagens: ondinhas na areia, pedrinhas na terra batida, faixas de cortador na grama clara, pedras irregulares, tijolos desencontrados, tábuas no deque, lajotas em xadrez e sulcos na terra fofa.

---

## 8. Ferramentas e ações

### Ferramentas (Usar, na célula à frente)

| Ferramenta | O que faz |
| --- | --- |
| **Mão** | Guarda enfeites (cercas, poste, banco, vaso, guarda-sol) e arranca plantas, arbustos e pedras. Planta e árvore devolvem a semente, e a árvore adulta ainda solta as frutas. |
| **Pá** | Sobe, abaixa ou troca o piso. |
| **Regador** | Rega árvores e flores que ainda não foram regadas. |
| **Rede** | Pega bichos num raio de 1,1 m, à frente. |
| **Vara** | Lança a linha na água à frente. |

As ferramentas são suas desde o começo, não quebram e só funcionam ao ar livre. Com um item na mão, a ferramenta fica guardada e Usar planta ou coloca o item.

### Ações de perto (Agir)

| Perto de | O que acontece |
| --- | --- |
| Vizinho | Conversar |
| Porta da casa, das lojas ou da prefeitura | Entrar |
| Chalé de vizinho | Bater: "Toc, toc! Ninguém atendeu. Deve estar passeando." |
| Balcão ou barraca | Falar com o dono ou se servir |
| Árvore adulta | Sacudir e pegar as frutas |
| Flor aberta | Colher |
| Concha | Pegar |
| Cerca | Guardar |
| Banco | Sentar |
| Caixa de vendas | Abrir a lojinha |
| Caixa de correio | Ver os objetivos |

### Mochila nas costas

O personagem usa uma mochila com alças. Tudo que é coletado voa por cima do ombro, a tampa abre e o item entra. Isso leva cerca de 1 segundo e não interrompe a caminhada.

---

## 9. Plantas e vegetação

### Regras

- Plantas só nascem nos cinco pisos de grama.
- **Árvore:** broto, muda e adulta. Precisa de duas regas em dias diferentes.
- **Flor:** broto e flor aberta. Precisa de uma rega.
- Quem foi regado cresce na virada do dia. Sem água, a planta só espera.
- A árvore adulta tem até 3 maçãs, repostas todo dia.
- Colher uma flor rende 1 flor e, em metade das vezes, também a semente.
- O **adubo** faz a planta crescer um estágio na hora.
- **Conchas:** até 8 na areia, a no máximo duas células do mar. Surge uma nova a cada 3 horas do jogo, e as que faltam voltam no dia seguinte.

### Plantas do jogo

| Planta | Como é |
| --- | --- |
| Árvore redonda | Copa larga e cheia, com galhos aparentes e maçãs penduradas |
| Árvore alta | Três nuvens de folhas empilhadas, num verde mais frio |
| Muda e broto | Arvorezinha fina; folhinhas num montinho de terra |
| Pinheiro | Galhos em camadas, comum no bosque |
| Palmeira | Tronco inclinado e folhas longas, nas praias |
| Arbusto florido | Folhas miúdas com florzinhas rosadas |
| Hortênsia | Folhas largas e cachos redondos azuis e lilases |
| Flor vermelha | Tulipas |
| Flor amarela | Girassoizinhos |
| Flor azul | Nemófilas |
| Flor rosa | Cosmos |
| Flor branca | Margaridas |
| Flor roxa | Lavandas |
| Vaso de flores | Enfeite que não precisa de água |

Cada folha e cada pétala é uma peça modelada. O desenho da árvore e do arbusto, o tom, o tamanho e o giro variam de célula para célula, então duas plantas quase nunca são iguais. As folhas balançam com o vento.

### Gramado em 3D

- Cada célula de grama tem dezenas de tufos de verdade.
- A altura muda com o tipo: baixinha na grama clara, alta na mata e mais ainda na dourada.
- O vento passa em rajadas, e a grama se abre onde alguém pisa.
- Há florzinhas, samambaias e cogumelos só de enfeite.
- Em celulares o gramado começa com 70% dos tufos e diminui sozinho se o aparelho ficar lento.

### Pedras

Três desenhos de rocha talhada, com musgo de folhinhas. O jogo escolhe um para cada lugar.

---

## 10. Bichos

São 12 espécies, pegas com a rede.

| Bicho | Quantos na ilha | Onde vive | Quando | Venda |
| --- | --- | --- | --- | --- |
| Pato | 2 | Lago | Sempre | 30 |
| Borboleta | 2 | Perto de flores | De dia | 14 |
| Borboleta azul | 1 | Perto de flores | De dia | 40 |
| Caranguejo | 2 | Areia | Sempre | 20 |
| Passarinho | 2 | Qualquer lugar em terra | De dia | 34 |
| Joaninha | 1 | Perto de flores | De dia | 16 |
| Libélula | 1 | Sobre o lago | Sempre | 26 |
| Besouro | 1 | Bosque | Sempre | 36 |
| Vagalume | 5 | Beira do lago e bosque | À noite | 30 |
| Sapo | 1 | Beira do lago | Sempre | 24 |
| Caracol | 1 | Bosque | Sempre | 14 |
| Abelha | 1 | Perto de flores | De dia | 22 |

### Como se comportam

- **Fuga:** eles notam você a 0,85 m se estiver parado ou devagar, 1,35 m andando e 1,9 m correndo. Com o chá calmante, não fogem.
- **Cada um do seu jeito:** o pato nada e voa se for incomodado, o caranguejo anda de lado, o sapo pula, o caracol só recolhe a cabeça, a joaninha voa para outra flor e o passarinho vai embora voando.
- **Vagalumes** brilham à noite.
- **Pegou:** o bicho some num "puf", entra na mochila e outro da espécie aparece em outro lugar de 1 a 2 minutos depois.
- **Errou:** "Quase! Chegue mais perto.", "Escapou! Tente devagarinho." ou "Só vento na rede. Tente de novo!"
- **Soltar:** usar um bicho da mochila, ao ar livre, devolve ele à ilha.
- Os bichos respeitam o terreno que você muda: se o lago deles sumir, eles procuram outro.

---

## 11. Pesca

### Passo a passo

1. Pegue a vara, vire para a água (de 1 a 3,4 m) e use.
2. A boia cai na água e um peixe chega em 0,4 a 3,4 s.
3. Pode haver até duas beliscadas falsas. Espere.
4. Quando a boia afundar e aparecer "!", puxe: são 0,9 s (1,2 s no toque).
5. O personagem recolhe a linha, mostra o peixe e guarda na mochila.

Puxar antes da hora dá "Cedo demais! Espere a boia afundar.". Puxar tarde dá "Escapou por pouco! Tente de novo.". Andar cancela a pesca.

### O que ajuda

- **Isca:** gasta uma por lançamento, sozinha. O peixe vem mais rápido (espera x 0,6) e os raros aparecem mais.
- **Tônico da sorte:** a espera cai para x 0,4 e os raros também aparecem mais.
- **Bota velha:** vem em 7% das vezes, ou metade disso com isca.

### Os 8 peixes

| Peixe | Onde | Horário | Raridade | Venda |
| --- | --- | --- | --- | --- |
| Sardinha | Mar | Qualquer hora | 0,05 | 15 |
| Tilápia | Lago | Qualquer hora | 0,05 | 16 |
| Peixe-palhaço | Mar | 6h às 18h | 0,4 | 32 |
| Baiacu | Mar | Qualquer hora | 0,35 | 28 |
| Dourado | Lago | 5h às 19h | 0,65 | 60 |
| Polvo | Mar | 16h às 6h | 0,55 | 48 |
| Peixe-lua | Mar e lago | 19h às 5h | 0,75 | 90 |
| Tubarãozinho | Mar | 17h às 9h | 0,92 | 160 |

"Raridade" vai de 0 (comum) a 1 (raríssimo). Qualquer água fechada, sem ligação com a borda do mapa, conta como lago, inclusive as que você cavar.

---

## 12. Coleção e prêmios

- São 20 espécies: 12 bichos e 8 peixes. A bota não conta.
- Cada espécie nova dá o aviso "Novo na coleção".
- Os prêmios são entregues pelo Prefeito Barnabé, na prefeitura. O aviso "O prefeito tem um prêmio para você!" aparece na hora certa.
- Vender ou soltar um bicho não apaga o registro da coleção.

| Espécies | Prêmio |
| --- | --- |
| 3 | 80 moedas, 5x Isca |
| 6 | 150 moedas, 1x Chá calmante, 1x Tônico da sorte |
| 10 | 250 moedas, 1x Guarda-sol, 2x Vaso de flores |
| 15 | 400 moedas, 2x Poste de luz, 2x Buquê |
| 20 | 1000 moedas, 3x Semente de árvore, 2x Banco, 8x Cerca branca |

---

## 13. Itens e efeitos

São 52 itens. "Venda" é quanto você recebe e "Compra" é quanto paga.

### Frutas

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Maçã | 8 | 18 | Hortifruti | correr, 60 min | Vermelhinha e crocante. Dá um gás na corrida. |
| Laranja | 8 | 20 | Hortifruti | correr, 60 min | Docinha e cheia de suco. |
| Pera | 8 | 20 | Hortifruti | correr, 60 min | Macia e perfumada. |
| Uva | 9 | 22 | Hortifruti | correr, 60 min | Um cacho inteirinho só para você. |
| Banana | 7 | 18 | Hortifruti | correr, 60 min | Energia que já vem embalada. |
| Melancia | 12 | 30 | Hortifruti | correr, 60 min | Refrescante e enorme. Cuidado com as sementes! |
| Morango | 10 | 24 | Hortifruti | correr, 60 min | Pequeno, vermelho e muito querido. |

### Lanches

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Suco | 9 | 22 | Barraca de lanches | correr, 90 min | Geladinho, feito na hora. Dá pique para correr. |
| Sanduíche | 12 | 30 | Barraca de lanches | correr, 150 min | Caprichado! Sustenta uma boa caminhada. |
| Sorvete | 10 | 26 | Barraca de lanches | correr, 120 min | Tome logo, antes que derreta. |

### Remédios

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Vitamina | 10 | 32 | Farmacinha | correr, 180 min | Você corre mais rápido por 3 horas. |
| Chá calmante | 10 | 32 | Farmacinha | calma, 180 min | Os bichinhos não fogem de você por 3 horas. |
| Tônico da sorte | 10 | 32 | Farmacinha | sorte, 180 min | Os peixes mordem logo por 3 horas. |
| Adubo | 8 | 25 | Farmacinha | cresce na hora | A planta à sua frente cresce na hora. |

### Achados e presentes

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Concha | 12 | não se compra | - | - | Encoste no ouvido: dá para escutar o mar. |
| Flor | 10 | 24 | Floricultura | - | Colhida com carinho. |
| Bota velha | 2 | não se compra | - | - | Só tem uma. Cadê o outro pé? |
| Buquê | 20 | 60 | Floricultura | - | Um presente que todo vizinho adora. |

### Sementes

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Semente de árvore | 10 | 100 | Lojinha, Floricultura | - | Regue por 2 dias e ela dá maçãs para sempre. |
| Semente de flor vermelha | 4 | 40 | Lojinha, Floricultura | - | Um pontinho de cor para o jardim. |
| Semente de flor amarela | 4 | 40 | Lojinha, Floricultura | - | Alegre como um dia de sol. |
| Semente de flor azul | 4 | 40 | Lojinha, Floricultura | - | Da cor do céu de manhã. |
| Semente de flor rosa | 4 | 40 | Floricultura | - | Delicada e cheia de charme. |
| Semente de flor branca | 4 | 40 | Floricultura | - | Clarinha como nuvem. |
| Semente de flor roxa | 4 | 40 | Floricultura | - | Misteriosa e elegante. |

### Enfeites

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Cerca | 6 | 24 | Lojinha | - | Separa o jardim com estilo. |
| Cerca branca | 7 | 28 | Lojinha | - | Pintadinha, para um jardim caprichado. |
| Poste de luz | 40 | 160 | Lojinha | - | Acende sozinho quando anoitece. |
| Banco | 30 | 120 | Lojinha | - | Sente e veja a vida passar. |
| Vaso de flores | 15 | 60 | Floricultura | - | Flores que não precisam de rega. |
| Guarda-sol | 35 | 140 | Lojinha | - | Sombra fresquinha para a praia. |

### Isca

| Item | Venda | Compra | Onde comprar | Efeito | Descrição no jogo |
| --- | --- | --- | --- | --- | --- |
| Isca | 1 | 4 | Barraca de pesca | - | Vai sozinha no anzol e atrai peixes melhores. |

### Peixes

| Item | Venda | Descrição no jogo |
| --- | --- | --- |
| Sardinha | 15 | Pequena, prateada e muito simpática. |
| Tilápia | 16 | A moradora mais tranquila do lago. |
| Peixe-palhaço | 32 | Listrado e brincalhão. |
| Baiacu | 28 | Ficou todo inchadinho de susto. |
| Dourado | 60 | Brilha como uma moeda no sol. |
| Polvo | 48 | Oito braços e muita vergonha. |
| Peixe-lua | 90 | Redondo e calmo. Só sai quando escurece. |
| Tubarãozinho | 160 | Parece bravo, mas só queria um abraço. |

### Bichos

| Item | Venda | Descrição no jogo |
| --- | --- | --- |
| Pato | 30 | Quá! Adora um laguinho. |
| Borboleta | 14 | Vive passeando de flor em flor. |
| Borboleta azul | 40 | Rara e brilhante como o céu. |
| Caranguejo | 20 | Só anda de lado. Cuidado com o dedo! |
| Passarinho | 34 | Canta logo cedo, sem despertador. |
| Joaninha | 16 | Dizem que dá sorte. Conte as pintinhas! |
| Libélula | 26 | Um helicóptero de brinquedo. |
| Besouro | 36 | Casca lustrosa e muita pose. |
| Vagalume | 30 | Uma lanterninha que só acende à noite. |
| Sapo | 24 | O cantor oficial do lago. |
| Caracol | 14 | Sem pressa nenhuma, e com a casa nas costas. |
| Abelha | 22 | Trabalhadora e fofinha. Zum! |

### Efeitos

| Efeito | De onde vem | O que faz |
| --- | --- | --- |
| **Correr** | Frutas, lanches e vitamina | Andar e correr ficam 25% mais rápidos |
| **Calma** | Chá calmante | Os bichos não fogem |
| **Sorte** | Tônico da sorte | Peixes mordem mais rápido e os raros aparecem mais |
| **Adubo** | Adubo | A planta à frente cresce um estágio na hora |

A duração está em minutos do jogo: 60 minutos equivalem a 30 segundos reais. Efeitos iguais se somam até 12 horas do jogo.

---

## 14. Lojas e dinheiro

Todas as lojas também compram o que você tem. Não existe imposto, dívida nem aluguel.

### Lojinha

| Item | Preço |
| --- | --- |
| Semente de flor vermelha | 40 |
| Semente de flor amarela | 40 |
| Semente de flor azul | 40 |
| Semente de árvore | 100 |
| Cerca | 24 |
| Cerca branca | 28 |
| Banco | 120 |
| Guarda-sol | 140 |
| Poste de luz | 160 |

### Farmacinha (Dra. Olívia)

| Item | Preço |
| --- | --- |
| Vitamina | 32 |
| Chá calmante | 32 |
| Tônico da sorte | 32 |
| Adubo | 25 |

### Floricultura (Flora)

| Item | Preço |
| --- | --- |
| Buquê | 60 |
| Flor | 24 |
| Vaso de flores | 60 |
| Semente de flor rosa | 40 |
| Semente de flor branca | 40 |
| Semente de flor roxa | 40 |
| Semente de flor vermelha | 40 |
| Semente de flor amarela | 40 |
| Semente de flor azul | 40 |
| Semente de árvore | 100 |

### Hortifruti (Chico)

| Item | Preço |
| --- | --- |
| Maçã | 18 |
| Laranja | 20 |
| Pera | 20 |
| Uva | 22 |
| Banana | 18 |
| Melancia | 30 |
| Morango | 24 |

### Barraca de pesca (Nino)

| Item | Preço |
| --- | --- |
| Isca | 4 |

### Barraca de lanches (Tião)

| Item | Preço |
| --- | --- |
| Suco | 22 |
| Sanduíche | 30 |
| Sorvete | 26 |

- **Lojinha:** é a caixa de vendas perto da sua casa, sempre aberta.
- **Atendimento:** os donos ficam no posto das 7h30 às 18h, e o prefeito das 7h às 19h. Falando com o dono, você escolhe entre "Ver a loja" (ou "Ver coleção") e "Conversar".
- **Fora do horário:** o balcão vira autoatendimento, com o aviso "Volto logo! Pode se servir e deixar as moedas no pote."
- **Revenda:** sempre dá prejuízo, para comprar e vender não virar truque.

### Quanto rende

| Atividade | Moedas por unidade |
| --- | --- |
| Maçã, flor ou concha | 8 a 12 |
| Bichos | 14 a 40 |
| Peixes | 15 a 160 |

### Cumprimento de cada dono

| Dono | Ao chegar no balcão |
| --- | --- |
| Prefeito Barnabé | Ora, ora, que honra! Veio mostrar a sua coleção? |
| Nino | Chegou quem faltava! Vai uma isca fresquinha? |
| Dra. Olívia | Olá. Em que posso ajudar hoje? |
| Flora | Oi, oi... Sente só esse perfume! |
| Chico | Fruta boa é aqui! Pode escolher, freguesia! |
| Tião | Oi... Quer um lanchinho? |

---

## 15. Prédios por fora

Todos têm telhas, pedras e tijolos feitos um a um, portas de tábuas com ferragens, janelas com cortina e luz que acende à noite. Quando o personagem passa atrás de algo alto, abre-se um furo pontilhado para ele continuar visível.

| Prédio | Aparência |
| --- | --- |
| **Sua casa** | Telhado redondo de telhas coral, parede creme com tijolos aparentes, hera florida, janelinha redonda no sótão, floreiras, base de pedra e chaminé |
| **Prefeitura** | O maior prédio: escada, quatro colunas, telhado azul, brasão com sol, morro e mar, torre com relógio, canteiros e bandeirinha |
| **Farmacinha** | Telhado redondo verde-água, cruz verde na placa, toldo listrado, vidrinhos coloridos na frente e chaminé |
| **Floricultura** | Telhado rosa, porta roxa, flor na placa, baldes de flores na calçada e trepadeiras nos cantos |
| **Hortifruti** | Fachada alta e recortada, telhado verde, toldo laranja, maçã na placa e caixotes de frutas na frente |
| **Barraca de pesca** | Caixa de gelo com peixes, latinha de iscas, balde, varas e lampião |
| **Barraca de lanches** | Sanduíches, suqueira e sorvetes no balcão |
| **Chalé azul** | Telhado azul bem inclinado, vigas de madeira na parede e porta amarela |
| **Chalé mostarda** | Telhado mostarda, tábuas verde-claras, porta coral e uma janelinha saindo do telhado |
| **Chalé cogumelo** | Casinha gorducha com chapéu roxo de bolinhas claras e porta verde |
| **Chafariz** | Pedra clara em dois andares, com água caindo e uma bola dourada no topo |

---

## 16. Prédios por dentro

Quatro prédios da vila têm interior. O dono entra e sai pela porta no horário e atende atrás do balcão. Alguns cantos dão uma frase sorteada ao tocar em Agir.

### Farmacinha

- **Quem atende:** Dra. Olívia
- **O que tem:** Piso xadrez branco e menta, balcão, três estantes de remédios, balança, cadeiras de espera, estante de livros e cartaz.
- **Tamanho:** 6 x 5 m

| Ação | O que acontece |
| --- | --- |
| Subir na balança | A balança marcou: exatamente uma pessoa.<br>A balança piscou e disse que você está ótimo.<br>Deu o peso de sete melancias. Melhor não contar ao Chico. |
| Olhar a estante | "Chás para tudo, menos para pressa."<br>Um manual de curativos com desenhos de patinhas.<br>Tudo em ordem alfabética. Até os clipes. |

### Floricultura

- **Quem atende:** Flora
- **O que tem:** Piso de tábuas claras, balcão, duas treliças floridas, dois expositores de flores, vasos, tapete e cartaz.
- **Tamanho:** 6 x 5 m

| Ação | O que acontece |
| --- | --- |
| Cheirar as flores | Cheirinho de manhã de domingo.<br>Uma abelha saiu daqui muito satisfeita.<br>Atchim! Valeu a pena.<br>Esta tem cheiro de chuva. Boa chuva.<br>A plaquinha diz: "fale baixo, estão desabrochando".<br>Você elogiou uma flor. Ela ficou mais rosa. |

### Hortifruti

- **Quem atende:** Chico
- **O que tem:** Piso de ladrilho alaranjado, balcão com balança, duas estantes de frutas, duas bancas, caixote, barris e cartaz.
- **Tamanho:** 6 x 5 m

| Ação | O que acontece |
| --- | --- |
| Olhar as frutas | As maçãs foram lustradas uma por uma.<br>Tem um bilhete: "aperte com carinho".<br>As uvas estão mais bem penteadas que você.<br>Cheiro de laranja recém-descascada.<br>Uma pera com formato de lâmpada. Ou o contrário.<br>As bananas estão em reunião. Melhor não interromper. |

### Prefeitura

- **Quem atende:** Prefeito Barnabé
- **O que tem:** A maior sala, com 7,2 x 5,6 m: mesa do prefeito com o livro da coleção, cadeira alta, duas bandeiras, brasão, duas vitrines, estantes, cadeiras de espera, quadros, vasos e tapete.
- **Tamanho:** 7,2 x 5,6 m

| Ação | O que acontece |
| --- | --- |
| Ver a coleção | Abre a coleção |
| Olhar os livros | "Atas da ilha, volume 1: discussão sobre o lanche."<br>"Atas da ilha, volume 2: ainda o lanche."<br>Um mapa antigo, com um X e a palavra "bolinhos".<br>"Mil e um discursos curtos". Tem oitocentas páginas.<br>"Etiqueta para capivaras". Muito grifado.<br>Um álbum com fotos de todos os vizinhos sorrindo. |

Os chalés dos vizinhos não têm interior.

---

## 17. Sua casa

Uma sala de 6 x 5 metros, com a parede da frente aberta para a câmera. A cor do céu nas três janelas muda com a hora.

### O que dá para usar

| Móvel | Ação |
| --- | --- |
| Cama | Dormir até as 7h: "Bom dia! Você dormiu feito pedra." |
| TV | 4 canais: previsão do tempo (sempre sol, com uma nuvem teimosa), documentário de peixes, programa de música e novela |
| Sofá e cadeiras | Sentar |
| Rádio | Ligar e desligar |
| Luminária | Acender e apagar; sozinha, acende à noite |
| Guarda-roupa | Trocar o visual |
| Fogão | Ver a panela |
| Geladeira | Abrir |
| Estante | Olhar os livros |

### Frases sorteadas

| Móvel | Frases |
| --- | --- |
| Geladeira | Três frutas, meio queijo e um bilhete: "comprar mais queijo".<br>A luz da geladeira acendeu. Você também se sentiu mais iluminado.<br>Tem um pote sem nome aqui. Melhor continuar sem conhecer. |
| Fogão | A sopa está quase pronta. Está quase pronta desde terça.<br>Você mexeu a panela com cara de quem entende do assunto.<br>Cheirinho bom! Ou é a sopa, ou é o pano de prato. |
| Estante | "Como conversar com plantas, volume 2". O volume 1 era só ouvir.<br>Um livro sobre conchas, com areia entre as páginas.<br>"Ilhas pequenas, sonecas grandes". Um clássico. |

### Editar a casa

O botão **Editar casa** libera os móveis de chão: cama, guarda-roupa, TV com rack, sofá, fogão, geladeira, estante, mesa com rádio, duas cadeiras, dois vasos, tapete e luminária. Ficam fixos o capacho, os dois quadros e as três janelas.

- Arraste, ou use as setas; o encaixe é de 10 cm. O giro é de 90 graus.
- Contorno verde: pode ficar ali. Vermelho: não pode.
- Regras: móveis não se sobrepõem, a entrada fica livre e sempre deve dar para chegar à cama e ao guarda-roupa.
- **Restaurar** volta à arrumação original.

---

## 18. Guarda-roupa

O visual muda na hora, é salvo e aparece em todo o jogo.

### Olhos

- **8 modelos:** Redondos, Brilhantes, Gatinho, Sonolentos, Pontinhos, Estrelas, Cílios, Serenos
- **8 cores:** Castanho, Mel, Verde, Azul, Violeta, Rosa, Cinza, Rubi

### Cabelo

- **11 modelos:** Topete, Curtinho, Rabo de cavalo, Coque, Chiquinhas, Cacheado, Longo, Franjinha, Trança, Espetado, Moicano
- **10 cores:** Castanho, Preto, Loiro, Ruivo, Rosa, Azul, Menta, Grisalho, Lilás, Chocolate

### Blusa

- **8 modelos:** Listrada, Manga longa, Regata, Moletom, Jardineira, Colete, Social, Vestido
- **10 cores:** Amarelo, Coral, Azul, Verde, Lilás, Rosa, Branco, Grafite, Turquesa, Vermelho

### Calça

- **6 modelos:** Bermuda, Calça, Saia, Shortinho, Saia longa, Jogger
- **10 cores:** Jeans, Marinho, Bege, Marrom, Verde, Coral, Lilás, Preto, Branco, Vermelho

- **Visual inicial:** olhos redondos / castanho; cabelo topete / castanho; blusa listrada / amarelo; calça bermuda / jeans.
- Isso dá 34 milhões de combinações de modelo e cor.
- O vestido substitui a saia: com ele, as saias não aparecem.

---

## 19. Os nove vizinhos

Todos têm rotina, voz e jeito de falar próprios. As fichas mostram a agenda completa; a última linha vale até a primeira do dia seguinte.

Dra. Olívia, Prefeito Barnabé, Tião e Mel descansam na frente dos quatro chalés. Pipoca, Tobias, Nino, Flora e Chico têm um cantinho ao ar livre. Todos dormem do lado de fora, porque os chalés não têm interior.

### Pipoca

- **Bicho:** coelha
- **Ocupação:** jardineira
- **Jeito:** animada. Fala rápido, emenda frases, exagera números e dá nome às plantas. O jardim é a vida dela.
- **Aparência:** Pelo creme, uma orelha em pé e outra dobrada, macacão lilás e blusa salmão

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 6h | Jardim | regar, cheirar flores, passear | - |
| 9h | Pracinha | conversar, acenar, passear | Jardim: regar, cheirar flores |
| 11h | Jardim | regar, cheirar flores, passear | - |
| 13h | Praia de casa | passear, olhar o mar, acenar | Mirante: olhar o mar, sentar |
| 15h | Praça da vila | conversar, acenar, passear | Pracinha: conversar, acenar, passear |
| 17h | Jardim | regar, passear | - |
| 19h | No seu cantinho | sentar, passear, acenar | - |
| 21h | No seu cantinho | dormir | - |

### Tobias

- **Bicho:** raposa
- **Ocupação:** observador do mar
- **Jeito:** calmo. Frases curtas, humor seco. Gosta de olhar o mar e de uma boa soneca à tarde.
- **Aparência:** Pelo laranja, meias escuras, colete verde-azulado, lenço amarelo e um rabo enorme

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 9h | Mirante | olhar o mar, sentar, passear | Praia de casa: olhar o mar, sentar |
| 11h | Praia de casa | olhar o mar, sentar, passear | - |
| 14h | No seu cantinho | dormir | - |
| 15h | Pracinha | conversar, sentar, passear | Praça da vila: conversar, sentar |
| 17h | Praia de casa | olhar o mar, sentar, passear | Píer: olhar o mar, sentar, conversar |
| 19h | Mirante | olhar o mar, sentar | - |
| 20h | No seu cantinho | dormir | - |

### Prefeito Barnabé

- **Bicho:** capivara
- **Ocupação:** prefeito
- **Jeito:** pomposo e gentil. Transforma tudo em discurso ou decreto e vive perdendo papéis.
- **Aparência:** Cartola, terno azul, gravata-borboleta vermelha e faixa de prefeito com uma flor

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 7h | Dentro: Prefeitura | atender | - |
| 19h | Praça da vila | conversar, acenar, passear | - |
| 20h | Frente do chalé | sentar, acenar, passear | - |
| 22h | Frente do chalé | dormir | - |

### Nino

- **Bicho:** gato
- **Ocupação:** pescador
- **Jeito:** exagerado. Conta histórias de pescador cada vez maiores.
- **Aparência:** Pelo cinza-azulado listrado, chapéu de palha, colete de bolsos e botas verdes
- **Loja:** Barraca de pesca

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 5h | Píer | pescar, olhar o mar | - |
| 7h30 | Barraca de pesca | pescar, atender, acenar | - |
| 18h | Píer | pescar, olhar o mar | - |
| 21h30 | No seu cantinho | dormir | - |

### Dra. Olívia

- **Bicho:** coruja
- **Ocupação:** farmacêutica
- **Jeito:** precisa. Fala com exatidão e cita números. Fica mais animada à noite.
- **Aparência:** Jaleco com cruz verde, óculos redondos vermelhos e tufos de penas
- **Loja:** Farmacinha

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 7h30 | Dentro: Farmacinha | atender, acenar | - |
| 18h | Bosque | passear, cheirar flores | Lago: olhar o mar, passear |
| 20h30 | Frente do chalé | passear, sentar, acenar | - |
| 23h30 | Frente do chalé | dormir | - |

### Flora

- **Bicho:** ovelha
- **Ocupação:** florista
- **Jeito:** sonhadora. Fala com calma e poesia. É alérgica a pólen e espirra.
- **Aparência:** Lã em nuvem, flores na cabeça, blusa rosa e avental verde
- **Loja:** Floricultura

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 6h | No seu cantinho | regar, cheirar flores, passear | - |
| 7h30 | Dentro: Floricultura | atender, acenar | - |
| 18h | Lago | cheirar flores, regar, passear, olhar o mar | Jardim: cheirar flores, regar, passear |
| 20h | No seu cantinho | cheirar flores, sentar, passear | - |
| 21h30 | No seu cantinho | dormir | - |

### Chico

- **Bicho:** porco
- **Ocupação:** feirante
- **Jeito:** brincalhão. Fala como quem anuncia na feira, com rimas e trocadilhos.
- **Aparência:** Boina vermelha, avental verde listrado e rabinho enrolado
- **Loja:** Hortifruti

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 5h30 | No seu cantinho | passear, acenar, regar | - |
| 7h30 | Dentro: Hortifruti | atender, acenar | - |
| 18h | Praça da vila | conversar, sentar, passear | - |
| 20h | No seu cantinho | sentar, passear | - |
| 21h | No seu cantinho | dormir | - |

### Tião

- **Bicho:** urso
- **Ocupação:** cozinheiro
- **Jeito:** tímido e carinhoso. Fala manso, pede desculpa por tudo e cozinha com carinho.
- **Aparência:** Grandão, lenço vermelho no pescoço, camisa azul e avental claro
- **Loja:** Barraca de lanches

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 6h | Frente do chalé | passear, cheirar flores | - |
| 7h30 | Barraca de lanches | atender, acenar | - |
| 18h | Lago | sentar, olhar o mar, passear | Praça da vila: conversar, sentar |
| 20h | Frente do chalé | sentar, passear | - |
| 22h | Frente do chalé | dormir | - |

### Mel

- **Bicho:** cachorra
- **Ocupação:** corredora da vila
- **Jeito:** elétrica. Fala correndo, vive contando voltas e quase não para quieta.
- **Aparência:** Orelhas caídas cor de caramelo, mancha no olho, laço azul e vestido coral de bolinhas

| A partir de | Onde | O que faz | Em alguns dias |
| --- | --- | --- | --- |
| 6h | Praça da vila | correr, acenar | - |
| 9h | Praia de casa | correr, olhar o mar, acenar | Bosque: correr, cheirar flores |
| 11h | Praça da vila | correr, conversar, acenar | - |
| 13h | Frente do chalé | dormir | - |
| 14h | Praça da vila | correr, conversar, cheirar flores | - |
| 17h | Pracinha | correr, conversar, acenar | Lago: correr, olhar o mar |
| 19h | Praça da vila | correr, conversar, sentar | - |
| 20h30 | Frente do chalé | dormir | - |

### Como eles vivem

- **Atraso natural:** o horário varia até 15 minutos por dia, menos para quem abre loja e para o prefeito.
- **Dias diferentes:** o que está na coluna "Em alguns dias" troca o normal em cerca de 30% dos dias.
- **Surpresas:** às vezes fazem algo fora da lista, como acenar ou cheirar uma flor.
- **Atividades:** passear, correr, regar, cheirar flores, olhar o mar, acenar, atender, conversar entre si, sentar, pescar e dormir.
- **Com você por perto:** olham, acenam e dão espaço para passar.
- **Velocidade:** andam a 1,3 m/s e vão de um lugar a outro a 1,8 m/s. A Mel corre a 2,8 m/s.

---

## 20. Conversas, amizade e presentes

### Conversas

Há 234 conversas, com 274 falas e 31 momentos de escolha. O jogo escolhe por assunto:

| Assunto | Quando aparece |
| --- | --- |
| Apresentação | Só na primeira conversa com o vizinho |
| Hora do dia | Manhã (5h às 12h), tarde (12h às 18h) ou noite |
| Amizade | Muda com o nível: 0 a 24, 25 a 59 e 60 ou mais |
| Já conversamos | Da segunda conversa do dia em diante |
| O que você fez | Comentam seus peixes, bichos, plantas, terreno, presentes e outros feitos |
| Objetivo | Dão uma dica sobre o objetivo atual |

As últimas quatro conversas de cada vizinho não se repetem.

| Vizinho | Conversas | Falas | Com escolha |
| --- | --- | --- | --- |
| Pipoca | 42 | 52 | 5 |
| Tobias | 44 | 49 | 5 |
| Prefeito Barnabé | 21 | 26 | 3 |
| Nino | 22 | 29 | 3 |
| Dra. Olívia | 21 | 25 | 3 |
| Flora | 21 | 24 | 3 |
| Chico | 21 | 23 | 3 |
| Tião | 21 | 23 | 3 |
| Mel | 21 | 23 | 3 |

### Amizade

- Vai de 0 a 100 com cada vizinho e nunca diminui.
- A primeira conversa do dia vale +3, e algumas respostas somam de 2 a 5.
- Níveis mais altos liberam conversas mais íntimas. Por enquanto, a amizade não dá outras recompensas.

### Presentes

Um por vizinho por dia. Fique perto e use o item na mochila: perto de um vizinho que ainda não ganhou nada hoje, a fruta ou o lanche vai para ele, e não para você.

| Presente | Amizade |
| --- | --- |
| Qualquer fruta | +4 |
| Suco, sanduíche ou sorvete | +6 |
| Buquê | +12 |

Eles agradecem com uma destas frases:

- "Para mim? Que surpresa boa! Muito obrigado mesmo!"
- "Nossa, que carinho! Você acertou em cheio!"
- "Um presente! Meu dia ficou muito melhor!"

---

## 21. Objetivos

São 20, em ordem, e servem de tutorial. O prêmio chega na hora. Fazer algo antes da vez também conta.

| Nº | Objetivo | Dica no jogo | Quantas vezes | Prêmio |
| --- | --- | --- | --- | --- |
| 1 | Diga oi a um vizinho | Chegue pertinho de alguém e toque em Agir (E). | 1 | 50 moedas |
| 2 | Sacuda uma árvore | Pare de frente para uma árvore e toque em Agir (E). | 1 | 1x Concha |
| 3 | Coma alguma coisa | Abra a mochila (I), escolha uma maçã e toque em Comer. Dá pique para correr! | 1 | 1x Laranja, 1x Vitamina |
| 4 | Venda um achado | Leve uma fruta ou concha à caixa de vendas perto de casa e toque em Agir (E). | 1 | 50 moedas |
| 5 | Pegue um bichinho | Escolha a rede (4), chegue perto de um bichinho e toque em Usar (Espaço). | 1 | 1x Chá calmante |
| 6 | Faça a ilha crescer | Pegue a pá (2), escolha Subir (Z), vire para a água e toque em Usar (Espaço). | 3 | 80 moedas |
| 7 | Cave um pouquinho | Com a pá (2), escolha Abaixar (X) e toque em Usar (Espaço). | 2 | 1x Semente de flor vermelha, 1x Semente de flor amarela |
| 8 | Decore o chão | Com a pá (2), escolha Piso (C) e um dos modelos. Depois toque em Usar (Espaço). | 3 | 4x Cerca branca |
| 9 | Plante uma sementinha | Na mochila (I), segure uma semente. Vire para a grama livre e toque em Usar (Espaço). | 1 | 1x Semente de árvore |
| 10 | Dê água a uma plantinha | Pegue o regador (3), olhe para a planta e toque em Usar (Espaço). Ela cresce até amanhã! | 1 | 1x Semente de flor azul |
| 11 | Conheça a vila | Siga os caminhos até a praça do chafariz, ao lado da sua ilha. | 1 | 60 moedas |
| 12 | Conheça o prefeito | O Prefeito Barnabé atende dentro da prefeitura, ao norte da praça, das 7h às 19h. Entre e toque em Agir (E). | 1 | 5x Isca |
| 13 | Faça compras na vila | Entre numa loja da vila, ou vá a uma barraquinha, e toque em Agir (E) no balcão. | 1 | 40 moedas |
| 14 | Pesque um peixe | Pegue a vara (5), vire para a água e toque em Usar (Espaço). Quando a boia afundar, puxe! | 1 | 5x Isca, 1x Tônico da sorte |
| 15 | Conheça sua casinha | Vá até a porta da sua casa e toque em Agir (E). | 1 | 1x Poste de luz |
| 16 | Arrume a casa do seu jeito | Dentro de casa, toque em Editar casa, arraste um móvel e toque em Pronto. | 1 | 1x Vaso de flores |
| 17 | Mude o visual | No guarda-roupa da sua casa, toque em Agir (E) e troque os olhos, o cabelo ou a roupa. | 1 | 60 moedas |
| 18 | Tire uma boa soneca | Dentro de casa, chegue perto da cama e toque em Agir (E). | 1 | 100 moedas |
| 19 | Converse com 4 vizinhos diferentes | De dia, os lojistas ficam na vila. Chegue perto e toque em Agir (E). | 4 | 100 moedas, 1x Banco |
| 20 | Colecione 5 espécies diferentes | Valem peixes e bichinhos. Veja a coleção (B) e busque os prêmios na prefeitura. | 5 | 150 moedas, 1x Buquê |

---

## 22. Personagem, movimento e animações

### Movimento

| Medida | Valor |
| --- | --- |
| Andar | 2,1 m/s |
| Correr | 3,9 m/s |
| Bônus com fruta, lanche ou vitamina | +25% |
| Subir degrau | 1 nível, com pulinho automático |

- O personagem anda para onde o corpo aponta. Numa meia-volta, ele freia, gira e arranca de novo.
- O pé de apoio acompanha o chão, para não parecer que desliza.
- O corpo inclina ao arrancar, ao frear e nas curvas, e a cabeça olha antes para onde vai.
- Os braços balançam soltos, opostos às pernas. Orelhas e rabos chegam um pouco atrasados, como mola.
- Parado, ele respira, pisca e olha em volta.
- Paredes, móveis, prédios e vizinhos têm colisão. Ele desliza nas quinas em vez de travar.
- Se um lugar deixar de ser válido, ele vai sozinho para o ponto livre mais próximo.

### Animações de ação

| Animação | Duração |
| --- | --- |
| Cavar | 0,5 s |
| Construir | 0,5 s |
| Regar | 1,1 s |
| Plantar | 0,8 s |
| Sacudir | 0,72 s |
| Pegar | 0,65 s |
| Acenar | 1,25 s |
| Comemorar | 0,62 s |
| Balançar a rede | 0,62 s |
| Lançar a linha | 0,95 s |
| Puxar o peixe | 0,8 s |
| Mostrar o que pegou | 1 s |
| Comer ou beber | 1,15 s |
| Sentar, dormir e esperar o peixe | Enquanto durar |

Os vizinhos usam o mesmo esqueleto e as mesmas animações.

---

## 23. Rostos e expressões

Olhos, boca e bochechas são desenhos em 2D (sprites) colados no rosto, trocados conforme o momento.

| Parte | Desenhos |
| --- | --- |
| Olhos | Aberto, meio fechado, fechado, feliz, surpreso e triste |
| Boca | Sorriso, aberta, bem aberta, risada, "o", reta e triste |
| Bochechas | Normal, forte e nenhuma |

- Todos piscam a cada 3 a 5 segundos e mexem a boca ao falar.
- Cavar faz cara de esforço, comemorar faz rir e dormir fecha os olhos.
- Os modelos de olho do guarda-roupa valem para todas as expressões.
- A Pipoca tem um dentinho próprio.

---

## 24. Câmera

- Olha sempre do sul, de cima, a cerca de 42 graus.
- Distância normal de 11 m, ajustável de 7 a 18 m.
- Segue com um leve atraso e se adianta para onde você anda.
- Aproxima nas conversas e no guarda-roupa.
- Dentro dos prédios mostra a sala inteira.

---

## 25. Sons e música

Tudo é gerado por código, sem nenhum arquivo de áudio.

- **Música:** notas suaves sobre quatro acordes, criadas na hora. É mais lenta à noite e faz pausas de 7 a 15 s.
- **Ambiente:** mar, mais alto perto da água, pássaros de dia e grilos à noite. Dentro de casa, o som de fora fica abafado.
- **Vozes:** um murmúrio por letra, com tom próprio para cada vizinho. Perguntas sobem o tom.
- **Passos:** quatro sons, para grama, areia, caminho e madeira, com pequenas variações.

| Grupo | Efeitos |
| --- | --- |
| Movimento | Passos, pulo, pouso |
| Terreno e plantas | Cavar, construir, água, regar, plantar, sacudir |
| Coleta | Pegar, abrir e fechar a mochila, balanço da rede, captura |
| Pesca | Lançar, mordida, puxar |
| Vida | Comer, beber, presente, moedas, porta, conversa, dormir, TV, rádio |
| Casa | Colocar móvel, girar |
| Avisos | Abrir, fechar e escolher na janela, erro, objetivo e prêmio |

O botão Som ou a tecla M silencia tudo, e a escolha fica salva.

---

## 26. Salvamento

- Automático, 1 segundo depois da última mudança (no máximo 5 s) e ao esconder ou fechar a aba.
- Fica no navegador, naquele aparelho. Limpar os dados do navegador apaga o progresso, e ele não passa de um aparelho para outro.
- **Guarda:** dia e hora, moedas, mochila, ferramenta e item da mão, efeitos ativos, amizades, objetivos, coleção, prêmios, terreno, objetos, móveis, posição, visual e som.
- **Dado estragado** é corrigido campo por campo; o jogo não quebra por causa dele.
- **Versões antigas:** quem jogou a 0.1 ou a 0.2 mantém ilha, moedas, itens e amizades. A ilha antiga entra no mapa novo, e o que não couber volta para a mochila.

---

## 27. Como o jogo é feito

- **Motor:** Three.js 0.187 em JavaScript, sem outro framework.
- **Modelos:** gerados por scripts em Python no Blender e salvos em seis arquivos GLB.
- **Cores:** pintadas direto nos modelos. Não há imagens de textura; os rostos e os pisos são desenhados por código.
- **Montagem:** `node tools/build.mjs` junta tudo em `dist/index.html`.
- **Código:** cerca de 12.500 linhas de JavaScript no jogo e 4.600 de Python nos modelos.

### Pastas e arquivos principais

| Arquivo | Para que serve |
| --- | --- |
| `src/main.js` | Liga tudo, laço do jogo e troca de cenas |
| `src/core.js` | Medidas, lista de pisos e funções comuns |
| `src/world.js` | Regras do mapa: alturas, objetos, colisão e caminhos |
| `src/terrain.js` | Desenho do terreno, dos pisos e da água |
| `src/grass.js` | Gramado 3D |
| `src/props.js` | Plantas, prédios e objetos na cena |
| `src/sky.js` | Sol, lua, céu, nuvens e luzes |
| `src/player.js`, `src/anim.js` | Movimento e animações |
| `src/face.js`, `src/outfit.js` | Rosto e guarda-roupa |
| `src/bag.js` | Mochila nas costas |
| `src/camera.js` | Câmera |
| `src/npc.js`, `src/critters.js` | Vizinhos e bichos |
| `src/fishing.js` | Pesca |
| `src/interact.js` | Agir e Usar |
| `src/systems.js` | Tempo, plantas, itens, amizade e efeitos |
| `src/shop.js`, `src/progress.js` | Lojas e objetivos |
| `src/interior.js`, `src/rooms.js` | Sua casa e as salas da vila |
| `src/ui.js`, `src/icons.js`, `src/style.css` | Tela, desenhos dos itens e visual das janelas |
| `src/audio.js` | Sons e música |
| `src/save.js` | Salvamento |
| `src/data/` | Itens, mapa, vizinhos, conversas, objetivos, prédios e salas |
| `blender/` | Scripts que criam os modelos |
| `assets/` | Modelos prontos |
| `tests/` | Testes |
| `docs/` | Contratos, pesquisa, desenho do jogo e este documento |

Para acrescentar itens, vizinhos, móveis, roupas ou falas, siga "Como adicionar" em `docs/design.md`.

### Ferramentas de quem desenvolve

- `dist/index.html?teste` mostra quadros por segundo, triângulos e desenhos na tela.
- `node tools/vitrine.mjs` gera uma vitrine para ver qualquer modelo de perto, com qualquer roupa e expressão.

---

## 28. Peso e desempenho

| Medida | Valor |
| --- | --- |
| Arquivo do jogo | 14,0 MB |
| Vista mais cheia medida na versão 0.6 | cerca de 683 mil triângulos e 230 desenhos por quadro, com sombra |
| Limite dos testes, vista normal | 580 mil triângulos e 205 desenhos |
| Limite dos testes, vista afastada | 740 mil triângulos e 270 desenhos |

**Como fica leve:** objetos iguais são desenhados de uma vez, o que está fora da tela é ignorado, só peças grandes fazem sombra, o lado de trás dos prédios não é modelado e bichos e vizinhos distantes somem. Se o aparelho ficar lento por 3 segundos, o jogo rareia a grama e depois baixa a nitidez.

---

## 29. Testes

- **Regras e modelos** (`node tests/check.mjs`): 137.894 verificações, 0 erros, 16 avisos. Os avisos são detalhes conhecidos, como copas que encostam em objetos vizinhos.
- **Navegador** (`node tests/jogo.cjs`): 18 roteiros jogados de verdade, com fotos. São eles: `carregar`, `mochila`, `pa`, `rede`, `bichos`, `pescar`, `lojas`, `prefeitura`, `andar`, `expediente`, `conversas`, `casa`, `guardaroupa`, `migracao`, `desempenho`, `celular`, `celular_deitado`, `computador`. Todos passaram na versão 0.6.

---

## 30. História das versões

| Versão | O que trouxe |
| --- | --- |
| **0.1** | Ilha pequena, terreno editável, dois vizinhos, plantas, casa com cama e TV, lojinha e 10 objetivos |
| **0.1.1** | Correções: ninguém fica preso, a lojinha não vende sem querer e o toque ganhou zoom |
| **0.2** | Formas suaves, rosto em sprites e guarda-roupa |
| **0.3** | Mapa 48 x 48, vila, prefeito, sete vizinhos novos, 12 bichos, 8 peixes, mochila em blocos, 12 pisos, mais roupas e casa editável |
| **0.4** | Interior das lojas e da prefeitura, com o dono atendendo lá dentro, e mochila nas costas |
| **0.4.1** | Caminhada e corrida refeitas, mais naturais |
| **0.5** | Vegetação refeita folha por folha e gramado 3D |
| **0.6** | Casas com telhas, pedras e tijolos um a um, e rochas novas |

O relato completo, com erros e lições, está em `HISTORICO.md`.

---

## 31. O que falta conferir e o que não existe

### Ainda não conferido

- Quadros por segundo em celular real e em computador fraco.
- Volume e qualidade dos sons ouvidos num aparelho de verdade.

### Não existe no jogo

- Interior das casas dos vizinhos.
- Compra de móveis novos; mover quadros e janelas; girar enfeites do lado de fora.
- Chapéus, óculos, sapatos e cor de pele.
- Chuva, estações do ano e datas especiais.
- Missões pedidas pelos vizinhos.
- Pontes e escadas.
- Jogo com outras pessoas e salvamento na nuvem.

---

## Anexo A: mapa inicial

Cada letra é uma célula de 1 metro. O norte fica em cima.

| Letra | Piso |
| --- | --- |
| `.` | Água |
| `a` | Areia |
| `g`, `G`, `H` | Grama, nos níveis 1, 2 e 3 |
| `c`, `C` | Terra batida, nos níveis 1 e 2 |
| `k`, `K` | Grama clara, nos níveis 1 e 2 |
| `m`, `M`, `N` | Grama da mata, nos níveis 1, 2 e 3 |
| `f`, `F` | Grama florida, nos níveis 1 e 2 |
| `s` | Grama dourada |
| `p` | Pedra |
| `t` | Tijolinho |
| `d` | Deque de madeira |
| `l` | Lajota clara |
| `r` | Terra fofa |

```text
................................................
................................................
................................................
.......aaaaaaa..............aaaaaaaaaaa.........
......ammmmmmmaaaaa.......aa.........kkafff.....
.....aMNMMmmmmmmmmmaa....adddd.......kkfFFFFa...
.....aNNNMMmmmmmmmmma...akkkk.......kkkfFFFFf...
....amMMMMMmmmmmmmmma.cccccccckkkkkkkccffFFFf...
....amMMMMmmffmmmmmmmacccccccckkkkkkkccfffffa...
.....ammmmmfffcccmccccckkkkkppkkkkkkkppfffffa...
......ammmmfffccccccccckkkkkppkkkkkkkppkffkka...
......ammmmmmmmmccckkcckkkkkppkkkkkkkppkkkkka...
.......gggggggGGGGkkkcckkkkkppkkkkkkkppkkkka....
......ggggggggGHHGGkkcckkkkkppkkkkkkkppkkkkk....
.....gggggggggGHHGGgpppppppptttllllltttppppa....
....agggggggggGGCGGgppppppppplllllllllppppp.....
....aggggggggggGCGggcckkkkkktllllllllltkkka.....
....agggggcgggggcgggcckkkkkktllllllllltkkkka....
....agggggcgggggcccccckkkkkktllllllllltkkkka....
....agggggccccccccccccpppppptllllllllltppppa....
....aggggccccgggggggccpppppptllllllllltppppa....
...aaggggccccgggggggcckkkkkktllllllllltkkkkka...
...aaggggccccgg..gggcckkkkkktttttttttttkkkkka...
...aaaggggccggg..gggcckkkkkkrrrrppppgkkkkkkaa...
....aaagggccgggggggacckkkkkkssssppppgggpppp.....
....aaaaaaccaaaaaaa.cckkkkkkrrrrppppgggpppp.....
.....aaaaaaaaaaaaa..pppppppppppppppppppppppa....
.......aaaaaaaa.....pppppppppppppppppppppppa....
..........dd........ccggggggffffgccgggssssgga...
..........dd........ccggggggfffffccggssssssga...
..........dd........ccggggggffffgccggsssssssa...
........dddddd......ccggggggffffgccggsssssssa...
........dddddd......ccggccgggcccgccggssssssa....
..........dd........cccccccccccccccccccccaa.....
..........dd........aaaccccccccccccccccccaa.....
..........dd...........aaaaagggaaccaaaaaaa......
........aaddaa..........aaaaKKKKaccaassaa.......
.......aaaaaaaa..........aaaKKKKaaaaass.........
.......aaaaaaaaa............aaa.................
........aaaaaaa.................................
.........aaaaa..................................
................................................
................................................
................................................
................................................
................................................
................................................
................................................
```

---

## Anexo B: tamanho dos modelos

Triângulos de cada modelo, por arquivo.

### Jogador e vizinhos (`personagens.glb`, 1624 KB)

| Modelo | Triângulos |
| --- | --- |
| `player` | 30.862 |
| `gato` | 3.660 |
| `ovelha` | 3.628 |
| `coruja` | 3.537 |
| `cachorra` | 3.527 |
| `capivara` | 3.502 |
| `raposa` | 3.449 |
| `porco` | 3.414 |
| `urso` | 3.242 |
| `coelho` | 2.888 |

### Bichos, rede, vara, boia e mochila (`bichos.glb`, 300 KB)

| Modelo | Triângulos |
| --- | --- |
| `bag` | 1.594 |
| `net` | 1.072 |
| `rod` | 458 |
| `abelha` | 349 |
| `caracol` | 349 |
| `vagalume` | 349 |
| `sapo` | 348 |
| `besouro` | 331 |
| `joaninha` | 324 |
| `passarinho` | 292 |
| `pato` | 292 |
| `libelula` | 285 |
| `bobber` | 268 |
| `caranguejo` | 268 |
| `borboleta` | 247 |
| `borboleta_azul` | 247 |

### Plantas (`flora.glb`, 1466 KB)

| Modelo | Triângulos |
| --- | --- |
| `bush_b` | 4.904 |
| `tree` | 4.684 |
| `tree_b` | 4.684 |
| `palm` | 2.926 |
| `pine` | 2.592 |
| `flower_purple` | 2.142 |
| `bush` | 2.128 |
| `flowerpot` | 1.786 |
| `flower_white` | 1.272 |
| `flower_blue` | 1.152 |
| `sapling` | 912 |
| `flower_pink` | 910 |
| `flower_yellow` | 750 |
| `flower_red` | 576 |
| `relva_feto` | 448 |
| `relva_cogumelo` | 429 |
| `fruit` | 208 |
| `relva_flor` | 180 |
| `sprout` | 160 |

### Prédios e objetos (`objetos.glb`, 5300 KB)

| Modelo | Triângulos |
| --- | --- |
| `house` | 20.738 |
| `florist` | 18.936 |
| `cottage_a` | 15.986 |
| `townhall` | 15.549 |
| `cottage_b` | 13.640 |
| `pharmacy` | 13.092 |
| `cottage_c` | 9.286 |
| `grocer` | 8.925 |
| `rock_b` | 4.756 |
| `rock_c` | 3.884 |
| `rock` | 2.852 |
| `stall_food` | 976 |
| `stall_fish` | 968 |
| `fountain` | 763 |
| `lamp` | 360 |
| `sellbox` | 344 |
| `parasol` | 305 |
| `barrel` | 273 |
| `sign` | 222 |
| `can` | 207 |
| `fence_white` | 144 |
| `mailbox` | 140 |
| `crate` | 128 |
| `shovel` | 100 |
| `bench` | 96 |
| `fence` | 88 |
| `brush` | 68 |
| `shell` | 46 |

### Móveis da casa (`moveis.glb`, 193 KB)

| Modelo | Triângulos |
| --- | --- |
| `sofa` | 552 |
| `bed` | 478 |
| `fridge` | 380 |
| `stove` | 315 |
| `chair` | 292 |
| `tv` | 292 |
| `rug` | 288 |
| `table` | 288 |
| `radio` | 268 |
| `shelf` | 248 |
| `wardrobe` | 248 |
| `floorlamp` | 183 |
| `plantpot` | 173 |
| `window` | 168 |
| `tvstand` | 112 |
| `picture` | 106 |
| `doormat` | 32 |

### Móveis das lojas e da prefeitura (`lojas.glb`, 631 KB)

| Modelo | Triângulos |
| --- | --- |
| `sala_expositor_flor` | 4.284 |
| `sala_estante_fruta` | 1.361 |
| `sala_balcao_fruta` | 1.150 |
| `sala_balcao_flor` | 1.118 |
| `sala_trelica` | 1.089 |
| `sala_balcao_farmacia` | 1.064 |
| `sala_estante_farmacia` | 823 |
| `sala_mesa_prefeito` | 699 |
| `sala_vitrine` | 485 |
| `sala_cadeira_prefeito` | 448 |
| `sala_banca_a` | 444 |
| `sala_banca_b` | 444 |
| `sala_balanca` | 404 |
| `sala_bandeira_ilha` | 194 |
| `sala_bandeira_vila` | 194 |
| `sala_brasao` | 164 |
| `sala_cartaz_flor` | 124 |
| `sala_cartaz_fruta` | 102 |
| `sala_cartaz_farmacia` | 92 |
| `sala_tapete` | 60 |

O jogador completo soma todas as peças do guarda-roupa, mas só as escolhidas são desenhadas: com o visual inicial, são 3.996 triângulos.

---

## Anexo C: todas as conversas

`{n}` é trocado pela quantidade que você já fez (por exemplo, peixes pescados) e `{d}`, pelo dia. Nas conversas sobre o objetivo, o vizinho completa com a dica do objetivo atual.

### Conversas: Pipoca

**Primeira conversa**

- Gente nova! Gente nova na ilha! Eu sou a Pipoca, cuido do jardim, oi, oi, oi! / Dica urgentíssima: planta regada cresce de um dia pro outro. Sem água, ela fica emburrada!
- Espera, espera, deixa eu largar a terra! Pronto. Pipoca, jardineira, muito prazer, adorei você! / Sacode as árvores com fruta! Elas reclamam um pouquinho, mas é charme.

**Manhã**

- Bom dia, bom dia! Já falei com dezessete flores e só uma me ignorou! / Foi a Gertrudes. Ela não funciona antes das dez.
- Acordei tão cedo que o sol ainda estava escolhendo a roupa!
- Rápido, me ajuda! Tenho energia pra um plano só e são dois planos!
  - *Regar tudo!* (+3): ISSO! Cada gota conta! Vou contar todas! Uma... duas... ai, me perdi.
  - *Um café da manhã.* (+2): Fruta fresca! Gênio! Como eu não pensei nisso? Eu penso em fruta o dia inteiro!
- A Mel já passou correndo por mim onze vezes! E eu estou parada! Ela diz que está ganhando!

**Tarde**

- Que calorzão! Minhas orelhas viraram dois leques! Olha, abana, abana!
- Uma borboleta pousou no meu nariz e eu fiquei parada por um ANO! / Tá, foram quatro segundos. Mas pra mim foi um ano!
- Votação do jardim, é seríssimo! O próximo canteiro vai ser de que cor?
  - *Vermelho!* (+3): Vermelho-tomate-com-vergonha! Dá pra ver da lua! Aprovado!
  - *Azul!* (+3): Azul! Aí o mar fica com ciúme e o Tobias fica sem saber pra que lado olhar!
- Fui na vila e a Flora espirrou TRÊS vezes em cima dos cravos! Eles acharam que era chuva! / Ela vende semente rosa, branca e roxa! Eu queria morar naquela prateleira!

**Noite**

- Shhh! As flores estão dormindo. Eu estou cochichando. ISTO É UM COCHICHO!
- De noite eu planejo o jardim de amanhã. Já tenho nove mil ideias e meio sono!
- Eu não tenho medo do escuro, tá? Só gosto de ficar pertinho da luz. Muito pertinho. Grudada.

**Amizade de 0 a 24**

- Ainda estou decorando seu jeito de andar! Faz tum-tum-tum. O meu faz tumtumtumtum!
- Pergunta rápida, rapidíssima, valendo nada: flor ou fruta?
  - *Flor!* (+4): Sabia! Você tem cara de quem conversa com pétala! Elas contam cada fofoca!
  - *Fruta!* (+3): Justo! Fruta é uma flor que terminou a lição de casa!
- Cada planta daqui tem nome! Aquela é a Gertrudes, aquela é o Seu Broto, aquela é... outra Gertrudes!

**Amizade de 25 a 59**

- Você chegou! Eu estava guardando três novidades e já esqueci duas! / A que sobrou: o Seu Broto esticou um tiquinho! Um tiquinho INTEIRO!
- O Tobias diz que eu falo rápido. Ele levou a tarde toda pra dizer isso!
- Inventei uma dança pra semente nascer mais depressa! Quer ver? Diz que quer!
  - *Quero, e vou dançar junto!* (+5): Pula, gira, planta o pé! A terra tremeu! Certeza que tremeu!
  - *Funciona mesmo?* (+2): Ainda não! Mas a semente ri, e semente de bom humor é meio caminho andado!
- Segredinho: a Dra. Olívia vende adubo! A planta cresce na hora! Na HORA! Eu chorei!

**Amizade de 60 ou mais**

- Dei o seu nome pra uma flor! É a que mais balança quando alguém chega!
- Posso falar devagar uma vez? Só uma. / Eu... gosto... muito... da sua companhia. Ufa! Quase explodi!
  - *Eu também gosto da sua!* (+5): AAAH! Vou contar pro jardim inteiro! Gertrudes! GERTRUDES!
  - *Você conseguiu ir devagar!* (+3): Consegui! Seis segundos! Recorde da ilha! Nunca mais faço isso!
- Antes eu contava tudo só pras plantas. Elas ouvem bem, mas nunca perguntam "e depois?". / Você pergunta! Quer dizer, seu rosto pergunta! Então: e depois eu tropecei no regador!
- Eu pedi ao prefeito um feriado das minhocas! Ele disse que vai estudar. Estudar minhoca! Que chique!

**Já conversaram hoje**

- Você de novo! Que sorte a minha, duas vezes a mesma sorte!
- Desde a última vez aconteceu TANTA coisa! Uma folha caiu. Foi emocionante!
- Não posso parar, não posso parar! Tá, parei. Oi! Agora voltei a não poder!
- Já gastei minhas mil palavras de hoje! Mentira, tenho mais umas oitocentas!
- Cuidado onde pisa, tem broto novo! Ou é uma pedrinha verde. Cuidado do mesmo jeito!

**A partir de 3 frutas colhidas**

- Você já juntou {n} frutas! Dá pra fazer uma torta do tamanho da praça! / Uma torta baixinha. Mas do tamanho da praça!

**A partir de 3 conchas**

- Conchas! Eu ponho na beirada do canteiro e as flores acham que moram na praia!

**A partir de 1 plantas plantadas**

- Você plantou! Eu senti daqui! Minha orelha esquerda treme quando nasce raiz!

**A partir de 5 plantas plantadas**

- Já são {n} mudas suas! {n}! Isso aqui vai virar floresta e eu vou morar no meio!

**A partir de 5 regas**

- Regou {n} vezes! As plantas só falam de você! Estou com um ciuminho deste tamanhinho!

**A partir de 5 blocos erguidos**

- Você fez chão novo! Sabe o que eu vejo quando vejo chão? Canteiro! Canteiro! CANTEIRO!

**A partir de 5 blocos cavados**

- Você anda cavando bastante, hein? Nada contra buraco! Buraco é um vaso sem parede! / Só deixa um chãozinho pras minhas flores, tá? Elas nadam muito mal!

**A partir de 10 conversas**

- Você conversa tanto por aqui que devia ganhar uma medalha! Vou fazer uma de pétala!

**A partir de 3 bichos pegos**

- Você já pegou {n} bichinhos com a rede! Cuidado com as abelhas, elas são minhas colegas de trabalho!

**A partir de 2 presentes dados**

- Você anda dando presentes! Presente é igual regador: molha um e o dia inteiro floresce!

**Dica do objetivo**

- Ó, ó, ó, uma dica quentinha, acabou de brotar!
- Está procurando o que fazer? Eu SEMPRE sei o que fazer! Escuta:
- A Gertrudes me pediu pra te dar um recado! Ela disse assim:

### Conversas: Tobias

**Primeira conversa**

- Ah. Alguém novo. Sou o Tobias. Não levanto pra cumprimentar, mas a intenção existe. / Um conselho: com a pá, dá pra erguer areia de dentro da água. A ilha cresce. O mar não se ofende.
- Tobias. Moro por aqui. Meu trabalho é vigiar o mar. Até agora, ele não fugiu. / Passe na praia de vez em quando. Sempre aparece uma concha. Eu não pego. Teria que me abaixar.

**Manhã**

- Bom dia. Dizem. Ainda estou conferindo.
- A Pipoca já me deu bom-dia quatro vezes. Respondi à primeira. Vou chegando nas outras.
- Acordei, olhei o mar, pensei em voltar a dormir. Foi uma manhã cheia.
- O Nino pesca desde cedo. Eu olho a água, ele olha a água. Só um de nós fede a sardinha.

**Tarde**

- Esta é a hora do meu cochilo. A anterior também era.
- Um caranguejo passou por mim. De lado. Achei educado, não quis interromper.
- Tenho dois planos pra tarde. Me ajude a escolher. / Olhar o mar deitado. Ou olhar o mar sentado.
  - *Deitado.* (+3): Boa cabeça, a sua. Se eu fechar os olhos, é pra ouvir melhor.
  - *Sentado.* (+2): Ambicioso. Vou precisar descansar depois.
- Fui à vila hoje. Tem bancos. Recomendo os bancos.

**Noite**

- De noite o mar fala mais baixo. Aprecio isso em alguém.
- Dormi tanto de dia que perdi o sono. Uma tragédia. Vou tratar com um cochilo.
- Escute. Onda. Pausa. Onda. É a única conversa que nunca me cansa.
  - *Ficar em silêncio e ouvir.* (+5): ... / Você entende das coisas.
  - *O que ela diz?* (+3): "Chuá". Na maioria das vezes. Às vezes ela repete, pra dar ênfase.
- O peixe-lua só aparece depois que escurece. É dos meus. Leve a vara e pouca pressa.

**Amizade de 0 a 24**

- Você anda bastante. Fico com sono só de ver. Não é crítica. Ajuda muito.
- Uma pergunta séria. Você gosta do mar?
  - *Muito.* (+4): Então vamos nos dar bem. Pode se sentar. O mar é grande, dá pra dividir.
  - *Prefiro terra firme.* (+2): Respeito. Alguém tem que ficar segurando a ilha.
- Se eu não responder, não é nada pessoal. É sono. Se eu roncar, é um sim.

**Amizade de 25 a 59**

- Reconheci seus passos. Continuei de olhos fechados. Isso é confiança.
- Já pensei em construir um barco. Aí teria que remar. O barco segue como ideia.
  - *Eu remo.* (+5): Então eu entro com o peso. Toda embarcação precisa de equilíbrio.
  - *Ideia não afunda.* (+4): Exato. É o barco mais seguro que eu já tive.
- A Pipoca deu nome a uma planta em minha homenagem. É um arbusto. Não se mexe. Fiquei comovido.
- A Mel me chamou pra correr. Aceitei torcer. Torci deitado. Ela disse que ajudou.

**Amizade de 60 ou mais**

- Guardei o melhor lugar da areia pra você. Fica ao lado do segundo melhor, que é o meu.
- Sonhei que a ilha saía navegando. Você cuidava do leme. Eu dormia. Muito realista.
  - *Pra onde a gente ia?* (+5): Pra lugar nenhum. Dava a volta e parava aqui. Achei o destino certo.
  - *Eu levava jeito?* (+4): Não batemos em nada. Pra mim, isso já é talento.
- Não sou de dizer essas coisas. Então vou dizer olhando pra água. / A ilha ficou melhor com você nela. Pronto. Bonita, a maré.
- O prefeito quis me dar um cargo. Fiscal do horizonte. Aceitei. Já era o que eu fazia.

**Do dia 5 em diante**

- Já é o dia {d}, sabia? Eu teria dito três. Dormi em alguns.

**Já conversaram hoje**

- De novo. Que bom. Não vou me levantar, mas que bom.
- Novidades desde a última vez: veio uma onda. Depois foi.
- Hm? Não estava dormindo. Estava olhando pra dentro das pálpebras.
- Já usei meu assunto de hoje. Posso oferecer silêncio. É de boa qualidade.
- Continue. Você faz as coisas, eu supervisiono. Formamos uma equipe.

**A partir de 3 frutas colhidas**

- Vi você sacudindo as árvores. {n} frutas até agora. Eu espero caírem. Já são zero.

**A partir de 1 conchas**

- Achou concha, então. Encoste no ouvido. Se ouvir um ronco, sou eu aqui do lado.

**A partir de 8 conchas**

- {n} conchas. O mar está te dando presentes. Pra mim ele só manda alga.

**A partir de 3 plantas plantadas**

- Bom trabalho com as mudas. Toda árvore é uma sombra que ainda não sabe.

**A partir de 5 regas**

- Você rega as plantas todas, uma por uma. O mar faz isso com a praia. Mas ele não para pra ver.

**A partir de 5 blocos erguidos**

- A ilha cresceu. Agora o mar fica uns passos mais longe. Vou precisar de um cochilo no caminho.

**A partir de 5 blocos cavados**

- Você tirou terra e veio mar. Finalmente alguém com bom gosto pra decoração. / Só deixe um pedaço seco. Durmo mal boiando.

**A partir de 10 conversas**

- Você puxa bastante conversa nesta ilha. Com a Pipoca, imagino que baste dizer "oi".

**A partir de 3 peixes pescados**

- {n} peixes. O mar está mais silencioso. Eles também não falavam muito, mas a gente nota.

**A partir de 5 bichos pegos**

- Você corre atrás de borboleta. Eu espero que pousem. Placar: {n} a zero.

**Dica do objetivo**

- Você está com cara de quem procura tarefa. Não me olhe assim. Tome, uma dica.
- Pensei numa coisa útil. Acontece. Aproveite.
- O mar trouxe um conselho. Eu só repasso.

### Conversas: Prefeito Barnabé

**Primeira conversa**

- Cidadania nova! Que honra! Prefeito Barnabé, eleito por três votos, um deles meu. / Na prefeitura fica o álbum da ilha: cada peixe e cada bicho que você pegar ganha um lugar nele. / E quem enche o álbum recebe prêmio. Está no decreto. Que eu perdi. Mas está.
- Em nome da vila, do chafariz e deste humilde chapéu: boas-vindas! Sou o Prefeito Barnabé. / Traga bichos e peixes para o álbum da prefeitura. Dou prêmios e, se deixarem, um discurso.

**Já conversaram hoje**

- Segunda audiência do dia! Isso já conta como reunião. Alguém traga o suco!
- Declaro reaberta a nossa conversa! E declaro que esqueci o assunto.
- Você viu um papel dobrado? Era a lista das coisas que eu perdi.

**Manhã**

- Bom dia! Acabo de inaugurar a manhã. Cortei a fita e tudo. A fita era meu cadarço.
- As lojas abrem às oito em ponto. Eu mesmo confiro, andando devagar e acenando muito.

**Tarde**

- Estou fiscalizando o chafariz. Continua molhado. Excelente gestão da água.
- Preciso batizar a próxima obra da vila. Aconselhe seu prefeito!
  - *Praça do Cochilo.* (+4): O Tobias vai chorar de emoção! Se acordar para a cerimônia.
  - *Rua do Sanduíche.* (+3): O Tião merece! E eu mereço o sanduíche da inauguração. Aprovado!

**Noite**

- Os postes acenderam! Todo dia eu bato palmas. Alguém tem que prestigiar o serviço público.
- Os vagalumes só trabalham à noite. Pedi que viessem ao gabinete. Leve a rede, convença um deles!

**Amizade de 0 a 24**

- Meu lema é: ouvir a todos! Principalmente quem elogia o chapéu. O que achou do chapéu?
  - *Um chapéu de respeito!* (+4): Três votos e um elogio! Este é o melhor mandato da história!
  - *Um pouco grande.* (+2): É para caber as ideias. Por enquanto guarda um biscoito.
- Escolha a rede na aba de ferramentas, chegue de mansinho e use. Bicho nenhum gosta de correria. / Exceto a Mel. Mas a Mel não entra no álbum. Ela pediu. Eu neguei.

**Amizade de 25 a 59**

- Confidência de gabinete: metade dos meus papéis importantes são receitas de bolinho.
- Escrevi um discurso sobre você! Tem quarenta páginas. Quer o resumo?
  - *Quero o resumo.* (+4): "Gente boa." Pronto. As outras páginas são vírgulas.
  - *Quero inteiro!* (+5): Que coragem! Sente-se, traga um travesseiro. Página um: "Gente..."

**Amizade de 60 ou mais**

- Vou contar uma coisa sem microfone. Antes de você, eu discursava para o chafariz. / Ele é bom ouvinte. Mas você aplaude melhor.
- Fica decretado: hoje é o Dia da Nossa Amizade! Feriado! Ninguém trabalha! Ah, já é o quinto este mês.

**A partir de 3 bichos pegos**

- {n} bichos coletados! Vou criar o Ministério da Rede e nomear você, com direito a crachá de papel!

**A partir de 3 peixes pescados**

- {n} peixes! Passe na prefeitura e confira o álbum, pode ter prêmio esperando por você.

**Dica do objetivo**

- Ordem do dia, item único, lido com voz solene:
- Achei um papel no chapéu! Não é o que eu perdi, mas serve para você:

### Conversas: Nino

**Primeira conversa**

- Psiu, fala baixo! Tem um peixe do tamanho da prefeitura ali. Nino, o maior pescador daqui. / Pegue a vara na aba de ferramentas, vire pra água e use. Aí espere a boia AFUNDAR. / Tremidinha não vale! Tremidinha é peixe fofocando. Afundou, puxou!
- Opa! Nino, pescador. Já peguei um peixe tão grande que a foto dele pesava dois quilos. / Quer aprender? Vara na mão, de frente pra água. Só puxe quando a boia sumir. Paciência e bigode!

**Já conversaram hoje**

- Voltou! Enquanto isso peguei um deste tamanho. Não, maior. Abre mais os braços.
- Você perdeu! Uma baleia veio pedir autógrafo. Agorinha. Ninguém viu, que pena.
- Shhh... Estou negociando com um polvo. Ele tem oito contrapropostas.

**Manhã**

- De manhãzinha o peixe-palhaço aparece no mar. Ele me contou uma piada. Fiquei boiando.
- Acordo antes do sol. Uma vez acordei tão cedo que ainda era ontem.

**Tarde**

- Enquanto tem sol, o dourado anda pelo lago. Brilha tanto que eu pesco de olho fechado.
- Vi um peixe hoje. Adivinha o tamanho. Vai, pode exagerar, eu aguento.
  - *Do tamanho de um barco!* (+4): Finalmente alguém que entende! Mas o barco era filhote perto dele.
  - *De um dedinho?* (+2): De um dedinho... de GIGANTE. Quase, você quase acertou.

**Noite**

- De noite é que presta! Peixe-lua no mar ou no lago, polvo e até tubarãozinho no mar. / O tubarãozinho é raro. Eu já peguei nove. Tá, um. Tá, ele me soltou.
- Escuta... ouviu? Foi um peixe-lua bocejando. Ouvido treinado é outra coisa.

**Amizade de 0 a 24**

- Isca ajuda muito: o peixe morde mais rápido e vem coisa melhor. Vendo ali na barraca. / Não é propaganda. Tá, é propaganda. Mas é verdade!
- Teste de pescador: se fisgar uma bota velha, o que você faz?
  - *Procuro o outro pé.* (+4): Boa! Eu tenho onze botas e nenhum par. A busca continua!
  - *Devolvo com respeito.* (+3): Nobre. Vai que é a casa de alguém lá embaixo.

**Amizade de 25 a 59**

- Vou abrir um segredo: o meu recorde de verdade é uma sardinha média. Média pra pequena. / Mas ela LUTOU como um tubarão. Isso eu juro pelo bigode.
- A Dra. Olívia faz um tônico da sorte. Peixe morde rapidinho. Ela diz que é ciência. Eu digo que é magia.

**Amizade de 60 ou mais**

- Com você eu nem preciso aumentar a história. Pescar em boa companhia já é grande que chega. / Mas o peixe tinha três metros, isso tinha.
- Dei seu nome ao meu melhor anzol. É o único que nunca me deixou na mão.
  - *Que honra!* (+4): Honra é do anzol! Ele ficou até mais curvado, de tanta reverência.
  - *Agora ele pega tubarão?* (+5): Pega DOIS! Um em cada ponta! Você conta essa história melhor do que eu!

**A partir de 1 peixes pescados**

- Fiquei sabendo que você pescou! Já aumentei a história em dois metros. De nada.

**A partir de 10 peixes pescados**

- {n} peixes! Eu tenho mil. Quer dizer, uns trinta. Tá, você está quase me passando, para!

**A partir de 6 conchas**

- {n} conchas? Eu pesquei uma tão grande que tinha campainha.

**Dica do objetivo**

- Chega mais, que essa dica eu pesquei agorinha, está fresca:
- Um peixe me contou uma coisa sobre você. Um peixe ENORME. Disse assim:

### Conversas: Dra. Olívia

**Primeira conversa**

- Chegou paciente? Não? Que pena. Digo, que ótimo! Dra. Olívia, da farmacinha. / Resumo: vitamina faz correr, chá acalma os bichos, tônico atrai peixe, adubo cresce planta. / Dose certa: uma por vez. Dose de abraço: à vontade.
- Pulso ótimo, bochechas ótimas, curiosidade elevada. Diagnóstico: recém-chegança. Sou a Dra. Olívia. / Se os bichos fogem de você, tome o chá calmante. Quem toma é você. Eles é que relaxam.

**Já conversaram hoje**

- Consulta de retorno! Evolução do quadro: continua uma simpatia. Sem cura conhecida.
- Já nos falamos hoje. Repetir conversa não tem contraindicação. Prossiga.
- Eu estava contando comprimidos. Trezentos e... e... Vou recomeçar. Não é culpa sua. É 98% sua.

**Manhã**

- Bom dia. Corujas não deveriam abrir às oito. Escrevi uma carta de reclamação. Para mim mesma.
- Estou com um olho aberto e outro em horário de almoço. Fale com o da esquerda, por favor.

**Tarde**

- O Barnabé veio com dor de discurso. Receitei silêncio de oito em oito horas. Não tomou nenhuma dose.
- Pesquisa científica, responda com franqueza: qual o melhor remédio para um dia ruim?
  - *Uma boa soneca.* (+3): Eficácia de 91%. O Tobias é meu voluntário mais dedicado.
  - *Conversar com alguém.* (+5): Eficácia de 100%. E sem gosto de xarope. Anotado e sublinhado.

**Noite**

- Boa noite! Agora sim, meu cérebro abriu as persianas. Pergunte-me qualquer coisa! Rápido!
- Vagalumes só aparecem à noite. Pegue a rede e siga as luzinhas. É o meu exame de vista preferido.

**Amizade de 0 a 24**

- O adubo funciona na hora: fique de frente para a planta e use. Não funciona em vizinhos. O Tião tentou.
- Preciso de alguém para provar o xarope novo. Sabor: berinjela com esperança.
  - *Eu provo!* (+4): Bravura registrada! Efeito colateral: careta. Passa em sete segundos.
  - *Hoje, não.* (+2): Resposta sensata. Prova de que a sua cabeça vai muito bem.

**Amizade de 25 a 59**

- Estudei seus hábitos. Conclusão: você deveria comer mais frutas. O Chico me pagou zero para dizer isso.
- Sabe girar a cabeça para trás? Não? Pena. É ótimo para ver quem vem buscar xarope sem pagar.

**Amizade de 60 ou mais**

- Medi minha alegria quando você chega. O aparelho quebrou. Vou cobrar da prefeitura.
- Tenho uma receita só para você. Leia com atenção, minha letra é péssima. / "Uma visita por dia, por tempo indeterminado." Assinado: sua amiga Olívia.
  - *Vou seguir à risca!* (+5): Ótimo. Já me sinto melhor. Digo, você vai se sentir melhor.
  - *Tem genérico?* (+4): Rá! Não. Esta amizade é só original.

**A partir de 4 bichos pegos**

- {n} bichos! Se algum fugir muito, tome o chá calmante antes. Dura três horas. Cronometrei.

**A partir de 8 regas**

- Você regou {n} vezes. Seus pacientes de folha apresentam excelente hidratação.

**Dica do objetivo**

- Diagnóstico: falta do que fazer. Tratamento imediato:
- Prescrevo o seguinte, uma vez, sem mastigar:

### Conversas: Flora

**Primeira conversa**

- Oh... você chegou como a primeira pétala da prima... prima... ATCHIM! ...vera. Sou a Flora. / Tenho a floricultura e tenho alergia a flor. O amor é assim, faz os olhos lacrimejarem.
- Uma nuvem me contou que viria alguém. Ou era eu no espelho. Sou a Flora, encantada! / Leve um buquê e entregue a um vizinho. A amizade floresce na hora. Atchim! Assim, ó.

**Já conversaram hoje**

- Outra vez você, como a onda que volta à... à... ATCHIM! À praia. Quase saiu bonito.
- Eu estava escrevendo um poema. Só falta uma rima para "crisântemo". Falta há seis anos.
- Fique mais um pouquinho. As margaridas também pediram, só que mais baixo.

**Manhã**

- O orvalho é a noite se despedindo de cada folha. E molhando minha meia. Duas coisas verdadeiras.
- De manhã, as abelhas visitam as flores. Fique por perto com a rede e pise macio.

**Tarde**

- A borboleta azul é rara. Quando passa, eu prendo a respiração. Por poesia e pelo pó... pó... ATCHIM!
- Estou montando um buquê para o dia de hoje. Que flor combina com ele?
  - *Uma flor branca.* (+3): Branca, como a página antes da carta. O seu coração também sonha acordado!
  - *Todas juntas!* (+4): Um tumulto de cores! Um abraço com caule! Vou precisar de um lenço maior.

**Noite**

- As estrelas são flores que ninguém consegue podar. E não dão alergia! São perfeitas.
- Meu nariz descansa à noite. É quando eu cheiro as flores que não pude cheirar de dia. Rapidinho.

**Amizade de 0 a 24**

- Plantar é escrever uma carta para amanhã. Mas tem que regar, senão a carta não... ATCHIM! ...chega.
- Você conversa com as flores ou só olha com carinho?
  - *Converso, claro.* (+4): Eu sabia! A Pipoca grita com elas. Você deve ser do tipo que sussurra.
  - *Só olho.* (+3): Olhar também é regar um pouquinho. Só que não molha. Regue também, por favor.

**Amizade de 25 a 59**

- A Dra. Olívia quis curar minha alergia. Eu disse não. E se eu parasse de me emocionar junto?
- Experimente pôr vasos na entrada de casa. Uma porta com flor já diz "pode entrar" sozinha.

**Amizade de 60 ou mais**

- Terminei o poema! É sobre você. Desisti do crisântemo. Rimei você com... com... ATCHIM! / Bem, agora rima com isso.
- Se a nossa amizade fosse uma flor, qual seria?
  - *Uma que dura o ano todo.* (+5): Então vou plantar bem no meio da vila, onde bate sol e passa gente querida.
  - *Uma que faz espirrar!* (+4): Hihihi! A mais verdadeira de todas! Atchim! Viu? É ela!

**A partir de 3 plantas plantadas**

- {n} plantas nasceram das suas mãos. A ilha está de vestido novo e a culpa é sua.

**A partir de 1 presentes dados**

- Soube que você deu presente a alguém! Meu coração desabrochou. Meu nariz também. Atchim!

**Dica do objetivo**

- O vento soprou um segredo com o seu nome. Eu anotei numa pétala:
- Todo jardim começa com um passinho. O seu pode ser este:

### Conversas: Chico

**Primeira conversa**

- Olha a melancia, olha a alegria! Freguesia nova, que maravilha! Chico, do hortifruti, às ordens! / Coma uma fruta e saia correndo: dá um gás danado! Testado por mim. Corri até a esquina. Uma vez.
- Chega mais, não se acanhe! Eu sou o Chico, vendo fruta e dou risada de graça! / Fruta boa também é presente: dê uma para um vizinho e veja o sorriso amadurecer.

**Já conversaram hoje**

- Voltou pra pechinchar? Olha que eu deixo tudo pela metade... da conversa!
- Freguesia que volta vale por duas! Cuidado, que assim eu cobro meia-entrada no abraço!
- Contei uma piada pra banana. Ela rachou o bico. Digo, a casca.

**Manhã**

- Bom dia, bom dia! Quem madruga pega a pera mais macia!
- Arrumei as laranjas em pirâmide. A Mel passou correndo. Agora são laranjas em liberdade.

**Tarde**

- Olha a banana, a semana inteira bacana! Tá, essa rima estava verde. Volta amanhã, que ela amadurece.
- Me ajuda com um pregão novo! Qual vende mais?
  - *"Uva que é uma luva!"* (+4): Uma luva! Não faz sentido nenhum e eu já quero comprar! Genial!
  - *"Fruta boa, sem garoa!"* (+3): Boa! E quando garoar, eu vendo guarda-chuva de melancia!

**Noite**

- Fechei a banca e a garganta. Agora só falo baixinho: olha o melão... olha o colchão...
- De noite eu conto frutinhas pra dormir. Chego em doze e levanto pra comer. É um ciclo.

**Amizade de 0 a 24**

- Dica de graça, que hoje é promoção: sacuda as árvores todo dia! Eu finjo que não é concorrência.
- Pergunta que separa famílias: melancia com ou sem semente?
  - *Com semente!* (+4): Isso! Senão ninguém disputa quem cospe mais longe! O recorde é da Dra. Olívia, acredita?
  - *Sem semente.* (+3): Gente prática! Menos semente, mais dente! Opa, rimou!

**Amizade de 25 a 59**

- O Tião compra minhas frutas pro suco dele. A gente briga pelo preço e almoça junto depois.
- Me chamaram de barulhento. EU? Só porque o eco da ilha pediu demissão?

**Amizade de 60 ou mais**

- Guardei o morango mais bonito pra você. Aí vi que ele estava muito bonito. Aí... desculpa. Estava ótimo.
- Falando sério, sem rima: você é da família da banca. Pode até arrumar a pirâmide.
  - *A de laranja?* (+5): A de laranja! A sagrada! Se cair, a gente culpa a Mel. Combinado?
  - *Você, sem rima?* (+4): Não aguentei nem um minuto! Sua amizade é um docinho, melhor que pudinzinho!

**A partir de 5 frutas colhidas**

- {n} frutas colhidas! Desse jeito você abre uma banca do lado da minha. Do lado não! Mais pra lá!

**A partir de 3 presentes dados**

- Já deu {n} presentes! Coração desse tamanho nem cabe na minha balança!

**Dica do objetivo**

- Olha a dica, fresquinha, colhida de manhãzinha!
- Leve um conselho e pague zero! Só hoje, porque eu quero!

### Conversas: Tião

**Primeira conversa**

- Ah... oi. Desculpa o tamanho. Eu sou o Tião. Faço lanche. Você... já comeu hoje? / Comer dá ânimo pra correr mais. E, se for junto com alguém, dá ânimo no resto também.
- Oi. Eu ensaiei essa parte. "Boas-vindas, pessoa nova." Pronto. Sou o Tião, da barraca de lanches. / Se um vizinho estiver tristinho, leve um lanche de presente. Comigo sempre funciona.

**Já conversaram hoje**

- Você voltou... Que bom. Eu cortei o pão em formato de coração. Sem querer. Quase sem querer.
- Oi de novo. Eu não sabia se dava tchau antes, então fiquei acenando até agora.
- Desculpa, estava conversando com a massa. Ela cresce melhor com elogio.

**Manhã**

- Bom dia... O cheiro de pão me acordou. Fui eu que fiz o pão. Então eu me acordei.
- O Nino já pediu o de sempre: sanduíche de peixe, sem o peixe. Diz que é por respeito aos colegas.

**Tarde**

- Uma joaninha pousou no meu avental. Parei de trabalhar duas horas pra não incomodar.
- Inventei um sorvete. Só tenho vergonha de mostrar. Quer adivinhar o sabor?
  - *Morango com nuvem?* (+5): Eu... ia dizer só morango. Mas agora vai ser com nuvem. Obrigado.
  - *Me conta!* (+3): É de... silêncio com baunilha. Falei. Nossa, que alívio.

**Noite**

- Os sapos cantam no lago à noite. Eu canto junto, bem baixinho. Um deles desafina. Acho que sou eu.
- Não gosto muito do escuro. Mas o escuro parece gostar de mim. Então eu tento ser gentil.

**Amizade de 0 a 24**

- Muita gente acha que eu sou bravo. É a sobrancelha. Por dentro eu sou recheio.
- Posso perguntar? É importante. Pão com casca ou sem casca?
  - *Com casca.* (+3): Quanta coragem. Eu também gosto. A casca só quer proteger o miolo.
  - *Sem casca.* (+3): Entendi. Eu guardo as casquinhas pros passarinhos. Todo mundo sai ganhando.

**Amizade de 25 a 59**

- Adoro ver o que mudam dentro de casa. Lá na sua tem um botão de editar, né? Ponha a mesa perto da luz.
- O caracol do bosque anda no meu ritmo. Passeamos juntos ontem. Três passos. Foi lindo.

**Amizade de 60 ou mais**

- Coloquei você no cardápio. Quer dizer, seu nome! Num lanche! Ai, que susto que eu me dei.
- Eu queria dizer uma coisa, mas fico com vergonha. Posso dizer em sanduíche?
  - *Pode, claro.* (+5): Então toma. Pão, queijo e "gosto muito de você". O último ingrediente é segredo.
  - *Eu também gosto de você.* (+5): Oh. Oh, não. Vou chorar na maionese. De felicidade. Só um minutinho.

**A partir de 2 presentes dados**

- Você já deu {n} presentes... Eu fiz um bolinho só de pensar nisso. Depois fiz mais seis.

**A partir de 12 conversas**

- Você conversou {n} vezes com o pessoal. Eu contaria nos dedos, mas comecei a suar.

**Dica do objetivo**

- Ahn... posso dar uma ideia? Se não gostar, a gente finge que eu tossi.
- Escrevi uma dica num guardanapo. Tem um pouco de mostarda, mas dá pra ler:

### Conversas: Mel

**Primeira conversa**

- OI! Eu sou a Mel! Você corre? Eu corro! Vamos correr? Espera, primeiro oi! Já falei oi? OI! / Se cansar, coma uma fruta! Ou tome vitamina! Aí você corre quase igual a mim! QUASE!
- Cheiro novo! Cheiro novo! É você! Sou a Mel, dou cem voltas no chafariz por dia! / Conheço todo bicho da ilha! Pra pegar um, use a rede e vá devagarinho. Eu não sei ir devagarinho!

**Já conversaram hoje**

- Você! Você de novo! Dei nove voltas só esperando esta hora!
- O que eu ia dizer mesmo? Ah, é! Eu... OLHA, UM PASSARINHO!
- Aposta corrida até ali? Já fui e já voltei! Ganhei! Você foi muito bem também!

**Manhã**

- Já corri a praia, a vila, o bosque e a praia de novo porque esqueci que tinha corrido a praia!
- Volta um: chafariz! Volta dois: chafariz! Volta três: caí no chafariz! Melhor volta!

**Tarde**

- O caranguejo da areia corre de lado! DE LADO! Passei a tarde treinando e só bati em árvore!
- Brincadeira! Eu escondo um graveto e você adivinha onde está! Pronto! Onde?
  - *Atrás de você.* (+4): COMO VOCÊ SABE? Ah, é o meu rabo segurando! Traidor abanador!
  - *Na sua boca.* (+5): Mãmãm! Quer dizer: não! Ops, caiu. Que cabeça genial!

**Noite**

- À noite eu corro na ponta da pata pra não acordar ninguém! O Tobias acordou. Foi mal, Tobias!
- Vagalume! Vagalume! Ele acende, eu pulo! Ele apaga, eu caio! Com a rede deve ser mais fácil!

**Amizade de 0 a 24**

- O sapo e a libélula moram no lago! Pule comigo! Tá, sem pular, que a libélula é medrosa!
- Você joga bolinha ou busca bolinha? Só existem dois tipos de gente!
  - *Eu jogo!* (+4): E EU BUSCO! A gente é uma dupla perfeita! Isto é o destino! Joga! JOGA!
  - *Eu busco!* (+4): Então quem joga? O Tião joga! Uma vez ele jogou tão longe que caiu ontem!

**Amizade de 25 a 59**

- O prefeito me deu multa por excesso de velocidade! Eu corri pra pagar e levei outra!
- Enterrei um tesouro pra você! Só não lembro onde! Cave por aí com a pá! Uma hora acha! Ou não!

**Amizade de 60 ou mais**

- Sabe quando eu fico parada? Nunca! Mas do seu lado eu fico um pouquinho. Olha. Um... dois... DEU!
- Você é a minha pessoa preferida de duas pernas! E a Pipoca! E o Nino! Mas VOCÊ!
  - *Você também, Mel!* (+5): AAAH! Volta da vitória! Já volto! VOLTEI! Foi a melhor volta de todas!
  - *E de quatro pernas?* (+4): De quatro é a mesa do Tião! Ela nunca se mexe e sempre tem comida!

**A partir de 3 bichos pegos**

- Você pegou {n} bichos! Eu peguei zero! Mas assustei uns duzentos! Somos uma equipe!

**A partir de 4 blocos erguidos**

- Você fez mais chão! MAIS CHÃO! Sabe o que é isso? PISTA! Obrigada, obrigada, obrigada!

**Dica do objetivo**

- Farejei uma missão! Tem cheirinho de aventura! E um pouco de queijo!
- Rápido, rápido, uma ideia, antes que eu veja um passarinho!
