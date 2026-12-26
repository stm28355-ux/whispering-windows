// 字を読む所：証拠（唱えた時に見えたこと）と、まだ残っている読み方。読めたかの確かめの絵も、ここで選ぶ。
// 部品の印は 'h:animal'（かしら）・'f:double'（あし）・'r:again'（かこみ）。
import { FEET, HEADS, KINDS, RINGS, START, chant, hitsOf, read, ringed, total } from './spell.js';
import { WINDOWS } from './windows.js';
import { rand } from './rng.js';

const all = (s) => s.seats.flatMap((o, i) => (o ? [i] : []));
const row = (s, i) => Math.floor(i / s.w), col = (s, i) => i % s.w;
const near4 = (s, i) => [...(col(s, i) ? [i - 1] : []), ...(col(s, i) < s.w - 1 ? [i + 1] : []), i - s.w, i + s.w].filter((j) => j >= 0 && j < s.seats.length);
const times = (m) => (s, h) => ({ ...s, seats: s.seats.map((o, i) => (h.includes(i) ? { ...o, n: m(o.n, s, h) } : o)) });

// 人が思いつきそうな、ほかの読み方（ゲームには出ない）。確かめの絵は、これとも見分けられる物を選ぶ
const GUESS_H = {
  odd: (s, i) => s.seats[i].n % 2 === 1, few: (s, i) => s.seats[i].n <= 2, many: (s, i) => s.seats[i].n >= 3, only: (s, i) => s.seats[i].n === 1,
  land: (s, i) => row(s, i) > 0 && row(s, i) < s.h - 1, inner: (s, i) => col(s, i) > 0 && col(s, i) < s.w - 1, left: (s, i) => col(s, i) < s.w / 2, right: (s, i) => col(s, i) >= s.w / 2,
  still: (s, i) => !KINDS[s.seats[i].k].animal, swim: (s, i) => ['fish', 'whale', 'octopus'].includes(s.seats[i].k), green: (s, i) => s.seats[i].c === 'green', ground: (s, i) => row(s, i) > 0,
  // 1つの物だけ（星だけに当たったら「星」とも読める）と、よく似た仲間
  ...Object.fromEntries(Object.keys(KINDS).map((k) => [`only_${k}`, (s, i) => s.seats[i].k === k])),
  shine: (s, i) => ['star', 'moon', 'lamp'].includes(s.seats[i].k), bird: (s, i) => ['owl', 'swan'].includes(s.seats[i].k), flower: (s, i) => ['tulip', 'sunflower'].includes(s.seats[i].k), heaven: (s, i) => ['star', 'moon', 'cloud'].includes(s.seats[i].k), ear: (s, i) => ['cat', 'fox', 'rabbit', 'owl'].includes(s.seats[i].k), metal: (s, i) => ['key', 'bell', 'crown'].includes(s.seats[i].k),
  // 「〜でない物」と、たてのとなりも入れる読み方
  ...Object.fromEntries(['animal', 'legs', 'wing', 'plant', 'made', 'white', 'red', 'blue', 'gold', 'sky', 'sea'].map((k) => [`not_${k}`, (s, i) => !HEADS[k].test(s, i)])),
  ...Object.fromEntries(Object.keys(KINDS).map((k) => [`other_${k}`, (s, i) => s.seats[i].k !== k])),
  pair4: (s, i) => near4(s, i).some((j) => s.seats[j]?.c === s.seats[i].c), gap4: (s, i) => near4(s, i).some((j) => s.seats[j] === null), kin4: (s, i) => near4(s, i).some((j) => s.seats[j]?.k === s.seats[i].k),
  mate: (s, i) => all(s).some((j) => j !== i && s.seats[j].c === s.seats[i].c),
  alone: (s, i) => !all(s).some((j) => j !== i && s.seats[j].c === s.seats[i].c), any: () => true,
};
const GUESS_F = { triple: { act: times((n) => n * 3) }, plus1: { act: times((n) => n + 1) }, plus2: { act: times((n) => n + 2) }, plusHits: { act: times((n, s, h) => n + h.length) }, quad: { act: times((n) => n * 4) }, square: { act: times((n) => n * n) } };
export const READ_H = { ...Object.fromEntries(Object.entries(HEADS).map(([k, v]) => [k, v.test])), ...GUESS_H };
export const READ_F = { ...FEET, ...GUESS_F };

