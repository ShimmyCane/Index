// The CAD tools' rules: picking, box select, groups, moving, turning, resizing, copy and paste, Undo, hatch areas.
// Run: node tests/test_cad.js
'use strict';
const assert = require('assert');
require('../js/model.js');
require('../js/tools.js');
require('../js/detail.js');
const V = require('../js/cad.js');
const C = V.cad;
let passed = 0;
const test = (name, run) => { run(); passed++; console.log('ok', name); };
const line = (id, a, b, more) => Object.assign({ id, pts: [[a[0], a[1], 0.5], [b[0], b[1], 0.5]] }, more);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.02, `${m || ''} ${a} is not ${b}`);

const list = [line('a', [0, 0], [10, 0]), line('b', [0, 5], [10, 5]), line('c', [20, 0], [30, 8])];

test('a tap picks the nearest line, a later one winning a tie', () => {
  assert.strictEqual(C.pickAt(list, [4, 0.3], 1).id, 'a');
  assert.strictEqual(C.pickAt(list, [4, 4.8], 1).id, 'b');
  assert.strictEqual(C.pickAt(list, [4, 2.5], 1), null);
  assert.strictEqual(C.pickAt(list.concat(line('d', [0, 0], [10, 0])), [4, 0], 1).id, 'd');
});
test('a box left to right takes what is inside, right to left what it touches', () => {
  assert.deepStrictEqual(C.inBox(list, [-1, -1], [15, 6]), ['a', 'b']);
  assert.deepStrictEqual(C.inBox(list, [-1, -1], [5, 6]), []);
  assert.deepStrictEqual(C.inBox(list, [5, 6], [-1, -1]), ['a', 'b']);
  assert.deepStrictEqual(C.inBox(list, [26, 6], [24, 2]), ['c'], 'crossed without an end inside');
});
test('a group is picked whole, and ungrouped again', () => {
  const g = C.group(list, ['a', 'c'], 'g1');
  assert.deepStrictEqual(C.withGroups(g, ['a']), ['a', 'c']);
  assert.deepStrictEqual(C.withGroups(C.ungroup(g, ['a', 'c']), ['a']), ['a']);
  assert.ok(!('g' in C.ungroup(g, ['a', 'c'])[0]));
});
test('move, turn and resize make new lines and leave the old ones', () => {
  const m = C.move(list[0], 2, 3);
  assert.deepStrictEqual([m.pts[0], m.pts[1], list[0].pts[0]], [[2, 3, 0.5], [12, 3, 0.5], [0, 0, 0.5]]);
  const t = C.turn(list[0], [0, 0], Math.PI / 2);
  assert.deepStrictEqual(t.pts[1], [0, 10, 0.5]);
  assert.deepStrictEqual(C.size(list[0], [0, 0], 1.5).pts[1], [15, 0, 0.5]);
  near(C.snapAngle(Math.PI / 4 + 0.03), Math.PI / 4);
  near(C.snapAngle(0.12), 0.12);
});
test('copies paste with ids and groups of their own, and without what was built', () => {
  const g = C.group(list, ['a', 'b'], 'g1').map((s) => (s.id === 'a' ? Object.assign({ built: true, take: 't', t: 1 }, s) : s));
  const clip = C.copy(g, ['a', 'b']);
  assert.ok(!('built' in clip[0]) && !('take' in clip[0]) && !('t' in clip[0]));
  let n = 0;
  const made = C.paste(clip, 1, 1, () => `n${++n}`);
  assert.deepStrictEqual(made.map((s) => [s.id, s.g, s.pts[0][0], s.pts[0][1]]), [['n1', 'n2', 1, 1], ['n3', 'n2', 1, 6]]);
});
test('one step of Undo puts back what was added, removed and changed, and Redo does it again', () => {
  const after = [C.move(list[0], 1, 0), list[2], line('new', [0, 0], [1, 1])];
  const changes = C.diff(list, after);
  assert.deepStrictEqual(C.step(after, changes, true), list);
  assert.deepStrictEqual(C.step(list, changes, false).map((s) => [s.id, s.pts[0][0]]), [['a', 1], ['c', 20], ['new', 0]]);
  const other = line('theirs', [5, 5], [6, 6]);      // drawn elsewhere since: it stays
  assert.deepStrictEqual(C.step(after.concat(other), changes, true).map((s) => s.id), ['a', 'b', 'c', 'theirs']);
});
test('a dimension measures, moves and turns', () => {
  const d = { id: 'd', tool: 'dim', mode: 'ortho', orient: 'h', h: 1, pts: [[0, 0], [30, 4], [10, -5]] };
  assert.strictEqual(C.detailItem(d).item.text, V.formatLength(30), 'across only');
  assert.strictEqual(C.orientOf([0, 0], [30, 4], [10, -5]), 'h');
  assert.strictEqual(C.orientOf([0, 0], [30, 4], [40, 2]), 'v');
  assert.strictEqual(C.turn(d, [0, 0], Math.PI / 2).orient, 'v');
  assert.strictEqual(C.turn(d, [0, 0], 0.4).mode, 'aligned');
  assert.strictEqual(C.detailItem(Object.assign({}, d, { mode: 'aligned', pts: [[0, 0], [30, 40], [0, 5]] })).item.text, V.formatLength(50));
  assert.ok(C.pickAt([d], [15, -5], 0.5), 'its dimension line can be tapped');
  near(C.size(d, [0, 0], 2).h, 2);
});
test('a note: its words can be tapped, its arrow only when the tip is away from them', () => {
  const n = { id: 'n', tool: 'note', text: 'perch here', h: 1, box: 12, pts: [[-5, -5], [2, 0]] };
  assert.strictEqual(C.detailItem(n).item.leaders.length, 1);
  assert.strictEqual(C.detailItem(Object.assign({}, n, { pts: [[2, 0], [2, 0]] })).item.leaders.length, 0);
  assert.ok(C.hit(n, [5, 0.8], 0.2), 'on the words');
  assert.ok(C.hit(n, [-5, -5], 0.5), 'on the tip');
  assert.ok(!C.hit(n, [-5, 8], 1));
  const turned = C.turn(n, [8, 0.75], Math.PI);
  assert.deepStrictEqual(turned.pts[1].slice(0, 2), [2, 0], 'words stay level, turned about their own middle');
});
test('a hatch is picked inside, and gives way to a line drawn over it', () => {
  const h = { id: 'h', tool: 'hatch', pattern: 'wood1', h: 1, pts: [[0, 0], [10, 0], [10, 10], [0, 10]] };
  assert.strictEqual(C.pickAt([h], [5, 5], 0.5).id, 'h');
  assert.strictEqual(C.pickAt([line('x', [0, 5], [10, 5]), h], [5, 5.1], 0.5).id, 'x');
  assert.ok(C.shape(h).paths.length > 3, 'the pattern is drawn');
});
test('the closed area round a point is found, and an open one is not', () => {
  const win = { u0: -40, v0: -30, w: 80, h: 60 };
  const square = [[[-10, -10], [10, -10]], [[10, -10], [10, 10]], [[10, 10], [-10, 10]], [[-10, 10], [-10, -10]]];
  const poly = C.region(square, [0, 0], win);
  const us = poly.map((p) => p[0]), vs = poly.map((p) => p[1]);
  near(Math.round(Math.min(...us)), -10); near(Math.round(Math.max(...us)), 10); near(Math.round(Math.min(...vs)), -10); near(Math.round(Math.max(...vs)), 10);
  assert.ok(poly.length < 30, `a square has few corners (${poly.length})`);
  assert.ok(C.inside([0, 0], poly) && !C.inside([14, 0], poly));
  assert.strictEqual(C.region(square.slice(1), [0, 0], win), null, 'a side is missing');
  assert.strictEqual(C.region(square, [20, 0], win), null, 'outside it');
});
test('a point snaps to the end of a line near it', () => {
  assert.deepStrictEqual(C.snap(list, [10.4, 0.3], 1), [10, 0]);
  assert.deepStrictEqual(C.snap(list, [5, 0.3], 1), [5, 0.3]);
});

