// Abertura da história: acordar na praia (contrato 1.0). Dono: movimento.
// ESQUELETO (onda 0): marca como vista e segue. main.js chama prepara() antes de a tela clarear e toca() quando o jogo começa.
export function createAbertura(ctx) {
  const h = ctx.state.historia ?? null;
  return {
    get deve() { return !!h && !h.abriu; },
    prepara() {},
    async toca() {
      if (!h || h.abriu) return;
      h.abriu = true;
      ctx.events.emit('acordou');
    },
    pula() {},
    update() {},
  };
}
