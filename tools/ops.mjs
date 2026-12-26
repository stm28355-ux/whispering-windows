// 画面の採点（手順34、game-ui の U2〜U7）で測る物の一覧。測るのは npm run ui。結果は docs/plan.md の「画面の採点」に書かれる。
// 場所の書き方：CSS のセレクタ、または canvas の中の物は '@名前'（下の spots が返す）。
export const SAMPLE = false;

// よくやる操作（1回遊ぶ間に多い順。回数は、手がかりだけの人のボットの1通し）
// steps：押す順。look：決める時に見る物
export const OPS = [
  { name: '唱える', scene: 'play', times: 143, steps: ['[data-act=sing]'], look: ['#seats .obj[data-seat="6"]', '#sill .sum'] },
  { name: '字をはめる（次の穴へ）', scene: 'forest', times: 120, steps: ['[data-act="pane:h:animal"]'], look: ['[data-slab="2"]', '#bat .say', '#seats .obj[data-seat="7"]'] },
  { name: '字を入れかえる', scene: 'play', times: 90, steps: ['[data-slot="2:h"]', '[data-act="pane:h:blue"]'], look: ['#seats .obj[data-seat="6"]', '.wish:nth-child(3)'] },
  { name: '字を読み始める', scene: 'sung', times: 38, steps: ['[data-slot="0:h"]'], look: ['[data-slot="0:h"] .t', '#bat .say'] },
  { name: '答える（当たる物）', scene: 'read-h', times: 24, steps: ['#seats .obj.ask:nth-child(4)', '[data-act=decide]'], look: ['#page .ev', '#ask .line'] },
  { name: '答える（絵を選ぶ）', scene: 'read-f', times: 14, steps: ['[data-act="opt:1"]'], look: ['#page .ev', '#ask .from'] },
  { name: '窓を選ぶ', scene: 'map', times: 12, steps: ['[data-act="win:night"]'], look: ['#bat .say', '#stats'] },
  { name: 'ヒントを見る', scene: 'play', times: 8, steps: ['[data-act=hint]'], look: ['#bat .say', '[data-slab="0"]'] },
];

// 自分の状態。何も押さずに見えるはずの物を、全部書く
export const STATE = [
  { name: '願い3つと、かなったか', scene: 'play', at: '.wish.lit' },
  { name: '今の合計の数', scene: 'play', at: '#sill .sum' },
  { name: '読めた字の数', scene: 'play', at: '#shelf h3 .num' },
  { name: '持っている字の全部', scene: 'full', at: '[data-act="pane:r:echo"]' },
  { name: '字の読み方が、あと何通りか', scene: 'sung', at: '.carved.can .t' },
  { name: '塔の灯りの数', scene: 'map', at: '#stats .num' },
  { name: 'あと何個で窓が開くか', scene: 'map', at: '.tw.lock .nm' },
];

// つまんで運ぶ操作。item：運ばれる絵
export const DRAG = [
  { name: '字を、字の窓から穴へ運ぶ', scene: 'forest', from: '[data-act="pane:h:animal"] .g', to: '[data-slot="0:h"] .g', item: '.ghost' },
  { name: '柱の字を、別の穴へ運ぶ', scene: 'play', from: '[data-slot="2:f"] .g', to: '[data-slot="3:f"] .g', item: '.ghost' },
];

// canvas の中の物の場所（なし。物も字も、押せる物は全部 DOM）
export const spots = () => ({});
