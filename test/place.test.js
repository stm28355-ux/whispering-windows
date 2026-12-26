// 置く動き（手順28）。どっかんサーカスで「配置系の動きはキモい」と言われた4つ（吸い付く・一瞬で移る・空きを押すと動く・小さな手ぶれ）を見る。
import test from 'node:test';
import assert from 'node:assert/strict';

const make = () => Object.assign(new EventTarget(), { style: {}, setPointerCapture() {}, releasePointerCapture() {} });
globalThis.window ??= new EventTarget(); globalThis.document ??= new EventTarget(); globalThis.HTMLImageElement ??= class {};
const { makeMover, makePlacer, GLIDE } = await import('../src/ui/place.js');

// 横に並んだ3つの置き場所（0・100・200）。a が 0、b が 100、200 は空き
function board(o = {}) {
  const el = make(), where = { a: 0, b: 100 }, log = []; let t = 1000;
  const ev = (type, x, y = 0, more = {}) => { const e = Object.assign(new Event(type, { cancelable: true }), { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', ...more }); el.dispatchEvent(e); return e; };
  const at = (x) => Object.keys(where).find((k) => Math.abs(where[k] - x) < 40) ?? null;
  const pl = makePlacer(el, { clock: () => t, pick: (p) => { const id = Math.abs(p.y) < 40 ? at(p.x) : null; return id && { id, x: where[id], y: 0, spot: where[id] }; }, spotAt: (s) => [0, 100, 200].find((x) => Math.hypot(x - s.x, s.y) < 40) ?? null, holder: (s) => at(s),
    drop: (id, s) => { const q = at(s); if (q) where[q] = where[id]; where[id] = s; log.push(`置く ${id} ${s}`); }, tap: (id) => log.push(`押す ${id}`), no: (id) => log.push(`置けない ${id}`), remove: (id) => log.push(`外す ${id}`), ...o });
  const see = () => Object.fromEntries(Object.keys(where).map((k) => [k, Math.round(pl.at(k, where[k], 0).x)])); see();
  return { el, pl, ev, log, see, wait: (ms) => { t += ms; } };
}

test('つまんだ所のまま付いてくる（真ん中でも足もとでもない所をつまんでも、とばない）', () => {
  const m = makeMover(); m.at('a', 50, 80, 0); m.hold('a', { x: 71, y: 12 }, 50, 80); m.move({ x: 83, y: 12 });
  const p = m.at('a', 50, 80, 16); assert.deepEqual([p.x, p.y, p.held], [62, 80, true]);
});
test('引っぱると動き、入れかわる相手はすべって移る', () => {
  const b = board(); b.ev('pointerdown', 20); b.ev('pointermove', 60); b.wait(400); b.ev('pointermove', 118);
  assert.deepEqual(b.pl.plan, { id: 'a', from: 0, spot: 100, ok: true, swap: 'b' }); assert.equal(b.see().a, 98); assert.equal(b.see().b, 100, 'はなすまで、相手は動かない');
  b.ev('pointerup', 118); assert.deepEqual(b.log, ['置く a 100']); assert.equal(b.pl.plan, null);
  assert.deepEqual(b.see(), { a: 98, b: 100 }, 'はなした時に、とばない'); b.wait(60); const mid = b.see(); assert.ok(mid.b > 5 && mid.b < 95, `途中が見える ${mid.b}`); assert.ok(b.pl.busy);
  b.wait(GLIDE); assert.deepEqual(b.see(), { a: 100, b: 0 }); b.wait(GLIDE); b.see(); assert.equal(b.pl.busy, false);
});
test('押すだけでは動かない。空きを押しても、選びを外すだけ', () => {
  const b = board(); for (const x of [0, 200]) { b.ev('pointerdown', x); b.ev('pointerup', x); } assert.deepEqual(b.log, ['押す a', '押す null']); assert.deepEqual(b.see(), { a: 0, b: 100 });
});
test('押しながら少し動いた手は、押したとみなす', () => { const b = board(); b.ev('pointerdown', 0); b.ev('pointermove', 9); b.wait(100); b.ev('pointerup', 9); assert.deepEqual(b.log, ['押す a']); });
test('置けない所・合図が切れた時・同じ所は、何も変えずに、すべって戻る', () => {
  for (const [x, y, type, log] of [[150, 300, 'pointerup', ['置けない a']], [100, 0, 'pointercancel', []], [30, 0, 'pointerup', []]]) { const b = board(); b.ev('pointerdown', 0); b.ev('pointermove', x, y); b.wait(500); b.ev(type, x, y); assert.deepEqual(b.log, log); assert.equal(b.see().a, x); b.wait(GLIDE); assert.deepEqual(b.see(), { a: 0, b: 100 }); }
  const b = board({ can: () => false }); b.ev('pointerdown', 0); b.ev('pointermove', 200); b.wait(500); assert.equal(b.pl.plan.ok, false); b.ev('pointerup', 200); assert.deepEqual(b.log, ['置けない a']);
});
test('右クリックで外す。指の長押しでは外さない。引っぱった後の click は消す', () => {
  const b = board(); b.ev('pointerdown', 0, 0, { button: 2 }); b.ev('contextmenu', 0); assert.deepEqual(b.log, ['外す a']);
  const c = board(); c.ev('pointerdown', 0, 0, { pointerType: 'touch' }); c.ev('contextmenu', 0); c.ev('pointercancel', 0); assert.deepEqual(c.log, []);
  const d = board(); d.ev('pointerdown', 0); d.ev('pointermove', 200); d.wait(500); d.ev('pointerup', 200); assert.equal(d.ev('click', 200).defaultPrevented, true);
});
test('動かせない物は、押せるが引っぱれない。なくなった物は忘れる', () => {
  const b = board({ pick: () => ({ id: 'a', x: 0, y: 0, spot: 0, fixed: true }) }); b.ev('pointerdown', 0); b.ev('pointermove', 100); b.wait(500); b.ev('pointerup', 100); assert.deepEqual(b.log, ['押す a']);
  const m = makeMover(); m.at('a', 0, 0, 0); m.keep([]); assert.equal(m.at('a', 90, 0, 10).x, 90);
});
