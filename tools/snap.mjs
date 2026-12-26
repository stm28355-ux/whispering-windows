// 1枚だけ・何枚かだけ、さっと撮る（全部を撮るのは shots.mjs）。何枚でも同時に撮る。エラーと、式の答えも出す。
// node tools/snap.mjs <出力.png かフォルダ> [--size 1366x657] [--dpr 1] [--wait 300] "名前=場面@@押す式@@待つミリ秒" …
// 例：node tools/snap.mjs <scratchpad>/a.png play
//     node tools/snap.mjs <scratchpad>/s --size 375x812 "前=play" "押した後=play@@document.querySelector('[data-act=help]').click()@@400"
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const [W, H] = opt('--size', '1366x657').split('x').map(Number);
const dpr = Number(opt('--dpr', 1)); const wait0 = opt('--wait', '300');
const [out, ...list] = args;
if (!out) { console.log('使い方：node tools/snap.mjs <出力.png かフォルダ> [--size 幅x高さ] [--dpr 1] [--wait ms] "名前=場面@@押す式@@待つms" …'); process.exit(1); }
const one = extname(out) === '.png';
mkdirSync(one ? dirname(out) : out, { recursive: true });
const shots = (list.length ? list : ['play']).map((t) => { const [head, js = '', ms = wait0] = t.split('@@'); const i = head.indexOf('='); return { name: i > 0 ? head.slice(0, i) : head, scene: head.slice(i + 1), js, ms: Number(ms) }; });
const server = await serve(); const { port } = server.address();
const conn = await launch();
try {
  await Promise.all(shots.map(async (q, n) => {
    const { browserContextId } = await conn.send('Target.createBrowserContext'); // 保存を分ける（同時に撮っても混ざらない）
    const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
    const p = await attach(conn, targetId);
    await p.send('Runtime.enable');
    const say = (m) => { console.log(`${q.name}：${m}`.slice(0, 900)); };
    conn.on((m) => {
      if (m.sessionId !== p.sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') { say(`× ${m.params.exceptionDetails.exception?.description ?? 'エラー'}`); process.exitCode = 1; }
      if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type)) say(m.params.args.map((a) => a.value ?? a.description).join(' '));
    });
    await p.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: W < 900 && H < 900 });
    await p.send('Page.navigate', { url: `http://localhost:${port}/?test=${encodeURIComponent(q.scene)}` });
    let ok = false;
    for (let i = 0; i < 400 && !ok; i++) { await sleep(75); ok = await p.evaluate('window.__ready === true').catch(() => false); }
    if (!ok) { say('× 開けない（window.__ready が true にならない）'); process.exitCode = 1; }
    if (q.js) { const r = await p.evaluate(q.js, { gesture: true }); if (r !== undefined && r !== null) say(typeof r === 'string' ? r : JSON.stringify(r)); }
    await sleep(q.ms);
    const file = one ? (n ? out.replace(/\.png$/, `-${q.name}.png`) : out) : join(out, `${q.name}.png`);
    writeFileSync(file, Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    console.log(`撮った：${file}`);
  }));
} finally { await conn.close(); server.close(); }
