// 小さな音（WebAudio でその場で作る）。音量は効果音（volume）と、流れる音＝BGM・環境音（bgm）の2本。切る設定つき（手順10）。
// 流れる音は bgmOut() につなぐ。鳴らし続ける虫や風の音は「うるさい」と言われるので、間を空けるか場面で変える。
// ブラウザは押す前に音を始めさせないので、最初の押しで wake() を呼ぶ。
let ctx = null;
let master = null;
let back = null;
let settings = { volume: 0.5, bgm: 0.4, mute: false };
let last = 0;

export function setAudio(o) {
  settings = { ...settings, ...o };
  if (master) master.gain.value = settings.mute ? 0 : settings.volume * 0.4;
  if (back) back.gain.value = settings.mute ? 0 : settings.bgm * 0.4;
}

// つなぎ先を決める。tools/sound.mjs は、ここに計算用の場所（OfflineAudioContext）を渡して音の大きさを測る
export function use(c) {
  ctx = c;
  master = ctx.createGain();
  master.connect(ctx.destination);
  back = ctx.createGain();
  back.connect(ctx.destination);
  last = -1e9;
  setAudio(settings);
}

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    use(new AC());
  }
  if (ctx.state === 'suspended') ctx.resume();
}

// 流れる音（BGM・環境音）のつなぎ先。{ ctx, out }。音がまだ使えない時は null
export const bgmOut = () => (ctx ? { ctx, out: back } : null);

export function tone(freq, start, dur, { type = 'triangle', vol = 0.5, slide = 0 } = {}) {
  if (!ctx || settings.mute) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// 雑音の音（紙・波・風・すれる音・息）。f → to へ音の高さが動く。type は bandpass・lowpass・highpass
let grain = null;
export function noise(start, dur, { f = 2000, to = f, q = 0.8, vol = 0.3, type = 'bandpass', out = master } = {}) {
  if (!ctx || settings.mute) return;
  if (!grain || grain.sampleRate !== ctx.sampleRate) {
    grain = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = grain.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + start;
  const s = ctx.createBufferSource(); s.buffer = grain; s.loop = true;
  const w = ctx.createBiquadFilter(); w.type = type; w.Q.value = q;
  w.frequency.setValueAtTime(f, t); w.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(w); w.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

// 流れる音の置き方だけ（節・楽器・速さは、ゲームの題材から決める。前のゲームの節を写さない）。
// const tune = makeTune({ beat: 0.3, play: (i, at, voice) => { if (NOTE[i % 16]) voice(NOTE[i % 16], at, 0.4); } });
// 毎フレーム tune.tick()。beat は1拍の秒（(i) => 秒 でもよい）、at は鳴らす時刻。裏へ回った間・音を切った間は進まない。長い休みは、beat で空ける
export function makeTune({ beat, play, ahead = 0.35 }) {
  let i = 0; let next = 0; let on = true;
  const voice = (freq, at, dur, { type = 'triangle', vol = 0.3, attack = 0.012 } = {}) => {
    const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(back); o.start(at); o.stop(at + dur + 0.02);
  };
  return {
    start() { on = true; i = 0; next = 0; },
    stop() { on = false; },
    tick() {
      if (!on || !ctx || ctx.state !== 'running' || settings.mute || document.hidden) return;
      if (next < ctx.currentTime) next = ctx.currentTime + 0.08;
      while (next < ctx.currentTime + ahead) { play(i, next, voice); next += typeof beat === 'function' ? beat(i) : beat; i++; }
    },
    get beatNo() { return i; },
  };
}

// 鳴らす音の表。ゲームごとに一から決める（押した・決まった・大きな得点・だめ・区切り）。前のゲームの音を写さない：
// 楽器（type）・高さ・長さ・音の並びを、ゲームの題材に合わせる（木の音・ガラスの音・紙の音 など）。
// 名前 → 鳴らす関数。値（連鎖の深さなど）は n で受ける
const SOUNDS = {
  ok: () => tone(600, 0, 0.05, { vol: 0.15 }), // 仮の音
};
export const setSounds = (o) => Object.assign(SOUNDS, o);
export const soundNames = () => Object.keys(SOUNDS);

export function play(kind, n = 0) {
  if (!ctx || settings.mute || (ctx.state !== 'running' && !(ctx instanceof OfflineAudioContext)) || !SOUNDS[kind]) return;
  const t = performance.now();
  if (t - last < 40) return;
  last = t;
  SOUNDS[kind](n);
}
