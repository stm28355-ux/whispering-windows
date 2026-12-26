// 進み方の決まり（純粋な関数）。state を書き換えず、新しい state を返す。呪文の計算は spell.js、字を読む計算は read.js。
// 手（act の2つ目）は小さな配列：['go', 窓] ['put', 柱の段, 'h'|'f'|'r', 部品 or null] ['chant'] ['quiz', 部品の印] ['answer', 答え] ['leave'] ['next']
import { FEET, HEADS, RINGS, START, chant, full, hitsOf, read, total } from './spell.js';
import { WINDOWS, granted, windowOf } from './windows.js';
import { gather, keep, quiz, readings } from './read.js';
import { endless } from './endless.js';
import { rand } from './rng.js';

export const SAVE_VERSION = 2;
export const KIND_OF = { h: HEADS, f: FEET, r: RINGS };
export const nameOf = (key) => KIND_OF[key[0]][key.slice(2)].name;
export const TOP = 'top';
export const WAKE = 1; // てっぺんの窓の、この願いで竜が起きる
export const FREE = 'free'; // おわりのない窓

// 記録と単調さの区切り＝窓
export const SEGMENT = '窓';
export const segmentOf = (s) => WINDOWS.findIndex((w) => w.id === s.at);

export const newGame = (seed = 1) => ({ v: SAVE_VERSION, seed, read: [], ev: {}, cool: [], miss: {}, win: {}, at: WINDOWS[0].id, quiz: null, last: null, turns: 0, over: false, free: null });

export const windowAt = (s, id = s.at) => (id === FREE ? endless(s.free?.seed ?? 1) : windowOf(id));
export const lights = (s) => WINDOWS.reduce((a, w) => a + (s.win[w.id]?.done ?? []).filter(Boolean).length, 0); // おわりのない窓は数えない
export const PARTS = Object.values(KIND_OF).reduce((a, l) => a + Object.keys(l).length, 0); // 字の数
export const LIGHTS = WINDOWS.reduce((a, w) => a + w.wishes.length, 0);
export const isOpen = (s, id) => (id === FREE ? s.over : lights(s) >= windowOf(id).need);
export const isRead = (s, key) => s.read.includes(key);
export const readOf = (s, t) => s.read.filter((k) => k[0] === t).map((k) => k.slice(2));
const mine = (s, id = s.at) => s.win[id] ?? { own: windowAt(s, id).pillar.map(() => ({})), done: windowAt(s, id).wishes.map(() => 0), best: 0, chants: 0 };
export const winOf = mine;

// 柱に今ならんでいる呪文。彫られた字（動かせない）と、自分ではめた字を合わせる
export const lineOf = (s, id = s.at) => { const own = mine(s, id).own; return windowAt(s, id).pillar.map(([h, f, r], i) => ({ h: h ?? own[i].h ?? null, f: f ?? own[i].f ?? null, r: r ?? own[i].r ?? null })); };
export const isHole = (s, i, t) => { const p = windowAt(s).pillar[i]; return !!p && !p['hfr'.indexOf(t)]; };
// 窓の柱に彫られた、まだ読めていない部品
export const unreadIn = (s, id = s.at) => [...new Set(windowAt(s, id).pillar.flatMap((g) => g.flatMap((x, j) => (x ? [`${'hfr'[j]}:${x}`] : []))))].filter((k) => !isRead(s, k));

// 読めている字だけで、唱える前に分かること：その段の前の絵と、当たる席。先に読めない字があれば null
export function foresee(s, slot) {
  let sc = windowAt(s).scene, prev = START; const line = lineOf(s);
  for (let i = 0; i <= slot; i++) {
    const g = line[i];
    if (!g.h || !isRead(s, `h:${g.h}`) || (g.r && !isRead(s, `r:${g.r}`))) { if (i === slot || (g.h && g.f)) return null; continue; }
    if (i === slot) return { scene: sc, hits: hitsOf(sc, g, prev), prev };
    if (!full(g)) continue;
    if (!isRead(s, `f:${g.f}`)) return null;
    for (let k = 0; k < (g.r === 'again' ? 2 : 1); k++) { const r = read(sc, g, prev); sc = r.scene; prev = r.prev; }
  }
  return null;
}
export const evOf = (s, key) => s.ev[key] ?? [];
export const readingsOf = (s, key) => readings(key, evOf(s, key), s.read).length;
export const canQuiz = (s, key) => !isRead(s, key) && !s.cool.includes(key) && evOf(s, key).some((e) => e.hits.length);

