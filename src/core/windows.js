// 塔の窓：絵（席の並び）・柱に彫られた字・願い。数はここに1回だけ書く。
// 席の書き方：'すがた 色 数'、'-' はあき窓、'.' は席がない所。柱の字は [かしら, あし, かこみ]、null は穴（自分の字をはめる所）。
import { KINDS } from './spell.js';

const seat = (t) => { if (t === '.') return 0; if (t === '-') return null; const [k, c, n] = t.split(' '); return { k, c, n: Number(n) }; };
const scene = (rows) => ({ w: rows[0].length, h: rows.length, seats: rows.flat().map(seat) });

// 願いの種類。ok(読み終わった絵) → かなったか。now：今の数、goal：目当ての数（数のある願いだけ）
const sum = (s, f = () => true) => s.seats.reduce((a, o) => a + (o && f(o) ? o.n : 0), 0);
const objs = (s) => s.seats.filter(Boolean), COL = { white: '白', red: '赤', gold: '金' };
export const WISHES = {
  light: { text: (w) => `ぜんぶで ${w.n}以上`, now: (s) => sum(s), goal: (w) => w.n },
  kind: { text: (w) => `${KINDS[w.k].name}を ${w.n}以上`, now: (s, w) => sum(s, (o) => o.k === w.k), goal: (w) => w.n },
  one: { text: (w) => `ひとつで ${w.n}以上`, now: (s) => Math.max(0, ...objs(s).map((o) => o.n)), goal: (w) => w.n },
  color: { text: (w) => `ぜんぶ${({ white: '白', red: '赤', gold: '金' })[w.c]}に`, ok: (s, w) => objs(s).length > 0 && objs(s).every((o) => o.c === w.c) },
  full: { text: () => 'あき窓をなくす', ok: (s) => s.seats.every((o) => o !== null) },
  even: { text: (w) => `同じ数で ${w.n}以上`, ok: (s, w) => objs(s).length > 0 && objs(s).every((o) => o.n === objs(s)[0].n && o.n >= w.n) },
  last: { text: () => 'ひとつだけ残す', ok: (s) => objs(s).length === 1 },
  same: { text: (w) => `ぜんぶ${KINDS[w.k].name}に`, ok: (s, w) => objs(s).length > 0 && objs(s).every((o) => o.k === w.k) },
  low: { text: () => '下の段をからに', ok: (s) => s.seats.slice(-s.w).every((o) => !o) && objs(s).length > 0 },
  none: { text: () => '作った物をなくす', ok: (s) => !objs(s).some((o) => KINDS[o.k].made) && objs(s).length > 0 },
  tally: { text: (w) => `${COL[w.c]}の物を ${w.n}こ以上`, now: (s, w) => objs(s).filter((o) => o.c === w.c).length, goal: (w) => w.n },
  sky: { text: () => '上の段を生き物に', ok: (s) => { const l = s.seats.slice(0, s.w).filter(Boolean); return l.length > 0 && l.every((o) => KINDS[o.k].animal); } },
};
// 願いの文を2つに分ける（札は2行。上が何を、下がいくつ・どうする）
export const wishLines = (w) => ({ light: ['ぜんぶで', w.n], kind: [`${KINDS[w.k]?.name}を`, w.n], one: ['ひとつで', w.n], color: ['ぜんぶ', `${({ white: '白', red: '赤', gold: '金' })[w.c]}に`], full: ['あき窓を', 'なくす'], even: ['同じ数で', `${w.n}以上`], last: ['ひとつだけ', '残す'], same: ['ぜんぶ', `${KINDS[w.k]?.name}に`], sky: ['上の段を', '生き物に'], low: ['下の段を', 'からに'], none: ['作った物を', 'なくす'], tally: [`${COL[w.c]}の物を`, `${w.n}こ以上`] })[w.t];
export const granted = (w, s) => { const W = WISHES[w.t]; return W.ok ? W.ok(s, w) : W.now(s, w) >= W.goal(w); };

