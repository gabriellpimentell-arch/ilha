# Erros da Ilha do Recomeço (Testes, 26/12, rodada final)

Donos: consertem e escrevam `consertado` na linha; Testes confere e apaga.

## Abertos (nenhum trava o jogo)
| Nº | Grave | Dono | O quê | Como repetir | Onde |
| --- | --- | --- | --- | --- | --- |
| 8 | baixa | sistemas | Ao lado de uma obra, uma flor ou galho do lado passa na frente: Agir colhe em vez de abrir a plaquinha. Apertar de novo resolve | flor encostada na obra, de frente para as estacas | `src/interact.js` `considerObra` |
| 9 | baixa | mundo, objetos | A vista mais pesada da vila fica no limite: uma de 64 passou de 740 mil triângulos (741.683); na repetição, 722 mil. Depende de quem está na cena | `node tests/jogo.cjs '' desempenho_longe`, casaCapivara às 21h | leveza |

## Conferidos nesta rodada
- 1 porto difícil de fincar: entrou de primeira, sem o teste escolher o lugar.
- 2 "Montar bancada" aparece ao abrir a mochila. 3 "Espaço" aparece ao lado de Agir. 4 sem aviso no console. 7 "+6 Tábuas".
- 5 arbusto ao lado da bancada: na partida inteira, Agir não abriu mais a bancada no lugar dele.
- 6 bote: fica na boca do canal, fora da grama. **Só no código de 17h58 (2e3860d); o `dist/index.html` de 17h32 ainda tem o erro.**
- Fundo 3D vazio em 844x390: defeito da foto. Com os quadros parados (só no teste), girar a tela limpa o desenho até o próximo quadro; no jogo de verdade ele volta sozinho.
