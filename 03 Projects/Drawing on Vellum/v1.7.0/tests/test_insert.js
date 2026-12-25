// Pictures on a sheet: placing, resizing, lengths typed by hand, merging, deleting and the AI package. Pure, no browser.
// Run: node "03 Projects/Drawing on Vellum/tests/test_insert.js"
const assert = require('assert');
require('../js/model.js');
const V = require('../js/derive.js');
global.VL = V;
require('../js/frame.js');
require('../js/ink.js');
require('../js/remove.js');
require('../js/insert.js');
const P = V.pics;
let n = 0;
const test = (name, run) => { run(); n++; console.log(`ok ${name}`); };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a length typed by hand: inches, feet, feet and inches, fractions; rubbish is refused', () => {
  const good = { 30: 30, '30"': 30, "2'": 24, "2'-6\"": 30, "2' 6\"": 30, "2' 6 1/2\"": 30.5, '6 1/2': 6.5, '1/2"': 0.5, '2’-6”': 30, '12in': 12, '10.5': 10.5 };
  for (const [text, inch] of Object.entries(good)) assert.strictEqual(P.inches(text), inch, `"${text}"`);
  for (const text of ['', 'rubbish', "2'-x", '0', '-3', "'6", '2 ft', 'abc"', '1/0"']) assert.strictEqual(P.inches(text), null, `"${text}"`);
});

test('a picture larger than 2000 px on its longest side is shrunk, keeping its shape; a smaller one is left alone', () => {
  assert.deepStrictEqual(P.fitSize(4000, 3000), { w: 2000, h: 1500 });
  assert.deepStrictEqual(P.fitSize(1000, 3000), { w: 667, h: 2000 });
  assert.deepStrictEqual(P.fitSize(800, 600), { w: 800, h: 600 });
});

test('a PNG stays PNG only when its PNG is under 1.5 MB; anything else is a JPEG', () => {
  assert.strictEqual(P.keepType('image/png', 200 * 1024), 'image/png');
  assert.strictEqual(P.keepType('image/png', 2 * 1024 * 1024), 'image/jpeg');
  assert.strictEqual(P.keepType('image/jpeg', 100), 'image/jpeg');
  assert.strictEqual(P.keepType('', Infinity), 'image/jpeg');
});

test('a picture goes centred in the window; several in a row step down and right so they do not hide each other', () => {
  const win = { u0: 0, v0: 0, w: 100, h: 50 };
  assert.deepStrictEqual(P.boxIn(win, 60, 30), { u: 20, v: 10, w: 60, h: 30 });
  const a = P.boxIn(win, 60, 30, 0), b = P.boxIn(win, 60, 30, 1), c = P.boxIn(win, 60, 30, 2);
  assert.ok(b.u > a.u && b.v > a.v && c.u > b.u && c.v > b.v);
  const dropped = P.boxAt([50, 25], 20, 10);   // centred exactly on the drop
  assert.deepStrictEqual([dropped.u, dropped.v], [40, 20]);
});

test('a new picture fits in 60% of the window width and 80% of its height, with its shape kept', () => {
  const win = { u0: 0, v0: 0, w: 100, h: 50 };
  const tall = P.fitBox(win, 3 / 4);                       // a phone photo, portrait
  near(tall.w, 30); near(tall.h, 40); near(tall.w / tall.h, 0.75);
  assert.ok(tall.h <= 0.8 * win.h + 1e-9, 'not higher than 80% of the window');
  const wide = P.fitBox(win, 16 / 9);                      // a landscape picture
  near(wide.w, 60); near(wide.h, 60 * 9 / 16); near(wide.w / wide.h, 16 / 9);
  const flat = P.fitBox({ u0: 0, v0: 0, w: 400, h: 100 }, 1);
  near(flat.w, 80); near(flat.h, 80);                      // a short window: 80% of its height decides
});

