# Ilha: prompt mestre

Este é o documento que manda. Quem ler tudo, sem ter visto nenhuma conversa, deve conseguir construir o jogo que o criador quer. **Se outro documento discordar deste, vale este.** Se o jogo pronto discordar da parte 1, vale o jogo, e o texto se corrige.

**Versão do jogo descrita:** 1.0 (a parte 1 descreve a vila, da 0.9; a Ilha do Recomeço está na 08). **Atualizado em:** 26/12/2026.

## Ordem de leitura

| Ordem | Arquivo | Parte | O que tem |
| --- | --- | --- | --- |
| 1 | Este | 0 e 5 | Visão, regras que não mudam, equipe, jeito de trabalhar, registro |
| 2 | [01-mundo.md](01-mundo.md) | 1 | Controles, personagem, câmera, mapa, terreno, plantas, pesca, bichos, construções, casa, edição, tempo, deserto |
| 3 | [02-itens-e-progresso.md](02-itens-e-progresso.md) | 1 | Itens com preços, lojas, coleção, 29 objetivos, melhorias |
| 4 | [03-vizinhos.md](03-vizinhos.md) | 1 | Os 12 vizinhos, rotina, conversas, amizade |
| 5 | [04-tela-som-arte.md](04-tela-som-arte.md) | 1 | Tela, menu, opções, som, arte, aparelhos, salvar, desempenho, limitações |
| 6 | [05-a-construir.md](05-a-construir.md) | 2 | **O plano:** preparação, tecnologia, ordem, o que cada agente faz, conferência final |
| 7 | [06-historia.md](06-historia.md) | 2 | **A história da ilha:** 19 passos, pedidos, contas, regras |
| 8 | [07-em-aberto.md](07-em-aberto.md) | 3 e 4 | O que espera resposta; o que foi adiado ou recusado |
| 9 | [08-ilha-nova.md](08-ilha-nova.md) | 1 | **A Ilha do Recomeço, já construída:** história, materiais, receitas, horta, 20 missões. Onde a 06 discordar, vale a 08 |
| Consulta | [anexo-tecnico.md](anexo-tecnico.md) | | Arquivos, nomes internos, como montar e testar |
| Consulta | [anexo-falas.md](anexo-falas.md) | | Todas as 420 conversas |
| Consulta | [anexo-mapa.md](anexo-mapa.md) | | O mapa bloco a bloco e cada objeto |

**Pouco tempo?** Leia este arquivo, a 05 e a parte da sua área.

**Marcas:** **[criador]** pedido ou confirmação dele. **[escolha da equipe]** detalhe que se pode trocar. **[não conferido]** ninguém confirmou.

---

# Parte 0. Como usar

## 0.1. O jogo em uma frase
Uma ilha pequena, calma e bonita, que é sua: você planta, pesca, conversa com vizinhos bichinhos, muda a terra com a pá e deixa a cidadezinha do seu jeito, sem pressa e sem perder nada.

- **Gênero:** vida tranquila, em 3D cartoon chibi. A inspiração é o gênero; arte, nomes e textos são nossos.
- **Onde roda:** no navegador, em computador, celular e tablet, num arquivo só; e num aplicativo de PC (Windows) que busca sozinho a versão nova no GitHub (`docs/aplicativos.md`). O de Android está parado.
- **Para quem:** crianças e quem quer descansar. Idioma: português do Brasil.
- **Um dia do jogo (12 minutos):** acordar com as plantas crescidas, sacudir árvores, pescar, vender na vila, conversar, enfeitar, dormir.
- **Duas ilhas no menu:** a vila pronta e a **Ilha do Recomeço**, construída pelo jogador desde o começo, com gente chegando de barquinho.

## 0.2. Regras permanentes do criador
1. **Calmo e infantil.** Sem prazo, castigo, susto ou perda. Monstro é bobinho.
2. **O foco é a cidade.** O resto existe para ajudar a cidade.
3. **Tela limpa.** Botão só aparece quando serve.
4. **Gráficos muito bonitos e leves.** Os dois juntos.
5. **Poucos erros.** O que já funcionava continua funcionando.
6. **Vendedores sempre nas lojas,** de dia e de noite.
7. **Arte, nomes e textos originais.**
8. **O jogador é quem muda a ilha.** Terra nunca aparece sozinha.
9. **Só a equipe de desenvolvimento trabalha no jogo.** Nenhum outro agente.

## 0.3. Regras que a equipe aprendeu
- A ilha salva do jogador é sagrada: nenhuma versão nova apaga ou estraga o que ele fez.
- Toda recusa explica o motivo em uma frase curta e gentil.
- Ninguém fica preso: sempre há um jeito de sair, voltar e recuperar material.
- Tudo funciona no teclado, no mouse e no dedo.
- A câmera gira: nada pode ser bonito só de um lado nem depender de a câmera estar ao sul.
- Construções andam e giram: porta, dono e caminho vão junto.
- Texto do jogo é curto, com humor leve, e não supõe menino ou menina.

