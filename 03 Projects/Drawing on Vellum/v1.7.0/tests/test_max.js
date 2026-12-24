// The arithmetic of maximizing a sheet. Run: node tests/test_max.js
const assert = require('assert');
require('../js/board.js');
const V = require('../js/max.js');
const M = V.max, { W, H, BAR } = V.board;

const rect = { x: 680, y: 540 };
for (const size of [{ w: 390, h: 844 }, { w: 834, h: 1194 }, { w: 1366, h: 768 }]) {
  const v = M.fit(rect, size);
  const left = (rect.x - v.x) * v.z, top = (rect.y + BAR - v.y) * v.z, w = W * v.z, h = H * v.z;
  assert.ok(left >= 3.9 && left + w <= size.w - 3.9 && top >= M.TOP - 0.001 && top + h <= size.h - M.BOTTOM + 0.001, 'all of the sheet shows');
  assert.ok(Math.abs(w - (size.w - 8)) < 0.001 || Math.abs(h - (size.h - M.TOP - M.BOTTOM)) < 0.001, 'as large as it can be');
  assert.ok(Math.abs(left + w / 2 - size.w / 2) < 0.001, 'in the middle');
}
console.log('ok the sheet fills the screen');

assert.strictEqual(M.clamp(1000, 2), 2 * M.NEAR);
assert.strictEqual(M.clamp(0.001, 2), 2 * M.FAR);
assert.ok(M.NEAR * M.fit(rect, { w: 1366, h: 768 }).z > 8, 'closer than the board ever goes');
console.log('ok zoom limits');

const view = { x: 12.5, y: -7, z: 0.8 }, size = { w: 1000, h: 700 };
assert.deepStrictEqual(M.back(view, size, size), view);
const turned = M.back(view, size, { w: 700, h: 1000 });
assert.ok(Math.abs(turned.x + 700 / 2 / 0.8 - (view.x + 1000 / 2 / 0.8)) < 1e-9, 'the middle stays put');
console.log('ok the earlier view comes back');

const screen = { w: 800, h: 600 };
assert.deepStrictEqual(M.spot({ x: 100, y: 100, w: 400, h: 288, bar: 20 }, screen), [406, 72]);
assert.deepStrictEqual(M.spot({ x: -900, y: -900, w: 3000, h: 2160, bar: 150 }, screen), [748, 4]);   // zoomed right in
assert.strictEqual(M.spot({ x: 100, y: 100, w: 150, h: 108, bar: 14 }, screen), null);
assert.strictEqual(M.spot({ x: 900, y: 100, w: 400, h: 288, bar: 20 }, screen), null);
assert.strictEqual(M.spot({ x: 100, y: 100, w: 400, h: 0, bar: 22, folded: true }, screen), null);
console.log('ok where the button goes');
