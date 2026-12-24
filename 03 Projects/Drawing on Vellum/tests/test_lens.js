// Bubbles, number stacks, live copies and rescaling. Run: node tests/test_lens.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/stacks.js'); require('../js/core/drafting.js');
const L = V.lens, S = V.stacks, make = (id, o) => Object.assign(V.sheets.make(Object.assign({ kind: 'section' }, o)), { id }), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} is not ${b}`);
const bubble = L.around([[30, 10], [90, 10], [90, 110], [30, 110]]);
test('a bubble holds a detail drawn in place, and fits one drawn elsewhere', () => {
  assert.deepStrictEqual(bubble, { u: 60, v: 60, rx: 30, ry: 50 }); assert.ok(L.inPlace([45, 45, 75, 75], bubble) && !L.inPlace([500, 500, 700, 600], bubble));
  assert.deepStrictEqual(L.view([45, 45, 75, 75], bubble), { u0: 30, v0: 10, w: 60, h: 100 });
  const fit = Object.assign({ fit: true }, bubble), v = L.view([500, 500, 700, 600], fit), t = L.through([500, 500, 700, 600], fit);
  near(v.u0 + v.w / 2, 600); near(v.w / v.h, 0.6); assert.ok(v.w >= 200 && v.h >= 100); near(t.to([60, 60])[0], 600); near(t.from(t.to([33, 71]))[1], 71);
  assert.ok(L.inside(bubble, [60, 108]) && !L.inside(bubble, [89, 108]));
});
test('a lens comes up as the bubble grows on the screen', () => { assert.strictEqual(L.strength(79), 0); assert.strictEqual(L.strength(130), 1); assert.ok(L.strength(105) > 0.4 && L.strength(105) < 0.6); });
test('a new detail is numbered under its section, and one bubble shows one detail', () => {
  assert.strictEqual(L.nextUnder('F1', ['F', 'F1', 'F1.2']), 'F1.1'); assert.strictEqual(L.nextUnder('F', ['F', 'F1']), 'F2');
  const host = make('f1', { number: 'F1' }), other = make('g', { number: 'G', x: 900 }), list = [host, other], d = L.detail(list, host, bubble, { id: 'd' });
  assert.strictEqual(d.number, 'F1.1'); assert.strictEqual(d.kind, 'detail'); assert.strictEqual(d.lenses[0].on, 'f1'); near(d.window.u0 + d.window.w / 2, 60); assert.ok(d.window.w > 100);
  const all = list.concat(d); assert.strictEqual(L.on(all, host)[0].sheet, d); assert.strictEqual(L.at(all, host, [60, 60], 1, 80).sheet, d); assert.strictEqual(L.at(all, host, [60, 60], 0.5, 80), null);
  const mark = Object.assign({ on: 'f1' }, bubble), got = L.link(all, other, mark, [500, 500, 700, 600]);
  assert.deepStrictEqual(got.map(([id]) => id).sort(), ['d', 'g']); assert.strictEqual(got.find(([id]) => id === 'd')[1].lenses, null); assert.strictEqual(got.find(([id]) => id === 'g')[1].lenses[0].fit, true);
});
test('a number stack takes its sheets in order, with what is laid on them and their details', () => {
  const a = make('a', { number: 'A' }), a1 = make('a1', { number: 'A1' }), a11 = make('a11', { number: 'A1.1' }), a10 = make('a10', { number: 'A10' }), b = make('b', { number: 'B' }), k = make('k', { number: 'K', lenses: [{ on: 'a1', u: 0, v: 0, rx: 1, ry: 1 }] });
  const list = [b, a11, a10, k, a1, a], ids = (key) => S.under(list, key).map((s) => s.id);
  assert.deepStrictEqual(ids('A1'), ['a1', 'a11', 'k']); assert.deepStrictEqual(ids('A'), ['a', 'a1', 'a11', 'a10', 'k']); assert.deepStrictEqual(ids('Z'), []); assert.ok(S.offers(list).some((o) => o.key === 'all'));
  const moved = new Map(S.sorted(list, ['a11', 'a1'])), after = list.map((s) => Object.assign({}, s, moved.get(s.id))); assert.deepStrictEqual(S.under(after, 'A1').map((s) => s.id), ['a11', 'a1', 'k']);
});
test('a lifted stack is flat at first, and a touch finds the layer it is drawn at', () => {
  const box = { x: 100, y: 100, w: 640, h: 460 }, view = { w: 1366, h: 900 }, flat = S.lifted({ n: 3, t: 0, box, view });
  near(flat.out(2, 100, 100)[0], 100); near(flat.out(2, 100, 100)[1], 100);
  const up = S.lifted({ n: 4, t: 0.85, box, view }); near(up.into(2, ...up.out(2, 300, 200))[0], 300); assert.ok(up.at(3) < up.at(0), 'the top layer is highest'); for (const i of [0, 3]) for (const x of [100, 740]) for (const y of [100, 560]) { const p = up.out(i, x, y); assert.ok(p[0] > 0 && p[0] < 1366 && p[1] > 0 && p[1] < 900, `${p}`); }
});
test('a sheet measured wrong is rescaled with its stack, copies, bubbles and elevation', () => {
  const a = make('a', { number: 'A1' }), over = make('o', { number: 'O', liesOn: 'a' }), a2 = make('a2', { number: 'A1.2' }), copy = make('c', { number: 'C', copyOf: 'a' }), d = make('d', { number: 'D', lenses: [Object.assign({ on: 'a', fit: false }, bubble)] }), z = make('z', { number: 'Z' });
  const list = [a, over, a2, copy, d, z], items = { a: [{ id: 'l', kind: 'line', a: [1, 1], b: [3, 1] }, { id: 'p', kind: 'picture', u: 2, v: 2, w: 4, h: 4 }], d: [{ id: 't', kind: 'text', at: [1, 1], text: 'x', h: 1 }] }, itemsOf = (id) => items[id] || [];
  const one = S.rescale(list, a, 2, itemsOf, false), names = one.some.map((s) => s.id).sort(); assert.deepStrictEqual(names, ['a', 'c', 'd', 'o']); assert.deepStrictEqual(S.rescale(list, a, 2, itemsOf, true).some.map((s) => s.id).sort(), ['a', 'a2', 'c', 'd', 'o']);
  const f = Object.fromEntries(one.sheets); assert.strictEqual(f.a.window.w, a.window.w * 2); assert.strictEqual(f.a.scaled, 200); assert.strictEqual(f.d.lenses[0].u, 120); const it = Object.fromEntries(one.items); assert.deepStrictEqual(it.l.b, [6, 2]); assert.strictEqual(it.p.w, 8); assert.strictEqual(it.t.h, 2);
  const c = S.copyOf(list, a, 'n'); assert.strictEqual(c.copyOf, 'a'); assert.deepStrictEqual(c.window, a.window); assert.strictEqual(S.copyOf(list, copy, 'm').copyOf, 'a', 'a copy of a copy shows the first');
});
