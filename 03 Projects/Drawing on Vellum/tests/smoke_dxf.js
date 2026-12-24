// Saves a drawing for CAD from the page. Run: node tests/smoke_dxf.js [folder]
const { run } = require('./page.js'), assert = require('assert'), fs = require('fs'), path = require('path'), { sheet } = require('./smoke_tools.js'),
  { detail } = require('./smoke_drafting.js');
run('dxf', async ({ open, shot, out }) => {
  const d = await open({ size: 'pc' }), id = await sheet(d, 'select', { number: 'S1', name: 'Wall section', window: { u0: -50, v0: -50, w: 100, h: 70 } });
  const save = async (name, press) => {
    const [file] = await Promise.all([d.page.waitForEvent('download'), press()]), text = fs.readFileSync(await file.path(), 'latin1');
    if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], name), text, 'latin1');
    return { text, name: file.suggestedFilename() };
  };
  const direct = (what) => () => d.app((w) => VL.commands.get('file.dxf').options(window.vellum).find((o) => o.id === w).run(), what);
  await d.app(([s, list]) => { VL.kit.put(window.vellum, window.vellum.doc.sheet(s), 'Detail', list); }, [id, detail()]);
  const one = await save('page_detail.dxf', direct('dxfsheet'));
  assert.ok(/S1 Wall section\.dxf$/.test(one.name), one.name); assert.ok(/AC1015/.test(one.text) && /A-DETL-PATT/.test(one.text) && /8" CMU/.test(one.text));
  await d.app(() => { const v = window.vellum; v.doc.change('Section',
    (tx) => tx.put('sheets', Object.assign(VL.sheets.make({ id: 'cut', kind: 'section', number: 'S2', name: 'Section', model: true, x: 2000, y: 0 }),
    { window: { u0: -20, v0: -30, w: 40, h: 36 }, cut: { line: { a: [-10, 0], b: [10, 0] } } }))); v.session.set({ sheet: 'cut', items: [] }); });
  const two = await save('page_model.dxf', direct('dxfsheet')); assert.ok(/A-MODL-OTLN/.test(two.text) && !/NaN|undefined/.test(two.text));
  await d.page.locator('#picked').getByRole('button', { name: /More/ }).click(); await d.page.waitForTimeout(150); await shot(d, 'more');
  await d.page.locator('button:visible', { hasText: 'Save as DXF' }).click(); await d.page.waitForTimeout(150); await shot(d, 'pop');
  await save('again.dxf', () => d.page.getByRole('button', { name: /Save S2/ }).click());
  await d.done();
});
