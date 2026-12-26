// 遊び方：9枚の硝子の絵を、全部ならべて見せる（選んでめくる一覧にしない）。どこからでも開けて、閉じると元の画面。
import { GLOSSARY } from './glossary-data.js';
import { openDialog } from './dialog.js';

export const items = () => GLOSSARY.flatMap((g) => g.items);
export function openGlossary(_first, onClose) {
  return openDialog({ title: '遊び方', kind: 'glossary', onClose, body: (el) => { el.className = 'guide'; el.innerHTML = items().map((it) => `<section data-gl="${it.id}">${it.fig()}<h3>${it.name}</h3><p>${it.text.join('<br>')}</p></section>`).join(''); } });
}
