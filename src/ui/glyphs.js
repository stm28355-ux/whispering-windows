// 古い字の形。1つ 60×60 の線。仲間の字は形も似る：色＝丸、段＝3本の横線、数＝棒、つづき＝かぎ、あき＝四角。
// 染める字は、色の字と同じ印を、しずくの中に持つ（読めた字から、読めない字のあたりが付く）。
const O = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const DOT = (x, y) => `M${x} ${y}h.01`;
const DROP = 'M30 6Q12 28 12 38a18 16 0 0 0 36 0Q48 28 30 6z';
export const GLYPH = {
  h: {
    animal: 'M10 48V28Q10 16 24 16H38Q50 16 50 28V48M46 18L55 8', legs: 'M7 18H53M12 18V50M24 18V44M36 18V44M48 18V50', wing: 'M30 52V20M30 26Q18 6 6 20M30 26Q42 6 54 20M30 42Q20 26 10 38M30 42Q40 26 50 38',
    plant: 'M30 54V10M30 28L14 14M30 28L46 14M30 44L16 34M30 44L44 34', made: 'M12 11H48M30 11V48M9 48H51M18 28L11 36M42 28L49 36',
    white: O(30, 30, 21), red: `${O(30, 30, 21)}M30 42Q18 32 30 17Q42 32 30 42`, blue: `${O(30, 30, 21)}M17 27q6.500-6 13 0t13 0M19 37q5.500-5 11 0t11 0`, gold: `${O(30, 30, 13)}M30 4V10M30 50V56M4 30H10M50 30H56M12 12l4 4M48 12l-4 4M12 48l4-4M48 48l-4-4`,
    sky: `M8 40H52M20 24H40${DOT(30, 10)}`, sea: `M8 20H52M20 36H40${DOT(30, 50)}`, edge: `M20 8V52M40 8V52${DOT(8, 30)}${DOT(52, 30)}`,
    most: `M10 50H50M30 50V8${DOT(14, 36)}${DOT(14, 22)}${DOT(14, 8)}${DOT(46, 36)}${DOT(46, 22)}${DOT(46, 8)}`, least: `M10 50H50M30 50V8${DOT(46, 36)}`, even: `M22 8V52M38 8V52${DOT(8, 20)}${DOT(8, 40)}${DOT(52, 20)}${DOT(52, 40)}`,
    pair: `${O(19, 30, 11)}${O(41, 30, 11)}M8 50H52`, twin: 'M6 46L18 18L30 46zM30 46L42 18L54 46z', gap: `M8 10V50M22 14H52V46H22z`, same: `M12 8V32Q12 52 30 52T48 32V8${DOT(30, 32)}`, rest: `M12 8V32Q12 52 30 52T48 32V8${DOT(30, 10)}`,
  },
  f: {
    double: `${O(30, 13, 7)}M26 19L17 34M34 19L43 34${O(15, 42, 8)}${O(45, 42, 8)}`, crowd: `${O(30, 30, 6)}M30 18V6M30 42V54M19 24L8 18M41 24L52 18M19 36L8 42M41 36L52 42`, lonely: `M11 11H49V49H11z${O(30, 30, 7)}`, motley: `${O(30, 16, 9)}${O(16, 42, 9)}${O(44, 42, 9)}`,
    white: DROP, red: `${DROP}M30 46Q21 38 30 25Q39 38 30 46`, gold: `${DROP}M30 28V32M30 44V48M20 38H24M36 38H40`,
    rise: 'M8 48H52M30 48V22Q30 8 42 8Q52 8 52 18', sink: 'M8 12H52M30 12V38Q30 52 42 52Q52 52 52 42', split: `M30 54V36Q30 16 12 16M30 36Q30 16 48 16${DOT(8, 6)}${DOT(52, 6)}`, gather: `M12 8Q14 28 30 32Q46 28 48 8M30 32V54M20 54H40`,
    level: 'M8 12H52M8 48H52M16 24V36M30 24V36M44 24V36', sheep: 'M30 54V20M30 20Q28 8 18 8Q8 9 11 20M30 20Q32 8 42 8Q52 9 49 20M16 30H44M12 42H48', moth: 'M30 54V22M30 30Q12 4 7 22Q7 36 30 36M30 30Q48 4 53 22Q53 36 30 36M22 10L30 20L38 10',
  },
  r: {
    again: `${O(30, 30, 24)}${O(30, 30, 14)}`, not: 'M18 11A24 24 0 0 0 18 49M42 11A24 24 0 0 1 42 49M24 24L36 36M36 24L24 36', near: `${O(30, 30, 13)}M8 12Q2 30 8 48M52 12Q58 30 52 48`, echo: `${O(26, 24, 18)}M36 40Q40 54 54 50${DOT(26, 24)}`,
  },
};
export const glyph = (key, cls = '') => { const [t, id] = key.split(':'); return `<svg class="gy ${cls}" viewBox="0 0 60 60" aria-hidden="true"><path d="${GLYPH[t][id]}"/></svg>`; };
// 読めた字の短い呼び名（字の下に出す。長い説明は遊び方に）
export const SHORT = {
  h: { animal: '生き物', legs: '足が4本', wing: '羽がある', plant: '草や木', made: '作った物', white: '白い物', red: '赤い物', blue: '青い物', gold: '金の物', sky: '上の段', sea: '下の段', edge: 'はし', most: '一番多い', least: '一番少ない', even: '偶数', pair: '隣と同じ色', twin: '仲間がいる', gap: 'あきの隣', same: '前の当たり', rest: '前の外れ' },
  f: { double: '2倍', crowd: '当たり数倍', lonely: 'あき窓倍', motley: '色の数倍', white: '白くなる', red: '赤くなる', gold: '金になる', rise: '上へのぼる', sink: '下へおりる', split: '隣にふえる', gather: '集まる', level: '多い数に', sheep: 'ひつじに', moth: 'ちょうに' },
  r: { again: '2回', not: 'あべこべ', near: '隣にも', echo: '最後にも' },
};
export const shortOf = (key) => SHORT[key[0]][key.slice(2)];
// 字の硝子の色（なかまごと）
export const TINT = { animal: 'dusk', legs: 'dusk', wing: 'dusk', plant: 'dusk', made: 'dusk', white: 'white', red: 'red', blue: 'blue', gold: 'gold', sky: 'sea', sea: 'sea', edge: 'sea', most: 'ember', least: 'ember', even: 'ember', pair: 'rose', twin: 'rose', gap: 'rose', same: 'moss', rest: 'moss' };
