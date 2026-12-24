// The 3-D views: turned, versions, pinned, cut, saved as files. Run: node tests/smoke_view3d.js [screenshot dir]
const assert = require('assert'), fs = require('fs');
const P = require('./page.js');
const wait = (d, ms) => d.page.waitForTimeout(ms || 400);
const run = (d, id) => d.app((q) => window.vellum.run(q), id);
const view = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.sheet())));
// How many different colours the view shows: an empty one has one or two.
const colours = (d) => d.app(() => { const v = window.vellum, f = v.board.frame(v.sheet()).body, k = devicePixelRatio, copy = Object.assign(document.createElement('canvas'), { width: f.w * k, height: f.h * k }).getContext('2d', { willReadFrequently: true }), q = (copy.drawImage(v.board.el.querySelector('canvas'), -f.x * k, -f.y * k), copy.getImageData(0, 0, f.w * k, f.h * k).data), had = new Set(); for (let i = 0; i < q.length; i += 40) had.add((q[i] >> 4) * 256 + (q[i + 1] >> 4) * 16 + (q[i + 2] >> 4)); return had.size; });
const optionOf = (d, id, option, value) => d.app(([a, b, c]) => { const V = window.VL, v = window.vellum, o = V.commands.get(a).options(v).find((q) => q.id === b); if (o.set) o.set(c); else return o.run(); }, [id, option, value]);

P.run('view3d', async ({ open, shot, sizes }) => {
  for (const size of Object.keys(sizes)) {
    const d = await open({ size, scale: size === 'phone' ? 2 : 1 }), id = await d.app(() => window.vellum.doc.sheets().find((s) => s.kind === 'view').id);
    await d.app((q) => { const v = window.vellum; v.board.choose(v.doc.sheet(q)); v.board.fit([v.doc.sheet(q)]); }, id);
    await d.page.waitForFunction(() => window.THREE); await wait(d, 800);
    assert.ok(await colours(d) > 12, 'the model shows');
    // a finger turns the view in use, and the table stays
    const f = await d.app((q) => { const v = window.vellum, b = v.board.el.getBoundingClientRect(), g = v.board.frame(v.doc.sheet(q)).body; return [b.left + g.x + g.w / 2, b.top + g.y + g.h / 2]; }, id), table = await d.app(() => Object.assign({}, window.vellum.board.camera()));
    await d.page.mouse.move(...f); await d.page.mouse.down(); await d.page.mouse.move(f[0] + 90, f[1] - 10, { steps: 8 });
    await shot(d, `${size}_1_turning`);
    await d.page.mouse.up();
    const turned = (await view(d)).camera;
    assert.ok(turned && Math.abs(turned.theta + 0.75) > 0.4, 'turned');
    assert.deepStrictEqual(await d.app(() => Object.assign({}, window.vellum.board.camera())), table);
    assert.strictEqual(await d.app(() => !!window.vellum.doc.canUndo()), false, 'turning is not a step of Undo');
    await run(d, 'view.reset');
    assert.ok(!(await view(d)).camera);
    if (size === 'phone') { await d.done(); continue; }

    // a new version: a view follows it, a pinned one does not
    await run(d, 'view.pin');
    assert.deepStrictEqual([(await view(d)).pinned, (await view(d)).version], [true, 0]);
    await d.app(() => { const V = window.VL, v = window.vellum, p = v.doc.project().id; v.doc.change('Accept', (tx) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900, status: 'accepted', rev: 1, batch: 'b1', author: 'test', op: { op: 'delete', id: v.model().model.parts[0].id } })); });
    const parts = () => d.app(() => { const v = window.vellum; return [v.model(v.sheet().version).model.parts.length, v.model().model.parts.length]; });
    let [here, latest] = await parts();
    assert.strictEqual(here, latest + 1, 'the pinned view still has it');
    await run(d, 'view.pin');
    [here, latest] = await parts();
    assert.strictEqual(here, latest, 'it follows the latest again');
    await run(d, 'view.back');
    assert.strictEqual((await view(d)).version, 0);
    await run(d, 'view.next');
    assert.ok([undefined, null].includes((await view(d)).version), 'at the latest it follows');

    // named angles, a cut, a second view
    await optionOf(d, 'view.angle', 'view.from', 'top'); await wait(d);
    await shot(d, `${size}_2_above`);
    await run(d, 'view.reset');
    await optionOf(d, 'section.height', 'cutat', 15); await wait(d);
    await shot(d, `${size}_3_cut`);
    assert.strictEqual((await view(d)).cut.at, 15);
    await run(d, 'view.new'); await wait(d, 700);
    assert.ok((await view(d)).id !== id && await colours(d) > 12);

    // saved as files
    for (const [kind, first] of [['dxf', '0'], ['glb', 'glTF'], ['json', '{']]) {
      const [file] = await Promise.all([d.page.waitForEvent('download'), optionOf(d, 'view.save', `view.${kind}`)]);
      assert.strictEqual(file.suggestedFilename(), `birdfeeder-v1.${kind}`);
      const body = fs.readFileSync(await file.path());
      assert.ok(body.slice(0, 4).toString().startsWith(first) && body.length > 1000, kind);
    }
    await d.app(() => window.vellum.board.fit(null)); await wait(d, 700);
    await shot(d, `${size}_4_two`);
    await d.done();
  }
});
