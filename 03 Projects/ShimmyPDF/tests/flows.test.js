// End to end through the real UI: the places where one builder's part meets another's. Run: node tests/flows.test.js
// Set SHOTS=/some/folder to keep screenshots.
const fs = require('fs'), path = require('path');
const { start, assert } = require('./harness');
const fixture = (n) => path.join(__dirname, 'fixtures', n + '.pdf');
const shot = async (t, name) => { if (process.env.SHOTS) await t.page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };
const menu = async (p, m, cmd) => { await p.click(`[data-menu="${m}"]`); await p.click(`[data-cmd="${cmd}"]`); };
const tool = (p, id) => p.click(`[data-tool="${id}"]`);
const at = async (t, id, x, y) => { const a = await t.at(id, x, y); await t.page.mouse.click(a.x, a.y); };
const points = async (t, list) => { for (const q of list) { await at(t, 'p1', ...q); await t.page.waitForTimeout(420); } };   // slower than a double click
const download = async (p, act) => { const [d] = await Promise.all([p.waitForEvent('download'), act()]); return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) }; };
const openFile = async (p, file) => {
  await p.evaluate(() => { window.opened = false; SP.on('opened', () => { window.opened = true; }); });
  await p.setInputFiles('#openInput', file);
  await p.waitForFunction(() => window.opened);
};
const state = (p) => p.evaluate(() => ({ marks: SP.store.markups(), pages: SP.store.pages(), log: SP.store.log().length }));

// One of every markup, each made with the tool a person would use.
async function markAll(t) {
  const p = t.page;
  await p.click('[data-panel=markups] .panelHead');          // the list folded away: more sheet
  await p.keyboard.press('Control+0');
  await menu(p, 'Measure', 'measure.read'); await p.click('[data-m=check]');
  await at(t, 'p1', 72, 122); await at(t, 'p1', 288, 122);
  await p.fill('#m-length', "12'-0\""); await p.press('#m-length', 'Enter');
  for (const q of [[72, 412], [360, 412], [216, 440]]) await at(t, 'p1', ...q);
  await p.click('[data-m=chain]'); for (const q of [[400, 400], [450, 400], [520, 400]]) await at(t, 'p1', ...q); await p.click('[data-m=finish]'); await at(t, 'p1', 460, 425);
  await p.click('[data-m=angle]'); for (const q of [[600, 400], [660, 400], [600, 340], [635, 370]]) await at(t, 'p1', ...q);
  await p.click('[data-m=radius]'); for (const q of [[720, 400], [750, 400], [745, 430]]) await at(t, 'p1', ...q);
  await tool(p, 'measure'); await at(t, 'p1', 400, 300); await at(t, 'p1', 470, 300);
  await p.click('[data-m=area]'); for (const q of [[500, 250], [580, 250], [580, 310], [500, 310], [500, 250]]) await at(t, 'p1', ...q);
  await p.click('[data-m=path]'); for (const q of [[600, 300], [640, 270], [680, 300]]) await at(t, 'p1', ...q); await p.click('[data-m=finish]');
  await tool(p, 'symbol'); await at(t, 'p1', 200, 342); await at(t, 'p1', 260, 342);
  await tool(p, 'rect'); await t.drag('p1', [100, 60], [180, 100]);
  await tool(p, 'cloud'); await t.drag('p1', [200, 60], [290, 100]);
  await tool(p, 'ellipse'); await t.drag('p1', [310, 60], [390, 100]);
  await tool(p, 'highlight'); await t.drag('p1', [70, 500], [300, 512]);
  await tool(p, 'text'); await t.drag('p1', [400, 60], [520, 90]); await p.keyboard.type('Verify this wall'); await p.keyboard.press('Control+Enter');
  await tool(p, 'callout'); await t.drag('p1', [360, 250], [390, 200]); await p.keyboard.type('Leader note'); await p.keyboard.press('Control+Enter');
  await tool(p, 'line'); await t.drag('p1', [540, 60], [620, 100]);
  await tool(p, 'polyline'); await points(t, [[640, 60], [665, 100], [690, 60]]); await p.keyboard.press('Enter');
  await tool(p, 'polygon'); await points(t, [[710, 60], [760, 60], [735, 100]]); await p.keyboard.press('Enter');
  await tool(p, 'arc'); await points(t, [[680, 200], [715, 165], [750, 200]]);
  await tool(p, 'pen'); await t.drag('p1', [500, 500], [560, 540]);
  await tool(p, 'stamp'); await at(t, 'p1', 700, 130);
  await tool(p, 'count'); await at(t, 'p1', 100, 300); await at(t, 'p1', 130, 300);
  await tool(p, 'signature'); await p.click('#sigOpen');
  await p.evaluate(() => {
    const c = document.getElementById('sigPad'), b = c.getBoundingClientRect();
    const ev = (n, x, y) => c.dispatchEvent(new PointerEvent(n, { pointerType: 'pen', clientX: b.left + x, clientY: b.top + y, bubbles: true, pointerId: 7 }));
    ev('pointerdown', 20, 60); for (let i = 0; i < 30; i++) ev('pointermove', 20 + i * 9, 60 + 30 * Math.sin(i / 3)); ev('pointerup', 290, 60);
  });
  await p.click('#sigSave'); await at(t, 'p1', 600, 470);
  await tool(p, 'view3d'); await t.drag('p1', [650, 240], [760, 320]); await p.waitForFunction(() => SP.store.markups().some((m) => m.type === 'view3d'));
  await tool(p, 'snip'); await t.drag('p1', [455, 140], [680, 230]); await p.click('#snipCopy'); await at(t, 'p1', 560, 530);
  await tool(p, 'select');
}
// pdf.js alone: how many pixels in each markup's box differ from the original.
const ink = (p, saved, original, marks) => p.evaluate(async ([a, b, list]) => {
  const render = async (s) => {
    const d = await pdfjsLib.getDocument({ data: Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) }).promise;
    const page = await d.getPage(1), v = page.getViewport({ scale: 2 }), c = document.createElement('canvas');
    c.width = v.width; c.height = v.height;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: x, viewport: v, annotationMode: pdfjsLib.AnnotationMode.ENABLE }).promise;
    return x;
  };
  const A = await render(a), B = await render(b);
  return list.map((m) => {
    const box = [Math.floor(m.b.x * 2) - 2, Math.floor(m.b.y * 2) - 2, Math.ceil(m.b.w * 2) + 4, Math.ceil(m.b.h * 2) + 4];
    const one = A.getImageData(...box).data, two = B.getImageData(...box).data;
    let n = 0;
    for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 30) n++;
    return { type: m.type, n };
  });
}, [saved.toString('base64'), original.toString('base64'), marks]);
const boxes = (p) => p.evaluate(() => SP.store.markups().map((m) => ({ type: m.type, b: SP.geom.bbox(m.pts) })));
const allShow = (list, what) => assert.deepStrictEqual(list.filter((x) => x.n < 5), [], what + ': every markup leaves ink');

