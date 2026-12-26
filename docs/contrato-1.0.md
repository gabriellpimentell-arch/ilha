# Contrato 1.0: a ilha nova (modo história)

Vale acima dos contratos anteriores **só para o que está aqui**; o resto continua como na 0.9. Ideia, números, receitas, itens, plantas e missões: `docs/prompt/08-ilha-nova.md` (Intérprete). Aqui só há **formato, nomes, regras de código e donos**. Conferido com o 08 de 25/12, 22h30; se ele mudar, mudam os dados, nunca a lógica.
Rascunho antigo (não testado) para aproveitar: `git show origin/v10-historia:src/<arquivo>`. Dele servem quase inteiros: `fits/settle/finish/unplot/pier/vaga` de `world.js`, `pierOf/lotAhead` de `buildings.js`, a parte de missões de `historia.js`.

## 1. Regras de ouro
1. **Na vila nada muda.** `ctx.historia.ativa` é falso, `state.historia` não existe, e nenhuma linha nova muda número, texto, botão ou desenho. Todo desvio novo começa por `if (ctx.historia.ativa)` (ou por um dado que só o mapa da história tem). `node tests/check.mjs` e `node tests/jogo.cjs` de hoje passam **sem editar os casos que já existem**.
2. **Lógica pura** (sem THREE nem DOM, roda em Node): `world.js`, `systems.js`, `historia.js`, `obra.js`, `oficina.js`, `horta.js`, `pedidos.js`, `save.js`, a parte de conferir de `saves.js`, e todo `src/data/`.
3. Dados só em `src/data/`. Nenhuma quantidade dentro da lógica nem no texto da lógica.
4. Cada arquivo tem **um dono** (seção 9). Precisa de algo no arquivo de outro: escreva no relatório.
5. Quem ainda não chegou à ilha não existe: nem na lista de vizinhos, nem em fala, loja, objetivo, mapa ou presente.
6. Nada trava: o que a missão pede sempre se consegue com o que já foi liberado; lote, bancada e material não se vendem nem se dão (`fixo:true`).
7. Medidas, frente (+Z) e mundo curvo: como no `CLAUDE.md`.

## 2. Dois saves
| Vaga | Chave no localStorage | Mapa | Observação |
| --- | --- | --- | --- |
| `vila` ("A vila pronta") | `ilha-prototipo-v3` (e as migrações v2 e v1) | `MAP` | intocada |
| `historia` ("Ilha do Recomeço") | `ilha-historia-v1` | `MAPA_HISTORIA` | nova |

Ponteiro: `ilha-ativa` = `'vila'` ou `'historia'`. **Sem ponteiro, ou inválido, é `vila`** (os testes e quem já joga continuam iguais). Com `?teste`, `&ilha=historia` escolhe a vaga sem gravar o ponteiro.
`state.v` continua `SAVE_VERSION` nas duas; a versão da história é `state.historia.v`.

**`src/save.js`** (muda): `VAGAS = { vila:{chave, nome}, historia:{chave, nome} }`, `vagaAtiva(store?)`, `defineAtiva(vaga, store?)→bool`, `newState(vaga='vila')`, `validState(raw, vaga='vila')`, `loadState(store?, vaga=vagaAtiva())`, `clearSave(store?, vaga=vagaAtiva())` (apaga só aquela vaga), `createSave(ctx, getPos, store?, vaga)`: **a chave é fixada na criação**, trocar o ponteiro depois não muda onde ele grava. `CHANGES` ganha os eventos novos da seção 5.
**`src/saves.js`** (novo):
```js
resumo(vaga, store?) → null | { vaga, dia, moedas, feitas, total }   // leitura barata, para o menu
empacota(vaga, store?) → null | { nome:'minha-ilha-dia-23.json', texto }
confere(texto) → { ok:true, vaga, state, resumo } | { ok:false, motivo:'estragado'|'novo' }   // não toca em nada
grava(vaga, state, store?) → { ok, motivo? }   // grava, lê de volta e compara; se falhar (espaço), repõe o anterior
entrega(nome, texto) → Promise<'guardou'|'fechou'|'erro'>   // Casca.guarda, senão download comum
escolhe() → Promise<string|null>   // abre o seletor de arquivo; null = desistiu
```
Arquivo: `{ jogo:'ilha', formato:1, versao:'1.0', vaga, salvoEm:ISO, dia, state }`, com `state` idêntico ao que está no localStorage. `confere` recusa mais de 3 MB, `formato` maior que o conhecido (`'novo'`), e passa `state` por `validState` ou pela migração (v1, v2). Arquivo sem `vaga` é da vila. Android: a resposta de `Casca.guarda` vem no evento de janela `casca:guardou` (`detail` true ou false).
**`ctx.saves`** (montado em `main.js`): `{ ativa, lista()→[{vaga, nome, ativa, resumo}], joga(vaga), nova(vaga), guarda(vaga?)→Promise, traz(pacote)→{ok, motivo} }`.
Ordem obrigatória ao trocar, começar ou trazer: `save.saveNow()` da atual → `save.stop()` → gravar ou limpar a vaga pedida → `defineAtiva` → `sessionStorage['ilha-comecar']` → recarregar. Sem o `stop()` antes, o `pagehide` grava a ilha velha por cima da que acabou de chegar. No menu, antes de jogar, `ctx.save` ainda é null: pular as duas primeiras etapas.

## 3. `state.historia`
```js
{ v:1, abriu:false,                    // já viu a abertura
  m:{ [missao]: 1|2 },                 // 1 aberta, 2 feita; sem o campo = ainda não apareceu
  metas:{ [missao]: [valor, ...] },    // por meta, na ordem; ao chegar ao alvo trava: "cumprido vale para sempre"
  tem:{ axe:true, ... },               // ferramentas que já possui ('hand' é de todos)
  regador:1|2, agua:0,                 // nível do regador e gotas
  chegou:{ [npc]: minuto }, viagem:npc|null, prox:minuto|null,   // minuto = day*1440 + minutes
  socorro:dia, abre:{ [chave]: true } }  // último dia das sementes de graça; o que as missões abriram
```
`validHistoria(raw)` (em `historia.js`) confere campo a campo e nunca devolve null na vaga `historia`: o que não servir volta ao padrão. Item, ferramenta, npc ou missão desconhecidos somem. `state.tool` só pode ser ferramenta possuída. Começo: dia 1, 7h, 0 moedas, mochila vazia, `pos: null`.