require('../js/numbers.js');
require('../js/lens.js');
const L = V.lens;
test('a bubble holds a detail drawn in place, and fits one drawn elsewhere', () => {
  const bubble = L.around([[30, 10], [90, 10], [90, 110], [30, 110]]);
  assert.deepStrictEqual(bubble, { u: 60, v: 60, rx: 30, ry: 50 });
  const here = { strokes: [line('a', [45, 45], [75, 75])], rect: {} }, away = { strokes: [line('a', [500, 500], [700, 600])], rect: {} };
  assert.ok(L.inPlace(L.bounds(here), bubble) && !L.inPlace(L.bounds(away), bubble));
  assert.deepStrictEqual(L.view(here, bubble), { u0: 30, v0: 10, w: 60, h: 100 }, 'in place: the same inches');
  const v = L.view(away, Object.assign({ fit: true }, bubble));
  near(v.u0 + v.w / 2, 600); near(v.v0 + v.h / 2, 550); near(v.w / v.h, 0.6);
  assert.ok(v.w >= 200 && v.h >= 100, 'all of it shows');
  assert.ok(L.inside(bubble, [60, 108]) && !L.inside(bubble, [89, 108]));
});
test('the bubble round a point is the loop drawn there, whatever runs through it', () => {
  const ring = (id, u, v, r, to) => ({ id, pts: Array.from({ length: 25 }, (_, i) => [u + r * Math.cos(i / 24 * to), v + r * Math.sin(i / 24 * to), 0.5]) });
  const small = ring('a', 50, 50, 20, 2 * Math.PI), big = ring('b', 50, 50, 80, 2.2 * Math.PI), across = line('c', [0, 50], [100, 50]), arc = ring('d', 300, 50, 30, 4);
  assert.strictEqual(L.loopAround([across, big, small], [52, 45]), small.pts, 'the smaller of two');
  assert.strictEqual(L.loopAround([across, big, small], [50, 95]), big.pts, 'overshooting the start still closes');
  assert.strictEqual(L.loopAround([across, arc], [300, 50]), null, 'an arc is not a bubble');
  assert.strictEqual(L.loopAround([small], [90, 90]), null);
});
test('a lens comes up as the bubble grows, and follows its sheet', () => {
  assert.strictEqual(L.strength(40), 0);
  assert.strictEqual(L.strength(200), 1);
  assert.ok(L.strength(105) > 0.4 && L.strength(105) < 0.6);
  assert.deepStrictEqual(L.map({ on: 'x', u: 10, v: 20, rx: 4, ry: 5 }, (p) => [p[0] * 2, p[1] * 2], 2), { on: 'x', u: 20, v: 40, rx: 8, ry: 10 });
  assert.deepStrictEqual(L.circle([0, 0], [3, 4]), { u: 0, v: 0, rx: 5, ry: 5 });
});
test('a new detail is numbered under the sheet its bubble is on', () => {
  assert.strictEqual(L.nextUnder('F1', ['F', 'F1', 'F1.2']), 'F1.1');
  assert.strictEqual(L.nextUnder('F1', ['F1.1', 'F1.2']), 'F1.3');
  assert.strictEqual(L.nextUnder('F', ['F', 'F1']), 'F2');
});
console.log(`${passed} tests passed`);