async function markSaveReopen() {
  const t = await start({ width: 1500, height: 1000 }), p = t.page;
  await t.open('plan-a');
  await markAll(t);
  await shot(t, 'flows-marked');
  const before = await state(p), marks = await boxes(p), original = fs.readFileSync(fixture('plan-a'));
  const types = [...new Set(before.marks.map((m) => m.type))].sort();
  assert.deepStrictEqual(types, ['arc', 'callout', 'cloud', 'count', 'dim', 'dimangle', 'dimchain', 'dimradius', 'ellipse', 'highlight', 'line', 'marea', 'mlength', 'mpath', 'pen', 'polygon', 'polyline', 'rect', 'signature', 'snip', 'stamp', 'text', 'view3d']);
  assert.strictEqual(before.pages[0].scales[0].checked, true);
  assert.strictEqual(await p.evaluate(() => SP.measure.value(SP.store.markups().find((m) => m.type === 'dim')).text), "16'-0\"");

  const saved = await download(p, () => p.keyboard.press('Control+s'));
  assert.strictEqual(saved.name, 'plan-a-marked.pdf');
  allShow(await ink(p, saved.bytes, original, marks), 'saved');

  // Flattened, through the dialog: same ink, no history inside.
  await p.evaluate(() => { window.showSaveFilePicker = undefined; });
  await menu(p, 'File', 'file.saveas'); await p.check('input[value=flat]');
  const flat = await download(p, () => p.click('#saveGo'));
  assert.strictEqual(flat.name, 'plan-a-flattened.pdf');
  assert.ok(!flat.bytes.toString('latin1').includes('shimmypdf-log'), 'no log in a flattened copy');
  allShow(await ink(p, flat.bytes, original, marks), 'flattened');

  await p.evaluate(() => { window.print = () => { window.printed = document.querySelectorAll('#printArea img').length; }; });
  await p.keyboard.press('Control+p');
  assert.ok(!/\bnull\b/.test(await p.textContent('.dialog')), 'print dialog has no stray "null"');
  await p.click('#printGo'); await p.waitForFunction(() => window.printed === 1);

  // A second file, then the saved one again.
  await openFile(p, fixture('report'));
  assert.deepStrictEqual(await p.evaluate(() => [SP.store.pages().length, SP.store.markups().length, SP.store.canUndo()]), [3, 0, false]);
  const file = path.join(require('os').tmpdir(), 'spdf-flows-marked.pdf');
  fs.writeFileSync(file, saved.bytes);
  await openFile(p, file);
  fs.unlinkSync(file);
  const after = await state(p);
  assert.deepStrictEqual(after.marks, before.marks, 'markups and dimensions intact');
  assert.deepStrictEqual(after.pages, before.pages, 'pages and scales intact');
  assert.strictEqual(after.log, before.log, 'history intact');
  // Undo all the way with the toolbar button, then redo.
  const undo = p.locator('[data-run="edit.undo"]'), redo = p.locator('[data-run="edit.redo"]');
  for (let i = 0; i < 200 && await undo.isEnabled(); i++) await undo.click();
  assert.deepStrictEqual(await p.evaluate(() => [SP.store.markups().length, (SP.store.pages()[0].scales || []).length]), [0, 0]);
  for (let i = 0; i < 200 && await redo.isEnabled(); i++) await redo.click();
  assert.strictEqual((await state(p)).marks.length, before.marks.length);
  await t.done();
}

