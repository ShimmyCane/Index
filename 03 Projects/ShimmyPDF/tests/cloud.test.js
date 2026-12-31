// Share links and live markup, against a fake Supabase (no network): the real spdf-file handler, and in Node a copy of
// what spdf_push / spdf_pull / spdf_file_open do. The SQL itself is checked by supabase/test_001_spdf.sql, not here.
// Uses SP.io from the build when it is there; otherwise a small stand-in (and says which).
const fs = require('fs'), path = require('path'), os = require('os');
const { start, assert } = require('./harness');
const HOST = 'https://xabgankckrcuhcgdolrg.supabase.co';
const SHOTS = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'spdf-shots-'));
const OWNER = 'fake-owner-token';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fake(handle) {
  const db = { shares: [], ops: [], files: new Map(), seq: 0, pushes: 0, offline: new Set(), log: [] };
  const live = (t) => db.shares.find((s) => s.token === t && !s.revoked_at);
  const rpc = {
    spdf_push({ p_token, p_batches }, owner) {
      const s = live(p_token);
      if (!s) return { ok: false, error: 'gone' };
      if (s.mode !== 'edit') return { ok: false, error: 'view' };
      db.pushes++;
      const accepted = [], rejected = [];
      for (const b of p_batches) {
        assert(!b.base && !('synced' in b), 'a base or synced batch was pushed');
        // As in the SQL: a visitor may only set the scales of a page.
        const rest = (v) => JSON.stringify(Object.assign({}, v, { scales: undefined }));
        const page = !owner && b.changes.some((c) => c.k.startsWith('page:') && !(c.v && c.prev && rest(c.v) === rest(c.prev)));
        if (page) { rejected.push({ id: b.id, error: 'forbidden' }); continue; }
        if (!db.ops.some((o) => o.share === s.id && o.batch.id === b.id)) db.ops.push({ share: s.id, seq: ++db.seq, batch: b });
        accepted.push(b.id);
      }
      return { ok: true, accepted, rejected };
    },
    spdf_pull({ p_token, p_after }) {
      const s = live(p_token);
      if (!s) return { ok: false, error: 'gone' };
      const all = db.ops.filter((o) => o.share === s.id && o.seq > p_after);
      return { ok: true, mode: s.mode, ops: all.slice(0, 3).map((o) => ({ seq: o.seq, batch: o.batch })), more: all.length > 3 };   // small pages on purpose
    },
    spdf_file_open({ p_token }) { const s = live(p_token); if (!s) return []; s.opens++; return [{ name: s.name, mode: s.mode, paths: s.paths }]; },
  };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  async function serve(method, url, headers, body) {
    const u = new URL(url), p = decodeURIComponent(u.pathname), owner = headers.authorization === 'Bearer ' + OWNER;
    const data = () => JSON.parse(body.toString());
    db.log.push(method + ' ' + p);
    if (p === '/auth/v1/token') { const d = data(); return d.password === 'right' ? json(200, { access_token: OWNER, refresh_token: 'r', user: { email: d.email } }) : json(400, { error_description: 'Invalid login credentials' }); }
    if (p.startsWith('/rest/v1/rpc/')) {
      const name = p.slice('/rest/v1/rpc/'.length);
      if (name === 'spdf_file_open' && headers.authorization !== 'Bearer service') return json(401, { message: 'permission denied' });
      return json(200, rpc[name](data(), owner));
    }
    if (p === '/functions/v1/spdf-file') {
      return handle(new Request(url, { method: 'POST', body: body.toString() }), { url: HOST, key: 'service', fetch: (to, init) => serve(init.method, to, { authorization: init.headers.Authorization }, Buffer.from(init.body)) });
    }
    if (p.startsWith('/storage/v1/object/sign/spdf-files/')) {
      const file = p.slice('/storage/v1/object/sign/spdf-files/'.length);
      if (method === 'POST') { assert.strictEqual(headers.authorization, 'Bearer service'); return db.files.has(file) ? json(200, { signedURL: `/object/sign/spdf-files/${file}?token=sig` }) : json(404, { error: 'not found' }); }
      assert.strictEqual(u.searchParams.get('token'), 'sig');
      return new Response(db.files.get(file), { status: 200 });
    }
    if (!owner) return json(401, { message: 'permission denied' });
    if (p.startsWith('/storage/v1/object/spdf-files/')) {
      const file = p.slice('/storage/v1/object/spdf-files/'.length);
      if (method === 'DELETE') db.files.delete(file); else db.files.set(file, Buffer.from(body));
      return json(200, {});
    }
    if (p === '/rest/v1/spdf_shares') {
      if (method === 'POST') { db.shares.push(Object.assign({ opens: 0, revoked_at: null, created_at: new Date().toISOString() }, data())); return new Response(null, { status: 201 }); }
      if (method === 'PATCH') { Object.assign(db.shares.find((s) => 'eq.' + s.id === u.searchParams.get('id')), data()); return new Response(null, { status: 204 }); }
      return json(200, db.shares.slice().reverse());
    }
    return json(404, { message: 'no such place: ' + p });
  }
  db.route = async (context, who) => context.route(HOST + '/**', async (route) => {
    const q = route.request();
    if (db.offline.has(who)) return route.abort();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const res = await serve(q.method(), q.url(), await q.allHeaders(), q.postDataBuffer() || Buffer.alloc(0));
    const body = Buffer.from(await res.arrayBuffer());
    return route.fulfill({ status: res.status, headers: Object.assign({ 'content-type': res.headers.get('content-type') || 'application/octet-stream' }, cors), body });
  });
  return db;
}

