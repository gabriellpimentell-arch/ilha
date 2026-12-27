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
| Tronco do jogador recebia a manga | Peças de roupa com o mesmo nome em partes diferentes: o cache de `outfit.js` usa parte + peça + cor. |
| Chiquinhas pareciam abas achatadas | Mechas de cabelo em gota (grossas no meio), com 10 lados. |
| Estante tapava o guarda-roupa | Ao trocar de roupa, o jogador vai para um ponto livre na frente da câmera. |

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

## Versão 0.2 — formas suaves, rosto em sprite e guarda-roupa (2026-12-20)
**Pedido do criador:** "dê uma suavizada nos polígonos", "no guarda roupa dentro da casa seja possível mudar o visual do personagem, como cabelo, roupa e calça" e trocar olhos, bochechas e bocas em 3D por "expressões em forma de sprite".

**O que mudou:**
- Formas redondas com mais lados e sombreamento suave em todos os modelos (`LADOS` e `SUAVE` em `blender/lib.py`); quinas de móveis arredondadas.
- Olhos, bocas e bochechas viraram desenhos num atlas: 6 olhos, 7 bocas (a da coelha com dentinho) e 3 bochechas. Piscar, falar, esforço, risada e sono trocam o desenho. Os vizinhos também.
- Guarda-roupa ("Trocar de roupa"): 5 penteados, 4 blusas e 3 calças, 8 cores cada. A janela fica do lado (embaixo no celular), a câmera chega perto, e o visual é salvo.
- Saves antigos abrem com o visual padrão.

**Arquivos:** `blender/lib.py`, `blender/personagens.py`, `blender/objetos.py`, `assets/*.glb`, novos `src/face.js` e `src/outfit.js`, `src/anim.js`, `src/assets.js`, `src/player.js`, `src/ui.js`, `src/camera.js`, `src/interior.js`, `src/save.js`, `src/style.css`, `tests/check.mjs`, novos `tools/vitrine.js` e `tools/vitrine.mjs`, `CLAUDE.md`, `docs/design.md`.

**Conferido:** `tests/check.mjs` sem erros; navegador sem erro de console; guarda-roupa por clique e Esc em tela 1280x720 e 390x844; visual mantido depois de recarregar; cerca de 33 dias simulados sem erro.

**Peso (vista inicial, contando a sombra):** de cerca de 31 mil para 43 mil triângulos; desenhos de 101 para 94 (o rosto é uma peça só). Mais longe, até ~103 desenhos.

**Pendências:** testar em celular de verdade; os sons continuam sem ser ouvidos; criaturas (pato, passarinho, caranguejo) mantêm olhos em 3D.

## Versão 0.3 — vila, coleta e casa editável (2026-12-23)
**Pedido do criador:** inventário em bloquinhos; tirar a barra de baixo e deixar as opções de blocos só com a pá; mapa maior com vila, lojas, prefeitura e prefeito, pescador e pesca; coletar todos os bichos com animação da bolsinha; mais pisos, roupas, cabelos e olhos; editar a casa; personagens melhores com mão de luva.

**O que mudou:** tudo do `docs/contrato-0.3.md`. Saves da 0.2 são convertidos: ilha antiga, moedas, itens e amizades continuam.

**Correções da integração:** o que tapa o jogador abre um furo pontilhado; na conversa o jogador fica ao lado do vizinho; o cenário fora da tela não é mais desenhado; no guarda-roupa o personagem olha para a câmera; luz do chão mais quente (o queixo ficava esverdeado).

**Lições:**
- Movimento de cena usa o `dt` do jogo, nunca `setTimeout` ou relógio real: senão trava com a aba oculta e quebra o teste.
- `frustumCulled = false` em instâncias desenha tudo, também na sombra: compacte pelo que a câmera vê.

**Pendências:** testar em celular e computador fraco de verdade; ouvir os sons; andar por trás de prédio alto depende do furo.