export const WINDOWS = [
  { id: 'meadow', name: 'まきばの窓', need: 0,
    rows: [['cloud white 1', '-', 'bee blue 1', '.'], ['sheep white 2', 'tree green 1', '-', 'cat gold 1'], ['.', 'tulip red 2', '-', 'boat white 3']],
    pillar: [['plant', 'sheep'], ['animal', null], [null, 'double']],
    wishes: [{ t: 'kind', k: 'sheep', n: 5 }, { t: 'kind', k: 'sheep', n: 14 }, { t: 'kind', k: 'sheep', n: 20 }] },
  { id: 'snow', name: '雪の窓', need: 2,
    rows: [['owl red 2', 'owl red 2', '.', 'star blue 1'], ['rabbit blue 2', 'deer blue 1', 'deer gold 2', 'lamp blue 3'], ['key gold 3', '-', 'key blue 1', '.']],
    pillar: [[null, null], ['red', 'white'], ['white', 'crowd']],
    wishes: [{ t: 'light', n: 40 }, { t: 'light', n: 70 }, { t: 'color', c: 'white' }] },
  { id: 'harbor', name: 'みなとの窓', need: 2,
    rows: [['cloud blue 9', '-', '-', 'cloud blue 9', '.'], ['tree green 9', 'tree green 3', 'cat white 3', 'house gold 9', '.'], ['-', 'whale white 6', 'whale gold 6', 'fish gold 6', 'fish red 6']],
    pillar: [[null, null], ['sky', 'sink'], ['sea', 'rise'], ['blue', null]],
    wishes: [{ t: 'light', n: 84 }, { t: 'sky' }, { t: 'full' }] },
  { id: 'night', name: 'よぞらの窓', need: 6,
    rows: [['moon red 2', 'moth white 3', '-', '-', 'moth blue 3'], ['-', 'owl gold 1', '-', 'star blue 1', '-'], ['.', 'bell gold 1', '-', 'house white 2', '.']],
    pillar: [[null, null], ['twin', 'lonely'], ['gap', 'split'], [null, null, 'again']],
    wishes: [{ t: 'light', n: 800 }, { t: 'none' }, { t: 'light', n: 6000 }] },
  { id: 'market', name: 'いちばの窓', need: 6,
    rows: [['bell blue 11', 'cloud blue 55', 'cloud gold 33', 'star gold 66'], ['house blue 11', 'rabbit red 55', 'rabbit red 55', 'crown gold 11'], ['sunflower gold 33', 'lamp red 11', 'tulip red 33', 'fox red 33']],
    pillar: [[null, 'motley'], ['even', 'level'], ['made', null], ['most', null]],
    wishes: [{ t: 'none' }, { t: 'light', n: 2000 }, { t: 'even', n: 66 }] },
  { id: 'forest', name: 'ふくろうの森の窓', need: 9,
    rows: [['owl red 14', 'bee white 21', 'moon blue 21', '-', 'moon red 14'], ['tree green 14', 'owl white 21', 'rabbit gold 21', 'tree green 21', '-'], ['tulip white 7', '-', 'lamp white 14', 'bee blue 21', 'swan blue 14']],
    pillar: [[null, null], ['legs', 'moth'], ['wing', 'red'], ['pair', null], [null, null, 'not']],
    wishes: [{ t: 'kind', k: 'moth', n: 500 }, { t: 'color', c: 'red' }, { t: 'same', k: 'moth' }] },
  { id: 'clock', name: 'とけいの窓', need: 9,
    rows: [['bell red 9', 'star blue 9', '-', 'sunflower red 9', 'moon gold 9'], ['rabbit blue 9', 'key blue 18', '-', 'deer red 9', '-'], ['sunflower red 18', 'whale white 27', '-', 'fish white 9', 'fish blue 9']],
    pillar: [[null, null], ['rest', null], ['edge', 'gold'], ['same', null], ['least', 'gather']],
    wishes: [{ t: 'last' }, { t: 'tally', c: 'gold', n: 8 }, { t: 'one', n: 2000 }] },
  { id: 'top', name: 'てっぺんの窓', need: 14,
    rows: [['star red 2', 'moon white 1', '-', 'star red 1', 'moth blue 2'], ['tree green 2', '-', 'dragon red 1', '-', 'owl white 1'], ['sheep blue 1', 'tulip white 2', 'bell white 1', 'fish gold 1', '-']],
    pillar: [[null, null], ['gold', 'split'], [null, null, 'near'], [null, 'crowd'], [null, null, 'echo'], ['animal', null]],
    wishes: [{ t: 'kind', k: 'dragon', n: 30 }, { t: 'kind', k: 'dragon', n: 1000 }, { t: 'kind', k: 'dragon', n: 20000 }] },
];
for (const w of WINDOWS) w.scene = scene(w.rows);
export const windowOf = (id) => WINDOWS.find((w) => w.id === id);
export { scene as sceneOf };
