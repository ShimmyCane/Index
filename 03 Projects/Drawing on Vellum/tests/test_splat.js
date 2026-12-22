// The splat sample and the splat dialog's pure helpers. Run: node "03 Projects/Drawing on Vellum/tests/test_splat.js"
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { build, partTris, modelParts } = require('../tools/make_sample_splat.js');
const V = globalThis.VL;
const S = require('../js/splat.js');
const U = V.splatUtil;
let n = 0;
const test = (name, run) => { run(); n++; console.log(`ok ${name}`); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} is not ${b} within ${tol}`);

const bytes = build();
const file = fs.readFileSync(path.join(__dirname, '..', 'splats', 'birdfeeder.splat'));

test('the sample is a whole number of 32-byte splats, under 1.2 MB, and the file on disk is the same', () => {
  assert.strictEqual(bytes.length % 32, 0);
  assert.ok(bytes.length < 1.2e6, `size ${bytes.length}`);
  assert.ok(bytes.length / 32 > 20000);
  assert.ok(bytes.equals(file), 'splats/birdfeeder.splat is not the output of the tool; run it again');
});

test('the base64 copy for file:// holds the same bytes', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'splats', 'birdfeeder.splat.js'), 'utf8');
  const b64 = js.match(/"birdfeeder\.splat"\] = "([^"]+)"/)[1];
  assert.ok(Buffer.from(b64, 'base64').equals(bytes));
});

// Bounds, in the file (y up): x is the width, y is the height, z is the depth. The birdfeeder is 16 by 22.9 by 15.2 inches
// (the perch sets the width; the ridge sets the height; the bird and the tray set the depth).
test('the bounds match the birdfeeder size in inches, within 1 inch', () => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let o = 0; o < bytes.length; o += 32) for (let k = 0; k < 3; k++) {
    const v = bytes.readFloatLE(o + 4 * k);
    lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v);
  }
  const size = hi.map((h, k) => h - lo[k]);
  near(size[0], 16, 1, 'width');
  near(size[1], 22.9, 1, 'height');
  near(size[2], 15.2, 1, 'depth');
  near(lo[1], 0, 0.5, 'bottom sits on the base');
});

test('the bounds of the sampled points match the parts themselves (a second check from the surfaces)', () => {
  const pts = [];
  for (const part of modelParts()) for (const t of partTris(part)) for (const p of t) pts.push(p);
  // model (x, y, z) -> file (x, z, -y): compare the widths only, which need no sign change
  const w = (k) => { const v = pts.map((p) => p[k]); return Math.max(...v) - Math.min(...v); };
  near(w(0), 16, 0.5, 'surface width');
  near(w(2), 22.9, 0.5, 'surface height');
  near(w(1), 15.2, 0.5, 'surface depth');
});

test('no NaN or infinite numbers, and each splat has a unit-length rotation', () => {
  for (let o = 0; o < bytes.length; o += 32) {
    for (let k = 0; k < 6; k++) assert.ok(Number.isFinite(bytes.readFloatLE(o + 4 * k)));
    const q = [0, 1, 2, 3].map((k) => (bytes[o + 28 + k] - 128) / 128);
    near(Math.hypot(...q), 1, 0.03, 'quaternion length');
  }
});

test('the same output every run', () => {
  assert.ok(build().equals(bytes));
});

test('links: https only, github blob pages become raw addresses', () => {
  assert.deepStrictEqual(U.rawLink('https://github.com/me/room/blob/main/scan/room.ply'), { ok: true, url: 'https://raw.githubusercontent.com/me/room/main/scan/room.ply', github: true });
  assert.strictEqual(U.rawLink('https://example.org/a/b.splat').url, 'https://example.org/a/b.splat');
  assert.strictEqual(U.rawLink('https://github.com/me/room').github, false);
  assert.strictEqual(U.rawLink('http://example.org/a.splat').ok, false);
  assert.strictEqual(U.rawLink('ftp://example.org/a.splat').ok, false);
  assert.strictEqual(U.rawLink('not a link').ok, false);
  assert.strictEqual(U.rawLink('https://user:pw@example.org/a.splat').ok, false);
  assert.ok(U.rawLink('http://example.org/a').reason.includes('https'));
});

test('the list keeps only well-formed entries and names stay plain text', () => {
  const out = U.cleanList([
    { id: 'ok', name: '<b>Bold</b>', file: 'a.splat', note: 'n' },
    { id: 'bad id', name: 'x', file: 'a.splat' },
    { id: 'path', name: 'x', file: '../secret.ply' },
    { id: 'nofile', name: 'x' },
    null,
  ]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].name, '<b>Bold</b>');
  assert.strictEqual(out[0].js, null);
  assert.deepStrictEqual(U.cleanList(null), []);
});

test('a file name from a link survives a malformed escape', () => {
  assert.strictEqual(U.fileNameFrom('https://example.com/rooms/Living%20room.ply?x=1'), 'Living room.ply');
  assert.strictEqual(U.fileNameFrom('https://example.com/a/%E0%A4%A.ply'), '%E0%A4%A.ply');
  assert.strictEqual(U.fileNameFrom('https://example.com/'), 'linked splat');
  assert.strictEqual(U.fileNameFrom('https://example.com/a.splat#frag'), 'a.splat');
});

test('the splat type comes from the file name', () => {
  assert.strictEqual(U.fileTypeOf('Room.PLY'), 'ply');
  assert.strictEqual(U.fileTypeOf('a.sog'), 'sog');
  assert.strictEqual(U.fileTypeOf('a.jpg'), undefined);
});

test('the framing box leaves out stray splats, and a flip turns y and z', () => {
  const flat = [];
  for (let i = 0; i < 1000; i++) flat.push(i / 1000, 2 * (i / 1000), 3 * (i / 1000));
  flat.push(1000, 1000, 1000);                       // one stray splat
  const box = U.percentileBox(new Float32Array(flat), false);
  assert.ok(box.max[0] < 100, 'the stray splat is left out');
  const flipped = U.percentileBox(new Float32Array(flat), true);
  near(flipped.max[1], -box.min[1], 0.01, 'flip');
  near(flipped.min[2], -box.max[2], 0.01, 'flip z');
});

test('the camera stands in front and far enough to see the whole box', () => {
  const f = U.frameFor({ min: [-8, 0, -7], max: [8, 22.9, 8.2] }, 40);
  assert.ok(f.position[2] > 0 && f.position[1] > f.target[1]);
  const dist = Math.hypot(...f.position.map((v, k) => v - f.target[k]));
  const halfHeight = Math.hypot(8, 22.9, 15.2) / 2;
  assert.ok(dist * Math.tan((40 * Math.PI) / 360) > halfHeight * 0.9, 'the box fits the view');
});

test('a tall phone window stands further back, so nothing is cut off at the sides', () => {
  const box = { min: [-8, 0, -7], max: [8, 22.9, 8.2] }, away = (f) => Math.hypot(...f.position.map((v, k) => v - f.target[k]));
  const phone = away(U.frameFor(box, 40, 0.6)), square = away(U.frameFor(box, 40, 1)), wide = away(U.frameFor(box, 40, 2));
  assert.ok(phone > square * 1.4, 'further back');
  near(square, wide, 1e-9, 'a wide window is held by its height');
  assert.ok(phone * Math.tan((40 * Math.PI) / 360) * 0.6 > Math.hypot(16, 22.9, 15.2) / 2 * 0.9, 'the box fits from side to side');
});

test('the dialog module leaves the page three.js alone when loaded in Node', () => {
  assert.strictEqual(typeof V.createSplats, 'function');
  assert.strictEqual(globalThis.THREE, undefined);
});

console.log(`${n} tests passed`);
