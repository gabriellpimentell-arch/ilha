# Contrato da versão 0.8 (vale acima de todos os outros onde diferir)

**Pedido do criador (resumo fiel):** continuar de onde a 0.7 parou (peso do jogo e revisão do Diretor); mudar o tamanho do personagem, "um pouquinho mais humanoide", com a foto `docs/fotos/referencia_personagem.png` como referência, em TODOS os personagens; jogo um pouquinho maior; combate no espírito de Zelda Link's Awakening: um portal na cidadezinha leva a uma região meio desértica com alguns monstrinhos para bater. "É apenas um bate e defende. Bem simplesinho. Simples, porém refinado."

Só o jeito de jogar é inspiração: monstros, nomes, armas, símbolos e textos são ORIGINAIS (nada da Nintendo). Continua aconchegante: sem sangue, monstrinho vencido vira "puf" de areia; perder não tira nada.

## Ajuste do criador (vale acima do resto deste contrato)
"Quero mobs bem simplesinhos, bem infantis. Quero que esse jogo seja calmo. O foco principal é na cidade; isso seria apenas um complemento para ajudar na cidade." E também: repaginar os móveis internos.
- **Poucos e bobinhos:** 5 a 7 monstrinhos por visita, sozinhos ou em dupla, distraídos (dormem, dançam, perseguem borboletas). Só ligam para o jogador a menos de 3,5 m, desistem rápido e nunca cercam. Aviso de pelo menos 0,8 s em todo ataque. Um golpe levado tira só meio coração. Dá para atravessar o deserto inteiro sem lutar.
- **Ninguém é malvado:** vencido, o monstrinho fica tonto com estrelinhas, dá um presente, acena e mergulha na areia. Caras fofas, nada assustador.
- **Tatuzão** não é chefe de batalha: é um dorminhoco que acorda de mau humor. 5 golpes ou 3 defesas certas o deixam de bom humor; ele dá um presente e volta a dormir abraçado à flor. Só rola devagar e pisa com aviso longo.
- **Simplificado:** sem golpe girado carregado (`spin` sai: segurar repete o golpe normal). Bater, defender e só.
- **Serve à cidade:** o Prefeito Barnabé aceita os achados do deserto para melhorar a vila, três melhorias que ficam para sempre: `vila_canteiro` (3 `flor_cacto`: canteiros de cactos floridos na praça), `vila_varal` (3 `casca_dourada`: varais de bandeirinhas e luzinhas) e `vila_estatua` (3 `areia_estelar` + 1 `ambar`: estátua do Tatuzão dorminhoco). Estado em `state.vila = { canteiro, varal, estatua }`.

## Regras para agentes
As mesmas do contrato 0.7: cópia própria em `/home/user/upload/w/<nome>`, só os seus arquivos, UM commit no fim (sem `dist/`), 2 a 4 rodadas de fotos com `tools/foto.cjs` olhadas de verdade, no máximo 3 navegadores na máquina, temporários em `/tmp/claude-0/s/497096774076/scratchpad/<nome>/`, resultado final em até 15 linhas. Economize: vá direto ao ponto.

## Donos
| Agente | Arquivos |
| --- | --- |
| tecnico | `src/props.js`, `src/grass.js`, `src/terrain.js`, `src/assets.js` |
| personagens | `blender/personagens.py` → `assets/personagens.glb`, `src/anim.js`, `src/player.js`, `src/outfit.js`, `src/face.js`, `src/bag.js`, `src/npc.js` |
| interiores | `blender/moveis.py` → `assets/moveis.glb`, `blender/lojas.py` → `assets/lojas.glb`, `src/interior.js`, `src/data/rooms.js` |
| monstros | `blender/deserto.py` → `assets/deserto.glb` |
| combate | novos `src/deserto.js`, `src/monstros.js`, `src/combate.js`; `src/main.js`, `src/camera.js`, `src/interact.js`, `src/audio.js` |
| apoio | `src/data/*`, `src/world.js`, `src/save.js`, `src/systems.js`, `src/progress.js`, `src/icons.js`, `src/mapview.js`, `src/ui.js`, `src/index.html`, `src/style.css`, `tests/check.mjs` |
| coordenador | `tests/jogo.cjs`, `tools/*`, docs, integração |

