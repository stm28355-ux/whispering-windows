// 画面の入口。心臓部（core）の関数を呼び、描く。押した時の処理と描く処理を分ける。
import * as G from '../core/game.js';
import { ANSWERS } from '../core/answers.js';
import { answerFor, probe } from '../core/solve.js';
import { FEET, HEADS, KINDS, COLORS, RINGS } from '../core/spell.js';
import { WISHES } from '../core/windows.js';
import { FEATURES, nudge, watch } from '../core/features.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, now, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax, exportText, importText } from './store.js';
import { wake, play, setAudio } from './audio.js';
import { tune, tuneFor } from './sounds.js';
import { openDialog, closeDialog, dialogOpen, setDialogFace } from './dialog.js';
import { openGlossary } from './glossary.js';
import { man, num, time } from './format.js';
import { startPlaylog, exportPlaylog, runStart, runResume, runInput, note } from './playlog.js';
import { menuTick, startMenu } from './menu.js';
import { makeFx, prefersCalm } from './fx.js';
import { ignoreNextClick, ignored } from './pointer.js';
import { BAT, DEFS, bigDragon, flyDragon, pic } from './art.js';
import { glyph } from './glyphs.js';
import { mini, g, tile, label, tintOf, wishIcon, wishName, wishText } from './view.js';
import { PILLAR, STAGE, TOWER, WIN, paintRoom, paintTower, seatAt, slabH } from './scenery.js';

const $ = (q) => document.querySelector(q);
document.body.insertAdjacentHTML('afterbegin', DEFS);
let rec = null, s = load(); if (s) runResume(s); else fresh();
rec = loadRecords(); if (!s.over) rec.woke = 0;
const settings = { speed: 1, calm: prefersCalm(), ...loadSettings() };
setAudio(settings);
let lapStart = now(), u = 1, off = { x: 0, y: 0 }, busy = 0, skip = false;
const clear = () => ({ focus: null, held: null, run: null, bead: -1, hint: null, say: null, look: null, pick: new Set(), result: null, fresh: null, ending: 0, away: false });
let ui = { screen: 'tower', ...clear() };
const news = []; // 開いたばかりの窓。塔に出た時に、光って開く
const fx = makeFx({ calm: settings.calm, max: 260 });

// ---- 舞台の大きさと、動かない絵 ----
let painted = '';
function fit() {
  u = Math.min(innerWidth / STAGE.w, innerHeight / STAGE.h); off = { x: (innerWidth - STAGE.w * u) / 2, y: (innerHeight - STAGE.h * u) / 2 };
  document.documentElement.style.setProperty('--u', `${u}px`); document.body.classList.toggle('small', u < 0.74); document.body.classList.toggle('tight', u < 0.9); document.body.classList.toggle('calm', !!settings.calm); painted = '';
}
function paint() {
  const W = G.windowAt(s), q = s.quiz?.q ?? ui.result?.q, tower = ui.screen === 'tower', info = Object.fromEntries(G.WINDOWS.map((w) => [w.id, { open: G.isOpen(s, w.id), all: G.winOf(s, w.id).done.every(Boolean) }]));
  const key = [u, innerWidth, innerHeight, tower ? JSON.stringify(info) : q ? `quiz${q.kind}${q.scene.w}` : `${s.at}${s.free?.seed ?? ''}`, tower || W.pillar.length].join('|'); if (key === painted) return; painted = key;
  const cv = $('#bg'), d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; const c = cv.getContext('2d'); c.setTransform(d * u, 0, 0, d * u, d * off.x, d * off.y);
  const bounds = [-off.x / u, -off.y / u, STAGE.w + off.x / u, STAGE.h + off.y / u];
  if (tower) paintTower(c, info, bounds); else if (q) paintRoom(c, 'quiz', q.kind === 'point' ? q.scene : null, 1, W.pillar.length, bounds); else paintRoom(c, s.at, W.scene, s.at === G.FREE ? s.free.seed : 1, W.pillar.length, bounds);
}

// ---- 窓の絵の中の物 ----
const kins = (n) => (n >= 1000 ? 3 : n >= 100 ? 2 : n >= 10 ? 1 : 0);
const inner = (o) => `<div class="in">${Array(kins(o.n)).fill(`<div class="kin">${pic(o.k, o.c)}</div>`).join('')}${pic(o.k, o.c)}</div>`;
let els = new Map(), shown = null;
const sizeOf = (sc) => Math.min(sc.w === 5 ? 104 : 116, 118);
function place(el, sc, i) { const p = seatAt(sc, i); el.style.setProperty('--x', p.x); el.style.setProperty('--y', p.y - 4); el.dataset.seat = i; }
function makeObj(sc, i, o) { const el = document.createElement('button'); el.className = 'obj sway'; el.style.setProperty('--s', sizeOf(sc)); el.style.setProperty('--d', `${-((i * 977) % 3600)}ms`); el.tabIndex = -1; el.innerHTML = `${inner(o)}<span class="n ${o.n >= 100 ? 'big' : ''}">${man(o.n)}</span>`; place(el, sc, i); el.o = o; $('#seats').append(el); return el; }
function dress(el, o) { if (el.o.k !== o.k || el.o.c !== o.c || kins(el.o.n) !== kins(o.n)) el.querySelector('.in').outerHTML = inner(o); if (el.o.n !== o.n) { const n = el.querySelector('.n'); n.textContent = man(o.n); n.classList.toggle('big', o.n >= 100); } el.o = o; }
// 絵をそのまま出す（動かさない）。hits は光らせる。dream：先に見る絵なので、変わった数は … にする
function showScene(sc, { hits = null, pre = null, ask = false, right = null, base = null } = {}) {
  $('#seats').innerHTML = ''; els = new Map(); shown = sc;
  sc.seats.forEach((o, i) => {
    if (!o) return; const el = makeObj(sc, i, o); els.set(i, el);
    if (hits) el.classList.add(hits.includes(i) ? 'hit' : 'dim'); if (pre?.includes(i)) el.classList.add('pre');
    if (ask) { el.classList.add('ask'); el.dataset.act = `pick:${i}`; el.tabIndex = 0; el.classList.toggle('sel', ui.pick.has(i)); }
    if (right) el.classList.add(right.includes(i) ? 'right' : 'dim');
    if (base && base.seats[i]?.n !== o.n) { const n = el.querySelector('.n'); n.textContent = '…'; n.classList.remove('big'); }
  });
}
const viewNow = () => {
  const r = ui.result, q = s.quiz?.q ?? r?.q;
  if (q) { if (q.kind === 'pick') { $('#seats').innerHTML = ''; els = new Map(); return; } showScene(q.scene, { ask: !r, pre: q.marks ? q.prev.hits : null, right: r ? q.answer : null }); return; }
  const W = G.windowAt(s);
  if (ui.run && ui.bead >= 0) { showScene(ui.bead ? ui.run.steps[ui.bead - 1].after : W.scene); return; }
  if (ui.focus) { const f = G.foresee(s, ui.focus.i); if (f) { showScene(f.scene, { hits: f.hits, base: W.scene }); return; } }
  showScene(W.scene);
};

