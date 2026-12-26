// 人のまねのボット（手順20）。心臓部の act だけで遊ぶ。1つの願いに使う「唱える回数」に上限を付け、人の根気をまねる。
import { FEET, HEADS } from './spell.js';
import * as G from './game.js';
import { WINDOWS, WISHES, granted } from './windows.js';
import { KINDS } from './spell.js';
import { rand } from './rng.js';

// 願いにどれだけ近いか（絵を見て、人が感じるくらいの物差し）
export function closeness(q, sc) {
  if (granted(q, sc)) return 1e12;
  const W = WISHES[q.t]; if (W.goal) return W.now(sc, q);
  const o = sc.seats.filter(Boolean), few = o.length ? 0 : -5;
  if (q.t === 'color') return few + o.filter((x) => x.c === q.c).length - o.length;
  if (q.t === 'same') return few + o.filter((x) => x.k === q.k).length - o.length;
  if (q.t === 'full') return -sc.seats.filter((x) => x === null).length;
  if (q.t === 'last') return -o.length;
  if (q.t === 'low') return few - sc.seats.slice(-sc.w).filter(Boolean).length;
  if (q.t === 'none') return few - o.filter((x) => KINDS[x.k].made).length;
  if (q.t === 'even') return few - new Set(o.map((x) => x.n)).size;
  if (q.t === 'sky') return sc.seats.slice(0, sc.w).filter((x) => x && WISHES.sky.ok({ w: 1, seats: [x] })).length;
  return 0;
}
const holes = (s) => G.windowAt(s).pillar.flatMap((p, i) => ['h', 'f', 'r'].filter((t, j) => !p[j]).map((t) => [i, t]));

// 遊び方：per＝願い1つに唱える回数、patience＝読めるまで待つか、use＝使う部品、how＝はめ方
const TYPES = {
  まっすぐな人: { per: 14, how: 'try' },
  全部盛りの人: { per: 14, how: 'pile' },
  '1種類だけの人': { per: 14, how: 'try', only: 1 },
  押すだけの人: { per: 3, how: 'none' },
  やり直す人: { per: 90, how: 'try' },
  手がかりだけの人: { per: 5, how: 'see' },
  はじめての人: { per: 14, how: 'random' },
  覚えた組だけの人: { per: 5, how: 'plan' },
  考える人: { per: 14, how: 'think', mind: 8 }, // 唱える前に、頭の中で8通り思いうかべて、一番よさそうな1つを唱える
  上手な人: { per: 14, how: 'think', mind: 200 },
};

