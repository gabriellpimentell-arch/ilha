# 05. A construir: plano, preparação e equipe

Parte 2 do prompt mestre: **o que o criador confirmou e ainda não foi construído.** A história em si está em [06-historia.md](06-historia.md).

> **Situação em 26/12/2026: construído na versão 1.0.** O criador mandou começar com um pedido mais novo, a [08](08-ilha-nova.md), que vale sobre a 06 e sobre este plano. O texto abaixo fica como o que foi combinado; as seções 5 e 6 (ondas e 21 agentes) não valem mais: ver [equipe.md](../equipe.md).

| Etapa | Situação |
| --- | --- |
| A1. Comprimir os modelos | **Feito.** O jogo foi de cerca de 32 MB para perto de 9 MB |
| A2. Guardar e trazer a ilha | **Feito**, no menu (nas Opções do jogo, não conferido pelo Diretor). Os "dois lugares" viraram as duas ilhas: a vila pronta e a Ilha do Recomeço. Falta testar em celular de verdade |
| B. História | **Feita como na 08**, não como na 06. Falta o criador jogar e aprovar |
| Plaquinha que só move | **Feita**, trancada até 5 construções depois do porto |
| C. Tecnologia | Continua no navegador |

Marcas: **[criador]** pedido ou confirmação dele. **[escolha da equipe]** detalhe que ele não disse; pode mudar sem mudar a ideia.

## 1. O que está confirmado

| Ponto | O que foi perguntado e ele aceitou |
| --- | --- |
| Tecnologia | Continuar no navegador, comprimir os modelos e criar o botão de guardar a ilha em arquivo |
| Sugestões 6 a 12 do Crítico | Pedidos diferentes, cama de folhas e hóspedes, mar que traz material, pá que ajuda, chegada misturada, inauguração, prefeitura em duas etapas |
| Plaquinha na história | Só move as coisas; a terra é com a pá |

**A ordem:** A, preparação; depois B, história. C não é obra: é a decisão que vale para as duas.

| Etapa | O quê | Onde ler |
| --- | --- | --- |
| **A1** | Comprimir os modelos | seção 2 |
| **A2** | Guardar minha ilha e trazer de volta | seção 3 |
| **B** | A história da ilha | [06-historia.md](06-historia.md) |
| **C** | Tecnologia decidida | seção 4 |

## 2. A1. Comprimir os modelos

**Pedido:** o criador perguntou se devia mudar de tecnologia; o parecer foi ficar e comprimir antes. Ele aceitou.

**O que o jogador percebe:** o jogo abre mais rápido. **Nada muda na aparência.**

**Números**

| | Hoje | Meta |
| --- | --- | --- |
| Modelos | 22,4 MB | perto de 6 MB (ensaio: 6,1) |
| Jogo inteiro | cerca de 32 MB | perto de 10 MB |

**Como fazer**
1. Fotografar antes: as mesmas cenas, na mesma hora, com o mesmo giro.
2. Comprimir numa etapa automática da montagem. Os modelos originais continuam guardados inteiros.
3. O programa que descomprime vai junto no arquivo: o jogo continua abrindo sem internet.
4. Fotografar depois e comparar lado a lado.
5. **Se a imagem piorar à vista, reduzir a compressão**, começando pelo modelo que piorou. A beleza vale mais que chegar em 10 MB.

**Fotos obrigatórias:** rosto do jogador e dos 12 vizinhos de perto; casa de frente e de costas; prefeitura; as duas barracas; uma árvore de cada fruta; as seis flores; vaca e galinha; sala da casa; prefeitura por dentro; vila de longe; tudo de dia e à noite, e uma no inverno.

**Onde costuma dar errado:** degradê de cor que vira faixa; fresta entre telhas; sombra das copas dura; olho fora do lugar; dedo torto; nome de peça que some e para a animação; cabelo e roupa que não encaixam.

**Não fazer:** tirar detalhe dos modelos, trocar cor por imagem, exigir internet, demorar mais para abrir no celular do que hoje.

**Pronto quando**
- [ ] Ninguém distingue as fotos de antes e depois a olho nu; o criador viu os pares.
- [ ] Todos os testes de regras, modelos e navegador passam, com as mesmas contas de triângulos.
- [ ] O tamanho final e o tempo para abrir estão medidos e anotados.
- [ ] Ilhas salvas abrem iguais.
- [ ] Abre sem internet.

