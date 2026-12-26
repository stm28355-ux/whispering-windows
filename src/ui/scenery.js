// 動かない絵：石の壁・大きな窓の硝子の風景・柱・右の窓・塔の外。1枚の canvas に、舞台の単位（1366×657）で描く。
import { LEAD } from './art.js';

const dice = (seed) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => { const p = hex(a), q = hex(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };

// ---- 場所（舞台の単位）。画面の部品（main.js）も、ここを見る ----
export const STAGE = { w: 1366, h: 657 };
export const WIN = { x: 14, y: 6, l: 18, r: 686, top: 14, spring: 122, rows: 130, bottom: 584 }; // 大きな窓（x・y は左上、ほかはその中の位置）
export const PILLAR = { x: 1102, y: 92, w: 252, h: 557, slabs: 113, room: 528 };
export const SHELF = { x: 724, y: 92, w: 364, h: 557 };
export const slabH = (n) => Math.min(104, PILLAR.room / n);
// 席の真ん中と大きさ
export function seatAt(sc, i) {
  const c = i % sc.w, r = Math.floor(i / sc.w), cw = 636 / sc.w, rh = (WIN.bottom - 10 - WIN.rows) / sc.h;
  return { x: WIN.l + 16 + cw * (c + 0.5), y: WIN.rows + rh * (r + 0.5), w: Math.min(cw - 12, rh * 0.98), h: rh - 12 };
}

// ---- 硝子のかけら ----
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
function shard(c, pts, col, R) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), g = c.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  const k = R() * 0.22; g.addColorStop(0, mix(col, '#ffffff', 0.12 + k)); g.addColorStop(0.55, col); g.addColorStop(1, mix(col, '#1c1440', 0.05 + k * 0.4));
  poly(c, pts); c.fillStyle = g; c.fill(); c.strokeStyle = LEAD; c.lineWidth = 1.5; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1;
}
const pickOf = (pal, R) => (typeof pal === 'function' ? pal : () => pal[Math.floor(R() * pal.length)]);
// ゆがんだ網の目
function mesh(c, [x0, y0, x1, y1], pal, R, cell = 62, tri = 0.6) {
  const pick = pickOf(pal, R), nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell), P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([x0 + i * cell + (R() - 0.5) * cell * 0.55, y0 + j * cell + (R() - 0.5) * cell * 0.55]);
  const at = (i, j) => P[j * (nx + 1) + i];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], m = q[0];
    if (R() < tri) { const a = R() < 0.5; shard(c, a ? [q[0], q[1], q[2]] : [q[0], q[1], q[3]], pick(m[0], m[1]), R); shard(c, a ? [q[0], q[2], q[3]] : [q[1], q[2], q[3]], pick(m[0], m[1]), R); } else shard(c, q, pick(m[0], m[1]), R);
  }
}
// 1点から広がる光のすじ
function rays(c, cx, cy, far, pal, R, n = 30, rings = 6, near = 30) {
  const pick = pickOf(pal, R), rad = [near]; for (let i = 1; i <= rings; i++) rad.push(near + (far - near) * (i / rings) ** 1.25);
  const A = Array.from({ length: n + 1 }, (_, i) => ((i + (R() - 0.5) * 0.5) / n) * Math.PI * 2); A[n] = A[0] + Math.PI * 2;
  const off = rad.map(() => Array.from({ length: n }, () => (R() - 0.5) * 0.5));
  const at = (i, k) => { const r = rad[k] + (k && k < rings ? off[k][i % n] * (rad[k + 1] - rad[k]) : 0); return [cx + Math.cos(A[i]) * r, cy + Math.sin(A[i]) * r]; };
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) shard(c, [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], pick(k / rings, i / n), R);
}
// 横へ流れる帯（海・雪・丘）
function bands(c, [x0, y0, x1, y1], pal, R, step = 30, wave = 10, len = 120) {
  const pick = pickOf(pal, R), n = Math.ceil((y1 - y0) / step), yy = (x, j) => y0 + j * step + Math.sin(x / 60 + j * 1.7) * wave;
  for (let j = 0; j < n; j++) for (let x = x0 - R() * len; x < x1;) { const w = len * (0.6 + R() * 0.8), pts = []; for (let k = 0; k <= 5; k++) pts.push([x + (w * k) / 5, yy(x + (w * k) / 5, j)]); for (let k = 5; k >= 0; k--) pts.push([x + (w * k) / 5, yy(x + (w * k) / 5, j + 1)]); shard(c, pts, pick(x, y0 + j * step), R); x += w; }
}
// 形の中だけを描いて、太い鉛の線で囲む
function part(c, path, fill, w = 3.4) { c.save(); c.beginPath(); path(c); c.clip(); fill(c); c.restore(); c.beginPath(); path(c); c.strokeStyle = LEAD; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); }
const hill = (y, amp, ph, len = 190) => (c) => { c.moveTo(-20, 660); for (let x = -20; x <= 730; x += 14) c.lineTo(x, y + Math.sin(x / len + ph) * amp + Math.sin(x / (len * 0.43) + ph * 2) * amp * 0.3); c.lineTo(730, 660); c.closePath(); };
const disc = (x, y, r) => (c) => { c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); };
const lines = (...pts) => (c) => { pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const ALLBOX = [0, 0, 704, 640];

// ---- 窓ごとの風景（704×640 の中） ----
const SCENES = {
  meadow: { deep: ['#3f6fb0', '#4b7fc2', '#345f9c'], pane: 'leaf', draw: (c, R) => {
    rays(c, 560, 190, 760, (k) => (k < 0.2 ? '#fff1b0' : k < 0.4 ? '#fbe7a0' : ['#bfe8ff', '#d5f0ff', '#a9ddfb', '#e6f7ff'][Math.floor(R() * 4)]), R, 30, 6, 40);
    part(c, disc(560, 190, 44), () => rays(c, 560, 190, 50, ['#ffd84f', '#ffc63c', '#ffe680'], R, 10, 2, 8));
    part(c, hill(345, 26, 0.4), () => mesh(c, [0, 300, 704, 640], ['#cdeb9a', '#b9e187', '#a7d879', '#dcf2ae'], R, 58));
    part(c, hill(425, 24, 2.2, 160), () => mesh(c, [0, 380, 704, 640], ['#86cc6d', '#74c164', '#9bd77b'], R, 62));
    part(c, hill(510, 18, 4, 210), () => bands(c, [0, 480, 704, 640], ['#4fae5e', '#43a058', '#63bb63', '#3a9252'], R, 34, 8));
    for (let i = 0; i < 16; i++) { const x = 20 + R() * 660, y = 440 + R() * 140; part(c, disc(x, y, 5 + R() * 4), () => { c.fillStyle = ['#ffe27a', '#ffb3c1', '#ffffff'][i % 3]; c.fillRect(x - 12, y - 12, 24, 24); }, 1.8); }
  } },
  snow: { deep: ['#5a5fae', '#6a70c2', '#4b4f97'], pane: 'hex', draw: (c, R) => {
    mesh(c, ALLBOX, (x, y) => (y < 240 ? ['#c9d3fb', '#d9e0ff', '#b9c7f6'] : ['#f0dcf2', '#e6d6f6', '#fbe7ee'])[Math.floor(R() * 3)], R, 66);
    for (const [x, y, w] of [[130, 210, 210], [560, 190, 240], [350, 150, 260]]) { part(c, lines([x - w, 520], [x, y], [x + w, 520]), () => mesh(c, [x - w, y, x + w, 520], ['#8fa6e8', '#a3b7f0', '#7b92dc', '#b6c6f6'], R, 60, 1)); part(c, lines([x, y], [x + w * 0.27, y + 98], [x + w * 0.1, y + 76], [x, y + 104], [x - w * 0.12, y + 74], [x - w * 0.27, y + 98]), () => mesh(c, [x - w, y, x + w, y + 120], ['#ffffff', '#f2f7ff'], R, 40)); }
    part(c, hill(440, 22, 1.2), () => bands(c, [0, 400, 704, 640], ['#ffffff', '#f1f6ff', '#e2ebfd', '#d3e0fa'], R, 36, 10, 150));
    for (const x of [40, 90, 640, 668]) part(c, lines([x - 26, 480], [x, 400], [x + 26, 480]), () => mesh(c, [x - 30, 390, x + 30, 490], ['#4f8f86', '#6aa79a', '#3f7c78'], R, 30, 1));
  } },
  harbor: { deep: ['#20729a', '#2b86ae', '#195f85'], pane: 'arch', draw: (c, R) => {
    rays(c, 470, 330, 720, (k) => (k < 0.25 ? '#fff0c0' : k < 0.5 ? ['#ffe0a8', '#ffd39a'][Math.floor(R() * 2)] : ['#ffc9a0', '#ffd9bc', '#fbe3cf', '#c9e8ea'][Math.floor(R() * 4)]), R, 32, 6, 36);
    part(c, disc(470, 330, 46), () => rays(c, 470, 330, 60, ['#ff9e57', '#ffb465', '#ffc97a'], R, 10, 2, 8));
    part(c, lines([60, 440], [76, 180], [122, 180], [138, 440]), () => bands(c, [40, 180, 160, 440], (x, y) => (Math.floor(y / 44) % 2 ? '#e9575e' : '#fff6ec'), R, 44, 0, 90));
    part(c, lines([66, 182], [70, 142], [128, 142], [132, 182]), () => mesh(c, [60, 140, 140, 190], ['#ffe27a', '#ffd257'], R, 26)); part(c, lines([62, 144], [99, 108], [136, 144]), () => mesh(c, [60, 100, 140, 150], ['#3f6aa8', '#33588f'], R, 30));
    part(c, hill(405, 8, 0.6, 60), () => bands(c, [0, 380, 704, 640], (x, y) => (y < 460 ? ['#5cc7d6', '#7fd6dc', '#49b9cf'] : y < 540 ? ['#2fa3c4', '#3fb1cd', '#2593b8'] : ['#1f7fae', '#2a8dba', '#186f9d'])[Math.floor(R() * 3)], R, 27, 7, 110));
  } },
  night: { deep: ['#2a2560', '#352e76', '#211d4e'], pane: 'gem', draw: (c, R) => {
    rays(c, 352, 250, 620, (k) => (k < 0.3 ? ['#6f7ad8', '#5f69c8'] : k < 0.6 ? ['#4a53ac', '#3f489c', '#5760b8'] : ['#2f3880', '#273070', '#3a4390'])[Math.floor(R() * 2)], R, 26, 7, 60);
    part(c, disc(352, 250, 66), () => rays(c, 352, 250, 70, ['#8b93ea', '#a0a7f4', '#7a83de'], R, 12, 2, 14));
    for (let i = 0; i < 22; i++) { const x = 30 + R() * 640, y = 130 + R() * 300, r = 3 + R() * 5; part(c, lines([x, y - r], [x + r * 0.3, y - r * 0.3], [x + r, y], [x + r * 0.3, y + r * 0.3], [x, y + r], [x - r * 0.3, y + r * 0.3], [x - r, y], [x - r * 0.3, y - r * 0.3]), () => { c.fillStyle = '#fff3b8'; c.fillRect(x - 9, y - 9, 18, 18); }, 1); }
    part(c, hill(500, 26, 1.1), () => mesh(c, [0, 460, 704, 640], ['#26406f', '#2f4d80', '#1f3661'], R, 54)); part(c, hill(550, 12, 3), () => mesh(c, [0, 520, 704, 640], ['#1b2f55', '#223a66'], R, 50));
    for (let i = 0; i < 9; i++) { const x = 40 + i * 76 + R() * 30, y = 548 + R() * 20; part(c, lines([x, y], [x, y + 16], [x + 12, y + 16], [x + 12, y]), () => { c.fillStyle = '#ffd76a'; c.fillRect(x, y, 14, 18); }, 1.6); }
  } },
  market: { deep: ['#a8475c', '#bb5468', '#953d52'], pane: 'round', draw: (c, R) => {
    mesh(c, ALLBOX, ['#ffeccb', '#ffe2b3', '#fff5e0', '#ffd9a4'], R, 64);
    [['#f2a184', '#e98f76'], ['#f6c583', '#efb771'], ['#9fcfc0', '#8cc2b3'], ['#e8a4b4', '#dc94a6'], ['#a9b8e6', '#98a8da']].forEach((p, i) => { const x = i * 142 - 6, y = 250 + (i % 2) * 46; part(c, lines([x, 640], [x, y], [x + 142, y], [x + 142, 640]), () => mesh(c, [x, y, x + 142, 640], p, R, 46, 0.2)); part(c, lines([x - 6, y], [x + 71, y - 66], [x + 148, y]), () => mesh(c, [x - 6, y - 70, x + 148, y], ['#d9604f', '#c94f45', '#e67360'], R, 34, 1)); });
    for (let k = 0; k < 9; k++) { const x = k * 80 - 8; part(c, (q) => { q.moveTo(x, 430); q.lineTo(x + 80, 430); q.lineTo(x + 80, 470); q.arc(x + 40, 470, 40, 0, Math.PI); q.closePath(); }, () => { shard(c, [[x, 425], [x + 80, 425], [x + 80, 515], [x, 515]], k % 2 ? '#fff7ea' : '#e8586a', R); }, 2.6); }
    part(c, lines([0, 540], [704, 540], [704, 640], [0, 640]), () => bands(c, [0, 540, 704, 640], ['#dcb793', '#cfa580', '#e6c7a6'], R, 24, 3, 60));
  } },
  forest: { deep: ['#1f6f5a', '#28826a', '#185d4b'], pane: 'oval', draw: (c, R) => {
    mesh(c, ALLBOX, (x, y) => (y < 330 ? ['#d9f5c9', '#c4edc0', '#eefbd5', '#b1e4bd'] : ['#9fd8a8', '#b3e2b0', '#8dcc9c'])[Math.floor(R() * 3)], R, 60);
    for (const [x, w] of [[70, 30], [245, 24], [470, 26], [640, 34]]) { part(c, lines([x - w, 640], [x - w * 0.55, 150], [x + w * 0.55, 150], [x + w, 640]), () => mesh(c, [x - w, 150, x + w, 640], ['#a9744d', '#8f5f40', '#bf8a5e'], R, 36, 0.8)); }
    for (const [x, y, r] of [[60, 190, 92], [240, 160, 74], [470, 170, 84], [646, 200, 96], [350, 130, 60]]) part(c, (q) => { for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2; q.lineTo(x + Math.cos(a) * r * (i % 2 ? 1 : 0.86), y + Math.sin(a) * r * 0.72 * (i % 2 ? 1 : 0.86)); } q.closePath(); }, () => rays(c, x, y, r + 10, ['#3f9f6c', '#52b277', '#33875c', '#6bc387'], R, 12, 3, 12));
    part(c, hill(520, 16, 0.4), () => mesh(c, [0, 490, 704, 640], ['#3f8d5a', '#4c9e64', '#357b50'], R, 46));
  } },
  clock: { deep: ['#8a4a6a', '#9c587a', '#783e5b'], pane: 'disc', draw: (c, R) => {
    mesh(c, ALLBOX, ['#f3bd9b', '#edab87', '#f9cfae', '#e79c7b'], R, 60);
    part(c, disc(352, 356, 246), () => rays(c, 352, 356, 250, ['#c98a4f', '#d99b5a', '#b97a45'], R, 24, 1, 200)); part(c, disc(352, 356, 212), () => rays(c, 352, 356, 220, ['#fff0cf', '#fde4b6', '#fff7e2', '#f8d9a4'], R, 24, 4, 26));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = 352 + Math.cos(a) * 229, y = 356 + Math.sin(a) * 229; part(c, disc(x, y, 9), () => { c.fillStyle = '#fff3c9'; c.fillRect(x - 12, y - 12, 24, 24); }, 2.4); }
    for (const [x, y, r, p] of [[44, 560, 74, ['#7d9fc4', '#6b8db4']], [664, 176, 66, ['#c08bb0', '#ae789f']], [660, 560, 56, ['#8fb59a', '#7ca588']]]) part(c, (q) => { for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2, k = Math.floor(i / 1) % 2 ? r : r * 0.82; q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } q.closePath(); }, () => rays(c, x, y, r + 8, p, R, 10, 2, 16));
  } },
  top: { deep: ['#8d4d92', '#a05ba6', '#7a3f80'], pane: 'arch', draw: (c, R) => {
    rays(c, 352, 600, 700, (k) => (k < 0.25 ? ['#fff3c4', '#ffe9a8'] : k < 0.5 ? ['#ffd9b0', '#ffcba8'] : k < 0.75 ? ['#ffb9b8', '#fbaac0'] : ['#d9b4ea', '#c6a9ea'])[Math.floor(R() * 2)], R, 34, 7, 60);
    for (const [x, y, r] of [[60, 440, 70], [180, 480, 60], [560, 450, 72], [670, 480, 60], [350, 510, 66]]) part(c, (q) => { q.arc(x, y, r, Math.PI, 0); q.arc(x + r, y + 10, r * 0.6, -Math.PI / 2, Math.PI / 2); q.lineTo(x - r, y + 10 + r * 0.6); q.arc(x - r, y + 10, r * 0.6, Math.PI / 2, Math.PI * 1.5); q.closePath(); }, () => mesh(c, [x - r * 2, y - r, x + r * 2, y + r], ['#ffffff', '#fff1f3', '#ffe3ea'], R, 44));
    part(c, hill(560, 8, 0), () => bands(c, [0, 530, 704, 640], ['#e8788e', '#d9637f', '#f08fa0'], R, 22, 3, 40));
  } },
  quiz: { deep: ['#4a4588', '#575198', '#3e3a76'], pane: 'round', draw: (c, R) => { mesh(c, ALLBOX, ['#e3e0f6', '#d5d2ef', '#efedfb', '#c8c9ea'], R, 64); } },
};
SCENES.free = { deep: ['#2f5f7a', '#3b7190', '#274f66'], pane: 'gem', draw: (c, R, seed) => { const h = [['#ffd6e8', '#ffe9c9', '#d8e6ff', '#e6d6ff'], ['#c9f0e2', '#e3f7c9', '#fff0c4', '#bfe6f5'], ['#ffd3b5', '#ffb8b0', '#ffe9b0', '#f3c3e2']][seed % 3]; rays(c, 100 + (seed * 137) % 500, 200 + (seed * 71) % 260, 820, h, R, 30, 7, 40); } };

