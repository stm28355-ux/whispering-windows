// 塔の窓：絵（席の並び）・柱に彫られた字・願い。数はここに1回だけ書く。
// 席の書き方：'すがた 色 数'、'-' はあき窓、'.' は席がない所。柱の字は [かしら, あし, かこみ]、null は穴（自分の字をはめる所）。
import { KINDS } from './spell.js';

const seat = (t) => { if (t === '.') return 0; if (t === '-') return null; const [k, c, n] = t.split(' '); return { k, c, n: Number(n) }; };
const scene = (rows) => ({ w: rows[0].length, h: rows.length, seats: rows.flat().map(seat) });

// 願いの種類。ok(読み終わった絵) → かなったか。now：今の数、goal：目当ての数（数のある願いだけ）
const sum = (s, f = () => true) => s.seats.reduce((a, o) => a + (o && f(o) ? o.n : 0), 0);
const objs = (s) => s.seats.filter(Boolean);
export const WISHES = {
  light: { text: (w) => `ぜんぶで ${w.n}`, now: (s) => sum(s), goal: (w) => w.n },
  kind: { text: (w) => `${KINDS[w.k].name}を ${w.n}`, now: (s, w) => sum(s, (o) => o.k === w.k), goal: (w) => w.n },
  one: { text: (w) => `ひとつで ${w.n}`, now: (s) => Math.max(0, ...objs(s).map((o) => o.n)), goal: (w) => w.n },
  color: { text: (w) => `ぜんぶ${({ white: '白', red: '赤', gold: '金' })[w.c]}に`, ok: (s, w) => objs(s).length >= 3 && objs(s).every((o) => o.c === w.c) },
  full: { text: () => 'あき窓をなくす', ok: (s) => s.seats.every((o) => o !== null) },
  even: { text: (w) => `同じ数で ${w.n}以上`, ok: (s, w) => objs(s).length >= 3 && objs(s).every((o) => o.n === objs(s)[0].n && o.n >= w.n) },
  last: { text: () => 'ひとつだけ残す', ok: (s) => objs(s).length === 1 },
  same: { text: (w) => `ぜんぶ${KINDS[w.k].name}に`, ok: (s, w) => objs(s).length >= 3 && objs(s).every((o) => o.k === w.k) },
  sky: { text: () => '上の段を生き物に', ok: (s) => s.seats.slice(0, s.w).every((o) => o === 0 || (o && KINDS[o.k].animal)) },
};
// 願いの文を2つに分ける（札は2行。上が何を、下がいくつ・どうする）
export const wishLines = (w) => ({ light: ['ぜんぶで', w.n], kind: [`${KINDS[w.k]?.name}を`, w.n], one: ['ひとつで', w.n], color: ['ぜんぶ', `${({ white: '白', red: '赤', gold: '金' })[w.c]}に`], full: ['あき窓を', 'なくす'], even: ['同じ数で', `${w.n}以上`], last: ['ひとつだけ', '残す'], same: ['ぜんぶ', `${KINDS[w.k]?.name}に`], sky: ['上の段を', '生き物に'] })[w.t];
export const granted = (w, s) => { const W = WISHES[w.t]; return W.ok ? W.ok(s, w) : W.now(s, w) >= W.goal(w); };

