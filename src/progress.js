// Progresso dos objetivos: ouve os eventos, conta, premia e grava em state.goals.
// state.goals = { [id]: { v: contagem, ok: feito, ids?: [valores distintos já vistos] } }
// Na Ilha do Recomeço só contam e aparecem os que já dá para fazer (NA_HISTORIA), e atual() mostra a missão mais antiga aberta (historia.js).
import { KINDS } from './core.js';
import { GOALS, NA_HISTORIA } from './data/goals.js';

/** Lê 'a.b' de um objeto sem quebrar se faltar algo no caminho. */
export function campo(dados, caminho) {
  let v = dados;
  for (const parte of caminho.split('.')) v = v?.[parte];
  return v;
}

/** O evento serve? filtro: { caminho: valor ou [valores] }. */
export function passa(filtro, dados) {
  if (!filtro) return true;
  for (const caminho in filtro) {
    const aceito = filtro[caminho];
    const v = campo(dados, caminho);
    if (Array.isArray(aceito) ? !aceito.includes(v) : v !== aceito) return false;
  }
  return true;
}

export function createProgress(ctx) {
  const historia = ctx.historia?.ativa ? ctx.historia : null;
  const metas = historia ? GOALS.filter((g) => g.historia).map((g) => ({ ...g, ...NA_HISTORIA[g.id] })) : GOALS;
  const vale = (goal) => !historia || !goal.quando || historia.liberou(goal.quando);
  const fila = []; // concluídos esperando o prêmio
  let premiando = false;

  // Lê de ctx.state a cada uso: continua certo se o save for trocado.
  const salvo = (goal) => ctx.state.goals?.[goal.id];

  function registro(goal) {
    const goals = (ctx.state.goals ??= {});
    return (goals[goal.id] ??= { v: 0, ok: false });
  }

  function situacao(goal) {
    const r = salvo(goal);
    const feito = !!r?.ok;
    return { goal, valor: feito ? goal.alvo : Math.min(r?.v ?? 0, goal.alvo), feito };
  }

  function contar(goal, dados) {
    if (salvo(goal)?.ok || !vale(goal) || !passa(goal.filtro, dados)) return;
    if (goal.distinto) {
      const id = campo(dados, goal.distinto);
      if (id == null) return;
      const r = registro(goal);
      r.ids ??= [];
      if (r.ids.includes(id)) return;
      r.ids.push(id);
      r.v = r.ids.length;
    } else {
      registro(goal).v++;
    }
    const r = registro(goal);
    if (r.v < goal.alvo) return;
    r.ok = true; // marca ANTES do prêmio: nenhum evento em cascata conclui de novo
    fila.push(goal);
  }

  // Um prêmio por vez. Se ele concluir outro objetivo, esse entra no fim da fila.
  function premiar() {
    if (premiando) return;
    premiando = true;
    try {
      while (fila.length) {
        const goal = fila.shift();
        const { coins, inv } = goal.premio ?? {};
        if (coins) ctx.systems.addCoins(coins);
        for (const id in inv) ctx.systems.addItem(id, inv[id]);
        ctx.events.emit('goal', { goal });
      }
    } finally {
      premiando = false;
    }
  }

  // Um ouvinte por evento; todos os objetivos contam ao mesmo tempo.
  for (const evento of new Set(metas.map((g) => g.evento))) {
    const doEvento = metas.filter((g) => g.evento === evento);
    ctx.events.on(evento, (dados) => {
      if (dados?.pulo) return; // o painel de testes pulou a hora: não conta para nada
      if (evento === 'terrain' && ctx.editor?.ativo) return; // pintar na edição da ilha não paga prêmio
      // O aviso do terreno não diz qual piso ficou: olha no mundo.
      if (evento === 'terrain') dados = { piso: KINDS[ctx.world?.kind?.(dados.cx, dados.cz)]?.id, ...dados };
      for (const goal of doEvento) contar(goal, dados);
      premiar();
    });
  }

  return {
    list: () => metas.filter((g) => salvo(g)?.ok || vale(g)).map(situacao),
    /** Primeiro objetivo ainda não feito, ou null se acabou tudo. Na história, antes dele vem a missão. */
    atual() {
      const missao = historia?.atual();
      if (missao) return missao;
      const goal = metas.find((g) => !salvo(g)?.ok && vale(g));
      return goal ? situacao(goal) : null;
    },
  };
}