export function run(seed, who, maxTurns = 4000) {
  const T = TYPES[who]; let sd = seed * 7919 + who.length; const R = () => { const [r, n] = rand(sd); sd = n; return r; }, pick = (l) => l[Math.floor(R() * l.length)];
  let s = G.newGame(seed); const segs = WINDOWS.map((w) => ({ name: w.name, turns: 0, actions: {} })), log = { chants: 0, miss: 0, read: {}, wish: {} };
  const note = (k) => { const g = segs[G.segmentOf(s)]; if (g) g.actions[k] = (g.actions[k] ?? 0) + 1; };
  const go = (a) => { const t = G.act(s, a); if (t === s) return false; const g = segs[G.segmentOf(s)]; if (g) g.turns++; s = t; if (a[0] === 'chant') log.chants++; return true; };
  const have = (t) => { const l = G.readOf(s, t); return T.only ? l.filter((x) => ['plant', 'animal', 'sheep', 'double'].includes(x)) : l; };
  const randomFill = () => { for (const [i, t] of holes(s)) { if (t === 'r' && R() < 0.6) continue; const l = have(t); if (l.length) go(['put', i, t, pick(l)]); } };
  const lineScore = (q) => closeness(q, G.chant(G.windowAt(s).scene, G.lineOf(s)).scene);
  // 読む：見込みが1つになったか、3回唱えても減らなければ、残りの読み方から1つ信じて答える
  const reading = () => {
    let tries = 0;
    while (G.unreadIn(s).length && tries < 26 && s.turns < maxTurns) {
      const l = G.unreadIn(s).filter((k) => G.canQuiz(s, k)); const ready = l.filter((k) => G.readingsOf(s, k) <= 1 + tries / 4);
      if (ready.length) { const k = ready[0]; go(['quiz', k]); const n = G.readingsOf(s, k), ok = R() < Math.min(0.92, 1.3 / n); const q = s.quiz.q; go(['answer', ok ? q.answer : q.kind === 'point' ? q.answer.slice(1) : (q.answer + 1) % q.options.length]); if (!ok) log.miss++; note(`読む：${sortOf(k)}`); }
      else { if (T.how === 'none' && tries > 8) break; if (T.how !== 'none') randomFill(); if (!go(['chant'])) break; tries++; }
    }
    log.read[s.at] = tries;
  };
  const chantFor = (qi, per) => {
    const q = G.windowAt(s).wishes[qi], done = () => G.winOf(s).done[qi]; if (done()) return true;
    let used = 0, base = -1e9;
    const sing = () => { used++; if (!go(['chant'])) return -1e9; return lineScore(q); };
    if (T.how === 'none') { sing(); return done(); }
    if (T.how === 'random') { while (used < per && !done()) { randomFill(); sing(); } return done(); }
    if (T.how === 'pile') { while (used < per && !done()) { const big = have('f').filter((f) => ['double', 'crowd', 'lonely', 'motley', 'level'].includes(f)); for (const [i, t] of holes(s)) { if (t === 'f' && big.length) go(['put', i, t, pick(big)]); else if (t === 'h' && have('h').length) go(['put', i, t, pick(have('h'))]); else if (t === 'r' && have('r').length) go(['put', i, t, pick(have('r'))]); } sing(); } return done(); }
    if (T.how === 'think') {
      while (used < per && !done()) {
        let top = null; const l0 = s;
        for (let m = 0; m < T.mind; m++) { s = l0; const keepTurn = segs.map((g) => g.turns); if (m) { const from = top.s; if (R() < 0.6) { s = from; const hs = holes(s), [i, t] = pick(hs), l = have(t); if (l.length) go(['put', i, t, pick(l)]); } else randomFill(); } else randomFill(); segs.forEach((g, i) => { g.turns = keepTurn[i]; }); const v = lineScore(q); if (!top || v > top.v) top = { v, s }; }
        s = { ...top.s, turns: l0.turns + 4 }; sing();
      }
      return done();
    }
    if (T.how === 'see' || T.how === 'plan') {
      while (used < per && !done()) {
        for (const [i, t] of holes(s)) if (G.winOf(s).own[i][t]) go(['put', i, t, null]);
        for (const [i, t] of holes(s)) {
          const l = have(t).filter((x) => !G.winOf(s).own.some((g) => g[t] === x)); if (!l.length) continue;
          if (t === 'h') { const v = l.map((h) => [seen(s, i, h), h]).sort((a, b) => b[0] - a[0]); go(['put', i, 'h', v[used === 1 ? 0 : Math.min(v.length - 1, Math.floor(R() * Math.min(3, v.length)))][1]]); }
          if (t === 'f') { const want = wants(q, i, holes(s).filter((x) => x[1] === 'f').at(-1)[0], T.how); const m = l.filter((f) => want.includes(f)); go(['put', i, 'f', pick(m.length ? m : l)]); }
          if (t === 'r' && R() < 0.5 && l.includes('again')) go(['put', i, 'r', 'again']);
        }
        sing();
      }
      return done();
    }
    // ためす人：1か所だけ変えて唱え、近づいたら残す
    if (holes(s).every(([i, t]) => t === 'r' || !G.winOf(s).own[i][t])) randomFill();
    base = sing();
    while (used < per && !done()) {
      const hs = holes(s), [i, t] = pick(hs), l = have(t); if (!l.length) continue;
      const old = G.winOf(s).own; if (!go(['put', i, t, pick(l)])) { used += 0.1; continue; }
      const v = sing(); if (v >= base) base = v; else restore(old);
    }
    return done();
  };
  const restore = (own) => { for (const [i, t] of holes(s)) { const x = own[i][t] ?? null; if ((G.winOf(s).own[i][t] ?? null) !== x) go(['put', i, t, x]); } };
  // 1周め：開いた窓を順に。2周め：残した願いに、もう一度
  for (let round = 0; round < 4 && !s.over; round++) {
    let moved = true; const seenWin = new Set();
    while (moved && !s.over) {
      moved = false;
      for (const w of WINDOWS) {
        if (seenWin.has(w.id) || !G.isOpen(s, w.id)) continue;
        seenWin.add(w.id); moved = true; if (s.at !== w.id) go(['go', w.id]);
        if (G.unreadIn(s).length) reading();
        w.wishes.forEach((q, i) => { if (!G.winOf(s).done[i]) { const ok = chantFor(i, T.per); if (ok) { log.wish[`${w.id}${i + 1}`] = round + 1; note(`願い：${q.t}`); for (const g of G.lineOf(s)) if (G.full(g)) note(`${FEET[g.f].name}`); } } });
        if (!round) log.first = { ...log.first, [w.id]: [...G.winOf(s).done] };
        break;
      }
    }
  }
  return { who, over: s.over, turns: s.turns, chants: log.chants, lights: G.lights(s), read: s.read.length, miss: log.miss, log, segs, s, pts: Math.max(0, ...Object.values(s.win).map((w) => w.best)) };
}
const sortOf = (k) => (k[0] === 'h' ? HEADS[k.slice(2)].sort : k[0] === 'f' ? '変わり方' : 'かこみ');
const seen = (s, i, h) => { const t = G.act(s, ['put', i, 'h', h]); const f = G.foresee(t, i); return f ? f.hits.length : 0; };
// 「ふやす字は後ろ、染める・動かす・変える字は前」と覚えて置く人
const wants = (q, i, last, how) => {
  const end = i === last;
  if (q.t === 'color') return [q.c]; if (q.t === 'same') return [q.k]; if (q.t === 'full') return ['split']; if (q.t === 'last') return ['gather']; if (q.t === 'even') return ['level']; if (q.t === 'sky') return ['rise']; if (q.t === 'low') return ['rise', 'gather']; if (q.t === 'none') return ['sheep', 'moth']; if (q.t === 'tally') return end ? ['split'] : [q.c];
  if (how === 'see') return ['crowd', 'double', 'motley', 'lonely', 'level'];
  if (q.t === 'kind' && !end && FEET[q.k]) return [q.k, 'crowd'];
  return end ? ['crowd', 'lonely', 'motley'] : ['split', 'level', 'crowd', 'white', 'red', 'gold', 'double'];
};
export const PLAYERS = TYPES;
export const playThrough = (seed = 1, max = 4000, who = 'まっすぐな人') => run(seed, who, max < 1000 ? 4000 : max);