// Only used when js/io is not written: the file, then the log as text.
const STAND_IN = () => {
  if (window.SP && SP.io && SP.io.build && SP.io.split && SP.io.join && SP.io.prepare) return 'build';
  const MARK = '\n%SPDFTEST';
  SP.io = Object.assign(SP.io || {}, {
    async build() {
      const a = SP.viewer.source('main').bytes, b = new TextEncoder().encode(MARK + JSON.stringify(SP.store.log())), out = new Uint8Array(a.length + b.length);
      out.set(a); out.set(b, a.length); return out;
    },
    split(bytes, max) { const out = []; for (let i = 0; i < bytes.length; i += Math.min(max, 700)) out.push(bytes.subarray(i, i + Math.min(max, 700))); return out.length > 12 ? [bytes] : out; },
    join(parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; parts.forEach((p) => { out.set(p, at); at += p.length; }); return out; },
    async prepare(bytes) {
      const text = new TextDecoder('latin1').decode(bytes), i = text.lastIndexOf(MARK);
      if (i < 0) return { bytes };
      return { bytes: bytes.slice(0, i), log: JSON.parse(new TextDecoder().decode(bytes.slice(i + MARK.length))) };
    },
  });
  return 'stand-in';
};

const BOX = (id, x, z) => ({ id, type: 'testbox', page: 'p1', pts: [[x, 100], [x + 80, 100], [x + 80, 160], [x, 160]], style: {}, text: '', author: 'x', at: '2026-01-01T00:00:00Z', status: 'open', data: {}, z });
const add = (page, m) => page.evaluate((mk) => { SP.store.addMarkup(Object.assign(mk, { author: SP.nick() })); }, m);
const ids = (page) => page.evaluate(() => SP.store.markups().map((m) => m.id).sort().join());
const colour = (page, id) => page.evaluate((i) => (SP.store.get('mk:' + i) || { style: {} }).style.stroke, id);
async function until(fn, what, ms) {
  const end = Date.now() + (ms || 8000);
  let last;
  while (Date.now() < end) { last = await fn(); if (last) return; await sleep(100); }
  assert.fail('never happened: ' + what);
}

