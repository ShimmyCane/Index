// The rules of a print set and of its pictures. Run: node --test tests/test_prints.js
const { test } = require('node:test'), assert = require('node:assert');
const V = Object.assign({}, require('../js/core/sheets.js'), require('../js/board/pages.js'), require('../js/board/images.js')), P = V.pages, T = V.tiers;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const page = (id, w = 36, h = 24, k) => Object.assign({ id, w, h }, k && { k });
const set = (o) => V.sheets.make(Object.assign({ id: 's', kind: 'prints', w: 900, h: 600, number: 'C', set: { name: 'Set', at: 0, pages: [page('p1'), page('p2', 24, 36), page('p3', 36, 24, 48)] } }, o));

test('23 pages are stacks of 10, 10 and 3', () => {
  assert.deepStrictEqual(P.parts(23), [[1, 10], [11, 20], [21, 23]]);
  assert.deepStrictEqual(P.parts(10), [[1, 10]]);
});
test('a page shows whole, in the middle of the frame, at its scale', () => {
  const w = P.windowOf(page('x', 24, 36), 1.5);
  near(w.h, 36); near(w.w, 54); near(w.u0, -15);
  near(P.windowOf(page('x', 36, 24, 48), 1.5).w, 36 * 48);
});
test('turning a page: only what lies on it goes with it', () => {
  const s = set(), t1 = V.sheets.make({ id: 't1', kind: 'sketch', liesOn: 's', page: 'p1' }), t2 = V.sheets.make({ id: 't2', kind: 'sketch', liesOn: 's', page: 'p2' }), list = [s, t1, t2];
  const out = P.turn(list, s, 1);
  assert.deepStrictEqual(out.map((q) => q[0]), ['s', 't2']);
  assert.strictEqual(out[0][1].set.at, 1);
  assert.deepStrictEqual(out[1][1].window, out[0][1].window);
  assert.deepStrictEqual(P.turn(list, s, 0), [], 'already there');
  assert.strictEqual(P.turn(list, s, 99)[0][1].set.at, 2, 'no further than the last');
  const now = Object.assign({}, s, out[0][1]);
  assert.deepStrictEqual(V.sheets.visible([now, t1, t2]).map((q) => q.id), ['s', 't2']);
});
test('pages with lines on trace are marked; an empty trace is not', () => {
  const s = set(), list = [s, V.sheets.make({ id: 't1', kind: 'sketch', liesOn: 's', page: 'p1' }), V.sheets.make({ id: 't3', kind: 'sketch', liesOn: 's', page: 'p3' })];
  assert.deepStrictEqual(P.traced(list, s, (t) => t.id === 't3'), [3]);
});
test('a snip is a part of the page, whichever way it was dragged', () => {
  const p = page('x', 36, 24, 48), at = (x, y) => [x * 36 * 48, y * 24 * 48];
  const a = P.snipBox(p, at(0.6, 0.5), at(0.2, 0.1));
  assert.deepStrictEqual(a, [0.2, 0.1, 0.4, 0.4]);
  assert.deepStrictEqual(P.snipBox(p, at(0.9, 0.9), at(1.5, 1.5)), [0.9, 0.9, 0.1, 0.1]);
  assert.strictEqual(P.snipBox(p, at(0.5, 0.5), at(0.505, 0.6)), null);
});
test('the number of a trace', () => {
  assert.deepStrictEqual([P.traceNumber('C', 3), P.traceNumber('C2', 3), P.traceNumber('', 1)], ['C3', 'C2.3', 'P1']);
});
test('the smallest of three pictures that is sharp', () => {
  assert.deepStrictEqual([100, 420, 900, 3000].map(T.tierFor), [0, 0, 1, 2]);
});
test('pictures go when the budget is full: the longest unused first, never one on screen', () => {
  const e = (key, seen, bytes, tiny) => ({ key, seen, bytes, tiny });
  assert.deepStrictEqual(T.evict([e('a', 1, 60), e('b', 2, 60), e('c', 9, 60)], 9, 100, 5), ['a', 'b']);
  assert.deepStrictEqual(T.evict([e('a', 9, 60), e('b', 9, 60)], 9, 100, 5), []);
  assert.deepStrictEqual(T.evict([e('t1', 1, 1, true), e('t2', 2, 1, true)], 9, 100, 1), ['t1']);
});
