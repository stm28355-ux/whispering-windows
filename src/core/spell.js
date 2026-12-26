// 呪文の決まり（純粋な関数）。画面・ボット・テスト・見本が、ここだけを使う。
//
// 窓の絵（scene）＝ { w, h, seats: [物 or null or 0] }。seats は左上から横へ。0 は、窓の形で席がない所（undefined だと、保存した時に null＝あき窓に化ける）。
// 物 ＝ { k: すがた, c: 色, n: 数 }
// 字（glyph）＝ { h: かしら（だれが）, f: あし（どうなる）, r: かこみ（なくてよい） }
// 呪文（line）＝ 字を上から順に読む。1字ずつ、当たる物を決めてから、いっせいに変える。

export const COLORS = { white: '白', red: '赤', blue: '青', gold: '金', green: '緑' };

// すがた。どちらのなかまとも言える物は入れない（付録 ルール推理 R26）
export const KINDS = {
  sheep: { name: 'ひつじ', animal: 1, legs: 1 },
  cat: { name: 'ねこ', animal: 1, legs: 1 },
  rabbit: { name: 'うさぎ', animal: 1, legs: 1 },
  fox: { name: 'きつね', animal: 1, legs: 1 },
  deer: { name: 'しか', animal: 1, legs: 1 },
  owl: { name: 'ふくろう', animal: 1, wing: 1 },
  swan: { name: 'はくちょう', animal: 1, wing: 1 },
  moth: { name: 'ちょう', animal: 1, wing: 1 },
  bee: { name: 'はち', animal: 1, wing: 1 },
  fish: { name: 'さかな', animal: 1 },
  whale: { name: 'くじら', animal: 1 },
  octopus: { name: 'たこ', animal: 1 },
  tree: { name: '木', plant: 1 },
  tulip: { name: 'チューリップ', plant: 1 },
  sunflower: { name: 'ひまわり', plant: 1 },
  moon: { name: '月' },
  star: { name: '星' },
  cloud: { name: '雲' },
  house: { name: '家', made: 1 },
  bell: { name: '鐘', made: 1 },
  boat: { name: '舟', made: 1 },
  crown: { name: '王冠', made: 1 },
  key: { name: 'かぎ', made: 1 },
  lamp: { name: 'ランプ', made: 1 },
  dragon: { name: '竜', animal: 1 },
};

const row = (s, i) => Math.floor(i / s.w);
const col = (s, i) => i % s.w;
const side = (s, i) => [col(s, i) > 0 ? i - 1 : -1, col(s, i) < s.w - 1 ? i + 1 : -1].filter((j) => j >= 0 && s.seats[j] !== 0);
const all = (s) => s.seats.flatMap((o, i) => (o ? [i] : []));
const counts = (s) => all(s).map((i) => s.seats[i].n);

// かしら（だれが）：test(scene, 席の番号, 前の字のこと) → 当たるか。sort は手がかりの種類
export const HEADS = {
  animal: { name: '生き物', sort: 'すがた', test: (s, i) => !!KINDS[s.seats[i].k].animal },
  wing: { name: '羽がある物', sort: 'すがた', test: (s, i) => !!KINDS[s.seats[i].k].wing },
  legs: { name: '足が4本の物', sort: 'すがた', test: (s, i) => !!KINDS[s.seats[i].k].legs },
  plant: { name: '草や木', sort: 'すがた', test: (s, i) => !!KINDS[s.seats[i].k].plant },
  made: { name: '人が作った物', sort: 'すがた', test: (s, i) => !!KINDS[s.seats[i].k].made },
  white: { name: '白い物', sort: '色', test: (s, i) => s.seats[i].c === 'white' },
  red: { name: '赤い物', sort: '色', test: (s, i) => s.seats[i].c === 'red' },
  blue: { name: '青い物', sort: '色', test: (s, i) => s.seats[i].c === 'blue' },
  gold: { name: '金の物', sort: '色', test: (s, i) => s.seats[i].c === 'gold' },
  sky: { name: '上の段の物', sort: '場所', test: (s, i) => row(s, i) === 0 },
  sea: { name: '下の段の物', sort: '場所', test: (s, i) => row(s, i) === s.h - 1 },
  edge: { name: 'はしにいる物', sort: '場所', test: (s, i) => side(s, i).length < 2 },
  most: { name: '一番多い物', sort: '数', test: (s, i) => s.seats[i].n === Math.max(...counts(s)) },
  least: { name: '一番少ない物', sort: '数', test: (s, i) => s.seats[i].n === Math.min(...counts(s)) },
  even: { name: '数が偶数の物', sort: '数', test: (s, i) => s.seats[i].n % 2 === 0 },
  pair: { name: 'となりと同じ色の物', sort: 'となり', test: (s, i) => side(s, i).some((j) => s.seats[j]?.c === s.seats[i].c) },
  twin: { name: '同じ仲間がほかにもいる物', sort: '仲間', test: (s, i) => all(s).some((j) => j !== i && s.seats[j].k === s.seats[i].k) },
  gap: { name: 'あき窓のとなりの物', sort: 'となり', test: (s, i) => side(s, i).some((j) => s.seats[j] === null) },
  same: { name: '前の字が当たった物', sort: '順番', test: (s, i, p) => p.hits.includes(i) },
  rest: { name: '前の字が外した物', sort: '順番', test: (s, i, p) => !!p.read && !p.hits.includes(i) }, // 前の字がない時は当たらない
};

