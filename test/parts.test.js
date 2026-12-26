// 土台の部品：演出の動き・メニューの選び先・同時に測る・得の表の書き込み。
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFx } from '../src/ui/fx.js';
import { nextOf } from '../src/ui/near.js';
import { chunk, par, seedsOf } from '../tools/pool.mjs';
import { fill } from '../tools/gains.mjs';
import { GAINS } from '../src/core/gains.js';
import { bad } from './effects.test.js';

test('演出：時間で消える・遅れて始まる・着いたら end が1回だけ・終わったら空', () => {
  const fx = makeFx(); const seen = []; let end = 0;
  const draw = (_, p) => seen.push(p);
  fx.fly({ from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, high: 40, ms: 100, draw, end: () => { end++; fx.add({ x: 1, y: 1, ms: 50, draw }); } });
  fx.add({ x: 5, y: 5, ms: 100, delay: 1000, draw });
  fx.step(50); fx.draw(null);
  assert.equal(seen.length, 1); assert.equal(seen[0].x, 50); assert.ok(seen[0].y < -39);
  fx.step(60); assert.equal(end, 1); assert.equal(fx.size, 2);
  for (let i = 0; i < 40; i++) fx.step(50);
  assert.equal(end, 1); assert.equal(fx.size, 0); assert.equal(fx.busy, false);
});

test('演出：たくさん出しても上限をこえない。動きを減らすと、ゆれず、粒が半分', () => {
  const fx = makeFx({ max: 50 }); fx.burst(200, () => ({ x: 0, y: 0 })); assert.equal(fx.size, 50);
  fx.shake(8); fx.step(16); assert.ok(Math.hypot(...Object.values(fx.offset())) > 0);
  const calm = makeFx({ calm: true }); calm.burst(10, () => ({ x: 0, y: 0 })); assert.equal(calm.size, 5);
  calm.shake(8); calm.step(16); assert.deepEqual(calm.offset(), { x: 0, y: 0 });
});

test('メニュー：左右は同じ行だけ、上下は近い列へ。先がなければ -1', () => {
  const box = (x, y, w = 80, h = 30) => ({ left: x, right: x + w, top: y, bottom: y + h });
  const l = [box(0, 0), box(100, 0), box(0, 50), box(100, 50), box(0, 100, 180)];
  assert.equal(nextOf(l, 0, 1, 0), 1); assert.equal(nextOf(l, 1, 1, 0), -1);
  assert.equal(nextOf(l, 1, 0, 1), 3); assert.equal(nextOf(l, 3, 0, 1), 4); assert.equal(nextOf(l, 0, 0, -1), -1);
});

test('同時に測る：渡した並びで返る', async () => {
  assert.deepEqual(chunk(seedsOf(5), 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(await par([3], 'file:///none', (x) => x * 2), [6]);
});

test('書いてある得の表：測った行を書きかえ、手で書いた行を残す', () => {
  const plan = '# 計画\n\n## 書いてある得の確かめ\n\n説明\n\n| 書いてある文 | 比べた物 | 有り ÷ 無し |\n|---|---|---|\n| | | |\n| 音が鳴る | | 当てはまらない：飾り |\n| 丘は強い | 前 | ×1.10 |\n\n終わり\n\n## 次\n\n中身\n';
  const out = fill(plan, [{ text: '丘は強い', what: '一発', ratio: 1.4 }]);
  assert.ok(out.includes('| 丘は強い | 一発 | ×1.40 |')); assert.ok(!out.includes('×1.10')); assert.ok(out.includes('当てはまらない：飾り')); assert.ok(out.endsWith('## 次\n\n中身\n'));
  assert.deepEqual(bad(out), []);
  assert.equal(new Set(GAINS.map((g) => g.text)).size, GAINS.length);
});
