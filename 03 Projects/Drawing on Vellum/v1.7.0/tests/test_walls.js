// The wall makers in tools/. Run: node "03 Projects/Drawing on Vellum/tests/test_walls.js"
const assert = require('assert');
const V = require('../js/model.js');
require('../js/derive.js');
const cmu = require('../tools/cmu_wall.js').wall;
const stud = require('../tools/stud_wall.js').wall;

const build = (ops) => ops.reduce(V.applyOp, V.emptyModel());
const opening = { from: 48, width: 40, head: 88, sill: 40 };

const c = cmu({ id: 'c', length: 240, height: 144, openings: [opening] });
assert.deepStrictEqual(c.notes, []);
assert.strictEqual(c.courses, 18);
assert.strictEqual(build(c.ops).parts.length, 5);
const volume = c.ops.reduce((n, o) => n + o.size[0] * o.size[2], 0);
assert.strictEqual(volume, 240 * 144 - 40 * 48, 'the pieces fill the wall but for the opening');
assert.ok(cmu({ id: 'c', length: 100, height: 100 }).notes.length === 2, 'off module is said');
assert.throws(() => cmu({ id: 'c', length: 96, height: 96, openings: [{ from: 80, width: 40, head: 80, sill: 0 }] }), /does not fit/);
console.log('ok a CMU wall');

const s = stud({ id: 's', length: 192, height: 108, openings: [opening] });
const parts = build(s.ops).parts, named = (name) => parts.filter((p) => p.name === name);
assert.strictEqual(named('king stud').length, 2);
assert.strictEqual(named('jack stud').length, 2);
assert.strictEqual(named('header').length, 1);
assert.ok(named('cripple over').length && named('cripple under').length);
assert.deepStrictEqual(V.floating(build(s.ops)), []);
const clash = parts.flatMap((a, i) => parts.slice(i + 1).filter((b) => [0, 1, 2].every((k) => Math.abs(a.center[k] - b.center[k]) < (a.size[k] + b.size[k]) / 2 - 1e-6)).map((b) => `${a.name}/${b.name}`));
assert.deepStrictEqual(clash, [], 'no two pieces share space');
assert.strictEqual(stud({ id: 'd', length: 192, height: 108, openings: [{ from: 48, width: 38, head: 82, sill: 0 }] }).ops.filter((o) => o.name === 'bottom plate').length, 2, 'the plate stops at a door');
console.log('ok a stud wall');