## Versão 0.4: lojas por dentro e mochila nas costas (2026-12-23)
**Pedido do criador:** interiores nas lojas e na prefeitura, com atendimento dentro e o prefeito lá dentro; a bolsa vira "uma bolsa normal", atrás, que abre nas costas e recebe o item sem o boneco abri-la na frente.
- Quatro salas próprias, com dono que entra e sai pela porta no horário. Balcão vazio vira autoatendimento.
- Mochila com alças; coletar não trava mais o jogador.
- Testes: seção `salas` em `check.mjs`; cenário `expediente` em `jogo.cjs`; `lojas`, `prefeitura` e `conversas` passam por dentro.
- Regra aprendida: peça sobre a roupa (alça) precisa de folga para a roupa mais grossa (moletom, vestido); conferir em todas.

## Versão 0.4.1: locomoção natural (2026-12-23)
**Pedido do criador:** a movimentação "está um pouco estranha", deixar "o mais natural possível".
- Passada refeita: pé de apoio na velocidade do chão, pé no ar levanta, corpo com peso, braços soltos, cabeça firme. Vale também para os vizinhos.
- Direção: anda para onde o corpo aponta; arranca, freia, inclina na curva e olha antes de virar.
- Medido em `tests/jogo.cjs` (cenário `andar`): deslize do pé de 95% para 36% andando e de 90% para 40% correndo.
- Regra aprendida: com perna curta, passo longo patina. Aumentar o ritmo e o ângulo da perna, não o comprimento do passo.

## Versão 0.5: vegetação nova (2026-12-23)
**Pedido do criador:** plantas, árvores e grama "muito sem graça"; o limite de polígonos foi retirado para melhorar ao máximo.
- Todas as plantas refeitas folha por folha e pétala por pétala (`blender/flora.py`): árvore em dois desenhos, arbusto florido e hortênsia, pinheiro, palmeira, muda, broto, seis flores e vaso. Fachadas e floricultura também.
- Gramado 3D (`src/grass.js`): altura e cor por tipo de grama, vento em rajadas, abre onde alguém pisa, brilha sob os postes; florzinhas, samambaias e cogumelos de enfeite.
- Cada planta varia de tom, tamanho e giro. Folhas tremem com o vento.
- Peso: vista mais cheia foi de ~168 mil para ~550 mil triângulos (com sombra). Em toque o gramado começa em 70%; se o quadro passar de 36 ms por 3 s, ele rareia sozinho.
- Regra aprendida: folhagem fica macia quando a normal é a do volume, não a da folha. Luz somada no chão precisa ser somada também no que cresce sobre ele.
**Pendências:** medir quadros por segundo em celular e computador fraco de verdade.

## Versão 0.6: casas e pedras (2026-12-23)
**Pedido do criador:** melhorar também as casas e as pedras.
- Telhados com telhas uma a uma, testeira e cumeeira; rodapé e arcos de pedra, tijolos aparentes, chaminés de tijolo, portas de tábuas com ferragens, janelas com cortina e venezianas, heras floridas, lanternas. Vale para casas, lojas e prefeitura (`blender/alvenaria.py`).
- Três desenhos de rocha talhada com musgo de folhinhas.
- Peso: vista mais cheia ~685 mil triângulos. Sombra dos prédios só com as partes grandes; detalhe virado para o norte é apagado.
- Regra aprendida: conferir o sentido das faces em toda superfície gerada (face invertida some no jogo). O teste `bichos` falhava às vezes porque a borboleta voa alto sobre as árvores; agora espera ela descer.
**Pendências:** medir quadros por segundo em aparelho de verdade.

