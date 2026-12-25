// Sheets, windows, stacks and the views with their cuts. Run: node tests/test_views.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/views.js');
require('../js/core/items.js');
const near = (a, b) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 1e-6, `${a} is not ${b}`));
const model = { parts: [{ id: 'w', shape: 'box', color: 'wood', center: [0, 60, 48], size: [240, 8, 96], turn: [0, 0, 0] }, { id: 'e', shape: 'box', color: 'green', center: [100, 0, 48], size: [8, 112, 96], turn: [0, 0, 0] }] };
const sheet = (o) => Object.assign(V.sheets.make(o), { id: 's' });
test('a plan cut takes off what is above and shows the cut', () => {
  const all = V.views.shapes(model, sheet({ kind: 'plan' })), cut = V.views.shapes(model, sheet({ kind: 'plan', cut: { at: 48 } }));
  assert.ok(!all[0].face && cut.length === 2 && cut[0].face.length === 4);
  assert.strictEqual(V.views.shapes(model, sheet({ kind: 'plan', cut: { at: -1 } })).length, 0);
});
test('a section drawn on the plan looks to its left, and flips', () => {
  // drawn from west to east along y = 0: looks north, so the wall at y = 60 is behind the cut and the east wall is cut
  const s = sheet({ kind: 'section', cut: { line: { a: [-150, 0], b: [150, 0] } } }), got = V.views.shapes(model, s);
  assert.strictEqual(V.views.looking(s), 'north');
  assert.ok(!got.find((q) => q.id === 'w').face); assert.ok(got.find((q) => q.id === 'e').face);
  const f = sheet({ kind: 'section', cut: { line: { a: [-150, 0], b: [150, 0] }, flip: true } });
  assert.strictEqual(V.views.looking(f), 'south'); assert.deepStrictEqual(V.views.shapes(model, f).map((q) => q.id), ['e']);
  assert.deepStrictEqual(V.views.shapes(model, sheet({ kind: 'section', cut: { line: { a: [-150, 0], b: [150, 0] }, depth: 20 } })).map((q) => q.id), ['e']);
});
test('a slanting section measures along its own line', () => {
  const s = sheet({ kind: 'section', cut: { line: { a: [0, 0], b: [30, 40] } } }), f = V.views.viewOf(s);
  near(V.views.toSheet(f, [30, 40, 10]), [25, -10]); near(V.views.toModel(f, 25, -10), [30, 40, 10]);
});
test('sheets in a stack share a place and a window; a trace shows with its page', () => {
  const a = Object.assign(sheet({ number: 'A' }), { id: 'a' }), b = Object.assign(sheet({ number: 'B', x: 900 }), { id: 'b' });
  const [[id, f]] = V.sheets.lay([a, b], b, a), laid = Object.assign({}, b, f);
  assert.strictEqual(id, 'b'); assert.strictEqual(laid.liesOn, 'a'); assert.strictEqual(laid.x, 0); assert.deepStrictEqual(laid.window, a.window);
  assert.deepStrictEqual(V.sheets.together([a, laid], a, { x: 5, name: 'N' }), [['a', { x: 5, name: 'N' }], ['b', { x: 5 }]]);
  const set = Object.assign({}, a, { kind: 'prints', set: { at: 0, pages: [{ id: 'p1' }, { id: 'p2' }] } }), t = Object.assign({}, laid, { page: 'p2' });
  assert.strictEqual(V.sheets.visible([set, t]).length, 1); set.set.at = 1; assert.strictEqual(V.sheets.visible([set, t]).length, 2);
});
test('lengths and sizes as typed', () => {
  const p = V.units.parse;
  assert.deepStrictEqual([p("4'"), p("4'-6 1/2\""), p('54"'), p('5'), p('5', 'in'), p('-6"'), p('x')], [48, 54.5, 54, 60, 5, -6, null]);
  assert.deepStrictEqual(V.units.parseSize("4' x 8'"), [48, 96]); assert.deepStrictEqual(V.units.parseSize('48 x 96', 'in'), [48, 96]);
});
test('an item moves, turns, and knows where it is', () => {
  const it = { kind: 'ink', pts: [[0, 0, 0.5], [10, 0, 0.7]] };
  near(V.items.transform(it, { turn: Math.PI / 2, du: 1 }).pts[1], [1, 10, 0.7]);
  assert.strictEqual(V.items.near(it, [5, 3]), 3); assert.deepStrictEqual(V.items.box(it), [0, 0, 10, 0]);
  assert.strictEqual(V.items.near({ kind: 'from-2030' }, [0, 0]), Infinity);
});
