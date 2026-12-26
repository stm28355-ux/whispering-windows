// 遊んだ回を、種と手の並びだけで残し、丸ごと組み立て直す（同じ種・同じ手なら、同じ結果になる）。
// 人の感想は、組み立て直すと「何を使わなかったか・どこで外したか」まで読める。後から足すと古い回が読めないので、始めから入れてある。
// 手は、心臓部にそのまま渡せる小さな値にする（'push'、[3, 'mirror'] など。押した座標や絵の名前は入れない）。
// 動きのあるゲームは、1コマごとの入力を小さい番号に直して渡す（同じ入力が続く間は、数だけ増える）。
export const newRun = ({ seed, v = '', opt = null, from = null }) => ({ v, seed, opt, from, in: [], end: null });

// 手を足す：[手, 続いた回数, 手, 続いた回数, …]
export function push(run, x) {
  const l = run.in;
  if (l.length && JSON.stringify(l[l.length - 2]) === JSON.stringify(x)) l[l.length - 1]++;
  else l.push(x, 1);
}
export function* inputs(run) { for (let i = 0; i < run.in.length; i += 2) for (let n = 0; n < run.in[i + 1]; n++) yield run.in[i]; }

// 途中から始めた回（読み込んだ保存など）は from から、ふつうは種から
export function rebuild(run, { start, step }, each) {
  let s = run.from ?? start(run.seed, run.opt);
  for (const x of inputs(run)) { const before = s; s = step(s, x); each?.(before, x, s); }
  return s;
}

// 終わりの形の印。画面で遊んだ形と、組み立て直した形が同じかを見る
export function digest(s) {
  const t = JSON.stringify(s); let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0;
  return h;
}
