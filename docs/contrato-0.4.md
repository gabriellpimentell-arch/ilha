# Contrato 0.4: salas e bolsa

Vale sobre o 0.3 e o `CLAUDE.md` onde diferirem.

## Salas (farmacinha, floricultura, hortifruti e prefeitura)
- **`src/data/rooms.js`**: só dados. `ROOMS[tipo do prédio] = { size, look, keeper, trail, service, props, walls, spots }`. Sala nova = uma entrada aqui (e, se tiver dono, `sala` na agenda dele em `data/npcs.js`).
- **`src/rooms.js`**: `createRooms(ctx)` → `{ list, has(tipo), get(tipo) }`. Cada sala tem o mesmo formato da casa (`id scene size bounds colliders spawn exit interactables update`) e mais `keeper trail setKeeper(npc|null) staff`. Reaproveita `buildRoom`, `roomLight`, `addMerged` e `windowPane` de `interior.js`.
- **ctx**: `ctx.rooms` (criado antes dos vizinhos), `ctx.home` (a casa), `ctx.interior` = sala onde o jogador está ou esteve por último. Só a casa tem `edit`. `ctx.enterRoom(tipo)`, `ctx.enterHouse()`, `ctx.leaveHouse()` (sai de qualquer uma), `ctx.goHome()`.
- **Evento** `enter{onde}`: `'house'` ou o tipo do prédio.
- **Vizinhos**: agenda com `sala` faz o dono entrar pela porta e atender lá. `n.sala` diz em qual está; nela ele não ocupa célula do mapa. Se o jogador está vendo, ele anda pelo `trail`; se não, aparece no lugar. Prefeito: 7h às 19h na prefeitura.
- **Balcão sem dono**: o cliente se serve (loja ou livro da coleção). Barraquinhas continuam ao ar livre.
- Modelos em `blender/lojas.py` → `assets/lojas.glb` (até 1400 triângulos cada).

## Bolsa
- Mochila com alças (`bag`: `body` > `flap`, e `straps`) presa ao tronco, origem no pivô do quadril. Ao coletar, abre nas costas e o item voa por cima da cabeça para dentro; o jogador não para nem vira. A ação `bag` do rig não existe mais. Some ao sentar e dormir.
