// Bringing 1.7.0's work over: every line, place and picture arrives, once. Made-up rows. Run: node tests/test_import_17.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/import_17.js');
for (const f of ['units', 'sheets', 'views', 'items', 'geometry', 'annotate', 'drafting', 'model']) require(`../js/core/${f}.js`);
const T = '2026-05-01T10:00:00.000Z', win = { u0: -20, v0: -14.4, w: 40, h: 28.75 };
const sheet = (id, more, rect) => Object.assign({ id, board_id: 'p1', letter: 'A', kind: 'front', def: { how: 'said: “front”' }, name: 'Front', rect: Object.assign({ x: 5, y: 6 }, rect), win,
  strokes: [], speech: [], takes: [], note: '', status: 'draft', reply: '', updated_at: T }, more);
const pts = (...list) => list.map(([u, v]) => [u, v, 0.5]);
const strokes = [
  { id: 'k1', pts: pts([0, 0], [4, 4]), t: 1000, take: 't1' }, { id: 'k2', pts: pts([0, 0], [1, 2]), tool: 'hb', c: 'blue', weight: 'w3', g: 'g1', t: 9000, take: 't1' },
  { id: 'k3', tool: 'note', pts: pts([0, 0], [6, 0]), text: 'steel', h: 1, box: 4, c: 'black' }, { id: 'k4', tool: 'note', pts: pts([6, 0], [6, 0]), text: 'no arrow', h: 1, box: 4 },
  { id: 'k5', tool: 'dim', mode: 'ortho', orient: 'h', pts: pts([0, 0], [10, 0], [5, 3]), h: 1 }, { id: 'k6', tool: 'dim', mode: 'angular', pts: pts([0, 0], [1, 0], [0, 1], [2, 2]), h: 1 },
  { id: 'k7', tool: 'hatch', pattern: 'concrete', bare: true, h: 0.5, pts: pts([0, 0], [4, 0], [4, 4]) }, { id: 'k8', tool: 'scale', pts: pts([0, 0], [0, 8]) },
  { id: 'k9', tool: 'hatch', pattern: 'earth', pts: pts([0, 0]) }, { id: 'k10', pts: pts([1, 1], [2, 2]), odd: 7 },
];
const rows = () => ({
  boards: [{ id: 'p1', name: 'Kite', view: { archived: true }, updated_at: T }, { id: 'gone', name: 'Old', view: { deleted: true }, updated_at: T }, { id: 'bike', name: 'Bike', view: {}, updated_at: T }],
  sheets: [
    sheet('s1', { strokes, speech: [{ t: 2000, take: 't1', text: 'a post' }], takes: [{ id: 't1', ms: 9500, sent: true }, { id: 't2', ms: 5 }], status: 'read', reply: 'ok' },
      { z: 3, named: true, hand: true, type: 'section', cut: { pos: 2 }, back: [{ id: 'b1', c: 'leaf', w: 2, pts: pts([0, 0], [1, 1]) }], lenses: [{ on: 's2', u: 1, v: 1, rx: 2, ry: 2, fit: true }, { on: 'x', u: 0, v: 0, rx: 1, ry: 1 }],
        pics: [{ id: 'm1', kind: 'photo', u: 1, v: 2, w: 3, h: 4, fade: 0.5, type: 'image/png', sent: true, name: 'post' }], wear: { e: 1, m: 2, g: [[[0, 0], [1, 1]]] }, track: true }),
    sheet('s2', { letter: 'A1', kind: 'top', win: { u0: 0, v0: 0, w: 1, h: 1 } }, { on: 's1', see: true, tier: 2, x: 99 }),
    sheet('s3', { letter: null, kind: 'sketch', name: 'Prints' }, { set: { name: 'Set', at: 1, pages: [{ id: 'q1', w: 36, h: 24, k: 48 }, { id: 'q2', w: 36, h: 24 }] } }),
    sheet('s4', {}, { deleted: true }), sheet('s5', { kind: 'view', name: '3-D' }, { cam: { theta: 1, phi: 1, radius: 9 }, ver: 2, pin: true }), sheet('b1', { board_id: 'bike' }),
  ],
  ops: [{ id: 'o1', model_id: 'p1', seq: 1, status: 'accepted', rev: 1, author: 'ai', sheet_id: 's1', op: { op: 'add', id: 'post', strokes: ['k1', 'lost'] }, updated_at: T }],
  notes: [{ id: 'n1', sheet_id: 's1', body: 'bigger', status: 'new', created_at: T }, { id: 'n2', sheet_id: 's4', body: 'was on a deleted sheet', status: 'done', created_at: T }],
});
const kite = () => V.import17.convert(rows()).find((p) => p.project.id === 'p1');

