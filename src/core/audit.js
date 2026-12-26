// 見せる物の総点検（手順22）。問題の一覧を返す。test/audit.test.js が「空であること」を見張る。
import { COLORS, FEET, HEADS, KINDS, RINGS, chant, full } from './spell.js';
import { WINDOWS, WISHES, granted } from './windows.js';
import { ANSWERS } from './answers.js';
import { decipher, holesOf } from './solve.js';
import { quiz, readings } from './read.js';

export const ALL_PARTS = [...Object.keys(HEADS).map((k) => `h:${k}`), ...Object.keys(FEET).map((k) => `f:${k}`), ...Object.keys(RINGS).map((k) => `r:${k}`)];
const carvedIn = (w) => w.pillar.flatMap((g) => g.flatMap((x, j) => (x ? [`${'hfr'[j]}:${x}`] : [])));

export function auditShown() {
  const out = [], names = new Map();
  for (const [what, l] of Object.entries({ かしら: HEADS, あし: FEET, かこみ: RINGS, すがた: KINDS })) for (const [id, x] of Object.entries(l)) {
    if (!x.name) out.push(`${what} ${id}：名前がない`);
    if (names.has(x.name)) out.push(`${x.name}：同じ名前が2つある`); names.set(x.name, id);
  }
  // どの字も、どこかの柱に彫ってある（読めない字がない）
  const carved = new Set(WINDOWS.flatMap(carvedIn)); for (const k of ALL_PARTS) if (!carved.has(k)) out.push(`${k}：どの柱にもない`);
  let before = 0;
  for (const w of WINDOWS) {
    if (w.need > before) out.push(`${w.name}：前の窓を全部灯しても開かない`);
    for (const o of w.scene.seats) if (o && (!KINDS[o.k] || !COLORS[o.c] || !(o.n >= 1))) out.push(`${w.name}：おかしな物 ${JSON.stringify(o)}`);
    if (new Set(w.rows.map((r) => r.length)).size > 1) out.push(`${w.name}：段の長さが違う`);
    // 始めから唱えられる・始めからはかなっていない（まきばの1つ目だけは、唱えるだけでかなう）
    // 前の窓の字を持って来れば、この窓の字は、試すだけで1つに絞れる
    const known = WINDOWS.slice(0, WINDOWS.indexOf(w)).flatMap(carvedIn), D = decipher(w, [...new Set(known)]); if (D.left.length) out.push(`${w.name}：いくら試しても絞れない字 ${D.left.join('・')}`);
    if (!w.pillar.some(([h, f]) => h && f) && w.id !== 'top') out.push(`${w.name}：始めに唱えられる字がない`);
    w.wishes.forEach((q, i) => {
      if (granted(q, w.scene)) out.push(`${w.name}：願い${i + 1}が、唱える前からかなっている`);
      if (!WISHES[q.t].text(q)) out.push(`${w.name}：願い${i + 1}の文がない`);
      const a = ANSWERS[w.id]?.[i]; if (!a) { out.push(`${w.name}：願い${i + 1}の答えがない`); return; }
      const line = a.map(([h, f, r]) => ({ h, f, r }));
      if (!granted(q, chant(w.scene, line).scene)) out.push(`${w.name}：願い${i + 1}の答えが、かなわない`);
      w.pillar.forEach((g, j) => g.forEach((x, t) => { if (x && a[j][t] !== x) out.push(`${w.name}：願い${i + 1}の答えが、彫られた字を変えている`); }));
      for (const t of 'hfr') { const own = holesOf(w).filter(([j, k]) => k === t && line[j][t]).map(([j]) => line[j][t]); if (new Set(own).size < own.length) out.push(`${w.name}：願い${i + 1}の答えが、同じ字を2回はめている`); }
    });
    before += w.wishes.length;
  }
  return out;
}
// 読めたかの確かめの絵：答えが決まっていて、答えの場所が偏らないか
export function auditQuiz(seeds = 12) {
  const out = [], place = [0, 0, 0, 0], known = { h: ['animal', 'red', 'most', 'sky'], f: ['double', 'rise', 'gold', 'sheep'] };
  for (const key of ALL_PARTS) for (let s = 1; s <= seeds; s++) {
    let q; try { q = quiz(key, [], s * 977, known, []); } catch (e) { out.push(`${key} 種${s}：作れない ${e.message}`); continue; }
    if (q.kind === 'point') { if (q.answer.length < 2 || q.answer.length > 4) out.push(`${key}：当たりが ${q.answer.length}`); }
    else { place[q.answer]++; const l = q.options.map((o) => JSON.stringify(o.seats)); if (new Set(l).size < l.length) out.push(`${key}：同じ絵が2つ`); }
  }
  const sum = place.reduce((a, b) => a + b, 0); place.forEach((n, i) => { if (n < sum * 0.12) out.push(`答えの場所${i + 1}が少ない（${n}/${sum}）`); });
  return out;
}
export { readings, full };
