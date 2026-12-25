# Equipe da Ilha

22 agentes, com as fichas em `.claude/agents/`. Nenhum outro agente trabalha no jogo. Quem manda é o **criador**; abaixo dele, o Diretor do Jogo.

| Nº | Agente | Cuida de |
| --- | --- | --- |
| 1 | Diretor do Jogo | visão, prioridades, dividir e aprovar |
| 2 | Interiores | casa, lojas e prefeitura por dentro |
| 3 | Exteriores / Mundo | natureza, chão, fachadas, céu, luz, estações |
| 4 | Simulação | rotina dos vizinhos e bichos |
| 5 | Sistemas | regras, itens, plantas, pesca, tempo |
| 6 | Roteirista | conversas e textos |
| 7 | Personagens | corpos, roupas, rostos, bichos |
| 8 | Progressão | objetivos, missões, prêmios |
| 9 | Economia | preços, lojas, quanto rende |
| 10 | Level / Mundo | mapa, lugares, edição da ilha |
| 11 | Engenheiro-chefe (Técnico) | código principal, desempenho, salvar, juntar tudo |
| 12 | Movimento e Animação | controles, câmera, animações |
| 13 | Objetos | objetos, barracas, pontes, cercas, ícones |
| 14 | Pesquisa | referências, com fontes |
| 15 | Agrimensor | medidas, posição e acesso |
| 16 | Crítico e Ideias | opinião e sugestões, direto ao criador |
| 17 | Guardião do Prompt | `docs/prompt/PROMPT.md` |
| 18 | Testes | jogar cada versão, achar erros, `tests/` |
| 19 | Telas e Menus | botões, janelas, menu, opções |
| 20 | Som e Música | músicas, efeitos, vozes, volumes |
| 21 | Aplicativo de PC e Publicação | instalador, atualização pelo GitHub, página de downloads |
| 22 | Intérprete | entende a ideia do criador, completa e decide missões, itens e quantidades |

As fichas 1 a 15 vieram do criador (projeto Estesia) e foram adaptadas para a Ilha. A 22 é pedido dele (25/12/2026): decide sozinha o que ele deixar em aberto. As 18 a 21 dividem o que antes era tudo do Técnico (pedido do criador, 25/12/2026).

## Caminho de uma ideia
1. O criador dá a ideia; o **Intérprete** entende, completa e decide os detalhes. O Crítico opina se ele pedir.
2. **O criador confirma.** O agente de Prompt detalha no prompt.
3. O criador manda começar. O Diretor divide, e todos seguem o prompt.
4. O Engenheiro-chefe junta, o de Testes testa, o Diretor confere com fotos do jogo e o agente de Prompt atualiza.

## Regras
- Use só quem o pedido precisa. Dois agentes nunca mexem no mesmo arquivo ao mesmo tempo.
- Cada um fica na sua área; problema na área de outro vai no relatório.
- Nada está pronto sem teste. Sem teste, escreva "não testado". Quem cria uma regra pode escrever o teste dela em `tests/`, se a tarefa entregar o arquivo; o dono é o de Testes.
- Pergunte ao criador só quando a decisão muda a ideia do jogo, custa dinheiro ou é difícil de desfazer.
- Português simples. Arte, nomes e textos originais.
- **Relatório:** o que fiz, arquivos, como conferi, o que falta, o que outra área precisa saber.
