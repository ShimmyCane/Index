// node "03 Projects/Drawing on Vellum/tests/test_core.js"
const assert = require('assert');
require('../js/ink.js');
const V = require('../js/model.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };
const seed = V.seedEntries();
const room = V.replay(seed);
const plan = { id: 'p', kind: 'plan' }, south = { id: 'e', kind: 'elevation', face: 'south' }, section = { id: 's', kind: 'section' };
const line = (id, a, b) => ({ id, pts: Array.from({ length: 12 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 11, a[1] + (b[1] - a[1]) * i / 11, 0.5]) });
const volume = (bs) => bs.reduce((s, b) => s + b.dimensions[0] * b.dimensions[1] * b.dimensions[2], 0);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} is not ${b}`);

test('first room replays with nothing skipped', () => {
  assert.deepStrictEqual([room.walls.length, room.openings.length, room.floors.length, room.skipped.length], [4, 3, 1, 0]);
});

test('sheet and model coordinates go both ways', () => {
  for (const sheet of [plan, south, section, { kind: 'elevation', face: 'west' }, { kind: 'elevation', face: 'east' }, { kind: 'elevation', face: 'north' }]) {
    const f = V.frameFor(sheet);
    const p = V.toModel(f, 30, -50);
    V.toSheet(f, p).forEach((x, i) => near(x, [30, -50][i], sheet.kind + ' ' + sheet.face));
  }
  assert.deepStrictEqual(V.toSheet(V.frameFor(plan), [24, 144, 0]), [24, -144]); // north is up on the plan
  assert.deepStrictEqual(V.toSheet(V.frameFor(south), [24, 0, 80]), [24, -80]); // up is up on an elevation
});

test('boxes hold exactly the wall minus its openings', () => {
  const walls = V.boxes(room).filter((b) => b.kind === 'wall');
  const gross = room.walls.reduce((s, w) => { const [a, b] = V.wallEnds(room, w); return s + (b - a) * w.thickness * w.height; }, 0);
  const holes = room.openings.reduce((s, o) => s + o.width * (o.head - o.sill) * 4.5, 0);
  near(volume(walls), gross - holes, 'volume');
});

test('walls stand on the floor, with no gap under them', () => {
  for (const w of room.walls) near(Math.min(...V.boxes(room).filter((b) => b.of === w.id).map((b) => b.position[2] - b.dimensions[2] / 2)), 0, w.id);
  const floor = V.boxes(room).find((b) => b.kind === 'floor');
  near(floor.position[2] + floor.dimensions[2] / 2, 0, 'floor top');
});

test('plan, elevation, section and boxes agree about a window', () => {
  const e = V.accept(seed.concat([{ id: 'a', seq: 9, status: 'proposed', op: { op: 'add_opening', id: 'window-3', wall: 'wall-south', offset: 120, width: 40, sill: 30, head: 78 } }]), ['a']).entries;
  const m = V.replay(e);
  const uOf = (prims) => { const u = prims.filter((p) => p.id === 'window-3' && p.pts).flatMap((p) => p.pts.map((q) => q[0])); return [Math.min(...u), Math.max(...u)]; };
  assert.deepStrictEqual(uOf(V.derive(m, plan)), [120, 160]);
  assert.deepStrictEqual(uOf(V.derive(m, south)), [120, 160]);
  const vs = V.derive(m, south).find((p) => p.id === 'window-3' && p.k === 'poly').pts.map((q) => -q[1]);
  assert.deepStrictEqual([Math.min(...vs), Math.max(...vs)], [30, 78]);
  const glass = V.boxes(m).find((b) => b.uuid === 'window-3:glass');
  assert.deepStrictEqual([glass.position[0], glass.position[2], glass.dimensions[0], glass.dimensions[2]], [140, 54, 40, 48]);
});

test('a section cuts the side walls, and shows the window it passes through', () => {
  const cut = V.derive(room, section).filter((p) => p.fill === 'cut' && p.id === 'wall-east');
  const z = cut.map((p) => [-p.pts[2][1], -p.pts[0][1]]).sort((a, b) => a[0] - b[0]);
  assert.deepStrictEqual(z, [[0, 36], [84, 108]]); // window-2 is at 48 to 84 along the east wall, the cut is at 72
});

test('accept makes a revision; undo returns exactly the earlier model', () => {
  const before = JSON.stringify(V.replay(seed));
  const p = seed.concat([{ id: 'a', seq: 9, status: 'proposed', op: { op: 'add_wall', id: 'wall-5', start: [96, 0], end: [96, 144] } }]);
  const a = V.accept(p, ['a']);
  assert.strictEqual(V.revision(a.entries), 1);
  assert.strictEqual(V.replay(a.entries).walls.length, 5);
  assert.strictEqual(JSON.stringify(V.replay(a.entries, 0)), before);
  assert.strictEqual(JSON.stringify(V.replay(V.undo(a.entries))), before);
});

test('bad operations are refused with a reason', () => {
  const bad = [
    { op: 'add_opening', id: 'w9', wall: 'wall-south', offset: 30, width: 20 },          // overlaps the door
    { op: 'add_opening', id: 'w9', wall: 'wall-south', offset: 180, width: 30 },         // runs off the wall
    { op: 'add_opening', id: 'w9', wall: 'nowhere', offset: 1, width: 30 },
    { op: 'add_wall', id: 'wall-south', start: [0, 0], end: [50, 0] },                   // same id
    { op: 'add_wall', id: 'w9', start: [0, 0], end: [1, 0] },                            // too short
    { op: 'add_wall', id: 'w9', start: [0, 'a'], end: [100, 0] },
    { op: 'paint', id: 'wall-south' },
  ];
  for (const op of bad) assert.throws(() => V.applyOp(room, op), Error, JSON.stringify(op));
  assert.strictEqual(V.readReply(room, JSON.stringify({ operations: bad })).refused.length, bad.length);
});

test('deleting a wall takes its openings with it', () => {
  assert.strictEqual(V.applyOp(room, { op: 'delete', id: 'wall-south' }).openings.length, 2);
});

test('strokes are read as line, box, mark or freehand', () => {
  assert.strictEqual(V.classify(line('l', [10, 10], [130, 12])).shape, 'line');
  assert.strictEqual(V.classify(line('l', [10, 10], [130, 12])).direction, 'level');
  const box = { id: 'b', pts: [...line('', [0, 0], [40, 0]).pts, ...line('', [40, 0], [40, 30]).pts, ...line('', [40, 30], [0, 30]).pts, ...line('', [0, 30], [0, 1]).pts] };
  assert.strictEqual(V.classify(box).shape, 'box');
  assert.strictEqual(V.classify(line('m', [0, 0], [3, 3])).shape, 'mark');
});

test('the package for the AI gives model inches and the wall a box sits on', () => {
  const planPkg = V.packageSheet(room, { ...plan, strokes: [line('l', [96, -2], [96, -142])], speech: [], made_at: 0 });
  assert.deepStrictEqual([planPkg.strokes[0].from, planPkg.strokes[0].to], [[96, 2], [96, 142]]);
  assert.strictEqual(planPkg.strokes[0].nearest.start.wall, 'wall-south');
  const box = { id: 'b', take: 't1', t: 1000, pts: [...line('', [120, -30], [160, -30]).pts, ...line('', [160, -30], [160, -78]).pts, ...line('', [160, -78], [120, -78]).pts, ...line('', [120, -78], [120, -31]).pts] };
  const pkg = V.packageSheet(room, { ...south, strokes: [box], speech: [{ t: 2500, take: 't1', text: 'a window here' }] });
  assert.deepStrictEqual(pkg.strokes[0].on_wall, { wall: 'wall-south', offset: 120, width: 40 });
  assert.deepStrictEqual(pkg.strokes[0].z, [30, 78]);
  assert.deepStrictEqual(pkg.said[0].while_drawing, ['b']);
  // North elevation is mirrored: the same box lands on the north wall, measured from that wall's start.
  const n2 = V.packageSheet(room, { kind: 'elevation', face: 'north', strokes: [line('l', [-150, -30], [-110, -30])] });
  assert.deepStrictEqual(n2.strokes[0].on_wall, { wall: 'wall-north', offset: 42, width: 40 });
});

test('lengths print as feet and inches', () => {
  assert.deepStrictEqual([192, 4.5, 80, 0].map(V.formatLength), ['16\'-0"', '4 1/2"', '6\'-8"', '0"']);
});

test('the checker saves only proposals, refuses bad ops and warns about a wall in a window', () => {
  const { build } = require('../tools/check_ops.js');
  const reply = JSON.stringify({ reply: "A partition; it's here $vl$.", operations: [
    { op: 'add_wall', id: 'wall-5', start: [96, 0], end: [96, 144] },
    { op: 'add_opening', id: 'door-9', kind: 'door', wall: 'nowhere', offset: 0, width: 36 }] });
  const out = build(V.seedEntries(), reply, 'sh-plan', 'r1');
  assert.deepStrictEqual([out.ops.length, out.refused.length, out.warnings], [1, 1, ['wall-5 runs into window window-1 in wall-north']]);
  assert.ok(out.sql.includes("'proposed'") && !out.sql.includes("'accepted'") && out.sql.includes("status = 'read'"));
  assert.ok(out.sql.includes('$vlx$'), 'the quoting tag avoids the text inside');
});

console.log(`${n} tests passed`);