## 4. Arquivos de dados (formato)
**Ids: 08 → código.** Itens e plantas usam os do 08 sem mudança. O que já existe conserva o id do código, porque está nos saves e nos modelos:
`machadinho axe`, `picareta pick`, `pa shovel`, `enxada hoe`, `regador can`, `vara rod`, `rede net`, `banco bench`, `poste lamp`, `vaso flowerpot`, `cerca fence`, `cerca_branca fence_white`, `guarda_sol parasol`. Colheitas `strawberry` e `watermelon` são os itens de hoje. Itens novos: os 11 materiais, `semente_<planta>`, `beterraba cenoura couve tomate milho abobora`, `bancada cama_folhas porteira ponte piso_pedra piso_madeira piso_fino`, `lote_*`. Zonas de `cx,cz` e nomes de missão: os do 08.

**`src/data/historia.js`** (progressão)
```js
MISSOES = [{ id, npc:id|null, titulo, dica, depois:[ids], prontas?:n,  // n construções de vizinho prontas
  chega?:true, auto?:true,                                             // vem de barquinho; abre sem conversa (acordar, casa)
  da?:{item:n}, daFerramentas?:[ids],                                  // ao abrir
  metas:[ META, ... ],                                                 // todas, em qualquer ordem
  premio?:{ coins?, inv? }, poe?:[tipos], abre?:[chaves] }]            // ao terminar
META = { constroi:tipo, dono? } | { fala:npc } | { tem:tipo, n? } | { poe:lote }  // poe: fincou o terreno
     | { conta:evento, filtro?, alvo }                                 // filtro igual ao de goals.js
     | { leva:{ itens?:[ids], tipo?, n, distintos?, vale?:{cenoura:2} }, devolve?:true }  // na conversa com `npc`
     | { confere:nome, alvo, ...parametros }                           // olha o mundo: pedidos.js
BARCO = { primeiro, depoisDaObra, juntos }                             // minutos de jogo; pedidos abertos ao mesmo tempo
PLACA = { construcoes: 5 }                                             // depois do porto
```
`poe` põe `mailbox` e `sellbox` ao lado da porta da casa. Chaves de `abre` que o código consulta: `cartola`, `placa`, `colecao`. **Título e dica ficam aqui; falas, no arquivo do roteirista.**

**`src/data/receitas.js`** (economia)
```js
RECEITAS = [{ id, pede:{item:n}, da?:1, mao?:true, ferramenta?:'pick', nivel?:2, depois?:{ missao, fase:1|2 } | { ferramenta }, grupo, deOnde? }]
LOTES = { lote_casa:{ type:'house', nome, dono?, aviso:'Construa sua casa' } }  // item que se põe no chão e vira obra
OBRAS = { townhall:{ tabua:30, ... }, 'cottage_a:coelho':{...} }    // `tipo:dono` vence `tipo`
CORTE = { tree|pine|palm:{ ferramenta:'axe', golpes, da, volta:noites, sobra:'toco', brota:'toco_broto', resto:{ golpes, da, muda:true } },
          rock:{ ferramenta:'pick', golpes, da, volta, sobra:'rocha_lascas', resto:{ golpes, da }, repoe:{ total:12, ponto:'pedreira' } } }
CATA  = { galho:{ da:{galho:1}, manha:6, max:12, piso:'areia' }, pedrinha, vidrinho, tronco, entulho_a:{ da:{pedra:2,prego:1} }, ... }  // E; sem `manha` não volta
SACODE = { bush:{ fibra:2 } }                                         // Agir, uma vez por dia por arbusto
PISOS_ITEM = { piso_pedra:['pedra','cascalho','seixos','pisantes'], ... }  // ids de KINDS; piso fora daqui é grátis
```
**`src/data/horta.js`** (economia): `PLANTAS = { tomate:{ nome, noites:3, rende:2, continua?:true, estacoes?:['verao'] } }` (semente = `semente_`+id, colheita = id), `REGADOR = [{ cabe:12, alcance:1 }, { cabe:30, alcance:3 }]`, `SOCORRO = { item:'semente_beterraba', n:3 }`.
**`src/data/mapa-historia.js`** (level): `MAPA_HISTORIA = { versao:1, raiz:'townhall', rows, objects, obras:[], spawn, points, moradas }`. `raiz`: construção que o mundo exige (no `MAP`, sem o campo, é `house`). `moradas = { [ponto]: { type, dono? } }`: o ponto anda para o lado da porta daquela construção; enquanto ela não estiver pronta, vale `chegada`. Existem todos os pontos de `MAP.points`, mais `chegada` e `pedreira`. **Nomes trocados em `npcs.js`:** esquilo mora em `casaCoruja`, tartaruga em `casaCapivara`, pinguim em `casaUrso`.
**`src/data/falas-historia.js`** (roteirista): `FALAS = { [missao]: { pedir:[...], sim:[texto, resposta], outra:[texto, resposta], lembrar:[...], fim:'...' } }`, `PENSA = { chave: texto }`, `ESPERA = { [npc]: [[...], ...] }` (papo de quem ainda não tem lugar), `AVISOS = { chave: texto }` (08 §7). Falas de até 2 frases.
**`src/data/items.js`**: tipos novos `material`, `horta`, `lote`, `piso` no fim de `TIPOS`. Todo item novo leva `historia:true` e fica **fora do catálogo da vila**. `fixo:true` = não vende, não presenteia, não some (materiais, lotes, bancada, pisos, ponte). `vendaHistoria` = preço de venda só na história. Lojas: `SHOPS.cartola` (nova) e `SHOPS[x].historia:[ids a mais]`; semente de horta só aparece na estação dela.

