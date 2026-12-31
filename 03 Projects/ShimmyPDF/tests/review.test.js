// Review: markup list, compare, summary, 3-D view. Run: node tests/review.test.js [folder for screenshots]
const fs = require('fs'), path = require('path');
const { start, assert } = require('./harness');
const { PDFDocument, PDFName, PDFString, PDFOperator, StandardFonts, rgb, degrees } = require('../vendor/pdflib/pdf-lib.min.js');
const shots = process.argv[2];
const fixture = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', n + '.pdf'));
const file = (name, bytes) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(bytes) });

// A copy of a PDF's first page, moved and scaled on a sheet.
async function moved(bytes, x, y, scale, angle, extra) {
  const doc = await PDFDocument.create(), [form] = await doc.embedPdf(bytes), p = doc.addPage([900, 700]);
  p.drawPage(form, { x, y, xScale: scale, yScale: scale, rotate: degrees(angle || 0) });
  if (extra) extra(p);
  return doc.save();
}
// Linework only: nothing for the automatic line-up to read.
async function bare(more) {
  const doc = await PDFDocument.create(), p = doc.addPage([792, 612]);
  const line = (x1, y1, x2, y2) => p.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 3, color: rgb(0, 0, 0) });
  line(100, 100, 500, 100); line(500, 100, 500, 300); line(500, 300, 250, 450); line(250, 450, 100, 100); line(100, 300, 220, 300);
  if (more) line(400, 100, 400, 220);
  return doc.save();
}
// A tagged page: one figure with alt text, one image without, and a drawn box.
async function tagged() {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), p = doc.addPage([600, 600]);
  const png = await doc.embedPng(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64'));
  p.drawText('Site report', { x: 40, y: 550, size: 22, font });
  ['Left column first line', 'left column second line.'].forEach((s, i) => p.drawText(s, { x: 40, y: 500 - i * 14, size: 11, font }));
  ['Right column first line', 'right column second line.'].forEach((s, i) => p.drawText(s, { x: 340, y: 500 - i * 14, size: 11, font }));
  p.pushOperators(PDFOperator.of('BDC', [PDFName.of('Figure'), '<</MCID 0>>']));
  p.drawImage(png, { x: 40, y: 250, width: 120, height: 90 });
  p.pushOperators(PDFOperator.of('EMC'));
  p.drawImage(png, { x: 340, y: 250, width: 120, height: 90 });
  p.drawRectangle({ x: 200, y: 60, width: 160, height: 100, borderWidth: 1, borderColor: rgb(0, 0, 0) });
  const c = doc.context, root = c.nextRef(), el = c.nextRef();
  c.assign(el, c.obj({ Type: 'StructElem', S: 'Figure', P: root, Pg: p.ref, K: 0, Alt: PDFString.of('A grey square') }));
  c.assign(root, c.obj({ Type: 'StructTreeRoot', K: [el], ParentTree: c.obj({ Nums: [0, [el]] }) }));
  p.node.set(PDFName.of('StructParents'), c.obj(0));
  doc.catalog.set(PDFName.of('StructTreeRoot'), root);
  doc.catalog.set(PDFName.of('MarkInfo'), c.obj({ Marked: true }));
  return doc.save();
}