## Personagens (todos: jogador e 9 vizinhos)
- Proporção da referência: ~2,3 cabeças de altura (cabeça ~44%, tronco ~24%, pernas ~31%), corpo mais esguio, pescocinho, braços e pernas finos e separados do corpo, mãos pequenas, tênis com cadarço no jogador. Rosto, cabelo, roupas e cores continuam reconhecíveis. Altura total ~1,3 m (a de hoje é ~1,1). Os vizinhos seguem as mesmas proporções, cada um com a sua silhueta de bicho.
- Precisa de algo em `interior.js` (altura de assento, cama, balcão)? Diga no resultado.
- Mesmos nós, pivôs coerentes, mesmas vagas do rosto, todos os cabelos e roupas do guarda-roupa refeitos para o corpo novo. Animações, passada (`step` usa o comprimento da perna), sentar, dormir, ferramentas, mochila, balcão e câmera do guarda-roupa conferidos com o corpo novo.
- **Para o combate:** ações do rig `slash` (0,32 s, `onHit` em ~0,1 s, arco largo na frente), `slash2` (golpe de volta), `spin` (giro carregado, 0,55 s), `hurt` (0,35 s, recuo), `faint` (cai sentado tonto, ~1,2 s). `rig.guard` (0..1): escudo erguido à frente com o braço esquerdo, por cima de qualquer passo. `player.arm(on)`: põe `espada` na mão direita e `escudo` no braço esquerdo (modelos de `deserto.glb`, `assets.has` antes) e tira. `player.guarding = true|false`: anda a 1,3 m/s e não vira o corpo (continua olhando para onde olhava). `player.knock(dx, dz, força)`: empurrão curto que respeita a colisão. Piso do passo dentro de uma área: `ctx.interior.piso ?? 9`.

## Móveis e salas (interiores)
- Todos os móveis da casa e das salas das lojas e da prefeitura refeitos com o mesmo capricho dos objetos da 0.7 (cama com colcha de retalhos e travesseiros fofos, sofá estofado com costuras, armário com molduras, fogão, geladeira, TV, estante com livros e bibelôs, tapetes, quadros, plantas, balcões e vitrines cheios), e também papel de parede, rodapé, assoalho e luz. `chair` e `floorlamp` já são novos.
- Mesmos nomes, nós, pivôs, frente e pegada (a sala arrumada pelo jogador e os testes dependem disso); assentos e cama servem ao corpo de ~1,3 m. Até 4000 triângulos por móvel, 6000 nos balcões e vitrines; sala inteira ≤ 90 mil.

## Portal e deserto
- `portal` é uma construção de `BUILDINGS`: `{ w: 3, d: 2, porta: 1, nome: 'Portal', acao: 'portal' }`, na vila, bem visível. Saves antigos ganham o portal: ao carregar, construção do mapa que falte é posta no lugar (chão refeito, objetos do jogador que estavam ali voltam para a mochila).
- O deserto é uma **sala aberta**: `ctx.deserto = createDesert(ctx)` com a mesma forma de uma sala (`id: 'portal'`, `nome: 'Deserto Dourado'`, `scene, size, bounds, colliders, spawn, exit, interactables, update(dt)`) mais `aberto: true` e `piso: 1`. Entra com `ctx.enterRoom('portal')` e sai com `ctx.leaveHouse()`: `ctx.mode` é `'dentro'`, `ctx.interior === ctx.deserto`, e o que já vale para salas (ferramentas guardadas, ilha parada, voltar à porta) continua valendo. Área jogável ~46 x 38 m, plana para andar, com relevo só de cenário. A câmera segue o jogador (como na ilha) quando `interior.aberto`.
- Cenário: entrada com o portal de volta ao sul, trilha entre dunas, ruínas, ossada, oásis com palmeiras e água, cactos floridos, vasos que quebram, e ao norte a arena do guardião. Dia e noite acompanham a hora do jogo. Leve: ≤ 300 mil triângulos com sombra e ≤ 150 chamadas; instâncias no que se repete; piso desenhado no shader (dunas com ondas de vento).

