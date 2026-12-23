// Tools, paper, the past of a sheet, the back and the table. Run: node "03 Projects/Drawing on Vellum/tests/test_table.js"
const assert = require('assert');
const V = require('../js/model.js');
global.VL = V;
for (const f of ['derive', 'ink', 'board', 'overlay', 'frame', 'tools', 'marks', 'look', 'table', 'remove']) Object.assign(V, require(`../js/${f}.js`));
const T = V.tools, M = V.marks, L = V.look;
let n = 0;
const test = (name, run) => { run(); n++; console.log(`ok ${name}`); };
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const line = (id, ...pts) => ({ id, pts: pts.map(([u, v]) => [u, v, 0.5]) });
const sheet = (more) => Object.assign({ id: 'blank-A', kind: 'sheet', rect: { x: 0, y: 0 }, win: { u0: -20, v0: -20, w: 40, h: 28.75 }, strokes: [], made_at: null }, more);

test('ten buttons of your own: unknown and repeated ones go, and there are never more than ten', () => {
  assert.deepStrictEqual(T.own(undefined), T.START);
  assert.deepStrictEqual(T.own(['hb', 'hb', 'spoon', 'toString', 'tri']), ['hb', 'tri']);
  assert.strictEqual(T.own(Object.keys(T.TOOLS)).length, 10);
  assert.strictEqual(T.SHOWN, 5);                 // five beside the usual tools; all ten in full screen
  assert.deepStrictEqual(T.own([]), []);
});
test('the triangle is true at every 15 degrees and keeps the length; a line well off that is left as it is', () => {
  const [a, b] = T.straight([0, 0], [10, 0.5]);
  assert.deepStrictEqual(a, [0, 0]); near(b[1], 0); near(b[0], Math.hypot(10, 0.5));
  const c = T.straight([1, 1], [11, 11.4])[1]; near(c[0] - 1, c[1] - 1);
  const at = Math.PI / 180 * 7.5, d = T.straight([0, 0], [Math.cos(at) * 10, Math.sin(at) * 10])[1]; near(d[1], Math.sin(at) * 10);
});
test('the French curve takes the shake out of a line and keeps its ends', () => {
  const shaky = Array.from({ length: 60 }, (_, i) => [i, 10 * Math.sin(i / 20) + (i % 2 ? 0.8 : -0.8), 0.5]), fair = T.smooth(shaky);
  assert.deepStrictEqual([fair[0].slice(0, 2), fair[fair.length - 1].slice(0, 2)], [shaky[0].slice(0, 2), shaky[59].slice(0, 2)]);
  const bend = (p) => p.slice(1, -1).reduce((m, q, i) => m + Math.abs(p[i][1] - 2 * q[1] + p[i + 2][1]), 0);
  assert.ok(bend(fair) < bend(shaky) / 8);
});
test('a cut rubs out only what is touched (the shield’s openings use it); the first piece keeps the name of the line', () => {
  const { list, cut } = T.cut([line('a', [0, 0], [10, 0]), line('b', [0, 5], [10, 5])], [5, 0], 1);
  assert.deepStrictEqual([cut, list.map((s) => s.id)], [1, ['a', 'a~1', 'b']]);
  near(list[0].pts[1][0], 4, 0.4); near(list[1].pts[0][0], 6, 0.4);
  assert.ok(list.every((s) => s.pts.every((p) => p.length === 3)));
  assert.strictEqual(T.cut([line('a', [0, 0], [1, 0])], [0.5, 0], 2).list.length, 0, 'a short line goes altogether');
});
test('a line remembers its tool; the red pencil is as it always was, and the AI is told of the others', () => {
  assert.strictEqual(T.lineOf(line('a', [0, 0], [1, 1])), null);
  assert.strictEqual(T.lineOf({ tool: 'tri', pts: [] }), null);
  assert.strictEqual(T.lineOf({ tool: 'bold', pts: [] }).name, 'Pen 0.70');
  const s = sheet({ kind: 'top', strokes: [line('a', [0, 0], [10, 0]), Object.assign(line('b', [0, 5], [10, 5]), { tool: 'bold' })] });
  const said = V.packageSheet({ parts: [] }, s).strokes;
  assert.deepStrictEqual(said.map((q) => q.drawn_with), [undefined, 'Pen 0.70 (what is cut through)']);
});
test('use ages a sheet: rubbing out, moving and versions, never past worn', () => {
  const s = sheet();
  near(M.age(s, 0), 0.25);
  M.worn(s, { erased: [line('a', [0, 0], [10, 0])] });
  assert.deepStrictEqual([s.rect.wear.e, s.rect.wear.g.length], [1, 1]);
  for (let i = 0; i < 40; i++) M.worn(s, { erased: [line('a', [0, i / 10], [10, 0])] });
  for (let i = 0; i < 40; i++) M.worn(s, { moved: 1 });
  assert.ok(s.rect.wear.g.length === M.GHOSTS && M.age(s, 0) > 0.6);
  assert.ok(M.age(Object.assign(s, { made_at: 1 }), 400) <= 0.95);
  assert.ok(M.dust(s, [5, 0], 30) && !s.rect.wear.g.length && s.rect.wear.e === 41, 'the brush takes the ghosts, not the age');
});
test('shading is on the back: mirrored where it is put, never among the lines, and rubbed out on its own', () => {
  const s = sheet({ strokes: [line('a', [-10, 0], [10, 0])] }), at = M.mirror(s.win, [-15, 2]);
  assert.deepStrictEqual(at, [15, 2]);
  M.shade(s, M.settled({ id: 'k', c: 'brick', w: 2, pts: [[-15, 2], [0, 2.001], [15, 2]] }, s.win));
  assert.deepStrictEqual([s.rect.back[0].pts.length, s.strokes.length], [2, 1]);
  assert.strictEqual(M.rubBack(s, [0, 2], 1), 1);
  assert.deepStrictEqual([s.rect.back.length, s.strokes.length], [2, 1]);
  assert.ok(!JSON.stringify(V.packageSheet({ parts: [] }, s)).includes('brick'), 'it is not sent to the AI');
});
test('saying what a sheet is moves its origin, and pictures, shading and ghosts go with the lines', () => {
  const s = sheet({ strokes: [line('a', [0, 0], [10, 0])], rect: { x: 0, y: 0, pics: [{ id: 'p', u: 0, v: 0, w: 4, h: 3 }], back: [{ id: 'b', c: 'sky', w: 1, pts: [[0, 0], [5, 5]] }], wear: { g: [[[0, 0], [1, 1]]] }, test: { kind: 'rain', dry: { u: 0, v: 0, w: 2, h: 1 }, result: {} } } });
  const before = Object.assign({}, s.win);
  V.reframe(s, 'front'); M.follow(s, before);
  const [u, v] = s.strokes[0].pts[0];
  assert.ok(Math.hypot(u, v) > 1, 'the origin did move');
  for (const p of [[s.rect.pics[0].u, s.rect.pics[0].v], s.rect.back[0].pts[0], s.rect.wear.g[0][0], [s.rect.test.dry.u, s.rect.test.dry.v]]) { near(p[0], u, 0.011); near(p[1], v, 0.011); }
  assert.strictEqual(s.rect.test.result, undefined);
});
test('two copies of a sheet keep the shading of both and the more worn past', () => {
  const m = M.mergeRect({ back: [{ id: 'a' }], wear: { e: 3, m: 1 } }, { back: [{ id: 'a' }, { id: 'b' }], wear: { e: 1, m: 4, g: [[[0, 0]]] }, paper: 'trace' });
  assert.deepStrictEqual([m.back.map((b) => b.id), m.wear.e, m.wear.m, m.wear.g.length, m.paper], [['b', 'a'], 3, 4, 1, 'trace']);
  assert.strictEqual(M.mergeRect({ paper: 'mylar' }, { paper: 'trace' }).paper, undefined);
  assert.deepStrictEqual(M.mergeRect({}, {}), {});
});
test('a deleted sheet keeps no shading, past, paper or test', () => {
  const s = sheet({ rect: { x: 0, y: 0, back: [1], wear: { e: 1 }, paper: 'trace', test: {} } });
  V.wipe(s);
  assert.deepStrictEqual(s.rect, { x: 0, y: 0, deleted: true });
});
test('the torn edge is the same every time, stays in its frame, and tears more with age', () => {
  const cuts = (age) => { let all = 0; for (let i = 0; i < 40; i++) all += L.outline(640, 460, age, 1, L.seedOf(`s${i}`)).cuts.length; return all; };
  assert.deepStrictEqual(L.outline(640, 460, 0.5, 1, 9), L.outline(640, 460, 0.5, 1, 9));
  for (let i = 0; i < 40; i++) for (const p of L.outline(640, 460, 0.95, 1.3, i + 1).pts) assert.ok(p[0] >= 0 && p[0] <= 640 && p[1] >= 0 && p[1] <= 460, String(p));
  assert.ok(cuts(0.25) < cuts(0.6) && cuts(0.6) < cuts(0.95));
  assert.strictEqual(L.paperOf(sheet({ rect: { paper: 'spoon' } })), 'vellum');
});
test('the table has edges that grow for a sheet and draw back, and the tools keep clear of the sheets', () => {
  const home = V.table.want([]), far = sheet({ rect: { x: 2400, y: 1500 } }), t = V.table.want([sheet(), far]);
  assert.ok(t.x1 > home.x1 && t.y1 > home.y1 && t.x0 === home.x0);
  const now = Object.assign({}, home);
  assert.ok(V.table.ease(now, t, 0.2) && now.x1 > home.x1 && now.x1 < t.x1);
  while (V.table.ease(now, t, 0.2));
  assert.deepStrictEqual(now, t);
  for (const [id, x, y] of V.table.spots(t)) {
    assert.ok(x > 2400 + 640 || y > 1500 + 494, `${id} lies on a sheet`);
    assert.strictEqual(V.table.touch(t, [x + 30, y + 4], 5), id);
  }
  const c = V.table.chestAt(t);
  assert.strictEqual(V.table.touch(t, [c.x + 10, c.y + 10], 5), 'chest');
  assert.strictEqual(V.table.touch(t, [100, 700], 5), null);
});
console.log(`${n} checks passed`);
