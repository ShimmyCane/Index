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