// 席の硝子の形
const PANE = {
  leaf: (c, x, y, w, h) => { c.moveTo(x - w / 2, y + h / 2); c.lineTo(x - w / 2, y - h * 0.18); c.quadraticCurveTo(x - w / 2, y - h / 2, x - w * 0.1, y - h / 2); c.lineTo(x + w / 2, y - h / 2); c.lineTo(x + w / 2, y + h * 0.18); c.quadraticCurveTo(x + w / 2, y + h / 2, x + w * 0.1, y + h / 2); },
  hex: (c, x, y, w, h) => { const k = w * 0.2; [[-w / 2, 0], [-w / 2 + k, -h / 2], [w / 2 - k, -h / 2], [w / 2, 0], [w / 2 - k, h / 2], [-w / 2 + k, h / 2]].forEach(([a, b], i) => (i ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b))); },
  arch: (c, x, y, w, h) => { c.moveTo(x - w / 2, y + h / 2); c.lineTo(x - w / 2, y - h * 0.12); c.quadraticCurveTo(x - w / 2, y - h * 0.42, x, y - h / 2); c.quadraticCurveTo(x + w / 2, y - h * 0.42, x + w / 2, y - h * 0.12); c.lineTo(x + w / 2, y + h / 2); },
  gem: (c, x, y, w, h) => { const k = 0.26; [[-1, -1 + 2 * k], [-1 + 2 * k, -1], [1 - 2 * k, -1], [1, -1 + 2 * k], [1, 1 - 2 * k], [1 - 2 * k, 1], [-1 + 2 * k, 1], [-1, 1 - 2 * k]].forEach(([a, b], i) => (i ? c.lineTo(x + (a * w) / 2, y + (b * h) / 2) : c.moveTo(x + (a * w) / 2, y + (b * h) / 2))); },
  round: (c, x, y, w, h) => c.roundRect(x - w / 2, y - h / 2, w, h, 18), oval: (c, x, y, w, h) => c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2), disc: (c, x, y, w, h) => { const r = Math.min(w, h) / 2 + 3; c.ellipse(x, y, r, r, 0, 0, Math.PI * 2); },
};
const archPath = (c, l, r, top, spring, bottom) => { const m = (l + r) / 2; c.moveTo(l, bottom); c.lineTo(l, spring); c.bezierCurveTo(l, spring - (spring - top) * 0.55, l + (m - l) * 0.4, top + (spring - top) * 0.24, m, top); c.bezierCurveTo(r - (r - m) * 0.4, top + (spring - top) * 0.24, r, spring - (spring - top) * 0.55, r, spring); c.lineTo(r, bottom); c.closePath(); };

