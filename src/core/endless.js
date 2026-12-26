// おわりのない窓：種から、絵と柱を作る。どの字も出る。願いは「大きな数」だけ
import { FEET, HEADS, KINDS } from './spell.js';
import { rand } from './rng.js';

const memo = new Map();
export function endless(seed) {
  if (memo.has(seed)) return memo.get(seed);
  let s = seed; const R = () => { const [r, n] = rand(s); s = n; return r; }, mix = (l) => l.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const w = 5, h = 3, seats = Array(w * h).fill(null), kinds = Object.keys(KINDS).filter((k) => k !== 'dragon');
  const where = { 0: ['cloud', 'moon', 'star', 'owl', 'swan', 'moth', 'bee'], 2: ['fish', 'whale', 'octopus', 'boat', 'swan'] };
  for (let r = 0; r < h; r++) mix([0, 1, 2, 3, 4]).slice(0, 3 + Math.floor(R() * 1.6)).forEach((c) => { const l = where[r] ?? kinds.filter((k) => !where[0].slice(0, 3).includes(k) && !where[2].slice(0, 3).includes(k)); const k = l[Math.floor(R() * l.length)]; seats[r * w + c] = { k, c: KINDS[k].plant && R() < 0.6 ? 'green' : ['white', 'red', 'blue', 'gold'][Math.floor(R() * 4)], n: 1 + Math.floor(R() * 4) }; });
  const hs = mix(Object.keys(HEADS)), fs = mix(Object.keys(FEET));
  // 5段のうち、かしらだけ・あしだけが2段ずつ彫られ、1段は空いている
  const pillar = mix([[hs[0], null, null], [hs[1], null, null], [null, fs[0], null], [null, fs[1], null], [null, null, null]]);
  const out = { id: 'free', name: 'おわりのない窓', need: 0, scene: { w, h, seats }, pillar, wishes: [{ t: 'light', n: 1000 }, { t: 'light', n: 10000 }, { t: 'light', n: 100000 }] };
  if (memo.size > 50) memo.clear(); memo.set(seed, out);
  return out;
}