## Versão 0.7: repaginada geral, em equipe (2026-12-24) — jogável, com revisão pendente
**Pedido do criador:** grama, pisos, objetos do mapa e barracas melhores; mais pisos, mapa maior, mais frutas; menu principal; janela única com abas; tela limpa; ícones novos; ajuste automático ao aparelho. Trabalho dividido entre agentes (`.claude/agents/`, 15 fichas do criador adaptadas + 5 dedicadas). Contrato: `docs/contrato-0.7.md`.
- **Mundo:** ilha 64x64 (+48% de terra) com pomar, praia e píer a leste e praia rosa. Save v3; os da 0.2 e da 0.3 a 0.6 são convertidos.
- **Frutas:** laranjeira, pereira, cerejeira, pessegueiro e bananeira, com sementes no hortifruti; três objetivos novos.
- **Chão:** 20 pisos redesenhados no shader (8 novos), com bordas irregulares entre eles; água nova. Gramado novo.
- **Objetos:** banco, poste, baú, chafariz, correio, barril, caixote, cercas, placa, guarda-sol, concha, cadeira e luminária (`blender/praca.py`, `moveis.py`); barracas de lanche e de peixe (`blender/barracas.py`).
- **Tela:** só o relógio com sol ou lua. Janela com Mochila, Coleção (com catálogo de todos os itens), Mapa, Objetivos e Opções. Menu principal. Detecção de computador, celular e tablet (`device.js`), opções fora do save (`options.js`). Todos os ícones refeitos; mapa ilustrado (`mapview.js`).
- **Testes:** cenários novos `menu`, `janela`, `frutas`, `tablet`, `celular_pequeno`.

**O criador pediu para parar aqui e continuar depois. Pendências, em ordem:**
1. **Desempenho:** parte das vistas passa do teto do teste (`desempenho` reprova), e o chão novo custa mais na placa de vídeo. Trabalho começado e não testado no branch `v7-tecnico` (só `src/props.js`); não juntar sem conferir.
2. **Revisão do Diretor do Jogo:** foi interrompida antes do resultado. Refazer com fotos, item por item do pedido.
3. `celular_pequeno` (320x568): a lista do guarda-roupa passa 1 px da tela, às vezes.
4. `docs/JOGO.md` ainda descreve a 0.6.
5. Testar em celular, tablet e computador fraco de verdade; ouvir os sons.

**Lições:** cada agente numa cópia (git worktree) com arquivos próprios juntou sem nenhum conflito. Com os quadros parados no teste, o navegador engole o toque logo depois de um arrasto: esperar antes de tocar.

## Versão 0.8: personagem novo, deserto e móveis (2026-12-24)
**Pedido do criador:** personagem mais humanoide (foto de referência), para todos; jogo um pouco maior, com um portal na vila para uma região de deserto, monstrinhos e um "bate e defende" simples e refinado; móveis internos melhores. Ajuste depois: mobs "bem infantis", jogo calmo, o foco é a cidade. Contrato: `docs/contrato-0.8.md`.
- **Navegador ou migrar?** Ficou no navegador: a lógica usa ~0,4 ms por quadro; o que pesa é o desenho, e ele pesaria em qualquer motor.
- **Personagens:** jogador e 9 vizinhos com ~1,3 m, cabeça menor, tronco e membros finos, joelho e cotovelo que dobram; guarda-roupa refeito para o corpo novo.
- **Deserto Dourado:** sala aberta (`src/deserto.js`) com oásis, ruínas, vasos, baú; 5 a 7 monstrinhos distraídos e o Tatuzão dorminhoco (`src/monstros.js`); bater, defender e corações (`src/combate.js`). Perder não tira nada.
- **A cidade ganha:** o Prefeito Barnabé troca os achados por canteiros, varais e estátua (`src/data/vila.js`, `state.vila`).
- **Interiores:** todos os móveis e salas refeitos; no celular em pé a sala aparece maior e a câmera acompanha.
- **Testes:** cenários `portal` e `combate` (`tests/robo-deserto.js`); `andar` mede o ponto da sola que toca o chão (desliza 0,1% andando, 11% correndo).
- **Lição:** deslize do pé medido num ponto rígido da perna engana quando o joelho dobra.
- **Desempenho:** nenhuma vista passa do teto (eram 20 de 112). No Automático o jogo mede a fluidez e alivia por passos (`createGraphics` em `device.js`): resolução, gramado e piso, sombra.
- **Revisão do Diretor:** aprovada com 9 ajustes, 8 feitos por inteiro; os 25 cenários de `jogo.cjs` passam.
**Pendências:** (1) medir em celular e computador de verdade; se ainda travar, simplificar o piso no nível alto (é o que mais custa por pixel). (2) Ouvir os sons novos. (3) Dormir debaixo da coberta (hoje é por cima). (4) `docs/JOGO.md` ainda descreve a 0.6. (5) Arquivo do jogo com ~27 MB: comprimir os modelos ajudaria a abrir mais rápido.

