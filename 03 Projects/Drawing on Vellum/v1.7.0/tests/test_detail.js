// Detail sketches: scales, bounds, and painting every Quick Detail example into a recording context.
// Run: node tests/test_detail.js   (the examples are read from the Quick Detail clone, if it is on this machine)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
global.VL = {};
const D = require('../js/detail.js');
let n = 0;
const test = (name, run) => { run(); n++; console.log(`ok ${name}`); };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('scale: the paper scales give real inches per paper inch; NTS, image and unknown give 1', () => {
  assert.strictEqual(D.factorOf('3"=1\'-0"'), 4);
  assert.strictEqual(D.factorOf('1/4"=1\'-0"'), 48);
  assert.strictEqual(D.factorOf('1 1/2"=1\'-0"'), 8);
  assert.strictEqual(D.factorOf('1/16"=1\'-0"'), 192);
  assert.strictEqual(D.factorOf('6"=1\'-0"'), 2);
  assert.strictEqual(D.factorOf('Full size'), 1);
  assert.strictEqual(D.factorOf('NTS'), 1);
  assert.strictEqual(D.factorOf('image'), 1);
  assert.strictEqual(D.factorOf('gibberish'), 1);
  assert.strictEqual(D.factorOf(undefined), 1);
  assert.strictEqual(D.factorOf(null), 1);
});

test('bounds: an empty or bad list gives a zero box, never NaN', () => {
  for (const items of [[], null, undefined, [null, 3, 'x'], [{ kind: 'stroke', pts: [[NaN, 1]] }], [{ kind: 'junk' }]]) {
    const b = D.bounds(items, 4);
    assert.deepStrictEqual([b.u0, b.v0, b.w, b.h], [0, 0, 0, 0]);
  }
});

test('bounds: a stroke grows by half its width; points are kept, bad points dropped', () => {
  const b = D.bounds([{ kind: 'stroke', w: 0.1, pts: [[0, 0, 0.5], [10, 4, 0.5], [NaN, 2, 0.5]] }], 4);
  assert.ok(b.u0 < 0 && b.v0 < 0, 'stroke pads outward');
  assert.ok(b.w > 10 && b.w < 10.2, `width ${b.w}`);
  assert.ok(b.h > 4 && b.h < 4.2, `height ${b.h}`);
});

test('bounds: a note covers its wrapped text box and its leader tip', () => {
  const b = D.bounds([{ kind: 'note', at: [0, 0], text: 'Flashing lap at every joint of the membrane', size: 0.1, width: 1, leaders: [{ tip: [-6, 2] }] }], 4);
  assert.ok(b.u0 <= -6, `tip reaches the left: ${b.u0}`);
  assert.ok(b.w > 6.5, `box and tip: ${b.w}`);
  assert.ok(b.h > 0.4, `wrapped lines: ${b.h}`);
});

test('bounds: a rotated image gives its turned corners', () => {
  const b = D.bounds([{ kind: 'image', src: 'data:image/png;base64,AAAA', at: [0, 0], w: 4, h: 2, rot: Math.PI / 2 }], 1);
  near(b.w, 2, 1e-6); near(b.h, 4, 1e-6);
});

test('bounds: a dimension covers its two points', () => {
  const b = D.bounds([{ kind: 'dim', mode: 'ortho', p1: [0, 0], p2: [24, 0], at: [12, -3] }], 4);
  assert.ok(b.u0 <= 0 && b.u0 + b.w >= 24);
});

// A recording context: every number that reaches it is checked, and every call is counted.
function recorder() {
  const bad = [];
  const calls = { n: 0 };
  const check = (name, v) => { if (typeof v === 'number' && !isFinite(v)) bad.push(`${name}=${v}`); };
  const base = {
    save() {}, restore() {}, beginPath() {}, closePath() {}, stroke() {}, fill() {}, fillRect() {}, fillText() {},
    moveTo(x, y) { check('moveTo', x); check('moveTo', y); calls.n++; },
    lineTo(x, y) { check('lineTo', x); check('lineTo', y); calls.n++; },
    quadraticCurveTo(a, b, c, d) { [a, b, c, d].forEach((v) => check('quad', v)); calls.n++; },
    arc(x, y, r, a0, a1) { [x, y, r, a0, a1].forEach((v) => check('arc', v)); calls.n++; },
    translate(x, y) { check('translate', x); check('translate', y); },
    rotate(a) { check('rotate', a); },
    drawImage(im, x, y, w, h) { [x, y, w, h].forEach((v) => check('drawImage', v)); calls.n++; }
  };
  const ctx = new Proxy(base, {
    set(t, key, value) { check(String(key), value); t[key] = value; return true; },
    get(t, key) { return key in t ? t[key] : undefined; }
  });
  return { ctx, bad, calls };
}

const EX_DIR = '/home/user/shimmycane/quick-detail/docs/examples';
function listJson(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listJson(p));
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}
// Some example files are one drawing ({ items }), some are a bare list of items.
function itemsOf(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  return [];
}

