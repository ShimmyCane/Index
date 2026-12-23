// node tests/test_keys.js — keyboard shortcuts: naming a key press, one key per command, and profiles
'use strict';
const assert = require('assert');
require('../js/tools.js');
require('../js/keys.js');
const V = globalThis.VL, K = V.keys;
const ok = (name, fn) => { fn(); console.log('ok', name); };
const press = (key, more) => K.keyName(Object.assign({ key, code: '' }, more));

ok('a key press has one name', () => {
  assert.deepStrictEqual([press('p'), press('P', { shiftKey: true }), press('z', { ctrlKey: true }), press('Z', { metaKey: true, shiftKey: true })], ['P', 'Shift+P', 'Ctrl+Z', 'Ctrl+Shift+Z']);
  assert.deepStrictEqual([press('?', { shiftKey: true }), press(' '), press('ArrowLeft', { shiftKey: true }), press('π', { altKey: true, code: 'KeyP' })], ['?', 'Space', 'Shift+Left', 'Alt+P']);
  assert.deepStrictEqual([press('Shift', { shiftKey: true }), press('Control', { ctrlKey: true }), press('Meta')], ['', '', '']);
});
ok('every command names a tool or an action once, and no standard key is used twice', () => {
  const ids = K.GROUPS.flatMap(([, l]) => l.map(([id]) => id));
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const id of ids.filter((i) => i.startsWith('tool:'))) assert.ok(id === 'tool:pencil' || id === 'tool:hand' || id === 'tool:erase' || V.tools.known(id.slice(5)), id);
  for (const t of Object.keys(V.tools.TOOLS)) assert.ok(t === 'red' || t === 'rubber' || ids.includes(`tool:${t}`), `${t} can have a key`);
  const std = K.GROUPS.flatMap(([, l]) => l.flatMap(([, , k]) => k));
  assert.strictEqual(new Set(std).size, std.length);
  assert.ok(std.every((k) => !K.RESERVED.has(k)));
});
ok('a key given to one command is taken from the other, and only the changes are kept', () => {
  const a = K.assign({}, 'do:talk', 'P');
  assert.deepStrictEqual([a.from, a.keys], ['tool:pencil', { 'tool:pencil': [], 'do:talk': ['P'] }]);
  const map = K.effective(a.keys);
  assert.deepStrictEqual([K.lookup(map, 'P'), K.lookup(map, 'R'), K.lookup(map, 'E'), map['tool:pencil']], ['do:talk', '', 'tool:erase', []]);
  const back = K.assign(K.assign(a.keys, 'do:talk', 'R').keys, 'tool:pencil', 'P');
  assert.deepStrictEqual(back.keys, {});
  assert.deepStrictEqual(K.assign({}, 'tool:erase', '').keys, { 'tool:erase': [] });
});
ok('a choice beats a standard key, so a command added later cannot take it', () => {
  assert.strictEqual(K.lookup(K.effective({ 'do:sag': ['V'] }), 'V'), 'do:sag');
  assert.deepStrictEqual(K.effective({ 'do:sag': ['V'] })['tool:select'], []);
});
ok('a new device takes the profile marked for it; one that has chosen keeps its own', () => {
  const fresh = K.device(undefined);
  assert.deepStrictEqual([fresh.chosen, fresh.list.length, fresh.use], [false, 1, 'main']);
  const rows = [{ id: 'kp1', name: 'Studio', keys: { 'do:talk': ['Q'] }, default_at: null, updated_at: '2030-02-02' }, { id: 'kp2', name: 'Laptop', keys: { 'do:talk': ['G'] }, default_at: '2030-01-01', updated_at: '2030-01-01' }];
  const got = K.take(fresh, rows, true);
  assert.deepStrictEqual([got.use, got.chosen, got.list.map((p) => p.name)], ['kp2', true, ['Studio', 'Laptop']]);
  const mine = K.device({ use: 'main', chosen: true, list: [{ id: 'main', name: 'My keys', keys: { 'do:talk': ['J'] } }] });
  const more = K.take(mine, rows, false);
  assert.deepStrictEqual([more.use, more.list.length], ['main', 3]);
  assert.deepStrictEqual(K.profile({ id: 'x', keys: { 'no:such': ['A'], 'tool:pencil': 'P' } }).keys, {});
});
