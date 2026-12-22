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
