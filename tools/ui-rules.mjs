// 画面の採点のきまり（手順34）。測る道具（ui.mjs）とテスト（test/ui-score.test.js）が同じ物を使う。
// 前は採点の工程が手順書にあるだけで、しなくても 1.0.0 にできた（どっかんサーカス 2点。稽古とコインが 1553px はなれていた）。
export const U = {
  U1: '今やることが一目で分かる', U2: '押す場所が動かない', U3: 'よくやる操作ほど手数が少ない', U4: 'よくやる操作ほど近く・大きい', U5: '見る所と押す所が近い',
  U6: '大事な情報ほど目立つ（自分の状態は押さずに見える）', U7: '押したらすぐ返事がある（つまんだ物がとばない）', U8: 'やり直せる。確認は最小', U9: '同じ物は同じ見た目・同じ呼び名',
  U10: '頭の中の計算を減らす', U11: '説明はその場で、少しずつ', U12: 'AI が読める', U13: '文字を読まなくても分かる', U14: 'にぎやか（飾り・背景・動きがある）',
};
// [目安, 止める線]。1920×1080 で測る。目安を外すと ○ は付けられず、止める線をこえると直すまで通さない
export const LIMIT = { hands: [2, 4], hop: [500, 1000], look: [400, 800], shift: [2, 40], target: [32, 20], jump: [10, 30] };
const OFTEN = 10, SOME = 5; // 手数は10回以上、近さは5回以上する操作だけを見る
const over = (v, [a, b]) => (v > b ? 2 : v > a ? 1 : 0), under = (v, [a, b]) => (v < b ? 2 : v < a ? 1 : 0);

// 測った数 → 外れた所の一覧 [{ u, level（1＝○は付けられない、2＝止める）, why }]
export function judge(m) {
  const out = [], add = (u, level, why) => { if (level) out.push({ u, level, why }); };
  for (const o of m.ops) {
    if (o.error) { add('U4', 2, `「${o.name}」${o.error}`); continue; }
    if (o.times >= OFTEN) add('U3', over(o.hands, LIMIT.hands), `「${o.name}」は ${o.times}回するのに ${o.hands}手`);
    if (o.times >= SOME) {
      add('U4', over(o.hop, LIMIT.hop), `「${o.name}」の押す所どうしが ${o.hop}px`);
      add('U4', under(o.target, LIMIT.target), `「${o.name}」の的が ${o.target}px`);
      if (o.look === null) add('U5', 2, `「${o.name}」を決める時に見る「${o.lookAt}」が、画面に出ていない`);
      else add('U5', over(o.look, LIMIT.look), `「${o.name}」の決める所から「${o.lookAt}」まで ${o.look}px`);
    }
    add('U2', over(o.shift, LIMIT.shift), `「${o.name}」を押すと、押す所が ${o.shift}px 動く`);
  }
  for (const s of m.states) if (!s.seen) add('U6', 2, `「${s.name}」が、押さないと見えない`);
  if (m.small > 0) add('U6', 1, `11px より小さい字が ${m.small} か所`);
  for (const d of m.drags) if (!d.skip) { if (d.error) { add('U7', 2, `「${d.name}」${d.error}`); continue; } add('U7', over(d.jump, LIMIT.jump), `「${d.name}」つまむと絵が ${d.jump}px とぶ（src/ui/place.js を使う）`); add('U7', over(d.carry, LIMIT.jump), `「${d.name}」運ぶ間、つまんだ所から ${d.carry}px ずれる`); }
  return out;
}