## 5. Eventos novos
| Evento | Dados | Quando |
| --- | --- | --- |
| `historia` | `{ id, fase:'aberta'|'conta'|'feita' }` | missão andou |
| `ferramenta` | `{ id }` | ganhou ou fez |
| `fazer` | `{ id, n }` | receita feita |
| `obra` | `{ obj, fase:'terreno'|'material'|'pronta'|'recolhida', deu }` | obra andou |
| `golpe` | `{ obj, falta, material:'madeira'|'pedra' }` | cada batida (som, tremida, lascas) |
| `corte` | `{ obj, da, resto:bool }` | caiu no último golpe |
| `encheu` | `{ agua }` | regador na água |
| `colheita` | `{ obj, planta, item, qtd }` | colheu da horta |
| `barco` / `chegada` | `{ npc }` | a caminho / desembarcou (só agora ele existe) |
| `abriu` | `{ chave }` | cartola, coleção ou plaquinha |
| `acordou` | `{}` | fim da abertura |

Rega e plantio da horta emitem os de sempre: `water{obj}` e `plant{obj, item}`. Mudança de desenho: sempre `world.change(obj)`.

## 6. Objetos do mundo
| Tipo | Campos | Regras |
| --- | --- | --- |
| construção em obra | `obra:{ item:entregue }`, `dono?` | sem `obra` = pronta. Ocupa o terreno inteiro e guarda a frente da porta. Não se usa, não acende, ninguém atende; só na prefeitura se entra |
| `tree pine palm rock` cortados | `corte: dia` | desenho `toco`, `toco_broto` (última noite) ou `rocha_lascas`; bloqueia; não sacode, não dá fruta nem colheita. Volta adulto, sem fruta |
| `galho pedrinha vidrinho tronco` | | não bloqueiam; Agir cata |
| `entulho_a/b/c banco_quebrado poste_torto vaso_quebrado coluna_caida` | | bloqueiam; Agir tira (`CATA`). `coluna_caida` cobre 2 células em X (rot 1: em Z), (cx,cz) na primeira |
| `bancada` | | bloqueia; Agir abre Fazer; Usar com a mão vazia guarda. Só uma na ilha |
| `cama_folhas` | | bloqueia; 1x2: (cx,cz) = travesseiro, a outra em +Z (rot gira); Agir dorme; mão vazia guarda |
| `horta` | `planta, noites, watered, day` | só em terra arada; não bloqueia; `noites` = as que já contaram |
| `porteira`, `ponte` | | porteira vira item; `ponte` é item que faz a célula de água virar piso `ponte` (`world.sculpt('bridge')`), e a mão recolhe |
| `placa_ilha` | | na história começa na praça, com cadeado (`!historia.abriu('placa')`) |
| `porto` | construção 3x2, porta 1, `acao:'porto'` | fundo para a água; pronto, estende o píer |

`world.insert` conserva só esses campos, já conferidos: `corte` inteiro e tipo em `CORTE`; `obra` só em construção; `dono` só em `cottage_*`; `horta` com `planta` fora de `PLANTAS` é descartada. Células de `coluna_caida` e `cama_folhas`: `cellsOf(o)`, exportada por `buildings.js`, usada por mundo, editor, mapa e desenho.

