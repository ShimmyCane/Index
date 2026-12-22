// Panel frames, the save light and the 3-D files. Run: node "03 Projects/Drawing on Vellum/tests/test_frame.js"
const assert = require('assert');
require('../js/model.js');
const V = require('../js/derive.js');
global.VL = V;
for (const f of ['frame', 'autosave', 'export3d']) Object.assign(V, require(`../js/${f}.js`));
const F = V.frame, A = V.autosave, E = V.export3d;
let n = 0;
const test = (name, run) => { run(); n++; console.log(`ok ${name}`); };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('stretching a drawing keeps its scale and its upper left; a view only changes shape', () => {
  const s = { kind: 'front', rect: { x: 0, y: 0 }, win: { u0: -20, v0: -24, w: 40, h: 28.75 } }, v = { kind: 'view', rect: { x: 0, y: 0 } };
  F.stretch(new Map([[s, { w: 640, h: 460, win: s.win }], [v, { w: 640, h: 460, win: null }]]), 1280, 460);
  assert.deepStrictEqual([s.rect.w, s.rect.h, s.rect.hand, s.win.u0, s.win.v0], [1280, 460, true, -20, -24]);
  near(s.win.w, 80); near(s.win.h, 28.75);
  assert.deepStrictEqual([v.rect.w, v.rect.hand], [1280, undefined]);
  F.stretch(new Map([[s, { w: 640, h: 460, win: s.win }]]), 1, 1);
  assert.deepStrictEqual([s.rect.w, s.rect.h], [F.LEAST.w, F.LEAST.h]);
});
test('sliding and zooming a window: the point under the finger stays put', () => {
  const win = { u0: -20, v0: -10, w: 40, h: 20 };
  assert.deepStrictEqual(F.shift(win, 5, -2), { u0: -25, v0: -8, w: 40, h: 20 });
  const z = F.shift(win, 0, 0, 2, [0, 5]);
  near(z.w, 20); near((0 - z.u0) / z.w, (0 - win.u0) / win.w); near((5 - z.v0) / z.h, (5 - win.v0) / win.h);
});
test('a drawing placed by hand is not refitted when the model grows', () => {
  const model = { parts: [{ id: 'a', shape: 'box', center: [0, 0, 50], size: [100, 10, 100] }] }, win = { u0: 0, v0: 0, w: 10, h: 7 };
  assert.strictEqual(V.growWindow(model, { kind: 'front', rect: { hand: true }, win }), win);
  const grown = V.growWindow(model, { kind: 'front', rect: { w: 1000, h: 250 }, win });
  near(grown.w / grown.h, 4);
});
test('the model moves under the drawing: strokes stay on the screen and take its inches', () => {
  const win = { u0: -20, v0: -10, w: 40, h: 20 }, s = [{ id: 's', pts: [[0, 0, 0.5], [10, 5, 0.7]] }], to = F.shift(win, 5, -2, 2);
  const moved = F.carry(s, win, to), at = (p, w) => [(p[0] - w.u0) / w.w, (p[1] - w.v0) / w.h];
  moved[0].pts.forEach((p, i) => { at(p, to).forEach((x, j) => near(Math.round(x * 1e3), Math.round(at(s[0].pts[i], win)[j] * 1e3))); assert.strictEqual(p[2], s[0].pts[i][2]); });
  assert.deepStrictEqual(s[0].pts[1], [10, 5, 0.7], 'the original is left alone');
});
test('grids: the drawing zooms only when the squares would not show', () => {
  const win = { u0: -20, v0: -10, w: 40, h: 20 };
  assert.strictEqual(F.forGrid(win, 2), win);
  assert.deepStrictEqual(F.forGrid(win, 1200), { u0: -14400, v0: -7200, w: 28800, h: 14400 });
  assert.deepStrictEqual([F.gridSize(100, 'ft'), F.gridSize(500, 'ft'), F.gridSize(1.5, 'in'), F.gridSize('', 'in'), F.gridSize(-2, 'ft')], [1200, 1200, 1.5, 0, 0]);
  const step = (w) => V.derive({ parts: [] }, { kind: 'sketch', rect: {}, win: { u0: 0, v0: 0, w, h: w } })[0].step;
  assert.deepStrictEqual([step(40), step(300), step(1000), step(28800)], [2, 12, 60, 1200]);
});
test('see-through', () => {
  assert.strictEqual(F.paper({}), 1); assert.strictEqual(F.paper({ see: true }), 0.35); assert.strictEqual(F.ink({ see: true }), 1);
  assert.deepStrictEqual(F.fade({ x: 1 }, 0.5), { x: 1, see: true, fade: 0.5 });
  assert.deepStrictEqual(F.fade({ see: true, fade: 0.5 }, 1), { see: false });
});
test('the save light: green, yellow, red', () => {
  const good = { signedIn: true, online: true, error: '', since: 0, storage: true, warnings: [], time: 1e6, saved: 1e6 };
  const light = (x) => { const l = A.light(Object.assign({}, good, x)); return `${l.level} ${l.text}`; };
  assert.strictEqual(light({}), 'on AUTOSAVE ON');
  assert.strictEqual(light({ since: 1e6 - 30000 }), 'on AUTOSAVE ON');
  for (const x of [{ signedIn: false }, { online: false }, { error: 'no' }, { since: 1e6 - A.LATE - 1 }]) assert.strictEqual(light(x), 'local LOCAL ONLY');
  for (const x of [{ storage: false }, { warnings: ['big'] }, { warnings: ['big'], signedIn: false }]) assert.strictEqual(light(x), 'issues ISSUES');
  const s = { letter: 'A', strokes: [{ pts: { length: A.SHEET_POINTS + 1 } }] };
  assert.strictEqual(A.warnings([s], 10).length, 1);
  assert.strictEqual(A.warnings([], A.PARTS + 1).length, 1);
  assert.deepStrictEqual(A.warnings([{ strokes: [] }], 10), []);
});
test('saving waits for a pause, but never past a minute', () => {
  assert.strictEqual(A.wait(5000, 5000), A.QUIET);
  assert.strictEqual(A.wait(64000, 5000), 1000);
  assert.strictEqual(A.wait(99000, 5000), 0);
});
const meshes = [{ id: 'a', name: 'left ear', color: 'red', rgb: [1, 0, 0], opacity: 1, tris: [0, 0, 0, 10, 0, 0, 0, 0, 10] }, { id: 'b', name: 'window', color: 'glass', rgb: [0, 0, 1], opacity: 0.45, tris: [0, 0, 0, 0, 5, 0, 5, 0, 0] }];
test('DXF: pairs of lines, a layer for each part name, real inches', () => {
  const t = E.dxf(meshes), lines = t.trimEnd().split('\r\n');
  assert.strictEqual(lines.length % 2, 0);
  assert.strictEqual(lines.filter((x) => x === '3DFACE').length, 2);
  assert.ok(lines.includes('LEFT_EAR') && lines.includes('WINDOW'));
});
test('GLB: sizes add up, metres, y up', () => {
  const b = E.glb(meshes), v = new DataView(b.buffer), len = v.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(b.slice(20, 20 + len)));
  assert.strictEqual(v.getUint32(8, true), b.length);
  assert.deepStrictEqual(doc.nodes.map((x) => x.name), ['left ear', 'window']);
  near(Math.round(doc.accessors[0].max[1] * 1e4) / 1e4, 0.254);
  assert.strictEqual(doc.materials[1].alphaMode, 'BLEND');
});
test('names and JSON', () => {
  assert.strictEqual(E.fileName('Rabbit Skates', 2, 'dxf'), 'rabbit-skates-v2.dxf');
  assert.strictEqual(JSON.parse(E.json([{ id: 'a' }], { version: 2 })).parts[0].id, 'a');
});
console.log(`${n} tests passed`);