// ---- docs/plan.md への書き方と読み方 ----
export const FROM = '<!-- ui:ここから（npm run ui が書く。手で直さない） -->', TO = '<!-- ui:ここまで -->';
const cells = (l) => l.split('|').slice(1, -1).map((x) => x.trim()), px = (v) => (v === null ? '見えない' : String(v)), un = (v) => (v === '見えない' ? null : Number(v));
export const table = (m) => [
  `測った版：${m.version}（1920×1080）`, '',
  '| よくやる操作 | 回数 | 手数 | 押す所どうし px | 一番小さい的 px | 決める所から見る所まで px | 一番遠い見る所 | 押した後のずれ px |', '|---|---|---|---|---|---|---|---|',
  ...m.ops.map((o) => (o.error ? `| ${o.name} | ${o.times} | × ${o.error} | | | | | |` : `| ${o.name} | ${o.times} | ${o.hands} | ${o.hop} | ${o.target} | ${px(o.look)} | ${o.lookAt} | ${o.shift} |`)), '',
  '| 押さずに見える物 | 見えるか |', '|---|---|', ...m.states.map((s) => `| ${s.name} | ${s.seen ? '○' : '×'} |`), '',
  '| つまむ操作 | つまんだ時のとび px | 運ぶ間のずれ px |', '|---|---|---|', ...(m.drags.length ? m.drags.map((d) => (d.skip ? `| ${d.name} | 測らない：${d.skip} | |` : d.error ? `| ${d.name} | × ${d.error} | |` : `| ${d.name} | ${d.jump} | ${d.carry} |`)) : ['| なし | 0 | 0 |']), '',
  `11px より小さい字：${m.small} か所（1366×657）`,
].join('\n');
const partOf = (plan) => plan.split(/^## /m).find((x) => x.startsWith('画面の採点')) ?? '';
const rowsAfter = (t, head) => { const l = t.split('\n'), i = l.findIndex((x) => x.startsWith(`| ${head} |`)); if (i < 0) return []; const out = []; for (let k = i + 2; k < l.length && l[k].startsWith('|'); k++) out.push(cells(l[k])); return out; };
export function parse(plan) {
  const t = partOf(plan), a = t.indexOf(FROM), b = t.indexOf(TO), s = a >= 0 && b > a ? t.slice(a, b) : '', version = s.match(/測った版：(\d+\.\d+\.\d+)/)?.[1]; if (!version) return null;
  const err = (v) => (v?.startsWith('× ') ? v.slice(2) : null);
  return { version,
    ops: rowsAfter(s, 'よくやる操作').map(([name, times, hands, hop, target, look, lookAt, shift]) => (err(hands) ? { name, times: +times, error: err(hands) } : { name, times: +times, hands: +hands, hop: +hop, target: +target, look: un(look), lookAt, shift: +shift })),
    states: rowsAfter(s, '押さずに見える物').map(([name, v]) => ({ name, seen: v === '○' })),
    drags: rowsAfter(s, 'つまむ操作').filter(([n]) => n !== 'なし').map(([name, jump, carry]) => (jump.startsWith('測らない：') ? { name, skip: jump.slice(5) } : err(jump) ? { name, error: err(jump) } : { name, jump: +jump, carry: +carry })),
    small: +(s.match(/小さい字：(\d+)/)?.[1] ?? 0) };
}
export const grades = (plan) => Object.fromEntries(rowsAfter(partOf(plan), '基準').map(([k, g, seen, why]) => [k.match(/^U\d+/)?.[0], { g, seen, why }]));

// 抜けと外れを返す（空ならよい）。full：1.0.0 から（採点の表も見る）。それまでは、測った数が止める線をこえていないかだけ
export function bad(plan, { SAMPLE, OPS, STATE, DRAG }, { version, full = true, usesDrag = false }) {
  const out = [], m = parse(plan);
  if (SAMPLE) out.push('tools/ops.mjs が見本のまま');
  if (OPS.length < 3) out.push('よくやる操作が3つより少ない');
  for (const o of OPS) { if (!(o.times > 0)) out.push(`「${o.name}」の回数がない`); if (!o.look?.length) out.push(`「${o.name}」の見る物（look）がない`); }
  if (!STATE.length) out.push('押さずに見える物（STATE）が空');
  if (usesDrag && !DRAG.length) out.push('つまんで運ぶ操作があるのに、DRAG が空');
  if (!m) return [...out, '測っていない（npm run ui）'];
  const names = (l) => l.map((x) => x.name).sort().join('・');
  for (const [k, a, b] of [['よくやる操作', OPS, m.ops], ['押さずに見える物', STATE, m.states], ['つまむ操作', DRAG, m.drags]]) if (names(a) !== names(b)) out.push(`${k}：tools/ops.mjs と測った表がちがう（測り直す）`);
  const g = grades(plan), wrong = judge(m), human = (u) => /^人が決めた：\S/.test(g[u]?.why ?? '');
  for (const w of wrong) if (w.level === 2 && !human(w.u)) out.push(`${w.u} 止める線をこえた：${w.why}`);
  if (!full) return out;
  if (m.version.split('.').slice(0, 2).join('.') !== version.split('.').slice(0, 2).join('.')) out.push(`測ったのは ${m.version}、今は ${version}（測り直す）`);
  for (const u of Object.keys(U)) {
    const r = g[u]; if (!r) { out.push(`${u} の行がない`); continue; }
    if (!/^[◎○△×]$/.test(r.g)) { out.push(`${u} の採点がない`); continue; }
    if (r.g === '×') out.push(`${u} が × のまま`);
    if (!r.seen || /測っていない|見ていない|未確認/.test(r.seen)) out.push(`${u} の「測った数・見た写真」がない`);
    if (r.g === '△' && !r.why) out.push(`${u} が △ なのに訳がない`);
    const w = wrong.find((x) => x.u === u); if (w && /[◎○]/.test(r.g)) out.push(`${u} に ${r.g} は付けられない：${w.why}`);
  }
  if (!/^- 初めて見る目の確かめ[^：\n]*：[ \t]*\S/m.test(partOf(plan))) out.push('「初めて見る目の確かめ」が空（しない時は「していない：理由」）');
  return out;
}
