// Rain on a drawing, and how far a strip sags. Run: node "03 Projects/Drawing on Vellum/tests/test_water.js"
const assert = require('assert');
const V = require('../js/rain.js');
require('../js/sag.js');
const S = V.sag, R = V.rain;
let n = 0;
const test = (name, run) => { run(); n++; console.log(`ok ${name}`); };
const W = 200, H = 130;
const seeded = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
function draw(run) {                                 // lines two cells thick, as the page draws them
  const g = new Uint8Array(W * H);
  run((x0, y0, x1, y1) => { const m = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1; for (let i = 0; i <= m; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = Math.round(x0 + (x1 - x0) * i / m) + a, y = Math.round(y0 + (y1 - y0) * i / m) + b; if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = 1; } });
  return g;
}
function rain(solid, more) {
  const o = Object.assign({ from: 1, hard: 'steady', seed: 7, ticks: 1500 }, more), dry = o.dry || R.guess(W, H, solid, o.from);
  const sim = R.create({ w: W, h: H, solid, top: 3, dry, from: o.from, hard: o.hard, random: seeded(o.seed), box: [dry[0] - 10, dry[1] - 8, dry[0] + 10, dry[1] + 8] });
  for (let i = 0; i < o.ticks; i++) sim.step();
  return { sim, dry, pct: sim.percent(), leaks: sim.leaks(), pools: sim.pools() };
}
const house = (hole) => draw((l) => { l(40, 50, 100 - hole, 10 + hole * 0.66); l(100 + hole, 10 + hole * 0.66, 160, 50); l(50, 44, 50, 126); l(150, 44, 150, 126); l(20, 126, 180, 126); });
const sill = (slope) => draw((l) => { l(90, 3, 90, 50); l(80, 54 - slope / 6, 140, 54 + slope * 5 / 6); l(90, 56, 90, 129); });

test('a sound roof keeps the house dry, from either side and in a storm', () => {
  for (const from of [1, -1]) { const r = rain(house(0), { from, hard: 'storm', ticks: 900 }); assert.ok(r.sim.apart && r.sim.landed() > 1000, 'it rained'); assert.strictEqual(r.pct, 0); }
});
test('a hole in the ridge lets water in, and the mark is at the hole', () => {
  const r = rain(house(4));
  assert.ok(r.sim.apart && r.pct > 0.5, String(r.pct));
  assert.ok(Math.abs(r.leaks[0][0] - 100) < 8 && r.leaks[0][1] < 30, JSON.stringify(r.leaks));
});
test('a sill that falls to the weather leaks less than one that falls to the room', () => {
  const out = rain(sill(8)), into = rain(sill(-8));
  assert.ok(out.dry[0] < 90 && out.sim.apart);
  assert.ok(into.pct > out.pct * 1.5, `${into.pct} and ${out.pct}`);
});
test('a tray holds standing water; with nothing to keep it apart the page says so', () => {
  const r = rain(draw((l) => { l(60, 80, 140, 80); l(60, 70, 60, 80); l(140, 70, 140, 80); }));
  assert.strictEqual(r.sim.apart, false);
  assert.ok(r.pools.length && r.pools.every((p) => p[0] > 60 && p[0] < 142 && p[1] < 80));
});
test('the slot between two panes cut off by the drawing does not fill from above', () => {
  const r = rain(draw((l) => { l(96, 3, 96, 48); l(103, 4, 103, 48); l(96, 48, 103, 48); l(80, 52, 140, 58); l(94, 54, 94, 129); }));
  assert.ok(!r.pools.some((p) => p[0] > 96 && p[0] < 105 && p[1] < 50), JSON.stringify(r.pools));
});
test('the rain is mostly at an angle, wanders, and gusts now and then', () => {
  const wx = R.weather(seeded(3)), slants = [], gusts = [];
  let was = 0;
  for (let i = 0; i < 6000; i++) { wx.tick(); slants.push(wx.slant); if (wx.gust > 0 && !was) gusts.push(i); was = wx.gust > 0; }
  const usual = slants.slice().sort((a, b) => a - b)[3000];
  assert.ok(usual > 0.15 && usual < 0.6 && Math.max(...slants) > 1 && Math.min(...slants) > 0, `${usual} ${Math.max(...slants)}`);
  assert.ok(gusts.length >= 7 && gusts.length <= 27, String(gusts.length));
  assert.ok(new Set(gusts.slice(1).map((g, i) => g - gusts[i])).size > 3, 'not at a fixed beat');
});
test('a beam agrees with the textbook: 5 w L^4 / 384 E I, and P L^3 / 48 E I on top', () => {
  const own = S.calc({ mat: 'grey', t: 0.0625, scale: 1, held: 'both', load: 'own' }, 12, 0), L = 12 * 0.0254, t = 0.0625 * 0.0254, b = S.WIDE * 0.0254, I = b * t ** 3 / 12;
  const w = 550 * 9.81 * b * t, exact = 5 * w * L ** 4 / (384 * 2e9 * I) / 0.0254;
  assert.ok(Math.abs(own.sag[0] - exact) < exact * 1e-9 && own.sag[0] === own.sag[1]);
  const coin = S.calc({ mat: 'grey', t: 0.0625, scale: 1, held: 'both', load: 'coin' }, 12, 0), more = 0.005 * 9.81 * L ** 3 / (48 * 2e9 * I) / 0.0254;
  assert.ok(Math.abs(coin.sag[0] - own.sag[0] - more) < more * 1e-6);
});
test('held at one end sags 9.6 times as much; a line standing up does not sag; half the scale, a sixteenth', () => {
  const set = { mat: 'balsa', t: 0.125, scale: 1, held: 'both', load: 'own' }, a = S.calc(set, 20, 0).sag[1];
  assert.ok(Math.abs(S.calc(Object.assign({}, set, { held: 'one' }), 20, 0).sag[1] / a - 9.6) < 1e-9);
  assert.ok(S.calc(set, 20, Math.PI / 2).sag[1] < 1e-12);
  assert.ok(Math.abs(S.calc(Object.assign({}, set, { scale: 2 }), 20, 0).sag[1] / a - 1 / 16) < 1e-9);
});
test('a material without a figure gives no answer rather than a guess', () => {
  for (const mat of ['museum', 'foam']) { const r = S.calc({ mat, t: 0.125, scale: 1, held: 'both', load: 'own' }, 20, 0); assert.ok(r.none && !r.sag); assert.ok(/No stiffness figure/.test(S.says({ mat }, r))); }
});
test('the shape of the bend: level where it is held, one at its most', () => {
  assert.deepStrictEqual([S.shape('both', 0), S.shape('both', 1), S.shape('one', 0)], [0, 0, 0]);
  assert.ok(Math.abs(S.shape('both', 0.5) - 1) < 1e-9 && Math.abs(S.shape('one', 1) - 1) < 1e-9);
});
test('the longest nearly level line is taken first; a ring or a wandering line is not a strip', () => {
  const st = (id, pts) => ({ id, pts }), lines = [st('up', [[0, 0], [0, 40]]), st('short', [[0, 0], [5, 0.2]]), st('long', [[20, 1], [0, 0]]), st('ring', [[0, 0], [5, 5], [10, 0], [5, -5], [0, 0.1]])].map(S.lineOf);
  assert.strictEqual(lines[3], null);
  assert.strictEqual(S.first(lines.filter(Boolean)).id, 'long');
  assert.deepStrictEqual(lines[2].a, [0, 0], 'the left end first');
});
console.log(`${n} checks passed`);
