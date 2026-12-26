// 書いてある得（手順16）：遊び方と、こうもりのひとことにある「〜すると得」を1行ずつ。tools/gains.mjs が「有り ÷ 無し」を測る。
import { chant, total } from './spell.js';
import { WINDOWS } from './windows.js';
import { endless } from './endless.js';
import { baseLine, climb } from './solve.js';
import { rand } from './rng.js';

const dice = (seed) => { let s = seed; return (l) => { const [r, n] = rand(s); s = n; return l[Math.floor(r * l.length)]; }; };
const line = (l) => l.map(([h, f, r]) => ({ h, f, r: r ?? null }));
const amount = (sc, l) => total(chant(sc, line(l)).scene);
const heads = ['animal', 'plant', 'made', 'white', 'red', 'blue', 'gold', 'sky', 'sea', 'edge', 'even', 'twin'];
const one = (fn) => (seed) => { const p = dice(seed * 131); return fn(endless(seed).scene, p(heads), p(heads), p); };
const MARKET = WINDOWS.find((w) => w.id === 'market');
const have = (n) => ({ h: ['even', 'made', 'most', 'animal', 'white', 'red', 'sky', 'sea', 'blue', 'twin', 'gap'].slice(0, n), f: ['level', 'motley', 'sheep', 'double', 'white', 'crowd', 'sink', 'rise', 'split', 'lonely'].slice(0, n), r: [] });
export const GAINS = [
  { text: '染めてから、その色をふやすと、大きくなる', what: 'おわりのない窓の合計（2字）', on: one((sc, a) => amount(sc, [[a, 'gold'], ['gold', 'crowd']])), off: one((sc, a) => amount(sc, [['gold', 'crowd'], [a, 'gold']])) },
  { text: 'たくさんの物に当たるほど、「当たった数だけ倍」は強い', what: '同じ窓で、当たる物が多い かしらと少ない かしら', on: one((sc) => Math.max(...heads.map((h) => amount(sc, [[h, 'crowd']])))), off: one((sc) => { const v = heads.map((h) => amount(sc, [[h, 'crowd']])).sort((x, y) => x - y); return v[v.length >> 1]; }) },
  { text: '「2回くりかえす」は、ふやす字にかこむ', what: 'おわりのない窓の合計（2字）', on: one((sc, a, b) => amount(sc, [[a, 'red'], ['red', 'crowd', 'again']])), off: one((sc, a) => amount(sc, [[a, 'red', 'again'], ['red', 'crowd']])) },
  { text: 'ほかの窓で読んだ字を持ってくると、もっと大きくなる', what: 'いちばの窓で組める一番', on: (s) => climb(MARKET, have(10), (r) => r.total, { tries: 3, seed: s }).v, off: (s) => climb(MARKET, have(4), (r) => r.total, { tries: 3, seed: s }).v },
];
export { baseLine };