test('a window stays as it is when a detail fits; it is widened to show one that does not, and fitted round one on an empty sheet', () => {
  const win = { u0: 0, v0: 0, w: 100, h: 50 };
  assert.strictEqual(P.windowFor(win, { u: 10, v: 10, w: 20, h: 10 }, 2, false), win);
  const wide = P.windowFor(win, { u: 90, v: 10, w: 40, h: 10 }, 2, false);
  assert.ok(wide.u0 <= 0 && wide.u0 + wide.w >= 130, 'shows the detail');
  near(wide.w / wide.h, 2);
  assert.ok(wide.w >= 100 && wide.h >= 50, 'never smaller');
  const empty = P.windowFor(win, { u: 300, v: 300, w: 20, h: 10 }, 2, true);
  assert.ok(empty.u0 <= 300 && empty.u0 + empty.w >= 320 && empty.v0 <= 300 && empty.v0 + empty.h >= 310);
  near(empty.w / empty.h, 2);
});

test('dragging a corner keeps the opposite corner and the proportions', () => {
  const p = { u: 10, v: 5, w: 20, h: 10 };
  const se = P.resized(p, 'se', [40, 20]);
  assert.deepStrictEqual([se.u, se.v], [10, 5]);
  near(se.w / se.h, 2); near(se.w, 30);
  const nw = P.resized(p, 'nw', [0, 0]);
  assert.deepStrictEqual([nw.u + nw.w, nw.v + nw.h], [30, 15], 'the lower right corner stays');
  near(nw.w / nw.h, 2);
  const tiny = P.resized(p, 'se', [10, 5]);
  assert.ok(tiny.w >= 0.2, 'never collapses');
});

test('a width typed in (30, 2\'-6") keeps the proportions and the upper left corner', () => {
  const s = P.scaled({ u: 3, v: 4, w: 20, h: 10 }, 30);
  assert.deepStrictEqual([s.u, s.v, s.w, s.h], [3, 4, 30, 15]);
});

test('merging keeps the pictures of both sides by id, minus any either side has removed', () => {
  const m = P.mergeRect({ pics: [{ id: 'a' }, { id: 'b' }], gone: [] }, { pics: [{ id: 'b' }, { id: 'c' }, { id: 'd' }], gone: ['c'] });
  assert.deepStrictEqual(m.pics.map((p) => p.id), ['d', 'a', 'b']);
  assert.deepStrictEqual(m.gone, ['c']);
  const r = P.mergeRect({ pics: [{ id: 'a' }], gone: ['d'] }, { pics: [{ id: 'd' }, { id: 'e' }], gone: [] });
  assert.deepStrictEqual(r.pics.map((p) => p.id), ['e', 'a']);
  assert.deepStrictEqual(P.mergeRect({}, {}), { pics: [], gone: [] });
});

test('wiping a sheet returns the bucket files of its pictures (kept and removed) with its recordings', () => {
  const s = { id: 'x', strokes: [], speech: [], takes: [{ id: 't0' }], rect: { pics: [{ id: 'p1' }], gone: ['p0'] }, dropFiles: ['p9'] };
  assert.deepStrictEqual(V.wipe(s).sort(), ['p1', 'p9', 't0']);
  assert.strictEqual(s.rect.deleted, true);
  assert.ok(!('pics' in s.rect) && !('gone' in s.rect));
  assert.deepStrictEqual(s.dropFiles, []);
});

test('a sheet with a picture is something to send, and the AI package says where the picture is, in the strokes\' inches', () => {
  const model = V.emptyModel();
  const sheet = { id: 'b-A', letter: 'A', kind: 'front', rect: { pics: [{ id: 'p1', kind: 'photo', name: 'Boot', u: 10, v: 5, w: 20, h: 10 }] }, win: { u0: 0, v0: 0, w: 40, h: 30 }, strokes: [], speech: [], note: '', def: null, made_at: null };
  assert.strictEqual(V.hasSomething(sheet), true);
  const pkg = V.packageSheet(model, sheet);
  assert.deepStrictEqual(pkg.pictures, [{ name: 'Boot', kind: 'photo', left: 10, top: -5, width: 20, height: 10 }]);
  const bare = V.packageSheet(model, Object.assign({}, sheet, { rect: {} }));
  assert.strictEqual('pictures' in bare, false, 'only when there are any');
  assert.strictEqual(V.hasSomething(Object.assign({}, sheet, { rect: {} })), false);
});

console.log(`${n} tests passed`);
