// The rules behind shortcuts, Find and "What I use". Run: node --test tests/test_keys.js
const test = require('node:test'), assert = require('node:assert');
const V = require('../js/ui/keyrules.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
// find.js and usage.js also add commands; here they get a page that takes them and does nothing.
const world = { VL: Object.assign({ command() {}, feature() {}, things: { GROUPS: [] }, commands: {} }, V) };
world.window = world;
for (const f of ['find', 'usage']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'features', `${f}.js`), 'utf8'), world);
const same = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);

const R = V.keyRules, LIST = [{ id: 'a', keys: ['P'] }, { id: 'b', keys: ['Ctrl+Z'] }, { id: 'c', keys: ['Left'] }, { id: 'd', keys: ['Left', 'X'] }, { id: 'e' }];
const ev = (key, o) => Object.assign({ key, code: '' }, o);

test('a key press has one name', () => {
  assert.strictEqual(R.nameOf(ev('p')), 'P');
  assert.strictEqual(R.nameOf(ev('P', { shiftKey: true })), 'Shift+P');
  assert.strictEqual(R.nameOf(ev('z', { metaKey: true })), 'Ctrl+Z', 'the Command key is Ctrl');
  assert.strictEqual(R.nameOf(ev('Z', { ctrlKey: true, shiftKey: true })), 'Ctrl+Shift+Z');
  assert.strictEqual(R.nameOf(ev('?', { shiftKey: true })), '?');
  assert.strictEqual(R.nameOf(ev('ArrowLeft', { shiftKey: true })), 'Shift+Left');
  assert.strictEqual(R.nameOf(ev('π', { altKey: true, code: 'KeyP' })), 'Alt+P', 'Alt changes the letter on a Mac');
  assert.strictEqual(R.nameOf(ev('Shift', { shiftKey: true })), '');
});
test('standard keys, and one that two may share', () => {
  const m = R.effective(LIST, null);
  same(R.lookup(m, 'Left'), ['c', 'd']);
  same(m.e, []);
});
test('a chosen key is taken from whoever had it', () => {
  const got = R.assign(LIST, {}, 'e', 'P');
  same(got.from, ['a']);
  const m = R.effective(LIST, got.keys);
  same([m.a, m.e], [[], ['P']]);
});
test('a set keeps only what differs, and a key can be taken away and given back', () => {
  let own = R.assign(LIST, {}, 'a', '').keys;
  same(own, { a: [] });
  own = R.assign(LIST, own, 'a', 'P').keys;
  same(own, {});
});
test('a new command arrives with its key in an old set; a broken set is passed over', () => {
  const m = R.effective(LIST.concat({ id: 'new', keys: ['N'] }), { a: ['Q'], gone: ['G'], b: 'nonsense' });
  same([m.a, m.b, m.new], [['Q'], ['Ctrl+Z'], ['N']]);
  same(R.trim(LIST, { gone: ['G'], a: ['Q'] }), { a: ['Q'] });
});

test('Find: number before name before words; every word must be there', () => {
  const { search, score, piece } = world.VL.finding;
  const s = (id, number, name, more) => ({ sheet: { id }, texts: [{ text: number, as: 'number' }, { text: name, as: 'name' }, ...(more || [])] });
  const all = [s('1', 'B', 'A perch'), s('2', 'A', 'Front'), s('3', 'C', 'Plan', [{ text: 'cedar shingles on the roof', as: 'on it' }])];
  same(search(all, 'a').map((r) => r.sheet.id).slice(0, 2), ['2', '1']);
  same(search(all, 'a front').map((r) => r.sheet.id), ['2']);
  same(search(all, 'shingles').map((r) => [r.sheet.id, r.as]), [['3', 'on it']]);
  same(search(all, '   '), []);
  same(search(all, '(*['), []);
  assert(score('Front', ['front']) > score('Front porch', ['front']));
  assert(piece(`${'x '.repeat(80)}cedar ${'y '.repeat(80)}`, ['cedar']).includes('cedar'));
});

test('What I use: used first, never used apart, held time in words, a table to copy', () => {
  const { sort, table, held } = world.VL.usageRules;
  const row = (command, uses, picks, seconds) => ({ command, uses, picks, seconds, days: 1, last: '2026-12-01' });
  const things = new Map([['tool:pencil', { name: 'Pencil', group: 'draw' }], ['tool:move', { name: 'Move', group: 'look' }], ['x', { name: 'A | B', group: 'app' }]]);
  const got = sort([row('tool:pencil', 9, 2, 300), row('tool:move', 0, 4, 10), row('x', 0, 0, 0), row('old.one', 1, 0, 0)], things);
  same(got.used.map((r) => [r.name, r.count]), [['Pencil', 9], ['Move', 4], ['old.one', 1]]);
  same(got.never.map((r) => r.command), ['x']);
  same([held(10), held(300), held(7200)], ['', '5 min', '2.0 h']);
  const t = table(got, { build: '2.1.0', span: '30 days', devices: 1, groupName: (g) => g });
  assert(t.includes('| Pencil | draw | 9 | 2 | 5.0 | 1 | 2026-12-01 |') && t.includes('Not used: A | B.'));
});
