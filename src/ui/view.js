// 小さな部品の HTML：証拠の小窓・字の硝子・願いの札。画面・手帳・遊び方が、同じ物を使う。
import { piece, pic } from './art.js';
import { glyph, shortOf, TINT } from './glyphs.js';
import { wishLines } from '../core/windows.js';
import { man } from './format.js';

// 絵を小さく描く。hits：当たった席を光らせ、ほかをうすくする。pre：前の字が当たった席に、青い玉を付ける
export function mini(sc, { hits = null, pre = null, cls = 'mini', cut = true } = {}) {
  const seats = sc.seats.map((o, i) => {
    if (o === 0) return ''; const x = (i % sc.w) * 100, y = Math.floor(i / sc.w) * 100, on = hits?.includes(i);
    const pane = `<rect x="${x + 4}" y="${y + 4}" width="92" height="92" rx="13" fill="${on ? '#ffe27a' : '#eef1ff'}" stroke="${on ? '#e08a1a' : '#b9b8d6'}" stroke-width="${on ? 6 : 2.5}"/>`;
    if (!o) return pane;
    const t = man(o.n), w = Math.max(34, 16 + t.length * 17);
    return `${pane}<g opacity="${hits && !on ? 0.42 : 1}"><g transform="translate(${x + 9} ${y + 5}) scale(.8)">${piece(o.k, o.c)}</g><g><rect x="${x + 99 - w}" y="${y + 62}" width="${w}" height="36" rx="17" fill="#fffdf4" stroke="#2a2038" stroke-width="3"/><text x="${x + 99 - w / 2}" y="${y + 90}" text-anchor="middle" font-family="Palatino Linotype, Palatino, serif" font-weight="700" font-size="29" fill="#2a2038">${t}</text></g></g>${pre?.includes(i) ? `<circle cx="${x + 15}" cy="${y + 15}" r="12" fill="#3f8ff0" stroke="#fff" stroke-width="4"/>` : ''}`;
  }).join('');
  return `<svg class="${cls}" viewBox="0 0 ${sc.w * 100} ${sc.h * 100}"${cut ? '' : ' preserveAspectRatio="none"'} aria-hidden="true">${seats}</svg>`;
}
const FEET_TINT = { double: 'ember', crowd: 'ember', lonely: 'ember', motley: 'ember', level: 'ember', gather: 'ember', white: 'white', red: 'red', gold: 'gold', rise: 'sea', sink: 'sea', split: 'sea', sheep: 'dusk', moth: 'dusk' };
export const tintOf = (key) => (key[0] === 'h' ? TINT[key.slice(2)] : key[0] === 'f' ? FEET_TINT[key.slice(2)] : 'rose');
export const label = (key) => shortOf(key);
export const g = (key) => `<span class="g">${glyph(key)}</span>`;
export const tile = (key) => `<span class="g tile" data-tint="${tintOf(key)}">${glyph(key)}</span>`;

// 願いの絵：文を読まなくても分かるように
const frameOf = (inner) => `<svg class="ic" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#fffaf0" stroke="#2a2038" stroke-width="5"/>${inner}</svg>`;
const small = (k, c, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${piece(k, c)}</g>`;
export function wishIcon(q) {
  const drop = { white: ['#fff', '#cfdaf5'], red: ['#fb8078', '#de3a52'], gold: ['#ffdc62', '#f5a92e'] }[q.c];
  return frameOf({
    light: () => `<g stroke="#2a2038" stroke-width="4" stroke-linejoin="round"><circle cx="50" cy="50" r="17" fill="#ffd257"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 26l5-12l-5-4l-5 4z" fill="#f8ae2e" stroke-width="3" transform="rotate(${a} 50 50)"/>`).join('')}</g>`,
    kind: () => small(q.k, q.k === 'star' ? 'gold' : q.k === 'dragon' ? 'red' : q.k === 'moth' ? 'blue' : 'white', 18, 17, 0.64),
    one: () => `${small('star', 'gold', 23, 14, 0.54)}<path d="M30 78h40" stroke="#2a2038" stroke-width="7" stroke-linecap="round"/>`,
    color: () => `<path d="M50 14Q24 44 24 60a26 24 0 0 0 52 0Q76 44 50 14z" fill="${drop?.[0]}" stroke="#2a2038" stroke-width="5"/><path d="M34 60a16 15 0 0 0 14 15" fill="none" stroke="${drop?.[1]}" stroke-width="6" stroke-linecap="round"/>`,
    full: () => `<rect x="24" y="24" width="52" height="52" fill="#ffd257" stroke="#2a2038" stroke-width="5"/><path d="M50 24v52M24 50h52" stroke="#2a2038" stroke-width="5"/>`,
    low: () => `${small('bell', 'gold', 30, 10, 0.4)}<path d="M22 58h56v18H22z" fill="none" stroke="#2a2038" stroke-width="5" stroke-dasharray="9 7"/>`,
    none: () => `${small('house', 'blue', 20, 18, 0.6)}<path d="M24 76L76 24" stroke="#de3a52" stroke-width="9" stroke-linecap="round"/>`,
    tally: () => `${small('star', q.c, 6, 12, 0.42)}${small('star', q.c, 50, 12, 0.42)}${small('star', q.c, 28, 46, 0.42)}`,
    even: () => `<g fill="#ffb870" stroke="#2a2038" stroke-width="4">${[24, 43, 62].map((x) => `<rect x="${x}" y="34" width="14" height="34"/>`).join('')}</g><path d="M20 26h60" stroke="#2a2038" stroke-width="6" stroke-linecap="round"/>`,
    last: () => small('bell', 'gold', 24, 20, 0.54) + '<path d="M16 50h8M76 50h8" stroke="#2a2038" stroke-width="0"/>',
    same: () => small(q.k, 'blue', 6, 26, 0.42) + small(q.k, 'gold', 50, 26, 0.42),
    sky: () => `<path d="M16 34h68" stroke="#2a2038" stroke-width="0"/>${small('cat', 'red', 10, 14, 0.4)}${small('owl', 'gold', 50, 14, 0.4)}<path d="M20 64h60M28 78h44" stroke="#8c86b4" stroke-width="6" stroke-linecap="round"/>`,
  }[q.t]?.() ?? '');
}
export const wishName = (q) => { const [a, b] = wishLines(q); return typeof b === 'number' ? `${a} ${man(b)}以上` : `${a}${b}`; };
export const wishText = (q) => { const [a, b] = wishLines(q); return `<b>${a}</b><strong class="${typeof b === 'number' ? 'num' : ''}">${typeof b === 'number' ? `${man(b)}<i>以上</i>` : b}</strong>`; };
export { pic };
