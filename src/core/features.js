// 仕組みの一覧と、「まだ使っていない」の知らせ。気付かれない仕組みは、ないのと同じ（手順24）。
// 使えるのに使わない手番が wait 回たまったら、nudge が知らせる文を1つ返す（1回使えば、もう出ない）。
// 遊んだ記録（tools/replay.mjs）も、この一覧で「使えたのに使わなかった物」を数える。手 a は core/game.js の配列。
import { WINDOWS, isOpen, readOf, unreadIn, winOf } from './game.js';

const placed = (t) => (a) => a[0] === 'put' && a[2] === t && a[3] !== null;
const carvedHere = (s, t, id) => WINDOWS.find((w) => w.id === s.at)?.pillar.some((g) => g['hfr'.indexOf(t)] === id);
export const FEATURES = [
  { id: 'put', name: '穴にはめる', can: (s) => s.read.length > 0, did: (a) => a[0] === 'put' && a[3] !== null, wait: 6, tell: '読めた字は、柱の穴にはめられる。右の窓の字を押して、光る穴を押そう' },
  { id: 'other', name: 'ほかの窓の字', can: (s) => !s.quiz && !unreadIn(s).length && s.read.length > 6, did: (a, s) => a[0] === 'put' && a[3] !== null && !carvedHere(s, a[2], a[3]), wait: 12, tell: 'ほかの窓で読んだ字も、この柱にはめられる' },
  { id: 'ring', name: 'かこみ', can: (s) => !s.quiz && readOf(s, 'r').length > 0, did: placed('r'), wait: 14, tell: 'かこみの字は、どの段の丸い穴にもはめられる' },
  { id: 'back', name: '前の窓へもどる', can: (s) => !s.quiz && WINDOWS.some((w) => w.id !== s.at && isOpen(s, w.id) && winOf(s, w.id).chants && winOf(s, w.id).done.some((d) => !d)), did: (a, s) => a[0] === 'go' && !!winOf(s, a[1]).chants, wait: 60, tell: '読めた字が増えたら、前の窓の願いもかなうかもしれない' },
];

// mem：{ 仕組み: 使えるのに使わなかった手番。1度使ったら -1 }。手番ごとに1回呼ぶ
export function watch(mem, before, input, list = FEATURES) {
  const out = { ...mem };
  for (const f of list) {
    if (out[f.id] === -1) continue;
    if (f.did(input, before)) out[f.id] = -1;
    else if (f.can(before)) out[f.id] = (out[f.id] ?? 0) + 1;
  }
  return out;
}
// 今知らせる文（なければ null）。一度に1つだけ、一番長く気付かれていない物
export function nudge(mem, s, list = FEATURES) {
  const l = list.filter((f) => (mem[f.id] ?? 0) >= f.wait && f.can(s)).sort((a, b) => mem[b.id] - mem[a.id]);
  return l[0] ?? null;
}
// 使えたのに、一度も使わなかった物
export const unused = (mem, list = FEATURES) => list.filter((f) => (mem[f.id] ?? 0) > 0);
