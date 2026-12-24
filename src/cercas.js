// Emenda das cercas: cada célula de cerca escolhe o desenho (reta, canto, T ou cruz) pelas vizinhas (dono: 14). Só conta, sem tela.
// Quem desenha os objetos (props.js) usa `desenhoCerca` no lugar do tipo e do giro, e refaz as `vizinhasCerca` quando uma cerca muda.
const CERCAS = new Set(['fence', 'fence_white']);
const LIGAM = new Set(['fence', 'fence_white', 'porteira']);
// Direções em volta da célula: 0 = +X, 1 = +Z, 2 = -X, 3 = -Z. Um giro de 90° (rot + 1) leva a direção d para d - 1.
const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const ehCerca = (type) => CERCAS.has(type);
const eixo = (o) => (o.rot || 0) % 2; // 0: corre em X; 1: corre em Z

/** Cercas em volta de `o` (de qualquer objeto) que podem mudar de desenho quando ele entra, sai, gira ou anda. */
export const vizinhasCerca = (world, cx, cz) => LADOS.map(([dx, dz]) => world.objectAt(cx + dx, cz + dz)).filter((v) => v && CERCAS.has(v.type));

/** Desenho de uma cerca: { modelo, rot } com rot em quartos de volta, como o dos outros objetos. */
export function desenhoCerca(world, o) {
  const meu = eixo(o), liga = [];
  LADOS.forEach(([dx, dz], d) => {
    const v = world.objectAt(o.cx + dx, o.cz + dz);
    // emenda se uma das duas aponta para a outra; duas cercas paralelas lado a lado ficam separadas
    if (v && v.id !== o.id && LIGAM.has(v.type) && (meu === d % 2 || eixo(v) === d % 2)) liga.push(d);
  });
  const reta = (e) => ({ modelo: o.type, rot: e });
  if (liga.length === 4) return { modelo: `${o.type}_cruz`, rot: 0 };
  let te = liga;
  if (liga.length === 1 && liga[0] % 2 !== meu) te = [meu, meu + 2, liga[0]]; // só uma cerca de lado: a reta continua e ganha um braço
  if (te.length === 3) return { modelo: `${o.type}_te`, rot: 3 - [0, 1, 2, 3].find((d) => !te.includes(d)) };
  if (liga.length === 2) {
    const [a, b] = liga;
    if ((b - a) % 2 === 0) return reta(a % 2);
    return { modelo: `${o.type}_canto`, rot: (4 - (a === 0 && b === 3 ? 3 : a)) % 4 }; // braços em a e a + 1
  }
  return reta(meu);
}
