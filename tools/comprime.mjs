// Comprime um GLB para ir dentro do jogo; o original em assets/ não muda. Quem abre de volta é src/assets.js (`abre`), que
// refaz o mesmo GLB na memória: mesmos nomes, nós, pivôs, ordem dos pontos e dos triângulos. Só os números são arredondados:
// posição numa grade única de 1/2^pos m (pontos encostados continuam encostados), normal em octaedro de `nor` bits e cor em
// sRGB de `cor` bits. Cada número vira a diferença para o anterior, com os bytes separados por casa, e tudo passa pelo zlib.
// O zlib é o de JavaScript (fflate, que vem com o Three): mesma entrada, mesmos bytes em qualquer máquina.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zlibSync } from 'three/addons/libs/fflate.module.js';

const AQUI = fileURLToPath(import.meta.url), CACHE = path.join(path.dirname(AQUI), '../node_modules/.cache/ilha-modelos');
/** Bits de cada coisa. Um modelo que piorar à vista ganha uma linha própria aqui, com mais bits. */
const PRECISAO = { padrao: { pos: 14, nor: 12, cor: 12 } };

const TIPOS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const PARTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const paraSRGB = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Lista de inteiros com n por ponto → 3 planos de bytes por coluna. */
function planos(a, n) {
  const c = a.length / n, out = new Uint8Array(c * n * 3);
  for (let j = 0, k = 0; j < n; j++, k += c * 3) {
    for (let i = 0, antes = 0; i < c; i++) {
      const v = a[i * n + j], d = v - antes, z = (d << 1) ^ (d >> 31);
      if (z >>> 24) throw new Error('número grande demais para a grade');
      out[k + i] = z; out[k + c + i] = z >> 8; out[k + 2 * c + i] = z >> 16;
      antes = v;
    }
  }
  return out;
}

/** Normal → dois inteiros (o octaedro aberto num quadrado). */
function octaedro(a, bits) {
  const m = 2 ** (bits - 1) - 1, out = new Int32Array(a.length / 3 * 2);
  for (let i = 0, k = 0; i < a.length; i += 3) {
    const s = Math.abs(a[i]) + Math.abs(a[i + 1]) + Math.abs(a[i + 2]) || 1;
    let x = a[i] / s, y = a[i + 1] / s;
    if (a[i + 2] < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    out[k++] = Math.round(x * m); out[k++] = Math.round(y * m);
  }
  return out;
}

/** Cor linear de 16 bits (rgba) → sRGB: verde, vermelho e azul em relação ao verde, opacidade. */
function cores(a, bits) {
  const m = 2 ** bits - 1, out = new Int32Array(a.length), q = (v) => Math.round(paraSRGB(v / 65535) * m);
  for (let i = 0; i < a.length; i += 4) {
    const g = q(a[i + 1]);
    out[i] = g; out[i + 1] = q(a[i]) - g; out[i + 2] = q(a[i + 2]) - g; out[i + 3] = q(a[i + 3]);
  }
  return out;
}

export function comprimeGLB(glb, { pos, nor, cor }) {
  if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('não é um GLB');
  const nj = glb.readUInt32LE(12), texto = glb.subarray(20, 20 + nj), json = JSON.parse(texto), bin = glb.subarray(28 + nj);
  const papel = [], blocos = [];
  for (const m of json.meshes ?? []) for (const p of m.primitives) {
    for (const [nome, a] of Object.entries(p.attributes)) papel[a] = nome;
    if (p.indices !== undefined) papel[p.indices] = 'indices';
  }
  if (json.accessors.length !== json.bufferViews.length || json.buffers.length !== 1) throw new Error('GLB fora do molde do exportador');
  json.accessors.forEach((A, i) => {
    const V = json.bufferViews[A.bufferView], n = PARTES[A.type], T = TIPOS[A.componentType], bytes = A.count * n * T.BYTES_PER_ELEMENT;
    if (A.bufferView !== i || A.byteOffset || A.sparse || V.byteStride || V.byteLength !== bytes) throw new Error('GLB fora do molde do exportador');
    const a = new T(Uint8Array.prototype.slice.call(bin, V.byteOffset ?? 0, (V.byteOffset ?? 0) + bytes).buffer);
    if (papel[i] === 'POSITION') blocos.push(planos(Int32Array.from(a, (v) => Math.round(v * 2 ** pos)), 3));
    else if (papel[i] === 'NORMAL') blocos.push(planos(octaedro(a, nor), 2));
    else if (papel[i] === 'COLOR_0' && T === Uint16Array && n === 4) blocos.push(planos(cores(a, cor), 4));
    else if (papel[i] === 'indices') blocos.push(planos(a, 1));
    else blocos.push(new Uint8Array(a.buffer)); // o resto (UV do rosto) vai como está
  });
  const cabeca = Buffer.alloc(8);
  cabeca.set([pos, nor, cor]);
  cabeca.writeUInt32LE(nj, 4);
  return zlibSync(Buffer.concat([cabeca, texto, ...blocos]), { level: 9, mem: 12 });
}

let receita = null; // muda quando este arquivo ou o zlib mudam: a cópia guardada deixa de valer
/** Bytes comprimidos de um .glb, com cópia guardada fora do git. */
export function modelo(arquivo) {
  receita ??= [AQUI, fileURLToPath(import.meta.resolve('three/addons/libs/fflate.module.js'))].map((f) => fs.readFileSync(f));
  const glb = fs.readFileSync(arquivo), nome = path.basename(arquivo, '.glb'), conta = createHash('sha256');
  for (const b of [...receita, glb]) conta.update(b);
  const guardado = path.join(CACHE, `${nome}-${conta.digest('hex').slice(0, 16)}.z`);
  if (fs.existsSync(guardado)) return fs.readFileSync(guardado);
  const out = comprimeGLB(glb, PRECISAO[nome] ?? PRECISAO.padrao);
  fs.mkdirSync(CACHE, { recursive: true });
  for (const f of fs.readdirSync(CACHE)) if (f.startsWith(`${nome}-`)) fs.rmSync(path.join(CACHE, f), { force: true });
  fs.writeFileSync(`${guardado}.${process.pid}`, out);
  fs.renameSync(`${guardado}.${process.pid}`, guardado); // só aparece inteira, mesmo com duas montagens ao mesmo tempo
  return out;
}
