// 画面の採点の数を測る（手順34）。tools/ops.mjs の操作を本物のマウスで押し、手数・近さ・ずれ・つまんだ時のとびを出す。
// node tools/ui.mjs [--write]（--write で docs/plan.md の「画面の採点」に書く。npm run ui は書く方）。止める線をこえたら終わりの番号が 1
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import * as SPEC from './ops.mjs';
import { judge, table, FROM, TO } from './ui-rules.mjs';
import { VERSION } from '../src/version.js';

const { OPS, STATE, DRAG, spots } = SPEC;
const server = await serve(), base = `http://localhost:${server.address().port}`;
const MEASURE = join(homedir(), '.claude/skills/game-ui/measure.js'); if (!existsSync(MEASURE)) throw new Error('game-ui の measure.js がない');
// ページの中の道具：場所を返す（見えていなければ null）。look＝見る物。横長の欄は、字のある所だけの場所にする。over＝その場所で一番上にあるのが別の物（かくれている）
const HELP = `window.__ui = (() => { const spots = ${spots ?? '() => ({})'}; const seen = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  return (q, look) => { if (q[0] === '@') { const s = spots()[q.slice(1)]; if (!s) return null; const top = document.elementFromPoint(s.x, s.y); return { x: s.x, y: s.y, w: s.w ?? 40, h: s.h ?? 40, over: !!top && top.tagName !== 'CANVAS' && top.closest('button,[data-act],[role=dialog]') ? top.outerHTML.slice(0, 60) : '' }; }
    const el = [...document.querySelectorAll(q)].find(seen); if (!el) return null; let r = el.getBoundingClientRect(); if (look && el.textContent.trim()) { const g = document.createRange(); g.selectNodeContents(el); const t = g.getBoundingClientRect(); if (t.width > 0 && t.height > 0) r = t; } const x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, over: top && (el.contains(top) || top.contains(el)) ? '' : (top?.outerHTML ?? '画面の外').slice(0, 60) }; }; })(); 1`;
const round = Math.round, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), nameOf = (q) => q.replace(/^@/, '').replaceAll('|', '｜');

async function page(conn, w, h) { // 入れ物を分けるので、保存がぶつからず、同時に測れる
  const { browserContextId } = await conn.send('Target.createBrowserContext'), { targetId } = await conn.send('Target.createTarget', { url: 'about:blank', browserContextId }), p = await attach(conn, targetId); let quick = null;
  await p.send('Page.enable'); await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const load = async (q) => { await p.send('Page.navigate', { url: `${base}/${q}` }); for (let i = 0; i < 400; i++) { await sleep(100); if (await p.evaluate('window.__ready === true && document.readyState === "complete"').catch(() => false)) return; } throw new Error(`開けない：${q}`); };
  p.open = async (scene) => {
    if (quick === null) { await load('?test'); quick = (await p.evaluate('typeof window.__go')) === 'function'; const have = (await p.evaluate('window.__scenes')).map((s) => s.name); for (const o of [...OPS, ...STATE, ...DRAG]) if (!have.includes(o.scene)) throw new Error(`場面がない：${o.scene}（${o.name}）`); }
    if (quick) await p.evaluate(`window.__go('${scene}'); 1`); else { await p.evaluate('localStorage.clear()'); await load(`?test=${scene}`); }
    await sleep(quick ? 500 : 200); await p.evaluate(HELP);
  };
  p.box = (q, look = false) => p.evaluate(`window.__ui(${JSON.stringify(q)}, ${look})`);
  p.mouse = (type, x, y, down = 0) => p.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !down ? 'none' : 'left', buttons: down, clickCount: 1 });
  p.press = async (a) => { await p.mouse('mouseMoved', a.x, a.y); await p.mouse('mousePressed', a.x, a.y, 1); await p.mouse('mouseReleased', a.x, a.y); };
  p.drag = async (a, b) => { await p.mouse('mouseMoved', a.x, a.y); await p.mouse('mousePressed', a.x, a.y, 1); for (let i = 1; i <= 8; i++) { await p.mouse('mouseMoved', a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8, 1); await sleep(16); } await p.mouse('mouseReleased', b.x, b.y); };
  return p;
}
async function op(p, o) {
  await p.open(o.scene); const at = o.steps.flatMap((s) => (typeof s === 'string' ? [s] : [s.from])), watch = [...new Set(at.filter((q) => q[0] !== '@'))]; const before = new Map(); let prev = null, hop = 0, target = 1e9, shift = 0, look = 0, lookAt = '';
  for (const [i, s] of o.steps.entries()) {
    const from = typeof s === 'string' ? s : s.from, a = await p.box(from); if (!a) return { name: o.name, times: o.times, error: `${nameOf(from)} が見つからない` }; if (a.over) return { name: o.name, times: o.times, error: `${nameOf(from)} が、ほかの物にかくれて押せない` };
    if (prev) hop += dist(prev, a); target = Math.min(target, a.w, a.h); for (const q of watch) { const b = await p.box(q); if (b && !before.has(q)) before.set(q, b); }
    let end = a; if (typeof s !== 'string') { end = await p.box(s.to); if (!end) return { name: o.name, times: o.times, error: `${nameOf(s.to)} が見つからない` }; }
    if (i === o.steps.length - 1) for (const q of o.look) { const b = await p.box(q, true); if (!b) { look = null; lookAt = nameOf(q); break; } const d = dist(end, b); if (d >= look) { look = d; lookAt = nameOf(q); } }
    if (typeof s === 'string') await p.press(a); else await p.drag(a, end); prev = end; await sleep(150);
    for (const [q, b] of before) { const c = await p.box(q); if (c) shift = Math.max(shift, Math.abs(c.x - b.x), Math.abs(c.y - b.y)); }
  }
  return { name: o.name, times: o.times, hands: o.steps.length, hop: round(hop), target: round(target), look: look === null ? null : round(look), lookAt, shift: round(shift) };
}
async function grab(p, d) { // 真ん中から少し外れた所をつまむ。真ん中へ吸い付く絵も、とびとして出る
  if (d.skip) return { name: d.name, skip: d.skip }; await p.open(d.scene); const item = d.item ?? d.from, a = await p.box(d.from), b = await p.box(d.to); if (!a || !b) return { name: d.name, error: `${nameOf(a ? d.to : d.from)} が見つからない` };
  const c0 = (await p.box(item)) ?? a, g = { x: a.x + a.w * 0.12, y: a.y - a.h * 0.12 }; await p.mouse('mouseMoved', g.x, g.y); await p.mouse('mousePressed', g.x, g.y, 1); for (const k of [4, 8, 12]) { await p.mouse('mouseMoved', g.x + k, g.y, 1); await sleep(30); } await sleep(80);
  const c1 = await p.box(item); if (!c1) { await p.mouse('mouseReleased', g.x, g.y); return { name: d.name, error: 'つまむと絵が消える' }; } if (dist(c0, c1) < 1) { await p.mouse('mouseReleased', g.x, g.y); return { name: d.name, error: 'つまんで 12px 動かしても、絵がついてこない' }; }
  const jump = Math.hypot(c1.x - c0.x - 12, c1.y - c0.y); for (let i = 1; i <= 8; i++) { await p.mouse('mouseMoved', g.x + ((b.x - g.x) * i) / 8, g.y + ((b.y - g.y) * i) / 8, 1); await sleep(16); } await sleep(120);
  const c2 = await p.box(item), carry = c2 ? Math.hypot(c2.x - b.x - (c0.x - g.x), c2.y - b.y - (c0.y - g.y)) : 999; await p.mouse('mouseReleased', b.x, b.y); return { name: d.name, jump: round(jump), carry: round(carry) };
}

