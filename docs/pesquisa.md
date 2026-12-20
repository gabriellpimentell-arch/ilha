# Pesquisa de referências

Objetivo: aprender a mecânica e a sensação, sem copiar nomes, personagens ou arte. Se algo aqui divergir do `CLAUDE.md`, vale o `CLAUDE.md`.

- **[F]** fato com fonte, em página que foi lida.
- **[R]** visto só em resumo de busca; a página não foi aberta.
- **[E]** estimativa ou escolha minha; ajustar testando.

## 1. Como o jogo de referência funciona

**Tempo real**
- [F] Hora e estação acompanham a vida real ([Nookipedia](https://nookipedia.com/wiki/Animal_Crossing:_New_Horizons)).
- [F] O dia novo começa às 5h ([Shacknews](https://shacknews.com/article/117115/daily-reset-time-animal-crossing-new-horizons?amphtml=1)).
- [F] Grandes mudanças levam um ou dois dias. Criar itens e mexer no terreno são a exceção: resultado na hora ([Game Developer](https://gamedeveloper.com/design/why-nintendo-s-new-i-animal-crossing-i-features-allow-instant-change-in-the-real-time-game)).

**Ciclo curto**
- [F] Pescar, caçar insetos, cavar, criar e decorar, inclusive ao ar livre. Até 10 vizinhos animais. Ferramentas: pá, machado, vara de salto (cruza rios), escada (sobe degraus) (Nookipedia, acima).
- [E] O ciclo é: passear, notar algo, pegar, usar ou enfeitar, ver a ilha mudar.

**Casa**
- [F] Barraca de 4x4; casa com sala de 6x6, depois 8x8. Pede um lote livre de 5x4 ([Nookipedia](https://nookipedia.com/wiki/Player_house)).

**Terraformação**
- [F] Um quadrado por vez, à frente do personagem. Ele constrói de baixo para cima e não remove o degrau em que pisa ([iMore](https://www.imore.com/animal-crossing-new-horizons-terraforming-guide)).
- [F] No canto, o mesmo botão age em sequência: cria, arredonda, destrói (iMore).
- [F] O botão cava água ou tapa a água que já existe (iMore).
- [F] Anda-se no chão e em dois degraus. Há uma camada a mais, só de enfeite, onde escada e rampa não funcionam. As fontes contam as camadas de modo diferente (iMore; [Nookipedia](https://nookipedia.com/wiki/Island_Designer)).
- [F] Não se empilha um degrau bem na borda do de baixo (Nookipedia).
- [F] Bloqueiam: árvores, flores, pedras, móveis, itens no chão, construções, pontes e rampas. Praça, praia, rochas da costa e foz do rio são fixas (iMore; Nookipedia).
- [F] Não se remove degrau com água ou objeto em cima (Nookipedia).
- [F] Até dez pontes e rampas, após a atualização 2.0 (iMore).
- [E] Sensação: golpe curto, poeira e bloco que surge com um "pulinho", 0,5 a 1 s por quadrado. Não achei medição.

> Lá **a praia é fixa e a ilha não cresce**. Aumentar a ilha sobre o mar é ideia própria nossa.

**Plantas**
- [F] Flor: broto no plantio, caule, botão e flor aberta no terceiro dia. Não murcha; regar serve para gerar flores novas. Colher devolve ao caule ([Nookipedia](https://nookipedia.com/wiki/Flower)).
- [F] Árvore frutífera dá 3 frutas por vez e cai com 3 golpes de machado ([Nookipedia](https://nookipedia.com/wiki/Tree)).
- [R] Muda vira árvore em 3 a 5 dias (fontes discordam); a fruta volta em cerca de 3 dias ([Game8](https://game8.co/games/Animal-Crossing-New-Horizons/archives/287143), [GameRevolution](https://www.gamerevolution.com/guides/640094-animal-crossing-new-horizons-fruit-respawn-when-time)).

## 2. Câmera, proporção e animação

**Mundo curvo**
- [F] Conhecido como "rolling log" (tronco rolante). Segundo o produtor da versão de DS, ajudava a mostrar o céu na tela de cima. Técnica comum: elevar a distância da câmera a um expoente, multiplicar por uma força e deslocar a altura do vértice ([NotSlot](https://notslot.com/tutorials/2020/04/world-bending-effect)).
- [F] Armadilha: o motor não sabe que o vértice mudou e pode esconder objetos visíveis (NotSlot).
- [E] No Three.js: aplicar a **todos** os materiais externos e desligar `frustumCulling` no que sumir. Colisão continua plana. Clique de mouse no chão erraria longe do centro; usar a célula à frente evita isso.

**Proporção chibi**
- [R] De 2 a 3 cabeças de altura; 2 a 2,5 é o mais usado. Exageram-se cabeça, olhos e cabelo; simplificam-se mãos, pés e tronco; omitem-se nariz e dedos ([Clip Studio](https://tips.clip-studio.com/en-us/articles/4953), [Wikipédia](https://en.wikipedia.org/wiki/Chibi_(style))).
- [E] Para nós: cerca de 2,2 cabeças; olhos ovais e altos, um pouco abaixo do meio do rosto; membros curtos, sem cotovelo nem joelho.

**Movimento**
- [R] A 24 quadros por segundo: cerca de 12 quadros por passo andando; ciclo de corrida de 8 a 16 ([Adobe: andar](https://www.adobe.com/uk/creativecloud/animation/discover/animation-walk-cycle.html), [Adobe: correr](https://www.adobe.com/uk/creativecloud/animation/discover/animation-run-cycle.html)). [E] Pernas curtas pedem passos mais rápidos.
- [F] Antecipação dá força, mas deve ser curta para o controle responder. Ao esticar, afinar, mantendo o volume. O jogador deve recuperar o controle antes do fim da sobra ([Game Developer](https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games)).

| Ação [E] | Preparo | Golpe | Sobra | Detalhe |
|---|---|---|---|---|
| Andar | - | ciclo de 0,50 s | - | corpo sobe 4% da altura |
| Correr | - | ciclo de 0,34 s | - | inclina 12 graus, poeira no pé |
| Pá / terreno | 0,15 s | 0,10 s | 0,25 s | bloco nasce no impacto |
| Balançar árvore | 0,12 s | 3 vaivéns em 0,45 s | 0,15 s | folhas e fruta caem |
| Alegria | agacha 0,10 s | pulo 0,30 s | 0,20 s | estica 1,12, amassa 0,88 |

## 3. Paleta e luz

- Não encontrei cores oficiais. A paleta do `CLAUDE.md` é própria e já serve de base.
- [E] Complementos: água funda `#3FA9C9`, espuma `#F4FFFB`, areia molhada `#DCC48E`; céu de dia `#A9E0F5`, entardecer `#FFC08A`, noite `#27335F`; janela acesa `#FFD58A`.
- [F] Aconchego pede tons quentes, luz com motivo (lâmpada, lareira) e pouco contraste ([Lost Garden](https://lostgarden.com/2018/01/24/cozy-games/)).
- [E] Noite azulada, nunca preta: dá para jogar sem lanterna.

## 4. Som

- [R] Passos mudam com o piso, o calçado e o chão molhado; o som informa tanto que ajuda jogadores cegos ([Audiokinetic](https://www.audiokinetic.com/en/blog/animal-crossing-is-playable-by-the-totally-blind)).
- [R] Vozes imitam ritmo e entonação da fala, e cada vizinho tem a sua ([UX Collective](https://uxdesign.cc/animal-crossing-delight-by-design-e2c0a1a4d462)).
- [F] Uma recriação de fã toca um som por letra, 0,075 s cada, e varia a velocidade para mudar o tom ([animalese.js](https://github.com/Acedio/animalese.js)). Não usar o código nem as amostras: sintetizar murmúrio próprio.
- [F] Preferir som contínuo, suave e de origem visível (água, chuva); evitar o súbito e o alto (Lost Garden).
- [E] Interface: "ploc" abaixo de 0,12 s; abrir sobe o tom, fechar desce.

## 5. Por que relaxa, e erros comuns

- [F] Aconchego vem de **segurança** (nada a perder, tudo opcional), **fartura** (nada urgente) e **suavidade** (ritmo lento, espaço pequeno). Quebram: ameaça, cobrança, manutenção obrigatória e avisos insistentes (Lost Garden).

Erros comuns:
- [R] Ferramenta que quebra e itens criados um a um ([ScreenRant](https://screenrant.com/animal-crossing-new-horizons-crafting-system-bad-boring/), [DualShockers](https://www.dualshockers.com/animal-crossing-doesnt-need-crafting-system/)).
- [R] Carregamentos, menus confusos e falas repetidas ([CBR](https://www.cbr.com/animal-crossing-stuck-in-the-past/)).
- [E] Alvo impreciso, recusa sem explicação, jogador preso pelo buraco que cavou, espera longa demais.

## 6. Aplicar no protótipo

Medidas marcadas com (C) vêm do `CLAUDE.md`; as outras são propostas **[E]**.

1. **Mapa:** até 24x24 células, ilha inicial de cerca de 16x16 (C).
2. **Alturas:** nível 0 (água) a 3, com 0,5 m cada (C). Nível 3 raro, só no mirante.
3. **Terreno:** subir, baixar e trocar piso, sempre na célula à frente (C), com contorno visível.
4. **Recusa:** alvo vermelho, tremida de 0,2 s e motivo em uma frase curta.
5. **Tempo do terreno:** 0,5 s no total, impacto em 0,15 a 0,25 s; segurar a tecla repete a cada 0,5 s.
6. **Pulinho do bloco:** escala de 0 a 1,1 e volta a 1 em 0,25 s, com 6 partículas.
7. **Nunca prender o jogador:** se ficar cercado por água ou degrau alto, oferecer "voltar para casa".
8. **Praia:** faixa de espuma de 0,15 a 0,25 m onde a terra toca o mar.
9. **Personagem:** 1,1 m, cabeça com 45% da altura, até 1100 triângulos (C); piscar por 0,12 s a cada 3 a 5 s.
10. **Velocidade:** andar 2 m/s, correr 3,6 m/s; acelerar em 0,12 s e girar em 0,15 s.
11. **Transições de animação:** 0,15 s; parado respira em ciclo de 2,5 s.
12. **Câmera:** inclinação de 40 a 45 graus, campo de visão de 35 graus, distância de 11 m, atraso de 0,2 s.
13. **Curva:** manter a força atual de 0,012 e testar de 0,008 a 0,015; zero dentro de casa.
14. **Casa:** 5x4 células por fora, sala de 6x5 m (C); transição de 0,4 s; cama, TV, luminária e rádio respondem.
15. **Plantas:** um estágio por dia, se regadas; até 3 frutas (C). Nada morre. Começar com 5 a 7 árvores e 10 a 14 flores.
16. **Vizinhos:** 2 (C); andam 1 a 3 células, pausam 2 a 5 s e olham para o jogador a menos de 2 m.
17. **Criaturas:** 4 a 6 ao todo; fogem a menos de 1,5 m, sem desaparecer de repente.
18. **Relógio:** 1 hora = 30 s, dia completo em 12 minutos (C). Cores mudam aos poucos; luzes acesas das 18h às 6h.
19. **Som:** 4 pisos (C), tom do passo variando 8%; murmúrio de 0,06 a 0,09 s por letra.
20. **Leveza:** até 25 mil triângulos e 80 draw calls (C); resolução limitada a 1,5x; salvar 1 s após a última mudança.
