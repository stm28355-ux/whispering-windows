// 置く動き（手順28）：つまむ・運ぶ・入れかわる・もとへ戻る。見た目は持たない（色・影・大きさは画面の顔に合わせて描く）。
// 決まり：押す＝見るだけ、引っぱる＝動かす。空きを押しても動かさない。絵はつまんだ所のまま付いてくる。入れかわる相手は、すべって移る。
//
// const placer = makePlacer(盤の要素, {
//   pick: (p, e) => ({ id, x, y, spot }),   // p の下の物（なければ null）。x・y は物の場所、spot は今いる所。動かせない物は fixed: true
//   spotAt: (shown, p) => spot,             // 置き先（なければ null）。shown＝絵の場所、p＝指の場所。ふつうは shown で決める
//   holder: (spot) => id,                   // そこに今いる物（入れかわる相手。なくてよい）
//   can: (id, spot) => true, drop: (id, spot) => {}, no: (id, spot) => {},   // 置けるか・置いた・置けない所ではなした
//   tap: (id) => {}, remove: (id) => {},    // 押しただけ（空きは null＝選びを外す）・右クリック
//   space: (e) => ({ x, y }),               // 立体や、拡大した盤では、指の場所を盤の単位で返す。pick・spotAt・at も同じ単位にする。
//                                           // 立体は、床でなく物の胸の高さの面で取る（床で取ると、遠くへ運ぶ間に 19px ずれた。胸の高さなら 4px）
// });
// 毎フレーム、物ごとに：const { x, y, lift } = placer.at(id, 決まりの上の場所x, y)。ここに描くだけで、すべる・戻るが付く。
//   lift は 0→1（つまんでいる間）。影や大きさに使う。上へ持ち上げるなら 10px まで（それより上げると、とんで見える）。
//   自分でゆれる物は、ゆれを足す前の場所を渡し、返った場所にゆれを足す。窓の大きさが変わった時は placer.snap()。
// placer.plan：つまんでいる間だけ { id, from, spot, ok, swap }。はなす前に、置き先と、swap（入れかわる相手）が from へ行く絵をうすく出す。
import { onDrag, ignoreNextClick, ignored } from './pointer.js';

export const GLIDE = 180; // すべる時間（ミリ秒）
const START = { mouse: 6, touch: 10 }; // これだけ動いたら、引っぱり始め（px）
const SMALL = [22, 320]; // これより小さく短い動きは、押したとみなす（px・ミリ秒）
const ease = (k) => 1 - (1 - k) ** 3;

// 絵の場所の計算だけ（時計は外から渡す）
export function makeMover(ms = GLIDE) {
  const all = new Map();
  let held = null;
  const get = (id, x, y) => { if (!all.has(id)) all.set(id, { x, y, hx: x, hy: y, fx: x, fy: y, t0: -1e9, lift: 0, lt: null }); return all.get(id); };
  return {
    // p：つまんだ指の場所、x・y：その時の物の場所。差を覚えて、運ぶ間ずっと保つ
    hold(id, p, x, y) { const s = get(id, x, y); held = { id, dx: s.x - p.x, dy: s.y - p.y, x: s.x, y: s.y }; },
    move(p) { if (held) { held.x = p.x + held.dx; held.y = p.y + held.dy; } return held && { x: held.x, y: held.y }; },
    release() { const s = held && all.get(held.id); if (s) { s.x = held.x; s.y = held.y; s.loose = true; } held = null; },
    at(id, x, y, t) {
      const s = get(id, x, y), on = held?.id === id;
      const dt = s.lt === null ? 0 : t - s.lt; s.lt = t; s.lift = Math.min(1, Math.max(0, s.lift + ((on ? 1 : -1) * dt) / ms));
      if (on) { s.x = held.x; s.y = held.y; s.hx = x; s.hy = y; return { x: s.x, y: s.y, lift: ease(s.lift), held: true }; }
      if (s.loose || s.hx !== x || s.hy !== y) { s.loose = false; s.hx = x; s.hy = y; s.fx = s.x; s.fy = s.y; s.t0 = t; }
      const k = ease(Math.min(1, (t - s.t0) / ms)); s.x = s.fx + (x - s.fx) * k; s.y = s.fy + (y - s.fy) * k;
      return { x: s.x, y: s.y, lift: ease(s.lift), held: false };
    },
    busy: (t) => !!held || [...all.values()].some((s) => s.loose || t - s.t0 < ms || s.lift > 0),
    keep(ids) { const on = new Set(ids); for (const id of all.keys()) if (!on.has(id)) all.delete(id); }, // なくなった物を忘れる（同じ番号が戻った時に、昔の場所からすべらない）
    snap() { for (const id of all.keys()) if (id !== held?.id) all.delete(id); },
  };
}

export function makePlacer(surface, { pick, spotAt, holder = () => null, can = () => true, drop = () => {}, no = () => {}, tap = () => {}, remove = () => {}, change = () => {}, space = (e) => ({ x: e.clientX, y: e.clientY }), ms = GLIDE, clock = () => performance.now() }) {
  const mover = makeMover(ms);
  let press = null, plan = null, touch = false;
  surface.style.touchAction ||= 'none'; surface.style.userSelect = 'none';
  const cursor = (v) => { surface.style.cursor = v; };
  onDrag(surface, {
    start(e) {
      const p = space(e), it = pick(p, e) ?? null;
      if (!it && e.target !== surface && e.target.closest?.('button, a, input, select, textarea, [data-act]')) return false; // 盤の上の別のボタンは、ふつうに押せる
      press = { it, p, sx: e.clientX, sy: e.clientY, t: clock(), on: false }; return true;
    },
    move(e) {
      const it = press?.it; if (!it || it.fixed) return;
      if (!press.on) { if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) < (e.pointerType === 'touch' ? START.touch : START.mouse)) return; press.on = true; mover.hold(it.id, press.p, it.x, it.y); cursor('grabbing'); }
      const p = space(e), shown = mover.move(p), spot = spotAt(shown, p) ?? null, on = spot === null ? null : holder(spot) ?? null;
      plan = { id: it.id, from: it.spot ?? null, spot, ok: spot !== null && !!can(it.id, spot), swap: on === it.id ? null : on }; change();
    },
    end(e, cancel) {
      const q = press, pl = plan; press = null; plan = null; if (!q) return; cursor('');
      const small = Math.hypot(e.clientX - q.sx, e.clientY - q.sy) < SMALL[0] && clock() - q.t < SMALL[1];
      if (q.on) { mover.release(); ignoreNextClick(); }
      if (!cancel) { if (!q.on || small) tap(q.it?.id ?? null); else if (!pl?.ok) no(q.it.id, pl?.spot ?? null); else if (pl.spot !== q.it.spot) drop(q.it.id, pl.spot); }
      change();
    },
  });
  surface.addEventListener('click', (e) => { if (ignored()) { e.stopPropagation(); e.preventDefault(); } }, true); // 引っぱった後の「押した」を消す
  surface.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; }, true);
  surface.addEventListener('contextmenu', (e) => { e.preventDefault(); if (touch || press) return; const it = pick(space(e), e); if (it && !it.fixed) { remove(it.id); change(); } }); // 指の長押しは、右クリックにしない
  surface.addEventListener('pointermove', (e) => { if (!press && e.pointerType !== 'touch') { const it = pick(space(e), e); cursor(it ? (it.fixed ? 'pointer' : 'grab') : ''); } });
  return { at: (id, x, y) => mover.at(id, x, y, clock()), get plan() { return plan; }, get busy() { return mover.busy(clock()); }, keep: mover.keep, snap: mover.snap };
}