## 3. A2. Guardar minha ilha e trazer de volta

**Pedido:** guardar a ilha em arquivo e poder trazê-la de volta. Hoje ela só existe naquele navegador (parte 04, seção 10).

### Onde ficam os botões [escolha da equipe]
- Na aba **Opções, Jogo**: **Guardar minha ilha** e **Trazer uma ilha de volta**, logo abaixo de "Voltar para casa".
- No **menu principal**, dentro de Opções; e, sem ilha nenhuma, um terceiro botão "Trazer uma ilha".
- Nada novo na tela do jogo.

### Guardar
1. Toca em **Guardar minha ilha**.
2. O jogo salva o momento e baixa um arquivo: `minha-ilha-dia-23.json`. No celular, abre a janela do aparelho para escolher onde guardar.
3. Aviso: "Ilha guardada! Procure por minha-ilha-dia-23 nos seus arquivos."

**No arquivo:** tudo o que o jogo salvo tem, a versão do jogo, a data e o dia da ilha. **Não vai** nome da pessoa, aparelho nem opções de som e tela.

### Trazer de volta
1. Toca em **Trazer uma ilha de volta** e escolhe o arquivo.
2. O jogo confere **antes de mexer em qualquer coisa**.
3. Mostra um cartão: "Encontrei uma ilha: dia 23, 1.240 moedas, com a vila pronta." E o aviso: "A sua ilha de agora, no dia 8, sai do lugar."
4. Três botões: **Guardar a de agora e trocar** (o marcado), **Trocar sem guardar**, **Deixar como está**.
5. A tela escurece e abre na ilha escolhida, com o jogador onde estava.

### Quando dá errado

| Situação | O que aparece |
| --- | --- |
| Arquivo estragado, vazio ou de outra coisa | "Não consegui ler esta ilha. A sua de agora continua inteirinha." |
| Ilha de uma versão mais nova do jogo | "Esta ilha é de uma versão mais nova do jogo. Atualize o jogo e tente de novo." |
| Navegador não deixou baixar | "O navegador não deixou guardar o arquivo. Tente em outro navegador." |
| Pessoa fechou a janela de escolher | Nada muda, sem aviso |
| Falta de espaço ao trocar | Volta à ilha de antes e avisa |

A ilha de agora só é substituída depois que a outra foi lida, conferida e gravada por inteiro.

### A vila pronta da 0.9
Quem tem a vila de hoje e quer começar a história **não pode perdê-la**.
- **Novo jogo** com ilha salva pergunta: "Começar uma ilha nova? A sua vila, no dia 40, fica guardada, e você pode voltar a ela." Botões: **Começar**, **Guardar em arquivo também**, **Ficar com a minha**.
- O navegador passa a ter **dois lugares: a ilha de agora e a ilha guardada** [escolha da equipe]. O menu mostra "Voltar à ilha guardada (dia 40)". Voltar **troca as duas de lugar**: nenhuma se perde.
- Já existe uma guardada e a pessoa pede outra nova: o jogo diz qual sai e oferece o arquivo antes.
- Vila da 0.9 e ilha de história usam o mesmo tipo de arquivo; ao abrir, cada uma continua com as suas regras.

**Ilhas antigas:** arquivo de qualquer versão, da 0.2 em diante, passa pela mesma conversão de hoje.

**Som:** o de abrir e fechar janela; ao terminar, o de objetivo. **Teclado:** setas, Enter, Esc. **Toque:** botões de 44 pontos ou mais.

**Não fazer:** conta, senha, nuvem, link público, apagar sem perguntar, abrir arquivo que rode código.

**Pronto quando**
- [ ] Guardar, começar outra, trazer de volta: a ilha volta idêntica, item por item.
- [ ] O arquivo do computador abre no celular e o contrário.
- [ ] 20 arquivos estragados de jeitos diferentes não mudam nada na ilha de agora.
- [ ] A vila 0.9 vai para guardada, a história começa, e a troca funciona nos dois sentidos três vezes seguidas.
- [ ] Funciona em celular de verdade, Android e iPhone. Enquanto não testar, escrever "não testado".

## 4. C. Tecnologia decidida
**Continua no navegador**, com as mesmas ferramentas de hoje. Motivos do parecer: a equipe constrói, testa e fotografa sozinha; o criador só abre o jogo; trocar agora seria refazer quase todo o código no meio da história.