export function canAct(s, a) {
  if (!Array.isArray(a)) return false;
  const [k, x, t, id] = a;
  if (s.quiz) return k === 'answer' || k === 'leave';
  if (k === 'go') return (x === FREE || !!windowOf(x)) && isOpen(s, x);
  if (k === 'put') return isHole(s, x, t) && (id === null ? !!mine(s).own[x][t] : isRead(s, `${t}:${id}`) && mine(s).own[x][t] !== id);
  if (k === 'chant') return lineOf(s).some(full);
  if (k === 'quiz') return typeof x === 'string' && canQuiz(s, x);
  if (k === 'next') return s.at === FREE && s.over;
  return false;
}

export function act(s, a) {
  if (!canAct(s, a)) return s;
  const [k, x, t, id] = a, n = { ...s, turns: s.turns + 1, last: null };
  const setWin = (w) => { n.win = { ...n.win, [s.at]: w }; };
  if (k === 'go') { n.at = x; if (x === FREE && !s.free) n.free = { seed: s.seed + 1, n: 1, best: 0 }; }
  else if (k === 'next') { const [, z] = rand(s.free.seed); n.free = { ...s.free, seed: z % 1000003, n: s.free.n + 1 }; const { [FREE]: _, ...win } = s.win; n.win = win; }
  else if (k === 'put') {
    const w = mine(s), own = w.own.map((g) => ({ ...g })), from = id === null ? -1 : own.findIndex((g) => g[t] === id);
    if (from >= 0) { if (own[x][t]) own[from][t] = own[x][t]; else delete own[from][t]; }
    if (id === null) delete own[x][t]; else own[x][t] = id;
    setWin({ ...w, own });
  } else if (k === 'chant') {
    const W = windowAt(s), w = mine(s), line = lineOf(s), res = chant(W.scene, line);
    const more = gather(line, res, (key) => !isRead(s, key));
    n.ev = { ...s.ev }; for (const [key, l] of Object.entries(more)) n.ev[key] = keep(key, evOf(s, key), l);
    n.cool = [];
    const now = W.wishes.map((q) => granted(q, res.scene)), fresh = now.flatMap((ok, i) => (ok && !w.done[i] ? [i] : []));
    setWin({ ...w, done: w.done.map((d, i) => (d || now[i] ? 1 : 0)), best: Math.max(w.best, res.total), chants: w.chants + 1 });
    n.last = { what: 'chant', id: s.at, total: res.total, fresh, record: res.total > w.best };
    if (s.at === TOP && now[WAKE]) n.over = true;
    if (s.at === FREE) n.free = { ...s.free, best: Math.max(s.free.best, res.total) };
  } else if (k === 'quiz') {
    n.quiz = { key: x, q: quiz(x, evOf(s, x), s.seed * 31 + (s.miss[x] ?? 0) * 977 + x.length * 7 + x.charCodeAt(2) * 131 + x.charCodeAt(4), { h: readOf(s, 'h'), f: readOf(s, 'f') }, s.read) };
  } else if (k === 'leave') { n.quiz = null; n.cool = s.cool; }
  else if (k === 'answer') {
    const { key, q } = s.quiz, ok = q.kind === 'point' ? Array.isArray(x) && [...x].sort((p, r) => p - r).join() === q.answer.join() : x === q.answer;
    n.quiz = null;
    if (ok) { n.read = [...s.read, key]; const { [key]: _, ...ev } = s.ev; n.ev = ev; }
    else {
      n.cool = [...s.cool, key]; n.miss = { ...s.miss, [key]: (s.miss[key] ?? 0) + 1 };
      const name = key.slice(2);
      const e = key[0] === 'h' ? [{ scene: q.scene, prev: q.prev, hits: q.answer, after: q.scene, g: { h: name, f: null, r: null }, quiz: 1 }]
        : key[0] === 'f' ? [{ scene: q.scene, prev: START, hits: q.hits, after: q.options[q.answer], g: { h: null, f: name, r: null }, quiz: 1 }]
          : (gather([{ ...q.g[0], r: name }, q.g[1]], chant(q.scene, [{ ...q.g[0], r: name }, q.g[1]]), (z) => z === key)[key] ?? []).map((o) => ({ ...o, quiz: 1 }));
      n.ev = { ...s.ev, [key]: keep(key, evOf(s, key), e) };
    }
    n.last = { what: 'answer', key, ok, q, given: x };
  }
  return n;
}

