// 遊び方の中身（手順10）。図が先、文は3行まで。図は、ゲームの本物の絵を使う。
import { sceneOf } from '../core/windows.js';
import { BAT, piece } from './art.js';
import { GLYPH } from './glyphs.js';
import { mini } from './view.js';

const fig = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;
const gy = (k, x, y, s = 0.8, col = '#5d5072') => { const [t, id] = k.split(':'); return `<path d="${GLYPH[t][id]}" transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`; };
const pc = (k, c, x, y, s = 0.6) => `<g transform="translate(${x} ${y}) scale(${s})">${piece(k, c)}</g>`;
const box = (x, y, w, h, f, st = '#2a2038') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${f}" stroke="${st}" stroke-width="3"/>`;
const go = (x, y) => `<path d="M${x} ${y}h16l-7-7m7 7l-7 7" fill="none" stroke="#d98a1e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const n = (t, x, y) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Palatino Linotype, Palatino, serif" font-weight="700" font-size="24" fill="#2a2038" stroke="#fff" stroke-width="5" paint-order="stroke">${t}</text>`;
const nest = (svg, x, y, w, h) => svg.replace('<svg class="mini"', `<svg x="${x}" y="${y}" width="${w}" height="${h}"`);
const A = sceneOf([['tree green 3', 'cat red 1', 'tulip red 2']]), B = sceneOf([['sheep green 3', 'cat red 1', 'sheep red 2']]);

export const GLOSSARY = [
  { cat: '遊び方', items: [
    { id: 'cycle', name: 'ひとまわり', fig: () => fig(300, 92, `${box(8, 18, 62, 56, '#e9485c')}<text x="39" y="54" text-anchor="middle" font-size="20" font-weight="700" fill="#fff">唱える</text>${go(80, 46)}${box(108, 14, 64, 64, '#fff3b0')}${gy('h:plant', 116, 22)}${go(182, 46)}${box(210, 14, 80, 64, '#d9d0e2')}${gy('h:plant', 216, 24, 0.6)}${gy('f:double', 252, 24, 0.6)}`), text: ['唱えて、字を読み、読めた字で呪文を組みかえる。', '願いがかなうと灯りがつき、上の窓が開く。', 'てっぺんで眠る竜を起こせば、おしまい。'] },
    { id: 'spell', name: '呪文の読み方', fig: () => fig(300, 92, `${box(14, 14, 64, 64, '#fff')}${gy('h:plant', 22, 22)}<text x="94" y="54" text-anchor="middle" font-size="20" font-weight="700">は</text>${box(110, 14, 64, 64, '#fff')}${gy('f:sheep', 118, 22)}${go(184, 46)}${pc('tree', 'green', 206, 20, 0.5)}${pc('sheep', 'green', 252, 24, 0.46)}`), text: ['左が「だれが」、右が「どうなる」。', '柱の上の段から、1段ずつ順に読まれる。'] },
    { id: 'read', name: '字を読む', fig: () => fig(300, 92, `${nest(mini(A, { hits: [0, 2] }), 6, 24, 130, 44)}${go(142, 46)}${nest(mini(B), 166, 24, 130, 44)}`), text: ['光った物に共通する事が「だれが」の意味。', '「あと3通り」の字は、先に自分の字で絵を変えて、', '唱え直すと絞れる。光る字を押すと、絵の問いが出る。'] },
    { id: 'put', name: '字をはめる', fig: () => fig(300, 92, `${box(20, 14, 64, 64, '#8fe0c8')}${gy('f:rise', 28, 22, 0.8, '#2a2038')}${go(104, 46)}<rect x="140" y="14" width="64" height="64" rx="9" fill="#fff3c4" stroke="#e88a1c" stroke-width="4" stroke-dasharray="8 6"/><circle cx="246" cy="46" r="20" fill="#fff3c4" stroke="#e88a1c" stroke-width="4" stroke-dasharray="7 5"/>`), text: ['石に彫られた字は動かせない。はめられるのは穴だけ。', '字の窓の字を押すか、つまんで、柱の穴へ。', 'もう一度押す・右クリック・外へ運ぶ、で外れる。'] },
    { id: 'ring', name: 'かこみ', fig: () => fig(300, 92, `${[['again', 16], ['not', 88], ['near', 160], ['echo', 232]].map(([k, x]) => `<circle cx="${x + 28}" cy="46" r="31" fill="#f9a4c8" stroke="#2a2038" stroke-width="3"/>${gy(`r:${k}`, x + 7, 25, 0.7, '#2a2038')}`).join('')}`), text: ['段の右の丸い穴にはめると、読み方が変わる。', '何が起きるかは、よぞらの窓から先で見つかる。'] },
    { id: 'empty', name: 'あき窓', fig: () => fig(300, 92, `${nest(mini(sceneOf([['star gold 1', '-', 'moon white 1', '-']]), {}), 50, 20, 200, 52)}`), text: ['何もいない席も、字に数えられる事がある。', '柱の並びをいろいろ変えて、たしかめよう。'] },
    { id: 'grow', name: '大きな数を作る', fig: () => fig(300, 92, `${pc('sheep', 'white', 16, 18, 0.56)}${n('×2', 100, 40)}${go(92, 58)}${pc('sheep', 'white', 130, 18, 0.56)}${n('×6', 216, 40)}${go(208, 58)}${pc('sheep', 'gold', 244, 18, 0.56)}`), text: ['ふやす字は、かけ算で重なる。', '染めてから、その色をふやすと、大きくなる。', '「2回くりかえす」は、ふやす字にかこむ。'] },
    { id: 'back', name: '前の窓へもどる', fig: () => fig(300, 92, `${[0, 1, 2].map((i) => `<rect x="${72 + i * 58}" y="30" width="30" height="30" transform="rotate(45 ${87 + i * 58} 45)" fill="${i < 2 ? '#ffd257' : '#6f6891'}" stroke="#2a2038" stroke-width="4"/>`).join('')}`), text: ['すぐにかなわない願いは、あとまわしでよい。', 'ほかの窓で読んだ字を持ってくると、', 'もっと大きくなる。'] },
    { id: 'hint', name: 'こまった時は', fig: () => fig(300, 92, `<g transform="translate(100 0) scale(.92)">${BAT}</g>`), text: ['こうもりの「ヒント」は、何度押してもよい。', '願いに合う字を、1つずつ教えてくれる。'] },
  ] },
];
