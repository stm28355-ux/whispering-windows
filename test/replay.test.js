// 遊んだ回の記録：種と手から、画面で遊んだのと同じ形に組み立て直せるか。使っていない仕組みを数えられるか。
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, newGame } from '../src/core/game.js';
import { digest, inputs, newRun, push, rebuild } from '../src/core/replay.js';
import { FEATURES, nudge, unused, watch } from '../src/core/features.js';
import { read } from '../tools/replay.mjs';

const play = (seed, list, s = newGame(seed), run = newRun({ seed })) => { for (const x of list) { s = act(s, x); push(run, x); } run.end = digest(s); return { s, run }; };
const LIST = [['chant'], ['quiz', 'h:plant'], ['answer', [4, 9]], ['leave'], ['quiz', 'f:sheep'], ['answer', 0], ['answer', 1], ['chant'], ['put', 1, 'f', 'sheep'], ['put', 2, 'h', 'plant'], ['chant'], ['go', 'snow']];
const mixed = Array.from({ length: 60 }, (_, i) => LIST[(i * 7 + (i >> 2)) % LIST.length]);

test('種と手から、同じ形に組み立て直せる（文字列にして戻しても）', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { s, run } = play(seed, mixed);
    const back = JSON.parse(JSON.stringify(run));
    assert.deepEqual(rebuild(back, { start: newGame, step: act }), s);
    assert.equal(read(back).same, true);
  }
});

test('途中から始めた回（読み込んだ保存）も、組み立て直せる', () => {
  const half = play(3, mixed.slice(0, 20)).s;
  const { s, run } = play(null, mixed.slice(20), half, newRun({ seed: null, from: half }));
  assert.deepEqual(rebuild(run, { start: newGame, step: act }), s);
});

test('手が1つ抜けたら、合わないと分かる', () => {
  const { run } = play(1, mixed);
  run.in.splice(0, 0, ['chant'], 1); run.in = run.in.slice(0, -8);
  assert.equal(read(run).same, false);
});

test('同じ手が続く間は、数だけ増える。配列の手も使える', () => {
  const run = newRun({ seed: 1 });
  for (const x of ['a', 'a', 'a', [1, 'b'], [1, 'b'], 'a']) push(run, x);
  assert.deepEqual(run.in, ['a', 3, [1, 'b'], 2, 'a', 1]);
  assert.deepEqual([...inputs(run)], ['a', 'a', 'a', [1, 'b'], [1, 'b'], 'a']);
});

test('使えるのに使わない仕組みは、wait 回たまると知らせ、1回使えば消える', () => {
  const list = [{ id: 'hint', name: 'ヒント', can: (s) => s.ok, did: (a) => a === 'hint', wait: 3, tell: 'ヒントがある' }];
  let mem = {};
  for (let i = 0; i < 2; i++) mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list), null);
  mem = watch(mem, { ok: false }, 'push', list); // 使えない時は数えない
  assert.equal(nudge(mem, { ok: true }, list), null);
  mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list).id, 'hint');
  assert.equal(nudge(mem, { ok: false }, list), null);
  assert.deepEqual(unused(mem, list).map((f) => f.id), ['hint']);
  mem = watch(mem, { ok: true }, 'hint', list);
  for (let i = 0; i < 9; i++) mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list), null);
  assert.deepEqual(unused(mem, list), []);
});

test('仕組みの一覧：名前と知らせの文があり、同じ印がない', () => {
  assert.equal(new Set(FEATURES.map((f) => f.id)).size, FEATURES.length);
  for (const f of FEATURES) assert.ok(f.name && f.tell && f.wait > 0 && f.can && f.did, f.id);
});
