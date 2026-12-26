// 窓とメニューを、矢印キーとコントローラーで動かす（十字・左の棒：選ぶ／A・Enter：押す／B・START：窓を閉じる／右の棒：長い窓を流す）。
// ボタンの場所から次を選ぶので、並べ方が変わっても直さなくてよい。Thimble Tug は 1.0.0 でコントローラーのメニューが動かず、直しを出した。
// 効かせるのは、開いている窓の中と、on() が返した所だけ（盤の矢印キーは取らない）：
//   startMenu({ on: () => (document.body.dataset.screen === 'title' ? document.getElementById('app') : null) });
// 遊んでいる間のコントローラーは pad() で読む：{ x, y, down(i), hit(i) }（なければ null）。窓で押したボタンは、離すまで遊びに効かない。
import { closeDialog, dialogOpen } from './dialog.js';
import { nextOf } from './near.js';

let on = () => null; let cur = null; let where = null; let since = 0; let dir = ''; let again = 0; let keys = false; let was = []; let held = new Set(); let usePad = false;
const scope = () => (dialogOpen() ? document.querySelector('.dlg') : on() ?? null);
const items = (s) => [...s.querySelectorAll('button, input, select, a[href], [data-act]')].filter((e) => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
const first = (l) => l.find((e) => e.dataset.main !== undefined) ?? l.find((e) => e.dataset.act !== 'close') ?? l[0];
function mark(e) {
  if (e && cur === e && e.dataset.pick === '') return;
  cur?.removeAttribute('data-pick'); cur = e ?? null; if (!e) return;
  e.dataset.pick = ''; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' });
}
export function moveMenu(dx, dy) {
  const s = scope(); if (!s) return;
  const l = items(s); if (l.includes(document.activeElement)) mark(document.activeElement);
  if (!l.includes(cur)) { mark(first(l)); return; }
  if (cur.type === 'range' && dx) { if (dx > 0) cur.stepUp(); else cur.stepDown(); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const j = nextOf(l.map((e) => e.getBoundingClientRect()), l.indexOf(cur), dx, dy);
  if (j >= 0) mark(l[j]); else if (dy) s.scrollBy({ top: dy * 160 });
}
const read = () => [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected) ?? null;
export function pad() {
  const g = read(); if (!g || scope()) return null;
  const b = (i) => !!g.buttons[i]?.pressed && !held.has(i);
  const s = (v = 0) => (Math.abs(v) < 0.2 ? 0 : v);
  return { x: b(14) ? -1 : b(15) ? 1 : s(g.axes[0]), y: b(12) ? -1 : b(13) ? 1 : s(g.axes[1]), down: b, hit: (i) => b(i) && !was[i] };
}
// 毎フレーム1回、pad() を読んだ後に呼ぶ
export function menuTick(ms) {
  const s = scope(); if (s !== where) { if (!s?.contains(cur)) mark(null); /* 窓が出てすぐ押したキーの選びは残す */ where = s; since = 0; dir = ''; keys = false; } since += ms;
  const g = read(); const now = g ? g.buttons.map((q) => q.pressed) : [];
  now.forEach((v, i) => { if (v && s) held.add(i); if (!v) held.delete(i); });
  if (now.some(Boolean) || (g && Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) > 0.5)) usePad = true;
  if (s && g) {
    const [ax = 0, ay = 0, , ry = 0] = g.axes; const hit = (i) => now[i] && !was[i];
    const d = now[12] || ay < -0.6 ? 'u' : now[13] || ay > 0.6 ? 'd' : now[14] || ax < -0.6 ? 'l' : now[15] || ax > 0.6 ? 'r' : '';
    const t = performance.now();
    if (d && (d !== dir || t >= again)) { again = t + (d !== dir ? 360 : 110); moveMenu(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); } dir = d;
    if (Math.abs(ry) > 0.25) s.scrollTop += ry * ms * 0.9;
    if (since > 350) { // 連打している間に窓が出ても、すぐ押さない・閉じない
      if (dialogOpen() && (hit(1) || hit(9))) closeDialog('pad');
      else if (hit(0)) { const l = items(s); (l.includes(cur) ? cur : first(l))?.click(); }
    }
  }
  if (s && scope() === s && (usePad || keys)) { const l = items(s); if (l.length && !l.includes(cur)) mark(first(l)); }
  was = now;
}
const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
export function startMenu({ on: fn } = {}) {
  if (fn) on = fn;
  addEventListener('keydown', (e) => {
    const a = ARROW[e.key]; if (!a || !scope() || /^(TEXTAREA|SELECT)$/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && !/range|checkbox|radio|button/.test(e.target.type))) return;
    e.preventDefault(); e.stopPropagation(); keys = true; moveMenu(...a);
  }, true);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && cur) { keys = false; usePad = false; mark(null); } });
}
