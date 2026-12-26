// canvas を、細かい画面でもぼけない大きさに合わせる。描く側は CSS の px のまま書ける。大きさは CSS で決める（canvas の width・height では決めない）。
// const pic = fitCanvas(document.querySelector('canvas'), (w, h) => draw());   // 大きさが変わるたびに呼ばれる
// pic.ctx・pic.w・pic.h。ドット絵は { dot: 2 }（1ドットを画面の 2px で描く。w・h はドットの数、にじまない）
export function fitCanvas(cv, onSize, { max = 2, dot = 0 } = {}) {
  const ctx = cv.getContext('2d'); const o = { ctx, w: 0, h: 0, k: 1 };
  const fit = () => {
    const [w, h] = [cv.clientWidth, cv.clientHeight]; if (!w || !h) return;
    const k = dot ? 1 / dot : Math.min(max, globalThis.devicePixelRatio || 1);
    const [W, H] = [Math.round(w * k), Math.round(h * k)];
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else if (o.w) return;
    o.k = k; o.w = dot ? W : w; o.h = dot ? H : h;
    if (dot) { cv.style.imageRendering = 'pixelated'; ctx.imageSmoothingEnabled = false; } else ctx.setTransform(k, 0, 0, k, 0, 0);
    onSize?.(o.w, o.h);
  };
  new ResizeObserver(fit).observe(cv); addEventListener('resize', fit); fit();
  return o;
}
