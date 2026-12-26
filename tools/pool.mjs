// 重い測りを分けて、同時に回す（CPU の半分だけ使う）。測りは1分以内に終わらせる。
// 使い方（1つのファイルに、分けた仕事と、まとめる所を書く）：
//   import { par, worker } from './pool.mjs';
//   const job = ({ who, seeds }) => seeds.map((s) => playThrough(s, 100, who)); // 渡す物・返す物は、ただの値だけ（関数は渡せない）
//   if (!worker(job)) { const out = await par([{ who, seeds: [1, 2] }, …], import.meta.url, job); … }
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

export const cores = () => Math.max(2, Math.floor(availableParallelism() / 2));
// 働き手として呼ばれた時だけ true（まとめる所を走らせない）
export function worker(job) {
  if (isMainThread || workerData !== 'par') return false;
  parentPort.on('message', async (x) => { try { parentPort.postMessage({ ok: await job(x) }); } catch (e) { parentPort.postMessage({ ng: e.stack ?? String(e) }); } });
  return true;
}
// 仕事が1つだけなら、その場でする。返す並びは、渡した並びと同じ
export async function par(jobs, url, job, n = cores()) {
  if (jobs.length < 2) return Promise.all(jobs.map(job));
  const out = Array(jobs.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, () => new Promise((res, rej) => {
    const w = new Worker(new URL(url), { workerData: 'par' }); let k = -1;
    const next = () => { if (i >= jobs.length) { w.terminate(); res(); return; } k = i++; w.postMessage(jobs[k]); };
    w.on('message', (m) => { if (m.ng) { w.terminate(); i = jobs.length; rej(new Error(m.ng)); return; } out[k] = m.ok; next(); });
    w.on('error', rej); next();
  })));
  return out;
}
export const chunk = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
export const seedsOf = (n, from = 1) => Array.from({ length: n }, (_, i) => i + from);