- **Aplicativos de PC e Android [criador, 25/12/2026]:** o mesmo jogo embrulhado, instalado por fora das lojas, que busca sozinho a versão nova no GitHub. Ver `docs/aplicativos.md`. **O de Android está parado, a pedido dele, até ele retomar.** **Loja, só na hora de vender.**
- **Sinais para reabrir a conversa:**
  1. Já com os modelos comprimidos, o jogo travar num celular simples **de verdade**.
  2. Um console virar meta.
- Se acontecer: um **ensaio pequeno em Godot** antes de decidir. Unity é a segunda opção. Ninguém troca de tecnologia sem o criador confirmar.
- Falta para saber: medir em celular simples, celular comum, tablet e computador fraco.

## 5. Ordem de trabalho
Uma onda só começa quando a anterior foi testada e aprovada pelo Diretor. **[escolha da equipe]**

| Onda | Entrega | O criador vê |
| --- | --- | --- |
| 1 | A1 e A2 | Fotos lado a lado; guarda e troca a ilha |
| 2 | Regras da história, com peças provisórias, jogadas do começo ao fim por teste automático | Um vídeo ou fotos do caminho |
| 3 | História do começo à casinha, com arte final | **Joga** |
| 4 | Porto, barquinho, Flora, Zeca e fazendinha | **Joga** |
| 5 | Os outros vizinhos, prefeitura completa, chafariz, inaugurações | **Joga até a vila completa** |
| 6 | Falas, sons, objetivos, aparelhos de verdade, ilhas antigas | Versão final |

## 6. O que cada um dos 21 agentes faz
Cada arquivo tem **um dono só** nesta obra. Precisa de algo no arquivo de outro? Escreve no relatório, e o dono faz. Com asterisco, arquivo novo [escolha da equipe]. `historia.js`, `ilhota.js` e `barco.js` ainda só existem no rascunho. **Ninguém mexe no deserto** (`src/deserto.js`, `src/combate.js`, `src/monstros.js`, `blender/deserto.py`) até o criador responder.