// 読みこんだ物が、このゲームの形をしているか（足りない物を描くと、白い画面のままになる）
export function isSave(s) {
  try {
    if (s?.v !== SAVE_VERSION || !Array.isArray(s.read) || !Array.isArray(s.cool) || !s.ev || !s.miss || !s.win || !Number.isFinite(s.seed)) return false;
    if (!(s.at === FREE ? s.free && Number.isFinite(s.free.seed) : windowOf(s.at))) return false;
    if (s.read.some((k) => !KIND_OF[k[0]]?.[k.slice(2)])) return false;
    for (const [id, w] of Object.entries(s.win)) { const W = windowAt(s, id); if (!W || w.own.length !== W.pillar.length || w.done.length !== W.wishes.length) return false; if (w.own.some((g, i) => Object.entries(g).some(([t, x]) => !KIND_OF[t]?.[x] || W.pillar[i]['hfr'.indexOf(t)]))) return false; }
    nextTask(s); lineOf(s); return true;
  } catch { return false; }
}
export const isOver = (s) => s.over;
// 今やること。何をするかの印（do）と、短い文
export function nextTask(s) {
  const W = windowAt(s), w = mine(s), un = unreadIn(s);
  if (s.quiz) return { do: 'quiz', text: s.quiz.q.kind === 'point' ? '当たる物を、ぜんぶ押そう' : 'こうなる絵を、ひとつ選ぼう' };
  if (!un.length && w.done.every(Boolean) && s.at !== FREE) return { do: 'map', text: 'この窓は、ぜんぶ灯った。塔へもどろう' };
  if (!w.chants && lineOf(s).some(full)) return { do: 'chant', text: '柱の呪文を、唱えてみよう' };
  const ready = un.filter((k) => canQuiz(s, k)), sure = ready.filter((k) => readingsOf(s, k) === 1);
  if (sure.length) return { do: 'read', key: sure[0], text: 'もう読めそうな字がある。光る字を押そう' };
  const hole = lineOf(s).findIndex((g, i) => (!g.h && isHole(s, i, 'h')) || (!g.f && isHole(s, i, 'f')));
  if (hole >= 0 && s.read.length) return { do: 'put', slot: hole, text: ready.length ? `まだ ${readingsOf(s, ready[0])}通りに読める字がある。自分の字をはめて、見分けよう` : '穴に、読めた字をはめよう' };
  if (un.length) return { do: 'chant', text: ready.length ? 'はめる字を変えて唱えると、何と読むかを見分けられる' : 'はめる字を変えて、読めない字を試そう' };
  const left = w.done.findIndex((d) => !d);
  if (left >= 0) return { do: 'wish', wish: left, text: '願いの絵になるように、字を組みかえよう' };
  return { do: 'map', text: 'この窓は、ぜんぶ灯った。塔へもどろう' };
}
export { WINDOWS, windowOf, chant, full, total, START };
