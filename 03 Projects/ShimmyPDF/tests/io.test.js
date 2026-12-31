// Files and sheets (builder C). Run: node tests/io.test.js   Screenshots go to $SHOTS (default: the system temp folder).
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { start, assert } = require('./harness');
const lib = require('../vendor/pdflib/pdf-lib.min.js');
const { PDFDocument, PDFName, PDFString, PDFHexString, StandardFonts, rgb, degrees } = lib;
const fx = (n) => path.join(__dirname, 'fixtures', n);
const SHOTS = process.env.SHOTS || os.tmpdir();
const N = (s) => PDFName.of(s);

// A made-up file with annotations as another program (such as Bluebeam) writes them.
async function makeForeign() {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), ctx = doc.context;
  const page = doc.addPage([612, 792]);
  page.drawText('Made-up sheet with markups from another program', { x: 60, y: 750, size: 12, font });
  page.drawRectangle({ x: 60, y: 100, width: 480, height: 600, borderColor: rgb(0, 0, 0), borderWidth: 1 });
  const when = PDFString.of('D:20260101120000Z');
  const add = (o) => {
    const d = ctx.obj(Object.assign({ Type: 'Annot', F: 4, M: when }, o));
    d.set(N('T'), PDFHexString.fromText('Reviewer'));
    const ref = ctx.register(d); page.node.addAnnot(ref); return ref;
  };
  const nm = (s) => PDFString.of(s), t = (s) => PDFHexString.fromText(s);
  const sq = add({ Subtype: 'Square', Rect: [100, 600, 200, 660], C: [1, 0, 0], BS: { W: 2 }, NM: nm('bb-sq'), Contents: t('Check this') });
  add({ Subtype: 'Circle', Rect: [250, 600, 330, 660], C: [0, 0, 1], IC: [0.8, 0.8, 1], NM: nm('bb-ci') });
  add({ Subtype: 'Line', Rect: [100, 540, 300, 580], L: [105, 545, 295, 575], LE: ['None', 'ClosedArrow'], C: [0, 0.5, 0], BS: { W: 2 }, NM: nm('bb-li') });
  add({ Subtype: 'PolyLine', Rect: [340, 540, 480, 600], Vertices: [345, 545, 400, 595, 475, 550], C: [0.5, 0, 0.5], NM: nm('bb-pl') });
  const poly = add({ Subtype: 'Polygon', Rect: [95, 395, 265, 505], Vertices: [105, 405, 255, 405, 255, 495, 105, 495], C: [1, 0, 0], BE: { S: 'C', I: 2 }, NM: nm('bb-pg') });
  add({ Subtype: 'Ink', Rect: [300, 400, 420, 500], InkList: [[305, 405, 330, 480, 360, 420], [370, 430, 410, 490]], C: [0, 0, 0], NM: nm('bb-ink') });
  add({ Subtype: 'FreeText', Rect: [100, 320, 300, 370], DA: PDFString.of('0 0 1 rg /Helv 14 Tf'), C: [1, 1, 0.8], BS: { W: 1 }, Contents: t('Typed in another program'), NM: nm('bb-ft') });
  const form = ctx.register(ctx.flateStream('q 0 0.6 0 rg 0 0 100 50 re f 1 1 1 RG 6 w 0 0 m 100 50 l S Q', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 100, 50], Resources: {} }));
  add({ Subtype: 'Stamp', Rect: [340, 300, 500, 380], AP: { N: form }, Name: 'Approved', NM: nm('bb-st') });
  const hl = ctx.register(ctx.flateStream('q 1 1 0 rg 60 745 150 14 re f Q', { Type: 'XObject', Subtype: 'Form', BBox: [60, 745, 210, 759], Resources: {} }));
  add({ Subtype: 'Highlight', Rect: [60, 745, 210, 759], QuadPoints: [60, 759, 210, 759, 60, 745, 210, 745], C: [1, 1, 0], CA: 0.3, AP: { N: hl }, NM: nm('bb-hl') });
  add({ Subtype: 'Text', Rect: [100, 600, 100, 600], IRT: sq, Contents: t('Will do'), NM: nm('bb-reply'), F: 30 });
  add({ Subtype: 'Text', Rect: [95, 395, 95, 395], IRT: poly, State: PDFString.of('Completed'), StateModel: PDFString.of('Review'), NM: nm('bb-state'), F: 30 });
  fs.writeFileSync(fx('bb-markups.pdf'), await doc.save());
}

