import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from '../src/ui/glossary-data.js';
import { GAINS } from '../src/core/gains.js';

const items = GLOSSARY.flatMap((g) => g.items);
test('遊び方の項目は、図があり、説明は3行まで', () => { for (const it of items) { assert.match(it.fig(), /<svg/, it.name); assert.ok(it.text.length >= 1 && it.text.length <= 3, it.name); assert.ok(it.text.every((t) => t.length <= 26), it.name); } });
test('先頭は遊びのひとまわり。目当てを言う', () => { assert.equal(items[0].id, 'cycle'); assert.match(items[0].text.join(''), /竜を起こ/); });
test('得を書いた文は、測る表（gains.js）にもある', () => { const all = items.map((it) => it.text.join('')).join(''); for (const w of ['染めてから、その色をふやすと、大きくなる', '「2回くりかえす」は、ふやす字にかこむ', 'もっと大きくなる']) { assert.ok(all.includes(w), w); assert.ok(GAINS.some((g) => g.text.includes(w)), w); } });