## Versão 0.8.1: pá e rede refeitas, seguradas com as duas mãos (2026-12-24)

- **Modelos** (`blender/bichos.py`; a pá saiu de `objetos.py`): pá com cabo em D, haste torneada, alvado de aço e lâmina côncava de fio claro; rede com punho enrolado, aro grosso e saco de fios de verdade (dá para ver através).
- **Pegada** (`src/empunha.js`): o cabo é preso ao tronco, na frente do corpo, com a face que cava voltada para a frente; as duas mãos vão até ele parado, andando, correndo e em `dig`, `build` e `net`. Antes a ferramenta pendia da mão direita, de lado.
- **Aprendido:** ferramenta de duas mãos não pode ser filha de uma mão. Primeiro se decide onde fica o cabo, depois os braços alcançam. `__passo` é assíncrono: sem `await` a foto sai de outro instante.
- **Teste novo** no cenário `pa`: as duas palmas a menos de 2 cm do cabo em todas as poses.

## Versão 0.9: a ilha é sua (2026-12-24)

Feita por um time de 30 chefes, trocado depois da versão pelos 17 agentes de `docs/equipe.md`. Regras e donos em `docs/contrato-0.9.md`.

- **Modo edição** (`src/editor.js`), só pela plaquinha ao lado da casa: ilha do alto, mover e girar tudo, terra, praia, água, relevo, piso e pontes, desfazer. Quem perde o lugar vai para a bandeja, e não se sai com ela cheia. Só move, nunca cria.
- **Construções andam e giram** (`world.settle`, `cellAt`, `doorOf`): portas, pontos dos vizinhos e lugares da vila seguem junto. Todas ganharam fundos.
- **Câmera 360°** (Q, E, botão direito, dedo e botões); andar segue a tela.
- **Estações e clima** (`src/tempo.js`, `src/clima.js`): 5 dias cada; neve, chuva que rega, folhas e pétalas. Painel de testes à direita muda hora, clima e estação.
- **Fazendinha** ao sul (celeiro, cercado, 3 galinhas, vaca, boi, 2 porquinhos), ponte comprida e ponte do lago.
- **Enxada, terra arada e 9 mudas** que caem ao sacudir; cercas e enfeites giram.
- **Vendedores sempre no posto**; moradores novos: Zeca (esquilo), Dona Lentilha (tartaruga) e Picolé (pinguim).
- **Ícones e mapa refeitos**; gaveta de ferramentas à esquerda.
- **Save** da 0.8.1 ganha a fazendinha só onde o chão ainda era o original (`state.mapa`).
- **Aprendido:**
  - Nada pode supor que a câmera está ao sul nem que a porta olha para +Z: use `ctx.cam.yaw` e `frontOf`.
  - `world.house`, `points` e `door` são objetos vivos: leia na hora, não copie no início.
  - Material das estações (`estacoes()`) nunca no `toon`, que é o de personagens e salas.
  - `icon()` devolve uma imagem dentro do svg: CSS não pinta os traços.
  - Quem sai de uma lista (lote, `tall`) tem de sair de todas no mesmo instante: a tela de erro veio daí.
- **Pendente:** testar em celular e computador de verdade; ouvir os sons; `docs/JOGO.md` ainda descreve a 0.6; comprimir modelos (o pacote está perto de 32 MB).

## Aplicativos de PC e Android (2026-12-25)

**Pedido do criador:** abrir a Ilha por um aplicativo no PC e no celular, e cada mudança que for para o GitHub chegar sozinha.

