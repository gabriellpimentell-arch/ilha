// Melhorias da vila: o Prefeito Barnabé aceita os achados do deserto e faz a obra, que fica para sempre. Só dados.
// pede: { item: quantos }. obras: onde cada peça aparece (células atuais do mapa); até lá, o lugar fica reservado.
// Peças: vila_canteiro e vila_estatua ocupam 1 célula e bloqueiam; vila_varal cobre 3 em linha (cx,cz = a do meio) e deixa passar.
// Os ids ficam nos saves (state.vila): não mude nem reaproveite.
export const MELHORIAS = [
  {
    id: 'canteiro', nome: 'Canteiros de cactos', arte: 'flor_cacto', pede: { flor_cacto: 3 },
    desc: 'Cactos floridos para enfeitar a praça.', feito: 'Os canteiros de cactos já estão floridos na praça!',
    obras: [{ type: 'vila_canteiro', cx: 38, cz: 25, rot: 0 }, { type: 'vila_canteiro', cx: 44, cz: 25, rot: 0 }],
  },
  {
    id: 'varal', nome: 'Varais de luzinhas', arte: 'casca_dourada', pede: { casca_dourada: 3 },
    desc: 'Bandeirinhas e luzes nas entradas da praça.', feito: 'Bandeirinhas e luzinhas enfeitam a praça!',
    obras: [{ type: 'vila_varal', cx: 41, cz: 24, rot: 0 }, { type: 'vila_varal', cx: 41, cz: 30, rot: 0 }],
  },
  {
    id: 'estatua', nome: 'Estátua do Tatuzão', arte: 'areia_estelar', pede: { areia_estelar: 3, ambar: 1 },
    desc: 'O dorminhoco mais querido do deserto, ao lado do portal.', feito: 'A estátua do Tatuzão já está ao lado do portal!',
    obras: [{ type: 'vila_estatua', cx: 35, cz: 26, rot: 0 }],
  },
];
export const isObra = (type) => typeof type === 'string' && type.startsWith('vila_');
/** Células que a peça cobre: [[cx, cz], ...]. */
export const obraCells = ({ type, cx, cz, rot = 0 }) => (type === 'vila_varal'
  ? [-1, 0, 1].map((i) => (rot % 2 ? [cx, cz + i] : [cx + i, cz])) : [[cx, cz]]);
