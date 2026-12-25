// What a point jumps to, and which of two it prefers. Run: node tests/test_snap.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/drafting.js'); require('../js/core/snap.js');
const near = (a, b) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 1e-3, `${a} is not ${b}`));
const items = [{ id: 'l', kind: 'line', a: [0, 0], b: [20, 0] }, { id: 'm', kind: 'line', a: [15, -5], b: [15, 5] }, { id: 'r', kind: 'rect', at: [30, 0], w: 10, h: 6 },
  { id: 'c', kind: 'circle', c: [60, 0], r: 5 }, { id: 'x', kind: 'line', a: [50, 0], b: [58, 0] }];
const set = V.snap.set(items), find = (p, o) => V.snap.find(set, p, Object.assign({ r: 1 }, o));
const is = (got, as, p) => { assert.strictEqual(got.as, as, JSON.stringify(got)); near(got.p, p); assert.strictEqual(got.name, V.snap.NAMES[as]); };
test('ends, corners, middles, centres, quarter points and crossings', () => {
  is(find([0.4, 0.5]), 'end', [0, 0]); is(find([10.3, 0.4]), 'middle', [10, 0]); is(find([15.2, 0.5]), 'cross', [15, 0]);
  is(find([40.4, 6.3]), 'corner', [40, 6]); is(find([35.2, 3.3]), 'centre', [35, 3]); is(find([60.4, 0.2]), 'centre', [60, 0]); is(find([60.3, 5.4]), 'quarter', [60, 5]);
  is(find([55.6, 0.2]), 'cross', [55, 0]);
  assert.strictEqual(find([100, 100]).as, undefined); assert.deepStrictEqual(find([100, 100]).p, [100, 100]);
});
test('a point of the drawing wins over a place along a line, and that over the grid', () => {
  is(find([19.5, 0.1], { grid: 1 }), 'end', [20, 0]); is(find([5, 0.4]), 'on', [5, 0]); is(find([5.2, 9.3], { grid: 1 }), 'grid', [5, 9]);
  is(find([5.4, 0.3], { grid: 1 }), 'on', [5.4, 0]);
});
test('square to a line, straight across and up, stopping at what is in the way', () => {
  is(find([7.3, 0.2], { last: [7, -8] }), 'square', [7, 0]); is(find([-9, 20.3], { last: [-30, 20] }), 'across', [-9, 20]); is(find([-29.8, 50], { last: [-30, 20] }), 'up', [-30, 50]);
  is(find([-20.1, 30.1], { last: [-30, 20] }), 'diagonal', [-20, 30]);
  is(find([29.4, 2.2], { last: [22, 2] }), 'square', [30, 2]);
  is(find([-9.3, 20.3], { last: [-30, 20], grid: 1 }), 'grid', [-9, 20]);
});
test('ortho keeps a line square, and still finds how far to go', () => {
  assert.deepStrictEqual(find([80, 22], { last: [70, 20], ortho: true }).p, [80, 20]);
  const got = find([39.6, 6.2], { last: [35, 20], ortho: true }); near(got.p, [35, 6]); near(got.mark, [40, 6]);
  assert.strictEqual(find([80.3, 22], { last: [70, 20], ortho: true, grid: 1 }).p[1], 20);
});
test('what is being moved is not snapped to; the model under the drawing is; hatches and ink give their ends', () => {
  assert.strictEqual(find([0.2, 0.2], { skip: new Set(['l']) }).as, undefined);
  const more = V.snap.set([{ id: 'i', kind: 'ink', pts: [[0, 9, 0.5], [4, 9.3, 0.5], [9, 9, 0.5]] }], [[[0, 0], [8, 0], [8, 4]]]);
  assert.strictEqual(V.snap.find(more, [8.1, 0.2], { r: 0.5 }).as, 'corner'); assert.strictEqual(V.snap.find(more, [0.1, 9.1], { r: 0.5 }).as, 'end'); assert.strictEqual(V.snap.find(more, [4, 9.3], { r: 0.3 }).as, undefined);
});
test('two thousand lines are quick', () => {
  const many = V.snap.set(Array.from({ length: 2000 }, (_, i) => ({ id: String(i), kind: 'line', a: [i % 50, Math.floor(i / 50)], b: [i % 50 + 1, Math.floor(i / 50) + 1] }))), t = Date.now();
  for (let i = 0; i < 200; i++) V.snap.find(many, [i % 50 + 0.3, 5.2], { r: 0.4, last: [3, 3] });
  assert.ok(Date.now() - t < 600, `${Date.now() - t} ms`);
});