## 7. Assinaturas
Os módulos novos existem também na vila: lá devolvem o objeto neutro (`ativa:false`, listas vazias, `ok:false`), e quem chama não testa se existem.
```js
// historia.js (progressão)
novaHistoria(), validHistoria(raw), createHistoria(ctx) → {
  ativa, pronta(type, dono?)→bool,          // de pé e sem obra. Na vila: sempre true
  feita(id), aberta(id), abriu(chave),      // na vila: true, false, true
  parado,                                   // relógio parado até o machadinho; na vila: false
  fase(npc)→'longe'|'barco'|'espera'|'mora', naIlha(npc)→bool,   // na vila: 'mora', true
  temFerramenta(id), ferramentas()→[ids], ganha(id, nivel?),     // na vila: as 6 de hoje
  missaoDe(npc)→{ m, nova }|null, abrir(id)→bool, leva(npc)→{ ok, deu, falta },
  missoes()→[{ id, npc, titulo, dica, nova, obra, metas:[{ texto, arte, tem, precisa }] }],
  pede(item)→{ texto, tem, precisa }|null,  // alguém pede este material agora? (aviso ao catar)
  socorro()→bool, viagem, desembarca(npc)→bool, update(dt) }
// pedidos.js (progressão): export const CONFERE = { [nome]: (ctx, meta, missao) => valor }  — só lê; no máximo uma varredura por segundo
//   nomes: canal pisos enfeites caminho cercado perto morro piscina
// obra.js (level)
createObra(ctx) → { falta(obj)→[{id,tem,precisa,bolsa}], progresso(obj)→0..1, nome(obj),
  canPor(item, at, rot, occupied)→{ok,reason,saem}, por(item, at, rot, occupied)→{ok,reason,obj},
  entregar(obj)→{ok,reason,deu,pronta}, recolher(obj)→bool, sugere(item)→{cx,cz,rot}|null }
// oficina.js (sistemas)
createOficina(ctx) → { receitas(bancada)→[{ id, pede:[{id,tem,precisa}], da, ferramenta, jaTem, pode, nova, grupo }], fazer(id, n, bancada)→{ok,reason,fez},
  corta(obj)→{ ferramenta, golpes }|null, bate(obj)→{ok,reason,caiu}, cata(obj)→bool, sacode(obj)→n, dia() }
// horta.js (sistemas)
createHorta(ctx) → { estagio(obj)→1|2|3, madura(obj), canPlantar(item,cx,cz)→{ok,reason}, plantar(item,cx,cz), regar(obj), colher(obj), arrancar(obj),
  agua, cabe, alcance, temAgua(cx,cz)→bool, encher()→bool, chuva()→n, dia()→n }
// barco.js e abertura.js (movimento)
createBarco(ctx) → { group, update(dt), ocupado }      createAbertura(ctx) → { deve, prepara(), toca()→Promise, pula(), update(dt) }
```
Funções novas nos que já existem:
- **`world.js`**: `buildingOf(type, dono?)`, `finish(id)`, `unplot(id)`, `vaga(cx,cz,longe)`, `isPier(cx,cz)`, `eraTerra(cx,cz)` (o mapa original tinha terra: o canal só conta água nova), `mar()→Uint8Array` (água ligada à borda; hoje mora em `systems.js:496`), `house.existe`. `building(type)` devolve também obra: quem usa a construção pergunta `historia.pronta(type)`. `createWorld(map, saved, events)` lê `map.raiz ?? 'house'`; `validWorld(w, raiz='house')`: **na vila continua exigindo a casa**. `canEdit/edit` ganham `'land'` (enche com grama) e `'beach'`.
- **`buildings.js`**: `porto`, `pierOf(o)`, `lotAhead(type, cell, dir, rot)`, `cellsOf(o)`, `placaOf(o)→{x,z,yaw}` (a plaquinha: na borda da frente, coluna `porta+1`; `porta+2` na prefeitura).
- **`systems.js`**: `update` não anda com `historia.parado`; chama `oficina.dia()` e `horta.dia()` ao virar o dia (nos dois caminhos, meia-noite e `sleep`, uma vez cada) e `horta.chuva()` em `rain`. `state.shovel` aceita, na história, `land lower floor beach raise` (Terra, Abaixar, Piso, Praia, Morro); na vila, os 3 de hoje.
- **`props.js`**: escolhe o desenho pelo **objeto**, não pelo nome do modelo (`isBuilding(o.type)`, não `isBuilding(r.model)`). Prefeitura e chafariz em obra → `townhall_ruina`, `fountain_ruina`. As outras → uma malha montada com `obra_estaca` nos cantos e a cada 2 m, `obra_corda` entre elas (aberta na porta), `obra_placa` em `placaOf`, `obra_pilha_1..3` pelo progresso e, da metade em diante, `obra_armacao`. Obra não acende nem tem halo.
- **`rooms.js`**: `rooms.get('townhall')` devolve a sala `townhall_ruina` enquanto `!historia.pronta('townhall')`; as duas têm `id:'townhall'` e as duas estão em `rooms.list` (preparo dos shaders e gráficos). `keeper.senta:true` = atende sentado. Ponto com `dorme:true` = cama de folhas.
- **`npc.js`**: `list` só tem quem está na ilha; `chegada` cria o vizinho no píer; `n.marca` = "!" sobre a cabeça. **`npcs.js`**: `AGENDA_ESPERA` (ponto `chegada`; à noite, dorme na sala da prefeitura) para quem está em `'espera'`.
- **`progress.js`**: na história, `atual()` devolve a missão mais antiga aberta no formato de hoje (`{ goal:{id,titulo,dica,premio,alvo}, valor, feito }`); dos objetivos antigos, só os com `historia:true` em `goals.js` contam e aparecem. Exporta `passa(filtro, dados)`.
- **`dialogues.js`**: conversa que fala de alguém, de um lugar ou da vila ganha `cita:[ids de npc ou tipos de construção, ou 'vila']`; `getDialogue(id, { ..., vale })` só sorteia se `vale(c)` for verdadeiro para cada uma. Sem `vale` (vila): como hoje.
- **`ui.js`**: `fazer(obj|null)`, `obra(obj)`, `cartao({arte, titulo, texto})` (missão nova ou pronta), `pensa(texto)`, `dica(chave, texto)`; aba **Missões**; barra e gaveta vindas de `historia.ferramentas()`; gotas sobre o regador; blocos de piso que restam.
- **`cam.cena({x,z,dist,yaw,pitch,s})→Promise`**, `cam.solta()` já existe: não reusar o nome. **`anim.js`**: ações `axe`, `pick`, `martelar`, `deitado` (laço), `acordar`, `mostra`. **`empunha.js`**: `axe` e `pick`, medidas da pá.

Ordem de criação em `main.js`: state, world, **historia, obra, oficina, horta**, tempo, terrain, props, ... (como hoje) ..., npcs, critters, fazenda, **barco**, ..., editor, **abertura**. Em `tick`, `historia.update`, `barco.update` e `abertura.update` rodam sempre (dentro ou fora de casa).