const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export const sig = (s) => s.seats.map((o) => (o === 0 ? '.' : o === null ? '-' : `${o.k[0]}${o.k.length}${o.c[0]}${o.n}`)).join();
const by = (test, s, prev) => all(s).filter((i) => test(s, i, prev));
const letterHits = (test, s, prev, r) => ringed(s, by(test, s, prev), r);

// 証拠1つ＝ { scene, prev: {hits, read}, hits, after, g }（読む前の絵・前の字の当たり・当たり・読んだ後の絵・その字）
const fits = {
  h: (k, e) => eq(letterHits(READ_H[k], e.scene, e.prev, e.g.r), e.hits),
  f: (k, e) => !e.hits.length || sig(clean(READ_F[k].act(e.scene, e.hits))) === sig(e.after),
  r: (k, e) => ringResult(k, e) === e.ring,
};
const clean = (s) => ({ w: s.w, h: s.h, seats: s.seats });
// かこみの効き方は、当たりと、続けて何回・いつ読むかで見る
const ringResult = (k, e) => { const hits = hitsOf(e.scene, { ...e.g, r: k }, e.prev); return `${hits.join()}|${k === 'again' ? 2 : 1}|${k === 'echo' ? 1 : 0}`; };
// まだ出ていない考え方（前の字・となり・仲間）は、その考え方の字が出る窓までは数えない。思いつけない読み方が残ると、もやっとするだけ
const FIRST = Object.fromEntries(Object.keys(HEADS).map((k) => [k, WINDOWS.findIndex((w) => w.pillar.some((p) => p[0] === k))]));
const IDEA = { same: 'same', rest: 'rest', pair: 'pair', twin: 'twin', gap: 'gap', pair4: 'pair', gap4: 'gap', kin4: 'twin', mate: 'twin', alone: 'twin' };
const early = (k, id) => IDEA[k] && FIRST[IDEA[k]] > FIRST[id];
export const LIST = { h: Object.keys(READ_H), f: Object.keys(READ_F), r: Object.keys(RINGS) };
// 証拠と食い違わない読み方。もう読めた字の意味は除く（同じ意味の字は、2つない）
export const readings = (key, ev, known = []) => { const [t, id] = key.split(':'); return LIST[t].filter((k) => k === id || (!known.includes(`${t}:${k}`) && !(t === 'h' && early(k, id)) && ev.every((e) => fits[t](k, e)))); };

// 唱えた結果から、読めていない部品ごとの証拠を取り出す
export function gather(line, res, unread) {
  const out = {};
  const last = {}; res.steps.forEach((st, j) => { last[st.slot] = j; });
  res.steps.forEach((st, j) => {
    const g = line[st.slot]; const p = res.steps[j - 1];
    const prev = p ? { read: true, hits: p.moved ? p.hits.map((i) => new Map(p.moved).get(i) ?? i) : p.hits } : START;
    const e = { scene: st.before, prev, hits: st.hits, after: st.after, g };
    if (g.r && unread(`r:${g.r}`) && !st.kind) { const n = res.steps.filter((x) => x.slot === st.slot && x.kind === 'again').length, m = res.steps.filter((x) => x.slot === st.slot && x.kind === 'echo').length; (out[`r:${g.r}`] ??= []).push({ ...e, ring: `${st.hits.join()}|${1 + n}|${m}` }); }
    if (unread(`h:${g.h}`)) (out[`h:${g.h}`] ??= []).push(e);
    if (unread(`f:${g.f}`) && st.hits.length) (out[`f:${g.f}`] ??= []).push(e);
  });
  return out;
}
const same = (a, b) => sig(a.scene) === sig(b.scene) && eq(a.hits, b.hits) && eq(a.prev.hits, b.prev.hits);
// 証拠をためる。4つまで：読み方を減らしていない物から捨てる
export function keep(key, old, more) {
  let l = [...old]; for (const e of more) if (!l.some((x) => same(x, e))) l.push(e);
  while (l.length > 4) { const full = readings(key, l).length; const i = l.findIndex((_, j) => readings(key, l.filter((__, m) => m !== j)).length === full); l.splice(i < 0 ? 0 : i, 1); }
  return l;
}

