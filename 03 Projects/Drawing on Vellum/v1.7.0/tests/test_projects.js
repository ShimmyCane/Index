// Run: node "03 Projects/Drawing on Vellum/tests/test_projects.js"
const assert = require('assert');
const V = require('../js/model.js');
require('../js/projects.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };
const ids = (list) => list.map((p) => p.id);

test('a new project id has no hyphen, so <project>-<letter> can be split', () => {
  const made = new Set(Array.from({ length: 50 }, V.newProjectId));
  assert.strictEqual(made.size, 50);
  for (const id of made) assert.ok(/^p[a-z0-9]+$/.test(id), id);
});

test('the first project keeps the id blank, and examples are not in the list', () => {
  assert.deepStrictEqual(ids(V.projectList(undefined)), ['blank']);
  assert.deepStrictEqual(ids(V.projectList([{ id: 'bike', name: 'x' }, { id: 'pabc', name: 'Kite' }, { id: 'a-b', name: 'bad' }])), ['blank', 'pabc']);
  assert.deepStrictEqual([V.projectName([], 'bike'), V.projectName(V.projectList(), 'blank')], ['Stationary bike', 'First project']);
  assert.deepStrictEqual(V.seedEntries('pabc'), []);
});

test('the database list adds projects, renames, and leaves a waiting new name alone', () => {
  const kept = [{ id: 'blank', name: 'First project' }, { id: 'pone', name: 'Kite', rename: true }, { id: 'ptwo', name: 'Old', inDb: true }, { id: 'phere', name: 'Local' }];
  const out = V.mergeProjects(kept, [{ id: 'blank', name: 'New invention' }, { id: 'pone', name: 'Older name' }, { id: 'ptwo', name: 'Lamp' }, { id: 'pfar', name: 'Chair' }, { id: 'birdfeeder', name: 'Birdfeeder' }]);
  assert.deepStrictEqual(out.map((p) => [p.id, p.name, p.inDb]), [['blank', 'First project', true], ['pone', 'Kite', true], ['ptwo', 'Lamp', true], ['phere', 'Local', false], ['pfar', 'Chair', true]]);
  assert.strictEqual(V.cleanName('  a   new \n name '), 'a new name');
  assert.strictEqual(V.nextName([{ name: 'First project' }, { name: 'Project 3' }]), 'Project 4');
});

console.log(`${n} tests passed`);
