// 願いのかなえ方を探す（案内のこうもりのヒントと、答えの表を作る道具が使う）。画面には、1か所ずつだけ見せる。
import { chant } from './spell.js';
import { WISHES, granted } from './windows.js';
import { KINDS } from './spell.js';
import { rand } from './rng.js';
import { gather, keep, readings } from './read.js';

export const holesOf = (w) => w.pillar.flatMap((p, i) => ['h', 'f', 'r'].filter((t, j) => !p[j]).map((t) => [i, t]));
export const baseLine = (w) => w.pillar.map(([h, f, r]) => ({ h: h ?? null, f: f ?? null, r: r ?? null }));
// かなっていない時の、近さ（大きいほど近い）
export const wishScore = (w) => (r) => {
  if (granted(w, r.scene)) return 1e12;
  const W = WISHES[w.t]; if (W.goal) return W.now(r.scene, w);
  const o = r.scene.seats.filter(Boolean), few = o.length ? 0 : 50;
  return 1000 + ({ color: () => -few - o.filter((x) => x.c !== w.c).length, same: () => -few - o.filter((x) => x.k !== w.k).length, full: () => -r.scene.seats.filter((x) => x === null).length, even: () => -few - new Set(o.map((x) => x.n)).size - (Math.min(...o.map((x) => x.n)) < w.n ? 1 : 0), last: () => -o.length, low: () => -few - r.scene.seats.slice(-r.scene.w).filter(Boolean).length, none: () => -few - o.filter((x) => KINDS[x.k].made).length, sky: () => r.scene.seats.slice(0, r.scene.w).filter((x) => x && WISHES.sky.ok({ w: 1, seats: [x] })).length })[w.t]();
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
  const now = readings(key, ev, known).length;
  // その段の穴に入れられる組（今の字が先）
  const fills = (q) => ['h', 'f', 'r'].filter((x, j) => !w.pillar[q][j] && (x !== 'r' || line[q].r)).reduce((l, x) => l.flatMap((g) => (x === 'r' ? [line[q].r, null] : [line[q][x], ...have[x].filter((y) => y !== line[q][x])].filter(Boolean)).map((y) => ({ ...g, [x]: y }))), [line[q]]).filter((g) => g.h && g.f).slice(0, 300);
  // はめる。同じ字を持っていた段とは入れかえる
  const put = (L0, q, g) => { const L = L0.map((x, i) => (i === q ? g : { ...x })); for (const x of ['h', 'f', 'r']) if (g[x]) L.forEach((y, i) => { if (i !== q && y[x] === g[x] && !w.pillar[i]['hfr'.indexOf(x)]) y[x] = L0[q][x]; }); return L; };
  const look = (L) => { const e = gather(L, chant(w.scene, L), (k) => k === key)[key]; if (!e?.some((x) => x.hits.length)) return null;
    let moved = 0; L.forEach((g, i) => ['h', 'f', 'r'].forEach((x) => { if ((g[x] ?? null) !== (line[i][x] ?? null)) moved++; })); const left = readings(key, keep(key, ev, e), known).length; return { line: L, left, moved, at, gain: now - left }; };
  const better = (p, q) => !q || p.left < q.left || (p.left === q.left && p.moved < q.moved);
  const own = fills(at).map((g) => look(put(line, at, g))).filter(Boolean).sort((p, q) => p.left - q.left || p.moved - q.moved);
  let best = own[0] ?? null; if (best && best.left <= 1 && best.moved <= 1) return best;
  // 前の段で、先に絵を変えてから読む
  for (const L0 of (line[at].h && line[at].f ? [line] : own.slice(0, 3).map((p) => p.line))) for (let q = 0; q < at; q++) for (const g of fills(q)) { const p = look(put(L0, q, g)); if (p && better(p, best)) best = p; }
  return best;
}
// 着いた時の字（known）だけで、この窓の字を1つずつ読みほどく。left＝1つに絞れない字、sings＝唱えた回数、first＝その字を始めて当てた時に残る読み方の数
export function decipher(w, known0, max = 14) {
  const mine = [...new Set(w.pillar.flatMap((p) => p.flatMap((x, j) => (x ? [`${'hfr'[j]}:${x}`] : []))))].filter((k) => !known0.includes(k)), first = {}; let known = [...known0], line = baseLine(w), ev = {}, sings = 0;
  const has = (k) => ev[k]?.some((e) => e.hits.length), left = () => mine.filter((k) => !known.includes(k)), count = (k) => readings(k, ev[k] ?? [], known).length;
  const sing = (L) => { sings++; for (const [k, l] of Object.entries(gather(L, chant(w.scene, L), (x) => !known.includes(x)))) { ev[k] = keep(k, ev[k] ?? [], l); if (has(k)) first[k] ??= count(k); } for (let up = true; up;) { up = false; for (const k of left()) if (has(k) && count(k) <= 1) { known.push(k); up = true; } } };
  if (line.some((g) => g.h && g.f)) sing(line);
  while (left().length && sings < max) {
    const have = Object.fromEntries(['h', 'f', 'r'].map((t) => [t, known.filter((k) => k[0] === t).map((k) => k.slice(2))]));
    const c = left().map((k) => ({ k, p: probe(w, line, k, ev[k] ?? [], have, known) })).filter((x) => x.p && (x.p.gain > 0 || !has(x.k))).sort((a, b) => a.p.left - b.p.left)[0]; if (!c) break; line = c.p.line; sing(line);
  }
  return { left: left(), sings, first };
}