export const WINDOWS = [
  { id: 'meadow', name: 'まきばの窓', need: 0,
    rows: [['cloud white 1', '-', 'moon gold 1', '.'], ['sheep white 2', 'tree green 3', 'cat gold 1', 'house blue 1'], ['.', 'tulip red 2', '-', 'boat white 1']],
    pillar: [['plant', 'sheep'], ['animal', null], [null, 'double']],
    wishes: [{ t: 'kind', k: 'sheep', n: 7 }, { t: 'kind', k: 'sheep', n: 16 }, { t: 'kind', k: 'sheep', n: 28 }] },
  { id: 'snow', name: '雪の窓', need: 2,
    rows: [['cloud white 1', 'star red 2', '.', 'swan gold 2'], ['rabbit white 1', 'house red 2', 'fox gold 2', 'tree green 2'], ['sheep white 2', 'tulip white 1', '-', '.']],
    pillar: [[null, null], ['red', 'white'], ['white', 'crowd']],
    wishes: [{ t: 'light', n: 90 }, { t: 'light', n: 150 }, { t: 'color', c: 'white' }] },
  { id: 'harbor', name: 'みなとの窓', need: 2,
    rows: [['moon gold 1', 'cloud red 1', '-', 'swan blue 2', '.'], ['tree green 2', 'house red 2', 'cat blue 1', 'lamp gold 1', '.'], ['whale red 3', 'boat blue 3', '-', 'fish gold 3', 'octopus gold 3']],
    pillar: [['sky', 'sink'], ['sea', 'rise'], ['blue', null], [null, null]],
    wishes: [{ t: 'light', n: 28 }, { t: 'sky' }, { t: 'light', n: 300 }] },
  { id: 'night', name: 'よぞらの窓', need: 5,
    rows: [['star red 1', '-', 'moon white 1', '-', 'star gold 1'], ['-', 'owl blue 1', '-', 'cloud white 1', '-'], ['.', '-', 'star white 1', 'bell blue 2', '.']],
    pillar: [['twin', null], ['gap', 'split'], [null, 'lonely'], [null, null, 'again']],
    wishes: [{ t: 'light', n: 40 }, { t: 'kind', k: 'star', n: 180 }, { t: 'light', n: 3000 }] },
  { id: 'market', name: 'いちばの窓', need: 5,
    rows: [['bee red 3', 'cloud blue 5', 'lamp gold 2', 'bell white 5'], ['key red 5', 'house blue 6', 'cat blue 4', 'crown blue 3'], ['key white 4', 'tulip white 5', 'fox white 6', 'lamp red 1']],
    pillar: [['even', 'level'], ['made', null], [null, 'motley'], ['most', null]],
    wishes: [{ t: 'one', n: 54 }, { t: 'light', n: 800 }, { t: 'even', n: 6 }] },
  { id: 'forest', name: 'ふくろうの森の窓', need: 9,
    rows: [['star blue 1', '-', 'moth blue 1', 'owl gold 1', 'owl gold 2'], ['tree green 3', 'deer white 2', 'tree green 2', 'fox blue 2', 'rabbit red 3'], ['lamp gold 3', 'bee gold 3', '-', 'swan red 1', 'tulip blue 3']],
    pillar: [['legs', 'moth'], ['wing', null], [null, 'red'], ['pair', null], [null, null, 'not']],
    wishes: [{ t: 'kind', k: 'moth', n: 60 }, { t: 'same', k: 'moth' }, { t: 'kind', k: 'moth', n: 2000 }] },
  { id: 'clock', name: 'とけいの窓', need: 9,
    rows: [['-', 'bell white 5', 'sunflower gold 1', 'bell white 5', 'moon gold 4'], ['rabbit white 2', 'crown red 3', 'cat gold 5', '-', '-'], ['-', 'boat red 1', 'whale gold 1', 'swan white 3', 'sunflower blue 4']],
    pillar: [['edge', 'gold'], ['same', null], [null, 'gather'], ['rest', null], ['least', null]],
    wishes: [{ t: 'color', c: 'gold' }, { t: 'last' }, { t: 'one', n: 1200 }] },
  { id: 'top', name: 'てっぺんの窓', need: 14,
    rows: [['star red 1', 'moon white 1', '-', 'star red 1', 'moth blue 1'], ['tree green 1', '-', 'dragon red 1', '-', 'owl white 1'], ['sheep blue 1', 'tulip white 1', 'bell white 1', 'fish gold 1', '-']],
    pillar: [['gold', null], [null, 'split'], [null, null, 'near'], [null, 'crowd'], [null, null, 'echo'], ['animal', null]],
    wishes: [{ t: 'kind', k: 'dragon', n: 20 }, { t: 'kind', k: 'dragon', n: 500 }, { t: 'kind', k: 'dragon', n: 5000 }] },
];
for (const w of WINDOWS) w.scene = scene(w.rows);
export const windowOf = (id) => WINDOWS.find((w) => w.id === id);
export { scene as sceneOf };