const each = (s, hits, fn) => ({ ...s, seats: s.seats.map((o, i) => (hits.includes(i) ? fn({ ...o }, i) : o)) });
const dye = (c) => (s, h) => each(s, h, (o) => ({ ...o, c }));
const turn = (k) => (s, h) => each(s, h, (o) => ({ ...o, k }));
const times = (m) => (s, h) => { const x = m(s, h); return each(s, h, (o) => ({ ...o, n: o.n * x })); };
const empties = (s) => s.seats.filter((o) => o === null).length;
// 上（下）の席と入れかわる。いっせいに動くので、上の段から順に入れかえる
const shift = (dir) => (s, h) => {
  const seats = [...s.seats];
  for (const i of dir < 0 ? h : [...h].reverse()) {
    const j = i + dir * s.w;
    if (j < 0 || j >= seats.length || seats[j] === 0) continue;
    [seats[i], seats[j]] = [seats[j], seats[i]];
  }
  return { ...s, seats, moved: new Map(h.map((i) => [i, seats.indexOf(s.seats[i])])) };
};

// あし（どうなる）：act(scene, 当たった席) → 新しい scene
export const FEET = {
  double: { name: '2倍になる', act: times(() => 2) },
  crowd: { name: '当たった数だけ倍になる', act: times((s, h) => h.length) },
  lonely: { name: 'あき窓の数だけ倍になる', act: times((s) => Math.max(1, empties(s))) },
  motley: { name: '当たった色の種類だけ倍になる', act: times((s, h) => new Set(h.map((i) => s.seats[i].c)).size) },
  white: { name: '白くなる', act: dye('white') },
  red: { name: '赤くなる', act: dye('red') },
  gold: { name: '金になる', act: dye('gold') },
  rise: { name: 'ひとつ上へのぼる', act: shift(-1) },
  sink: { name: 'ひとつ下へおりる', act: shift(1) },
  split: { name: 'となりのあき窓にも生まれる', act: (s, h) => { const seats = [...s.seats]; for (const i of h) for (const j of side(s, i)) if (seats[j] === null) seats[j] = { ...s.seats[i] }; return { ...s, seats }; } },
  gather: { name: '左はしの1つに集まる', act: (s, h) => { if (!h.length) return s; const to = [...h].sort((a, b) => col(s, a) - col(s, b) || a - b)[0]; const n = h.reduce((a, i) => a + s.seats[i].n, 0); return { ...s, seats: s.seats.map((o, i) => (i === to ? { ...o, n } : h.includes(i) ? null : o)) }; } },
  level: { name: '一番多い数にそろう', act: (s, h) => { const m = Math.max(...h.map((i) => s.seats[i].n)); return each(s, h, (o) => ({ ...o, n: m })); } },
  sheep: { name: 'ひつじになる', act: turn('sheep') },
  moth: { name: 'ちょうになる', act: turn('moth') },
};

// かこみ：字の読み方を変える
export const RINGS = {
  again: { name: '2回くりかえす' },
  not: { name: 'あべこべ（当たらない物に当たる）' },
  near: { name: 'となりの物にも当たる' },
  echo: { name: '呪文の終わりに、もう1回' },
};

// かこみを当たりに効かせる
export function ringed(s, hit, r) {
  if (r === 'not') return all(s).filter((i) => !hit.includes(i));
  if (r === 'near') return all(s).filter((i) => hit.includes(i) || side(s, i).some((j) => hit.includes(j)));
  return hit;
}
export const hitsOf = (s, g, prev) => ringed(s, all(s).filter((i) => HEADS[g.h].test(s, i, prev)), g.r);
export const START = { hits: [], read: false };

// 1字を読む。[新しい scene, 前の字のこと] 当たらなければ、絵は変わらない
export function read(s, g, prev = START) {
  const hits = hitsOf(s, g, prev);
  const next = hits.length ? FEET[g.f].act(s, hits) : s;
  const moved = next.moved; delete next.moved;
  return { scene: next, hits, moved, prev: { read: true, hits: moved ? hits.map((i) => moved.get(i) ?? i) : hits } };
}

export const full = (g) => !!(g && g.h && g.f);
// 呪文を読む。steps：[{ slot, g, before, hits, after }]。穴（かしらかあしがない字）はとばす
export function chant(scene, line) {
  let s = scene, prev = START;
  const steps = [];
  const one = (g, slot, kind = '') => { const r = read(s, g, prev); steps.push({ slot, kind, before: s, hits: r.hits, after: r.scene, moved: r.moved ? [...r.moved] : null }); s = r.scene; prev = r.prev; };
  line.forEach((g, i) => { if (!full(g)) return; one(g, i); if (g.r === 'again') one(g, i, 'again'); });
  line.forEach((g, i) => { if (full(g) && g.r === 'echo') one(g, i, 'echo'); });
  return { steps, scene: s, total: total(s) };
}
export const total = (s) => s.seats.reduce((a, o) => a + (o ? o.n : 0), 0);
