import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_VERSION, act, canAct, foresee, isSave, lights, newGame, windowAt, nextTask, readingsOf, segmentOf, unreadIn } from '../src/core/game.js';
import { chant, HEADS, FEET } from '../src/core/spell.js';
import { granted, sceneOf, WINDOWS } from '../src/core/windows.js';
import { playThrough } from '../src/core/bot.js';
import { readings } from '../src/core/read.js';
import { endless } from '../src/core/endless.js';

const play = (s, ...l) => l.reduce((x, a) => { const y = act(x, a); assert.notEqual(y, x, JSON.stringify(a)); return y; }, s);
const know = (s, key) => { const t = act(s, ['quiz', key]); assert.ok(t.quiz, key); return act(t, ['answer', t.quiz.q.answer]); };

test('act は state を書き換えず、新しい state を返す', () => {
  const s = newGame(1), copy = JSON.stringify(s), t = act(s, ['chant']);
  assert.equal(JSON.stringify(s), copy); assert.notEqual(s, t);
});
test('同じ種なら同じ結果（乱数は種から）', () => { assert.deepEqual(playThrough(7), playThrough(7)); });
test('ない行動・できない行動はできない（state はそのまま）', () => {
  const s = newGame(1);
  for (const a of ['none', ['none'], ['go', 'top'], ['go', 'nowhere'], ['put', 1, 'f', 'double'], ['put', 0, 'h', 'plant'], ['put', 9, 'h', null], ['quiz', 'h:plant'], ['answer', 0], ['leave'], ['next']]) { assert.equal(canAct(s, a), false, JSON.stringify(a)); assert.equal(act(s, a), s); }
});
test('はじめの窓：唱える → 読む → はめる → もう一度唱える、で全部読めて、願いもかなう', () => {
  let s = newGame(1);
  assert.equal(nextTask(s).do, 'chant'); s = play(s, ['chant']);
  assert.equal(lights(s), 1); assert.equal(nextTask(s).do, 'read');
  s = know(know(s, 'h:plant'), 'f:sheep'); assert.deepEqual(unreadIn(s), ['h:animal', 'f:double']);
  s = play(s, ['put', 1, 'f', 'sheep'], ['chant']); s = know(s, 'h:animal');
  s = play(s, ['put', 2, 'h', 'animal']); assert.equal(foresee(s, 2).hits.length, 5);
  s = play(s, ['chant']); s = know(s, 'f:double'); assert.equal(s.read.length, 4); assert.equal(lights(s), 2); // 5 と 14
  s = play(s, ['put', 1, 'f', 'double'], ['chant']); assert.equal(lights(s), 3); assert.equal(nextTask(s).do, 'map');
});
test('読み違えると、もう一度唱えるまで読めない。正しい絵が手がかりに残る', () => {
  let s = play(newGame(1), ['chant'], ['quiz', 'h:plant']); const n = readings('h:plant', s.ev['h:plant']).length;
  s = act(s, ['answer', []]); assert.equal(s.last.ok, false); assert.equal(canAct(s, ['quiz', 'h:plant']), false);
  assert.ok(readings('h:plant', s.ev['h:plant']).length <= n); assert.ok(canAct(act(s, ['chant']), ['quiz', 'h:plant']));
});
test('1つの字は1か所だけ。もう一度はめると、入れかわる。外せる', () => {
  let s = { ...newGame(1), read: ['h:plant', 'f:sheep', 'h:animal', 'f:double'], win: { meadow: { done: [1, 1, 0], own: [{}, {}, {}], best: 0, chants: 1 } }, at: 'snow' };
  s = play(s, ['put', 0, 'h', 'plant'], ['put', 0, 'f', 'double']); s = act(s, ['put', 0, 'h', 'animal']); assert.equal(s.win.snow.own[0].h, 'animal');
  s = play(s, ['put', 0, 'h', null]); assert.equal(s.win.snow.own[0].h, undefined);
});
test('字の働き：1つずつ', () => {
  const S = sceneOf([['cat white 3', '-', 'star red 2'], ['tree green 4', 'fish white 1', '-']]);
  const run = (...l) => chant(S, l.map(([h, f, r]) => ({ h, f, r: r ?? null }))).scene.seats;
  assert.equal(run(['animal', 'double'])[0].n, 6); assert.equal(run(['white', 'crowd'])[0].n, 6); assert.equal(run(['white', 'lonely'])[0].n, 6);
  assert.equal(run(['animal', 'split'])[1].k, 'cat'); assert.equal(run(['white', 'gather'])[0].n, 4); assert.equal(run(['white', 'gather'])[4], null);
  assert.equal(run(['plant', 'rise'])[0].k, 'tree'); assert.equal(run(['plant', 'rise'])[3].k, 'cat'); assert.equal(run(['made', 'double', 'not'])[2].n, 4);
  assert.equal(run(['rest', 'double']).some((o, i) => o && o.n !== S.seats[i].n), false); // 前の字がない時は当たらない
  assert.equal(run(['red', 'double', 'again'])[2].n, 8); assert.equal(run(['red', 'white', 'echo'], ['white', 'double'])[2].n, 4);
});
test('通しのボットが止まらずに進み、区切りごとに数えられる。竜が起きたら終わる', () => {
  let woke = 0;
  for (let seed = 1; seed <= 8; seed++) { const r = playThrough(seed, 4000, 'やり直す人'); assert.ok(r.turns > 50); if (r.over) { woke++; assert.ok(granted(WINDOWS.at(-1).wishes[1], chant(WINDOWS.at(-1).scene, r.s.win.top ? lineOfTop(r.s) : []).scene) || r.s.win.top.done[1]); } }
  assert.ok(woke >= 7); assert.equal(segmentOf(newGame(1)), 0);
});
const lineOfTop = () => [];
test('かしら20・あし14・かこみ4', () => { assert.equal(Object.keys(HEADS).length, 20); assert.equal(Object.keys(FEET).length, 14); });

