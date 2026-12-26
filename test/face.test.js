// 遊びの形と画面の顔を決めないまま先へ進むのを止める（手順4）。0.1.x の間は見ない。
// 前は土台の配置がそのまま残り、3本続けて同じ見た目・同じ形になった（2026-12-22）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION } from '../src/version.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
export const early = (v) => /^0\.[01]\./.test(v);

// 見つかった抜けを返す（空ならよい）
export function missing(plan, html, src = html) {
  const out = [];
  const part = (name) => plan.split(/^## /m).find((x) => x.startsWith(name)) ?? '';
  const form = part('遊びの形');
  for (const k of ['形', 'なぜこの形か', '直前の2本の形']) if (!new RegExp(`^- ${k}：[ \\t]*\\S`, 'm').test(form)) out.push(`遊びの形：「${k}」が空`);
  // 「何を目指すのか分からない」が3本続いた（Cloud Collie・仮面市長・どっかんサーカス）。目当ての文が、ゲームの中に本当にあるかまで見る
  if (!/^- 1回遊ぶ間に目指す物[^：\n]*：[ \t]*\S/m.test(form)) out.push('遊びの形：「1回遊ぶ間に目指す物」が空');
  const say = form.match(/^- 目当てを伝えるゲームの中の文[^：\n]*：[ \t]*(\S.*)$/m)?.[1].trim().replace(/^「(.*)」$/, '$1');
  if (!say) out.push('遊びの形：「目当てを伝えるゲームの中の文」が空'); else if (!src.includes(say)) out.push(`目当ての文「${say}」が、ゲームの中にない`);
  const rows = part('画面の顔').split('\n').filter((l) => /^\|/.test(l)).slice(2).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
  if (rows.length < 8) out.push('画面の顔：項目が足りない');
  for (const [k, v, d] of rows) if (!v || !d) out.push(`画面の顔：「${k}」が空`);
  if (/data-face="(none)?"/.test(html)) out.push('index.html の data-face が none のまま（仮の画面）');
  return out;
}

test('遊びの形と画面の顔が決まっている（0.2.0 から）', { skip: early(VERSION) && '0.1.x' }, () => {
  const src = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js') && !f.includes('vendor')).map((f) => read(`src/${f.replaceAll('\\', '/')}`)).join('\n');
  assert.deepEqual(missing(read('docs/plan.md'), read('index.html'), src + read('index.html')), []);
});

test('抜けの見つけ方：空なら見つけ、埋まっていれば通す', () => {
  const keys = Array.from({ length: 8 }, (_, i) => `項目${i}`);
  const make = (v) => `## 遊びの形\n\n- 形：${v}\n- なぜこの形か：${v}\n- 直前の2本の形：${v}\n- 1回遊ぶ間に目指す物（1文）：${v}\n- 目当てを伝えるゲームの中の文（字のまま）：${v && '「大王を笑わせる」'}\n\n## 画面の顔\n\n| 項目 | このゲーム | 違う所 |\n|---|---|---|\n${keys.map((k) => `| ${k} | ${v} | ${v} |`).join('\n')}\n\n## 次\n`;
  assert.equal(missing(make(''), '<body data-face="none">').length, 5 + 8 + 1);
  assert.deepEqual(missing(make('あ'), '<body data-face="からくり箱">', '<b>大王を笑わせる</b>'), []);
  assert.deepEqual(missing(make('あ'), '<body data-face="からくり箱">', '目標 50万'), ['目当ての文「大王を笑わせる」が、ゲームの中にない']);
  assert.equal(early('0.1.9'), true);
  assert.equal(early('0.2.0'), false);
  assert.equal(early('1.0.0'), false);
});
