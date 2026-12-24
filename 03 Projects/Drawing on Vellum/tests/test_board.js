// The camera, what is under a finger, kept pictures, the table and the 3-D angle. Run: node --test tests/test_board.js
const { test } = require('node:test'), assert = require('node:assert');
const V = {};
for (const f of ['core/units', 'core/model', 'core/sheets', 'core/views', 'core/items', 'board/camera', 'board/table', 'board/sizes', 'board/orbit', 'board/export3d']) Object.assign(V, require(`../js/${f}.js`));
globalThis.VL = Object.assign(globalThis.VL || {}, V);
const C = V.camera, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const sheet = (o) => V.sheets.make(Object.assign({ id: 'a', kind: 'sketch', x: 0, y: 0, w: 640, h: 460 }, o));

test('zooming keeps the point under the pointer where it is', () => {
  const c = { x: 100, y: 50, zoom: 0.5 }, at = [300, 200], was = C.toTable(c, ...at), z = C.zoomBy(c, 2, at);
  assert.strictEqual(z.zoom, 1);
  C.toTable(z, ...at).forEach((n, i) => near(n, was[i]));
});
test('two fingers slide and zoom together: each stays on its own place', () => {
  const c = { x: 0, y: 0, zoom: 1 }, z = C.pinch(c, { c: [200, 200], d: 100 }, { c: [260, 180], d: 150 });
  near(z.zoom, 1.5);
  C.toTable(z, 260, 180).forEach((n, i) => near(n, C.toTable(c, 200, 200)[i]));
});
test('fit shows every sheet clear of what covers the board', () => {
  const list = [sheet({}), sheet({ id: 'b', x: 2000, y: 900 })], room = { left: 0, top: 0, right: 300, bottom: 80 }, size = { w: 1200, h: 800 }, c = C.fitSheets(list, size, room);
  for (const s of list) {
    const f = C.frame(c, s, 1, false);
    assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 900 && f.y + f.h <= 720, JSON.stringify(f));
  }
});
test('what is under a finger: the top sheet, its bar, its arrow, or the table', () => {
  const list = [sheet({ z: 1 }), sheet({ id: 'b', x: 300, z: 2 }), sheet({ id: 'c', x: 2000, folded: true, z: 3 })], c = { x: 0, y: 0, zoom: 1 };
  const hit = (x, y) => { const h = C.hit(list, [x, y], c, 1, false); return h && [h.sheet.id, h.part]; };
  assert.deepStrictEqual(hit(100, 200), ['a', 'body']);
  assert.deepStrictEqual(hit(400, 200), ['b', 'body']);
  assert.deepStrictEqual(hit(100, 10), ['a', 'bar']);
  assert.deepStrictEqual(hit(930, 10), ['b', 'fold']);
  assert.strictEqual(hit(2100, 200), null, 'a folded sheet has no body');
  assert.strictEqual(hit(1500, 1500), null);
});
test('a corner is taken outside the drawing, never over it', () => {
  const f = C.frame({ x: 0, y: 0, zoom: 1 }, sheet({}), 1, false), y = f.y + f.h;
  assert.strictEqual(C.corner(f, f.x + f.w - 6, y - 6, 20), null);
  assert.deepStrictEqual(C.corner(f, f.x + f.w + 6, y + 6, 20), [1, 1]);
  assert.deepStrictEqual(C.corner(f, f.x - 6, y + 6, 20), [-1, 1]);
});
test('stretching shows more of the drawing at the same scale', () => {
  const s = sheet({}), f = C.stretch(s, [1, 1], 200, 100);
  near(f.window.w / f.w, s.window.w / s.w);
  near(f.window.u0, s.window.u0);
  assert.deepStrictEqual([f.w, f.h], [840, 560]);
  const least = C.stretch(s, [1, 1], -9999, -9999);
  assert.deepStrictEqual([least.w, least.h], [V.sheets.LEAST.w, V.sheets.LEAST.h]);
});
test('a kept picture is the smallest that looks sharp; close up there is none', () => {
  const at = (w) => V.sizes.STEPS[V.sizes.stepFor(w)];
  assert.deepStrictEqual([at(100), at(330), at(700), at(1500), at(3000)], [320, 320, 800, 1600, undefined]);
});
test('a line added on top is told from any other change', () => {
  const a = { id: 1, kind: 'ink' }, b = { id: 2, kind: 'ink' }, c = { id: 3, kind: 'ink' };
  assert.strictEqual(V.sizes.grown([a, b], [a, b, c]), 1);
  assert.strictEqual(V.sizes.grown([a, b], [b, a, c]), -1);
  assert.strictEqual(V.sizes.grown([a, b], [a]), -1);
  assert.strictEqual(V.sizes.grown([a], [a, { id: 4, kind: 'picture' }]), -1, 'a picture goes under the lines');
});
test('the table grows to hold the sheets and does not shrink under its own size', () => {
  const H = V.table.HOME, e = V.table.edges([sheet({ x: 9000, y: 9000 })]), none = V.table.edges([]);
  assert.ok(e.x1 > 9640 && e.y1 > 9460, JSON.stringify(e));
  assert.deepStrictEqual(none, V.table.edges([sheet({ x: (H.x0 + H.x1) / 2 - 320, y: (H.y0 + H.y1) / 2 - 230 })]));
});
test('turning a 3-D view: the named angles look from where they say', () => {
  const O = V.orbit, at = [0, 0, 0], from = (id) => { const a = O.ANGLES.find((q) => q[0] === id); return O.eye({ theta: a[2], phi: a[3], radius: 10, pan: [0, 0, 0] }, at); };
  near(from('front')[2], 10); near(from('side')[0], 10); near(from('back')[2], -10); assert.ok(from('top')[1] > 9.9);
  const c = O.whole(null, 20), d = O.slide(c, 30, 0, 600);
  assert.ok(d.pan.some((n) => n !== 0));
  near(O.zoom(c, 2).radius, c.radius / 2);
});