## 0.4. A equipe
São 12 agentes, e só eles: ver [equipe.md](../equipe.md). Quem manda é o **criador**.

## 0.5. Jeito de trabalhar
1. O criador dá a ideia e o Crítico opina.
2. **O criador confirma.** Só mensagem dele é confirmação. O agente de Prompt detalha na parte 2.
3. **O criador manda começar.** O Diretor divide, só com quem o pedido precisa. Todos seguem este prompt.
4. O Engenheiro-chefe junta, o de Testes testa, o Diretor confere com fotos do jogo e o agente de Prompt passa o item para a parte 1, como ficou de verdade.

- Dois agentes nunca mexem no mesmo arquivo ao mesmo tempo.
- Nada está pronto sem teste. Sem teste, escreve-se "não testado".
- Pergunta-se ao criador só o que muda a ideia do jogo, custa dinheiro ou é difícil de desfazer.
- Relatório curto: o que fiz, arquivos, como conferi, o que falta, o que outra área precisa saber.

## 0.6. Situação de hoje
- **Construído, em conferência final:** a versão 1.0, com as duas ilhas, a história do acordar na praia à cidade completa (20 missões), o criador de personagem com 15 espécies, os modelos comprimidos (o jogo tem perto de 9 MB) e guardar ou trazer a ilha em arquivo.
- **Falta acertar (revisão do Diretor, 26/12):** a câmera mostrar a frente do prédio na festa; a prévia do terreno dizer por que ficou vermelha; o bote caber no canalzinho. Lista viva: `tests/erros.md` e `docs/quadros/laudo.md`.
- **Não testado:** celular e computador de verdade, os sons novos no ouvido, uma criança jogando, o tempo real até o porto (meta: 38 minutos).
- **Decidido:** continua no navegador.
- **Esperando o criador:** o portal e o deserto, e as ideias 1 a 5 (parte 3).

---

# Parte 5. Registro

| Data | O que mudou neste prompt | Palavras do criador que causaram |
| --- | --- | --- |
| 25/12/2026 | Primeira versão. Parte 1 tirada do código da 0.9; a história na parte 2; o resto nas partes 3 e 4 | "que esse agente automaticamente agora já crie um prompt extremamente detalhado de tudo que tem no jogo. E tudo que eu for a incluir, ele coloque extremamente detalhado no prompt." |
| 25/12/2026 | Equipe trocada: saem os 30 chefes, voltam os 15 agentes do criador, mais o Crítico e o de Prompt | "exclua os agentes antigos e volte com os agentes que a gente tinha antigamente [...] só permaneça os que eu adicionei agora, tá? Que é o agente de prompt e o agente opinativo" |
| 25/12/2026 | Da parte 3 para a 2: ficar no navegador, comprimir modelos e guardar a ilha em arquivo; sugestões 6 a 12; plaquinha da história só move. Pedidos de cada vizinho, ordem das chegadas, contas e divisão da equipe detalhados | "Sim, incluir tudo", em resposta a "Seguimos no navegador, com as sugestões 6 a 12 e a plaquinha só movendo as coisas?" |
| 25/12/2026 | Aplicativos de PC e Android que se atualizam pelo GitHub (parte 0 e parte 05, seção 4) | "crie um aplicativo do jogo Ilha. Para que eu consiga utilizar no PC. [...] as atualizações aconteçam automaticamente [...] Eu também quero que você crie um APK [...] ele rodaria as modificações que fizeram no GitHub para o jogo." |
| 25/12/2026 | O aplicativo de Android fica parado; segue só o de PC (parte 0 e parte 05, seção 4) | "por enquanto, vamos trabalhar somente com o PC e deixa o APK de escanteio" |
| 25/12/2026 | Equipe com 21 agentes: entram Testes, Telas e Menus, Som e Música, Aplicativo de PC e Publicação; o Técnico vira Engenheiro-chefe (parte 0.4 e parte 05, seção 6) | "Completar com mais 4", em resposta a "Completo a equipe com esses 4 ou seguimos com os 17?" |
| 26/12/2026 | Equipe nova com 12 agentes no lugar dos 22, com Frames e Visual; criador de personagem com espécies de bichinho | "desinstale esses agentes [...] dispare em torno de 10 a 12 agentes cuidando de cada detalhe [...] um agente de frames [...] um agente de visual [...] o máximo de liberdade para o jogador" |
| 26/12/2026 | Versão 1.0: Ilha do Recomeço construída (08), modelos comprimidos e ilha em arquivo (05) | "eu quero que você crie 2 saves. Um do jeito que está agora o jogo, e um outro eu quero que você mude o conceito do jogo." |