// ---- 確かめの絵 ----
const FAIR = Object.keys(KINDS).filter((k) => k !== 'dragon');
const COL = ['white', 'red', 'blue', 'gold', 'green'];
// まぜる。sort(() => R() - 0.5) は、ブラウザと node で並びが変わり、人の回を組み立て直せなくなる
const mix = (R, l) => l.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
function someScene(R, fill, w = 4, h = 3) {
  const at = mix(R, Array.from({ length: w * h }, (_, i) => i)).slice(0, fill);
  const seats = Array(w * h).fill(null);
  for (const i of at) seats[i] = { k: FAIR[Math.floor(R() * FAIR.length)], c: COL[Math.floor(R() * COL.length)], n: 1 + Math.floor(R() * 5) };
  return { w, h, seats };
}
const dice = (seed) => { let s = seed; return () => { const [r, n] = rand(s); s = n; return r; }; };

// かしら：「この絵なら、どれに当たる？」。残りの読み方のうち、いちばん多くと答えが違う絵を選ぶ
export function quizHead(key, ev, seed, done = []) {
  const id = key.split(':')[1], R = dice(seed), left = readings(key, ev, done).filter((k) => k !== id), order = HEADS[id].sort === '順番';
  let best = null;
  for (let t = 0; t < 90; t++) {
    const s = someScene(R, 7), prev = order ? { read: true, hits: all(s).filter(() => R() < 0.45) } : START;
    const hits = by(READ_H[id], s, prev);
    if (hits.length < 2 || hits.length > 4 || (order && prev.hits.length < 2)) continue;
    const near = LIST.h.filter((k) => k !== id && !left.includes(k)), apart = (l) => l.filter((k) => !eq(by(READ_H[k], s, prev), hits)).length;
    const v = apart(left) * 100 + apart(near);
    if (!best || v > best.v) best = { v, scene: s, prev, hits };
  }
  return { kind: 'point', scene: best.scene, prev: best.prev, answer: best.hits, marks: order };
}
// あし・かこみ：「こうなるのは、どれ？」。4つの絵から選ぶ。はずれは、残っている読み方の結果から先に選ぶ
export function quizPick(key, ev, seed, known, done = []) {
  const [t, id] = key.split(':'), R = dice(seed), left = readings(key, ev, done).filter((k) => k !== id);
  let best = null;
  for (let n = 0; n < 60; n++) {
    const s = someScene(R, 5, 4, 2); let hits, result, others, g;
    if (t === 'f') {
      hits = all(s).filter(() => R() < 0.6); if (hits.length < 2 || (hits.length > 4)) continue;
      const of = (k) => clean(READ_F[k].act(s, hits)); result = of(id);
      others = [...left, ...mix(R, LIST.f.filter((k) => k !== id && !left.includes(k)))].map((k) => [k, of(k)]);
    } else {
      g = { h: known.h[Math.floor(R() * known.h.length)], f: known.f[Math.floor(R() * known.f.length)] };
      const tail = { h: known.h[Math.floor(R() * known.h.length)], f: known.f[Math.floor(R() * known.f.length)] };
      const of = (r) => chant(s, [{ ...g, r }, tail]).scene; hits = hitsOf(s, g, START); if (!hits.length || hits.length === all(s).length) continue; result = of(id);
      others = [...left, ...LIST.r.filter((k) => k !== id && !left.includes(k)), null].map((k) => [k, of(k)]); g = [g, tail];
    }
    const seen = new Set([sig(result)]); const wrong = [];
    for (const [, o] of others) { if (wrong.length === 3) break; if (!seen.has(sig(o))) { seen.add(sig(o)); wrong.push(o); } }
    if (wrong.length < (t === 'r' ? 2 : 3) || sig(result) === sig(s)) continue;
    const v = left.filter((k) => sig(t === 'f' ? clean(READ_F[k].act(s, hits)) : chant(s, [{ ...g[0], r: k }, g[1]]).scene) !== sig(result)).length;
    if (!best || v > best.v) best = { v, s, hits, result, wrong, g };
  }
  const opts = [best.result, ...best.wrong].map((o) => [R(), o]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { kind: 'pick', scene: best.s, hits: best.hits, options: opts, answer: opts.indexOf(best.result), g: best.g ?? null };
}
export const quiz = (key, ev, seed, known, done) => (key[0] === 'h' ? quizHead(key, ev, seed, done) : quizPick(key, ev, seed, known, done));
export { total, read };
