# Erros da Ilha do Recomeço (Testes, 26/12)

Atualizado a cada achado. Donos: consertem e escrevam `consertado` na linha; Testes confere e apaga.

## Os 51 erros de `tests/historia.mjs`
50 eram do teste (consertados em `tests/`), 1 é do jogo:
- 35 (robô rápido, arrumações, recarregar): o robô não fazia a picareta, e sem ela tijolo e prego não aparecem.
- 2 (robô honesto) e o resto das arrumações: o robô calçava por cima do próprio piso, punha cerca na frente de porta e não aplainava o chão.
- 5 (recarregar "a história mudou"): só a ordem dos campos era diferente.
- 1 (`dois_vizinhos`): o teste lia o texto da vila; o da história está certo.

## Abertos
| Nº | Grave | Dono | O quê | Como repetir | Onde |
| --- | --- | --- | --- | --- | --- |
| 1 | **alta** | mundo | Um terreno pode trancar a porta de outra construção: quem sai de casa fica preso, e depois do material entregue não se recolhe | `node tests/historia.mjs portas` (casa com água dos lados, barraca de pesca de frente a 1 bloco) | `src/obra.js` `canPor`: recusar se, com o lote no chão, alguma porta deixar de se ligar à prefeitura (`sugere` também) |
| 2 | média | telas | Com 4 troncos, a mochila abre no Machadinho e **não mostra "Montar bancada"**; só aparece depois de tocar num tronco. A dica da missão promete que aparece | `node tests/recomeco.cjs fotos bancada` | `src/ui.js:636` `montar()`: abrir já com o tronco escolhido, ou pôr o botão fixo no alto |
| 3 | média | sistemas, telas | De machadinho na mão, a única dica diante da árvore é "E Sacudir pinheiro"; nada na tela diz que **Espaço corta** (no computador). Quem aperta E sacode | etapa `arvore`: `#dica` = "Sacudir", `#btUsar` vazio | `src/interact.js` `considerObject`; dica única em `src/ui.js` |
| 4 | baixa | telas | Aviso "+6 Tábua", sem plural | Fazer tudo na bancada | `src/ui.js` `faz()` em `fazer` |
| 5 | média | sistemas, mundo | **Fincar o porto é difícil**: de 857 posições de frente para o mar (até 3 blocos), só 87 servem (10%). Um bloco a mais ou a menos dá "Falta chão" ou "de costas para o mar" | terreno do porto na mão, andar pela praia e apertar Usar | `src/interact.js` `planoLote`: se não couber, tentar o lote 1 bloco para a frente, para trás e para os lados antes de recusar |

## Já consertados pelos donos (conferidos)
- `historia.daSocorro()` não existia: abrir conversa com o prefeito dava as sementes sozinho e "Pedir sementes" travava (`interact.js`). Teste: `história: chamadas`.
- Arquivo da história com `vaga:"vila"` era aceito (`saves.js`).
