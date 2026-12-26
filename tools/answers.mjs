// 願い24個の答えを1つずつ探して、src/core/answers.js に書く。使う字が少ない窓の集まりから順に探すので、「どこの字が要るか」も分かる。
// node tools/answers.mjs（約10秒）。窓・字・願いを変えたら回す。test/audit.test.js が、答えが本当にかなうかを見る。
import { writeFileSync } from 'node:fs';
import { WINDOWS } from '../src/core/windows.js';
import { answerFor } from '../src/core/solve.js';
import { par, worker } from './pool.mjs';

export const partsOf = (ids) => { const p = { h: [], f: [], r: [] }; for (const id of ids) for (const g of WINDOWS.find((w) => w.id === id).pillar) g.forEach((x, j) => { if (x) p['hfr'[j]].push(x); }); return Object.fromEntries(Object.entries(p).map(([k, l]) => [k, [...new Set(l)]])); };
// 1窓だけ → ＋まきば → ＋もう1つ → … → 先に開く窓ぜんぶ
const setsFor = (w) => { const can = WINDOWS.filter((x) => x.need <= w.need && x !== w).map((x) => x.id), first = can.filter((x) => x !== 'meadow'), out = [[w.id], [w.id, 'meadow']]; for (const a of first) out.push([w.id, 'meadow', a]); for (let n = 2; n <= first.length; n++) out.push([w.id, 'meadow', ...first.slice(0, n)]);
  const late = WINDOWS.filter((x) => x.need > w.need).map((x) => x.id); for (let n = 1; n <= late.length; n++) out.push([w.id, ...can, ...late.slice(0, n)]); return out; }; // 先の窓の字を持って戻る願いもある
const job = ({ id, i }) => { const w = WINDOWS.find((x) => x.id === id); for (const set of setsFor(w)) for (const seed of [7, 77]) { const line = answerFor(w, w.wishes[i], partsOf(set), { tries: 40, seed }); if (line) return { id, i, set, line: line.map((g) => [g.h, g.f, g.r]) }; } return { id, i, set: null }; };
if (!worker(job)) {
  const l = await par(WINDOWS.flatMap((w) => w.wishes.map((_, i) => ({ id: w.id, i }))), import.meta.url, job);
  for (const x of l) console.log(`${x.set ? '○' : '×'} ${x.id} ${x.i + 1}  ${x.set?.join('＋') ?? '見つからない'}`);
  const body = WINDOWS.map((w) => `  ${w.id}: [\n${l.filter((x) => x.id === w.id).map((x) => `    ${JSON.stringify(x.line ?? null)},`).join('\n')}\n  ],`).join('\n');
  writeFileSync(new URL('../src/core/answers.js', import.meta.url), `// 願いの答え（1つずつ）。tools/answers.mjs が書く。手で直さない。\nexport const ANSWERS = {\n${body}\n};\n`);
  if (l.some((x) => !x.set)) process.exitCode = 1;
}
