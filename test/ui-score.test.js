// 画面の採点（手順34）：0.2.0 から、測った数が止める線をこえていないか。1.0.0 から、U1〜U14 の採点が全部埋まっているか。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION } from '../src/version.js';
import * as SPEC from '../tools/ops.mjs';
import { U, FROM, TO, table, parse, judge, bad } from '../tools/ui-rules.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const early = /^0\.[01]\./.test(VERSION), full = !VERSION.startsWith('0.');
const src = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js') && !/vendor|(^|[\\/])(pointer|place)\.js$/.test(f)).map((f) => read(`src/${f.replaceAll('\\', '/')}`)).join('\n');

test('画面の採点に、抜けと外れがない（0.2.0 から）', { skip: early && '0.1.x' }, () => {
  assert.deepEqual(bad(read('docs/plan.md'), SPEC, { version: VERSION, full, usesDrag: /onDrag\(|makePlacer\(|grabbing/.test(src) }), []);
});

// ---- 見つけ方そのものの確かめ ----
const op = (o = {}) => ({ name: '稽古', times: 20, hands: 2, hop: 120, target: 40, look: 200, lookAt: '財布', shift: 0, ...o });
const good = () => ({ version: '1.0.0', ops: [op(), op({ name: '雇う' }), op({ name: '開演', times: 8, hands: 1, hop: 0 })], states: [{ name: '★', seen: true }], drags: [{ name: '動かす', jump: 0, carry: 1 }], small: 0 });
const spec = { SAMPLE: false, OPS: good().ops.map((o) => ({ ...o, look: ['x'] })), STATE: [{ name: '★' }], DRAG: [{ name: '動かす' }] };
const plan = (m, row = {}, first = 'していない：頼まれていない') => `## 画面の採点（手順34）\n\n- 初めて見る目の確かめ（下請け・人）：${first}\n\n| 基準 | 採点 | 測った数・見た写真 | △の訳・直した所 |\n|---|---|---|---|\n${Object.entries(U).map(([k, v]) => `| ${k} ${v} | ${(row[k] ?? ['○'])[0]} | ${(row[k] ?? [])[1] ?? '1920x1080-play'} | ${(row[k] ?? [])[2] ?? ''} |`).join('\n')}\n\n${FROM}\n${m ? table(m) : ''}\n${TO}\n\n## 次\n`;
const o = { version: '1.0.3', usesDrag: true };

test('測った表は、書いて読むと同じになる', () => {
  const m = { ...good(), ops: [op({ look: null }), op({ name: '雇う', error: 'ボタン が見つからない', hands: undefined })], states: [{ name: '★', seen: false }], drags: [{ name: '動かす', jump: 48, carry: 58 }, { name: '巻く', skip: '回すだけ' }], small: 3 }, r = parse(plan(m));
  assert.deepEqual(judge(r), judge(m)); assert.equal(r.version, '1.0.0'); assert.equal(r.drags[1].skip, '回すだけ'); assert.equal(r.ops[1].error, 'ボタン が見つからない');
});
test('埋まっていれば通し、空・× のまま・訳のない △・古い測りは止める', () => {
  assert.deepEqual(bad(plan(good()), spec, o), []);
  assert.ok(bad(plan(null), spec, o).includes('測っていない（npm run ui）'));
  assert.deepEqual(bad(plan(good(), { U1: ['×'], U8: [''], U9: ['△'], U13: ['○', '見ていない'] }), spec, o).map((x) => x.split(' ')[0]), ['U1', 'U8', 'U9', 'U13']);
  assert.equal(bad(plan(good()), spec, { ...o, version: '1.1.0' }).length, 1);
  assert.equal(bad(plan(good(), {}, ''), spec, o).length, 1);
  assert.equal(bad(plan(good()), { ...spec, SAMPLE: true }, o).length, 1);
  assert.equal(bad(plan({ ...good(), drags: [] }), { ...spec, DRAG: [] }, o).length, 1);
});
test('どっかんサーカス 1.0.0 の形（稽古とコインが 1553px・押さないと見えない★・48px のとび）は、0.2.0 の時点で止まる', () => {
  const m = { ...good(), ops: [op({ hop: 889, look: 1553 }), ...good().ops.slice(1)], states: [{ name: '★', seen: false }], drags: [{ name: '動かす', jump: 48, carry: 58 }] };
  const l = bad(plan(m), spec, { ...o, version: '0.2.0', full: false }); for (const u of ['U5', 'U6', 'U7']) assert.ok(l.some((x) => x.startsWith(u)), u);
  assert.ok(bad(plan(m), spec, o).some((x) => x.startsWith('U4 に ○ は付けられない')));
  assert.deepEqual(bad(plan(m, Object.fromEntries(['U4', 'U5', 'U6', 'U7'].map((u) => [u, ['△', '写真', '人が決めた：広い盤']]))), spec, o), []);
});