// ---- 唱える：1字ずつ、柱から光がのびて、絵が変わる ----
let wakeUp = null;
const wait = (ms) => new Promise((ok) => { if (skip) { ok(); return; } const t = setTimeout(() => { wakeUp = null; ok(); }, ms / pace()); wakeUp = () => { clearTimeout(t); wakeUp = null; ok(); }; });
const pace = () => (settings.speed ?? 1) * (G.winOf(s).chants > 4 ? 1.5 : 1);
const slabMid = (i) => { const h = slabH(G.windowAt(s).pillar.length); return { x: PILLAR.x + 12, y: PILLAR.slabs + h * (i + 0.5) }; };
const seatMid = (sc, i) => { const p = seatAt(sc, i); return { x: WIN.x + p.x, y: WIN.y + p.y }; };
const HUE = ['#ffd95e', '#ff9d8e', '#8fd0ff', '#b5e874', '#d9b0ff', '#ffb870'];
function beam(from, to, col) { fx.add({ x: 0, y: 0, ms: 620 / pace(), draw: (c, p) => { const k = Math.min(1, p.k * 3.2), x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k; for (const [w, a] of [[15, 0.22], [7, 0.5], [2.6, 1]]) { c.globalAlpha = a * p.out; c.strokeStyle = w < 3 ? '#fffbe6' : col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(from.x, from.y); c.lineTo(x, y); c.stroke(); } c.globalAlpha = 1; } }); }
function shards(at, n = 9, col = null) { fx.burst(n, (r, i) => ({ x: at.x, y: at.y, vx: (r() - 0.5) * 330, vy: -60 - r() * 220, g: 620, ms: 620 + r() * 260, a: r() * 6, draw: (c, p) => { c.save(); c.translate(p.x, p.y); c.rotate(p.t / 130 + i); c.globalAlpha = p.out; c.fillStyle = col ?? HUE[i % 6]; c.strokeStyle = '#2a2038'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -8); c.lineTo(7, 5); c.lineTo(-6, 4); c.closePath(); c.fill(); c.stroke(); c.restore(); } })); }
async function playStep(st, n, { fast = false } = {}) {
  const col = HUE[st.slot % 6], from = slabMid(st.slot), slab = $(`[data-slab="${st.slot}"]`), key = G.lineOf(s)[st.slot];
  for (const e of document.querySelectorAll('.slab')) e.classList.toggle('on', e === slab);
  if (st.kind) slab.insertAdjacentHTML('beforeend', `<span class="tag">${st.kind === 'again' ? 'もう1回' : '終わりに もう1回'}</span>`);
  caption(st);
  if (!st.hits.length) { slab.classList.add('miss'); if (!slab.querySelector('.tag')) slab.insertAdjacentHTML('beforeend', '<span class="tag">だれにも当たらない</span>'); play('miss'); await wait(fast ? 500 : 620); return; }
  play('step', n); for (const i of st.hits) beam(from, seatMid(st.before, i), col);
  await wait(190); play('hits', st.hits.length); for (const i of st.hits) els.get(i)?.classList.add('hit');
  await wait(fast ? 520 : 430);
  // 変わる：物は、同じ物をたどって動かす
  const B = st.before.seats, A = st.after.seats, old = els, next = new Map(), used = new Set(); let grew = 0;
  A.forEach((o, j) => { if (!o) return; let i = B[j] === o ? j : B.findIndex((b, k) => b === o && !used.has(k)); if (i < 0 && B[j] && !A.includes(B[j])) i = j; if (i >= 0 && !used.has(i)) { used.add(i); next.set(j, old.get(i)); } });
  const born = []; A.forEach((o, j) => { if (o && !next.has(j)) born.push(j); });
  const to = A.findIndex((o, j) => o && B[j] && o.n !== B[j].n);
  for (const [i, el] of old) if (!used.has(i)) { place(el, st.after, to < 0 ? i : to); el.classList.add('gone'); setTimeout(() => el.remove(), 380); }
  for (const [j, el] of next) { const o = A[j], was = el.o; place(el, st.after, j); if (was.k !== o.k || was.c !== o.c || was.n !== o.n) { grew = Math.max(grew, o.n / was.n); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); shards(seatMid(st.after, j), was.k !== o.k || was.c !== o.c ? 7 : Math.min(12, 3 + Math.round(o.n / was.n)), null); dress(el, o); if (o.n !== was.n && G.isRead(s, `f:${key.f}`) && Number.isInteger(o.n / was.n)) floatText(seatMid(st.after, j), `×${o.n / was.n}`); } }
  for (const j of born) { const el = makeObj(st.after, j, A[j]); el.classList.add('new'); next.set(j, el); shards(seatMid(st.after, j), 5); }
  els = next; shown = st.after; if (grew > 1) play('grow', Math.min(6, grew));
  sum(st.after); await wait(fast ? 260 : 330); for (const el of els.values()) el.classList.remove('hit', 'pop', 'new'); await wait(90);
}
function floatText(at, text, ms = 720 / pace()) { fx.add({ x: at.x, y: at.y - 40, vy: -33000 / ms, ms, draw: (c, p) => { c.globalAlpha = p.out; c.font = '700 30px "Palatino Linotype", Palatino, serif'; c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = '#2a2038'; c.strokeText(text, p.x, p.y); c.fillStyle = '#ffe27a'; c.fillText(text, p.x, p.y); c.globalAlpha = 1; } }); }
const sum = (sc) => { const e = $('#sill .sum'); if (e) e.innerHTML = `<small>ぜんぶで</small><span class="num">${man(G.total(sc))}</span>`; };

