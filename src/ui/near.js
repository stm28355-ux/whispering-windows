// 画面の四角の並びから、押した向きに合う次の物を選ぶ（menu.js が使う。盤の上の物を矢印キーで選ぶ時にも使える）
const mid = (b) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
// 四角の並びから、向きに合う次の番号を選ぶ（なければ -1）。左右は同じ行だけ
export function nextOf(rects, i, dx, dy) {
  const a = rects[i]; const [ax, ay] = mid(a); let best = -1; let bv = Infinity;
  rects.forEach((b, j) => {
    if (j === i) return;
    const [bx, by] = mid(b); const ahead = dx ? (bx - ax) * dx : (by - ay) * dy; if (ahead < 6) return;
    const side = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
    if (dx && side > 0) return;
    const v = ahead + side * 2 + (dx ? Math.abs(by - ay) : Math.abs(bx - ax)) * 0.01; if (v < bv) { bv = v; best = j; }
  });
  return best;
}