// ---- 石 ----
function wall(c, x0, y0, x1, y1, R) {
  c.fillStyle = '#cfc5d6'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0, j = 0; y < y1; y += 46, j++) for (let x = x0 - (j % 2 ? 46 : 0) - R() * 20; x < x1;) { const w = 74 + R() * 44; c.fillStyle = ['#efeaf2', '#e8e1ec', '#f4f0f5', '#e4dde8', '#eee6e6'][Math.floor(R() * 5)]; c.beginPath(); c.roundRect(x + 1.2, y + 1.2, w - 2.4, 43.6, 4); c.fill(); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + 5, y + 3); c.lineTo(x + w - 6, y + 3); c.stroke(); if (R() < 0.3) { c.fillStyle = '#d5cbdc80'; c.fillRect(x + 8 + R() * w * 0.5, y + 12 + R() * 18, 6 + R() * 12, 1.6); } x += w; }
}
const glow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + a); g.addColorStop(1, `${col}00`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
function frame(c, path) { c.save(); c.shadowColor = '#3a2f5a90'; c.shadowBlur = 14; c.shadowOffsetY = 4; c.beginPath(); path(c); c.strokeStyle = '#d7cedd'; c.lineWidth = 26; c.lineJoin = 'round'; c.stroke(); c.restore(); for (const [w, col] of [[22, '#f7f3f8'], [12, '#e2d9e7'], [7, '#8d80a6'], [4.5, LEAD]]) { c.beginPath(); path(c); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } }

// 大きな窓だけ（塔の外の小さな窓も、これを縮めて使う）
export function paintGlass(c, id, sc, seed = 1) {
  const S = SCENES[id] ?? SCENES.quiz, R = dice(seed + id.length * 97 + id.charCodeAt(0)), path = (q) => archPath(q, WIN.l, WIN.r, WIN.top, WIN.spring, WIN.bottom);
  c.save(); c.beginPath(); path(c); c.clip(); S.draw(c, R, seed);
  // 願いを置く、上の濃い硝子
  part(c, (q) => { q.rect(0, 0, 704, WIN.rows - 6); }, () => mesh(c, [0, 0, 704, WIN.rows], S.deep, R, 44, 0.8), 4);
  if (sc) {
    sc.seats.forEach((o, i) => {
      if (o === 0) return; const p = seatAt(sc, i), sh = (q) => { PANE[S.pane](q, p.x, p.y, p.w, p.h); q.closePath(); };
      c.save(); c.beginPath(); sh(c); c.clip(); const g = c.createLinearGradient(p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2); g.addColorStop(0, '#ffffffd8'); g.addColorStop(0.5, '#f4f8ffa8'); g.addColorStop(1, '#e8eeffc8'); c.fillStyle = g; c.fillRect(p.x - p.w, p.y - p.h, p.w * 2, p.h * 2);
      c.strokeStyle = '#ffffffc8'; c.lineWidth = 7; c.beginPath(); c.moveTo(p.x - p.w * 0.5, p.y - p.h * 0.1); c.lineTo(p.x - p.w * 0.12, p.y - p.h * 0.5); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(p.x - p.w * 0.5, p.y + p.h * 0.06); c.lineTo(p.x + p.w * 0.02, p.y - p.h * 0.5); c.stroke(); c.restore();
      c.beginPath(); sh(c); c.strokeStyle = LEAD; c.lineWidth = 4.5; c.stroke(); c.beginPath(); sh(c); c.strokeStyle = '#8c86b4'; c.lineWidth = 1.2; c.stroke();
    });
    for (let r = 1; r < sc.h; r++) { const y = WIN.rows + ((WIN.bottom - 10 - WIN.rows) / sc.h) * r; c.strokeStyle = LEAD; c.lineWidth = 6; c.beginPath(); c.moveTo(0, y); c.lineTo(704, y); c.stroke(); c.strokeStyle = '#77709c'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, y - 1.5); c.lineTo(704, y - 1.5); c.stroke(); }
  }
  const g = c.createLinearGradient(0, 0, 704, 640); g.addColorStop(0, '#ffffff40'); g.addColorStop(0.35, '#ffffff00'); g.addColorStop(0.55, '#ffffff26'); g.addColorStop(0.7, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 704, 640);
  c.restore();
}
const box = (c, W, H) => { c.fillStyle = '#e9e3ee'; c.fillRect(-W, -H, W * 3, H * 3); };

