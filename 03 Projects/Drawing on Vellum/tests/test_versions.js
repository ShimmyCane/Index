// Versions, pins, the notes list and long database lists. Run: node "03 Projects/Drawing on Vellum/tests/test_versions.js"
// The database is a stand-in; the live project is never contacted.
const assert = require('assert');
require('../js/model.js');
require('../js/cloud.js');
require('../js/versions.js');
const V = globalThis.VL;
let passed = 0;
const test = async (name, run) => { await run(); passed++; console.log('ok', name); };

// A log of n adds, ten to an accept.
const log = (n) => Array.from({ length: n }, (_, i) => ({ id: `e-${String(i).padStart(5, '0')}`, seq: i + 1, status: 'accepted', rev: Math.floor(i / 10) + 1, batch: null, author: 'ai', sheet_id: null, note: null, op: { op: 'add', shape: 'ball', id: `p${i}`, center: [i % 40, Math.floor(i / 40), 1], d: 1 } }));

// Answers like PostgREST: never more than 1000 rows, whatever is asked for.
function fake(tables) {
  const asked = [];
  const fetch = async (address, init) => {
    const url = new URL(address);
    if (url.pathname.startsWith('/auth/')) return { ok: true, status: 200, json: async () => ({ access_token: 'a', refresh_token: 'r' }) };
    const table = url.pathname.split('/').pop();
    if (init && init.method === 'POST') { const rows = JSON.parse(init.body); asked.push({ table, sent: rows.length }); return { ok: true, status: 201, json: async () => ({}) }; }
    const limit = Math.min(Number(url.searchParams.get('limit') || 1000), 1000), offset = Number(url.searchParams.get('offset') || 0);
    asked.push({ table, offset, order: url.searchParams.get('order') });
    return { ok: true, status: 200, json: async () => tables[table].slice(offset, offset + limit) };
  };
  return { fetch, asked };
}
async function signedIn(tables) {
  const db = fake(tables), kept = {};
  const cloud = V.createCloud({ fetch: db.fetch, storage: { getItem: (k) => kept[k] || null, setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } } });
  await cloud.signIn('someone@example.com', 'not-a-real-password');
  return { cloud, asked: db.asked };
}

(async () => {
  await test('operations and sheets are read past the database’s 1000 rows', async () => {
    const ops = log(2600), sheets = Array.from({ length: 1001 }, (_, i) => ({ id: `s${i}` }));
    const { cloud, asked } = await signedIn({ vl_ops: ops, vl_sheets: sheets, vl_notes: [] });
    const got = await cloud.listEntries();
    assert.strictEqual(got.length, 2600);
    assert.strictEqual(new Set(got.map((e) => e.id)).size, 2600);
    assert.deepStrictEqual(asked.filter((a) => a.table === 'vl_ops').map((a) => [a.offset, a.order]), [[0, 'seq,id'], [1000, 'seq,id'], [2000, 'seq,id']]);
    assert.strictEqual((await cloud.listSheets()).length, 1001);
    assert.deepStrictEqual(await cloud.check(), { sheets: 1001, operations: 2600 });
    assert.deepStrictEqual(await cloud.listNotes(), []);
  });
  await test('a long log is sent in pieces', async () => {
    const { cloud, asked } = await signedIn({});
    await cloud.pushEntries(log(2600));
    assert.deepStrictEqual(asked.map((a) => a.sent), [1000, 1000, 600]);
  });
  await test('2600 operations replay quickly, and each version holds what it should', () => {
    const entries = log(2600), began = Date.now();
    assert.strictEqual(V.replay(entries).parts.length, 2600);
    assert.strictEqual(V.replay(entries, 3).parts.length, 30);
    assert.strictEqual(V.withProposals(entries).model.parts.length, 2600);
    assert.ok(Date.now() - began < 1500, `replay took ${Date.now() - began} ms`);
  });
  await test('applyOp still returns a new model and leaves the old one alone', () => {
    const one = V.applyOp(V.replay([]), log(1)[0].op), two = V.applyOp(one, { op: 'delete', id: 'p0' });
    assert.deepStrictEqual([one.parts.length, two.parts.length], [1, 0]);
    assert.throws(() => V.applyOp(one, { op: 'modify', id: 'p0', set: { d: -1 } }));
    assert.strictEqual(one.parts[0].d, 1);
  });
  await test('stepping and pinning a view', () => {
    const v = V.versions, base = { x: 1, y: 2 };
    assert.strictEqual(v.label(base, 5, null), 'Latest · v5');
    const back = v.step(base, -1, 5, null);
    assert.deepStrictEqual(back, { x: 1, y: 2, ver: 4 });
    assert.strictEqual(v.label(back, 6, null), 'v4 · latest is v6');
    assert.deepStrictEqual(v.step(back, 1, 5, null), base);                  // at the latest it follows again
    const held = v.pin(back, true, 5, null);
    assert.deepStrictEqual(held, { x: 1, y: 2, ver: 4, pin: true });
    assert.strictEqual(v.label(v.step(back, -1, 5, null), 5, null), 'v3 · latest is v5');
    assert.strictEqual(v.label(held, 5, null), 'Pinned v4 · latest is v5');
    assert.deepStrictEqual(v.step(held, 1, 5, null), { x: 1, y: 2, ver: 5, pin: true });
    assert.strictEqual(v.label(v.step(held, 1, 5, null), 5, null), 'Pinned v5 · latest');
    assert.strictEqual(v.shown(held, 2, null), 2);                           // undone: show what there is
    assert.strictEqual(v.label(held, 2, null), 'Pinned v4 (undone) · latest is v2');
    assert.strictEqual(v.step({ ver: 0 }, -1, 5, null).ver, 0);
    assert.deepStrictEqual(v.pin(held, false, 5, null), base);
  });
  await test('open notes: the database’s word wins, unsent ones are marked', () => {
    const local = [{ id: 'a', body: 'one', sent: true, created_at: '2026-01-01' }, { id: 'b', body: 'two', created_at: '2026-01-03' }, { id: 'c', body: 'gone', sent: true }];
    const remote = [{ id: 'a', body: 'one', status: 'done', created_at: '2026-01-01' }, { id: 'd', body: 'from elsewhere', status: 'new', created_at: '2026-01-02' }];
    assert.deepStrictEqual(V.versions.notes(local, remote).map((n) => [n.id, n.status, !!n.unsent]), [['b', 'new', true], ['d', 'new', false], ['a', 'done', false]]);
    assert.strictEqual(V.versions.notes(local, null).length, 3);             // signed out: what is kept here
  });
  console.log(`${passed} tests passed`);
})().catch((e) => { console.error(e); process.exit(1); });
