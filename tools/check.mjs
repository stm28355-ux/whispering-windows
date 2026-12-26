// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、始める道・閉じる道を押して通し、エラーがないかを見る。
// 始めの1分・はめる外す運ぶ・見なおす・ヒントだけで最後まで・終わり・おわりのない窓・消す、を全部押す。
// node tools/check.mjs（合わない所があれば終わりの番号が 1）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { read } from './replay.mjs';

const server = await serve();
const conn = await launch();
const errors = [];
const bad = [];
const ok = (name, v) => { console.log(`${v ? '○' : '×'} ${name}`); if (!v) bad.push(name); };
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' });
  const p = await attach(conn, targetId);
  await p.send('Runtime.enable');
  conn.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' '));
  });
  const open = async (q) => {
    await p.send('Page.navigate', { url: `http://localhost:${server.address().port}/${q}` });
    await sleep(100);
    for (let i = 0; i < 50 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
  };
  // 見えていない物・押せない物は、人には押せない。e.click() は隠れたボタンも押せてしまい、確かめが素通りする（Cuckoo Cipher 1.0.0）
  const click = (sel) => p.evaluate(`(() => { const e = document.querySelector('${sel}'); if (!e) throw new Error('押す物がない：${sel.replaceAll("'", '')}'); const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || e.disabled) throw new Error('見えていない・押せない物を押そうとした：${sel.replaceAll("'", '')}'); e.click(); })()`, { gesture: true });
  const has = (sel) => p.evaluate(`!!document.querySelector('${sel}')`);
  const saved = () => p.evaluate('JSON.parse(localStorage.getItem("whispering-windows-test") || "null")?.turns ?? 0');

  const st = (q) => p.evaluate(`JSON.stringify(${q})`).then((x) => (x === undefined ? null : JSON.parse(x)));
  const idle = async () => { for (let i = 0; i < 400 && (await p.evaluate('!!window.__ww.busy')); i++) { await p.evaluate("document.querySelector('[data-act=sing]:not(:disabled)')?.click()"); await sleep(12); } };
  const answer = async (right = true) => { // 問いに、画面の物を押して答える
    const q = await st('__ww.s.quiz.q');
    if (q.kind === 'point') { for (const i of right ? q.answer : q.answer.slice(1)) await click(`[data-act="pick:${i}"]`); await click('[data-act=decide]'); } else await click(`[data-act="opt:${right ? q.answer : (q.answer + 1) % q.options.length}"]`);
  };

  // ---- 始めの1分：案内の文の通りに押す ----
  await open('?test=start');
  ok('始めは、まきばの窓が光る', await has('.tw.go[data-act="win:meadow"]'));
  await click('.tw.go'); ok('窓を押すと、部屋に入る', (await st('__ww.ui.screen')) === 'room');
  ok('こうもりが、唱えようと言う', /唱えて/.test(await p.evaluate('document.querySelector("#bat .say").textContent')));
  await click('[data-act=sing]'); await sleep(250); ok('唱えている間は「とばす」になる', (await p.evaluate('document.querySelector("[data-act=sing]").textContent')) === 'とばす'); await idle();
  ok('唱え終わると、字が光る', await has('.carved.can'));
  await click('.carved.can'); ok('光る字を押すと、問いが出る', await has('#page:not([hidden])')); await answer(false);
  ok('まちがえると、正しい所を見せる', /おしい/.test(await p.evaluate('document.querySelector("#bat .say").textContent')) && (await st('__ww.s.read.length')) === 0);
  await click('[data-act=ok]'); await click('[data-act=sing]'); await idle(); await click('.carved.can'); await answer(true); ok('当てると、読めた字が増える', (await st('__ww.s.read.length')) === 1);
  await click('[data-act=ok]'); await sleep(60); const flew = await has('.ghost'); await sleep(700); ok('読めた字が飛んで、字の窓にはまる', flew && !(await has('.ghost')) && (await p.evaluate("document.querySelector('.pane.tile').style.visibility")) === '');
  await click('[data-act=help]'); ok('遊び方が開く', await has('.dlg'));
  await p.evaluate('document.querySelector(".dlg-back").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); ok('窓の外で閉じる', !(await has('.dlg')));
  await click('[data-act=settings]'); await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(100); ok('Esc で閉じる', !(await has('.dlg')));
  ok('窓を Esc で閉じても、塔へ追い出されない', (await st('__ww.ui.screen')) === 'room');
  const t0 = await saved(); await open('?test'); ok('読み込み直すと続きから', t0 > 0 && (await saved()) === t0 && (await st('__ww.s.read.length')) === 1);

  // ---- はめる・外す・入れかえる ----
  await open('?test=forest');
  await click('[data-act="pane:h:animal"]'); ok('字を押すと、あいた穴にはまる', (await st('__ww.s.win.forest.own[0].h')) === 'animal');
  await click('[data-slot="0:h"]'); ok('はめた字をもう一度押すと外れる', !(await st('__ww.s.win.forest.own[0].h')));
  await click('[data-act="pane:h:animal"]'); await p.evaluate(`document.querySelector('[data-slot="0:h"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`); ok('右クリックで外れる', !(await st('__ww.s.win.forest.own[0].h')));
  const at = (q) => st(`(() => { const r = document.querySelector('${q}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), mouse = (type, [x, y], b = 1) => p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1 });
  const carry = async (from, to) => { const a = await at(from), b = Array.isArray(to) ? to : await at(to); await mouse('mousePressed', a); for (let i = 1; i <= 6; i++) await mouse('mouseMoved', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); await mouse('mouseReleased', b, 0); await sleep(30); };
  await carry('[data-act="pane:f:double"]', '[data-slot="0:f"]'); ok('つまんで、穴へ運べる', (await st('__ww.s.win.forest.own[0].f')) === 'double');
  await carry('[data-slot="0:f"]', '[data-slot="3:f"]'); ok('柱の中でも運べる', (await st('__ww.s.win.forest.own[3].f')) === 'double' && !(await st('__ww.s.win.forest.own[0].f')));
  await carry('[data-slot="3:f"]', [300, 300]); ok('外へ運ぶと外れる', !(await st('__ww.s.win.forest.own[3].f')) && !(await has('.ghost')));

  // ---- 見なおす玉・塔へもどる ----
  await open('?test=play'); await click('[data-act="bead:1"]'); await sleep(200); await click('[data-act=sing]'); await sleep(200); ok('見なおす玉を押せる', (await st('__ww.ui.bead')) === 1 && !(await p.evaluate('__ww.busy')));
  await click('[data-act=sing]'); await sleep(100); await click('[data-act=tower]'); await sleep(900); ok('唱えている間も、塔へもどれる', (await st('__ww.ui.screen')) === 'tower' && !(await p.evaluate('__ww.busy')));

  // ---- 竜の見せ場は、途中で塔へ出ても出る。願いが全部灯った時の見せ場。後回しの印。こわれた読み込み ----
  await open('?test=top'); const wakeLine = (await import('../src/core/answers.js')).ANSWERS.top[1], P = (await import('../src/core/windows.js')).windowOf('top').pillar;
  await p.evaluate(`(() => { const w = ${JSON.stringify(wakeLine)}, P = ${JSON.stringify(P)}; window.__fill = w.flatMap((g, i) => g.flatMap((id, j) => (id && !P[i][j] ? [[i, 'hfr'[j], id]] : []))); })()`);
  for (const [i, t, id] of await st('__fill')) { await click(`[data-slot="${i}:${t}"]`); if (await has(`[data-act="pane:${t}:${id}"]`)) await click(`[data-act="pane:${t}:${id}"]`); }
  if (await st('__ww.s.win.top.own.length')) { await click('[data-act=sing]'); await sleep(300); const over = await st('__ww.s.over'); await click('[data-act=tower]'); for (let i = 0; i < 90 && (await st('__ww.ui.ending')) !== 2; i++) await sleep(100); ok('唱えている途中で塔へ出ても、竜の見せ場が出る', over && (await has('[data-act=endok]'))); }
  await open('?test=snow'); ok('今はかなわない願いに「あとで」の印', (await p.evaluate('document.querySelectorAll(".wish small em").length')) === 1);
  await open('?test=start'); await click('[data-act=settings]'); await p.evaluate('document.querySelector("[data-io]").value = JSON.stringify({ game: "whispering-windows", v: 2 })'); await click('[data-act=import]'); ok('こわれた文字列は読みこまない', (await has('.dlg')) && (await st('__ww.s.at')) === 'meadow');

  // ---- 確かめ2回目で見つかった事：彫られた字・ヒントの段・かこみの問い・見せ場の間の窓・途中で塔へ ----
  const say = () => p.evaluate('document.querySelector("#bat .say").textContent');
  await open('?test=full'); await click('.cell.stone'); ok('彫られた字を押すと、動かせないと言う', /動かせない/.test(await say()));
  await carry('.cell.stone', [300, 300]); ok('彫られた字を引っぱっても、動かせないと言う', /動かせない/.test(await say()) && !(await has('.ghost')));
  await click('[data-act="pane:f:white"]'); ok('穴が全部うまっていると、入れかえる字が光る', (await has('.cell.own.want')) && /入れかえる/.test(await say()));
  let went = 0, told = 0; for (const sc of ['play', 'free', 'full', 'top', 'harbor']) { await open('?test=' + sc); await p.evaluate("document.querySelector('[data-act=sing]').click()"); await idle(); const at0 = await st('__ww.s.at'); for (let k = 0; k < 4; k++) { await click('[data-act=hint]'); const h = await st('__ww.ui.hint'); if (!h?.id || !(await has(`[data-act="pane:${h.t}:${h.id}"]`))) break; told++; await click(`[data-act="pane:${h.t}:${h.id}"]`); if ((await st(`__ww.s.win['${at0}'].own[${h.i}]['${h.t}']`)) === h.id) went++; } }
  ok(`ヒントで光る字を押すと、言われた段にはまる（${went}/${told}）`, told > 3 && went === told);
  await open('?test=ring'); await click('[data-act=hint]'); ok('かこみの問いは、ヒントを押しても呪文の札が見える', (await p.evaluate('document.querySelectorAll("#ask .verse .tile").length')) === 4);
  await open('?test=almost'); await click('[data-act=sing]'); await sleep(200); await click('[data-act=tower]'); await sleep(900); ok('途中で塔へ出ても、灯った事を言う', /灯った|灯りがついた/.test(await say()));
  await open('?test=dawn'); await click('[data-act=sing]'); await sleep(200); await click('[data-act=tower]'); for (let i = 0; i < 60 && (await st('__ww.ui.ending')) !== 1; i++) await sleep(50);
  await p.evaluate("document.querySelector('[data-act^=\"win:\"]').click()"); ok('竜の見せ場の間は、窓に入らない', (await st('__ww.ui.screen')) === 'tower'); for (let i = 0; i < 120 && (await st('__ww.ui.ending')) !== 2; i++) await sleep(100); ok('窓を押しても、終わりの札が出る', await has('[data-act=endok]'));
  await open('?test=free'); await click('[data-act=hint]'); ok('おわりのない窓でも、唱える前からヒントが出る', /なら、|唱えれば/.test(await say()));

  // ---- ヒントだけを頼りに、始めから終わりまで ----
  await open('?test=start'); let step = 0, stuck = 0, last = '', hints = 0; const T0 = Date.now(), log = [];
  while (!(await st('__ww.s.over')) && step++ < 900 && Date.now() - T0 < 100000) {
    const v = await st(`(() => { const w = __ww, d = (q) => !!document.querySelector(q); return { tower: w.ui.screen === 'tower', quiz: !!w.s.quiz, ok: d('[data-act=ok]'), can: [...document.querySelectorAll('.carved.can')].find((e) => ${stuck > 14 ? '/読めそう|通り/' : '/読めそう/'}.test(e.textContent))?.dataset.act ?? null, hint: w.ui.hint, full: d('[data-act=sing]:not(:disabled):not([aria-disabled])'), chants: w.s.win[w.s.at]?.chants ?? 0, at: w.s.at, read: w.s.read.length, lights: document.querySelectorAll('.wish.lit').length, left: d('.wish:not(.lit)'), say: document.querySelector('#bat .say')?.textContent }; })()`);
    const mark = [v.at, v.read, v.lights].join(); if (mark === last) stuck++; else { stuck = 0; last = mark; }
    if (v.tower) { log.push(`${step}:${v.read}字`); if (stuck > 90) break; stuck = 0; await click('.tw.go'); continue; }
    if (v.quiz) { await answer(true); continue; } if (v.ok) { await click('[data-act=ok]'); continue; }
    if (v.can) { await click(`[data-act="${v.can}"]`); continue; }
    if (v.full && (!v.chants || v.hint?.sing)) { await click('[data-act=sing]'); await idle(); continue; }
    if (v.hint && !v.hint.sing) { const { i, t, id } = v.hint; if (id) { await click(`[data-slot="${i}:${t}"]`); await click(`[data-act="pane:${t}:${id}"]`); } else { await click(`[data-slot="${i}:${t}"]`); await p.evaluate(`(() => { const e = document.querySelector('[data-slot="${i}:${t}"]'); if (__ww.s.win[__ww.s.at].own[${i}].${t}) e.click(); })()`); } hints++; if (await p.evaluate('!!__ww.ui.hint')) await p.evaluate("document.body.click()"); await click('[data-act=hint]'); continue; }
    if (/あとまわし|むずかしそう|灯った|今は、はめる/.test(v.say) || stuck > 30) { log.push(`${v.at}「${v.say}」`); await click('[data-act=tower]'); if (!(await has('.tw.go'))) break; continue; }
    await click('[data-act=hint]'); hints++; await sleep(5);
  }
  ok(`ヒントだけで、竜が起きる（${step}手・ヒント ${hints}回・灯り ${await p.evaluate("Object.values(__ww.s.win).reduce((a, w) => a + w.done.filter(Boolean).length, 0)")}・${Math.round((Date.now() - T0) / 1000)}秒）`, await st('__ww.s.over')); if (bad.length) console.log(log.slice(0, 40).join(' / '), JSON.stringify(await st('({ at: __ww.s.at, busy: __ww.busy, over: __ww.s.over, ui: { screen: __ww.ui.screen, ending: __ww.ui.ending, say: __ww.ui.say }, go: document.querySelector(".tw.go")?.dataset.act, lights: Object.fromEntries(Object.entries(__ww.s.win).map(([k, w]) => [k, w.done.join("")])) })')), errors[0]);
  for (let i = 0; i < 90 && (await st('__ww.ui.ending')) !== 2; i++) await sleep(100);
  ok('終わりの札が出る', await has('[data-act=endok]')); await click('[data-act=endok]'); ok('おわりのない窓が開く', await has('[data-act=free]')); await click('[data-act=free]'); ok('おわりのない窓に入れる', (await st('__ww.s.at')) === 'free'); const z = await st('__ww.s.free.seed'); await click('[data-act=next]'); ok('次の窓へ進める', (await st('__ww.s.free.seed')) !== z);
  // 遊んだ回の記録が、画面と同じ終わりに組み立て直せる（runInput の呼び忘れを見つける）
  const runs = JSON.parse(await p.evaluate('localStorage.getItem("whispering-windows-test-runs") || "[]"'));
  ok(`遊んだ回を組み立て直せる（${runs.length} 回）`, runs.length > 1 && runs.every((x) => read(x).same));
  for (const x of runs) if (!read(x).same) console.log('  合わない回：', x.v, x.seed, !!x.from, x.in.length, JSON.stringify(x.in).slice(0, 300));
  await click('[data-act=settings]'); await click('[data-act=reset]'); ok('消すボタンは1回では効かない', (await saved()) > 0 && (await has('.dlg'))); await click('[data-act=reset]'); ok('2回目で消える', (await saved()) === 0 && !(await has('.dlg')) && (await st('__ww.s.read.length')) === 0);
  // 窓の中を、矢印キーとコントローラーで動かす
  const picked = () => p.evaluate('document.querySelector("[data-pick]")?.dataset.act ?? ""');
  const key = async (k) => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); };
  await click('[data-act=settings]');
  await key('ArrowDown'); const k1 = await picked(); await key('ArrowDown'); const k2 = await picked();
  ok(`矢印キーで窓の中を選べる（${k1} → ${k2}）`, k1 && k2 && k1 !== k2);
  await p.evaluate('window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; 1');
  const press = async (i) => { await p.evaluate(`__pad.buttons[${i}].pressed = true; 1`); await sleep(120); await p.evaluate(`__pad.buttons[${i}].pressed = false; 1`); await sleep(120); };
  await sleep(400); await press(13); const k3 = await picked();
  ok(`コントローラーで窓の中を選べる（${k2} → ${k3}）`, k3 && k3 !== k2);
  await press(1);
  ok('コントローラーの B で窓が閉じる', !(await has('.dlg')));
  ok(`エラー 0（${errors.length}）`, !errors.length);
  if (errors.length) console.log(errors.join('\n'));
} finally { await conn.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