- **Cascas** em `app/`: ao abrir, procuram o jogo mais novo na página de downloads do GitHub, baixam, conferem e abrem. Sem internet, abrem o último. A ilha salva não se perde ao atualizar.
- **GitHub Actions** (`.github/workflows/`): cada envio é testado; o que entra na `main` e passa é publicado. O instalador é testado num Windows, e o APK, num celular emulado.
- **No jogo** (`src/device.js`): dentro do aplicativo de Android o controle é sempre de toque, e o botão voltar, que chega como Esc, não troca para teclado.
- **Aprendido:** há Android que diz ter mouse; não dá para confiar só em `pointer: coarse`. O aviso de tela cheia do Android pega o primeiro toque em voltar. O emulador com `swiftshader_indirect` trava e morre uns 70 s depois de o jogo abrir; com `swangle_indirect`, não.
- **Revisão da casca antes de publicar o APK:** cópia da ilha ao sair (fechar pelos Recentes perdia até 1 minuto); se a página cair duas vezes seguidas, para e avisa; aviso para WebView antigo, aparelho sem WebGL2 e falta de espaço; download conferido também depois de gravado.
- **Decisão do criador:** o APK fica parado; só o de PC foi publicado. Como retomar: `docs/aplicativos.md`.
- **Pendente:** testar num PC de verdade. O aplicativo não tem certificado: o Windows avisa na instalação.

## Equipe com 21 agentes (2026-12-25)
**Pedido do criador:** uma equipe de construção para todas as áreas. O projeto já tinha 17 agentes; ele escolheu completar em vez de recomeçar. Entraram Testes, Telas e Menus, Som e Música, Aplicativo de PC e Publicação, com partes que eram todas do Técnico, agora Engenheiro-chefe. No jogo, nada mudou.

## Versão 1.0: a Ilha do Recomeço e o seu personagem (2026-12-26)
**Pedido do criador:** dois saves (a vila como está e uma ilha nova com história e construção) e o máximo de liberdade para criar o personagem, até um cachorrinho. Falas inteiras em `docs/falas/`; ideia e números em `docs/prompt/08-ilha-nova.md`; nomes em `docs/contrato-1.0.md`.

- **Duas ilhas no menu**, cada uma com o seu save, e guardar ou trazer a ilha em arquivo. A vila não devia mudar em nada: quem confere é o agente Testes.
- **História:** acordar na praia, prefeito no banquinho da prefeitura em ruínas, machadinho, bancada com 25 receitas, prefeitura, terreno com "Construa sua casa", chafariz, praça ao gosto da pessoa, porto com canalzinho e 11 moradores que chegam de barquinho com pedidos: 20 missões.
- **Horta:** arar, semear, encher o regador, regar, dormir, colher; 8 plantas; a beterraba vira tinta.
- **Personagem livre:** 15 espécies, corpo, rosto, cabelo, roupa, chapéu, óculos, costas, pescoço, cor livre e 6 visuais guardados.
- **Leveza:** modelos comprimidos; o jogo foi de cerca de 32 MB para perto de 9 MB.
- **Equipe:** 12 agentes no lugar dos anteriores, com Frames e Visual.
- **Revisão do Diretor: 8,3.** Do acordar à floricultura pelas teclas, com material dado pela mochila depois da primeira vez, sem erro. Abaixo de 8: festa da obra, prévia do terreno e bote no canal.

**Aprendido:**
| Erro | Regra |
| --- | --- |
| A obra fica pronta e a tela mostra o telhado furado, porque a pessoa estava atrás | Prêmio se mostra de frente: a câmera vai até a fachada, seja onde for que a pessoa esteja. |
| Prévia vermelha com o botão "Fincar as estacas" aceso | Recusa se explica antes de apertar, não depois. |
| O robô parou no caminho do Zeca por uma flor no meio do piso | Teste automático tem de tirar do caminho tudo o que a pessoa consegue tirar. |

**Pendente:** as três correções acima; celular e computador de verdade; ouvir os sons; medir o tempo real até o porto (meta: 38 minutos); o criador jogar; `docs/JOGO.md` ainda descreve a 0.6.

## Machado e picareta para cima (2026-12-27)
**Pedido do criador:** parado, o machado tem de ficar virado para cima. A pose de descanso (parado, andando, correndo) do machadinho e da picareta agora leva a lâmina para cima, ao lado do ombro (`src/empunha.js`). O golpe não mudou.
