// The usage tracker. Run: node tests/test_usage.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/usage.js');
test('counts by day, and says what is used most and never', () => {
  let t = new Date(2026, 0, 5, 9).getTime();
  const u = V.createUsage({ now: () => t });
  u.count('sheet.fold'); assert.strictEqual(u.rows().length, 0, 'nothing before the device is known');
  u.open('dev1', []);
  u.count('tool:rect', 'pick'); u.count('tool:rect'); u.count('tool:rect'); u.count('sheet.fold');
  t += 86400000; u.count('tool:rect');
  const r = u.report(30, ['tool:arc', 'tool:rect']);
  assert.deepStrictEqual([r[0].command, r[0].uses, r[0].picks, r[0].days], ['tool:rect', 3, 1, 2]);
  assert.deepStrictEqual([r[2].command, r[2].uses], ['tool:arc', 0]);
  assert.strictEqual(u.report(1)[0].uses, 1);
});
test('time counts while a tool is in use, not while it lies there', () => {
  let t = 1e12; const u = V.createUsage({ now: () => t }); u.open('d', []);
  u.touch('pencil'); t += 5000; u.touch('pencil'); t += 3600000; u.touch('pencil');
  assert.strictEqual(u.report(0)[0].seconds, 5);
});
test('clear takes every count away, tells the saving, and counting starts again from nothing', () => {
  const u = V.createUsage({ now: () => 1e12 }), told = []; u.open('d', []);
  u.count('a'); u.count('a'); u.on('change', (r) => told.push(r)); u.clear();
  assert.strictEqual(u.rows().length, 0);
  assert.ok(told[0].deleted && !('uses' in told[0]));
  const row = V.records.toRow('usage', told[0]);
  assert.strictEqual(row.uses, 0, 'the column may not be empty');
  u.count('a');
  assert.strictEqual(u.report(0)[0].uses, 1);
  assert.ok(told[1].updated > told[0].updated);
});
test('what is left of a deleted record still fits its table', () => {
  const gone = V.records.tombstone('ops', { id: 'e', project: 'p', seq: 1, status: 'proposed', author: 'ai', op: { op: 'delete', id: 'x' } }, '2026-01-01T00:00:00Z');
  assert.strictEqual(V.records.toRow('ops', gone).author, 'ai');
  assert.strictEqual(V.records.toRow('projects', V.records.tombstone('projects', { id: 'p', name: 'x' }, '2026-01-01T00:00:00Z')).name, '');
});
