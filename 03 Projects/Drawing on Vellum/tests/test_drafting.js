// The drafting items: what they draw, and that they move, turn, grow and are mirrored rightly. Run: node tests/test_drafting.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/drafting.js');
const G = V.geo, I = V.items, A = V.annotate, Q = Math.PI / 2;
const near = (a, b, e) => [].concat(a).forEach((n, i) => assert.ok(Math.abs(n - [].concat(b)[i]) < (e || 1e-3), `${a} is not ${b}`));
const ALL = {
  line: { kind: 'line', a: [1, 2], b: [9, 5] }, poly: { kind: 'poly', pts: [[0, 0], [10, 0], [10, 6]], closed: true },
  rect: { kind: 'rect', at: [2, 3], w: 12, h: 5, angle: 20 }, circle: { kind: 'circle', c: [4, 4], r: 3 }, arc: { kind: 'arc', c: [0, 0], r: 5, from: 0.3, to: 2.1 },
  text: { kind: 'text', at: [5, 5], text: 'Weep holes\nat 32" o.c.', h: 1, width: 14, align: 'start', leader: [[-4, 2], [1, 3]] },
  dim: { kind: 'dim', mode: 'ortho', orient: 'h', a: [0, 0], b: [30, 4], at: [10, -5], h: 1 }, aligned: { kind: 'dim', mode: 'aligned', a: [0, 0], b: [30, 40], at: [0, 5], h: 1 },
  angular: { kind: 'dim', mode: 'angular', vertex: [0, 0], a: [10, 0], b: [0, 10], at: [6, 6], h: 1 },
  hatch: { kind: 'hatch', pattern: 'gypsum', pts: [[0, 0], [10, 0], [10, 10], [0, 10]], spacing: 2, angle: 0 }, measure: { kind: 'measure', a: [0, 0], b: [12, 5] }, cutline: { kind: 'cutline', a: [0, 0], b: [50, 0], h: 1 },
};
// Every way of moving a thing is right when what it draws is what it drew, moved: the outline, ignoring words.
const outline = (it) => I.prims(it, 0).filter((q) => q.k !== 'text').flatMap((q) => (q.k === 'arc' ? I.arcPoints(Object.assign({}, q), q.r / 9000) : q.pts));
const spread = (from, to) => Math.max(...from.map((p) => Math.min(...to.map((q) => G.dist(p, q)))));
test('a rectangle, circle, arc and polyline turn, grow and mirror exactly', () => {
  for (const id of ['line', 'poly', 'rect', 'circle', 'arc', 'aligned']) for (const o of [{ turn: 0.7, about: [3, 1] }, { turn: Q }, { k: 2.5, about: [1, 1] }, { flip: 'u', about: [4, 0] }, { flip: 'v' }, { flip: 'u', turn: 0.4, k: 0.5, du: 3 }]) {
    const it = ALL[id], out = I.transform(it, o), c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0), ab = o.about || [0, 0];
    const at = (p) => { const a = (p[0] - ab[0]) * (o.k || 1) * (o.flip === 'u' ? -1 : 1), b = (p[1] - ab[1]) * (o.k || 1) * (o.flip === 'v' ? -1 : 1); return [ab[0] + a * c - b * s + (o.du || 0), ab[1] + a * s + b * c]; };
    if (id === 'aligned' && o.flip) { assert.strictEqual(A.reads(out), V.units.format(50 * (o.k || 1))); continue; }      // its ticks always lean one way
    assert.ok(spread(outline(it).map(at), outline(out)) < (id === 'circle' || id === 'arc' ? 0.35 : 0.01), `${id} ${JSON.stringify(o)}`);
  }
  assert.ok(I.transform(ALL.arc, { flip: 'v' }).to > I.transform(ALL.arc, { flip: 'v' }).from, 'an arc still runs forward');
  assert.strictEqual(I.transform(ALL.rect, { turn: Q }).angle, 110);
});
test('a straight dimension turned a quarter runs the other way and says the same', () => {
  assert.strictEqual(A.reads(ALL.dim), '2\'-6"');
  assert.strictEqual(I.transform(ALL.dim, { turn: Q }).orient, 'v'); assert.strictEqual(A.reads(I.transform(ALL.dim, { turn: Q })), '2\'-6"');
  const slant = I.transform(ALL.dim, { turn: 0.4 }); assert.strictEqual(slant.mode, 'aligned'); assert.strictEqual(A.reads(slant), '2\'-6"');
  assert.strictEqual(A.reads(ALL.aligned), '4\'-2"'); assert.strictEqual(A.reads(ALL.angular), '90°'); assert.strictEqual(A.reads(I.transform(ALL.angular, { flip: 'u' })), '90°');
  assert.strictEqual(A.reads(Object.assign({}, ALL.angular, { at: [-6, -6] })), '270°');
  assert.strictEqual(A.orientOf([0, 0], [30, 4], [40, 2]), 'v');
  assert.strictEqual(A.reads(Object.assign({}, ALL.dim, { text: '<> clear' })), '2\'-6" clear');
});
test('the words of a dimension that is too short for them stand higher, clear of the next one', () => {
  const words = (b) => I.prims({ kind: 'dim', mode: 'ortho', orient: 'h', a: [0, 0], b, at: [0, -3], h: 1 }).find((q) => q.k === 'text');
  assert.strictEqual(words([30, 0]).align, 'middle'); assert.strictEqual(words([1.5, 0]).at[0], 0.75); assert.ok(words([1.5, 0]).at[1] < words([30, 0]).at[1] - 1);
});
test('words keep their case and lines, wrap to a width, and their leader stays on', () => {
  const lines = A.wrap('Weep holes\nat 32" o.c.', 0, 1); assert.deepStrictEqual(lines, ['Weep holes', 'at 32" o.c.']);
  for (const l of A.wrap('Continuous flashing with drip edge over cavity', 12, 1)) assert.ok(A.wide(l, 1) <= 12, l);
  assert.strictEqual(A.wrap('a\n\nb', 0, 1).length, 3); assert.ok(A.wrap('Wwwwwwwwwwwwwwwwwwww', 5, 1).length > 3);
  const w = A.words(ALL.text); assert.deepStrictEqual(w.leader.slice(0, 2), ALL.text.leader); assert.ok(w.leader[w.leader.length - 1][0] < 5, 'it meets the words on their left');
  const right = A.words(Object.assign({}, ALL.text, { leader: [[40, 9]] })); assert.ok(right.leader[right.leader.length - 1][0] > 5 + 5);
  const moved = I.transform(ALL.text, { du: 7, dv: 1 }), m = A.words(moved); near(m.leader[m.leader.length - 1], [w.leader[w.leader.length - 1][0] + 7, w.leader[w.leader.length - 1][1] + 1]);
  const big = I.transform(ALL.text, { k: 2 }); near([big.h, big.width], [2, 28]); assert.deepStrictEqual(A.words(big).lines, w.lines);
  const c = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], t = I.transform(ALL.text, { turn: Math.PI, about: c(w.box) }); near(t.at, ALL.text.at);
});
test('a corner, side, end or bend can be dragged', () => {
  const r = { kind: 'rect', at: [0, 0], w: 10, h: 6, angle: 0 }, g = I.grips(r);
  assert.deepStrictEqual(g[2].set([20, 9]), { at: [0, 0], w: 20, h: 9 }); assert.deepStrictEqual(g[0].set([-2, 1]), { at: [-2, 1], w: 12, h: 5 }); assert.deepStrictEqual(g[5].set([14, 50]), { at: [0, 0], w: 14, h: 6 });
  assert.deepStrictEqual(g[2].set([-4, -3]), { at: [-4, -3], w: 4, h: 3 }, 'past the other corner');
  const q = Object.assign({}, ALL.rect, I.grips(ALL.rect)[2].set([30, 20])); near(V.drafting.corners(q)[0], [2, 3]); near(V.drafting.corners(q)[2], [30, 20]);
  const a = Object.assign({}, ALL.arc, I.grips(ALL.arc)[1].set([0, 9])); near(G.at(a.c, a.r, a.from), G.at([0, 0], 5, 0.3)); near(G.distance([0, 9], I.arcPoints(a, 0.001)), 0, 0.01);
  assert.deepStrictEqual(I.grips(ALL.text)[1].set([0, 4]).leader, [[-4, 2], [0, 4]]);
  for (const it of Object.values(ALL)) for (const k of I.grips(it)) assert.ok(I.prims(Object.assign({}, it, k.set([3.3, 7.7]))).length, `${it.kind} still draws`);
});
test('an arc through three points, either way round', () => {
  for (const m of [[5, 5], [5, -5], [5, 1]]) { const q = G.arcThrough([0, 0], m, [10, 0]); near(G.distance(m, I.arcPoints(q, 0.0001)), 0, 0.01); near(G.dist(q.c, [10, 0]), q.r); assert.ok(q.to > q.from); }
  assert.strictEqual(G.arcThrough([0, 0], [5, 0], [10, 0]), null);
});
test('the line of a section looks to its left, and in a mirror to the same side of the plan', () => {
  assert.deepStrictEqual(A.lookOf(ALL.cutline).map((n) => n + 0), [0, -1], 'drawn left to right it looks up the sheet');
  near(A.lookOf(I.transform(ALL.cutline, { flip: 'u' })), [0, -1]); near(A.lookOf(I.transform(ALL.cutline, { flip: 'v' })), [0, 1]); near(A.lookOf(Object.assign({}, ALL.cutline, { flip: true })), [0, 1]);
});
test('rubbing takes only the part touched; a shield lets less through', () => {
  const left = G.rub([[0, 0, 0.5], [100, 0, 0.5]], [50, 0], 5); assert.strictEqual(left.length, 2); near(left[0][1][0], 45, 1.5); near(left[1][0][0], 55, 1.5); assert.strictEqual(left[0].length, 2, 'no needless points');
  assert.strictEqual(G.rub([[0, 0], [10, 0]], [50, 0], 5), null); assert.deepStrictEqual(G.rub([[0, 0], [1, 0]], [0, 0], 5), []);
  assert.strictEqual(G.rub([[0, 0], [100, 0]], [50, 0], 5, () => false), null);
});
test('a record that lacks what it needs, or comes from later, draws nothing and breaks nothing', () => {
  for (const kind of I.kinds()) if (!['ink', 'picture'].includes(kind)) { const it = { kind, id: 'x' }; assert.deepStrictEqual(I.prims(it), []); assert.deepStrictEqual(I.snaps(it), []); assert.strictEqual(I.box(it), null); I.transform(it, { du: 1 }); I.grips(it); }
});
test('dashes grow with the drawing', () => { assert.deepStrictEqual(I.transform({ kind: 'line', a: [0, 0], b: [1, 0], dash: [1, 0.5] }, { k: 2 }).dash, [2, 1]); });