## 8. Regras que o código garante
- **Conversa:** com missão nova, primeiro `FALAS.pedir` e as respostas; missão com `leva` oferece "Entregar". Depois, o menu de sempre: "Ver a loja" só com a loja pronta; no prefeito, "Ver a cartola" e "Ver coleção" só com a prefeitura pronta, "Pedir sementes" quando `socorro()` vale; "Melhorar a vila" nunca. Fechou no meio: recomeça.
- **Obra:** Agir até 0,95 m da borda, por qualquer lado, abre a janela; na prefeitura, a porta tem preferência. Entrega-se só **do lado de fora**, aos poucos: sala e fachada nunca trocam com o jogador dentro. Última entrega = pronta na hora.
- **Terreno:** lote na mão mostra a pegada inteira à frente; `R` gira; o motivo do não aparece. Flor, concha e o que se cata voltam para a mochila; árvore, toco, pedra, construção, `mailbox sellbox placa_ilha bancada cama_folhas horta`, água e gente impedem. Sem material entregue, recolhe-se (inclusive o chafariz em ruína, que vira `lote_chafariz`); depois, só pela plaquinha.
- **Porto:** a célula atrás da coluna do meio tem de ser água (mar ou canal ligado ao mar). Píer = células de água em linha atrás dele, até 4, **deixando sempre 1 livre** para o barco; com 1 só, não há píer. O barquinho segue a água por busca em largura, da borda do mapa até essa célula (passa em canal de 1 m); sem rota, o visitante aparece no cais, sem cena.
- **Pá:** segurar repete Terra, Abaixar, Piso e Praia; Morro, não. Piso calçado gasta 1 bloco e devolve o que tirou.
- **Regador:** 1 gota por bloco regado; Usar virado para mar, lago ou chafariz **pronto** enche tudo. Regadorzão rega 3 em fila. Chuva rega e enche. Na vila, sem limite.
- **Horta:** cresce 1 por noite só se regada; sem água, espera; nunca morre. Fora da estação a única termina e a contínua dorme (desenho 2, amarelado). Pá e enxada não mexem na célula plantada; a mão tira e devolve a semente.
- **Machado e picareta:** segurar Usar repete. Só árvore adulta. As mãos vazias **não** arrancam árvore adulta nem pedra na história; mudas e flores, sim.
- **De manhã:** `CATA` põe `manha` até `max`, em chão livre, longe de portas, terra arada e piso calçado; pedras completam 12 (pedreira; sem vaga, praia).
- **Missão cujo lote sumiu** da mochila e do chão: `confere` devolve o lote. Bancada perdida: idem.
- **Barquinho:** com o porto pronto e `viagem` nula; o estado manda, o desenho segue. Recarregou no meio: a pessoa já desembarcou.
- **Abertura:** só se `!abriu`; o jogador já está deitado quando a tela clareia; um toque pula. Fechou no meio: repete.
- **Voltar para casa:** sem casa, "Voltar para a prefeitura".
- **Plaquinha:** trancada, Agir só fala. Aberta, o editor só move e gira (sem terra, praia, água, relevo, piso nem ponte).
- **Fazendinha:** bichos só com o celeiro pronto. Deserto, portal e melhorias da vila não aparecem.

## 9. O que quebra sem a cidade (tratar todos)
| Onde | O que supõe | Regra |
| --- | --- | --- |
| `world.js:47` | save sem casa é inválido | `validWorld(w, raiz)` |
| `world.js:66-78` | pontos e início presos à construção do mapa a até 3,2 m | na história quem anda são só as `moradas`; `spawn` não se liga a nada |
| `world.js:197-204` | lugares de `map.obras` | `obras: []` |
| `world.js:205` | `building('house')` existe | `house.existe=false`; `cx,cz,door` = porta da prefeitura |
| `world.js:241` (`remove`) | nada de construção sai | obra sai por `unplot` |
| `world.js:518-519` | erro sem casa | exigir `raiz` |
| `save.js:56,138-190` | mapa, portal, melhorias, `PLACA` | história tem o seu `complete`: só devolve a bandeja, perto da porta da raiz |
| `save.js:263` | `standing` com `MAP` | mapa da vaga |
| `main.js:148` | `createWorld(MAP...)` | mapa da vaga |
| `main.js:278-289` | placa ou porta da casa | sem as duas: porta da raiz; se tapada, `world.vaga` |
| `main.js:292-297` | sala tem construção com o mesmo tipo | já aceita null; conferir a prefeitura em ruínas |
| `main.js:217-226,254` | boas-vindas e "novo jogo" com uma ilha só | abertura no lugar do aviso; `ctx.saves` |
| `main.js:364-380` | voltar para casa | regra da seção 8 |
| `npc.js:727` | cria os 12 | só `naIlha`; os outros em `chegada` |
| `npc.js:335` | `building(n.posto)` existe | posto só com `pronta(posto)`; senão anda com `AGENDA_ESPERA`. Em `obra` pronta, instala. Exceção: o prefeito atende sempre, também na ruína |
| `npc.js:101` | `points[ponto]` | já cai no `spawn`; na história cai em `chegada` |
| `npc.js:495` | sorteia qualquer porta para a carta | pular obra |
| `npc.js:677` | `% list.length` | proteger lista vazia |
| `npc.js:59-75` | `evita` por construção | vale também para obra e porto |
| `fazenda.js:7,97,111` | `CERCADO` em células fixas da vila | na história, procurar cercado em volta da porta do celeiro; sem celeiro, `group.visible=false`, `perto` null, `cells` vazio |
| `critters.js:136,149,473-474` | árvore adulta em pé | árvore com `corte` não conta nem serve de poleiro; obra e ruína têm altura própria |
| `systems.js:34`, `save.js:16`, `ui.js:12`, `player.js:23` | 6 ferramentas fixas | juntar `axe` e `pick` no fim (teclas 7 e 8); quem mostra e valida é `historia.temFerramenta` |
| `systems.js:282,288` | prêmio e catálogo com tudo | prêmio só com a prefeitura pronta; catálogo sem itens `historia` na vila |
| `systems.js:406,470,552` | sacudir, arrancar e fruta em toda árvore | pular quem tem `corte` |
| `systems.js:25,34,42` e `save.js:17` | pá com 3 modos | 5 na história |
| `systems.js:620-640` | relógio sempre anda | `historia.parado` |
| `interact.js:116,142` | toda construção tem porta de uso | obra → janela da obra; townhall em obra → porta + obra |
| `interact.js:266-285` | prefeito: coleção e melhorias; lojista: loja | seção 8 |
| `interact.js:498` | ponto `vila` | só na vila |
| `ui.js:808`, `shop.js:7` | "vender tudo" | não leva `fixo` nem `horta` |
| `ui.js:785-804` | janela Melhorar a vila | nunca aberta na história |
| `ui.js:956` | teclas 1 a 6 | até 8, número fixo por ferramenta; a que não existe não responde |
| `ui.js:698-705`, `progress.js:78-94` | `GOALS` | missões (seção 7) |
| `editor.js:772-781` | placa, casa e caminho até toda porta | sem casa, porta da raiz; ferramentas de terra escondidas |
| `mapview.js:17-18,95-109` | nomes e desenho por tipo | obra: estacas e "Obra: ..."; prefeitura em ruínas com desenho próprio; "!" de quem quer falar |
| `props.js:303,702` | construção reconhecida pelo nome do modelo | pelo tipo do objeto |
| `camera.js:257-261` | chafariz e lugares do passeio | já aceita faltar; conferir com ruína |
| `pontes.js:100` | toda célula `ponte` vira tábua | pular `world.isPier` |
| `grass.js:25` | folga por tipo | incluir os tipos novos |
| `goals.js` (`visitar_vila`, `comprar_vila`, `editar_ilha`, `atravessar_portal`, `amigos_deserto`, `melhorar_vila`) | vila e deserto | sem `historia:true` |
| `dialogues.js` (umas 100 falas citam vizinho ou lugar) | todos existem | `cita` |