async function sing() {
  if (drag) drop({}, true);
  if (busy) { skip = true; wakeUp?.(); return; }
  if (!G.canAct(s, ['chant'])) { ui.say = '「だれが」と「どうなる」が そろった段を、まず1つ作ろう'; play('miss'); render(); return; }
  const before = s, W = G.windowAt(s), res = G.chant(W.scene, G.lineOf(s)); busy = 1; skip = false; ui = { ...ui, focus: null, held: null, hint: null, say: null, look: null, run: null, bead: -1 }; render(); showScene(W.scene); doAct(['chant'], false); // 絵を、いつも始めの形にもどしてから読む
  let n = 0; for (const st of res.steps) { if (skip) break; await playStep(st, n++); }
  if (ui.screen !== 'room') { busy = 0; skip = false; fx.clear(); if (s.over && !rec.woke) ending(); else leftEarly(before, W); return; }
  busy = 0; skip = false; fx.clear(); ui.run = res; ui.bead = res.steps.length; after(before, res);
}
// 唱える途中で塔へ出た時も、灯った事と開いた窓を見せる
function leftEarly(before, W) {
  const l = s.last, t = TOWER.find((x) => x.id === W.id); news.push(...G.WINDOWS.filter((w) => G.isOpen(s, w.id) && !G.isOpen(before, w.id)).map((w) => w.id));
  if (l.fresh?.length) { ui.say = G.winOf(s, W.id).done.every(Boolean) ? `${W.name}が、ぜんぶ灯った！` : `${W.name}に、灯りがついた！`; play('wish'); }
  render(); if (l.fresh?.length && t) shards({ x: t.x, y: t.y }, 26); showNews();
}
function after(before, res) {
  const l = s.last, W = G.windowAt(s), opened = G.WINDOWS.filter((w) => G.isOpen(s, w.id) && !G.isOpen(before, w.id));
  if (l.fresh.length) { ui.lit = l.fresh; play('wish'); ui.say = opened.length ? `灯りがついた！「${opened.map((w) => w.name).join('」「')}」が開いた` : `${l.fresh.length > 1 ? `願いが ${l.fresh.length}つ` : '願いが'} かなった！${G.nextTask(s).do === 'read' ? ' つぎは、光る字を押して読んでみよう' : ' 灯りがついた'}`; if (opened.length) setTimeout(() => play('open'), 700); }
  else if (!res.steps.some((x) => x.hits.length)) ui.say = 'どの字も、だれにも当たらなかった';
  const all = l.fresh.length && G.winOf(s).done.every(Boolean); if (all) ui.say = `${W.name}が、ぜんぶ灯った！${opened.length ? `「${opened.map((w) => w.name).join('」「')}」も開いた` : ''}`;
  news.push(...opened.map((w) => w.id)); render();
  if (l.record && G.winOf(before).chants && !all) { floatText({ x: 452, y: 606 }, 'この窓の最大！', 1700); $('#sill .sum')?.classList.add('best'); }
  if (l.fresh.length) requestAnimationFrame(() => { for (const i of l.fresh) shards({ x: 170 + i * 199, y: 92 }, 22); if (all) allLit(W); });
  if (s.over && !rec.woke) { busy = 1; setTimeout(() => { busy = 0; ending(); }, settings.calm ? 400 : 1700); }
}
// 窓の願いが全部灯った時：光の筋がまわり、窓の中の皆がはねる
function allLit(W) {
  play('open'); const at = { x: 366, y: 355 }; [...els.values()].forEach((e, i) => { e.style.setProperty('--w', `${i * 70}ms`); e.classList.add('cheer'); });
  fx.add({ x: at.x, y: at.y, ms: 2400, draw: (c, p) => { c.save(); c.translate(at.x, at.y); c.rotate(p.k * 0.9); c.globalAlpha = 0.5 * Math.sin(Math.PI * p.k); for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.fillStyle = HUE[i % 6]; c.beginPath(); c.moveTo(0, 0); c.lineTo(520, -52); c.lineTo(520, 52); c.closePath(); c.fill(); } c.restore(); } });
  for (const [i, x] of [120, 290, 450, 610].entries()) setTimeout(() => shards({ x, y: 200 + (i % 2) * 180 }, 16), 160 * i);
  fx.add({ x: at.x, y: at.y, ms: 2400, draw: (c, p) => { const k = Math.min(1, p.k * 7), z = 0.4 + 0.6 * k + 0.12 * Math.sin(Math.PI * k); c.save(); c.translate(at.x, at.y); c.scale(z, z); c.globalAlpha = Math.min(1, p.out * 4); c.font = '700 62px "BIZ UDPMincho", "Yu Mincho", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = '#2a2038'; c.strokeText('ぜんぶ灯った！', 0, 0); c.fillStyle = '#ffe27a'; c.fillText('ぜんぶ灯った！', 0, 0); c.restore(); } });
}
async function replay(k) { // 窓台の玉：その段で起きた事を、もう一度見る
  if (busy || !ui.run) return; note('bead', k); const res = ui.run; ui.bead = k; ui.say = null; ui.focus = null;
  if (!k) { render(); return; }
  busy = 1; skip = false; const st = res.steps[k - 1]; showScene(st.before); await playStep(st, k - 1, { fast: true }); busy = 0; skip = false; ui.bead = k; render();
}

// ---- 押した時 ----
function fresh(seed = Date.now() % 100000) { s = G.newGame(seed); if (rec) rec.woke = 0; runStart(seed, s); }
function persist() { save(s); saveRecords(rec); }
function doAct(a, draw = true) {
  const before = s; s = G.act(s, a); if (s === before) return false;
  runInput(a, s); rec.miss = watch(rec.miss, before, a);
  if (a[0] === 'chant') { addCount(rec, 'chant'); setMax(rec, 'total', s.last.total); }
  if (a[0] === 'answer' && s.last.ok) addCount(rec, 'read');
  if (G.segmentOf(s) !== G.segmentOf(before)) { rec.laps.push(Math.round((now() - lapStart) / 1000)); lapStart = now(); }
  persist(); if (draw) render(); return true;
}
const put = (i, t, id) => {
  const was = G.winOf(s).own[i][t]; if (!doAct(['put', i, t, id], false)) return;
  play(id === null ? 'off' : 'put'); ui = { ...ui, held: null, run: null, bead: -1, say: null, look: document.body.classList.contains('small') && id !== null ? `${t}:${id}` : null, hint: null };
  ui.focus = id === null ? null : { i, t }; if (id !== null && !was) ui.next = true; render();
};
const stuck = (key) => `「${G.nameOf(key)}」。柱に彫られた字は、動かせない`;
const holesOf = (t) => G.windowAt(s).pillar.flatMap((p, i) => (G.isHole(s, i, t) ? [i] : []));
const read = (key) => { if (G.canQuiz(s, key)) { ui = { ...ui, ...clear() }; doAct(['quiz', key]); play('page'); } else { play('miss'); ui.say = s.cool.includes(key) ? 'もう一度唱えると、また読める' : G.evOf(s, key).length || G.winOf(s).chants ? 'まだ手がかりがない。この字が、だれかに当たるようにしよう' : 'まず唱えて、何が起きるか見よう'; render(); } };
function pressSlot(i, t) {
  const p = G.windowAt(s).pillar[i], id = p['hfr'.indexOf(t)], own = G.winOf(s).own[i][t], held = ui.held; ui.say = null; ui.look = null;
  if (id) { if (!G.isRead(s, `${t}:${id}`)) { read(`${t}:${id}`); return; } ui = { ...ui, held: null, run: null, bead: -1, focus: { i, t } }; ui.say = stuck(`${t}:${id}`); play('tap'); render(); return; }
  if (held && held[0] === t) { put(i, t, held.slice(2)); return; }
  if (own && ui.focus?.i === i && ui.focus.t === t) { put(i, t, null); return; }
  ui = { ...ui, held: null, run: null, bead: -1, focus: { i, t } }; play('tap');
  if (own) ui.look = `${t}:${own}`; else ui.say = G.readOf(s, t).length ? `字の窓から、${{ h: '「だれが」', f: '「どうなる」', r: '「かこみ」' }[t]}の字を選ぼう` : 'ここにはまる字を、まだ読めていない';
  render();
}
function pressPane(key) {
  const t = key[0], id = key.slice(2), own = G.winOf(s).own, at = own.findIndex((x) => x[t] === id), f = ui.focus; ui.say = null; ui.look = null;
  if (ui.held === key) { ui.held = null; play('tap'); render(); return; }
  if (ui.hint?.t === t && ui.hint.id === id) { put(ui.hint.i, t, id); return; }
  if (f && f.t === t && G.isHole(s, f.i, t) && own[f.i][t] !== id) { put(f.i, t, id); return; }
  if (at >= 0) { ui = { ...ui, focus: { i: at, t }, run: null, bead: -1, look: key }; play('tap'); render(); return; }
  const empty = t === 'r' ? -1 : holesOf(t).find((i) => !own[i][t]) ?? -1; if (empty >= 0) { put(empty, t, id); return; }
  if (!holesOf(t).length) { ui.say = 'この柱に、はめる穴がない'; play('miss'); render(); return; }
  ui.held = key; ui.focus = null; play('tap'); ui.say = t === 'r' ? 'どの段を、かこむ？ 丸い穴を押そう' : holesOf(t).some((i) => !own[i][t]) ? 'どの段にはめる？ 光る穴を押そう' : 'どの字と入れかえる？ 光る字を押そう'; render();
}
function decide() { const q = s.quiz.q; answer(q.kind === 'point' ? [...ui.pick].sort((a, b) => a - b) : [...ui.pick][0]); }
function answer(x) {
  const key = s.quiz.key, q = s.quiz.q, un = G.unreadIn(s).length, n = G.readingsOf(s, key); if (!doAct(['answer', x], false)) return; const ok = s.last.ok; ui.result = { key, q, ok, given: x, keen: ok && n > 1 ? n : 0 }; if (ui.result.keen) { addCount(rec, 'keen'); saveRecords(rec); } ui.pick = new Set(); play(ok ? 'read' : 'wrong'); render();
  if (ok) { shards({ x: 790, y: 160 }, ui.result.keen ? 60 : 26); clearTimeout(ui.t); ui.t = setTimeout(() => { if (ui.result?.key === key) closeResult(); }, ui.result.keen ? 2500 : un === 1 ? 2100 : 1700); }
}
function closeResult() {
  const r = ui.result; if (!r) return; clearTimeout(ui.t); const from = r.ok ? $('#page .head .tile')?.getBoundingClientRect() : null;
  ui = { ...ui, ...clear() }; ui.say = r.ok ? null : 'もう一度唱えると、また読める'; render(); if (from?.width) flyTile(r.key, from);
}
// 読めた字が、手帳から字の窓の自分の席へ飛んで、はまる
function flyTile(key, from) {
  const pane = $(`[data-act="pane:${key}"]`); if (!pane || settings.calm) return; const to = pane.getBoundingClientRect();
  const el = document.createElement('div'); el.className = 'ghost tile'; el.dataset.tint = tintOf(key); el.innerHTML = glyph(key); el.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;padding:${from.height * 0.12}px`; document.body.append(el); pane.style.visibility = 'hidden';
  const dx = to.left + to.width / 2 - from.left - from.width / 2, dy = to.top + to.height / 2 - from.top - from.height / 2, k = to.height / from.height;
  const land = () => { el.remove(); const n = $(`[data-act="pane:${key}"]`); if (!n) return; n.style.visibility = ''; n.classList.add('fresh'); const at = $('#stage').getBoundingClientRect(); shards({ x: (to.left + to.width / 2 - at.left) / u, y: (to.top + to.height / 2 - at.top) / u }, 10); play('put'); };
  el.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 60 * u}px) scale(${0.5 + k / 2}) rotate(-8deg)`, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(${k})` }], { duration: 460, easing: 'ease-in-out', fill: 'forwards' }); setTimeout(land, 470); // 終わりの合図は、隠れた画面だと来ない
}

// ---- こうもりのヒント：願いの答えの穴を、1つずつ教える ----
const partName = (k) => `「${G.nameOf(k)}」`;
// まだ読めない字を、だれかに当てる はめ方
function hintRead(W) {
  const have = { h: G.readOf(s, 'h'), f: G.readOf(s, 'f'), r: G.readOf(s, 'r') }, line = G.lineOf(s);
  const l = G.unreadIn(s).map((k) => ({ k, p: probe(W, line, k, G.evOf(s, k), have, s.read) })).filter((x) => x.p && (x.p.gain > 0 || !G.evOf(s, x.k).length || s.cool.includes(x.k))).sort((a, b) => a.p.moved - b.p.moved || a.p.left - b.p.left); if (!l.length) return false;
  const { p } = l[0];
  for (const [i, g] of p.line.entries()) for (const t of ['h', 'f', 'r']) if ((g[t] ?? null) !== (line[i][t] ?? null)) { const id = g[t]; ui.hint = { i, t, id }; ui.say = id ? `${i + 1}段目に ${partName(`${t}:${id}`)}を はめ${i < p.at ? '、先に絵を変えよう。' : 'て唱えよう。'}読めない字を見分けられるよ` : `${i + 1}段目の ${partName(`${t}:${line[i][t]}`)}を外して唱えよう`; render(); return true; }
  ui.hint = { sing: 1 }; ui.say = 'このまま唱えると、読めない字の手がかりが出るよ'; render(); return true;
}
// 今の字（と、この窓の字）では、かなう組み方が見つからない願い。札に「あとで」と出す
const reach = new Map();
function canReach(W, i) {
  const at = `${W.id}${i}|${s.read.length}`; if (reach.has(at)) return reach.get(at);
  const own = W.pillar.flatMap((g) => g.flatMap((x, j) => (x ? [`${'hfr'[j]}:${x}`] : []))), all = new Set([...s.read, ...own]), have = Object.fromEntries(['h', 'f', 'r'].map((t) => [t, [...all].filter((k) => k[0] === t).map((k) => k.slice(2))]));
  const A = ANSWERS[W.id]?.[i], ok = !A || A.every((x) => x.every((id, j) => !id || all.has(`${'hfr'[j]}:${id}`))) || !!answerFor(W, W.wishes[i], have, { tries: 24 }); reach.set(at, ok); return ok;
}
const later = {}; // 窓 → あとまわしにした時の、読めた字の数。字が増えるまで、塔では次におすすめしない
function hint() {
  note('hint', s.quiz ? 'quiz' : s.at); rec.miss.hint = -1; play('tap'); ui.hint = null; ui.look = null;
  if (ui.screen === 'tower') { ui.say = null; render(); return; }
  if (s.quiz) { const [t, id] = s.quiz.key.split(':'); ui.say = t === 'h' ? `これは「${HEADS[id].sort}」で決まる字だよ` : t === 'r' ? '当たった相手と、読まれた回数を見くらべて' : `これは「${{ double: '数', crowd: '数', lonely: '数', motley: '数', level: '数', gather: '数', white: '色', red: '色', gold: '色', sheep: 'すがた', moth: 'すがた' }[id] ?? '場所'}」が変わる字だよ`; render(); return; }
  const task = G.nextTask(s), W = G.windowAt(s), wi = G.winOf(s).done.findIndex((d) => !d);
  if (['chant', 'read'].includes(task.do) && !G.winOf(s).chants && G.unreadIn(s).length) { ui.say = null; render(); return; }
  const ready = G.unreadIn(s).filter((k) => G.canQuiz(s, k)), sure = ready.some((k) => G.readingsOf(s, k) <= 1); if (sure) { ui.say = '光っている字を押そう。もう読めるかもしれない'; render(); return; }
  if (G.unreadIn(s).length && hintRead(W)) return;
  if (ready.length) { ui.say = '光っている字を押そう。もう読めるかもしれない'; render(); return; }
  if (wi < 0) { ui.say = null; render(); return; }
  // まだの願いを上から順に見て、今の字でかなう物を教える。どれも無理なら、どこへ行けばよいかを言う
  const have = { h: G.readOf(s, 'h'), f: G.readOf(s, 'f'), r: G.readOf(s, 'r') }, line = G.lineOf(s), memo = `${W.id}${G.winOf(s).done.join('')}${s.read.length}${s.free?.seed ?? ''}`;
  const needOf = (i) => (ANSWERS[W.id]?.[i] ?? []).flatMap((x) => x.flatMap((id, j) => (id && !have['hfr'[j]].includes(id) ? [`${'hfr'[j]}:${id}`] : [])));
  if (ui.memoKey !== memo) {
    ui.memoKey = memo; ui.memo = null;
    for (const [i, d] of G.winOf(s).done.entries()) { if (d) continue; const A = ANSWERS[W.id]?.[i], goal = A && !needOf(i).length ? A.map(([h, f, r]) => ({ h, f, r })) : answerFor(W, W.wishes[i], have, { tries: 8, start: line }); if (goal) { ui.memo = { i, goal }; break; } }
  }
  const nameOf = (i) => `「${wishName(W.wishes[i])}」`;
  if (!ui.memo) {
    const need = needOf(wi), from = G.WINDOWS[Math.max(...need.map((k) => G.WINDOWS.findIndex((w) => w.pillar.some((x) => x['hfr'.indexOf(k[0])] === k.slice(2)))))]; later[W.id] = s.read.length;
    ui.say = from === W ? 'ほかの窓の字を読んでから、また来よう' : from ? `${nameOf(wi)}は、あとまわし。${from.name}の字を読んでから、また来よう` : `${nameOf(wi)}は、今の字だと むずかしそう`; ui.away = true; render(); return;
  }
  const { i: at, goal } = ui.memo, name = nameOf(at);
  for (let i = 0; i < line.length; i++) for (const t of ['h', 'f', 'r']) {
    if ((goal[i][t] ?? null) === (line[i][t] ?? null)) continue; const id = goal[i][t]; ui.hint = { i, t, id };
    ui.say = id ? `${name}なら、${i + 1}段目に ${partName(`${t}:${id}`)}` : `${name}なら、${i + 1}段目の ${partName(`${t}:${line[i][t]}`)}は 外そう`; render(); return;
  }
  ui.say = `${name}は、その並びで唱えればかなうよ`; ui.hint = { sing: 1 }; render();
}

// ---- 描く ----
function render() {
  if (ui.next) { ui.next = false; }
  document.body.dataset.screen = ui.screen === 'tower' ? 'tower' : s.quiz ? 'read' : 'room'; tuneFor(ui.screen === 'tower' ? 'tower' : s.at); paint();
  if (ui.screen === 'tower') renderTower(); else renderRoom();
  renderBat();
}
function renderRoom() {
  const W = G.windowAt(s), w = G.winOf(s), quizzing = s.quiz || ui.result, task = busy ? {} : G.nextTask(s), end = ui.run && ui.bead === ui.run.steps.length ? ui.run.scene : null;
  $('#name').textContent = quizzing ? '' : W.name; $('#sill').hidden = !!quizzing;
  $('#wishes').innerHTML = W.wishes.map((q, i) => {
    const Q = WISHES[q.t], lit = w.done[i], v = end && Q.now ? Q.now(end, q) : 0, k = Q.goal && end ? Math.min(1, v / Q.goal(q)) : 0;
    return `<div class="wish ${lit ? 'lit' : ''} ${ui.hint && !lit && ui.memo?.i === i ? 'now' : ''}" data-tip="wish:${i}"><div class="fill" style="--k:${k * 100}%"></div>${wishIcon(q)}<div>${wishText(q)}<small>${lit ? '灯った' : !canReach(W, i) ? '<em>あとで</em>' : end && Q.goal ? `いま ${man(v)}` : '&nbsp;'}</small></div></div>`;
  }).join('');
  if (!busy) viewNow();
  document.body.classList.toggle('singing', !!busy); renderSill(W, w, task, quizzing); renderPillar(W, w, task, quizzing); renderShelf(task); renderPage();
}
// 窓台：左は見なおす玉（唱えている間は、いま読んでいる段。はめる時は、当たる数）、まん中は合計、右は「唱える」
function renderSill(W, w, task, quizzing) {
  const at = ui.run && ui.bead > 0 ? ui.run.steps[ui.bead - 1].after : null, f = ui.focus && !ui.run ? G.foresee(s, ui.focus.i) : null, open = !quizzing && !busy;
  const left = f ? `<span class="cap"><b>${ui.focus.i + 1}段目</b>${f.hits.length ? `光る ${f.hits.length}つに当たる` : 'だれにも当たらない'}</span>` : ui.run ? `<span>見なおす</span><button class="bead ${ui.bead === 0 ? 'on' : ''}" data-act="bead:0">始め</button>${ui.run.steps.map((st, i) => `<button class="bead num ${ui.bead === i + 1 ? 'on' : ''}" data-act="bead:${i + 1}">${st.slot + 1}${st.kind ? '＋' : ''}</button>`).join('')}` : w.best ? `<span>この窓の最大 <span class="num">${man(w.best)}</span></span>` : '';
  $('#sill').innerHTML = `<div class="beads ${ui.run?.steps.length > 6 ? 'many' : ''}">${left}</div><div class="sum"></div><button class="jewel sing ${open && (task.do === 'chant' || ui.hint?.sing) ? 'nowglow' : ''}" data-act="sing" ${quizzing ? 'disabled' : ''} ${G.lineOf(s).some(G.full) ? '' : 'aria-disabled="true"'}>${busy ? 'とばす' : '唱える'}</button>`;
  sum(at ?? W.scene);
}
// いま読んでいる段を、窓のすぐ下に出す（柱と窓を見くらべなくてよいように）
function caption(st) {
  const e = $('#sill .beads'), l = G.lineOf(s)[st.slot], one = (t) => { const k = `${t}:${l[t]}`; return G.isRead(s, k) ? tile(k) : g(k); };
  if (e) e.innerHTML = `<span class="cap"><b>${st.slot + 1}段目</b>${one('h')}は${one('f')}${l.r ? one('r') : ''}${st.kind ? '<em>もう1回</em>' : ''}${st.hits.length ? '' : '<em>だれにも当たらない</em>'}</span>`;
}
function renderPillar(W, w, task, quizzing) {
  const h = slabH(W.pillar.length), rings = G.readOf(s, 'r').length > 0, H = ui.hint, open = !quizzing && !busy;
  const cell = (i, t) => {
    const j = 'hfr'.indexOf(t), id = W.pillar[i][j], key = `${t}:${id ?? w.own[i][t]}`, cls = `cell ${t === 'r' ? 'ring' : ''}`, focus = ui.focus?.i === i && ui.focus.t === t ? 'focus' : '', act = `data-slot="${i}:${t}" data-act="slot:${i}:${t}"`;
    if (id) {
      if (G.isRead(s, key)) return `<button class="${cls} stone" ${act} data-tip="part:${key}">${tile(key)}<span class="t">${label(key)}</span></button>`;
      const can = open && G.canQuiz(s, key), n = can ? G.readingsOf(s, key) : 0;
      return `<button class="${cls} carved ${can ? 'can' : ''} ${can && n <= 1 ? 'sure' : ''}" ${act}>${g(key)}<span class="t">${can ? (n <= 1 ? '読めそう！' : `あと${n}通り`) : s.cool.includes(key) ? 'また唱えよう' : '？'}</span></button>`;
    }
    if (w.own[i][t]) return `<button class="${cls} own ${focus} ${ui.held?.[0] === t ? 'want' : ''}" ${act} data-tip="part:${key}" data-piece="${key}" data-from="${i}">${tile(key)}<span class="t">${label(key)}</span>${focus && open ? '<span class="x">×</span>' : ''}</button>`;
    if (t === 'r' && !rings) return '<span></span>';
    const want = open && (ui.held?.[0] === t || (H?.i === i && H.t === t) || (task.do === 'put' && task.slot === i && t !== 'r' && !ui.focus && G.readOf(s, t).length));
    return `<button class="${cls} hole ${focus} ${want ? 'want' : ''}" ${act}><span class="g"></span><span class="t">${{ h: 'だれが', f: 'どうなる', r: '' }[t]}</span></button>`;
  };
  $('#pillar').style.setProperty('--h', h);
  $('#pillar').innerHTML = `${W.pillar.map((_, i) => `<div class="slab ${ui.focus?.i === i ? 'on' : ''}" data-slab="${i}" style="--h:${h}"><span class="no">${i + 1}</span>${cell(i, 'h')}<span class="wa">は</span>${cell(i, 'f')}${cell(i, 'r')}</div>`).join('')}`;
}
const ORDER = { h: Object.keys(HEADS), f: Object.keys(FEET), r: Object.keys(RINGS) };
function renderShelf(task) {
  const own = G.winOf(s).own, used = new Set(own.flatMap((x) => Object.entries(x).map(([t, id]) => `${t}:${id}`)));
  $('#shelf').innerHTML = `${[['h', 'だれが'], ['f', 'どうなる'], ['r', 'かこみ（読み方を変える）']].map(([t, n], k) => `<h3><span>${n}</span>${k ? '' : `<span>読めた字 <span class="num">${s.read.length}</span> / ${G.PARTS}</span>`}</h3><div class="panes">${ORDER[t].map((id) => { const key = `${t}:${id}`; return G.isRead(s, key) ? `<button class="pane tile ${used.has(key) ? 'used' : ''} ${ui.held === key ? 'held' : ''} ${ui.fresh === key ? 'fresh' : ''} ${ui.hint && ui.hint.id === id && ui.hint.t === t ? 'nowglow' : ''}" data-tint="${tintOf(key)}" data-act="pane:${key}" data-tip="part:${key}" data-piece="${key}"><span class="g">${glyph(key)}</span><span class="t">${label(key)}</span></button>` : '<span class="pane blank"></span>'; }).join('')}</div>`).join('')}${s.read.length ? '' : '<div class="empty">読めた字が<br>ここに はまっていく</div>'}`;
}
function evidence(key, l) {
  if (key[0] === 'h') return `<div class="evs h" data-n="${l.length}">${l.map((e) => `<div class="ev">${mini(e.scene, { hits: e.hits, pre: HEADS[key.slice(2)].sort === '順番' ? e.prev.hits : null })}</div>`).join('')}</div>`;
  if (key[0] === 'f') return `<div class="evs" data-n="${l.length}">${l.map((e) => `<div class="ev">${mini(e.scene, { hits: e.hits })}<span>▶</span>${mini(e.after)}</div>`).join('')}</div>`;
  return `<div class="evs" data-n="${l.length}">${l.map((e) => { const [, n, m] = (e.ring ?? '|1|0').split('|'); return `<div class="ev"><em>${e.g.h && G.isRead(s, `h:${e.g.h}`) ? label(`h:${e.g.h}`) : '？'}</em>${mini(e.scene, { hits: e.hits })}<span>${n > 1 ? `${n}回つづけて` : m > 0 ? '終わりに もう1回' : '1回だけ'}</span></div>`; }).join('')}</div>`;
}
const bit = (key) => `<span class="bit">${tile(key)}<span class="t">${label(key)}</span></span>`;
function renderPage() {
  const page = $('#page'), ask = $('#ask'), r = ui.result, quiz = s.quiz ?? r; page.hidden = ask.hidden = !quiz; if (!quiz) { page.innerHTML = ask.innerHTML = ''; return; }
  const { key, q } = quiz, t = key[0], l = G.evOf(s, key), n = G.readingsOf(s, key), order = q.marks;
  if (r) {
    page.innerHTML = r.ok ? `<div class="head">${tile(key)}<div>${r.keen ? `<p class="keen"><i>${r.keen}通りの中から</i>見抜いた！</p>` : '<p>読めた！</p>'}<div class="mean">${G.nameOf(key)}</div></div></div><h4>${{ h: 'だれが', f: 'どうなる', r: 'かこみ' }[t]}の字</h4><p>${{ h: '柱の穴にはめると、呪文の当たる相手を変えられる。', f: '柱の穴にはめると、起きる事を変えられる。', r: '丸い穴にはめると、その段の読み方が変わる。' }[t]}</p><div class="evs"><div class="ev big">${mini(q.scene, { hits: q.kind === 'point' ? q.answer : q.hits })}</div>${q.kind === 'pick' ? `<div class="ev big"><span>▶</span>${mini(q.options[q.answer])}</div>` : ''}</div><button class="shut" data-act="ok">もどる</button>`
      : `<div class="head">${g(key)}<div><b>ちがう読み方だった</b><p>${q.kind === 'point' ? '光っているのが、当たる物' : '光っているのが、正しい絵'}</p></div></div><h4>この絵も、手がかりに足した</h4>${evidence(key, l)}<p class="note">もう一度唱えると、また読める</p><button class="shut" data-act="ok">もどる</button>`;
  } else page.innerHTML = `<div class="head">${g(key)}<div><b>何と読む？</b><p>${n <= 1 ? '読み方は、もう1つだけ' : `まだ ${n}通りに読める`} <span class="left">${'<i></i>'.repeat(Math.min(n, 8))}</span></p></div></div><h4>${{ h: 'この字が当たった物', f: '光る物に、起きた事', r: 'この字がかこんだ段' }[t]}${order ? '（青い玉＝前の当たり）' : ''}</h4>${evidence(key, l)}<button class="shut" data-act="leave">あとで読む</button>`;
  if (q.kind === 'point') ask.innerHTML = `${r ? '' : `<button class="jewel ok" data-act="decide" ${ui.pick.size ? '' : 'disabled'}>決める</button><div class="line">当たる物を、ぜんぶ押す</div>`}`;
  else ask.innerHTML = `<div class="line">${r ? '' : 'こうなる絵を、ひとつ押す'}</div>${q.g ? `<div class="verse">${q.g.map((x, i) => `<div><b>${i + 1}</b>${bit(`h:${x.h}`)}<em>は</em>${bit(`f:${x.f}`)}${i ? '' : `<span class="bit un">${g(key)}</span>`}</div>`).join('')}</div>` : ''}<div class="from ${q.g ? 'side' : ''}">${mini(q.scene, { hits: q.g ? null : q.hits })}</div><div class="arrow">▼ こうなる</div><div class="opts">${q.options.map((o, i) => `<button class="opt ${r ? (i === q.answer ? 'right' : 'wrong') : ''}" data-act="opt:${i}" ${r ? 'disabled' : ''}>${mini(o)}</button>`).join('')}</div>`;
}
const LOOK = {
  part: (key) => { const t = key[0], id = key.slice(2), n = G.nameOf(key); return t === 'r' ? `かこみ：${n}` : t === 'h' ? `だれが：${n}` : `どうなる：${n}`; },
  seat: (i) => { const o = shown?.seats[i]; return o ? `${KINDS[o.k].name}　色は${COLORS[o.c]}、数は ${man(o.n)}` : null; },
  wish: (i) => { const w = G.windowAt(s), q = w.wishes[i]; return G.winOf(s).done[i] ? `かなった願い：${wishName(q)}` : !canReach(w, i) ? `「${wishName(q)}」は、上の窓の字を読んでから、また来よう` : `願い：唱え終わった絵が「${wishName(q)}」なら、灯りがつく`; },
};
const goTo = () => { const all = G.WINDOWS.filter((w) => G.isOpen(s, w.id)), rest = all.filter((w) => later[w.id] !== s.read.length), l = rest.some((w) => !G.winOf(s, w.id).done.every(Boolean) || G.unreadIn(s, w.id).length) ? rest : all, d = (w) => G.winOf(s, w.id); return l.find((w) => !d(w).chants) ?? l.find((w) => !d(w).done[0]) ?? l.find((w) => G.unreadIn(s, w.id).length) ?? [...l].reverse().find((w) => d(w).done.some((x) => !x)) ?? null; };
function batText() {
  if (ui.look) return LOOK.part(ui.look); if (ui.say) return ui.say; if (busy) return '……';
  if (ui.screen === 'tower') { const w = goTo(); return ui.ending ? 'おはよう、竜！' : !s.turns ? '光っている窓を押そう' : s.over && !w ? '塔の窓は、ぜんぶ灯った！' : w && G.winOf(s, w.id).chants && nudge(rec.miss, s)?.id === 'back' ? `${w.name}へ もどろう。読めた字が増えたから、かなう願いがあるかも` : w ? `次は、${w.name}を押そう` : '灯りを増やそう'; }
  const q = s.quiz?.q; if (q) return q.kind === 'point' ? `この絵なら、どれに当たる？ ぜんぶ押そう${q.marks ? '。青い玉は、前の字が当たった物' : ''}` : q.g ? 'この2段を唱えると、どうなる？ ひとつ選ぼう' : '光る物に当たると、どうなる？ ひとつ選ぼう';
  if (ui.result) return ui.result.ok ? '読めた！ 新しい字が、字の窓にはまるよ' : ui.result.q.kind === 'point' ? 'おしい！ 当たるのは、光っている物' : 'おしい！ 正しいのは、光っている絵';
  const t = nudge(rec.miss, s, FEATURES.filter((f) => f.id !== 'back')); if (t && !s.quiz && G.nextTask(s).do !== 'read') return t.tell;
  return s.at === G.FREE && !G.unreadIn(s).length ? '好きに組んで、一番大きな数をめざそう' : G.nextTask(s).text;
}
function renderBat() {
  const el = $('#bat'); if (!el.firstChild) el.innerHTML = `<div class="b"><svg viewBox="0 0 100 100" aria-hidden="true">${BAT}</svg><button class="hint" data-act="hint">ヒント</button></div><div class="say" role="status"></div>`;
  const e = el.querySelector('.say'); e.textContent = batText(); e.classList.toggle('look', !!ui.look); el.querySelector('.hint').hidden = ui.screen === 'tower' || !!ui.result;
  const w = ui.screen !== 'tower', done = w && !busy && !s.quiz && G.nextTask(s).do === 'map';
  $('#flags').innerHTML = `${w ? `<button class="flag ${done || ui.away || /開いた/.test(ui.say ?? '') ? 'nowglow' : ''}" data-act="tower">塔へ</button>` : ''}${w && s.at === G.FREE && !s.quiz && !ui.result ? `<button class="flag ${G.winOf(s).done.every(Boolean) ? 'nowglow' : ''}" data-act="next">次の窓</button>` : ''}<button class="flag" data-act="help">遊び方</button><button class="flag" data-act="settings">設定</button>`;
}
const GLASSY = [['#ff9d8e', '#f4566a', '#ffb870'], ['#ffe27a', '#ffb43c', '#ff9d6e'], ['#b8eba0', '#4fbf8a', '#7fd0e8'], ['#9fdcff', '#5a9bf0', '#b9a3f5'], ['#e3bcff', '#b07be8', '#ff9fc0']]; // 題名の字の硝子
function renderTower() {
  const to = goTo(), li = G.lights(s), over = s.over;
  $('#tower').innerHTML = `<div id="title"><svg viewBox="0 0 580 150" role="img" aria-label="ささやき窓"><defs>${GLASSY.map((l, i) => `<linearGradient id="tl${i}" x1="${i % 2}" y1="0" x2="${1 - (i % 2)}" y2="1">${l.map((c, k) => `<stop offset="${k * 0.34}" stop-color="${c}"/><stop offset="${k * 0.34 + 0.3}" stop-color="${c}"/>`).join('')}</linearGradient>`).join('')}</defs>${[...'ささやき窓'].map((c, i) => `<text x="${58 + i * 112}" y="${118 + (i % 2) * 5}" fill="url(#tl${i})">${c}</text>`).join('')}</svg><div class="en">Whispering Windows</div></div>
    ${ui.ending ? '' : `<div id="goal">${s.over ? 'おわりのない窓で、<br>もっと大きな数を作ろう' : '塔の窓の古い字を読みほどいて、<br>てっぺんで眠る竜を起こそう'}</div><div id="stats"><div>灯り <span class="num">${li}</span> / ${G.LIGHTS}</div><div>読めた字 <span class="num">${s.read.length}</span> / ${G.PARTS}</div>${rec.max.total ? `<div>一番大きな数 <span class="num">${man(rec.max.total)}</span></div>` : ''}${rec.counts.chant ? `<div>唱えた回数 <span class="num">${num(rec.counts.chant)}</span></div>` : ''}${rec.playSec > 60 ? `<div>遊んだ時間 ${time(rec.playSec)}</div>` : ''}</div>`}
    ${TOWER.map((t) => { const w = G.windowOf(t.id), open = G.isOpen(s, t.id), d = G.winOf(s, t.id).done; return `<button class="tw ${open ? '' : 'lock'} ${to?.id === t.id && !ui.ending ? 'go' : ''} ${news.includes(t.id) ? 'news' : ''}" style="--x:${t.x};--y:${t.y}" data-act="win:${t.id}" aria-label="${w.name}">${open ? `<span class="lamps">${d.map((x) => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span><span class="nm">${w.name}</span>` : `<span class="nm">灯り あと ${w.need - li}</span>`}</button>`; }).join('')}
    ${ui.ending === 1 && ui.up ? '' : `<div id="dragon" class="${ui.ending === 1 ? 'up' : ''}"><svg viewBox="0 0 335 140">${bigDragon(over)}</svg>${over ? '' : '<i>z</i><i>z</i>'}</div>`}
    ${over && !ui.ending ? `<button id="free" data-act="free"><span>おわりの<br>ない窓</span></button>` : ''}
    ${ui.ending ? `<div id="end">${ui.ending === 2 ? `<div class="card"><h2>竜が、起きた！</h2><p>読めた字は ${s.read.length}、唱えた回数は ${num(Object.values(s.win).reduce((a, w) => a + w.chants, 0))}。${li < G.LIGHTS ? `<br>塔の灯りは ${li} / ${G.LIGHTS}。まだ灯っていない窓が、待っている。` : '<br>塔の灯りは、ぜんぶともった。'}<br>「おわりのない窓」が開いた。字の並びも絵も、毎回変わる。</p><button class="jewel ok" data-act="endok">塔へもどる</button></div>` : ''}</div>` : ''}`;
}
// 塔に出た時、開いたばかりの窓が光って開く
function showNews() {
  if (!news.length || ui.screen !== 'tower' || ui.ending) return; const l = TOWER.filter((t) => news.includes(t.id)); play('open');
  l.forEach((t, i) => setTimeout(() => { if (ui.screen === 'tower') shards({ x: t.x, y: t.y }, 20); }, 180 + i * 160)); setTimeout(() => { news.length = 0; }, 900);
}
function ending() {
  ui = { ...ui, ...clear(), screen: 'tower', ending: 1 }; play('wake'); render();
  // 目をさます → 塔の窓が下から順に光る → 羽ばたいて、塔のまわりを2周する
  if (!settings.calm) [...TOWER].sort((a, b) => b.y - a.y).forEach((t, i) => setTimeout(() => { shards({ x: t.x, y: t.y }, 14); play('step', i); }, 200 + i * 130));
  setTimeout(takeOff, settings.calm ? 300 : 1500);
}
function takeOff() {
  if (ui.ending !== 1) return; ui.up = true; play('open'); render();
  const e = document.createElement('div'); e.id = 'fly'; e.innerHTML = `<svg viewBox="0 -30 400 280">${flyDragon()}</svg>`; $('#tower').append(e);
  const T = settings.calm ? 600 : 5200; let t = 0; ui.fly = (dt) => {
    t += dt; const k = Math.min(1, t / T), a = -Math.PI / 2 + k * Math.PI * 4, rx = 330 * Math.sin(k * Math.PI), ry = 210 * Math.sin(k * Math.PI), x = 868 + Math.cos(a) * rx - 150, y = 70 + ry + Math.sin(a) * ry - 90, f = -Math.sin(a) >= 0 ? -1 : 1;
    e.style.left = `${x * u}px`; e.style.top = `${y * u}px`; e.style.transform = `scale(${f * (Math.sin(a) > 0 ? 1.12 : 0.86)}, ${Math.sin(a) > 0 ? 1.12 : 0.86}) rotate(${Math.sin(t / 160) * 3}deg) translateY(${Math.sin(t / 170) * 7 * u}px)`; e.style.zIndex = Math.sin(a) > 0 ? 7 : 0;
    if (Math.random() < 0.5) shards({ x: x + 150, y: y + 120 }, 2);
    if (k >= 1) { ui.fly = null; ui.up = false; ui.ending = 2; rec.woke = 1; saveRecords(rec); play('open'); render(); }
  };
}

// ---- 押す ----
function enter(id) {
  if (!G.isOpen(s, id)) { play('miss'); const need = G.windowOf(id).need - G.lights(s); ui.say = `${G.windowOf(id).name}は、灯りが あと ${need} で開く`; render(); return; }
  play('open'); ui = { ...ui, ...clear(), screen: 'room' }; if (s.at !== id) doAct(['go', id], false); if (s.quiz) doAct(['leave'], false); render();
  $('#room').animate?.([{ opacity: 0.2, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: settings.calm ? 1 : 320, easing: 'ease-out' });
}
function onAct(a, el) {
  if (a === 'help') { openGlossary(); return; } if (a === 'settings') { openSettings(); return; }
  if (a === 'sing') { sing(); return; }
  if (a === 'tower') { if (busy) { skip = true; wakeUp?.(); } if (s.quiz) doAct(['leave'], false); ui = { ...ui, ...clear(), screen: 'tower' }; if (!busy) { play('tap'); render(); showNews(); } return; }
  if (busy) { skip = true; wakeUp?.(); return; }
  if (ui.ending === 1) return; // 竜の見せ場の間は、窓に入らない
  if (a.startsWith('win:')) enter(a.slice(4)); else if (a === 'free') enter(G.FREE); else if (a === 'endok') { ui = { ...ui, ...clear() }; render(); } else if (a === 'hint') hint();
  else if (a.startsWith('slot:')) { const [, i, t] = a.split(':'); if (s.quiz || ui.result) return; pressSlot(Number(i), t); } else if (a.startsWith('pane:')) { if (!s.quiz && !ui.result) pressPane(a.slice(5)); } else if (a.startsWith('bead:')) replay(Number(a.slice(5)));
  else if (a.startsWith('pick:')) { const i = Number(a.slice(5)); if (ui.pick.has(i)) ui.pick.delete(i); else ui.pick.add(i); play('tap'); el.classList.toggle('sel'); $('[data-act=decide]').disabled = !ui.pick.size; } else if (a === 'decide') decide(); else if (a.startsWith('opt:')) answer(Number(a.slice(4)));
  else if (a === 'leave') { ui = { ...ui, ...clear() }; play('page'); doAct(['leave']); } else if (a === 'ok') closeResult(); else if (a === 'next') { ui = { ...ui, ...clear() }; doAct(['next']); play('open'); }
}
document.addEventListener('click', (e) => {
  if (ignored()) return; const el = e.target.closest('[data-act]'); wake();
  if (!el) { if (busy) { skip = true; wakeUp?.(); } else if (!dialogOpen() && ui.screen === 'room' && !s.quiz && !ui.result && (ui.focus || ui.held || ui.say || ui.look)) { ui = { ...ui, focus: null, held: null, say: null, look: null }; render(); } return; }
  if (el.disabled || el.closest('.dlg')) return; onAct(el.dataset.act, el);
});
document.addEventListener('contextmenu', (e) => { const el = e.target.closest('.own'); if (!e.target.closest('#stage')) return; e.preventDefault(); if (el && !busy && !s.quiz && !ui.result) { const [i, t] = el.dataset.slot.split(':'); put(Number(i), t, null); } });
document.addEventListener('keydown', (e) => {
  if (dialogOpen() || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape') { if (ui.result) closeResult(); else if (s.quiz) onAct('leave'); else if (ui.held || ui.focus) { ui.held = ui.focus = ui.say = ui.look = null; render(); } else if (ui.screen === 'room' && !busy) onAct('tower'); }
  if (e.key === ' ' && ui.screen === 'room' && !s.quiz && !ui.result) { e.preventDefault(); wake(); sing(); }
});
// 乗せると、こうもりが意味を言う（押す所は動かさない）
const lookOf = (e) => { const t = e.target.closest?.('[data-tip], .obj'); if (!t) return null; if (t.dataset.seat !== undefined) return LOOK.seat(Number(t.dataset.seat)); const [k, ...v] = t.dataset.tip.split(':'); return LOOK[k](v.join(':')); };
let tip = null;
document.addEventListener('pointerover', (e) => { if (busy || drag?.on || ui.screen !== 'room') return; const t = lookOf(e); if (t === tip) return; tip = t; const el = $('#bat .say'); if (!el) return; el.textContent = t ?? batText(); el.classList.toggle('look', !!t || !!ui.look); });

// ---- つまんで運ぶ：字の窓の字・柱にはめた字 ----
let drag = null;
let stone = null; // 彫られた字を引っぱった時
addEventListener('pointermove', (e) => { if (!stone || Math.hypot(e.clientX - stone.x, e.clientY - stone.y) < 12) return; ui.say = stuck(stone.key); stone = null; play('miss'); render(); });
addEventListener('pointerup', () => { stone = null; });
document.addEventListener('pointerdown', (e) => { if (e.button || busy || s.quiz || ui.result) return; const st = e.target.closest('.stone'); if (st) { stone = { x: e.clientX, y: e.clientY, key: st.dataset.tip.slice(5) }; return; } const el = e.target.closest('[data-piece]'); if (!el) return; const r = (el.querySelector('.tile') ?? el).getBoundingClientRect(); drag = { key: el.dataset.piece, from: el.dataset.from ?? null, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, on: false, id: e.pointerId, touch: e.pointerType === 'touch' }; });
const spotOf = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]'); if (!el) return null; const [i, t] = el.dataset.slot.split(':'); return t === drag.key[0] && G.isHole(s, Number(i), t) ? { i: Number(i), t } : null; };
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (drag.touch ? 10 : 6)) return; drag.on = true; ui.held = drag.key; ui.focus = null; ui.run = null; ui.bead = -1; ui.say = '光る穴へ運ぼう'; render(); const gh = document.createElement('div'); gh.className = 'ghost tile'; gh.dataset.tint = tintOf(drag.key); gh.innerHTML = glyph(drag.key); gh.style.cssText = `width:${drag.w}px;height:${drag.h}px;padding:${drag.h * 0.12}px;cursor:grabbing`; document.body.append(gh); drag.el = gh; }
  drag.el.style.left = `${e.clientX - drag.dx}px`; drag.el.style.top = `${e.clientY - drag.dy}px`;
});
function drop(e, cancel) {
  const d = drag; if (!d || (e.pointerId !== undefined && e.pointerId !== d.id)) return; if (!d.on) { drag = null; return; }
  const to = cancel ? null : spotOf(e); drag = null; d.el.remove(); ignoreNextClick(); ui.held = null; ui.say = null;
  if (to && !(d.from !== null && Number(d.from) === to.i)) put(to.i, to.t, d.key.slice(2)); else if (!to && d.from !== null && !cancel) put(Number(d.from), d.key[0], null); else render();
}
addEventListener('pointerup', (e) => drop(e, false)); addEventListener('pointercancel', (e) => drop(e, true)); addEventListener('blur', () => drop({}, true));

// ---- 設定 ----
setDialogFace(({ title }) => `<h2>${title}</h2><button data-act="close">閉じる</button><div data-dlg="body"></div><div data-dlg="foot"></div>`);
function openSettings() {
  openDialog({ title: '設定', kind: 'settings', body: (el) => {
    el.className = 'set'; el.innerHTML = `
      <label><span>効果音の大きさ</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-act="volume"></label>
      <label><span>流れる音の大きさ</span><input type="range" min="0" max="1" step="0.05" value="${settings.bgm}" data-act="bgm"></label>
      <label><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-act="mute"></label>
      <label><span>唱える速さ</span><input type="range" min="0.7" max="2.5" step="0.1" value="${settings.speed}" data-act="speed"></label>
      <label><span>動きを減らす</span><input type="checkbox" ${settings.calm ? 'checked' : ''} data-act="calm"></label>
      <div><span>保存</span><span><button data-act="export">書き出す</button><button data-act="import">読み込む</button></span></div>
      <textarea data-io rows="2" placeholder="書き出した文字列"></textarea>
      <div><span>操作の記録</span><button data-act="playlog">書き出す</button></div>
      <div><span>初めから</span><button data-act="reset">消して始める</button></div>
      <p style="margin:6px 0 0;opacity:.7">版 ${VERSION}</p>`;
    const io = el.querySelector('[data-io]'), on = (k, ev, fn) => el.querySelector(`[data-act=${k}]`).addEventListener(ev, fn), keep = () => { setAudio(settings); saveSettings(settings); };
    on('volume', 'input', (e) => { settings.volume = Number(e.target.value); keep(); play('step', 3); }); on('bgm', 'input', (e) => { settings.bgm = Number(e.target.value); keep(); }); on('mute', 'change', (e) => { settings.mute = e.target.checked; keep(); });
    on('speed', 'input', (e) => { settings.speed = Number(e.target.value); keep(); }); on('calm', 'change', (e) => { settings.calm = e.target.checked; fx.setCalm(settings.calm); keep(); fit(); render(); });
    on('export', 'click', () => { io.value = exportText(s); io.select(); });
    on('import', 'click', () => { try { s = importText(io.value); rec.woke = s.over ? 1 : 0; runResume(s); ui = { ...ui, ...clear(), screen: 'tower' }; persist(); render(); closeDialog('import'); } catch (err) { io.value = ''; io.placeholder = err.message; } });
    on('playlog', 'click', exportPlaylog);
    const reset = el.querySelector('[data-act=reset]'); let armed = -1e9;
    reset.addEventListener('click', () => { if (performance.now() - armed > 3000) { armed = performance.now(); reset.textContent = 'もう一度押すと消える'; return; } wipe(); fresh(); rec.miss = {}; ui = { ...ui, ...clear(), screen: 'tower' }; persist(); render(); closeDialog('reset'); });
  } });
}

// ---- 確かめの場面（?test=名前）。tools/shots.mjs が全部を4つの大きさで撮る ----
const partsIn = (...ids) => [...new Set(G.WINDOWS.filter((w) => ids.includes(w.id)).flatMap((w) => w.pillar.flatMap((x) => x.flatMap((id, j) => (id ? [`${'hfr'[j]}:${id}`] : [])))))];
const IDS = G.WINDOWS.map((w) => w.id);
const make = (at, { read = [], done = {}, over = false, own = null, chants = 3 } = {}) => { const n = G.newGame(1); for (const [id, d] of Object.entries(done)) n.win[id] = { own: G.windowOf(id).pillar.map(() => ({})), done: d, best: 120, chants }; if (own) n.win[at] = { own, done: n.win[at]?.done ?? [0, 0, 0], best: 240, chants }; return { ...n, read, at, turns: 30, over }; };
const room = (o) => { ui = { ...ui, ...clear(), screen: 'room', ...o }; };
const sung = () => { const before = s, res = G.chant(G.windowAt(s).scene, G.lineOf(s)); s = G.act(s, ['chant']); ui.run = res; ui.bead = res.steps.length; return before; };
const FULL = Object.fromEntries(IDS.map((id) => [id, [1, 1, 1]]));
scene('start', 'はじまり（塔の外）', () => { s = G.newGame(1); rec = { ...loadRecords(), counts: {}, max: {}, playSec: 0, woke: 0 }; });
scene('first', 'まきばの窓（始めて開いた時）', () => { s = G.newGame(1); room(); });
scene('sung', '始めて唱えた後（読める字が光る）', () => { s = G.newGame(1); room(); sung(); });
scene('read-h', '読む：だれが（当たる物を押す）', () => { s = G.newGame(1); room(); sung(); s = G.act(s, ['quiz', 'h:plant']); });
scene('read-f', '読む：どうなる（絵を選ぶ）', () => { s = G.newGame(1); room(); sung(); s = G.act(s, ['quiz', 'f:sheep']); });
scene('right', '読めた時', () => { s = G.newGame(1); room(); sung(); s = G.act(s, ['quiz', 'h:plant']); const q = s.quiz.q; s = G.act(s, ['answer', q.answer]); ui.result = { key: 'h:plant', q, ok: true }; });
scene('wrong', '読みちがえた時', () => { s = G.newGame(1); room(); sung(); s = G.act(s, ['quiz', 'f:sheep']); const q = s.quiz.q; s = G.act(s, ['answer', (q.answer + 1) % 4]); ui.result = { key: 'f:sheep', q, ok: false }; });
scene('play', '遊んでいる所（いちばの窓）', () => { s = make('market', { read: partsIn('meadow', 'snow', 'harbor', 'market'), done: { meadow: [1, 1, 1], snow: [1, 1, 0], harbor: [1, 0, 0], market: [1, 0, 0] }, own: [{ h: 'animal' }, {}, { f: 'crowd' }, { f: 'double' }] }); room(); sung(); });
// 見せ場の1つ手前：あと1回唱えると、願いがかなう・竜が起きる（tools/film.mjs で見る）
const ownFor = (id, i) => ANSWERS[id][i].map((g, k) => Object.fromEntries(g.flatMap((x, j) => (x && !G.windowOf(id).pillar[k][j] ? [['hfr'[j], x]] : []))));
scene('almost', 'あと1回唱えると、窓がぜんぶ灯る', () => { s = make('forest', { read: partsIn(...IDS.slice(0, 7)), done: { meadow: [1, 1, 1], snow: [1, 1, 0], harbor: [1, 1, 0], night: [1, 1, 1], market: [1, 1, 0], clock: [1, 0, 0], forest: [1, 1, 0] }, own: ownFor('forest', 2) }); room(); });
scene('dawn', 'あと1回唱えると、竜が起きる', () => { s = make('top', { read: partsIn(...IDS), done: { ...FULL, snow: [1, 1, 0], top: [1, 0, 0] }, own: ownFor('top', 1) }); room(); });
scene('focus', 'はめる所を選んだ時（先に、当たる相手が見える）', () => { s = make('forest', { read: partsIn(...IDS.slice(0, 6)), done: { meadow: [1, 1, 1], snow: [1, 1, 1], harbor: [1, 1, 0], night: [1, 1, 0], market: [1, 1, 0] }, own: [{ h: 'plant', f: 'sheep' }, {}, {}, { f: 'double' }, { h: 'animal' }] }); room({ focus: { i: 4, t: 'h' } }); });
scene('full', 'てっぺんの窓（字がたくさん）', () => { s = make('top', { read: partsIn(...IDS), done: { ...FULL, top: [1, 0, 0] }, own: [{ h: 'animal', f: 'gold' }, {}, { h: 'red', f: 'double' }, { h: 'wing' }, { h: 'even', f: 'motley' }, { f: 'lonely', r: 'again' }] }); room(); sung(); });
for (const id of IDS.slice(1)) scene(id, `${G.windowOf(id).name}（着いた時）`, () => { const k = IDS.indexOf(id); s = make(id, { read: partsIn(...IDS.slice(0, k)), done: Object.fromEntries(IDS.slice(0, k).map((x) => [x, [1, 1, 1]])) }); room(); });
scene('ring', '読む：かこみ', () => { s = make('night', { read: partsIn('meadow', 'snow', 'harbor'), done: { meadow: [1, 1, 1] }, own: [{ h: 'white' }, { f: 'double' }, {}, { h: 'animal', f: 'white' }] }); room(); sung(); s = G.act(s, ['quiz', 'r:again']); });
scene('order', '読む：前の字に よる字（青い玉）', () => { s = make('clock', { read: partsIn('meadow', 'snow', 'harbor', 'night'), done: { meadow: [1, 1, 1] }, own: [{ h: 'animal', f: 'white' }, { f: 'double' }, {}, { f: 'crowd' }, {}] }); room(); sung(); s = G.act(s, ['quiz', 'h:same']); });
scene('long', '一番長くなる数（はみ出しの確かめ）', () => { s = make('snow', { read: partsIn(...IDS), done: FULL, own: [{ h: 'animal', f: 'crowd', r: 'again' }, { r: 'near' }, { r: 'echo' }] }); room(); sung(); const big = ui.run.scene.seats.map((o) => o && { ...o, n: o.n * 98765 }); ui.run = { ...ui.run, steps: ui.run.steps.map((x) => ({ ...x, after: { ...ui.run.scene, seats: big } })), scene: { ...ui.run.scene, seats: big } }; rec = { ...rec, counts: { chant: 9999 }, max: { total: 123456789 }, playSec: 50000 }; });
scene('map', '塔の外（途中）', () => { s = make('night', { read: partsIn('meadow', 'snow', 'harbor'), done: { meadow: [1, 1, 1], snow: [1, 1, 0], harbor: [1, 1, 0] } }); rec = { ...rec, counts: { chant: 9999 }, max: { total: 123456789 }, playSec: 50000 }; });
scene('end', '終わり', () => { s = make('top', { read: partsIn(...IDS), done: { ...FULL, snow: [1, 1, 0], top: [1, 1, 0] }, over: true }); ui.ending = 2; });
scene('after', '終わった後の塔', () => { s = make('top', { read: partsIn(...IDS), done: FULL, over: true }); });
scene('free', 'おわりのない窓', () => { s = { ...make('top', { read: partsIn(...IDS), done: FULL, over: true }) }; s = G.act(s, ['go', G.FREE]); room(); });
scene('help', '遊び方', () => { s = G.newGame(1); return () => openGlossary(); });
scene('settings', '設定', () => { s = G.newGame(1); return () => openSettings(); });

// ---- 始める ----
let then = null;
if (TEST && SCENES[SCENE]) { then = SCENES[SCENE].setup() ?? null; runResume(s); } else if (s.quiz) s = G.act(s, ['leave']);
addEventListener('resize', () => { fit(); render(); });
fit(); render(); then?.();
if (!TEST) startPlaylog();
if (!TEST && s.over && !rec.woke) ending();
startMenu({ on: () => (ui.screen === 'tower' ? $('#tower') : null) });
if (TEST) window.__ww = { get s() { return s; }, get ui() { return ui; }, get busy() { return busy; } };
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note }));
if (TEST) window.__go = (name) => { closeDialog(); fx.clear(); busy = 0; ui = { screen: 'tower', ...clear() }; rec = { counts: {}, max: {}, playSec: 0, laps: [], miss: {} }; const f = SCENES[name].setup(); painted = ''; render(); f?.(); };
window.__ready = true;

let saveIn = 5000, dirty = false;
const cv = $('#fx');
loop((dt) => {
  if (document.hidden) return; menuTick(dt); tune.tick(); ui.fly?.(dt); fx.step(dt);
  if (fx.busy || dirty) { const d = Math.min(2, devicePixelRatio || 1), w = Math.round(STAGE.w * u * d), h = Math.round(STAGE.h * u * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(d * u, 0, 0, d * u, 0, 0); fx.draw(c); dirty = fx.busy; }
  rec.playSec += dt / 1000; saveIn -= dt; if (saveIn <= 0) { saveIn = 5000; if (!TEST) saveRecords(rec); }
});
