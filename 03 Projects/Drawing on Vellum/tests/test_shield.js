// node tests/test_shield.js — the erasing shield: its openings as it is moved and turned, and cutting through them
'use strict';
const assert = require('assert');
require('../js/shield.js');
require('../js/tools.js');
const V = globalThis.VL, S = V.shield, T = V.tools;
const ok = (name, fn) => { fn(); console.log('ok', name); };
const win = { u0: 0, v0: 0, w: 1000, h: 700 };

ok('it lies in the sheet’s own shares, and turns about its middle', () => {
  const at = S.place({ fx: 0.5, fy: 0.3, fw: 0.2, a: Math.PI / 2 }, win);
  assert.deepStrictEqual([at.u, at.v, at.s], [500, 300, 2]);
  assert.deepStrictEqual(S.out(at, [10, 0]).map(Math.round), [500, 320], 'a quarter turn: across becomes down');
  assert.deepStrictEqual(S.local(at, S.out(at, [7, -5])).map((n) => Math.round(n * 1000) / 1000), [7, -5]);
});
ok('only the openings let through, and every one is on the plate', () => {
  const at = { u: 0, v: 0, s: 1, a: 0 };
  assert.deepStrictEqual([S.inHole(at, [-5, -19]), S.inHole(at, [-6, 6]), S.inHole(at, [0, -11]), S.inHole(at, [80, 0])], [true, true, false, false]);
  for (const h of S.HOLES) assert.ok(h.r ? S.onPlate(at, [h.cx - h.r, h.cy - h.r]) && S.onPlate(at, [h.cx + h.r, h.cy + h.r]) : S.onPlate(at, [h.x, h.y]) && S.onPlate(at, [h.x + h.w, h.y + h.h]));
});
ok('the eraser cuts a line only where it shows through, leaving the covered part', () => {
  const at = { u: 0, v: 0, s: 4, a: 0 }, open = (q) => S.inHole(at, q), line = { id: 'a', tool: 'bold', pts: [[-20, -90], [-20, -60]] };
  // the long slot runs from v -92 to -60 here; a long eraser mark over the whole line takes only what is in the slot
  const through = T.cut([line], [-20, -76], 40, open, at.s * 2);
  assert.strictEqual(through.cut, 1);
  assert.ok(through.list.every((s) => s.pts.every((q) => !S.inHole(at, q))), 'nothing left shows in the slot');
  const across = { id: 'b', pts: [[-200, -76], [200, -76]] }, got = T.cut([across], [-20, -76], 400, open, at.s * 2);
  assert.ok(got.list.length >= 2 && got.list[0].id === 'b');
  assert.ok(got.list.some((s) => s.pts.some((q) => q[0] < -150)) && got.list.some((s) => s.pts.some((q) => q[0] > 100)), 'the ends under the metal and beside it stay');
  const covered = { id: 'c', pts: [[-100, -44], [100, -44]] };
  assert.deepStrictEqual(T.cut([covered], [0, -44], 30, open, at.s * 2), { list: [covered], cut: 0 }, 'under the metal nothing goes');
});