const MESHES = [{ id: 'p1', name: 'Mur porteur é', color: 'wood', rgb: [0.8, 0.7, 0.5], opacity: 1, tris: [0, 0, 0, 10, 0, 0, 0, 0, 12] }, { id: 'p2', name: 'Pane', color: 'glass', rgb: [0.6, 0.8, 0.9], opacity: 0.45, tris: [0, 0, 0, 0, 5, 0, 0, 0, 5] }];
test('DXF: faces on a layer for each part, with z up', () => {
  const t = V.export3d.dxf(MESHES).split('\r\n');
  assert.strictEqual(t.filter((l) => l === '3DFACE').length, 2);
  assert.ok(t.includes('MUR_PORTEUR_E') && t.includes('PANE') && t.includes('AC1009'));
  assert.deepStrictEqual(t.slice(-3), ['0', 'EOF', '']);
});
test('GLB: a well-formed file in metres with y up', () => {
  const b = V.export3d.glb(MESHES), v = new DataView(b.buffer), size = v.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(b.slice(20, 20 + size)));
  assert.strictEqual(new TextDecoder().decode(b.slice(0, 4)), 'glTF');
  assert.strictEqual(v.getUint32(8, true), b.length);
  assert.strictEqual(b.length % 4, 0);
  assert.strictEqual(v.getUint32(20 + size, true), doc.buffers[0].byteLength);
  const box = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
  near(box.max[0], 0.254, 1e-6); near(box.max[1], 0.3048, 1e-6);
  assert.deepStrictEqual(doc.materials.map((m) => m.alphaMode), [undefined, 'BLEND']);
});
test('JSON and the file name', () => {
  assert.deepStrictEqual(JSON.parse(V.export3d.json([{ id: 'x' }], { version: 2 })).parts, [{ id: 'x' }]);
  assert.strictEqual(V.export3d.fileName('Bird Feeder / é', 3, 'glb'), 'bird-feeder-e-v3.glb');
});