async function compareListSheets() {
  const t = await start({ width: 1400, height: 900 }), p = t.page;
  await t.open('plan-a');
  await menu(p, 'Review', 'review.compare'); await p.setInputFiles('#rv-file', fixture('plan-b'));
  await p.click('#rv-go'); await p.waitForFunction(() => SP.store.markups().filter((m) => m.type === 'change').length === 6);
  await p.waitForSelector('.shade');
  await p.keyboard.press('Escape');
  assert.strictEqual(await p.locator('.shade').count(), 0, 'Escape closes the compare dialog');
  await p.selectOption('[data-panel=markups] .rv-bar select >> nth=4', 'critical');
  await p.waitForFunction(() => document.querySelectorAll('#pages g.mk').length === 5);
  const csv = await download(p, () => p.click('text=Export CSV'));
  assert.strictEqual(csv.bytes.toString().trim().split(/\r?\n/).length, 6, 'header and five critical rows');
  const marks = await boxes(p);
  const saved = await download(p, () => p.keyboard.press('Control+s'));
  allShow(await ink(p, saved.bytes, fs.readFileSync(fixture('plan-a')), marks), 'compare clouds, filtered ones too');

  // Another file: the filter goes, paste in place across pages, snip to a new sheet.
  await openFile(p, fixture('report'));
  assert.strictEqual(await p.evaluate(() => !!SP.viewer.filter), false);
  await tool(p, 'rect'); await t.drag('p1', [100, 100], [200, 160]);
  await tool(p, 'select'); await at(t, 'p1', 100, 130); await p.keyboard.press('Control+c');
  await menu(p, 'Edit', 'edit.pastePages'); await p.click('.dialog button:text-is("All")'); await p.click('#pipGo');
  const placed = await p.evaluate(() => SP.store.markups().map((m) => [m.page, m.pts[0].map(Math.round).join()]).sort());
  assert.deepStrictEqual(placed, [['p1', '100,100'], ['p2', '100,100'], ['p3', '100,100']], 'one on each page, none doubled');
  await tool(p, 'snip'); await t.drag('p1', [60, 60], [400, 160]); await p.click('#snipCopy');
  await menu(p, 'Sheet', 'sheet.pastenew');
  await p.waitForFunction(() => SP.store.pages().length === 4);
  assert.doesNotMatch(await p.textContent('#statusText'), /Click a sheet/);
  const out = await download(p, () => p.keyboard.press('Control+s'));
  const file = path.join(require('os').tmpdir(), 'spdf-flows-sheets.pdf');
  fs.writeFileSync(file, out.bytes);
  await openFile(p, file);
  fs.unlinkSync(file);
  assert.deepStrictEqual(await p.evaluate(() => [SP.store.pages().map((q) => q.src), SP.store.markups().map((m) => m.type).sort()]), [['main', null, 'main', 'main'], ['rect', 'rect', 'rect', 'snip']]);
  await t.done();
}

