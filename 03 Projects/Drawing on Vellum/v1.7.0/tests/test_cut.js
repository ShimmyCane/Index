// Plan cuts, sections and view depth. Run: node "03 Projects/Drawing on Vellum/tests/test_cut.js"
const assert = require('assert');
const V = require('../js/model.js');
require('../js/derive.js');
require('../js/ink.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };
const model = [
  { op: 'add', id: 'ground', shape: 'box', center: [0, 0, -1], size: [400, 400, 2] },
  { op: 'add', id: 'north', shape: 'box', center: [0, 100, 60], size: [208, 8, 120] },
  { op: 'add', id: 'south', shape: 'box', center: [0, -100, 60], size: [208, 8, 120] },
  { op: 'add', id: 'roof', shape: 'box', center: [0, 0, 123], size: [208, 208, 6] },
  { op: 'add', id: 'post', shape: 'rod', from: [50, 0, 0], to: [50, 0, 90], d: 6 },
  { op: 'add', id: 'hoop', shape: 'ring', center: [-50, 0, 48], axis: 'y', d: 40, t: 4 },
].reduce(V.applyOp, V.emptyModel());
const sheet = (kind, cut) => ({ kind, rect: cut ? { cut } : {}, win: { u0: -200, v0: -200, w: 400, h: 300 } });
const shapes = (kind, cut) => V.shapesFor(model, sheet(kind, cut));
const ids = (list) => [...new Set(list.map((s) => s.id))].sort();
const cutThrough = (list) => ids(list.filter((s) => s.face));
const span = (pts, i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))].map((x) => Math.round(x * 10) / 10);

test('no cut shows every part, as before', () => {
  for (const s of [sheet('top'), sheet('front', {}), sheet('side', { pos: null })]) assert.strictEqual(V.shapesFor(model, s).length, 6);
  assert.strictEqual(V.cutOf(sheet('sketch', { pos: 10 })), null);
});

test('a plan cut takes off what is above it and marks what it goes through', () => {
  const at4 = shapes('top', { pos: 50 });
  assert.deepStrictEqual(ids(at4), ['ground', 'hoop', 'north', 'post', 'south']);      // the roof is gone
  assert.deepStrictEqual(cutThrough(at4), ['hoop', 'north', 'post', 'south']);
  assert.deepStrictEqual(span(at4.find((s) => s.id === 'north').face, 1), [-104, -96]);      // up the page is -v
});

test('a plan view depth stops short of the ground', () => {
  assert.deepStrictEqual(ids(shapes('top', { pos: 100, depth: 12 })), ['north', 'post', 'south']);
});

test('a section drops what is in front of the plane', () => {
  const s = shapes('front', { pos: 0 });
  assert.deepStrictEqual(ids(s), ['ground', 'hoop', 'north', 'post', 'roof']);
  assert.deepStrictEqual(cutThrough(s), ['ground', 'hoop', 'post', 'roof']);
  assert.deepStrictEqual(span(s.find((x) => x.id === 'post').face, 0).map(Math.round), [47, 53]);
  assert.deepStrictEqual(span(s.find((x) => x.id === 'post').face, 1).map(Math.round), [-90, 0]);
});

test('a ring keeps its hole when it is cut: two short faces, not one disc', () => {
  const faces = shapes('top', { pos: 50 }).filter((s) => s.id === 'hoop' && s.face).map((s) => span(s.face, 0));
  assert.ok(faces.length >= 2 && faces.every((f) => f[1] - f[0] <= 8), JSON.stringify(faces));
});

test('view depth on an elevation starts at the building, not the edge of the ground', () => {
  const s = shapes('front', { depth: 24 });      // from the south wall, 24 in back
  assert.deepStrictEqual(ids(s), ['ground', 'roof', 'south']);
  assert.deepStrictEqual(cutThrough(s), []);
});

test('turned round, an elevation is mirrored and its sheet points still read true', () => {
  const s = sheet('front', { flip: true, pos: 0 });
  assert.deepStrictEqual(ids(V.shapesFor(model, s)), ['ground', 'hoop', 'post', 'roof', 'south']);
  assert.deepStrictEqual(span(V.shapesFor(model, s).find((x) => x.id === 'post').pts, 0).map(Math.round), [-53, -47]);
  assert.deepStrictEqual(V.toModel(V.viewOf(s), -50, -10), { x: 50, z: 10 });
  assert.strictEqual(V.lookingOf(s), 'south');
  assert.strictEqual(V.lookingOf(sheet('side', { flip: true })), 'east');
});

test('the drawing says its cut, and so does what goes to the AI', () => {
  const s = Object.assign(sheet('top', { pos: 48 }), { id: 'p', letter: 'P', strokes: [], speech: [] });
  assert.ok(V.derive(model, s).some((p) => p.k === 'label' && /cut 4'-0" above ground/.test(p.text)));
  assert.ok(V.derive(model, s).some((p) => p.cut));
  assert.strictEqual(V.packageSheet(model, s).cut.at, 48);
});

test('lengths as they are typed', () => {
  for (const [text, inches] of [["4'", 48], ['4', 48], ["4'-6\"", 54], ["4' 6 1/2\"", 54.5], ['54"', 54], ["-6'", -72], ['1/2"', 0.5], ['4 ft', 48]]) assert.strictEqual(V.parseLength(text), inches, text);
  for (const text of ['', 'four', "4''6", '-']) assert.strictEqual(V.parseLength(text), null, text);
});

console.log(`${n} checks passed.`);
