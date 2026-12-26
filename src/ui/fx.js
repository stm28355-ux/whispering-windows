// 演出の動きだけ（飛ぶ・浮く・弾ける・ゆれる）。絵は持たない：形・色・字は、描く関数をゲームごとに渡す（同じ粒を使い回すと、同じ顔になる）。
// 15本のうち15本が、これを毎回書いていた。時間はミリ秒、場所は盤の単位。立体や HTML でも、場所の計算だけ使える。
//
// const fx = makeFx({ calm: settings.calm });            // calm：動きを減らす（ゆれなし・粒は半分）
// fx.add({ x, y, ms: 700, vy: -60, g: 200, draw: (ctx, p) => … });  // p = { x, y, k（0→1）, out（消え際 1→0）, t }
// fx.burst(12, (r, i) => ({ x, y, vx: (r() - 0.5) * 200, vy: -r() * 160, g: 400, ms: 500, draw }));
// fx.fly({ from, to, high: 60, ms: 500, draw, end: () => … });      // 弧をえがいて届く。着いたら end が1回だけ走る
// fx.shake(6);                                                       // だんだん収まる。毎フレーム const { x, y } = fx.offset()
// 毎フレーム：fx.step(dt); fx.draw(ctx);
export const easeOut = (k) => 1 - (1 - k) ** 3;
export const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);

export function makeFx({ max = 500, calm = false, seed = 1 } = {}) {
  let list = []; let power = 0; let clock = 0; let q = seed;
  const r = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }; // 絵だけの乱数（遊びの種とは分ける。混ぜると、同じ種でも結果が変わる）
  const add = (o) => { if (list.length >= max) list.shift()?.end?.(); list.push({ t: -(o.delay ?? 0), ms: 600, vx: 0, vy: 0, g: 0, ...o }); };
  return {
    add,
    burst(n, make) { const m = calm ? Math.ceil(n / 2) : n; for (let i = 0; i < m; i++) add(make(r, i, m)); },
    fly({ from, to, high = 0, ...o }) { add({ ...o, path: (k) => { const e = easeInOut(k); return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - Math.sin(k * Math.PI) * high }; } }); },
    shake(v) { if (!calm) power = Math.max(power, v); },
    offset: () => (power ? { x: Math.sin(clock * 0.09) * power, y: Math.cos(clock * 0.13) * power } : { x: 0, y: 0 }),
    step(dt) {
      clock += dt; power *= Math.exp(-dt / 90); if (power < 0.3) power = 0;
      const gone = [];
      list = list.filter((p) => { p.t += dt; if (p.t < p.ms) return true; gone.push(p); return false; });
      for (const p of gone) p.end?.(); // 消した後に呼ぶ（end の中で add しても消えない）
    },
    draw(ctx) {
      for (const p of list) {
        if (p.t < 0) continue;
        const k = p.t / p.ms; const s = p.t / 1000;
        const at = p.path ? p.path(k) : { x: p.x + p.vx * s, y: p.y + p.vy * s + (p.g * s * s) / 2 };
        p.draw?.(ctx, { ...at, k, out: Math.min(1, (1 - k) * 4), t: p.t });
      }
    },
    setCalm(v) { calm = v; if (v) power = 0; },
    clear() { list = []; power = 0; },
    get size() { return list.length; },
    get busy() { return list.length > 0 || power > 0; },
  };
}
// 機械の設定で「動きを減らす」になっているか（設定の始めの値に使う）
export const prefersCalm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