// 窓の前（遊ぶ所）
export function paintRoom(c, id, sc, seed, slabs, [x0, y0, x1, y1]) {
  const R = dice(5); box(c, x1, y1); wall(c, x0, y0, x1, y1, R);
  const [a, b] = (SCENES[id] ?? SCENES.quiz).deep; c.save(); c.globalCompositeOperation = 'multiply'; glow(c, 820, 560, 420, a, '30'); glow(c, 1080, 60, 380, b, '28'); glow(c, 200, 640, 300, '#ffb070', '30'); c.restore();
  c.save(); c.translate(WIN.x, WIN.y); paintGlass(c, id, sc, seed); frame(c, (q) => archPath(q, WIN.l, WIN.r, WIN.top, WIN.spring, WIN.bottom));
  // 窓台
  c.save(); c.shadowColor = '#3a2f5a80'; c.shadowBlur = 10; c.shadowOffsetY = 4; c.fillStyle = '#f3eef5'; c.beginPath(); c.roundRect(-2, 592, 708, 50, 6); c.fill(); c.restore(); c.fillStyle = '#d9d0df'; c.fillRect(0, 634, 704, 6); c.fillStyle = '#ffffff'; c.fillRect(2, 594, 700, 3); c.restore();
  // 柱
  const P = PILLAR, sh = slabH(slabs), end = P.slabs + sh * slabs; c.save(); c.shadowColor = '#3a2f5a90'; c.shadowBlur = 16; c.shadowOffsetX = 3; c.fillStyle = '#f0ebf2'; c.beginPath(); c.roundRect(P.x + 8, P.y + 14, P.w - 16, P.h, 4); c.fill(); c.restore();
  const g = c.createLinearGradient(P.x + 8, 0, P.x + P.w - 8, 0); g.addColorStop(0, '#d9d0e0'); g.addColorStop(0.2, '#fbf9fc'); g.addColorStop(0.7, '#eee8f1'); g.addColorStop(1, '#cdc3d6'); c.fillStyle = g; c.fillRect(P.x + 8, P.y + 14, P.w - 16, P.h);
  for (const [y, h, w] of [[P.y, 20, P.w]]) { c.fillStyle = '#f8f5f9'; c.beginPath(); c.roundRect(P.x, y, w, h, 7); c.fill(); c.strokeStyle = '#b9adc6'; c.lineWidth = 1.6; c.stroke(); for (let i = 0; i < 11; i++) { c.beginPath(); c.arc(P.x + 13 + i * 22, y + 10, 4, 0, 7); c.fillStyle = i % 2 ? '#e2d8ea' : '#cbbedb'; c.fill(); } }
  for (let y = end + 22; y < P.slabs + P.room - 8; y += 26) { c.strokeStyle = '#cfc4da'; c.lineWidth = 2; c.beginPath(); for (let x = P.x + 24; x < P.x + P.w - 30; x += 22) { c.moveTo(x, y); c.quadraticCurveTo(x + 11, y - 14, x + 22, y); } c.stroke(); }
  // 右の窓（読めた字がはまる）
  const S = SHELF, sp = (q) => archPath(q, S.x + 13, S.x + S.w - 13, S.y + 12, S.y + 42, S.y + S.h - 13); c.save(); c.beginPath(); sp(c); c.clip(); mesh(c, [S.x, S.y, S.x + S.w, S.y + S.h], ['#5a5696', '#66619f', '#4f4b88', '#6f6bab'], R, 52, 0.7); c.fillStyle = '#ffffff10'; c.fillRect(S.x, S.y, S.w, S.h); c.restore(); frame(c, sp);
}

