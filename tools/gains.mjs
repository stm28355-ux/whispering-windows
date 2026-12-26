// 書いてある得を「有り ÷ 無し」で測る（手順16）。得の表は src/core/gains.js。node tools/gains.mjs [--seeds 40] [--write]
// --write：docs/plan.md の「書いてある得の確かめ」に書く（同じ文の行は書きかえ、手で書いた「当てはまらない：…」は残す）
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { GAINS } from '../src/core/gains.js';
import { chunk, par, seedsOf, worker } from './pool.mjs';

const job = ({ i, seeds }) => seeds.map((s) => [GAINS[i].on(s), GAINS[i].off(s)]);
const HEAD = '書いてある得の確かめ';

// 測った比を、表に書き込む
export function fill(plan, rows) {
  const parts = plan.split(/^(?=## )/m);
  const k = parts.findIndex((x) => x.startsWith(`## ${HEAD}`));
  if (k < 0) throw new Error(`docs/plan.md に「${HEAD}」がない`);
  const lines = parts[k].split('\n');
  const a = lines.findIndex((l) => /^\|\s*-/.test(l)) + 1;
  let b = a; while (/^\|/.test(lines[b] ?? '')) b++;
  const name = (l) => l.split('|')[1].trim();
  const keep = lines.slice(a, b).filter((l) => name(l) && !rows.some((r) => r.text === name(l)));
  lines.splice(a, b - a, ...rows.map((r) => `| ${r.text} | ${r.what} | ×${r.ratio.toFixed(2)} |`), ...keep);
  parts[k] = lines.join('\n');
  return parts.join('');
}

if (!worker(job) && import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const at = process.argv.indexOf('--seeds');
  const n = at > 0 ? Number(process.argv[at + 1]) : 40;
  const jobs = GAINS.flatMap((_, i) => chunk(seedsOf(n), 10).map((seeds) => ({ i, seeds })));
  const done = await par(jobs, import.meta.url, job);
  const rows = GAINS.map((g, i) => {
    const l = done.filter((_, j) => jobs[j].i === i).flat();
    const sum = (c) => l.reduce((a, x) => a + x[c], 0);
    return { text: g.text, what: g.what, ratio: sum(0) / (sum(1) || 1e-9), win: l.filter((x) => x[0] > x[1]).length / l.length };
  });
  const mid = rows.map((r) => r.ratio).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
  for (const r of rows) {
    const ng = Math.abs(r.ratio - 1) < 0.02 ? '×効いていない' : r.ratio < 1 ? '△損をする' : rows.length > 2 && r.ratio > mid * 3 ? '△飛び抜けている' : '○';
    console.log(`${ng} ${r.text}（${r.what}） ×${r.ratio.toFixed(2)}　得した回 ${Math.round(r.win * 100)}%`);
  }
  if (process.argv.includes('--write')) {
    const f = new URL('../docs/plan.md', import.meta.url);
    writeFileSync(f, fill(readFileSync(f, 'utf8'), rows));
    console.log('docs/plan.md に書いた');
  }
}