(async () => {
  const t = await start(), page = t.page;
  const marks = () => page.evaluate(() => SP.store.markups());
  const menu = async (name, cmd) => { await page.click(`[data-menu="${name}"]`); await page.click(`[data-cmd="${cmd}"]`); };
  const openBytes = async (bytes, name) => {
    await page.evaluate(async ([b, n]) => SP.openBytes(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), n), [Buffer.from(bytes).toString('base64'), name]);
    await page.waitForFunction(() => { const c = document.querySelector('.page canvas'); return c && c.width > 0; });
  };
  const shot = async (name) => { if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(shots, name + '.png') }); } };
  const runCompare = async (bytes, which) => {
    await menu('Review', 'review.compare');
    if (which) await page.check(`input[name=rv-which][value=${which}]`);
    await page.setInputFiles('#rv-file', file('other.pdf', bytes));
    await page.waitForFunction(() => /Check the page matching/.test(document.querySelector('.rv-result').textContent));
    await page.click('#rv-go');
    await page.waitForSelector('.rv-result strong');
    return page.textContent('.rv-result');
  };
  const closeDialogs = () => page.evaluate(() => document.querySelectorAll('.shade').forEach((s) => s.remove()));
  const at = (m) => { const xs = m.pts.map((p) => p[0]), ys = m.pts.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
  // Every change listed in make_fixtures.js, in page points (y down), with its tier.
  const KNOWN = [
    ['dimension', 'changed', 'critical', [178, 115], (m) => m.data.before === '12\'-0"' && m.data.after === '14\'-0"'],
    ['added wall', 'added', 'critical', [216, 340], (m) => m.data.source === 'linework'],
    ['removed door', 'removed', 'critical', [156, 384], (m) => m.data.source === 'linework'],
    ['schedule cell', 'changed', 'critical', [615, 199], (m) => m.data.before === 'HM' && m.data.after === 'WD'],
    ['note wording', 'changed', 'critical', [188, 499], (m) => /SEALANT/.test(m.data.before) && /FIRESTOPPING/.test(m.data.after)],
    ['issue date', 'changed', 'minor', [686, 573], (m) => /01\/05/.test(m.data.before) && /02\/09/.test(m.data.after)],
  ];
  const checkKnown = (list, map, swap, label) => {
    assert.strictEqual(list.length, KNOWN.length, `${label}: ${list.map((m) => m.text).join(' / ')}`);
    KNOWN.forEach(([what, kind, tier, where, test]) => {
      const k = swap ? { added: 'removed', removed: 'added', changed: 'changed' }[kind] : kind, p = map ? map(where) : where;
      const m = list.find((x) => Math.hypot(at(x)[0] - p[0], at(x)[1] - p[1]) < 20);
      assert.ok(m, `${label}: ${what} not found`);
      assert.strictEqual(m.data.kind, k, `${label}: ${what} kind`);
      assert.strictEqual(m.tier, tier, `${label}: ${what} tier`);
      if (!swap) assert.ok(test(m), `${label}: ${what} content ${m.text}`);
    });
  };

  /* compare */
  await t.open('plan-a');
  assert.match(await runCompare(fixture('plan-b'), 'new'), /6 changes clouded, 5 critical/);
  checkKnown(await marks(), null, false, 'plan-a vs plan-b');
  await closeDialogs(); await page.evaluate(() => SP.viewer.zoom(1.3)); await shot('compare');
  await page.evaluate(() => SP.store.undo());
  assert.strictEqual((await marks()).length, 0, 'one undo removes the whole run');

  assert.match(await runCompare(fixture('plan-a'), 'new'), /^0 changes/);
  assert.strictEqual((await marks()).length, 0, 'a file against itself');
  await closeDialogs();

  // Open the revision and pick the older one: the same places, added and removed still right way round.
  await t.open('plan-b');
  await runCompare(fixture('plan-a'), 'old');
  checkKnown(await marks(), null, false, 'open the revision, pick the older');
  await closeDialogs();
  await t.open('plan-b');
  await runCompare(fixture('plan-a'), 'new');
  checkKnown(await marks(), null, true, 'told the wrong way round, added and removed swap');
  await closeDialogs();

  // A shifted and enlarged revision lines itself up.
  await t.open('plan-a');
  const shifted = await moved(fixture('plan-b'), 30, 20, 1.08);
  assert.match(await runCompare(shifted, 'new'), /lined up by matching words/);
  checkKnown(await marks(), null, false, 'shifted and scaled revision');
  await closeDialogs();
  await t.open('plan-a');
  assert.match(await runCompare(await moved(fixture('plan-a'), 41, 33, 1), 'new'), /^0 changes/, 'shifted copy of itself has no clouds');
  await closeDialogs();

  // No words and turned 7 degrees: automatic line-up gives up, two points do it.
  await openBytes(await bare(false), 'bare-a.pdf');
  const turned = await moved(await bare(true), 90, 20, 1, 7);
  assert.match(await runCompare(turned, 'new'), /could NOT line up/);
  assert.strictEqual((await marks()).length, 0, 'no clouds from a bad line-up');
  await page.click('[data-align]');
  await page.waitForFunction(() => [...document.querySelectorAll('.rv-two canvas')].every((c) => c.width > 300));
  await page.waitForTimeout(200);
  const clickAt = async (side, w, ht, x, y) => {
    const c = page.locator(`.rv-two [data-side=${side}] canvas`);
    await c.scrollIntoViewIfNeeded();
    const b = await c.boundingBox();
    await page.mouse.click(b.x + x / w * b.width, b.y + y / ht * b.height);
  };
  const rad = 7 * Math.PI / 180;
  const onOther = (x, y) => [90 + x * Math.cos(rad) - y * Math.sin(rad), 700 - (20 + x * Math.sin(rad) + y * Math.cos(rad))];
  await clickAt('open', 792, 612, 100, 612 - 100); await clickAt('open', 792, 612, 500, 612 - 300);
  await clickAt('other', 900, 700, ...onOther(100, 100)); await clickAt('other', 900, 700, ...onOther(500, 300));
  await shot('compare-two-points');
  await page.click('#rv-align-use');
  await page.click('#rv-go');
  await page.waitForFunction(() => /two points/.test(document.querySelector('.rv-result').textContent));
  let list = await marks();
  assert.strictEqual(list.length, 1, 'two points: ' + list.map((m) => m.text + ' ' + at(m).map(Math.round)).join(' / '));
  assert.deepStrictEqual([list[0].data.kind, list[0].tier], ['added', 'critical']);
  assert.ok(Math.hypot(at(list[0])[0] - 400, at(list[0])[1] - 452) < 15, 'added line found at ' + at(list[0]));

  // Overlay: red only in old, blue only in new.
  await closeDialogs();
  await t.open('plan-a');
  await page.evaluate(async (b) => SP.review.compare.load(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), 'plan-b.pdf', 'new'), fixture('plan-b').toString('base64'));
  const colours = await page.evaluate(async () => {
    const c = await SP.review.compare.overlayCanvas(SP.store.pages()[0]), s = c.width / 792, ctx = c.getContext('2d');
    const at = (x, y) => Array.from(ctx.getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data).slice(0, 3).join();
    return [at(130, 385), at(216, 340), at(300, 412), at(400, 300)];
  });
  assert.deepStrictEqual(colours, ['214,40,40', '20,100,210', '60,60,60', '255,255,255'], 'overlay colours');
  await menu('Review', 'review.compare'); await page.click('#rv-overlay');
  await page.waitForFunction(() => /Red/.test(document.querySelector('#rv-overlay-page').closest('.dbody').textContent));
  await shot('overlay'); await closeDialogs();

  // Tier rules on known inputs.
  const tiers = await page.evaluate(() => [
    { before: 'OFFICE', after: 'STORE' }, { before: 'ROOM 101', after: 'ROOM 102' }, { before: 'REV 1', after: 'REV 2' }, { before: '', after: '3/8" GAP' },
    { before: 'Paint all walls white.', after: 'Paint all walls grey today.' }, { before: '01/05/2026', after: 'Feb 9, 2026' },
  ].map((c) => SP.review.compare.textTier(Object.assign(c, { box: { x: 200, y: 200, w: 40, h: 10 } }), { w: 792, h: 612 })[0]));
  assert.deepStrictEqual(tiers, ['minor', 'critical', 'minor', 'critical', 'critical', 'minor']);

  // A text document with a different page count.
  await t.open('report');
  const rep = await runCompare(fixture('plan-a'), 'new');
  assert.match(rep, /only in this file: page 2, 3/);
  await closeDialogs();

  /* markup list */
  await t.open('report');
  await page.evaluate(() => {
    const add = (type, pg, author, more) => SP.store.addMarkup(SP.store.newMarkup(type, pg, [[100, 100], [200, 100], [200, 160], [100, 160]], Object.assign({ author }, more)));
    add('change', 'p1', 'ann', { id: 'a', text: '=SUM(1,2)', tier: 'minor', data: { kind: 'added' } });
    add('change', 'p2', 'bo', { id: 'b', text: 'door, "swing"', tier: 'critical', at: '2026-01-05T12:00:00.000Z', data: { kind: 'removed' } });
    add('view3d', 'p3', 'ann', { id: 'c', text: 'house', status: 'done' });
  });
  await page.waitForFunction(() => document.querySelectorAll('tr[data-row]').length === 3);
  const order = () => page.$$eval('tr[data-row]', (r) => r.map((x) => x.dataset.row).join(''));
  const drawn = () => page.$$eval('#pages g.mk', (g) => g.map((x) => x.dataset.id).sort().join(''));
  assert.strictEqual(await order(), 'abc');
  await page.click('[data-sort=author]'); assert.strictEqual(await order(), 'acb');
  await page.click('[data-sort=author]'); assert.strictEqual(await order(), 'bac');
  await page.click('[data-sort=tier]'); assert.strictEqual(await order(), 'bac');
  await page.click('[data-sort=page]');
  await page.selectOption('select[data-filter=author]', 'ann');
  await page.waitForFunction(() => document.querySelectorAll('tr[data-row]').length === 2);
  assert.strictEqual(await drawn(), 'ac', 'filter hides on the drawing');
  await page.selectOption('select[data-filter=status]', 'done');
  await page.waitForFunction(() => document.querySelectorAll('tr[data-row]').length === 1);
  assert.strictEqual(await drawn(), 'c');
  await page.uncheck('input[data-filter=hide]'); assert.strictEqual(await drawn(), 'abc');
  await page.check('input[data-filter=hide]'); assert.strictEqual(await drawn(), 'c');
  await page.click('[data-rv=clear]'); assert.strictEqual(await drawn(), 'abc');
  for (const [key, value, want] of [['type', 'view3d', 'c'], ['tier', 'critical', 'b'], ['page', 'p2', 'b']]) {
    await page.selectOption(`select[data-filter=${key}]`, value);
    await page.waitForFunction((w) => [...document.querySelectorAll('tr[data-row]')].map((x) => x.dataset.row).join('') === w, want);
    await page.click('[data-rv=clear]');
  }
  await page.fill('input[data-filter=to]', '2026-02-01'); await page.dispatchEvent('input[data-filter=to]', 'change');
  await page.waitForFunction(() => document.querySelectorAll('tr[data-row]').length === 1);
  assert.strictEqual(await order(), 'b', 'date filter');
  await page.click('[data-rv=clear]');
  await page.locator('input[data-filter=q]').pressSequentially('swing');
  await page.waitForFunction(() => document.querySelectorAll('tr[data-row]').length === 1);
  assert.strictEqual(await page.evaluate(() => document.activeElement.value), 'swing', 'typing keeps focus');
  await page.click('[data-rv=clear]');
  await page.waitForFunction(() => document.querySelectorAll('tr[data-row]').length === 3);
  assert.deepStrictEqual(await page.$$eval('[data-count=page] button', (b) => b.map((x) => x.textContent)), ['p. 1: 1', 'p. 2: 1', 'p. 3: 1']);
  assert.deepStrictEqual(await page.$$eval('[data-count=author] button', (b) => b.map((x) => x.textContent)), ['ann: 2', 'bo: 1']);
  await page.click('tr[data-row=c] td.rv-text');
  const went = await page.evaluate(() => { const r = document.querySelector('g.mk[data-id=c]').getBoundingClientRect(), v = document.getElementById('view').getBoundingClientRect(); return [SP.selection.ids(), SP.viewer.current(), r.top >= v.top && r.bottom <= v.bottom]; });
  assert.deepStrictEqual(went, [['c'], 'p3', true], 'click goes to the markup');
  await page.selectOption('tr[data-row=a] select[data-edit=tier]', 'critical');
  assert.strictEqual(await page.evaluate(() => SP.store.get('mk:a').tier), 'critical');
  await page.evaluate(() => SP.store.undo());
  assert.strictEqual(await page.evaluate(() => SP.store.get('mk:a').tier), 'minor', 'tier edit is one undo');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-rv=csv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  assert.strictEqual(dl.suggestedFilename(), 'report-markups.csv');
  assert.strictEqual(csv.trim().split('\r\n').length, 4);
  assert.ok(csv.includes('"\'=SUM(1,2)"'), 'formula defused');
  assert.ok(csv.includes('"door, ""swing"""'), 'quotes and commas');
  await shot('list');

  /* summary */
  await t.open('plan-a');
  await page.evaluate(() => SP.store.addMarkup(SP.store.newMarkup('view3d', 'p1', [[500, 400], [600, 400], [600, 480], [500, 480]], { text: 'check this', tier: 'critical' })));
  let s = await page.evaluate(() => SP.review.summary({}));
  let p = s.pages[0];
  assert.strictEqual(p.title, 'A101 FLOOR PLAN');
  const table = p.text.find((b) => b.type === 'table');
  assert.deepStrictEqual(table.rows, [['NO.', 'WIDTH', 'MATL'], ['101', '3\'-0"', 'HM'], ['102', '2\'-8"', 'WD']]);
  assert.strictEqual(table.position, 'top right');
  assert.ok(p.images.some((i) => i.kind === 'drawing' && i.alt === '' && i.box[0] < 80 && i.box[2] > 280), 'plan found as a drawing: ' + JSON.stringify(p.images));
  assert.deepStrictEqual([p.markups[0].text, p.markups[0].tier, p.markups[0].position], ['check this', 'critical', 'bottom right']);
  await openBytes(await tagged(), 'tagged.pdf');
  s = await page.evaluate(() => SP.review.summary({}));
  p = s.pages[0];
  assert.strictEqual(p.title, 'Site report');
  const words = p.text.map((b) => b.text);
  assert.deepStrictEqual(words, ['Site report', 'Left column first line left column second line.', 'Right column first line right column second line.'], 'reading order by column');
  assert.deepStrictEqual(p.images.map((i) => [i.kind, i.alt, i.position]), [['image', 'A grey square', 'middle left'], ['image', '', 'middle right'], ['drawing', '', 'bottom centre']]);
  await menu('Review', 'review.summary');
  await page.waitForFunction(() => document.querySelector('#rv-json').value.length > 0);
  await shot('summary');
  await page.check('#rv-compact');
  await page.waitForFunction(() => !document.querySelector('#rv-download').disabled && document.querySelector('#rv-json').value.indexOf('"images"') < 0);
  const [js] = await Promise.all([page.waitForEvent('download'), page.click('#rv-download')]);
  const compact = JSON.parse(fs.readFileSync(await js.path(), 'utf8'));
  assert.deepStrictEqual(Object.keys(compact.pages[0]), ['page', 'label', 'title', 'text']);
  await t.context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('#rv-copy');
  await page.waitForFunction(async () => (await navigator.clipboard.readText()).startsWith('{"file":"tagged.pdf"'));
  await closeDialogs();

  /* 3-D view */
  const parsed = await page.evaluate(() => {
    const enc = (s) => new TextEncoder().encode(s), P = SP.review.view3d.parse;
    const bin = new Uint8Array(134), d = new DataView(bin.buffer); d.setUint32(80, 1, true); [0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((v, i) => d.setFloat32(84 + i * 4, v, true));
    let bad = '';
    try { P('x.glb', enc('')); } catch (e) { bad = e.message; }
    return [P('q.obj', enc('v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1/1 2/2 3/3 4/4\nf -4 -3 -2\n')).pos.length / 9,
      P('a.stl', enc('solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 2\nendloop\nendfacet\nendsolid')).pos, P('b.stl', bin).pos, bad, !!window.THREE];
  });
  assert.strictEqual(parsed[0], 3, 'quad and triangle');
  assert.deepStrictEqual(parsed[1].map((v) => v + 0), [0, 0, -0, 1, 0, -0, 0, 2, -1].map((v) => v + 0), 'ascii stl, z up turned to y up');
  assert.deepStrictEqual(parsed[2], [1, 3, -2, 4, 6, -5, 7, 9, -8], 'binary stl');
  assert.match(parsed[3], /obj and .stl/);
  assert.strictEqual(parsed[4], false, 'three.js not loaded before it is needed');
  await t.open('report');
  await page.evaluate(() => { SP.viewer.zoom(1); SP.viewer.goTo('p1'); SP.ui.use('view3d'); });
  await t.drag('p1', [250, 420], [500, 600]);
  await page.waitForFunction(() => SP.store.markups().length === 1);
  let m = (await marks())[0];
  assert.strictEqual(m.type, 'view3d');
  assert.ok(m.data.picture.startsWith('data:image/png'));
  assert.ok(Math.abs(m.data.aspect - 250 / 180) < 0.02, 'picture has the frame shape ' + m.data.aspect);
  const inked = (url) => page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 245) n++; return n / (c.width * c.height); }, url);
  assert.ok(await inked(m.data.picture) > 0.08, 'the sample box is in the picture');
  const before = m.data.picture;
  const centre = await t.at('p1', 375, 510);
  await page.mouse.dblclick(centre.x, centre.y);
  await page.waitForSelector('canvas.rv-3d');
  const canvas = await page.locator('canvas.rv-3d').boundingBox();
  await page.mouse.move(canvas.x + 200, canvas.y + 150); await page.mouse.down(); await page.mouse.move(canvas.x + 330, canvas.y + 190, { steps: 5 }); await page.mouse.up();
  await shot('view3d-editor');
  await page.click('#rv-place');
  m = (await marks())[0];
  assert.notStrictEqual(m.data.picture, before, 'orbit changed the picture');
  assert.ok(Math.abs(m.data.cam.theta - (0.7 - 1.3)) < 0.01 && Math.abs(m.data.cam.phi - 0.7) < 0.01, 'camera kept ' + JSON.stringify(m.data.cam));
  await page.evaluate(() => SP.store.undo());
  assert.strictEqual((await marks())[0].data.picture, before, 'one undo for one view change');
  await page.evaluate(() => SP.store.redo());
  // Open a model, pinch to zoom.
  await page.evaluate(() => SP.selection.set([SP.store.markups()[0].id]));
  await page.click('#rv-open3d');
  await page.waitForSelector('canvas.rv-3d');
  const obj = 'v 0 0 0\nv 4 0 0\nv 2 0 3\nv 2 3 1\nf 1 2 3\nf 1 2 4\nf 2 3 4\nf 3 1 4\n';
  await page.setInputFiles('#rv-model', { name: 'tent.obj', mimeType: 'text/plain', buffer: Buffer.from(obj) });
  await page.waitForFunction(() => /tent, 4 triangles/.test(document.getElementById('rv-3dname').textContent));
  await page.evaluate(() => {
    const c = document.querySelector('canvas.rv-3d'), b = c.getBoundingClientRect(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    c.setPointerCapture = () => {};
    const send = (type, id, x) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: cy, bubbles: true }));
    send('pointerdown', 11, cx - 40); send('pointerdown', 12, cx + 40);
    send('pointermove', 11, cx - 60); send('pointermove', 12, cx + 60); send('pointermove', 11, cx - 80); send('pointermove', 12, cx + 80);
    send('pointerup', 11, cx - 80); send('pointerup', 12, cx + 80);
  });
  await page.click('#rv-place');
  m = (await marks())[0];
  assert.ok(m.data.cam.zoom > 1.6, 'pinch zoomed: ' + m.data.cam.zoom);
  assert.strictEqual(m.text, '3-D: tent');
  assert.strictEqual(await page.evaluate(() => SP.store.list('meta:model3d-').length), 2, 'each model stored once');
  assert.ok(await inked(m.data.picture) > 0.03);
  assert.strictEqual(await page.$$eval('#pages g.mk image', (i) => i.length), 1, 'drawn as an image, so it prints and saves');
  await page.evaluate(() => SP.viewer.zoom(1.2)); await page.evaluate(() => SP.review.list.goTo(SP.store.markups()[0].id));
  await shot('view3d');

  await t.done(); console.log('review: ok');
})().catch((e) => { console.error(e); process.exit(1); });
