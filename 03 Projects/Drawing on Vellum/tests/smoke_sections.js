// A line across a plan makes a section, and the two follow each other. Run: node tests/smoke_sections.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js');
run('sections', async ({ open, shot }) => {
  const d = await open({ size: 'pc' });
  const id = await sheet(d, 'cutline', { kind: 'plan', number: 'A1', name: 'Plan', model: true, window: { u0: -20, v0: -14, w: 40, h: 28 } });
  const tap = async (u, v) => { const [p] = await d.at(id, [[u, v]]); await d.page.mouse.move(...p); await d.page.mouse.down(); await d.page.mouse.up(); };
  assert.ok(await d.app(() => window.vellum.model().model.parts.length) > 0, 'the example has something built');
  await tap(-9, 1); await tap(9, 1); await shot(d, 'line'); await tap(0, -6);
  await d.page.waitForTimeout(400);
  const line = async () => (await items(d, id)).find((q) => q.kind === 'cutline'), sec = async () => d.app((s) => window.vellum.doc.sheet(s), (await line()).section);
  let l = await line(), s = await sec();
  assert.ok(s && s.kind === 'section' && s.model && s.number === l.label, 'a section sheet, with its number on the line');
  assert.ok(!l.flip && Math.abs(s.cut.line.a[1] + 1) < 0.2, 'v down on the sheet is y up in the model');
  await shot(d, 'made');
  // the line moves: the section follows, and one Undo takes both back
  await d.app(() => window.vellum.board.fit(null)); await d.page.waitForTimeout(300);
  await tool(d, 'select'); await d.draw(id, [[-4, l.a[1]], [-4, l.a[1] + 3]]);
  l = await line(); s = await sec();
  assert.ok(Math.abs(s.cut.line.a[1] + l.a[1]) < 1e-3 && l.a[1] > 2.5, `the section moved with it: ${l.a} ${s.cut.line.a}`);
  await d.app(() => window.vellum.run('app.undo'));
  assert.ok(Math.abs((await sec()).cut.line.a[1] + 1) < 0.2 && Math.abs((await line()).a[1] - 1) < 0.2, 'Undo takes both back');
  // the section is moved and turned round: the line follows
  await d.app((q) => { const a = window.vellum; a.session.set({ sheet: q, items: [] }); a.run('section.flip'); VL.commands.get('section.position').options(a)[0].set(2); VL.commands.get('section.depth').options(a)[0].set(6); }, s.id);
  l = await line(); s = await sec();
  assert.ok(l.flip && Math.abs(Math.abs(l.a[1]) - 2) < 1e-3 && s.cut.depth === 6, `the line follows: ${JSON.stringify(l)}`);
  await d.app((q) => window.vellum.doc.change('Number', (tx) => tx.patch('sheets', q, { number: 'S7' })), s.id);
  assert.strictEqual((await line()).label, 'S7', 'a new number shows on the line');
  await shot(d, 'moved');
  // taken away
  await d.app(([a, i]) => { window.vellum.session.set({ tool: 'select' }); window.vellum.session.set({ sheet: a, items: [i] }); window.vellum.run('item.delete'); }, [id, l.id]);
  assert.ok(await d.app((q) => !!window.vellum.doc.sheet(q), s.id), 'the section stays without its line');
  await d.app(([a]) => { const v = window.vellum; v.session.set({ sheet: a, items: [] }); VL.commands.get('section.height').options(v)[0].set(6); }, [id]);
  assert.strictEqual(await d.app((q) => window.vellum.doc.sheet(q).cut.at, id), 6);
  await d.done();
});