// The database has nothing of ours yet (supabase/001_spdf.sql is not applied). Nothing here reaches the network.
async function shareNotSetUp() {
  const t = await start({ width: 1400, height: 900 }), p = t.page;
  const asked = [];
  await p.route(/supabase\.co/, (route) => {
    asked.push(route.request().url());
    const url = route.request().url();
    const body = url.includes('/storage/') ? { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }
      : url.includes('/functions/') ? { code: 'NOT_FOUND', message: 'Requested function was not found' }
        : { code: 'PGRST205', message: "Could not find the table 'public.spdf_shares' in the schema cache" };
    route.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await t.open('plan-a');
  await menu(p, 'Share', 'share.new');
  assert.match(await p.textContent('.dialog'), /needs the owner/);
  await p.keyboard.press('Escape');
  await p.evaluate(() => { SP.pref('session', { access: 'made-up', refresh: 'made-up', email: '' }); SP.cloud.look(); });
  for (const mode of ['view', 'edit']) {
    await menu(p, 'Share', 'share.new'); await p.check(`input[name=spdfMode][value=${mode}]`); await p.click('#spdfMake');
    await p.waitForFunction(() => /not set up/.test(document.getElementById('spdfOut').textContent));
    await p.keyboard.press('Escape');
  }
  await menu(p, 'Share', 'share.links');
  await p.waitForFunction(() => /not set up/.test(document.getElementById('spdfList').textContent));
  await p.keyboard.press('Escape');
  await p.evaluate(() => { location.hash = 'share=' + 'a'.repeat(43); });
  await p.waitForFunction(() => /not set up/.test(document.getElementById('errors').textContent));
  assert.ok(asked.length >= 4);
  t.errors.splice(0, t.errors.length, ...t.errors.filter((e) => !/404|not set up/.test(e)));
  await t.done();
}

async function ipad(width, height) {
  const t = await start({ width, height, touch: true }), p = t.page;
  await t.open('plan-a');
  const cdp = await t.context.newCDPSession(p);
  const finger = async (a, b) => {
    const s = await t.at('p1', ...a), e = await t.at('p1', ...b);
    const send = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1], id: 0 }] : [] });
    await send('touchStart', [s.x, s.y]);
    for (let i = 1; i <= 6; i++) await send('touchMove', [s.x + (e.x - s.x) * i / 6, s.y + (e.y - s.y) * i / 6]);
    await send('touchEnd');
    await p.waitForTimeout(1500);       // a tap straight after a made-up swipe is eaten by the browser as stopping a fling
  };
  const off = () => p.evaluate(() => [...document.querySelectorAll('#top button')].filter((b) => !b.closest('.menuList') && b.offsetParent).filter((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.height < 44; }).map((b) => b.dataset.tool || b.textContent));
  assert.deepStrictEqual(await off(), [], 'every toolbar button on screen and finger sized');
  // Tool options sit in their own row: they never cover the sheet, and the sheet does not move.
  const top = () => p.evaluate(() => document.getElementById('view').getBoundingClientRect().top);
  const was = await top();
  for (const id of ['symbol', 'stamp', 'count', 'measure', 'dimension', 'polygon', 'select']) {
    await p.tap(`[data-tool="${id}"]`);
    assert.strictEqual(await top(), was, id + ': the view stays put');
    assert.strictEqual(await p.evaluate(() => [...document.querySelectorAll('#toolOpts:not([hidden]), .mbar')].every((e) => e.closest('#optbar'))), true);
  }
  await p.tap('[data-tool="rect"]'); await finger([420, 300], [560, 380]);
  assert.strictEqual((await state(p)).marks.length, 1);
  await p.tap('[data-run="edit.undo"]');
  assert.strictEqual((await state(p)).marks.length, 0);
  await p.tap('[data-run="edit.redo"]');
  assert.strictEqual((await state(p)).marks.length, 1);
  for (const [m, c] of [['Edit', 'edit.selectAll'], ['Edit', 'edit.delete']]) { await p.tap(`[data-menu="${m}"]`); await p.tap(`[data-cmd="${c}"]`); }
  assert.strictEqual((await state(p)).marks.length, 0);
  // The list open: the gear covers neither its fold mark nor a filter.
  await p.tap('[data-panel=markups] .panelHead');
  const hidden = await p.evaluate(() => {
    const g = document.getElementById('gear').getBoundingClientRect();
    return [...document.querySelectorAll('#bottom .panelMark, #bottom select, #bottom input, #bottom button:not(.panelHead)')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top; }).length;
  });
  assert.strictEqual(hidden, 0);
  await shot(t, `flows-ipad-${width}`);
  await t.done();
}

(async () => {
  await markSaveReopen();
  await compareListSheets();
  await shareNotSetUp();
  await ipad(1024, 768);
  await ipad(768, 1024);
  console.log('flows: ok');
})().catch((e) => { console.error(e); process.exit(1); });