test('projects: names, archived, deleted ones and untouched examples', () => {
  const out = V.import17.convert(rows());
  assert.deepStrictEqual(out.map((p) => [p.project.name, !!p.project.archived, p.untouched]), [['Kite', true, false], ['Bike', false, true]]);
  assert.strictEqual(kite().left, 1);
});
test('a sheet keeps its place, number, look and what it is', () => {
  const { records: r } = kite(), [a, b, c, d] = r.sheets;
  assert.deepStrictEqual([a.number, a.name, a.kind, a.x, a.w, a.h, a.z, a.placed, a.status, a.reply, a.definedBy], ['A', 'Front', 'section', 5, 640, 460, 3, true, 'read', 'ok', 'said: “front”']);
  assert.deepStrictEqual([a.window, a.cut, a.wear, a.lenses.length, a.from17.track], [win, { at: 2 }, { rubbed: 1, moved: 2, ghosts: [[[0, 0], [1, 1]]] }, 1, true]);
  assert.deepStrictEqual([b.liesOn, b.opacity, b.order, b.x, b.window, b.kind, b.name], ['s1', 0.35, 2, 5, win, 'plan', ''], 'what lies on a sheet has its place and window');
  assert.deepStrictEqual([c.kind, c.name, c.set.pages.length, c.set.at], ['prints', 'Prints', 2, 1]);
  assert.deepStrictEqual([d.kind, d.camera.radius, d.version, d.pinned], ['view', 9, 2, true]);
});
test('every line becomes the item it was', () => {
  const { records: r } = kite(), of = (id) => r.items.find((i) => i.id === `s1.${id}`);
  assert.strictEqual(r.items.length, strokes.length + 2);
  assert.deepStrictEqual([of('k2').kind, of('k2').pen, of('k2').color, of('k2').weight, of('k2').group, of('k2').at], ['ink', 'hb', 'blue', 'w3', 'g1', 9000]);
  const note = strokes.find((s) => s.id === 'k3'), h = note.h || 1;
  assert.deepStrictEqual([of('k3').kind, of('k3').leader, of('k3').width, of('k3').caps], ['text', [[0, 0]], 4, true]);
  assert.ok(Math.abs(of('k3').h - h * 0.72) < 1e-4, 'the height of a capital');
  assert.ok(Math.abs(of('k3').at[1] + of('k3').h - h) < 1e-4, 'on the same baseline');
  assert.ok(!of('k4').leader);
  assert.deepStrictEqual([of('k5').a, of('k5').b, of('k5').at, of('k5').orient], [[0, 0], [10, 0], [5, 3], 'h']);
  assert.deepStrictEqual([of('k6').vertex, of('k6').a, of('k6').b, of('k6').at], [[0, 0], [1, 0], [0, 1], [2, 2]]);
  assert.deepStrictEqual([of('k7').kind, of('k7').bare, of('k7').spacing], ['hatch', true, V.hatches.spacing17('concrete', 0.5)]);
  assert.deepStrictEqual([of('k8').kind, of('k8').b], ['measure', [0, 8]]);
  assert.strictEqual(of('k9').from17.stroke.pattern, 'earth', 'a hatch with no area is kept whole');
  assert.strictEqual(of('k10').from17.odd, 7, 'what is not known is kept');
  assert.deepStrictEqual([of('b1').back, of('b1').color, of('b1').width], [true, 'leaf', 2]);
  assert.deepStrictEqual([of('m1').media, of('m1').u, of('m1').opacity], ['m1', 1, 0.5]);
  const order = r.items.slice().sort((a, b) => a.z - b.z).map((i) => i.id);
  assert.deepStrictEqual(order.slice(0, 3), ['s1.b1', 's1.m1', 's1.k1']);
  for (const i of r.items) assert.ok(V.items.known(i.kind) && V.items.box(i), i.id);
});
test('words find their lines; files stay where they are; parts keep their lines', () => {
  const { records: r } = kite(), m = Object.fromEntries(r.media.map((q) => [q.id, q]));
  assert.deepStrictEqual([r.words[0].text, r.words[0].items], ['a post', ['s1.k1']]);
  assert.deepStrictEqual([m.m1.path, m.m1.shared, m.m1.kind], ['s1/m1', true, 'picture']);
  assert.deepStrictEqual([m.t2.path, m.t2.shared, m.t2.from17.path], ['2/p1/t2', undefined, 's1/t2'], 'one never sent gets a place of its own');
  assert.deepStrictEqual(['q1', 'q1-s', 'q1-t', 'q2'].map((k) => m[k].kind), Array(4).fill('page'));
  assert.deepStrictEqual([r.ops[0].op.strokes, r.ops[0].from17.strokes], [['s1.k1'], ['lost']]);
  assert.deepStrictEqual(r.notes.map((n) => [n.sheet, n.status, (n.from17 || {}).sheet]), [['s1', 'new', undefined], [undefined, 'done', 's4']]);
});
test('twice gives the same, alters nothing, and fits the tables', () => {
  const a = rows(), before = JSON.stringify(a), one = V.import17.convert(a), two = V.import17.convert(a);
  assert.strictEqual(JSON.stringify(a), before);
  assert.deepStrictEqual(one, two);
  for (const p of one) for (const [t, list] of Object.entries(p.records)) {
    assert.strictEqual(new Set(list.map((r) => r.id)).size, list.length);
    for (const r of list) assert.deepStrictEqual(V.records.fromRow(t, V.records.toRow(t, r)), r);
  }
});
test('from the device alone, and together with the database', () => {
  const s = (id, more) => Object.assign({ id, letter: 'A', kind: 'front', rect: {}, win, strokes: [{ id: 'mine', pts: pts([0, 0], [1, 1]) }], speech: [], takes: [], updated: '2026-06-01T00:00:00.000Z' }, more);
  const prefs = { projects: [{ id: 'p1', name: 'Kite' }, { id: 'p2', name: 'Two' }], notes: [{ id: 'z', sheet_id: 's1', body: 'here', status: 'new', created_at: T }] };
  const alone = V.import17.fromDevice(prefs, { p1: { sheets: [s('s1')], entries: [] }, p2: { sheets: [s('w', { partial: true })], entries: [] } });
  assert.deepStrictEqual([...alone.waiting], ['p2'], 'a sheet that is only its small picture is not half brought over');
  assert.strictEqual(V.import17.convert(alone.rows)[0].records.notes.length, 1);
  const ids = (mine, theirs) => V.import17.fromDevice(prefs, { p1: { sheets: [mine], entries: [] } }, theirs || rows()).rows.sheets.find((q) => q.id === 's1').strokes.map((q) => q.id);
  assert.strictEqual(ids(s('s1', { dirty: true, seen: '2026-04-01T00:00:00.000Z' })).length, strokes.length + 1, 'changed in both places: every line is kept');
  assert.deepStrictEqual(ids(s('s1', { dirty: true, seen: T })), ['mine'], 'changed only here: what was rubbed out stays out');
  assert.strictEqual(ids(s('s1', { partial: true, strokes: [] })).length, strokes.length);
});
