// What goes to the AI, what comes back, and what a sentence says a sheet is. Run: node tests/test_package.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/package.js');
require('../js/core/definition.js'); require('../js/state/example.js');
require('fs').existsSync(__dirname + '/../js/core/drafting.js') && require('../js/core/drafting.js');

function table(items, words, sheet) {
  const { records } = V.example('birdfeeder'), sheets = records.sheets.map((s) => (s.number === 'A' ? Object.assign({}, s, sheet) : s)), A = sheets.find((s) => s.number === 'A');
  const list = items.map((it) => Object.assign({ sheet: A.id }, it));
  return { A, sheets, items: (id) => list.filter((i) => i.sheet === id), words: words || [], model: V.replay(records.ops), name: 'Feeder' };
}
const ring = Array.from({ length: 40 }, (_, i) => [10 + 3 * Math.cos(i / 39 * 2 * Math.PI), -12 + 3 * Math.sin(i / 39 * 2 * Math.PI)]);
test('lines are read in model inches, up is positive', () => {
  const p = table([{ id: 'i1', kind: 'ink', pts: ring, pen: 'bold' }, { id: 'i2', kind: 'line', a: [0, 0], b: [0, -20] }]);
  const out = V.package.sheet(p, p.A);
  assert.strictEqual(out.strokes[0].shape, 'circle');
  assert.deepStrictEqual(out.strokes[0].center, { x: 10, z: 12 });
  assert.strictEqual(out.strokes[0].drawn_with, '0.70 pen');
  assert.deepStrictEqual([out.strokes[1].to, out.strokes[1].length, out.strokes[1].exact], [{ x: 0, z: 20 }, 20, true]);
});
test('words stay with the lines drawn as they were said', () => {
  const p = table([{ id: 'i1', kind: 'ink', pts: ring }], [{ id: 'w', sheet: 'example-birdfeeder-A', text: 'a round window', at: 5, items: ['i1', 'gone'] }]);
  assert.deepStrictEqual(V.package.sheet(p, p.A).said, [{ said: 'a round window', while_drawing: ['i1'] }]);
});
test('shading, built lines and measurements are left out', () => {
  const p = table([{ id: 'a', kind: 'ink', pts: ring, back: true }, { id: 'b', kind: 'ink', pts: ring, built: true }, { id: 'c', kind: 'measure', a: [0, 0], b: [1, 0] }]);
  assert.strictEqual(V.package.ready(p).length, 0);
});
test('a section drawn on a plan says so', () => {
  const p = table([{ id: 'a', kind: 'line', a: [1, -1], b: [2, -1] }], [], { kind: 'section', cut: { line: { a: [0, 5], b: [10, 5] } } });
  const out = V.package.sheet(p, p.A);
  assert.match(out.seen, /along the cut/);
  assert.deepStrictEqual(out.strokes[0].from, { along: 1, z: 1 });
});
test('a reply is read from a code block, and bad parts are refused with a reason', () => {
  const m = table([]).model, good = { op: 'add', id: 'hook', shape: 'ball', name: 'hook', color: 'metal', center: [0, 0, 23], d: 1 };
  const r = V.package.readReply(m, 'Here you go:\n```json\n' + JSON.stringify({ reply: 'A hook.', operations: [good, Object.assign({}, good, { id: 'x', d: -3 })] }) + '\n```\nDone');
  assert.deepStrictEqual([r.ops.length, r.refused.length, r.reply], [1, 1, 'A hook.']);
  assert.throws(() => V.package.readReply(m, 'I cannot'), /not JSON/);
  assert.throws(() => V.package.readReply(m, '{"a":1}'), /operations/);
});
test('what a sentence says a sheet is', () => {
  const kind = (t) => { const d = V.readDefinition(t); return d && [d.kind, d.number]; };
  assert.deepStrictEqual(kind('okay so this is a plan'), ['plan', null]);
  assert.deepStrictEqual(kind('Sheet bee is the side elevation'), ['side', 'B']);
  assert.deepStrictEqual(kind('A1.2 is a section'), ['section', 'A1.2']);
  assert.deepStrictEqual(kind('Front view.'), ['front', null]);
  assert.deepStrictEqual(kind('this is a reflected ceiling plan'), ['rcp', null]);
  for (const t of ['the plan is to add a perch', 'put it on the side', '', 'I plan to paint it']) assert.strictEqual(kind(t), null, t);
});
test('defining a sheet keeps its own name and shows the model', () => {
  const m = table([]).model, blank = V.sheets.make({ id: 's', kind: 'blank' });
  const f = V.defineAs(blank, 'plan', 'picked', m, true);
  assert.deepStrictEqual([f.kind, f.name, f.model, !!f.window], ['plan', 'Plan', true, true]);
  assert.strictEqual(V.defineAs(Object.assign({}, blank, { name: 'Porch' }), 'plan', 'picked', m, false).name, 'Porch');
});