const conn = await launch(); let m;
try {
  const big = async () => { const p = await page(conn, 1920, 1080), ops = [], states = [], drags = []; for (const o of OPS) ops.push(await op(p, o)); for (const s of STATE) { await p.open(s.scene); states.push({ name: s.name, seen: !!(await p.box(s.at)) }); } for (const d of DRAG) drags.push(await grab(p, d)); return { ops, states, drags }; };
  const small = async () => { const p = await page(conn, 1366, 657), js = readFileSync(MEASURE, 'utf8'); let n = 0; for (const s of new Set([...OPS, ...STATE].map((x) => x.scene))) { await p.open(s); const l = await p.evaluate(`(0, eval)(${JSON.stringify(js)}); uiMeasure.text().tooSmall.map((x) => x.text + ' ' + x.size.toFixed(1) + 'px')`); n += l.length; if (l.length) console.log(`・小さい字（${s}）：${l.join('、')}`); } return n; };
  const [a, n] = await Promise.all([big(), small()]); m = { version: VERSION, ...a, small: n };
} finally { await conn.close(); server.close(); }
console.log(table(m)); const wrong = judge(m); console.log(wrong.length ? `\n${wrong.map((w) => `${w.level === 2 ? '× 止める' : '△ ○は付けられない'} ${w.u}：${w.why}`).join('\n')}` : '\n○ 目安を外した所なし');
if (process.argv.includes('--write')) {
  const f = new URL('../docs/plan.md', import.meta.url); let s = readFileSync(f, 'utf8'); const i = s.indexOf(FROM), j = s.indexOf(TO); if (i < 0 || j < i) throw new Error('docs/plan.md に「画面の採点」の印がない'); s = `${s.slice(0, i + FROM.length)}\n${table(m)}\n${s.slice(j)}`;
  const ok = m.ops.filter((o) => !o.error), max = (k) => Math.max(0, ...ok.map((o) => o[k] ?? 9999)), far = ok.reduce((x, o) => ((o.look ?? 9999) > (x?.look ?? -1) ? o : x), null);
  const auto = { U2: `押した後のずれ 最大 ${max('shift')}px`, U3: `手数 最大 ${max('hands')}`, U4: `押す所どうし 最大 ${max('hop')}px・的 最小 ${Math.min(...ok.map((o) => o.target))}px`, U5: `見る所まで 最大 ${far?.look ?? '見えない'}px（${far?.name} → ${far?.lookAt}）`, U6: `押さずに見える ${m.states.filter((x) => x.seen).length}/${m.states.length}・小さい字 ${m.small}`, U7: `つまんだ時のとび 最大 ${Math.max(0, ...m.drags.map((d) => d.jump ?? 0))}px` };
  s = s.split('\n').map((l) => { const u = l.match(/^\| (U\d+) /)?.[1]; if (!auto[u]) return l; const c = l.split('|'), own = c[3].split('／').slice(1).join('／').trim(); c[3] = ` ${auto[u]}${own ? `／${own}` : ''} `; return c.join('|'); }).join('\n'); writeFileSync(f, s); console.log('docs/plan.md に書いた。残りの採点（◎○△×）と写真で見た所は自分で書く');
}
process.exitCode = wrong.some((w) => w.level === 2) ? 1 : 0;
