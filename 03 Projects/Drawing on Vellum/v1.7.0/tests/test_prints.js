// Print sets: the pure rules. Run: node "03 Projects/Drawing on Vellum/tests/test_prints.js"
const assert = require('assert');
const V = require('../js/model.js');
require('../js/frame.js');
require('../js/remove.js');
require('../js/prints.js');
const P = V.prints;

const set = { id: 'set', letter: 'C', rect: { set: { name: 'Prints', at: 1, pages: [{ id: 'p1', w: 36, h: 24 }, { id: 'p2', w: 36, h: 24, k: 48 }] } } };
const trace = (id, leaf, on = 'set') => ({ id, rect: { on, leaf } });
const all = [set, trace('t1', 'p1'), trace('t2', 'p2')];

assert.strictEqual(P.pageOf(set).id, 'p2');
assert.deepStrictEqual(P.visible(all).map((s) => s.id), ['set', 't2'], 'only the trace of the page that is up');
assert.deepStrictEqual(P.visible(all.slice(1)).map((s) => s.id), [], 'a set put away takes its trace with it');
assert.deepStrictEqual(P.visible([set, { id: 'off', rect: { leaf: 'p1' } }]).map((s) => s.id), ['set', 'off'], 'lifted off, it is a sheet again');
assert.deepStrictEqual([...P.traced(all, set)], ['p1', 'p2']);
assert.deepStrictEqual(P.boxOf(P.pageOf(set)), { u0: 0, v0: 0, w: 1728, h: 1152 }, 'at 1/4 in to a foot, a 36 in page is 144 ft');
const win = P.windowOf(P.pageOf(set), 1);
assert.deepStrictEqual([win.u0, win.w, win.h, win.v0], [0, 1728, 1728, -288], 'the whole page, centred');
assert.strictEqual(P.traceNumber('C', 3), 'C3');
assert.strictEqual(P.traceNumber('A1', 3), 'A1.3');
console.log('ok which page and which trace');

assert.deepStrictEqual([P.tierFor(100), P.tierFor(900), P.tierFor(3000)], [0, 1, 2], 'the smallest sharp picture');
assert.deepStrictEqual(P.parts(23), [[1, 10], [11, 20], [21, 23]]);
assert.deepStrictEqual(P.snipBox([0.5, 0.6], [0.25, 0.2]).map((n) => +n.toFixed(2)), [0.25, 0.2, 0.25, 0.4], 'dragged either way');
assert.strictEqual(P.snipBox([0.5, 0.5], [0.505, 0.8]), null, 'a tap is not a snip');
require('../js/board.js');
const taken = [{ rect: { x: 0, y: 0, w: 300, h: 200 } }];
assert.deepStrictEqual(P.place(taken, 0, 0, 300, 200), [340, 0]);
console.log('ok tiers, parts, snips and places');

const gone = JSON.parse(JSON.stringify(set));
assert.deepStrictEqual(V.wipe(gone).sort(), ['p1', 'p1-s', 'p1-t', 'p2', 'p2-s', 'p2-t'], 'deleting a set takes all the pictures of every page');
assert.strictEqual(gone.rect.set, undefined);
console.log('ok deleting a set');
require('../js/ink.js');
assert.strictEqual(V.hasSomething({ kind: 'sheet', rect: { leaf: 'p1' }, strokes: [{ pts: [[0, 0]] }] }), false, 'marks on a print are not sent to be built');
console.log('ok marks stay out of the model');
