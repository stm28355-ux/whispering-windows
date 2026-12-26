import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_PARTS, auditQuiz, auditShown } from '../src/core/audit.js';
import { ART } from '../src/ui/art.js';
import { GLYPH, SHORT } from '../src/ui/glyphs.js';
import { KINDS } from '../src/core/spell.js';

test('見せる物の総点検に引っかかる物がない（手順22）', () => { assert.deepEqual(auditShown(), []); });
test('読めたかの確かめ：どの字でも作れて、答えの場所が偏らない', () => { assert.deepEqual(auditQuiz(), []); });
test('どの物にも絵があり、どの字にも形と短い呼び名がある（5字まで）。同じ形の字はない', () => {
  assert.deepEqual(Object.keys(KINDS).filter((k) => !ART.includes(k)), []);
  for (const k of ALL_PARTS) { const [t, id] = k.split(':'); assert.ok(GLYPH[t][id], k); assert.ok(SHORT[t][id].length <= 5, `${k} ${SHORT[t][id]}`); }
  const l = ALL_PARTS.map((k) => GLYPH[k[0]][k.slice(2)]); assert.equal(new Set(l).size, l.length);
});