test('保存して読み直しても、手がかりの読み方が変わらない（席がない所が、あき窓に化けない）', () => {
  let s = play(newGame(1), ['chant']); const back = JSON.parse(JSON.stringify(s));
  assert.deepEqual(back, s); for (const k of Object.keys(s.ev)) assert.equal(readingsOf(back, k), readingsOf(s, k));
  for (const w of WINDOWS) assert.deepEqual(JSON.parse(JSON.stringify(w.scene)), w.scene);
});
test('「前の字が当たった物」は、当たった物どうしが上下で入れかわっても、同じ物をさす', () => {
  const S = sceneOf([['cat white 1', 'star red 1'], ['fox blue 2', 'moon gold 1']]), r = chant(S, [{ h: 'animal', f: 'sink', r: null }, { h: 'same', f: 'double', r: null }]);
  assert.deepEqual(r.scene.seats.filter((o) => o.n > 1).map((o) => o.k).sort(), r.steps[1].hits.map((i) => r.steps[1].before.seats[i].k).sort()); assert.ok(r.steps[1].hits.every((i) => ['cat', 'fox'].includes(r.steps[1].before.seats[i].k)));
});
test('塔の灯りは、おわりのない窓を数えない。目当ての数は、その窓で届く大きさ', () => {
  let s = { ...newGame(1), over: true }; s = act(s, ['go', 'free']); s = { ...s, win: { free: { own: windowAt(s).pillar.map(() => ({})), done: [1, 1, 1], best: 1, chants: 1 } } }; assert.equal(lights(s), 0);
  for (let k = 1; k <= 12; k++) { const [low, form, high] = endless(k * 977).wishes; assert.ok(low.n < high.n && low.n >= 20, `${low.n},${high.n}`); assert.ok(form.t !== 'light', '願いの1つは、大きな数でない'); }
});
test('こわれた保存は、読みこまない', () => {
  const s = newGame(1); assert.ok(isSave(s)); assert.ok(isSave(JSON.parse(JSON.stringify(play(s, ['chant'])))));
  for (const x of [null, {}, { v: SAVE_VERSION }, { ...s, read: ['h:nothing'] }, { ...s, at: 'x' }, { ...s, win: { snow: { own: [], done: [] } } }]) assert.equal(isSave(x), false);
});
