// The roll of sheets: order, overlap, folding, arranging, stored pictures. Run: node tests/test_board.js
const assert = require('assert');
const V = require('../js/model.js');
require('../js/derive.js'); require('../js/ink.js'); require('../js/board.js');
const B = V.board;
const sheet = (id, x, y, more, letter) => ({ id, letter: letter === undefined ? id : letter, rect: Object.assign({ x, y }, more) });
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

test('a covered sheet comes to the front; an uncovered one is left alone', () => {
  const a = sheet('A', 0, 0), b = sheet('B', 100, 100), c = sheet('C', 2000, 0), all = [a, b, c];
  assert.deepStrictEqual(B.ordered(all).map((s) => s.id), ['A', 'B', 'C']);
  assert.ok(B.covered(all, a) && !B.covered(all, b) && !B.covered(all, c));
  assert.strictEqual(B.front(all, b), false);
  assert.strictEqual(B.front(all, a), true);
  assert.deepStrictEqual(B.ordered(all).map((s) => s.id), ['B', 'C', 'A']);
});

test('a folded sheet takes only the room of its name', () => {
  const a = sheet('A', 0, 0, { folded: true }), b = sheet('B', 0, 100);
  assert.deepStrictEqual(B.size(a), { w: B.TAB, h: B.BAR });
  assert.ok(!B.overlaps(a, b));
  assert.deepStrictEqual(B.bounds([a]), { x0: 0, y0: 0, x1: B.TAB, y1: B.BAR });
});

test('a new sheet takes the first empty place', () => {
  assert.deepStrictEqual(B.freeSpot([sheet('A', 0, 0)]), [680, 0]);
  assert.deepStrictEqual(B.freeSpot([sheet('A', 0, 0), sheet('B', 680, 0, { folded: true })]), [0, 540]);
});

test('stagger shows every name, spread overlaps nothing', () => {
  const all = Array.from({ length: 70 }, (_, i) => sheet(V.letter(i), 0, 0));
  B.stagger(all);
  const byZ = B.ordered(all);
  for (let i = 1; i < byZ.length; i++) if (i % 12) assert.ok(byZ[i].rect.y - byZ[i - 1].rect.y >= B.BAR, 'name shows ' + i);
  B.spread(all);
  for (const a of all) for (const b of all) if (a !== b) assert.ok(!B.overlaps(a, b));
  assert.strictEqual(B.spread(all).length, 0, 'nothing moves the second time');
});

test('stored pictures: none for folded sheets, few big ones off screen', () => {
  const all = Array.from({ length: 30 }, (_, i) => sheet('s' + i, 0, 0, i === 0 ? { folded: true } : {}));
  const cache = new Map(all.map((s) => [s.id, { card: 1, preview: 1 }]));
  B.trim(cache, all, new Set(['s1']));
  assert.ok(!cache.has('s0') && cache.get('s1').preview);
  assert.strictEqual([...cache.values()].filter((h) => h.preview).length, B.PICTURES);
  assert.strictEqual([...cache.values()].filter((h) => h.card).length, 29);
  cache.get('s2').preview = 1;
  B.trim(cache, all, new Set(['s1', 's2']), new Set(['s2']));
  assert.deepStrictEqual([...cache].filter(([, h]) => h.preview).map(([id]) => id), ['s2'], 'far away or off the screen: only the small one');
});
console.log(`${n} tests passed`);
