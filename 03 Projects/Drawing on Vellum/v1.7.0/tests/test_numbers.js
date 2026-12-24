// node tests/test_numbers.js — sheet numbers, number stacks, rescaling and re-ordering a laid stack
'use strict';
const assert = require('assert');
require('../js/numbers.js');
require('../js/marks.js');
require('../js/overlay.js');
const V = globalThis.VL, N = V.numbers;
const ok = (name, fn) => { fn(); console.log('ok', name); };

ok('numbers are read as typed', () => {
  assert.deepStrictEqual(['a1', 'A 1.1', 'a-2', 'B', 'ab12.', '1', 'A1.', 'hello', ''].map(N.clean), ['A1', 'A1.1', 'A2', 'B', 'AB12', null, 'A1', null, null]);
});
ok('they sort as numbers, and A1 is A1.0', () => {
  assert.deepStrictEqual(['B', 'A10', 'A1.2', 'A2', 'A', 'A1.1', 'A1'].sort(N.compare), ['A', 'A1', 'A1.1', 'A1.2', 'A2', 'A10', 'B']);
  assert.strictEqual(N.compare('A1', 'A1.0'), 0);
});
ok('a stack takes everything under its number', () => {
  const all = ['A', 'A1', 'A1.0', 'A1.1', 'A1.2', 'A2', 'A10', 'B1'];
  assert.deepStrictEqual(all.filter((n) => N.inStack('A', n)), ['A', 'A1', 'A1.0', 'A1.1', 'A1.2', 'A2', 'A10']);
  assert.deepStrictEqual(all.filter((n) => N.inStack('A1', n)), ['A1', 'A1.0', 'A1.1', 'A1.2']);
  assert.deepStrictEqual(all.map(N.level).slice(0, 7), ['A0', 'A1', 'A1', 'A1', 'A1', 'A2', 'A10']);
});
ok('only stacks of two or more are offered', () => {
  assert.deepStrictEqual(N.stacks(['A1', 'A1.1', 'A1.2', 'A2', 'B']), [{ key: 'A', count: 4 }, { key: 'A1', count: 3 }]);
  assert.deepStrictEqual(N.stacks(['A1', 'A1.1']), [{ key: 'A', count: 2 }]);
  assert.deepStrictEqual(N.stacks(['A', 'B']), []);
});
ok('a new sheet starts a set of its own', () => {
  assert.deepStrictEqual([N.next([]), N.next(['A']), N.next(['A1', 'A1.1']), N.next(['A', 'C']), N.next(['Z'])], ['A', 'B', 'B', 'D', 'A']);
});
ok('a stack is ordered by number, then as dragged', () => {
  const s = (letter, tier) => ({ letter, rect: tier === undefined ? {} : { tier } });
  assert.deepStrictEqual(N.order([s('A2'), s('A1.1'), s('A1')]).map((q) => q.letter), ['A1', 'A1.1', 'A2']);
  assert.deepStrictEqual(N.order([s('A2', 0), s('A1.1', 2), s('A1', 1), s('A3')]).map((q) => q.letter), ['A2', 'A1', 'A1.1', 'A3']);
});
ok('asking for a stack out loud or typed', () => {
  assert.deepStrictEqual(['Show me the A stack.', 'I wanna see the a stack', 'hey, I want to see the A1 stack', 'open the a one stack', 'A1.1 stack', 'the B stack', 'show the bee stack'].map(N.ask), ['A', 'A', 'A1', 'A1', 'A1.1', 'B', 'B']);
  assert.deepStrictEqual(['a plan of the stack', 'this is a stack of shelves', 'stack them up', 'we need to see the chimney stack'].map(N.ask), [null, null, null, null]);
});
ok('rescaling moves the lines, pictures, shading and window alike', () => {
  const s = { win: { u0: -10, v0: -20, w: 40, h: 30 }, strokes: [{ id: 'k', pts: [[1, 2, 0.5], [11, 2, 0.7]] }], rect: { pics: [{ id: 'p', u: 2, v: 4, w: 6, h: 8 }], back: [{ id: 'b', w: 2, pts: [[1, 1], [2, 2]] }] } };
  V.marks.rescale(s, 1.5);
  assert.deepStrictEqual(s.win, { u0: -15, v0: -30, w: 60, h: 45 });
  assert.deepStrictEqual(s.strokes[0].pts, [[1.5, 3, 0.5], [16.5, 3, 0.7]]);
  assert.deepStrictEqual(s.rect.pics[0], { id: 'p', u: 3, v: 6, w: 9, h: 12 });
  assert.deepStrictEqual(s.rect.back[0], { id: 'b', w: 3, pts: [[1.5, 1.5], [3, 3]] });
  assert.strictEqual(s.rect.scaled, 150);
  V.marks.rescale(s, 2);
  assert.strictEqual(s.rect.scaled, 300);
});
ok('a laid stack can be put in another order', () => {
  V.board = { overlaps: () => true, nextZ: () => 9 };
  const sheet = (id, rect) => ({ id, rect: Object.assign({ x: 5, y: 6, w: 640, h: 460 }, rect), kind: 'top' });
  const list = [sheet('a', { z: 1 }), sheet('b', { on: 'a', see: true, z: 2 }), sheet('c', { on: 'a', see: true, z: 3 })];
  assert.strictEqual(V.overlay.reorder(list, ['b', 'a', 'c']).length, 3);
  assert.deepStrictEqual(V.overlay.stack(list, list[0]).map((q) => q.id), ['b', 'a', 'c']);
  assert.deepStrictEqual([list[1].rect.on, list[1].rect.see, list[0].rect.on, list[0].rect.see], [undefined, false, 'b', true]);
});
ok('the list of sheets is indented the way they stack', () => {
  const s = (letter, more) => Object.assign({ letter }, more), over = (q) => q.on || null, bubbled = (q) => q.host || null;
  const a = s('A'), a1 = s('A1'), a11 = s('A1.1'), a12 = s('A1.2'), a2 = s('A2.3'), b = s('B', { on: a2 }), g = s('G', { host: a1 }), view = s('');
  const got = N.tree([view, a, a1, a11, a12, a2, b, g], over, bubbled).map((r) => `${r.item.letter}:${r.depth}`);
  assert.deepStrictEqual(got, [':0', 'A:0', 'A1:1', 'A1.1:2', 'A1.2:2', 'G:2', 'A2.3:1', 'B:2']);
  const x = s('X'), y = s('Y');
  x.on = y; y.on = x;
  assert.strictEqual(N.tree([x, y], over, bubbled).length, 2, 'a ring still shows both');
});
