// Run: node "03 Projects/Drawing on Vellum/tests/test_core.js"
const assert = require('assert');
const V = require('../js/model.js');
require('../js/derive.js');
require('../js/ink.js');
const THREE = require('../vendor/three/three.min.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };
const near = (a, b, what, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b}`);
const line = (id, a, b, steps = 12) => ({ id, pts: Array.from({ length: steps + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps, 0.5]) });
const loop = (id, pts) => ({ id, pts: pts.slice(1).flatMap((p, i) => line('', pts[i], p, 8).pts) });
const circle = (id, c, r) => ({ id, pts: Array.from({ length: 41 }, (_, i) => [c[0] + r * Math.cos(i / 40 * 2 * Math.PI), c[1] + r * Math.sin(i / 40 * 2 * Math.PI), 0.5]) });
const feeder = V.replay(V.seedEntries('birdfeeder'));

test('the starting inventions build, and nothing in them floats', () => {
  for (const [key, count] of [['birdfeeder', 16], ['bike', 33], ['blank', 0]]) {
    const m = V.replay(V.seedEntries(key));
    assert.deepStrictEqual([m.parts.length, m.skipped, V.floating(m)], [count, [], []], key);
  }
});

test('a part with nothing under it is found', () => {
  const m = V.applyOp(feeder, { op: 'add', id: 'loose', shape: 'ball', center: [20, 0, 20], d: 2 });
  assert.deepStrictEqual(V.floating(m), ['loose']);
  assert.deepStrictEqual(V.floating(V.applyOp(m, { op: 'add', id: 'stalk', shape: 'rod', from: [20, 0, 0], to: [20, 0, 19], d: 1 })), []);
});

test('bad parts are refused in plain words', () => {
  for (const [op, why] of [
    [{ op: 'add', id: 'a', shape: 'sphere' }, /a part is one of/],
    [{ op: 'add', id: 'a', shape: 'rod', from: [0, 0, 0], to: [0, 0, 0], d: 1 }, /some length/],
    [{ op: 'add', id: 'a', shape: 'box', center: [0, 0, 0], size: [1, 0, 1] }, /size/],
    [{ op: 'add', id: 'a', shape: 'ring', center: [0, 0, 0], axis: 'x', d: 4, t: 3 }, /half its width/],
    [{ op: 'add', id: 'post', shape: 'ball', center: [0, 0, 0], d: 1 }, /already exists/],
    [{ op: 'add', id: 'a', shape: 'ball', center: [0, 0, 0], d: 1, color: 'pink' }, /color is one of/],
    [{ op: 'modify', id: 'post', set: { d: -1 } }, /over 0/],
    [{ op: 'delete', id: 'nothing' }, /there is no/],
  ]) assert.throws(() => V.applyOp(feeder, op), why);
});

test('accept makes a revision and undo returns the exact earlier model', () => {
  let entries = V.seedEntries('birdfeeder').concat({ id: 'p1', seq: 99, status: 'proposed', rev: null, op: { op: 'add', id: 'perch-2', shape: 'rod', from: [-8, 6, 10.5], to: [8, 6, 10.5], d: 0.75 } });
  const before = JSON.stringify(V.replay(entries));
  assert.ok(V.withProposals(entries).added.has('perch-2'));
  entries = V.accept(entries, ['p1']).entries;
  assert.deepStrictEqual([V.revision(entries), V.replay(entries).parts.length], [1, 17]);
  assert.strictEqual(JSON.stringify(V.replay(V.undo(entries))), before);
});

test('front, side and top agree about a board, to the inch', () => {
  const m = V.applyOp(V.emptyModel(), { op: 'add', id: 'b', shape: 'box', center: [2, 3, 5], size: [8, 6, 10] });
  const seen = (kind) => { const pts = V.derive(m, { kind, win: { u0: -20, v0: -20, w: 40, h: 28.75 } }).find((p) => p.id === 'b').pts; return [0, 1].map((i) => [Math.min(...pts.map((q) => q[i])), Math.max(...pts.map((q) => q[i]))]); };
  assert.deepStrictEqual(seen('front'), [[-2, 6], [-10, 0]]);
  assert.deepStrictEqual(seen('side'), [[0, 6], [-10, 0]]);
  assert.deepStrictEqual(seen('top'), [[-2, 6], [-6, 0]]);
});

test('nearer parts are painted over farther ones', () => {
  const order = (kind) => V.derive(feeder, { kind, win: V.defaultWindow(feeder, { kind }) }).filter((p) => p.id).map((p) => p.id);
  assert.ok(order('front').indexOf('perch') > order('front').indexOf('post'));
  assert.ok(order('top').indexOf('roof-left') > order('top').indexOf('tray'));
});

test('turned parts match what three.js draws', () => {
  const turn = [20, -30, 40];
  const obj = new THREE.Object3D();
  obj.rotation.set(...turn.map((d) => d * Math.PI / 180));
  const want = new THREE.Vector3(3, 1, 2).applyQuaternion(obj.quaternion);
  V.rotate([3, 1, 2], turn).forEach((got, i) => near(got, want.getComponent(i), 'axis ' + i, 1e-9));
});

test('a ring seen face on has a hole, and edge on does not', () => {
  const m = V.applyOp(V.emptyModel(), { op: 'add', id: 'r', shape: 'ring', center: [0, 0, 10], axis: 'x', d: 10, t: 1 });
  const of = (kind) => V.outline(V.VIEWS[kind], m.parts[0]);
  assert.ok(of('side').hole && !of('front').hole);
});

test('a sheet window only grows', () => {
  const sheet = { kind: 'front', win: V.defaultWindow(feeder, { kind: 'front' }) };
  assert.strictEqual(V.growWindow(feeder, sheet), sheet.win);
  const bigger = V.applyOp(feeder, { op: 'add', id: 'tall', shape: 'rod', from: [0, 0, 0], to: [0, 0, 90], d: 1 });
  const win = V.growWindow(bigger, sheet);
  assert.ok(win.h > sheet.win.h && win.v0 < -90 && win.u0 <= sheet.win.u0);
  near(win.w / win.h, 640 / 460, 'shape of the window');
});

test('strokes are read as lines, circles and boxes at any size', () => {
  for (const scale of [1, 8]) {
    const s = (pts) => pts.map((q) => q.map((k) => k * scale));
    assert.strictEqual(V.classify(line('a', ...s([[0, 0], [10, 0]])), 0.3 * scale).shape, 'line');
    assert.strictEqual(V.classify(circle('b', [0, 0], 5 * scale), 0.3 * scale).shape, 'circle');
    assert.strictEqual(V.classify(loop('c', s([[0, 0], [8, 0], [8, 8], [0, 8], [0, 0.2]])), 0.3 * scale).shape, 'box');
    assert.strictEqual(V.classify(loop('d', s([[0, 0], [16, 0], [16, 5], [0, 5], [0, 0.2]])), 0.3 * scale).shape, 'box');
  }
});

test('the package for the AI gives model inches and the parts a stroke touches', () => {
  const sheet = { id: 'birdfeeder-front', kind: 'front', win: V.defaultWindow(feeder, { kind: 'front' }), speech: [{ t: 2000, take: 't1', text: 'a second perch' }],
    strokes: [Object.assign(line('s1', [-1, -5], [-9, -5]), { take: 't1', t: 1500 }), circle('s2', [6, -12], 2), Object.assign(line('s3', [0, 0], [3, 0]), { built: true })] };
  const pkg = V.packageSheet(feeder, sheet);
  assert.deepStrictEqual([pkg.view, pkg.strokes.length], ['front', 2]);
  assert.deepStrictEqual([pkg.strokes[0].from, pkg.strokes[0].to, pkg.strokes[0].touches.from[0]], [{ x: -1, z: 5 }, { x: -9, z: 5 }, 'post']);
  assert.deepStrictEqual([pkg.strokes[1].shape, pkg.strokes[1].center, pkg.strokes[1].d], ['circle', { x: 6, z: 12 }, 4]);
  assert.deepStrictEqual(pkg.said[0].while_drawing, ['s1']);
  assert.deepStrictEqual(V.packageSheet(feeder, { kind: 'top', win: sheet.win, strokes: [line('t', [0, -4], [5, -4])] }).strokes[0].from, { x: 0, y: 4 });
});

test('a reply is checked operation by operation', () => {
  const r = V.readReply(feeder, '```json\n{"reply":"ok","operations":[{"op":"add","id":"x","shape":"ball","center":[0,0,50],"d":1},{"op":"add","id":"y","shape":"ball"}]}\n```');
  assert.deepStrictEqual([r.ops.length, r.refused.length, r.reply], [1, 1, 'ok']);
});

test('the checker saves only proposals, refuses bad parts and warns about floating ones', () => {
  const { build } = require('../tools/check_ops.js');
  const reply = JSON.stringify({ reply: "A bell; it's here $vl$.", operations: [
    { op: 'add', id: 'bell', shape: 'ball', center: [30, 0, 30], d: 2, sheet: 'B' },
    { op: 'add', id: 'bad', shape: 'cube' }] });
  const out = build(V.seedEntries('birdfeeder'), reply, 'birdfeeder', ['A', 'B'], 'r1');
  assert.deepStrictEqual([out.ops.length, out.refused.length, out.warnings], [1, 1, ['nothing is holding up bell']]);
  assert.ok(out.sql.includes("'proposed'") && !out.sql.includes("'accepted'") && out.sql.includes("status = 'read'"));
  assert.ok(out.sql.includes('$vlx$'), 'the quoting tag avoids the text inside');
  assert.ok(out.sql.includes('$vl$birdfeeder-B$vl$') && out.sql.includes('where id in ($vl$birdfeeder-A$vl$, $vl$birdfeeder-B$vl$)'), 'each row goes to its lettered sheet');
});

test('lengths print as feet and inches', () => {
  assert.deepStrictEqual([192, 4.5, 80, 0].map(V.formatLength), ['16\'-0"', '4 1/2"', '6\'-8"', '0"']);
});

test('sheets are lettered A to Z, then A1', () => {
  assert.deepStrictEqual([0, 1, 25, 26, 27, 52].map(V.letter), ['A', 'B', 'Z', 'A1', 'B1', 'A2']);
  for (const i of [0, 25, 26, 77]) assert.strictEqual(V.letterIndex(V.letter(i)), i);
});

test('what is said or typed defines a sheet', () => {
  const read = (s) => { const d = V.readDefinition(s); return d && [d.kind, d.letter]; };
  for (const [words, want] of [
    ['This is a plan.', ['top', null]], ['this is an elevation', ['front', null]], ['Front elevation.', ['front', null]],
    ['this is the side view of the feeder', ['side', null]], ['sheet B is a plan', ['top', 'B']], ['Sheet a one is a side elevation', ['side', 'A1']],
    ['sheet bee is a plan', ['top', 'B']], ['This is sheet C. It is a front view', ['front', 'C']], ['okay this is a plan. no, this is a side elevation', ['side', null]],
    ['the plan is to add a perch', null], ['this is a front leg', null], ['this is not a plan', null], ['hang a ball under the tray', null],
  ]) assert.deepStrictEqual(read(words), want, words);
});

test('defining a sheet puts the origin in place without moving the drawing', () => {
  const sheet = { kind: 'sheet', win: V.defaultWindow(V.emptyModel(), { kind: 'sheet' }), strokes: [line('s', [-4, 6], [4, 6])] };
  const onPaper = (s) => s.strokes[0].pts.map((p) => [(p[0] - s.win.u0) / s.win.w, (p[1] - s.win.v0) / s.win.h]);
  for (const [kind, ground] of [['front', 0.86], ['top', 0.5]]) {
    const s = JSON.parse(JSON.stringify(sheet)), before = onPaper(s);
    V.reframe(s, kind);
    onPaper(s).forEach((p, i) => { near(p[0], before[i][0], 'across', 0.001); near(p[1], before[i][1], 'down', 0.001); });
    near(-s.win.v0 / s.win.h, ground, `${kind} origin`);
  }
  const s = JSON.parse(JSON.stringify(sheet)), before = onPaper(s);
  V.rescale(s, 80);
  onPaper(s).forEach((p, i) => near(p[1], before[i][1], 'same place', 0.001));
  near(s.strokes[0].pts[0][0], -8, 'twice the paper, twice the inches');
});

test('the board package lists every sheet with something on it, by letter', () => {
  const sheet = (letter, kind, extra) => Object.assign({ id: letter, letter, kind, win: { u0: -20, v0: -14, w: 40, h: 28.75 }, strokes: [], speech: [], note: '' }, extra);
  const pkg = V.packageBoard(feeder, [sheet('A1', 'sketch', { note: 'idea' }), sheet('B', 'front', { def: { how: 'said: “this is an elevation”' }, strokes: [line('l', [0, -2], [5, -2])] }), sheet('C', 'top'), sheet(null, 'view', { note: 'x' })], 'Feeder');
  assert.deepStrictEqual(pkg.sheets.map((s) => [s.sheet, s.definition]), [['B', 'front elevation'], ['A1', 'sketch']]);
  assert.strictEqual(pkg.sheets[0].defined_by, 'said: “this is an elevation”');
  assert.strictEqual(pkg.model.parts.length, 16);
});

console.log(`${n} tests passed`);
