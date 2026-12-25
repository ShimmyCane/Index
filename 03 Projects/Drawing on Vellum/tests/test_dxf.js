// The DXF file: node tests/test_dxf.js [file.dxf]. With a file name it also writes a made-up detail there, for another reader.
const { test } = require('node:test'), assert = require('assert'), fs = require('fs'), V = require('../js/core/dxf.js');
require('../js/core/units.js'); require('../js/core/sheets.js');
const { detail } = require('./smoke_drafting.js');
const pairs = (text) => { const l = text.split('\r\n'), out = []; for (let i = 0; i + 1 < l.length; i += 2) out.push([Number(l[i]), l[i + 1]]); return out; };
const some = [
  { kind: 'line', a: [0, 0], b: [10, 5], color: 'red', weight: 'w4' }, { kind: 'rect', at: [2, 3], w: 4, h: 2, angle: 0 }, { kind: 'circle', c: [5, 5], r: 1.5, dash: [1, 0.5] },
  { kind: 'arc', c: [0, 0], r: 2, from: 0, to: Math.PI / 2 }, { kind: 'text', at: [1, 1], text: 'Weep 24" o.c. – 45°\nsecond', h: 0.5 }, { kind: 'hatch', pattern: 'solid', pts: [[0, 0], [3, 0], [4, 2], [2, 4], [0, 2]] },
  { kind: 'dim', mode: 'ortho', orient: 'h', a: [0, 0], b: [48, 0], at: [0, -5], h: 1 }, { kind: 'ink', pen: 'red', pts: [[0, 0, 0.5], [1, 1, 0.5], [2, 0, 0.5]] }, { kind: 'picture', u: 0, v: 0, w: 2, h: 2 },
  { kind: 'cutline', a: [0, 9], b: [20, 9], label: 'S1', h: 0.5 },
];
const entities = (text) => { const out = []; let on = false; for (const [c, v] of pairs(text)) { if (c === 2 && v === 'ENTITIES') on = true; if (!on) continue; if (c === 0) { if (v === 'ENDSEC') break; out.push({ kind: v, f: [] }); } else if (out.length) out[out.length - 1].f.push([c, v]); } return out; };
const get = (e, c) => (e.f.find((q) => q[0] === c) || [])[1];
for (const version of ['2000', '12']) test(`version ${version}: real entities, y up, in inches`, () => {
  const { text, left } = V.dxf.write({ sheets: [{ sheet: { number: 'A1' }, items: some }], version }), all = entities(text), of = (k) => all.filter((e) => e.kind === k);
  assert.strictEqual(left, 1); assert.ok(!/NaN|undefined|Infinity/.test(text));
  const line = of('LINE')[0]; assert.deepStrictEqual([10, 20, 11, 21, 8, 62].map((c) => get(line, c)), ['0.0', '0.0', '10.0', '-5.0', 'A-DETL', '1']);
  const arc = of('ARC')[0]; assert.deepStrictEqual([Number(get(arc, 50)), Number(get(arc, 51))], [270, 0], 'below the centre on the sheet is below it in CAD');
  assert.strictEqual(get(of('CIRCLE')[0], 40), '1.5'); assert.ok(/^VELLUM_/.test(get(of('CIRCLE')[0], 6)));
  const words = of('TEXT').map((e) => get(e, 1)); assert.ok(words.includes('Weep 24" o.c. - 45%%d') && words.includes('second') && words.includes("4'-0\"") && words.includes('S1'), words.join('|'));
  assert.ok(of(version === '12' ? 'POLYLINE' : 'LWPOLYLINE').some((e) => get(e, 8) === 'V-SKETCH'));
  assert.ok(text.startsWith('  0\r\nSECTION') && text.endsWith('EOF\r\n'));
});
test('handles are used once, and a stack keeps its sheets apart by layer', () => {
  const { text } = V.dxf.write({ sheets: [{ sheet: { number: 'A1' }, items: some }, { sheet: { number: 'A1.2' }, items: some.slice(0, 2) }] });
  const hands = pairs(text).filter(([c, v], i, l) => (c === 5 && l[i - 1][1] !== '$HANDSEED') || c === 105).map((q) => q[1]);
  assert.strictEqual(new Set(hands).size, hands.length); assert.ok(entities(text).some((e) => get(e, 8) === 'A1-2_A-DETL'));
});
test('what a nearer shape covers is left out', () => {
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], long = (r) => r.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0);
  const got = V.hidden.lines([{ id: 'front', near: 5, pts: box(5, -5, 4, 20) }, { id: 'back', near: 1, pts: box(0, 0, 20, 10) }]), sum = got.reduce((s, r) => s + long(r), 0);
  assert.ok(Math.abs(sum - (48 + 60 - 8)) < 1e-6, `${sum}`);
  assert.strictEqual(V.hidden.lines([{ id: 'a', near: 1, pts: box(0, 0, 2, 2) }, { id: 'a', near: 1, pts: box(2, 0, 2, 2) }]).reduce((s, r) => s + long(r), 0), 12, 'no seam inside one part');
});
test('colours find their nearest number', () => { assert.strictEqual(V.dxf.aci('#ff0000'), 1); assert.strictEqual(V.dxf.aci('#000000'), 7); assert.strictEqual(V.dxf.aci('green'), 94); assert.ok([5, 170].includes(V.dxf.aci('#0000ff'))); });
if (process.argv[2]) for (const version of ['2000', '12']) fs.writeFileSync(process.argv[2].replace(/\.dxf$/, `_${version}.dxf`), V.dxf.write({ version, sheets: [{ sheet: { number: 'D1' }, items: detail().concat(some), bubbles: [{ u: 0, v: 0, rx: 8, ry: 8, text: 'D1.1' }] }] }).text, 'latin1');