test('painting: the recording context gets only finite numbers, for a stroke set of 300 strokes', () => {
  const items = [];
  for (let s = 0; s < 300; s++) {
    const pts = [];
    for (let i = 0; i < 40; i++) pts.push([s * 0.1 + Math.cos(i / 4), i * 0.2, 0.2 + (i % 5) / 6]);
    items.push({ kind: 'stroke', id: 's' + s, w: 0.02, c: 'ink', pts });
  }
  const r = recorder();
  const t0 = process.hrtime.bigint();
  D.paint(r.ctx, items, 4, { x: 10, y: 20, k: 12 });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.deepStrictEqual(r.bad, []);
  assert.ok(r.calls.n > 300, 'strokes were drawn');
  console.log(`   (300 strokes in ${ms.toFixed(1)} ms with the recording context)`);
});

test('painting: a shape of every kind, unknown kinds skipped, no NaN', () => {
  const items = [
    { kind: 'hatch', pattern: 'earth', pts: [[0, 0], [8, 0], [8, 3], [0, 3]], outline: true },
    { kind: 'hatch', pattern: 'mystery-pattern', pts: [[0, 0], [8, 0], [8, 3]], outline: true },
    { kind: 'hatch', pattern: 'concrete', pts: [[0, 0], [8, 0], [8, 3], [0, 3]] },
    { kind: 'hatch', pattern: 'steel', pts: [[0, 0], [8, 0], [8, 3], [0, 3]] },
    { kind: 'hatch', pattern: 'brick', pts: [[0, 0], [8, 0], [8, 3], [0, 3]] },
    { kind: 'hatch', pattern: 'insulation', pts: [[0, 0], [8, 0], [8, 3], [0, 3]] },
    { kind: 'hatch', pattern: 'screen', pts: [[0, 0], [8, 0], [8, 3], [0, 3]] },
    { kind: 'hatch', pattern: 'wood1', pts: [[0, 0], [8, 0], [8, 3], [0, 3]] },
    { kind: 'note', at: [10, 1], text: 'Drip edge, under the underlayment at the eave, lapped 2 inches', width: 1.5, size: 0.09, justify: 'left', leaders: [{ tip: [4, 2], arrow: 'open' }] },
    { kind: 'note', at: [10, 4], text: 'Right side note', width: 2, leaders: [{ tip: [14, 2], arrow: 'dot' }], c: 'red' },
    { kind: 'dim', mode: 'ortho', p1: [0, 0], p2: [8, 0], at: [4, -2] },
    { kind: 'dim', mode: 'aligned', p1: [0, 3], p2: [4, 6], at: [1, 1], text: 'SPEC <>' },
    { kind: 'dim', mode: 'angular', vertex: [0, 0], p1: [4, 0], p2: [0, 4], at: [3, 3] },
    { kind: 'line', pts: [[-2, -2], [12, -2], [12, 6]], weight: 'w3', pen: 'blue' },
    { kind: 'rect', x: 0, y: 0, w: 8, h: 3, weight: 'w2' },
    { kind: 'image', src: 'data:image/png;base64,AAAA', at: [0, 0], w: 2, h: 2, rot: 0.3 },
    { kind: 'block', at: [0, 0] },
    { kind: 'note', at: [NaN, 0], text: 'bad' },
    null,
    { kind: 'stroke', pts: [[1, 1, 0.5]], w: 0.02 }
  ];
  const r = recorder();
  D.paint(r.ctx, items, 4, { x: 0, y: 0, k: 20 });
  assert.deepStrictEqual(r.bad, []);
});

test('painting: an unknown factor and a missing place still paint', () => {
  const r = recorder();
  D.paint(r.ctx, [{ kind: 'stroke', pts: [[0, 0, 0.5], [1, 1, 0.5]], w: 0.02 }], undefined, undefined);
  assert.deepStrictEqual(r.bad, []);
});

test('painting: every Quick Detail example paints without a throw or NaN (skipped if the clone is absent)', () => {
  const files = listJson(EX_DIR);
  if (!files.length) { console.log('   (skipped: Quick Detail examples not on this machine)'); n++; return; }
  let drawings = 0;
  for (const f of files) {
    let data;
    try { data = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
    const items = itemsOf(data);
    const factor = D.factorOf(data && data.scale);
    const r = recorder();
    assert.doesNotThrow(() => D.paint(r.ctx, items, factor, { x: 5, y: 5, k: 10 }), path.basename(f));
    assert.deepStrictEqual(r.bad, [], `${path.basename(f)} has a non-finite number`);
    const b = D.bounds(items, factor);
    assert.ok([b.u0, b.v0, b.w, b.h].every(Number.isFinite), `${path.basename(f)} bounds`);
    drawings++;
  }
  console.log(`   (${drawings} example files painted)`);
});

console.log(`${n} tests passed`);
