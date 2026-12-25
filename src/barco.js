// O barquinho que traz visitantes: vem do mar, encosta no píer do porto, deixa o visitante e vai embora.
// Esqueleto (1.0): desembarca na hora. A área `motor` completa a animação mantendo o nome da função.
export function createBarco(ctx) {
  const chega = (npc) => ctx.historia.desembarca(npc);
  ctx.events.on('barco', ({ npc }) => chega(npc));
  if (ctx.historia.viagem) chega(ctx.historia.viagem); // fechou o jogo com o barco a caminho
  return { update() {} };
}