const annots = async (bytes) => {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => {
    const a = p.node.Annots(), out = [];
    for (let i = 0; a && i < a.size(); i++) {
      const d = a.lookup(i), get = (k) => { const v = d.lookup(N(k)); return v && v.decodeText ? v.decodeText() : v ? String(v) : ''; };
      out.push({ d, type: get('Subtype'), nm: get('NM'), T: get('T'), M: get('M'), c: get('Contents'), ap: !!d.lookup(N('AP')) });
    }
    return out;
  });
};
// Every stream of a file, unpacked, as one string: to prove something is not in it.
const allStreams = async (bytes) => {
  const doc = await PDFDocument.load(bytes), parts = [];
  for (const [, o] of doc.context.enumerateIndirectObjects()) {
    if (!o.dict || !o.getContents) continue;
    let b = Buffer.from(o.getContents());
    if (String(o.dict.get(N('Filter'))) === '/FlateDecode') b = zlib.inflateSync(b);
    parts.push(b.toString('latin1'));
  }
  return parts.join('\n');
};
const hexOf = (s) => Buffer.from(s, 'latin1').toString('hex').toUpperCase();

(async () => {
  await makeForeign();
  const t = await start();
  const P = t.page;
  const marks = () => P.evaluate(() => SP.store.markups());
  const build = async (opts) => Buffer.from(await P.evaluate(async (o) => SP.io.b64(await SP.io.build(o)), opts || {}), 'base64');
  const openBytes = async (bytes, name) => {
    await P.evaluate(async ([b, n]) => { await SP.openBytes(SP.io.unb64(b), n); }, [Buffer.from(bytes).toString('base64'), name]);
    await P.waitForFunction(() => { const c = document.querySelector('.page canvas'); return c && c.width > 0; });
  };
  const download = async (act) => {
    const [d] = await Promise.all([P.waitForEvent('download'), act()]);
    return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) };
  };
  const menu = async (name, cmd) => { await P.click(`[data-menu="${name}"]`); await P.click(`[data-cmd="${cmd}"]`); };
  // Colour of the page canvas (not the markups) at a page point.
  const pixel = (pageId, x, y) => P.evaluate(async ([id, px, py]) => {
    const c = await SP.viewer.renderCanvas(SP.store.get('page:' + id), 1);
    return [...c.getContext('2d').getImageData(Math.round(px), Math.round(py), 1, 1).data.slice(0, 3)];
  }, [pageId, x, y]);
  const sourceAnnots = () => P.evaluate(async () => { const pdf = SP.viewer.source('main').pdf, out = []; for (let i = 1; i <= pdf.numPages; i++) (await (await pdf.getPage(i)).getAnnotations()).forEach((a) => out.push(a.subtype)); return out; });
  const settle = () => P.waitForTimeout(600);

  // 1. Markups made elsewhere become markups here, once.
  await t.open('bb-markups');
  let m = await marks();
  const by = (id) => m.find((x) => x.text === id || x.type === id);
  assert.deepStrictEqual(m.map((x) => x.type).sort(), ['pdf-circle', 'pdf-freetext', 'pdf-ink', 'pdf-line', 'pdf-polygon', 'pdf-polyline', 'pdf-square', 'pdf-stamp']);
  assert.deepStrictEqual(by('pdf-square').pts, [[100, 132], [200, 132], [200, 192], [100, 192]]);
  assert.deepStrictEqual(by('pdf-line').pts, [[105, 247], [295, 217]]);
  assert.strictEqual(by('pdf-square').author, 'Reviewer');
  assert.strictEqual(by('pdf-square').data.replies[0].text, 'Will do');
  assert.strictEqual(by('pdf-polygon').status, 'done');
  assert.deepStrictEqual(by('pdf-ink').data.strokes, [3, 2]);
  assert.strictEqual(by('pdf-freetext').style.size, 14);
  assert.ok(by('pdf-stamp').data.ap, 'the stamp keeps its own drawing');
  assert.deepStrictEqual(await sourceAnnots(), ['Highlight'], 'only what cannot be edited stays in the page shown');
  await P.waitForFunction(() => document.querySelector('.mk image'));
  await settle(); await P.screenshot({ path: path.join(SHOTS, 'io-foreign.png') });

  // 2. Ctrl+S downloads an annotated copy; the original name is not reused.
  let saved = await download(() => P.keyboard.press('Control+s'));
  assert.strictEqual(saved.name, 'bb-markups-marked.pdf');
  let a = (await annots(saved.bytes))[0];
  const ids = m.map((x) => 'spdf:' + x.id);
  ids.forEach((id) => assert.ok(a.some((x) => x.nm === id && x.ap && x.M.startsWith('D:')), 'annotation with appearance for ' + id));
  const typeOf = (type) => a.find((x) => x.nm === 'spdf:' + by(type).id).type;
  assert.deepStrictEqual(['pdf-square', 'pdf-circle', 'pdf-line', 'pdf-polyline', 'pdf-polygon', 'pdf-ink', 'pdf-freetext', 'pdf-stamp'].map(typeOf), ['Square', 'Circle', 'Line', 'PolyLine', 'Polygon', 'Ink', 'FreeText', 'Stamp']);
  assert.ok(a.some((x) => x.type === 'Highlight' && x.nm === 'bb-hl'), 'kept annotation is still there');
  assert.ok(!a.some((x) => x.nm.startsWith('bb-') && x.nm !== 'bb-hl'), 'no old copies of the imported ones');
  assert.strictEqual(a.length, 8 + 1 + 2 + 0, 'eight markups, the highlight, the reply and the done state');
  fs.writeFileSync(path.join(SHOTS, 'io-saved.pdf'), saved.bytes);

  // 3. Reopen: everything back, drawn once, and undo still works.
  await P.evaluate(() => { const x = SP.store.markups()[0]; SP.store.tx((s) => s.put('mk:' + x.id, Object.assign({}, x, { text: 'edited here' }))); });
  saved = { bytes: await build() };
  const before = await marks();
  await openBytes(saved.bytes, 'bb-markups-marked.pdf');
  assert.deepStrictEqual(await marks(), before);
  assert.deepStrictEqual(await sourceAnnots(), ['Highlight']);
  await P.evaluate(() => SP.store.undo());
  assert.ok(!(await marks()).some((x) => x.text === 'edited here'), 'undo works after reopening');
  await P.evaluate(() => SP.store.redo());
  // Saving again and again does not grow the file.
  const sizes = [];
  let bytes = saved.bytes;
  for (let i = 0; i < 3; i++) { await openBytes(bytes, 'again.pdf'); bytes = await build(); sizes.push(bytes.length); }
  assert.ok(sizes[2] - sizes[1] < 600, 'size steady across save cycles: ' + sizes);

  // 4. Another program edits the saved file: its changes win.
  const square = before.find((x) => x.type === 'pdf-square'), circle = before.find((x) => x.type === 'pdf-circle'), typed = before.find((x) => x.type === 'pdf-freetext'), line = before.find((x) => x.type === 'pdf-line');
  const other = await PDFDocument.load(saved.bytes, { updateMetadata: false });
  const list = other.getPages()[0].node.Annots();
  for (let i = list.size() - 1; i >= 0; i--) {
    const d = list.lookup(i), nm = d.lookup(N('NM')).decodeText();
    if (nm === 'spdf:' + square.id) { const r = d.lookup(N('Rect')).asArray().map((v) => v.asNumber()); d.set(N('Rect'), other.context.obj([r[0] + 50, r[1] - 20, r[2] + 50, r[3] - 20])); d.set(N('M'), PDFString.of('D:20990101000000Z')); }
    if (nm === 'spdf:' + typed.id) { d.set(N('Contents'), PDFHexString.fromText('Changed elsewhere')); d.set(N('M'), PDFString.of('D:20990101000000Z')); }
    if (nm === 'spdf:' + line.id) d.set(N('L'), other.context.obj([105, 545, 250, 520]));   // no new date: the change itself is seen
    if (nm === 'spdf:' + circle.id) list.remove(i);
  }
  const fresh = other.context.register(other.context.obj({ Type: 'Annot', Subtype: 'Square', Rect: [400, 200, 460, 240], C: [0, 0, 0], NM: PDFString.of('bb-new') }));
  other.getPages()[0].node.addAnnot(fresh);
  await openBytes(await other.save(), 'edited.pdf');
  m = await marks();
  const get = (id) => m.find((x) => x.id === id);
  assert.deepStrictEqual(get(square.id).pts, square.pts.map((p) => [p[0] + 50, p[1] + 20]), 'moved elsewhere');
  assert.strictEqual(get(typed.id).text, 'Changed elsewhere');
  assert.deepStrictEqual(get(line.id).pts, [[105, 247], [250, 272]]);
  assert.strictEqual(get(circle.id), undefined, 'deleted elsewhere');
  assert.strictEqual(m.filter((x) => x.type === 'pdf-square').length, 2, 'added elsewhere');
  assert.strictEqual(m.length, 8);

  // 5. Page operations on a plan, saved and reopened.
  await t.open('plan-a');
  await P.evaluate(() => SP.store.addMarkup(SP.store.newMarkup('pdf-square', 'p1', [[100, 100], [200, 100], [200, 160], [100, 160]])));
  await menu('Sheet', 'sheet.new');
  await P.selectOption('#sheetSize', 'ARCH D'); await P.selectOption('#sheetWay', 'landscape'); await P.click('#sheetAdd');
  let pg = await P.evaluate(() => SP.store.pages());
  assert.deepStrictEqual(pg.map((p) => [p.w, p.h, p.src]), [[792, 612, 'main'], [2592, 1728, null]]);
  await menu('Sheet', 'sheet.insert');
  await P.setInputFiles('#insertFile', fx('report.pdf')); await P.fill('#insertRange', '2-3'); await P.click('#insertGo');
  await P.waitForFunction(() => SP.store.pages().length === 4);
  // Rotate the plan: its markups turn with it.
  await P.evaluate(() => SP.viewer.goTo('p1'));
  await menu('Sheet', 'sheet.rotr');
  pg = await P.evaluate(() => SP.store.pages());
  assert.deepStrictEqual([pg[0].w, pg[0].h, pg[0].rotate], [612, 792, 90]);
  assert.deepStrictEqual((await marks())[0].pts, [[512, 100], [512, 200], [452, 200], [452, 100]]);
  await menu('Sheet', 'sheet.order');
  await P.click('.sh-order li:nth-child(1) button:nth-of-type(2)');   // the plan moves down one
  await P.click('#orderGo');
  const order = await P.evaluate(() => SP.store.pages().map((p) => p.id));
  assert.strictEqual(order[1], 'p1');
  // Delete the plan itself.
  await P.evaluate(() => SP.viewer.goTo('p1'));
  await menu('Sheet', 'sheet.delete');
  assert.strictEqual((await P.evaluate(() => SP.store.pages().length)), 3);
  assert.strictEqual((await marks()).length, 0);
  const shape = () => P.evaluate(() => SP.store.pages().map((p) => [p.id, p.w, p.h, p.rotate || 0]));
  const kept = await shape();
  bytes = await build();
  let out = await PDFDocument.load(bytes);
  assert.deepStrictEqual(out.getPages().map((p) => p.getSize().width), [2592, 612, 612]);
  await openBytes(bytes, 'ops.pdf');
  assert.deepStrictEqual(await shape(), kept);
  await P.evaluate(() => SP.store.undo());   // the delete
  assert.strictEqual((await P.evaluate(() => SP.store.pages().length)), 4);
  assert.strictEqual((await marks()).length, 1, 'markup back with its page');
  // The deleted page still draws: its wall (user y 200, from x 72) is black after the quarter turn.
  const wall = await pixel('p1', 200, 200);
  assert.ok(wall[0] < 80, 'restored page renders: ' + wall);
  // And the undone state saves and reopens too, rotation included.
  bytes = await build(); out = await PDFDocument.load(bytes);
  assert.strictEqual(out.getPages()[1].getRotation().angle, 90);
  await openBytes(bytes, 'ops2.pdf');
  assert.ok((await pixel('p1', 200, 200))[0] < 80);
  await P.evaluate(() => { while (SP.store.canUndo() && SP.store.pages().length > 1) SP.store.undo(); SP.store.undo(); SP.store.undo(); });
  pg = await P.evaluate(() => SP.store.pages());
  assert.deepStrictEqual(pg.map((p) => [p.w, p.h]), [[792, 612]], 'undo all the way back');
  assert.ok((await pixel(pg[0].id, 200, 412))[0] < 80, 'first page upright again');

  // 6. Extract to a new PDF.
  await openBytes(fs.readFileSync(fx('report.pdf')), 'report.pdf');
  await menu('Sheet', 'sheet.extract');
  await P.fill('#extractRange', '2-3');
  const ex = await download(() => P.click('#extractGo'));
  assert.strictEqual(ex.name, 'report-pages-2-3.pdf');
  assert.strictEqual((await PDFDocument.load(ex.bytes)).getPageCount(), 2);
  assert.ok((await allStreams(ex.bytes)).includes(hexOf('Sample report, page 2')));
  assert.ok(!(await allStreams(ex.bytes)).includes(hexOf('Sample report, page 1')), 'other pages are not carried');

  // 7. Snip with the mouse: copy, place, cut.
  await t.open('plan-a');
  await P.keyboard.press('x');
  assert.strictEqual(await P.evaluate(() => SP.viewer.tool().id), 'snip');
  await t.drag('p1', [450, 140], [690, 230]);      // the door schedule
  await P.click('#snipCopy');
  assert.strictEqual(await P.evaluate(() => SP.viewer.tool().id), 'snip-place');
  const spot = await t.at('p1', 560, 345);
  await P.mouse.click(spot.x, spot.y);
  let snip = (await marks()).find((x) => x.type === 'snip');
  assert.ok(snip, 'snip placed');
  assert.ok(Math.abs(snip.pts[0][0] - 440) < 1 && Math.abs(snip.pts[0][1] - 300) < 1, 'centred on the click: ' + snip.pts[0]);
  assert.ok(Math.abs(snip.data.rect[0] - 450) < 1 && Math.abs(snip.data.rect[2] - 240) < 1);
  await P.waitForFunction(() => document.querySelector('.mk image'));
  // Cut the note text out and put it on a new sheet.
  await P.evaluate(() => UI = SP.ui.use('snip'));
  await t.drag('p1', [60, 488], [340, 508]);       // the NOTE line
  await P.click('#snipCut');
  await P.keyboard.press('Escape');
  await menu('Sheet', 'sheet.pastenew');
  pg = await P.evaluate(() => SP.store.pages());
  assert.strictEqual(pg.length, 2);
  m = await marks();
  assert.deepStrictEqual(m.map((x) => x.type).sort(), ['mask', 'snip', 'snip']);
  await P.evaluate(() => SP.viewer.goTo('p1'));
  await settle(); await P.screenshot({ path: path.join(SHOTS, 'io-snip.png') });

  // Editable: vector. Flattened and shared: no hidden content.
  const vector = await build();
  const va = (await annots(vector))[0].find((x) => x.type === 'Stamp');
  const res = va.d.lookup(N('AP')).lookup(N('N')).dict.lookup(N('Resources')).lookup(N('XObject'));
  const inner = res.lookup(res.keys()[0]);
  assert.strictEqual(String(inner.dict.get(N('Subtype'))), '/Form', 'the snip is a piece of the page, not pixels');
  assert.deepStrictEqual(inner.dict.lookup(N('BBox')).asArray().map((v) => Math.round(v.asNumber())), [450, 382, 690, 472]);
  fs.writeFileSync(path.join(SHOTS, 'io-vector.pdf'), vector);
  const note = hexOf('NOTE: PROVIDE SEALANT');
  assert.ok((await allStreams(vector)).includes(note), 'positive control: the editable file holds the cut words');
  const flat = await build({ flatten: true });
  assert.ok(!(await allStreams(flat)).includes(note), 'flattened: cut words gone');
  assert.ok(!(await allStreams(flat)).includes('shimmypdf'), 'flattened: no log');
  assert.strictEqual((await annots(flat)).flat().length, 0);
  fs.writeFileSync(path.join(SHOTS, 'io-flat.pdf'), flat);
  const share = await build({ forSharing: true });
  const shareText = await allStreams(share);
  assert.ok(!shareText.includes(note), 'shared: cut words gone');
  assert.ok(!shareText.includes('"src":"s') && !shareText.includes('shimmypdf-src-'), 'shared: no hidden pages');
  await openBytes(share, 'shared.pdf');
  m = await marks();
  assert.deepStrictEqual(m.map((x) => x.type).sort(), ['snip', 'snip'], 'mask is baked in');
  assert.ok(m.every((x) => x.data.png && !x.data.src), 'snips travel as pixels');
  assert.strictEqual(await P.evaluate(() => SP.store.log().length), 1, 'no history in a shared copy');
  assert.ok((await pixel('p1', 72, 300))[0] < 80, 'the rest of the masked page is still there');
  await P.waitForFunction(() => document.querySelectorAll('.mk image').length >= 1);
  // Pictures of the flattened and vector files as another reader draws them.
  const render = async (b, name) => {
    const url = await P.evaluate(async (b64) => {
      const pdf = await pdfjsLib.getDocument({ data: SP.io.unb64(b64) }).promise, page = await pdf.getPage(1), v = page.getViewport({ scale: 1.2 });
      const c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: x, viewport: v }).promise;
      return { url: c.toDataURL(), at: [[566, 345], [200, 498]].map(([px, py]) => [...x.getImageData(px * 1.2, py * 1.2, 1, 1).data.slice(0, 3)]) };
    }, b.toString('base64'));
    fs.writeFileSync(path.join(SHOTS, name), Buffer.from(url.url.split(',')[1], 'base64'));
    return url;
  };
  await render(vector, 'io-render-vector.png'); await render(flat, 'io-render-flat.png');
  await render(fs.readFileSync(path.join(SHOTS, 'io-saved.pdf')), 'io-render-foreign.png');

  // 8. Rotated sheet: annotations land where they are drawn.
  await t.open('plan-a');
  await P.evaluate(() => {
    SP.sheets.rotate('p1', 1);
    SP.store.addMarkup(SP.store.newMarkup('pdf-square', 'p1', [[100, 100], [200, 100], [200, 150], [100, 150]], { style: { fill: '#00aa00', stroke: '#00aa00' } }));
    SP.sheets.copyRegion('p1', [100, 60, 200, 300]); SP.sheets.paste('p1', 350, 400);
  });
  bytes = await build();
  const lands = await P.evaluate(async (b64) => {
    const pdf = await pdfjsLib.getDocument({ data: SP.io.unb64(b64) }).promise, page = await pdf.getPage(1), v = page.getViewport({ scale: 1 });
    const c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: x, viewport: v }).promise;
    const at = (px, py) => [...x.getImageData(px, py, 1, 1).data.slice(0, 3)];
    // the green box, and the snip against the region it was cut from
    const a = x.getImageData(100, 160, 200, 200).data, b = x.getImageData(350, 500, 200, 200).data;
    let same = 0, ink = 0, off = 0;
    for (let i = 0; i < a.length; i += 4) { const p = a[i] < 128, q = b[i] < 128; if (p || q) { ink++; if (p && q) same++; else off++; } }
    return { green: at(150, 125), size: [v.width, v.height], same, ink, off };
  }, bytes.toString('base64'));
  assert.deepStrictEqual(lands.size, [612, 792]);
  assert.ok(lands.green[1] > 120 && lands.green[0] < 80, 'box in place on the turned sheet: ' + lands.green);
  assert.ok(lands.ink > 200 && lands.same / lands.ink > 0.6, `snip of a turned sheet matches its source: ${lands.same} of ${lands.ink}`);

  // 9. Save as through the file picker: the handle is kept; the opened name is only replaced after a yes.
  await t.open('plan-a');
  await P.evaluate(() => {
    window.written = []; window.pickName = 'plan-a.pdf'; window.say = false; window.asked = 0;
    window.showSaveFilePicker = async () => ({ name: window.pickName, createWritable: async () => ({ write: async (b) => window.written.push([window.pickName, b.length]), close: async () => {} }) });
    window.confirm = () => { window.asked++; return window.say; };
  });
  await P.keyboard.press('Control+Shift+S'); await P.click('#saveGo'); await settle();
  assert.deepStrictEqual(await P.evaluate(() => [window.written.length, window.asked, !!SP.doc.handle]), [0, 1, false], 'saying no writes nothing');
  await P.evaluate(() => { window.pickName = 'plan-a-marked.pdf'; });
  await P.keyboard.press('Control+Shift+S'); await P.click('#saveGo');
  await P.waitForFunction(() => window.written.length === 1);
  await P.keyboard.press('Control+s');
  await P.waitForFunction(() => window.written.length === 2);
  assert.deepStrictEqual(await P.evaluate(() => [window.written.map((w) => w[0]), window.asked]), [['plan-a-marked.pdf', 'plan-a-marked.pdf'], 1]);
  await P.evaluate(() => { delete window.showSaveFilePicker; });

  // 10. Print.
  await openBytes(fs.readFileSync(fx('report.pdf')), 'report.pdf');
  await P.evaluate(() => { SP.store.addMarkup(SP.store.newMarkup('pdf-square', 'p2', [[400, 400], [500, 400], [500, 500], [400, 500]], { style: { fill: '#0000ff', stroke: '#0000ff' } })); window.prints = 0; window.print = () => { window.prints++; }; });
  const printed = () => P.evaluate(async () => Promise.all([...document.querySelectorAll('#printArea img')].map(async (i) => { await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const k = c.width / 612; return { w: c.width, at: [...x.getImageData(450 * k, 450 * k, 1, 1).data.slice(0, 3)] }; })));
  await P.keyboard.press('Control+p'); await P.click('#printGo');
  await P.waitForFunction(() => window.prints === 1);
  let sheets = await printed();
  assert.strictEqual(sheets.length, 3);
  assert.strictEqual(sheets[0].w, 1275, '150 dpi');
  assert.deepStrictEqual(sheets[1].at, [0, 0, 255]);
  await P.emulateMedia({ media: 'print' });
  assert.deepStrictEqual(await P.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.getElementById('top')).display]), ['block', 'none']);
  const paper = await P.pdf({ preferCSSPageSize: true });
  const sheetsOut = await PDFDocument.load(paper);
  assert.strictEqual(sheetsOut.getPageCount(), 3, 'one paper page each');
  assert.deepStrictEqual(sheetsOut.getPage(0).getSize(), { width: 612, height: 792 });
  await P.emulateMedia({ media: 'screen' });
  await P.keyboard.press('Control+p'); await P.selectOption('#printWhich', 'range'); await P.fill('#printRange', '2'); await P.uncheck('#printMarks'); await P.click('#printGo');
  await P.waitForFunction(() => window.prints === 2);
  sheets = await printed();
  assert.strictEqual(sheets.length, 1);
  assert.deepStrictEqual(sheets[0].at, [255, 255, 255], 'without markups');
  await P.keyboard.press('Control+p'); await P.fill('#printRange', '9'); await P.click('#printGo');
  assert.ok((await P.textContent('.io-problem')).includes('1 to 3'));
  await P.keyboard.press('Escape'); await P.click('.dialog [aria-label="Close"]').catch(() => {});

  // 11. Upload parts.
  const parts = await P.evaluate(async () => {
    const b = await SP.io.build(), p = SP.io.split(b, 1000), j = SP.io.join(p);
    return { n: p.length, max: Math.max(...p.map((x) => x.length)), same: j.length === b.length && j.every((v, i) => v === b[i]), len: b.length };
  });
  assert.ok(parts.same && parts.max <= 1000 && parts.n === Math.ceil(parts.len / 1000));

  // 12. Dialogs seen.
  await t.open('plan-a');
  await menu('Sheet', 'sheet.order'); await settle(); await P.screenshot({ path: path.join(SHOTS, 'io-order.png') }); await P.click('.dialog [aria-label="Close"]');
  await P.keyboard.press('Control+Shift+S'); await P.screenshot({ path: path.join(SHOTS, 'io-saveas.png') }); await P.click('.dialog [aria-label="Close"]');

  // 13. A large set: 200 pages with a markup on each.
  const big = await PDFDocument.create(), font = await big.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 200; i++) { const p = big.addPage([2592, 1728]); for (let l = 0; l < 300; l++) p.drawLine({ start: { x: l * 8, y: 0 }, end: { x: l * 8, y: 1728 }, thickness: 0.5 }); p.drawText('Sheet ' + i, { x: 100, y: 100, size: 40, font }); }
  await openBytes(await big.save(), 'big.pdf');
  const timing = await P.evaluate(async () => {
    SP.store.tx((s) => SP.store.pages().forEach((p) => { const k = SP.store.newMarkup('pdf-square', p.id, [[50, 50], [150, 50], [150, 120], [50, 120]]); s.put('mk:' + k.id, k); }));
    let t0 = performance.now(); const b = await SP.io.build(); const save = performance.now() - t0;
    t0 = performance.now(); await SP.openBytes(b, 'big-marked.pdf'); const open = performance.now() - t0;
    return { mb: (b.length / 1e6).toFixed(2), save: Math.round(save), open: Math.round(open), n: SP.store.markups().length };
  });
  assert.strictEqual(timing.n, 200);
  console.log('200 pages:', JSON.stringify(timing));

  // 14. The other modules' types: subtypes, measured numbers, no hit paths, turning and extracting.
  await openBytes(fs.readFileSync(fx('plan-a.pdf')), 'plan-a.pdf');
  const want = await P.evaluate(() => {
    SP.store.tx((s) => s.put('page:p1', Object.assign({}, SP.store.get('page:p1'), { scales: [{ id: 's1', rect: null, perPt: 2 / 3, units: 'imperial', checked: true, source: 'test' }] })));
    const add = (type, pts, more) => SP.store.addMarkup(SP.store.newMarkup(type, 'p1', pts, more)).id;
    const box = [[400, 300], [500, 300], [500, 360], [400, 360]];
    const ids = { rect: add('rect', box), cloud: add('cloud', box), highlight: add('highlight', box), text: add('text', box, { text: 'Made-up note' }), dim: add('dim', [[72, 122], [288, 122], [180, 100]], { data: { dir: 'h' } }) };
    return { ids, value: SP.measure.value(SP.store.get('mk:' + ids.dim)).text };
  });
  bytes = await build();
  a = (await annots(bytes))[0];
  const one = (k) => a.find((x) => x.nm === 'spdf:' + want.ids[k]);
  assert.deepStrictEqual(['rect', 'cloud', 'highlight', 'text', 'dim'].map((k) => one(k).type), ['Square', 'Polygon', 'Polygon', 'FreeText', 'Stamp']);
  assert.strictEqual(one('dim').c, want.value);
  assert.ok(want.value.includes("'"), 'a real length: ' + want.value);
  const drawn = Buffer.from(lib.decodePDFRawStream(one('rect').d.lookup(N('AP')).lookup(N('N'))).decode()).toString();
  assert.strictEqual(drawn.split('\n').filter((l) => l === 'S' || l === 'B' || l === 'f').length, 1, 'the box is painted once: no hit path');
  await P.evaluate(() => SP.sheets.rotate('p1', 1));
  assert.strictEqual(await P.evaluate((id) => SP.store.get('mk:' + id).data.dir, want.ids.dim), 'v');
  assert.strictEqual(await P.evaluate((id) => SP.measure.value(SP.store.get('mk:' + id)).text, want.ids.dim), want.value, 'same number after turning');
  const cut = await download(() => P.evaluate(() => SP.sheets.extract([0])));
  await openBytes(cut.bytes, 'cut.pdf');
  assert.strictEqual(await P.evaluate(() => SP.store.pages()[0].scales[0].perPt), 2 / 3, 'the scale travels with the page');
  assert.strictEqual((await marks()).length, 5);

  // Known core issue: opening a file while pages of the last one are drawing reports "Rendering cancelled".
  const cancelled = t.errors.filter((e) => /Rendering ?[Cc]ancelled/.test(e)).length;
  if (cancelled) console.log('note: core reported', cancelled, 'cancelled renders when files were swapped');
  t.errors.splice(0, t.errors.length, ...t.errors.filter((e) => !/Rendering ?[Cc]ancelled/.test(e)));

  await t.done(); console.log('io: ok');
})().catch((e) => { console.error(e); process.exit(1); });