O resto que usa `world` (terrain, sky, clima, fishing, audio) só lê altura, piso e objeto: não supõe cidade. `deserto.js` e `combate.js` continuam sendo criados e nunca abrem.

## 10. Modelos
Origem no chão, no centro da pegada; frente +Z. Nomes exatos, já em produção; `assets.js` e `tools/build.mjs` já vão carregar os dois arquivos (outro técnico, na compressão).
- **`assets/historia.glb`**: `townhall_ruina` (7x5; mesma porta da prefeitura; sem nó `windows`), `fountain_ruina` (3x3, seco), `banco_quebrado`, `poste_torto`, `vaso_quebrado`, `entulho_a`, `entulho_b`, `entulho_c` (1x1), `coluna_caida` (2x1), `obra_estaca`, `obra_corda` (1 m ao longo de X, centrada), `obra_placa`, `obra_pilha_1..3`, `porto` (3x2, fundo para o mar; nós `body`, `bulb`), `pier` (1x1), `pier_ponta` (`body`, `bulb`), `barquinho` (`body`, `vela`; origem na linha da água; até 0,95 m de largura, para caber no canal).
- **`assets/oficina.glb`**: `toco`, `toco_broto`, `tronco`, `galho`, `pedrinha`, `rocha_lascas`, `bancada`, `cama_folhas` (1x2), `axe`, `pick` (pivô e cabo da `shovel`), `banquinho`, `mesa_quebrada`, `estante_caida`, `cadeira_quebrada`, `quadro_torto` (parede, costas em z=0), `papeis`, `balde_goteira`, `tabuas_soltas`, `cortina_rasgada` (parede), `vaso_tombado`; por planta X: `horta_X_1` (broto), `horta_X_2`, `horta_X_3` (madura) e `item_X` quando preciso. X = chave de `PLANTAS`: `beterraba cenoura couve strawberry tomate milho watermelon abobora`.
- **Faltam na lista de produção; pedir já:** `vidrinho` (vidrinho do mar, no chão), `cadeado` (pendura na `placa_ilha`), `obra_armacao` (armação de madeira, módulo de 1 x 1 m por 1,6 m de altura que `props.js` repete no terreno, em vez de 3 tamanhos), `pedrinha` serve também para a praia, e `rocha_lascas` é a "pedrinha baixa". Fumaça da chaleira na ruína: por código (`clima.js`), visível por cima das árvores.

Tetos: ruína da prefeitura 21 mil triângulos, chafariz e porto 8 mil, bancada e barquinho 3 mil, horta 1.200 por pé, miudezas 300 a 600. O píer ergue as tábuas no nível 1 (0,5 m), como as pontes.
Modelo que falta não derruba o jogo: `props.js` avisa no console e segue; `make` e `geo` direto dão erro, então pergunte `assets.has`. O teste final não aceita nenhum aviso.

## 11. Donos e ondas
**Onda 0, técnico sozinho e curta:** cria todos os módulos e dados novos como esqueleto neutro com as assinaturas acima, liga `main.js`, `save.js` e `ctx.saves`. O jogo abre nas duas vagas (a história com um mapa provisório: uma ilha lisa com a prefeitura) e todos os testes de hoje passam. Só então os outros trocam os esqueletos.

**Onda 1, todos ao mesmo tempo** (nenhum arquivo se repete):
| Dono | Arquivos | Faz | Até o vizinho entregar, usa |
| --- | --- | --- | --- |
| economia | `data/items.js`, `data/receitas.js`, `data/horta.js`, `shop.js` | itens, receitas, obras, corte, horta, preços. **Entrega primeiro** | o 08 |
| progressão | `historia.js`, `pedidos.js`, `data/historia.js`, `data/goals.js`, `progress.js` | 20 missões, conferência das brincadeiras, ferramentas, quem chega e quando | receitas pequenas, em teste próprio |
| level | `data/mapa-historia.js`, `world.js`, `data/buildings.js`, `obra.js`, `editor.js`, `mapview.js`, `mapa.css`, `editor.css` | mapa, terreno, obra, porto e canal, editor limitado, mapa de papel | `OBRAS` com 2 materiais |
| sistemas | `oficina.js`, `horta.js`, `systems.js`, `interact.js`, `fishing.js`, `bag.js`, `tempo.js` | fazer, cortar, catar, horta, água, pá de 5 modos, todos os Agir e Usar | `ctx.historia` e `ctx.obra` falsos em Node |
| simulação | `npc.js`, `data/npcs.js`, `critters.js`, `fazenda.js` | quem está na ilha, espera, "!", hóspedes à noite, instala na loja, bichos | `fase()` falso |
| movimento | `anim.js`, `player.js`, `camera.js`, `empunha.js`, `barco.js`, `abertura.js` | golpes, acordar, barquinho, cenas | pá no lugar do machado, caixa no lugar do barco |
| roteirista | `data/dialogues.js`, `data/falas-historia.js` | falas novas; `cita` em todas as antigas | ids do 08 |
| telas | `ui.js`, `menu.js`, `options.js`, `index.html`, `style.css`, `menu.css` | duas ilhas no menu, guardar e trazer, Fazer, obra, Missões, cartão, pensamento, cartola, barra | listas de exemplo com o formato da seção 7 |
| interiores | `data/rooms.js`, `rooms.js`, `interior.js`, `blender/lojas.py`, `blender/moveis.py` | prefeitura destruída, banquinho, cama de folhas | móveis de hoje |
| exteriores | `terrain.js`, `grass.js`, `sky.js`, `clima.js`, `material.js`, `blender/flora.py`, `blender/folhas.py`, e o script de `historia.glb` | ruínas, praça, porto, terra regada mais escura, gramado em volta de obra e horta, fumaça | |
| objetos | `pontes.js`, `cercas.js`, `icons.js`, `icones/`, e o script de `oficina.glb` | ferramentas, bancada, tocos, horta, móveis quebrados; ícone de **todo** item novo | ids da economia |
| som | `audio.js` | machado, picareta, martelo, árvore caindo, encher água, colheita, barco, chegada, abertura | eventos da seção 5 |
| testes | `tests/` | robô da história, saves, sorteio de arrumações | esqueletos |
| técnico | `main.js`, `save.js`, `saves.js`, `props.js`, `core.js`, `device.js`, `tools/` (menos o que está na compressão) | saves, desenho dos objetos novos, junção | caixas no lugar dos modelos |

