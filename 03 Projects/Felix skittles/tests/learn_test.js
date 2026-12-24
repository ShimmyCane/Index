// The learner, on painted pictures whose candy looks nothing like the fixed rules expect. Run: node tests/learn_test.js
'use strict';
const assert = require('assert');
const F = require('../js/core.js'), M = require('../js/model.js'), T = require('../tools/fit.js');
const W = 900, H = 600, R = 34;
// Odd on purpose: purple gone brown-red and yellow gone orange, as a warm lamp might do.
const RGB = { red: [196, 34, 40], orange: [236, 96, 22], yellow: [238, 162, 24], green: [88, 140, 40], purple: [86, 34, 36] };

function picture(candies, seed) {
  const data = new Uint8ClampedArray(W * H * 4);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const put = (x, y, c, j) => { const k = 1 + (rnd() - 0.5) * j, p = (y * W + x) * 4; data[p] = c[0] * k; data[p + 1] = c[1] * k; data[p + 2] = c[2] * k; data[p + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const on = x > 30 && x < 870 && y > 100 && y < 500; put(x, y, on ? [204, 152, 92] : [223, 232, 234], on ? 0.14 : 0.04); }
  for (const [c, cx, cy] of candies) for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) if (Math.hypot(x - cx, y - cy) <= R) put(x, y, RGB[c], 0.16);
  return { data, answer: { d: 2 * R / W, candies: candies.map(([c, x, y]) => [c, x / W, y / W]) } };
}
const five = ['red', 'orange', 'yellow', 'green', 'purple'];
const row = (order, y) => order.map((c, i) => [c, 150 + i * 120, y]);
const teach = [picture(row(five, 220), 3), picture(row([...five].reverse(), 360), 5)];
const test = picture(row(['purple', 'yellow', 'red', 'green', 'orange'], 300), 9);
const right = pick => T.score(F.findCandies(test.data, W, H, pick).candies, test.answer);

const before = right(null);
const model = T.fit(teach.map(p => T.sample(p.data, W, H, p.answer)));
const after = right(M.picker(model, M.gains(test.data)));
console.log('fixed rules on an unseen picture:', before.right + '/5', before.wrong.join(', '), before.missed.length ? 'missed ' + before.missed.join(', ') : '');
console.log('after learning from two others:  ', after.right + '/5');
assert.ok(before.right < 5, 'the test picture should be hard for the fixed rules');
assert.deepStrictEqual(after, { right: 5, wrong: [], missed: [], extra: 0 });
const empty = picture([], 13);
assert.strictEqual(F.findCandies(empty.data, W, H, M.picker(model, M.gains(empty.data))).candies.length, 0, 'control: an empty cracker has no candy');
console.log('learning checks passed');
