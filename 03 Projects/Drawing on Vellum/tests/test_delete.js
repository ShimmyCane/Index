// Archive and delete, without a browser. Run: node "03 Projects/Drawing on Vellum/tests/test_delete.js"
const assert = require('assert');
const V = require('../js/model.js');
require('../js/projects.js');
require('../js/remove.js');
let count = 0;
const test = (name, run) => { run(); count++; console.log('ok', name); };

test('deleted wins from either side; otherwise the later archive or restore', () => {
  assert.deepStrictEqual(V.mergeFlags({ x: 1 }, { x: 9, deleted: true }), { x: 1, deleted: true });
  assert.strictEqual(V.mergeFlags({ deleted: true }, { archived: false, archAt: 'b' }).deleted, true);
  assert.strictEqual(V.mergeFlags({ archived: false, archAt: 'b' }, { archived: true, archAt: 'a' }).archived, false);
  assert.strictEqual(V.mergeFlags({ x: 1 }, { archived: true, archAt: 'a' }).archived, true);
});

test('a wiped sheet keeps its letter and position, and nothing else of the drawing', () => {
  const s = { id: 'p1-B', letter: 'B', kind: 'top', name: 'Plan', rect: { x: 4, y: 5 }, win: { w: 40 }, strokes: [{ id: 's' }], speech: [{ text: 'hello' }], takes: [{ id: 't1' }], purge: ['t0'], note: 'n', package: {}, preview: 'data:x', partial: true };
  assert.deepStrictEqual(V.wipe(s).sort(), ['t0', 't1']);
  const row = V.tombstoneRow(s, 'now');
  assert.deepStrictEqual([row.letter, row.rect.x, row.rect.deleted, row.strokes, row.speech, row.takes, row.note, row.package, row.preview], ['B', 4, true, [], [], [], '', null, null]);
  assert.strictEqual(V.shownSheets([s, { rect: {} }, { rect: { archived: true } }]).length, 1);
});

test('the database’s flags reach the project list, and a deleted first project is not made again', () => {
  const list = V.mergeProjects([{ id: 'pa', name: 'A', rename: true }], [{ id: 'blank', name: 'First project', view: { deleted: true } }, { id: 'pa', name: 'old', view: { deleted: true } }, { id: 'pb', name: 'B', view: { archived: true, archAt: '2' } }]);
  assert.strictEqual(list.filter((p) => p.id === 'blank').length, 1);
  assert.ok(list.find((p) => p.id === 'blank').deleted && list.find((p) => p.id === 'pa').deleted && !list.find((p) => p.id === 'pa').rename);
  assert.ok(list.find((p) => p.id === 'pb').archived);
  assert.strictEqual(V.visibleProjects(list).length, 1, 'there is always one to open');
  assert.strictEqual(V.visibleProjects(V.projectList(list)).length, 1, 'and only one is added');
});

test('a restore made here is not undone by an older archive in the database', () => {
  const [p] = V.mergeProjects([{ id: 'blank', name: 'First project', archived: false, archAt: '5', flag: true }], [{ id: 'blank', name: 'First project', view: { archived: true, archAt: '3' } }]);
  assert.deepStrictEqual([p.archived, p.flag], [false, true]);
});
console.log(`${count} tests passed`);