**Onda 2, técnico e testes:** junção na ordem da seção 13, o robô joga tudo, medição de peso. **Onda 3:** cada dono corrige o seu; fotos para o Diretor.

## 12. Ganchos de teste
- `index.html?teste&ilha=historia` abre a história pulando menu e abertura; `&abertura` mostra a abertura; sem `ilha=`, a vila, como sempre. `window.__jogo` = `ctx` e `await __passo(s)`, como hoje.
- **`tests/robo-historia.js`** (corpo de função com `(c, passo)`, como `robo-deserto.js`), só com a API pública: `missoes()` → se `nova`, `abrir(id)`; para cada meta: `constroi` → `obra.sugere(lote)`, `obra.por`, `systems.addItem` do que falta, `obra.entregar`; `tem` → `oficina.fazer` e `systems.plant`; `leva` → `addItem` e `historia.leva`; `confere` → `world.edit` e `systems.plant` até o valor chegar; `conta` → pelas ações de verdade (nunca `emit`). Espera de barco → `systems.sleep()` e `desembarca`. Meta: do começo à última missão em menos de 60 s, em Node e no navegador.
- **Teste honesto de recursos (Node):** o mesmo robô sem `addItem`, só catando, cortando e plantando, em até 30 dias de jogo; confere a conta do 08 §6 (porto no dia 3, primeira loja no 4) e prova que nada trava.
- `check.mjs` ganha: formato dos dados (toda referência existe; `depois` sem ciclo; toda receita alcançável com o já liberado), mapa da história (tudo ligado por terra, 3+ lugares para cada lote, lugar para o porto), 10 arrumações sorteadas, `cita` (nome de vizinho ou lugar numa fala exige `cita`), ida e volta de `serialize` com cada tipo novo.
- Saves: guardar e trazer dá o mesmo texto; 20 arquivos estragados não mudam nada; trocar de vaga 3 vezes sem perder; ilhas da 0.2 à 0.9 iguais; sem espaço, a antiga fica.
- Recarregar em cada fase (missão pedida, obra pela metade, barco a caminho, abertura) e comparar o estado.

## 13. Riscos e ordem de integração
**Mais perigosos, do pior ao menor**
1. **Gravar na vaga errada** (`pagehide` depois da troca; importar por cima da ativa). Chave fixa em `createSave`, `stop()` antes de tudo, teste próprio.
2. **`world.js`**: qualquer afrouxamento de `validWorld` ou `refresh` atinge a vila. Tudo passa por `map.raiz`; rodar os saves antigos a cada mudança.
3. **`npc.js`**: vizinho entrando com o jogo andando, e mudando de "anda" para "atende" quando a loja fica pronta (cena, sala, colisor do balcão uma vez só).
4. **Sala da prefeitura** trocando com o prefeito dentro: `setKeeper` empilha colisor a cada chamada; as duas salas recebem o colisor uma vez.
5. **`props.js`**: `corte`, `horta` e `obra` trocam de desenho com o mesmo `id`; a troca passa por `object:change`. Muitos desenhos novos com poucas cópias pesam em chamadas: horta e miudezas instanciadas, obra em uma malha só. Limites de `tests/jogo.cjs` (205 chamadas, 580 mil triângulos) valem também com a cidade completa.
6. **Item de missão perdido**: `fixo`, e a devolução do lote sumido (seção 8) sem nunca duplicar.
7. **Porto e canal:** barco sem rota, canal fechado depois de pronto, píer que ocupa a única água. Tudo se decide de novo a cada viagem; `sugere('lote_porto')` tem de achar lugar em toda arrumação sorteada.
8. **Metas que olham o mundo** (`pedidos.js`): caras se rodarem a cada quadro, e injustas se piscarem. Uma por segundo, só das missões abertas, e travam ao cumprir.
9. **Tamanho do arquivo** com os dois GLB: medir contra a meta de 10 MB da compressão.

**Ordem de junção:** esqueletos (onda 0) → dados (items, receitas, horta, historia) → `buildings` + `world` + mapa → `save`/`saves` + `main` → `historia` + `obra` + `oficina` + `horta` + `systems` → `props` + GLB → `interact` → `npc` + `rooms` + `barco` → `anim`/`player`/`empunha`/`camera`/`abertura` → `ui`/`menu`/`options` → falas → editor, mapa, som, ícones. Depois de cada passo: `node tests/check.mjs`; a partir de `props`, `node tools/build.mjs` e `node tests/jogo.cjs` com os cenários da vila.