## Combate
- **Bater:** Espaço, clique do mouse ou botão `Bater`. Toques seguidos alternam `slash`, `slash2`; segurar 0,7 s e soltar dá o `spin`. **Defender:** segurar F, K ou o botão direito do mouse, ou o botão `Defender`. Defender de frente anula o dano, empurra o monstrinho e, no instante certo (até 0,2 s depois de erguer), deixa-o tonto por 1,5 s.
- **Sensação:** alcance 1,15 m num arco de 130°, parada de impacto de 0,06 s, tremida leve, brilho branco no monstro, empurrão, faíscas, rastro do golpe, sons próprios. 0,8 s de invulnerabilidade piscando depois de um golpe levado. Movimento pelo `dt` do jogo, nunca por relógio real.
- **Vida:** 4 corações (8 metades), só à vista no deserto. Sem corações: `faint`, tela escurece e o jogador acorda na porta do portal, na vila, com tudo o que tinha. Corações caem às vezes dos monstros e dos vasos; comer fruta cura.
- **Monstrinhos** (modelo, nome, jeito): `mob_cacto` Espinhudo (salta em direção ao jogador; 2 golpes); `mob_besouro` Cascudo (avisa e rola em linha reta; o casco protege de frente; defender ou deixar bater na parede o vira de barriga; 2 golpes); `mob_brisa` Sopro (redemoinho que flutua, some, reaparece e lança `bolinha` de areia, que o escudo devolve; 2 golpes); `mob_guardiao` Tatuzão, o guardião das ruínas (pisão com onda, rolada; 10 golpes; volta no dia seguinte). 9 a 12 pequenos por visita, em grupos de 1 a 3; voltam a cada visita. Todo ataque tem aviso de pelo menos 0,5 s.
- **Prêmios:** itens `flor_cacto`, `casca_dourada`, `areia_estelar` (tipo `achado`) e `ambar` (do guardião e do baú), poucas moedas. `ctx.combate = { vida, max, armado, atacar(), soltar(), defender(on), curar(n), update(dt), on(fn) }`. Eventos: `mob{tipo}` (vencido), `vida{vida,max}`.
- `state.deserto = { visitas, vencidos, guardiao: dia }` (opcional, validado).
- Tela: `#coracoes` só no deserto; no toque, `#btUsar` vira Bater (segurar carrega) e aparece `#btDefender`. Nada mais.

## Modelos de `deserto.glb`
`espada` (de madeira clara com fio dourado, cabo na origem, lâmina para -Z do Blender, ~0,62 m) e `escudo` (redondo, madeira e latão com uma folha, ~0,36 m, costas na origem, frente -Y do Blender) ; `portal` (arco de pedra com heras e runas originais; nó `vortice` com o disco de luz; pegada 3x2, ~2,8 m de altura); os quatro `mob_*` com nós `body` e, se tiver, `head armL armR legL legR tail` com pivô na junta (≤ 3500 triângulos os pequenos, ≤ 9000 o guardião); `bolinha`, `coracao`, `gema`; cenário `cacto_a cacto_b cacto_flor rocha_a rocha_b rocha_c arco_ruina coluna coluna_caida ossada vaso bau tenda moita_seca tufo_seco` (cada um ≤ 3500; pedras e arcos ≤ 5000). Rostos dos monstros modelados simples e fofos.
