// The track from drawn strokes: each stroke joined to the one whose end is nearest. Run: node tests/test_anim_track.js
const assert = require('assert');
require('../js/anim.js');
const V = globalThis.VL;

// two strokes given out of order: the second runs backwards from where the first ends
const joined = V.joinStrokes([{ pts: [[0, 0, 0.5], [1, 0, 0.5], [2, 0, 0.5]] }, { pts: [[5, 0, 0.5], [4, 0, 0.5], [3, 0, 0.5]] }]);
assert.deepStrictEqual(joined, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]], 'the second stroke is turned round to follow the first');
assert.strictEqual(V.joinStrokes([]), null, 'no strokes, no track');
assert.strictEqual(V.joinStrokes([{ pts: [[1, 1, 0.5]] }]), null, 'a single point is not a track');
console.log('ok joinStrokes');

// The track: even spacing, a closed loop, and a foot on it at every point of the lap.
const track = V.makeTrack('t', 'test', [[0, 0], [10, 0], [10, 4], [0, 4]]);
assert.strictEqual(track.pts.length, track.n, 'one point per sample');
let gaps = [];
for (let i = 0; i < track.n; i++) { const a = track.pts[i], b = track.pts[(i + 1) % track.n]; gaps.push(Math.hypot(b[0] - a[0], b[1] - a[1])); }
const longest = Math.max(...gaps), shortest = Math.min(...gaps);
assert.ok(longest - shortest < 0.2, `even spacing: ${shortest.toFixed(3)} to ${longest.toFixed(3)}`);
assert.ok(Math.hypot(track.pts[0][0] - track.pts[track.n - 1][0], track.pts[0][1] - track.pts[track.n - 1][1]) < 0.2, 'closed');
console.log('ok makeTrack');

// A longer track takes longer, at the same speed; the figure 8 sets the pace.
const ring = (r, n = 400) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);
const small = V.makeTrack('s', 's', ring(146)), large = V.makeTrack('l', 'l', ring(292));
assert.ok(Math.abs(small.seconds - 18) < 0.3 && small.pushes === 8, `about the length of the eight: ${small.seconds}`);
assert.ok(Math.abs(large.seconds / small.seconds - 2) < 0.01 && large.pushes === 16, 'twice as long, twice the time and the pushes');
assert.ok(V.makeTrack('t', 't', ring(5)).seconds >= 9 && V.makeTrack('t', 't', ring(5000)).seconds <= 54, 'never too short or too long');
console.log('ok pace');

// Only a sheet that is said to be a track is one, and it is not part of the model.
const W = require('../js/model.js');
Object.assign(V, W, require('../js/derive.js'), require('../js/ink.js'), require('../js/marks.js'));
for (const [said, letter] of [['This is a track', null], ['sheet G is a skating track.', 'G'], ['it is the path', null]]) { const d = V.readDefinition(said); assert.deepStrictEqual([d && d.kind, d && d.letter], ['track', letter], said); }
for (const said of ['The path is to add a perch', 'this is a track pad holder', 'A track.', 'keep on track']) assert.strictEqual(V.readDefinition(said), null, said);
assert.strictEqual(V.readDefinition('This is a plan').kind, 'top');
const drawn = (rect) => ({ kind: 'top', rect, strokes: [{ id: 'a', pts: [[0, 0, 1], [1, 1, 1]] }] });
assert.deepStrictEqual([V.hasSomething(drawn({})), V.hasSomething(drawn({ track: true })), V.hasSomething(drawn({ track: false }))], [true, false, true]);
assert.deepStrictEqual([V.marks.mergeRect({}, { track: true, path: 'x' }), V.marks.mergeRect({ track: false }, { track: true })], [{ track: true, path: 'x' }, {}], 'undone here stays undone');
console.log('ok track sheets');
