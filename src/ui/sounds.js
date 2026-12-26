// 音：硝子のコップと小さな鐘。1字ずつ、和音をのぼる。流れる音は、間の長い遠い鐘（窓ごとに調べが変わる）
import { bgmOut, makeTune, noise, setSounds, tone } from './audio.js';

const N = (n) => 261.63 * 2 ** (n / 12); // 0＝ド
const STEP = [0, 4, 7, 11, 12, 16, 19, 23, 24, 28, 31];
const glass = (f, at, dur = 0.9, vol = 0.2) => { tone(f, at, dur, { type: 'sine', vol }); tone(f * 2.76, at, dur * 0.35, { type: 'sine', vol: vol * 0.32 }); tone(f * 5.4, at, dur * 0.12, { type: 'sine', vol: vol * 0.16 }); };
setSounds({
  step: (n) => glass(N(STEP[Math.min(n, 10)] + 12), 0, 1.1, 0.22),
  hits: (n) => { for (let i = 0; i < Math.min(n, 7); i++) glass(N(STEP[(i + 2) % 11] + 24), i * 0.035, 0.4, 0.07); },
  miss: () => { tone(150, 0, 0.16, { type: 'sine', vol: 0.18, slide: 0.7 }); noise(0, 0.08, { f: 500, to: 260, vol: 0.05 }); },
  grow: (n) => { for (let i = 0; i < Math.min(2 + n, 8); i++) glass(N([0, 4, 7, 12, 16, 19, 24, 28][i] + 12), 0.03 + i * 0.05, 0.5, 0.09); },
  put: () => { noise(0, 0.05, { f: 3200, to: 1800, vol: 0.16 }); glass(N(19), 0.02, 0.5, 0.16); },
  off: () => { noise(0, 0.06, { f: 1500, to: 900, vol: 0.12 }); glass(N(7), 0.01, 0.3, 0.1); },
  tap: () => glass(N(24), 0, 0.18, 0.08),
  page: () => { noise(0, 0.22, { f: 900, to: 3200, vol: 0.4, q: 0.5 }); glass(N(16), 0.05, 0.4, 0.08); },
  read: () => { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => glass(N(n + 7), i * 0.07, 1.4, 0.17)); },
  wrong: () => { glass(N(3), 0, 0.5, 0.16); glass(N(-3), 0.16, 0.7, 0.16); },
  wish: () => { [12, 16, 19, 24, 28, 31].forEach((n, i) => glass(N(n), i * 0.09, 1.8, 0.2)); [0, 7, 12].forEach((n) => tone(N(n), 0.1, 1.6, { type: 'triangle', vol: 0.12 })); },
  open: () => { [0, 7, 12, 19].forEach((n, i) => glass(N(n + 5), i * 0.13, 1.6, 0.18)); },
  wake: () => { tone(58, 0, 2.2, { type: 'sawtooth', vol: 0.16, slide: 1.9 }); noise(0, 2, { f: 160, to: 900, vol: 0.2, q: 0.5 }); [0, 4, 7, 12, 16, 19, 24, 28, 31, 36].forEach((n, i) => glass(N(n), 1.2 + i * 0.13, 2.4, 0.18)); },
});
// 4小節うたって、4小節休む
const TUNES = { tower: [0, [0, 7, 12, 16, 14, 12, 7, 4]], meadow: [0, [4, 7, 12, 7, 9, 12, 16, 12]], snow: [-3, [0, 3, 7, 12, 15, 12, 10, 7]], harbor: [2, [0, 7, 9, 12, 14, 9, 7, 5]], night: [-5, [0, 7, 10, 15, 14, 10, 7, 3]], market: [5, [0, 4, 9, 7, 12, 9, 7, 4]], forest: [-2, [0, 5, 7, 12, 10, 7, 5, 3]], clock: [0, [0, 12, 0, 7, 0, 12, 4, 7]], top: [3, [0, 4, 7, 11, 12, 16, 19, 16]], free: [1, [0, 7, 12, 14, 16, 14, 12, 7]] };
let now = 'tower';
export const tuneFor = (id) => { now = TUNES[id] ? id : 'tower'; };
export const tune = makeTune({ beat: 0.46, play: (i, at, voice) => { const [k, l] = TUNES[now], b = i % 64; if (b >= 32 || !bgmOut()) return; const n = l[(b >> (b > 15 ? 0 : 1)) % 8]; if (b < 16 && b % 2) return; const f = N(n + k + 12); voice(f, at, 2.4, { type: 'sine', vol: 0.2 }); voice(f * 2.76, at, 0.5, { type: 'sine', vol: 0.03 }); if (b % 8 === 0) voice(N(l[0] + k - 12 + (b % 16 ? 7 : 0)), at, 3.6, { type: 'sine', vol: 0.18, attack: 0.05 }); } });
