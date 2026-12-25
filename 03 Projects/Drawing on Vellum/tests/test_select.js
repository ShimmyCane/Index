// Picking, boxes, groups, copies, closed areas and the erasing shield. Run: node tests/test_select.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/drafting.js'); require('../js/core/select.js'); require('../js/core/region.js'); require('../js/core/shield.js');
const P = V.select, G = V.geo, line = (id, a, b, o) => Object.assign({ id, kind: 'line', a, b }, o);
const list = [line('a', [0, 0], [10, 0]), line('b', [0, 5], [10, 5], { group: 'g' }), line('c', [20, 5], [20, 9], { group: 'g' }), { id: 'h', kind: 'hatch', pattern: 'gypsum', spacing: 1, pts: [[0, 10], [10, 10], [10, 20], [0, 20]] }, { id: 'r', kind: 'rect', at: [30, 0], w: 20, h: 20 }];
const ids = (l) => l.map((i) => i.id).join('');
test('a tap picks the nearest; a hatch gives way to a line on it; a rectangle only by its edge', () => {
  assert.strictEqual(P.at(list, [5, 0.4], 1).id, 'a'); assert.strictEqual(P.at(list, [5, 15], 1).id, 'h'); assert.strictEqual(P.at(list, [40, 10], 1), null); assert.strictEqual(P.at(list, [30.2, 10], 1).id, 'r');
  assert.strictEqual(P.at(list.concat(line('x', [0, 15], [10, 15])), [5, 15.1], 1).id, 'x');
  assert.strictEqual(P.at([{ id: 'p', kind: 'picture', u: 0, v: 0, w: 50, h: 50 }, line('a', [0, 0], [10, 0])], [5, 0.9], 1).id, 'a');
});
test('left to right takes what is inside, right to left what it touches', () => {
  assert.strictEqual(ids(P.inBox(list, [-1, -1], [11, 6])), 'ab'); assert.strictEqual(ids(P.inBox(list, [-1, -1], [9, 6])), ''); assert.strictEqual(ids(P.inBox(list, [9, 6], [-1, -1])), 'ab');
  assert.strictEqual(ids(P.inBox(list, [42, 12], [38, 8])), '', 'nothing inside a rectangle that is only an edge'); assert.strictEqual(ids(P.inBox(list, [6, 14], [5, 13])), 'h'); assert.strictEqual(ids(P.inBox(list, [32, 5], [28, 3])), 'r');
});
test('groups are picked together, and a pasted group is a new one', () => {
  assert.strictEqual(ids(P.withGroups(list, [list[1]])), 'bc'); assert.ok(P.oneGroup(P.withGroups(list, [list[1]])) && !P.oneGroup(list));
  let n = 0;
  const out = P.paste(P.copy([Object.freeze(Object.assign({ sheet: 's', updated: 'x', section: 'q' }, list[1])), list[2]]), 1, 2, (p) => `${p}${++n}`);
  assert.strictEqual(out[0].group, out[1].group); assert.notStrictEqual(out[0].group, 'g'); assert.deepStrictEqual(out[0].a, [1, 7]); assert.ok(!('sheet' in out[0]) && !('section' in out[0]));
  assert.deepStrictEqual(P.intoView([0, 0, 2, 2], { u0: 100, v0: 100, w: 10, h: 10 }), [104, 104]); assert.deepStrictEqual(P.intoView([0, 0, 2, 2], { u0: 0, v0: 0, w: 10, h: 10 }), [0, 0]);
});
const win = { u0: -40, v0: -30, w: 80, h: 60 };
const square = [[[-10, -10], [10, -10]], [[10, -10.3], [10, 10]], [[10, 10], [-10, 10]], [[-10, 10], [-10, -10]]];
test('the closed area round a point has true corners; an open one is not an area', () => {
  const poly = V.region.around(square, [0, 0], win);
  assert.strictEqual(poly.length, 4, JSON.stringify(poly)); for (const p of poly) assert.ok(Math.abs(Math.abs(p[0]) - 10) < 0.01 && Math.abs(Math.abs(p[1]) - 10) < 0.01, `${p}`);
  assert.strictEqual(V.region.around(square.slice(1), [0, 0], win), null); assert.strictEqual(V.region.around(square, [20, 0], win), null);
  const thin = V.region.around([[[0, -20], [0, 20]], [[0.6, -20], [0.6, 20]], [[-1, -15], [2, -15]], [[-1, 15], [2, 15]]], [0.3, 0], win);
  assert.ok(thin && Math.abs(Math.abs(G.area(thin)) - 18) < 0.2, 'gypsum board in a wide drawing is found');
});
test('the bubble round a point is the loop drawn there, whatever runs through it', () => {
  const ring = (u, v, r, to) => Array.from({ length: 25 }, (_, i) => [u + r * Math.cos(i / 24 * to), v + r * Math.sin(i / 24 * to)]);
  const small = ring(50, 50, 20, 2 * Math.PI), big = ring(50, 50, 80, 2.2 * Math.PI), across = [[0, 50], [100, 50]], arc = ring(300, 50, 30, 4);
  assert.strictEqual(V.region.loop([across, big, small], [52, 45]), small); assert.strictEqual(V.region.loop([across, big, small], [50, 95]), big); assert.strictEqual(V.region.loop([across, arc], [300, 50]), null);
});
test('the shield lets the eraser through its openings only, and moves, turns and grows', () => {
  const S = V.shield, l = { u: 50, v: 30, w: 20, a: 0 };
  assert.ok(S.onPlate(l, [50, 30]) && !S.onPlate(l, [61, 30])); assert.ok(S.inHole(l, S.out(l, [-6, 6]))); assert.ok(!S.inHole(l, [50, 24.5]));
  assert.deepStrictEqual([S.drag(l, 'move', [0, 0], [3, 4]).u, S.drag(l, 'move', [0, 0], [3, 4]).v], [53, 34]); assert.strictEqual(S.drag(l, 'turn', [60, 30], [50.2, 40]).a, Math.PI / 2, 'it settles square'); assert.strictEqual(S.drag(l, 'size', [60, 30], [70, 30]).w, 40);
  const t = S.drag(l, 'turn', [60, 30], [57, 37]); assert.ok(S.inHole(t, S.out(t, [-6, 6])));
});