| Agente | O que faz | Arquivos só dele |
| --- | --- | --- |
| **1 Diretor do Jogo** | Abre e fecha cada onda, olha as fotos, devolve o que não está bom, leva ao criador | Nenhum de código |
| **2 Interiores** | Sala da prefeitura em duas fases (abrigo com camas de folhas; sala completa); espaço dos hóspedes | `src/data/rooms.js`, `src/rooms.js`, `src/interior.js`, `blender/lojas.py`, `blender/moveis.py` |
| **3 Exteriores** | Ruína da prefeitura, com telhado e completa; porto; aparência do terreno em obra; ilhazinha bonita; terra nova que nasce com grama | `blender/objetos.py`, `blender/flora.py`, `blender/folhas.py`, `src/terrain.js`, `src/grass.js`, `src/sky.js`, `src/clima.js`, `src/material.js` |
| **4 Simulação** | Quem está na ilha, onde espera, onde dorme, rotina em ilha inventada pelo jogador; plateia da inauguração; bichos no cercado que ele fizer | `src/npc.js`, `src/data/npcs.js`, `src/critters.js`, `src/fazenda.js` |
| **5 Sistemas** | Galho, pedra, madeira, bancada, ferramentas, obras, pá que ajuda, mar que traz, árvore que descansa, conferência de cada pedido | `src/historia.js`, `src/systems.js`, `src/interact.js`, `src/tempo.js`, `src/fishing.js`, `src/bag.js`, `src/shop.js` |
| **6 Roteirista** | Pedido, lembrete, dica, agradecimento e inauguração dos 11 visitantes e do prefeito; revisão das falas antigas | `src/data/dialogues.js`, `src/data/falas-historia.js`* |
| **7 Personagens** | Malinha dos visitantes, prefeito preocupado e aliviado | `blender/personagens.py`, `blender/bichos.py`, `src/face.js`, `src/outfit.js` |
| **8 Progressão** | Ordem dos passos, o que cada um abre, presentes, os 29 objetivos na história | `src/data/historia.js`, `src/data/goals.js`, `src/progress.js`, `src/data/vila.js` |
| **9 Economia** | Itens novos, quanto pede cada receita e obra, preços | `src/data/items.js` |
| **10 Level** | Ilhazinha, regras de onde cabe, terreno sobre a água, porto e píer, plaquinha que só move, mapa que mostra a obra | `src/data/ilhota.js`, `src/data/map.js`, `src/data/buildings.js`, `src/world.js`, `src/editor.js`, `src/editor.css`, `src/mapview.js`, `src/mapa.css`, `src/mapa/` |
| **11 Engenheiro-chefe** | Compressão, guardar em arquivo, desenho, desempenho e junção de tudo | `tools/build.mjs`, `tools/serve.mjs`, `tools/foto.cjs`, `tools/vitrine.*`, `blender/lib.py`, `src/core.js`, `src/assets.js`, `src/save.js`, `src/main.js`, `src/device.js`, `src/props.js` |
| **12 Movimento** | Golpes de machadinho e picareta, martelar, barquinho, câmera da chegada e da inauguração, deitar na cama de folhas | `src/anim.js`, `src/player.js`, `src/camera.js`, `src/empunha.js`, `src/barco.js` |
| **13 Objetos** | Bancada, galho, pedrinha, cama de folhas, machadinho, picareta, pedaço de ponte, estacas, fita, barquinho; ícones de tudo | `blender/historia.py`*, `blender/barracas.py`, `blender/praca.py`, `blender/alvenaria.py`, `src/pontes.js`, `src/cercas.js`, `src/icons.js`, `src/icones/` |
| **14 Pesquisa** | Como jogos calmos dosam material e ensinam a primeira ferramenta; só referência, com fontes | Nenhum |
| **15 Agrimensor** | Portas acessíveis, passagem de 1 m, obra que cabe, em 50 ilhas inventadas | Nenhum; relata ao 10 e ao 18 |
| **16 Crítico** | Joga cada onda e diz ao criador o que está chato | `docs/ideias.md` |
| **17 Prompt** | Atualiza estas páginas a cada resposta e a cada entrega | `docs/prompt/` |
| **18 Testes** | Joga cada onda em computador, celular e tablet; a história do começo ao fim em 10 arrumações da ilha; ilhas antigas | `tests/`, `.github/workflows/jogo.yml` |
| **19 Telas e Menus** | Janela Fazer, janela da obra, botões da pá, menu, tela de guardar e trazer a ilha | `src/ui.js`, `src/menu.js`, `src/options.js`, `src/index.html`, `src/style.css`, `src/menu.css` |
| **20 Som e Música** | Sons de machadinho, picareta, martelo, barquinho e chegada; música da ilhazinha e da inauguração | `src/audio.js` |
| **21 Aplicativo de PC** | Cada onda aprovada chega ao aplicativo; o jogo mais leve deixa a atualização mais rápida | `app/pc/`, `app/comum/`, `tools/publica.mjs`, `tools/solta.sh`, `.github/workflows/app-pc.yml` |

**Quem espera quem, na onda 2:** 9 (itens) e 8 (passos) entregam os dados; 10 (mundo) e 5 (regras) constroem em cima; 11 junta e 18 testa. Arte (2, 3, 7, 13), falas (6), movimento (12), telas (19) e som (20) trabalham ao mesmo tempo, porque nenhum arquivo se repete.

**Conflito de fronteira:** o objetivo dos pedidos fica nos dados do 8; a **conferência** (tem laguinho? o caminho chega?) fica com o 5; o texto, com o 6.

## 7. Conferência final da parte 2
- [ ] Uma criança chega à casinha sem ajuda.
- [ ] Do primeiro galho à vila completa, um teste automático joga tudo, em pelo menos 10 arrumações diferentes da ilha.
- [ ] Vender, gastar, soltar ou enterrar qualquer coisa nunca trava a história.
- [ ] Nenhuma terra aparece sozinha.
- [ ] Todo pedido tem jeito de cumprir só com o que já foi liberado.
- [ ] Quase sempre há dois pedidos; nunca dois com a mesma brincadeira.
- [ ] Fechar e abrir o jogo em qualquer passo, até no meio da inauguração e com o barco a caminho, não perde nada.
- [ ] Ilhas da 0.2 à 0.9 abrem iguais, com a plaquinha de sempre.
- [ ] Na história, a plaquinha não tem botão de terra, praia, água, relevo, piso nem ponte.
- [ ] Nenhum vizinho fala de quem ou do que ainda não existe.
- [ ] Tela limpa em computador, celular em pé e deitado, e tablet.
- [ ] Limites de desempenho da parte 04 respeitados com a vila completa.
- [ ] Jogo perto de 10 MB, bonito como antes.
- [ ] O criador jogou e aprovou.