// ---- 塔の外 ----
export const TOWER = [['meadow', 868, 566], ['snow', 798, 464], ['harbor', 938, 464], ['night', 800, 366], ['market', 936, 366], ['forest', 802, 268], ['clock', 934, 268], ['top', 868, 174]].map(([id, x, y]) => ({ id, x, y, w: 112, h: 96 }));
export function paintTower(c, info, [x0, y0, x1, y1]) {
  const R = dice(11), far = Math.max(1500, x1); box(c, x1, y1);
  const sky = (r) => (r < 210 ? ['#fff6cf', '#fff0b8'] : r < 400 ? ['#ffe6b4', '#ffdba6', '#ffeecb'] : r < 620 ? ['#ffcdb4', '#ffc0b2', '#ffd8c4'] : r < 880 ? ['#f6bfd2', '#ecb6dc', '#fbd0da'] : ['#cdbcf0', '#bcb8f2', '#d9c9f5'])[Math.floor(R() * 2)];
  rays(c, 330, 560, far, (k) => sky(560 + (far - 560) * k ** 1.25), R, 110, 9, 560); rays(c, 330, 560, 600, (k) => sky(50 + 550 * k ** 1.25), R, 46, 6, 50);
  part(c, disc(330, 560, 54), () => rays(c, 330, 560, 60, ['#ffd257', '#ffc244', '#ffe384'], R, 12, 2, 10));
  const cloud = (x, y, r, p) => part(c, (q) => { q.arc(x, y, r, Math.PI, 0); q.arc(x + r * 1.15, y + r * 0.35, r * 0.62, -Math.PI / 2, Math.PI / 2); q.lineTo(x - r, y + r * 0.97); q.arc(x - r * 1.05, y + r * 0.4, r * 0.57, Math.PI / 2, Math.PI * 1.5); q.closePath(); }, () => mesh(c, [x - r * 2, y - r, x + r * 2, y + r * 1.2], p, R, 34));
  cloud(1240, 250, 40, ['#ffffff', '#fff0f4', '#ffe6ee']); cloud(620, 330, 34, ['#fff8ec', '#ffffff', '#fff0e2']); cloud(1130, 470, 32, ['#ffffff', '#fdeef6']); cloud(80, 420, 30, ['#fff6e2', '#ffffff']);
  const far2 = (y, a, p) => (q) => { q.moveTo(x0 - 20, y1 + 20); for (let x = x0 - 20; x <= x1 + 20; x += 16) q.lineTo(x, y + Math.sin(x / 170 + p) * a + Math.sin(x / 61 + p) * a * 0.3); q.lineTo(x1 + 20, y1 + 20); q.closePath(); };
  part(c, far2(560, 20, 1), () => mesh(c, [x0, 520, x1, y1 + 40], ['#a9d7a0', '#98cc97', '#bde2a9', '#c9e8b4'], R, 56)); part(c, far2(604, 14, 3), () => mesh(c, [x0, 580, x1, y1 + 60], ['#5fb573', '#4ea567', '#74c47f'], R, 48));
  for (const [x, h, col] of [[1110, 36, '#f3b08f'], [1154, 46, '#f7d58f'], [1206, 34, '#c9b8ec'], [1250, 42, '#f29a94'], [560, 34, '#f7d58f'], [606, 42, '#f3b08f']]) { const y = 612; part(c, lines([x, y], [x, y - h], [x + 34, y - h], [x + 34, y]), () => shard(c, [[x, y - h], [x + 34, y - h], [x + 34, y], [x, y]], col, R), 2.4); part(c, lines([x - 4, y - h], [x + 17, y - h - 22], [x + 38, y - h]), () => shard(c, [[x - 6, y - h - 24], [x + 40, y - h - 24], [x + 40, y - h], [x - 6, y - h]], '#a84f63', R), 2.4); part(c, lines([x + 12, y - h + 10], [x + 22, y - h + 10], [x + 22, y - h + 22], [x + 12, y - h + 22]), () => { c.fillStyle = '#fff0a8'; c.fillRect(x, y - h, 40, 40); }, 1.4); }
  // 塔：下ほど太い。石を積む
  const T = [[868, 652, 178], [868, 514, 170], [868, 415, 162], [868, 317, 154], [868, 219, 146], [868, 122, 100]], sides = lines(...T.map(([x, y, w]) => [x - w, y]), ...[...T].reverse().map(([x, y, w]) => [x + w, y]));
  const top = lines([868 - 100, 124], [868 - 100, 116], [868 + 100, 116], [868 + 100, 124]);
  for (const q of [sides, top]) part(c, q, () => { wall(c, 660, 20, 1080, 700, R); const g = c.createLinearGradient(690, 0, 1050, 0); g.addColorStop(0, '#ffd9a050'); g.addColorStop(0.35, '#ffffff00'); g.addColorStop(1, '#6a4f9a66'); c.fillStyle = g; c.fillRect(660, 0, 420, 700); }, 5);
  for (const [, y, w] of T.slice(1, 5)) { c.fillStyle = '#fbf8fb'; c.strokeStyle = LEAD; c.lineWidth = 3; c.beginPath(); c.roundRect(868 - w - 12, y - 7, w * 2 + 24, 14, 5); c.fill(); c.stroke(); }
  c.fillStyle = '#fbf8fb'; c.beginPath(); c.roundRect(868 - 134, 112, 268, 16, 5); c.fill(); c.stroke();
  for (const t of TOWER) {
    const st = info[t.id], k = 0.138; c.save(); c.translate(t.x - 704 * k / 2, t.y - t.h / 2 - 2);
    c.scale(k, k * 0.93); if (st.open) paintGlass(c, t.id, null, 1); else { c.save(); c.beginPath(); archPath(c, WIN.l, WIN.r, WIN.top, WIN.spring, WIN.bottom); c.clip(); mesh(c, ALLBOX, ['#5b5484', '#665f92', '#504a76'], R, 130); c.restore(); }
    c.beginPath(); archPath(c, WIN.l, WIN.r, WIN.top, WIN.spring, WIN.bottom); c.strokeStyle = LEAD; c.lineWidth = 48; c.lineJoin = 'round'; c.stroke(); c.strokeStyle = st.all ? '#ffd95e' : '#f8f4f8'; c.lineWidth = 26; c.stroke(); c.restore();
  }
}
