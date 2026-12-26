// 保存（ブラウザに自動）・設定・記録・書き出しと読み込み。?test のときは別の場所に保存する。
import { isSave } from '../core/game.js';
import { TEST } from './test.js';

const ID = 'whispering-windows';
const KEY = TEST ? `${ID}-test` : ID;
const SETTINGS = `${ID}-settings`;
const RECORDS = TEST ? `${ID}-test-records` : `${ID}-records`;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export function load() {
  const o = read(KEY, null);
  return isSave(o) ? o : null;
}
export const save = (s) => write(KEY, s);
export const wipe = () => localStorage.removeItem(KEY);

export const loadSettings = () => ({ volume: 0.5, bgm: 0.4, mute: false, ...read(SETTINGS, {}) });
export const saveSettings = (o) => write(SETTINGS, o);

// 記録：増えると嬉しい数だけ（回数・最大・時間）。割合やミスの数は入れない（手順7）。
// laps は区切り（試合・周・日など。core/game.js の segmentOf）ごとの時間。欄は最初に決める（後から足すと古い記録に残らない）
export function loadRecords() {
  return { counts: {}, max: {}, playSec: 0, laps: [], miss: {}, ...read(RECORDS, {}) }; // miss：使えるのに使っていない仕組み（core/features.js）。遊ぶ人には見せない
}
export const saveRecords = (r) => write(RECORDS, r);
export const addCount = (r, k, n = 1) => { r.counts[k] = (r.counts[k] ?? 0) + n; };
export const setMax = (r, k, v) => { r.max[k] = Math.max(r.max[k] ?? 0, v); };

export const exportText = (s) => JSON.stringify({ game: ID, ...s });
export function importText(text) {
  let o = null; try { o = JSON.parse(text); } catch { /* 下で断る */ }
  if (o?.game !== ID || !isSave(o)) throw new Error('このゲームの書き出しではありません');
  delete o.game;
  return o;
}
