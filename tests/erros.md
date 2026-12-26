# Erros da Ilha do Recomeço (Testes, 26/12)

Donos: consertem e escrevam `consertado` na linha; Testes confere e apaga.

## Abertos, do pior ao menor
| Nº | Grave | Dono | O quê | Como repetir | Onde |
| --- | --- | --- | --- | --- | --- |
| 1 | média | sistemas, mundo | **Fincar o porto é difícil**: de 857 posições de frente para o mar (até 3 blocos), só 87 servem (10%). Um bloco a mais ou a menos dá "Falta chão" ou "de costas para o mar" | terreno do porto na mão, andar pela praia e apertar Usar | `src/interact.js` `planoLote`: se não couber, tentar o lote 1 bloco para a frente, para trás e para os lados antes de recusar **consertado** |
| 2 | média | telas | Com 4 troncos, a mochila abre no Machadinho e **não mostra "Montar bancada"**; só aparece depois de tocar num tronco. A dica da missão promete que aparece | `node tests/recomeco.cjs fotos bancada` | `src/ui.js` `montar()` e `bagPage.enter`: abrir já com o tronco escolhido, ou botão fixo no alto **consertado (telas)** |
| 3 | média | sistemas, telas | De machadinho na mão, a única dica diante da árvore é "E Sacudir"; nada na tela diz que **Espaço corta** (no computador). Quem aperta E sacode | `node tests/recomeco.cjs fotos arvore` | `src/interact.js` `considerObject`; dica única em `src/ui.js` **consertado (telas)** |
| 4 | média | visual | A tela do personagem escreve um aviso no console a cada abertura (`PCFSoftShadowMap has been removed`). O teste não aceita aviso: `visual`, `guardaroupa` e `celular` falham só por isso | `node tests/jogo.cjs '' guardaroupa` | `src/criador.js:104`: usar `PCFShadowMap` |
| 5 | baixa | sistemas | Arbusto ao lado da bancada não dá fibra: de frente para ele, Agir abre a bancada | bancada em 37,18; arbusto em 36,18 | `src/interact.js`: sacudir arbusto que ainda tem fibra hoje não devia ter o desconto `LAST` **consertado** |
| 6 | baixa | movimento | O bote amarrado aparece de repente no canal com a obra pela metade e parece encalhado na grama | cavar 3 blocos ao lado do porto pronto | `src/barco.js:318` |
| 7 | baixa | telas | Aviso "+6 Tábua", sem plural | Fazer tudo na bancada | `src/ui.js` `fazer` **consertado (telas)** |

## Já consertados pelos donos (conferidos)
- Terreno que trancava a porta de outra construção (`obra.js`). Teste: `história: portas`.
- `historia.daSocorro()` não existia: conversar com o prefeito dava as sementes sozinho e "Pedir sementes" travava (`interact.js`). Teste: `história: chamadas`.
- Arquivo da história com `vaga:"vila"` era aceito (`saves.js`). Teste: `história: duas ilhas`.

## Os 51 erros de `tests/historia.mjs`
50 eram do teste, 1 do jogo (o do arquivo trocado). Causas no teste: o robô não fazia a picareta, calçava por cima do próprio piso e não aplainava o chão; a arrumação punha cerca na frente de porta; "a história mudou" era só a ordem dos campos; `dois_vizinhos` lia o texto da vila.