(async () => {
  const { handle, CORS } = await import(path.join(__dirname, '..', 'supabase', 'functions', 'spdf-file', 'handler.mjs'));
  assert(CORS);
  const db = fake(handle);
  const t = await start();
  const owner = t.page;
  await db.route(t.context, 'owner');
  const browser = t.context.browser(), errors = [];
  const prepare = async (page) => {
    const which = await page.evaluate(STAND_IN);
    await page.evaluate(() => {
      SP.share.every = 300;
      if (!SP.types.get('testbox')) SP.types.register('testbox', { prims: (m, s) => [{ k: 'path', d: SP.geom.line(m.pts, true), stroke: s.stroke, width: 3, fill: 'none' }] });
    });
    return which;
  };
  const which = await prepare(owner);
  // A visitor is another device: its own storage. Stand-ins are put in before the link is followed.
  const visitor = async (who, link, o) => {
    const context = await browser.newContext(Object.assign({ viewport: { width: 1100, height: 800 } }, o));
    await db.route(context, who);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(who + ': ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(who + ': ' + m.text()); });
    await page.goto(t.url); await page.waitForSelector('body[data-ready]');
    await prepare(page);
    if (link) await page.evaluate((hash) => { location.hash = hash; }, new URL(link).hash);
    return { context, page };
  };

  // ----- no requests until asked; files commands explain -----
  await t.open('plan-a');
  assert.strictEqual(db.log.length, 0, 'a request was made before anyone signed in');
  for (const [cmd, word] of [['dropbox', 'Dropbox'], ['drive', 'Google Drive'], ['box', 'Box']]) {
    await owner.click('[data-menu=File]'); await owner.click(`[data-cmd="file.${cmd}"]`);
    const text = await owner.textContent('.dialog');
    assert(text.includes(word + ' is not set up yet') && text.includes('js/cloud/files.js'), 'no explanation for ' + word);
    await owner.click('.dialog [aria-label=Close]');
  }

  // ----- sharing needs sign-in -----
  await owner.click('[data-menu=Share]'); await owner.click('[data-cmd="share.new"]');
  assert(/sign-in/.test(await owner.textContent('.dialog')));
  await owner.click('.dialog button:has-text("Sign in in")');
  await owner.fill('#spdfEmail', 'owner@example.com'); await owner.fill('#spdfPass', 'wrong'); await owner.click('#spdfSignIn');
  await owner.waitForSelector('text=Invalid login credentials');
  await owner.fill('#spdfPass', 'right'); await owner.click('#spdfSignIn');
  await owner.waitForSelector('#spdfSignOut');
  await owner.fill('#nick', 'Olive'); await owner.locator('#nick').press('Tab');
  await owner.click('.dialog [aria-label=Close]');

  // a markup before sharing goes inside the file, not as a change
  await add(owner, BOX('before', 100, 1));

  // ----- view link -----
  const make = async (mode) => {
    await owner.click('[data-menu=Share]'); await owner.click('[data-cmd="share.new"]');
    await owner.check(`input[name=spdfMode][value=${mode}]`);
    await owner.click('#spdfMake');
    await owner.waitForSelector('.dialog .spdfLink');
    const url = await owner.inputValue('.dialog .spdfLink');
    return url;
  };
  const viewUrl = await make('view');
  assert(/#share=[\w-]{43}$/.test(viewUrl), viewUrl);
  await owner.screenshot({ path: path.join(SHOTS, 'share-dialog.png') });
  await owner.click('.dialog [aria-label=Close]');
  assert.strictEqual(db.shares.length, 1);
  assert(db.shares[0].paths.length >= 1 && db.shares[0].paths.every((p) => db.files.has(p)));
  if (which === 'stand-in') assert(db.shares[0].paths.length > 1, 'parts were not tested');

  const v = await visitor('viewer', viewUrl);
  await v.page.waitForFunction(() => SP.share.current() && document.querySelector('.page canvas').width > 0);
  assert.strictEqual(await ids(v.page), 'before');
  assert.strictEqual(await v.page.evaluate(() => SP.doc.temporary), true);
  assert.strictEqual(await v.page.textContent('#spdfLive'), 'View only');
  const refused = await v.page.evaluate(() => {
    const n = SP.store.log().length;
    SP.store.addMarkup(SP.store.newMarkup('testbox', 'p1', [[1, 1], [2, 2]]));
    SP.store.tx((tx) => tx.del('mk:before')); SP.store.undo(); SP.ui.use('select');
    return [SP.store.log().length - n, SP.store.markups().length];
  });
  assert.deepStrictEqual(refused, [0, 1], 'a view link let a change through');
  await v.page.keyboard.press('v');
  await v.page.waitForFunction(() => SP.viewer.tool().id === 'pan');
  assert.strictEqual(await v.page.locator('.tools button:visible').count(), 1);
  assert.strictEqual(db.pushes, 0);
  await v.page.screenshot({ path: path.join(SHOTS, 'view-only.png') });
  await v.page.waitForTimeout(700);
  assert.strictEqual(await v.page.evaluate(async () => (await SP.kv.get('file')) || null), null, 'the shared file was kept on the visitor device');

  // ----- live link -----
  const editUrl = await make('edit');
  assert(/#edit=[\w-]{43}$/.test(editUrl));
  await owner.click('.dialog [aria-label=Close]');
  assert.strictEqual(await make('edit'), editUrl, 'a second live link was made for one file');
  assert.strictEqual(db.shares.length, 2);
  await owner.click('.dialog [aria-label=Close]');

  const e = await visitor('editor', editUrl);
  await e.page.waitForSelector('#spdfNick');                       // asked for a name
  assert.strictEqual(await e.page.evaluate(() => SP.share.current().readOnly), true);
  await e.page.fill('#spdfNick', 'Ed'); await e.page.click('#spdfNickOk');
  await e.page.waitForFunction(() => !SP.share.current().readOnly);
  assert.strictEqual(await ids(e.page), 'before');
  assert.strictEqual(await e.page.evaluate(() => SP.store.canUndo()), false, 'a visitor could undo what came with the file');

  // both directions
  await add(e.page, BOX('from-ed', 250, 2));
  await until(async () => (await ids(owner)) === 'before,from-ed', 'owner sees the visitor');
  await add(owner, BOX('from-olive', 400, 3));
  await until(async () => (await ids(e.page)) === 'before,from-ed,from-olive', 'visitor sees the owner');
  assert.strictEqual(await owner.locator('.mk[data-id="from-ed"]').count(), 1, 'not drawn');
  assert(!db.ops.some((o) => o.batch.changes.some((c) => c.k === 'mk:before')), 'what was in the file was sent again');
  // a mouse drag on the drawing by the visitor reaches the owner, when a tool that draws is in the build
  const hasTool = await e.page.evaluate(() => { const tool = SP.ui.tools().find((x) => x.id === 'box'); if (tool) SP.ui.use('box'); return !!tool; });
  if (hasTool) {
    const n = (await ids(owner)).split(',').length;
    const at = (x, y) => e.page.evaluate(([px, py]) => { const b = SP.viewer.pageEl('p1').getBoundingClientRect(), z = SP.viewer.zoom(); return [b.left + px * z, b.top + py * z]; }, [x, y]);
    await e.page.mouse.move(...await at(500, 300)); await e.page.mouse.down(); await e.page.mouse.move(...await at(600, 380), { steps: 4 }); await e.page.mouse.up();
    await until(async () => (await ids(owner)).split(',').length === n + 1, 'a drawn box reaches the owner');
    await e.page.evaluate(() => SP.store.undo());
    await until(async () => (await ids(owner)).split(',').length === n, 'the undo reaches the owner');
  }

  // offline: changes wait, then arrive; both edit the same markup and end the same
  db.offline.add('editor');
  await e.page.evaluate(() => SP.store.tx((tx) => { const m = Object.assign({}, tx.get('mk:before'), { style: { stroke: '#0000ff' } }); tx.put('mk:before', m); }));
  for (let i = 0; i < 5; i++) await add(e.page, BOX('off' + i, 100 + i * 20, 10 + i));
  await until(() => e.page.evaluate(() => document.getElementById('spdfLive').textContent === 'Live: offline, 6 waiting'), 'offline is shown');
  await owner.evaluate(() => SP.store.tx((tx) => { const m = Object.assign({}, tx.get('mk:before'), { style: { stroke: '#00aa00' } }); tx.put('mk:before', m); }));
  await until(() => db.ops.some((o) => o.batch.changes.some((c) => c.v && c.v.style && c.v.style.stroke === '#00aa00')), 'owner sent');
  db.offline.delete('editor');
  await until(async () => (await ids(owner)).includes('off4'), 'offline work arrives', 20000);
  await until(async () => (await colour(owner, 'before')) === '#0000ff' && (await colour(e.page, 'before')) === '#0000ff', 'both end with the later one in the server order');
  await until(async () => (await ids(owner)) === (await ids(e.page)), 'same markups');

  // offline work survives closing the tab
  db.offline.add('editor');
  await add(e.page, BOX('closed', 300, 30));
  await e.page.waitForTimeout(500);
  await e.page.reload(); await e.page.waitForSelector('body[data-ready]'); await prepare(e.page);
  db.offline.delete('editor');
  await e.page.evaluate((hash) => { history.replaceState(null, '', location.pathname); location.hash = hash; }, new URL(editUrl).hash);
  await until(async () => (await ids(owner)).includes('closed'), 'work kept through a reload arrives');
  await until(async () => (await ids(owner)) === (await ids(e.page)), 'same after reload');

  // a visitor cannot change pages; the refusal does not block later changes
  await e.page.evaluate(() => SP.store.tx((tx) => tx.put('page:p9', Object.assign({}, tx.get('page:p1'), { id: 'p9', n: 9 }))));
  await until(() => e.page.evaluate(() => SP.errors.some((x) => /only the owner can change pages/.test(x))), 'page refusal is told');
  await add(e.page, BOX('after-refusal', 320, 40));
  await until(async () => (await ids(owner)).includes('after-refusal'), 'sending goes on');
  assert.strictEqual(await owner.evaluate(() => SP.store.pages().length), 1);
  await e.page.evaluate(() => { document.getElementById('errors').textContent = ''; document.getElementById('errors').hidden = true; });
  await e.page.screenshot({ path: path.join(SHOTS, 'live-visitor.png') });

  // the owner reloads: the link is taken up again
  await owner.waitForTimeout(800);
  await owner.reload(); await owner.waitForSelector('body[data-ready]'); await prepare(owner);
  await owner.waitForFunction(() => SP.share.current() && SP.share.current().mode === 'edit');
  await add(e.page, BOX('after-owner-reload', 340, 41));
  await until(async () => (await ids(owner)).includes('after-owner-reload'), 'live again after the owner reloads');
  await add(owner, BOX('olive-again', 360, 42));
  await until(async () => (await ids(e.page)).includes('olive-again'), 'and the other way');
  await until(async () => (await ids(owner)) === (await ids(e.page)), 'same after owner reload');

  // ----- revoke -----
  await owner.click('[data-menu=Share]'); await owner.click('[data-cmd="share.links"]');
  await owner.waitForSelector('.spdfItem');
  assert.strictEqual(await owner.locator('.spdfItem').count(), 2);
  await owner.screenshot({ path: path.join(SHOTS, 'links.png') });
  const editRow = db.shares.find((s) => s.mode === 'edit');
  const revoke = owner.locator(`.spdfItem[data-share="${editRow.id}"] .spdfRevoke`);
  await revoke.click(); await revoke.click();
  await until(() => !!editRow.revoked_at && editRow.paths.every((p) => !db.files.has(p)), 'revoked and files removed');
  await until(() => e.page.evaluate(() => document.getElementById('spdfLive').textContent === 'Link stopped'), 'visitor told');
  assert.strictEqual(await e.page.evaluate(() => SP.share.current().readOnly), true);
  const n = db.ops.length;
  await e.page.evaluate(() => SP.store.addMarkup(SP.store.newMarkup('testbox', 'p1', [[1, 1], [2, 2]])));
  await sleep(1000);
  assert.strictEqual(db.ops.length, n);
  await owner.click('.dialog [aria-label=Close]');
  assert.strictEqual(await owner.evaluate(() => SP.share.current()), null);
  const late = await visitor('late', editUrl);
  await until(() => late.page.evaluate(() => SP.errors.some((x) => /not working/.test(x))), 'a stopped link gives nothing');
  assert.strictEqual(await late.page.evaluate(() => !!SP.doc), false);

  // iPad size: the owner's list and a view link fit
  const pad = await visitor('pad', viewUrl, { viewport: { width: 820, height: 1180 }, hasTouch: true });
  await pad.page.waitForFunction(() => SP.share.current() && document.querySelector('.page canvas').width > 0);
  await pad.page.waitForFunction(() => { const c = document.querySelector('.page canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 100 && d[i + 1] < 100) return true; return false; });
  const box = await pad.page.locator('#spdfLive').boundingBox();
  assert(box && box.x + box.width <= 820, 'the link state is off the screen');
  await pad.page.screenshot({ path: path.join(SHOTS, 'view-ipad.png') });

  // ----- the shared copy numbers its pages afresh: a page deleted before sharing must not shift later changes -----
  if (which === 'build') {
    await t.open('report');
    await owner.evaluate(() => SP.store.tx((tx) => tx.del('page:p1')));
    const url = await make('edit');
    await owner.click('.dialog [aria-label=Close]');
    const r = await visitor('pages', url);
    await r.page.waitForSelector('#spdfNick'); await r.page.fill('#spdfNick', 'Pia'); await r.page.click('#spdfNickOk');
    await r.page.waitForFunction(() => !SP.share.current().readOnly);
    const where = (page, id) => page.evaluate((i) => { const p = SP.store.get('page:' + i); return [p.src, p.index, (p.scales || []).length]; }, id);
    const scale = (page, id) => page.evaluate((i) => SP.store.tx((tx) => tx.put('page:' + i, Object.assign({}, tx.get('page:' + i), { scales: [{ id: 's', rect: null, perPt: 1, units: 'imperial' }] }))), id);
    assert.deepStrictEqual(await where(r.page, 'p3'), ['main', 1, 0], 'the shared copy has two pages');
    await scale(owner, 'p3'); await scale(r.page, 'p2');
    await until(async () => (await where(owner, 'p2'))[2] === 1 && (await where(r.page, 'p3'))[2] === 1, 'scales cross over');
    assert.deepStrictEqual([await where(owner, 'p2'), await where(owner, 'p3')], [['main', 1, 1], ['main', 2, 1]], 'owner pages shifted');
    assert.deepStrictEqual([await where(r.page, 'p2'), await where(r.page, 'p3')], [['main', 0, 1], ['main', 1, 1]], 'visitor pages shifted');
    // a snip made after sharing shows the same page on both sides, and a moved one keeps each side's picture
    await add(owner, Object.assign(BOX('snip', 100, 50), { page: 'p2', data: { src: 'main', index: 2, rect: [60, 60, 80, 60], rot: 0 } }));
    const data = (page) => page.evaluate(() => { const m = SP.store.get('mk:snip'); return m && [m.data.src, m.data.index, !!m.data.png, m.pts[0][0]]; });
    await until(async () => !!(await data(r.page)), 'the snip arrives');
    assert.deepStrictEqual(await data(r.page), ['main', 1, false, 100]);
    await r.page.evaluate(() => SP.store.tx((tx) => { const m = tx.get('mk:snip'); tx.put('mk:snip', Object.assign({}, m, { pts: SP.geom.rectPts([200, 100], [280, 160]) })); }));
    await until(async () => (await data(owner))[3] === 200, 'the move arrives');
    assert.deepStrictEqual(await data(owner), ['main', 2, false, 200]);
    await r.context.close();
  }

  for (const x of [v, e, late, pad]) await x.context.close();
  // Refused sign-in and a stopped link are expected network failures; anything else is an error.
  const unexpected = t.errors.filter((x) => !/Failed to load resource|net::ERR/.test(x));
  t.errors.length = 0; t.errors.push(...unexpected);
  // The three messages the test provokes on purpose (reload while offline, a page change, a stopped link).
  const wanted = [/^editor: No connection/, /^editor: .*only the owner can change pages/, /^late: This link is not working/];
  assert.deepStrictEqual(errors.filter((x) => !wanted.some((w) => w.test(x))), []);
  await t.done();
  console.log(`cloud: ok (SP.io: ${which}; screenshots in ${SHOTS})`);
})().catch((e) => { console.error(e); process.exit(1); });
