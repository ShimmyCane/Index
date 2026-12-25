// A project as one file: out and in again, nothing lost; a broken one refused. Run: node tests/test_vellumfile.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/data/vellumfile.js');
const none = { sheets: [], items: [], ops: [], words: [], media: [], notes: [] };
const project = { id: 'p1', name: 'Kite', updated: 'x' }, records = Object.assign({}, none, {
  sheets: [{ id: 's1', project: 'p1', name: 's1', window: { u0: 0, v0: 0, w: 1, h: 1 }, lenses: [{ on: 's2' }] }, { id: 's2', project: 'p1', liesOn: 's1', set: { at: 0, pages: [{ id: 'q', w: 1, h: 1 }] } }],
  items: [{ id: 'i1', project: 'p1', sheet: 's1', kind: 'text', text: 's1 “é” 図', at: [1, 2] }, { id: 'i2', project: 'p1', sheet: 's1', kind: 'picture', media: 'm1' }],
  ops: [{ id: 'o1', project: 'p1', sheet: 's1', seq: 1, op: { id: 's1', op: 'add', strokes: ['i1'] } }], words: [{ id: 'w1', project: 'p1', sheet: 's1', items: ['i1'], take: 'm1' }],
  media: [{ id: 'm1', project: 'p1', sheet: 's1', path: 's1/m1', shared: true, sent: true }, { id: 'q-s', project: 'p1', sheet: 's2' }, { id: 'q', project: 'p1', sheet: 's2' }],
});
const files = new Map([['m1', new Blob([new Uint8Array(3000).map((_, i) => i * 7)], { type: 'image/png' })], ['q', new Blob([])]]);
test('what is written is what is read', async () => {
  const got = await V.vellumFile.read(await V.vellumFile.write(project, records, files));
  assert.deepStrictEqual([got.project, got.records], [project, records]);
  assert.deepStrictEqual([...got.files].map(([id, b]) => [id, b.type, b.size]), [['m1', 'image/png', 3000], ['q', '', 0]]);
  assert.deepStrictEqual(Buffer.from(await got.files.get('m1').arrayBuffer()), Buffer.from(await files.get('m1').arrayBuffer()));
});
test('a broken, short or strange file is refused in plain words', async () => {
  const whole = await V.vellumFile.write(project, records, files), bytes = new Uint8Array(await whole.arrayBuffer());
  const spoil = (at) => { const b = bytes.slice(); b[at] ^= 1; return new Blob([b]); };
  await assert.rejects(V.vellumFile.read(new Blob(['%PDF-1.7'])), /not a copy made by/);
  await assert.rejects(V.vellumFile.read(new Blob([])), /not a copy made by/);
  await assert.rejects(V.vellumFile.read(whole.slice(0, 60)), /cut short/);
  await assert.rejects(V.vellumFile.read(whole.slice(0, whole.size - 1)), /cut short/);
  await assert.rejects(V.vellumFile.read(spoil(100)), /damaged/);
  await assert.rejects(V.vellumFile.read(spoil(bytes.length - 9)), /damaged/);
});
test('under new ids everything still points at its own', () => {
  const { project: p, records: r } = V.vellumFile.renew(project, records, { id: 'p9', updated: 'y' }), [a, b] = r.sheets, [t, pic] = r.items;
  assert.strictEqual(p.id, 'p9');
  const olds = new Set(Object.values(records).flat().map((q) => q.id));
  for (const q of Object.values(r).flat()) assert.ok(!olds.has(q.id) && q.project === 'p9' && q.updated === 'y');
  assert.deepStrictEqual([a.lenses[0].on, b.liesOn, a.name, t.text, t.sheet, pic.media], [b.id, a.id, 's1', 's1 “é” 図', a.id, r.media[0].id]);
  assert.deepStrictEqual([r.ops[0].op.id, r.ops[0].op.strokes, r.words[0].items, r.words[0].take], ['s1', [t.id], [t.id], pic.media]);
  assert.deepStrictEqual([r.media[2].id, r.media[1].id], [b.set.pages[0].id, `${b.set.pages[0].id}-s`]);
  assert.deepStrictEqual([r.media[0].path, r.media[0].sent, r.media[0].shared], [`2/p9/${pic.media}`, undefined, undefined]);
});