## 14. Decidido pelo coordenador
1. **Plaquinha:** na praça desde o começo, com cadeado, como no 08.
2. **Pá de 5 modos:** só na história.
3. **Ficam para depois:** plateia na inauguração, hóspedes dormindo na sala à noite, foto da ilha no cartão do menu. **Entram:** fita, confete e palmas de quem estiver perto, e a armação no meio da obra.
4. **Commits e envios:** só o coordenador.

## 15. Avisos dos donos (leia antes de começar)
- **Itens (economia):** `ITEMS[id]` acha todos, mas `Object.keys/entries(ITEMS)` só lista os da vila. Listas da história usam `idsItens(ctx.historia.ativa)`. Loja: `ctx.shop.itens(loja)`, `ctx.shop.preco(id)` (0 = não vende) e `ctx.shop.achado(id)`, nunca `SHOPS[x].itens` nem `ITEMS[id].venda`.
- **Porteira:** `colocaHistoria:true`; vale como `coloca` só na história. **Semente de horta:** `planta:'horta'`, `horta:'<chave>'`; morango e melancia são `semente_strawberry` e `semente_watermelon`.
- **Receitas:** ids do código; `regadorzao` = `{ ferramenta:'can', nivel:2 }`. Também exportam `DE_ONDE[item]`, `GRUPOS`, `obraDe(type, dono)`, `naEstacao(id, estacao)`.
- **Lotes:** `lote_` + casa, chafariz, porto, floricultura, zeca, farmacinha, pesca, pipoca, celeiro, tobias, hortifruti, mel, lanches, lentilha, picole.
- **Mapa:** os 10 montinhos que dão pedra e prego são `entulho_a/b/c`. Banco, poste, vaso e coluna quebrados são extras, sem prego.
- **Modelos:** `cama_folhas` com a cabeceira em -Z, deitar a 0,17 m. `cadeado` tem a mesma origem e o mesmo giro da `placa_ilha`. `cortina_rasgada`: origem no chão, costas em z=0. `axe` e `pick` têm o nó `tip`. `banquinho`: assento a 0,42 m. As plantas trazem o próprio montinho de terra.
- **Falas (roteirista):** `acordar` é a conversa na ruína (`outra` responde e volta à última pergunta); `bancada` vem logo em seguida, com o machadinho; as de `casa` são da plaquinha. `vale(id)`: vizinho = `naIlha`; construção = `pronta(type)` (`fountain` vale também para a praça); `vila` = falso. `AVISOS.falta`, `semente_estacao`, `placa_conta` e `chegada` têm `{x}` para preencher. Falas repetem números das brincadeiras do 08: mudou lá, muda no arquivo de falas. O mapa novo precisa manter o lago.
- **Modelos grandes:** `obra_placa`: face lisa de 0,54 x 0,36 m, centro em y=0,64, plano z=+0,07. `pier` e `pier_ponta`: y=0 é o topo das tábuas (ponha em y=0,5), emenda em Z, ponta para -Z; `bulb` da ponta em (0,22; 0,77; -0,40). `porto`: `bulb` em (0,98; 1,70; 0,78). `barquinho`: 0,92 x 2,3 m, y=0 na linha da água, proa em +Z, passageiro em pé em (0; 0,06; -0,2). `townhall_ruina`: porta aberta de 1,0 m no centro. `coluna_caida` ao longo de X.

## 15. Como ficou a onda 0
- Abrir a história no teste: `?teste&ilha=historia` (`&abertura` toca a abertura, `&menu` mostra o menu). Não grava o ponteiro.
- `save.js` exporta também `mapaDe(vaga)`, `chavesDe(vaga)` e `storage()`; `createSave` ganhou `retoma()` (volta a salvar se a troca falhar).
- `ctx.saves` tem ainda `escolhe()` e `confere(texto)`, para a tela não importar nada. `joga`, `nova` e `traz` só voltam se deu errado: `{ ok:false, motivo:'espaco'|'bloqueado'|'ocupado'|'erro' }`; `guarda()` devolve também `'vazia'`. Arquivo ilegível chega como `''` em `escolhe()` e dá `'estragado'` em `confere`.
- Ao trocar, o ponteiro é escrito **antes** de gravar a vaga e desfeito se a gravação falhar (antes, uma falha no ponteiro deixaria a ilha já substituída).
- `world.house` na história sem casa: `existe:false`, com lugar, giro e porta da prefeitura. Já feitos em `world.js`: `raiz`, `moradas`, `buildingOf`. O resto da seção 7 é do level.
- `npc.js` já cria só quem está na ilha; criar na `chegada` é da simulação. `props.js` já desenha a ruína da prefeitura e do chafariz; estacas, toco e horta entram na onda 1 (técnico).
- `mapa-historia.js` é provisório (ilha lisa). `historia.parado` já funciona, mas `systems.js` ainda não o consulta.

## 16. Sons (som)
Saem sozinhos pelos eventos da seção 5: quem emite o evento não chama `play` (sairia dobrado). Só com `play()`: `cadeado` (interact, plaquinha trancada), `ondas` (abertura, tela escura), `olhos` (abertura, pálpebras abrindo). `sacode` emite `shake{obj}`. O "tum" da árvore sai 0,85 s depois de `corte`; as palmas da obra pronta, de 0,35 a 2,75 s. `abertura.deve` continua verdadeiro durante a cena.

## 17. Ícones (objetos)
Interface: `ui_missao ui_fazer ui_martelo ui_cadeado ui_cadeado_aberto ui_entregar ui_gota ui_gota_vazia ui_barco ui_guardar ui_trazer ui_ilha_vila ui_ilha_historia`. Pá na história: `pa_` + `state.shovel` (não `ui_`). Ferramentas: `tool_axe tool_pick tool_regadorzao`; toda receita atende pelo próprio id. Obras: `obra_` + chave de `OBRAS` (`obra_house`, `obra_cottage_a:esquilo`). Lotes: id do item.
