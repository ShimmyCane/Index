// Trace paper: one sheet locked over another at the same scale. Run: node tests/test_overlay.js
'use strict';
const assert = require('assert');
const V = require('../js/model.js');
require('../js/derive.js');
require('../js/ink.js');
require('../js/board.js');
require('../js/overlay.js');
const O = V.overlay;

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };
const sheet = (id, kind, x, z, extra) => Object.assign({ id, letter: id, kind, rect: { x, y: 0, z }, win: { u0: -20, v0: -14.375, w: 40, h: 28.75 }, strokes: [], speech: [], note: 'x' }, extra);
const stroke = (a, b) => ({ id: 's', pts: [a, b] });

test('laying a sheet over another lines up the inches and moves no stroke', () => {
  const a = sheet('A', 'top', 0, 0), b = sheet('B', 'sketch', 900, 0, { win: { u0: 0, v0: 0, w: 80, h: 57.5 }, strokes: [stroke([30, 5], [31, 6])] });
  O.lay([a, b], b, a);
  assert.deepStrictEqual([b.rect.on, b.rect.x, b.rect.see, b.rect.z > a.rect.z], ['A', 0, true, true]);
  assert.deepStrictEqual(b.win, a.win);
  assert.deepStrictEqual(b.strokes[0].pts, [[30, 5], [31, 6]]);
  assert.ok(a.win.u0 + a.win.w >= 31 && Math.abs(a.win.w / a.win.h - 640 / 460) < 1e-9, 'the paper grew to keep the stroke on it');
});

test('layers follow the base: place, fold, window and order', () => {
  const a = sheet('A', 'top', 0, 0), b = sheet('B', 'sketch', 900, 0), c = sheet('C', 'sketch', 1800, 0), all = [a, b, c];
  O.lay(all, b, a); O.lay(all, c, b);                                    // onto a layer means onto its base
  assert.deepStrictEqual([c.rect.on, O.stack(all, c).map((s) => s.id).join('')], ['A', 'ABC']);
  a.rect = Object.assign({}, a.rect, { x: 50, folded: true }); a.win = { u0: -30, v0: -20, w: 60, h: 43.125 };
  assert.deepStrictEqual(O.settle(all).map((s) => s.id).sort(), ['B', 'C']);
  assert.deepStrictEqual([b.rect.x, c.rect.folded, c.win.w], [50, true, 60]);
  assert.deepStrictEqual(O.settle(all), [], 'settling twice changes nothing');
  O.raise(all, b);
  assert.ok(b.rect.z > c.rect.z && c.rect.z > a.rect.z);
  assert.deepStrictEqual(O.raise(all, b), []);
});

test('a missing or hidden base leaves a sheet on its own', () => {
  const a = sheet('A', 'top', 0, 0), b = sheet('B', 'front', 900, 0, { rect: { x: 900, y: 0, on: 'gone' } });
  assert.strictEqual(O.base([a, b], b), null);
  assert.strictEqual(O.note([a, b], b), '');
  b.rect.on = 'A';
  assert.strictEqual(O.note([a, b], b), ' · on A (views differ)');
  a.rect.deleted = true;
  assert.strictEqual(O.base([a, b], b), null);
  assert.deepStrictEqual(O.settle([a, b]), []);
});

test('no sheet lies on itself or twice; lifting off frees it', () => {
  const a = sheet('A', 'top', 0, 0), b = sheet('B', 'sketch', 900, 0), v = sheet('v', 'view', 1800, 0);
  assert.strictEqual(O.target([a, b, v], a, v), v, 'a 3-D view can be drawn over');
  assert.strictEqual(O.target([a, b, v], a, a), null);
  O.lay([a, b, v], b, a);
  assert.strictEqual(O.target([a, b, v], b, a), null);
  assert.strictEqual(O.target([a, b, v], a, b), null);
  O.lift(b, [700, 540]);
  assert.deepStrictEqual([b.rect.on, b.rect.see, b.rect.x], [undefined, false, 700]);
});

test('a 3-D view joins a stack: same place and frame, its own look, and the inches are left alone', () => {
  const a = sheet('A', 'top', 0, 0), b = sheet('B', 'sketch', 900, 0), v = sheet('v', 'view', 1800, 0);
  Object.assign(a.rect, { w: 800, h: 400 });
  const vw = JSON.stringify(v.win);
  O.lay([a, b, v], v, a);
  assert.deepStrictEqual([v.rect.on, v.rect.x, v.rect.w, v.rect.h, v.rect.see], ['A', 0, 800, 400, true]);
  assert.strictEqual(JSON.stringify(v.win), vw);
  const c = sheet('C', 'sketch', 0, 900), w = sheet('w', 'view', 0, 1800);
  O.lay([c, w], c, w);
  assert.strictEqual(c.rect.on, 'w');
  assert.ok(Math.abs(c.win.w / c.win.h - 640 / 460) < 1e-6);
  assert.deepStrictEqual(O.settle([a, b, v, c, w]), []);
});

test('the package says which sheet lies on which', () => {
  const a = sheet('A', 'top', 0, 0), b = sheet('B', 'sketch', 900, 0);
  O.lay([a, b], b, a);
  const pkg = V.packageBoard(V.emptyModel(), [a, b], 'x');
  assert.deepStrictEqual(pkg.sheets.map((s) => [s.sheet, s.lies_on]), [['A', undefined], ['B', 'A']]);
});

console.log(`${n} tests passed`);
