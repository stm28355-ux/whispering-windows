// 願いのかなえ方を探す（案内のこうもりのヒントと、答えの表を作る道具が使う）。画面には、1か所ずつだけ見せる。
import { chant } from './spell.js';
import { WISHES, granted } from './windows.js';
import { rand } from './rng.js';
import { gather, keep, readings } from './read.js';

export const holesOf = (w) => w.pillar.flatMap((p, i) => ['h', 'f', 'r'].filter((t, j) => !p[j]).map((t) => [i, t]));
export const baseLine = (w) => w.pillar.map(([h, f, r]) => ({ h: h ?? null, f: f ?? null, r: r ?? null }));
// かなっていない時の、近さ（大きいほど近い）
export const wishScore = (w) => (r) => {
  if (granted(w, r.scene)) return 1e12;
  const W = WISHES[w.t]; if (W.goal) return W.now(r.scene, w);
  const o = r.scene.seats.filter(Boolean), few = o.length < 3 ? 50 : 0;
  return 1000 + ({ color: () => -few - o.filter((x) => x.c !== w.c).length, same: () => -few - o.filter((x) => x.k !== w.k).length, full: () => -r.scene.seats.filter((x) => x === null).length, even: () => -few - new Set(o.map((x) => x.n)).size - (Math.min(...o.map((x) => x.n)) < w.n ? 1 : 0), last: () => -o.length, sky: () => r.scene.seats.slice(0, r.scene.w).filter((x) => x && WISHES.sky.ok({ w: 1, seats: [x] })).length })[w.t]();
};
// 登り方：でたらめに組んで、1か所ずつ良くする。have＝{ h:[…], f:[…], r:[…] }
export function climb(w, have, score, { tries = 40, stop = Infinity, seed = 7, start = null } = {}) {
  let sd = seed; const R = () => { const [r, n] = rand(sd); sd = n; return r; };
  const holes = holesOf(w); let top = { v: -Infinity, line: null };
  const shuffle = (l) => l.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  for (let t = 0; t < tries && top.v < stop; t++) {
    let line = baseLine(w); const bag = { h: shuffle(have.h), f: shuffle(have.f), r: shuffle(have.r) };
    if (!t && start) line = start.map((g) => ({ ...g })); else for (const [i, k] of holes) line[i][k] = k === 'r' && R() < 0.5 ? null : bag[k].pop() ?? null;
    let v = score(chant(w.scene, line));
    for (let up = true; up;) {
      up = false;
      for (const [i, k] of holes) {
        for (const x of [...have[k], null]) {
          if (line[i][k] === x) continue;
          const L = line.map((g) => ({ ...g })), j = x === null ? undefined : holes.find(([a, b]) => b === k && L[a][k] === x);
          if (j) L[j[0]][k] = L[i][k];
          L[i][k] = x; const nv = score(chant(w.scene, L));
          if (nv > v) { line = L; v = nv; up = true; break; }
        }
        if (up) break;
      }
    }
    if (v > top.v) top = { v, line };
  }
  return top;
}
// なくてもかなう部品を外す（ヒントに余分を出さない）
export function trim(w, wish, line) {
  let out = line;
  for (const [i, k] of holesOf(w)) { if (!out[i][k]) continue; const L = out.map((g) => ({ ...g })); L[i][k] = null; if (granted(wish, chant(w.scene, L).scene)) out = L; }
  return out;
}
export function answerFor(w, wish, have, opt = {}) {
  const r = climb(w, have, wishScore(wish), { tries: 24, stop: 1e12, ...opt });
  return r.v >= 1e12 ? trim(w, wish, r.line) : null;
}
// 読めない字 key に、手がかりが一番ふえるはめ方。返す物は { line, left（残る読み方の数）, gain }、なければ null
export function probe(w, line, key, ev, have, known) {
  const [t, id] = key.split(':'), at = w.pillar.findIndex((p) => p['hfr'.indexOf(t)] === id); if (at < 0) return null;
  const now = readings(key, ev, known).length, open = ['h', 'f', 'r'].filter((x, j) => !w.pillar[at][j] && (x !== 'r' || line[at].r)), opts = (x) => (x === 'r' ? [line[at].r, null] : [line[at][x], ...have[x].filter((y) => y !== line[at][x])].filter(Boolean));
  const tries = open.reduce((l, x) => l.flatMap((g) => opts(x).map((y) => ({ ...g, [x]: y }))), [line[at]]).filter((g) => g.h && g.f).slice(0, 260);
  let best = null;
  for (const g of tries) {
    const L = line.map((x, i) => (i === at ? g : { ...x })); for (const x of ['h', 'f', 'r']) if (g[x]) L.forEach((y, i) => { if (i !== at && y[x] === g[x] && !w.pillar[i]['hfr'.indexOf(x)]) y[x] = line[at][x]; });
    const e = gather(L, chant(w.scene, L), (k) => k === key)[key]; if (!e?.some((x) => x.hits.length)) continue;
    const left = readings(key, keep(key, ev, e), known).length, moved = ['h', 'f', 'r'].filter((x) => (g[x] ?? null) !== (line[at][x] ?? null)).length;
    if (!best || left < best.left || (left === best.left && moved < best.moved)) best = { line: L, left, moved, at, gain: now - left };
  }
  return best;
}
