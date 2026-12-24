// The document: one way to change, Undo, and what arrives from another device. Run: node tests/test_document.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/document.js');
require('../js/core/sheets.js');
function made() {
  let t = Date.parse('2026-01-01T00:00:00Z');
  const doc = V.createDocument({ now: () => new Date(t += 1000).toISOString() });
  doc.open({ id: 'p1', name: 'Test' }, { sheets: [Object.assign(V.sheets.make({ number: 'A' }), { id: 's1', project: 'p1', updated: '2025-01-01T00:00:00Z' })] });
  return doc;
}
test('a change is one step, and Undo and Redo take it back and again', () => {
  const doc = made();
  doc.change('Add', (tx) => { tx.put('items', { id: 'a', sheet: 's1', kind: 'ink', pts: [[0, 0]] }); tx.put('items', { id: 'b', sheet: 's1', kind: 'ink', pts: [[1, 1]] }); });
  assert.strictEqual(doc.items('s1').length, 2);
  assert.strictEqual(doc.undo(), 'Add'); assert.strictEqual(doc.items('s1').length, 0); assert.ok(doc.raw('items', 'a').deleted);
  assert.strictEqual(doc.redo(), 'Add'); assert.deepStrictEqual(doc.items('s1').map((i) => i.id), ['a', 'b']);
  doc.undo(); doc.redo(); doc.undo();
  assert.strictEqual(doc.items('s1').length, 0); assert.strictEqual(doc.canUndo(), '');
});
test('a drag is one step', () => {
  const doc = made();
  for (const x of [1, 2, 3]) doc.change('Move', (tx) => tx.patch('sheets', 's1', { x }), { join: 'd1' });
  assert.strictEqual(doc.sheet('s1').x, 3); doc.undo(); assert.strictEqual(doc.sheet('s1').x, 0); assert.strictEqual(doc.undo(), null);
  doc.redo(); assert.strictEqual(doc.sheet('s1').x, 3);
});
test('a delete keeps no drawing behind, and can be undone', () => {
  const doc = made();
  doc.change('Add', (tx) => tx.put('items', { id: 'a', sheet: 's1', kind: 'text', text: 'private words' }));
  doc.change('Delete', (tx) => tx.remove('items', 'a'));
  assert.ok(!JSON.stringify(doc.raw('items', 'a')).includes('private'));
  doc.undo(); assert.strictEqual(doc.item('a').text, 'private words');
});
test('a change that fails leaves nothing half done', () => {
  const doc = made();
  assert.throws(() => doc.change('Bad', (tx) => { tx.patch('sheets', 's1', { x: 9 }); tx.put('items', { id: 'z', sheet: 's1', kind: 'ink' }); throw new Error('no'); }));
  assert.strictEqual(doc.sheet('s1').x, 0); assert.strictEqual(doc.item('z'), null); assert.strictEqual(doc.items('s1').length, 0); assert.strictEqual(doc.canUndo(), '');
});
test('the later change wins, and Undo leaves another device its work', () => {
  const doc = made();
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Mine' }));
  const old = Object.assign({}, doc.sheet('s1'), { name: 'Old', updated: '2025-06-01T00:00:00Z' });
  assert.strictEqual(doc.receive('sheets', [old]).length, 0); assert.strictEqual(doc.sheet('s1').name, 'Mine');
  doc.receive('sheets', [Object.assign({}, old, { name: 'Theirs', updated: '2027-01-01T00:00:00Z' })]);
  assert.strictEqual(doc.sheet('s1').name, 'Theirs'); assert.strictEqual(doc.undo(), null); assert.strictEqual(doc.sheet('s1').name, 'Theirs');
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Mine again' }));
  assert.ok(Date.parse(doc.sheet('s1').updated) > Date.parse('2027-01-01T00:00:00Z'), 'a change always wins over what it changed');
});
test('a record goes to a row and back, and keeps fields it does not know', () => {
  const s = Object.assign({}, made().sheet('s1'), { later: { any: 'thing' } }), row = V.records.toRow('sheets', s);
  assert.deepStrictEqual(Object.keys(row).sort(), ['data', 'deleted', 'id', 'kind', 'name', 'number', 'project_id', 'updated_at']);
  assert.deepStrictEqual(V.records.fromRow('sheets', JSON.parse(JSON.stringify(row))), s);
});
