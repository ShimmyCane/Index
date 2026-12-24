// Sheet numbers and number stacks, drag to reorder, rescale, live copies, a picture as an underlay, type tags off the
// title, and up to ten buttons of my own in full screen. Run: node tests/smoke_stacks.js <screenshot dir>
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { fakeDatabase, device, draw, show, layout, run, SIZES, shooter, ok } = require('./page.js');

const LINE = [[0.2, 0.5], [0.7, 0.5]];
const shot = shooter(process.argv[2]);

run(async (browser) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [w, h]]) => {
    const d = await device(browser, w, h, fakeDatabase()), p = d.page;
    const ev = (f, a) => p.evaluate(f, a);
    const numbers = () => ev(() => window.vellum.state.sheets.filter((s) => s.letter && !s.rect.deleted).map((s) => s.letter));
    const use = (no) => ev((no) => { const v = window.vellum, s = v.state.sheets.find((q) => q.letter === no); v.state.active = s.id; v.fit([s]); v.draw(); }, no);
    // four sheets, renumbered A1, A1.1, A1.2 and A2
    await show(p);
    await draw(d, LINE);
    for (let i = 0; i < 3; i++) { await ev(() => window.vellum.addSheet()); await p.waitForTimeout(60); await draw(d, LINE); }
    for (const [old, no] of [['A', 'a1'], ['B', 'a 1.1'], ['C', 'A1.2'], ['D', 'A2']]) { await use(old); await ev((no) => window.vellum.renumber(no), no); }
    assert.deepStrictEqual(await numbers(), ['A1', 'A1.1', 'A1.2', 'A2']);
    await use('A2');
    await ev(() => window.vellum.renumber('A1'));
    await ev(() => window.vellum.renumber('nonsense'));
    assert.deepStrictEqual(await numbers(), ['A1', 'A1.1', 'A1.2', 'A2'], 'a taken or broken number is refused');
    // a new sheet after renumbering starts its own set, with an id of its own
    await ev(() => window.vellum.addSheet());
    const made = await ev(() => { const v = window.vellum, ids = v.state.sheets.map((s) => s.id); return [v.inUse().letter, new Set(ids).size === ids.length]; });
    assert.deepStrictEqual(made, ['B', true]);
    // the kind of drawing is a tag, not part of the title
    await use('A1');
    await ev(() => { const v = window.vellum; v.define(v.inUse(), 'section', 'picked'); });
    const tagged = await ev(() => { const s = window.vellum.inUse(); return [s.kind, s.rect.type, document.querySelector('#sheetName').textContent, document.querySelector('#define').value]; });
    assert.deepStrictEqual(tagged, ['front', 'section', 'Sheet A1', 'section']);
    ok(`${size}: sheets are renumbered, and the kind stays off the title`);
    // stacks
    const offered = await ev(() => [...document.querySelectorAll('#stackList button')].map((b) => b.textContent));
    assert.deepStrictEqual(offered, ['A stack · 4', 'A1 stack · 3', 'All sheets · 5']);
    await ev(() => window.vellum.showStack('A1'));
    await p.waitForTimeout(700);
    assert.deepStrictEqual(await ev(() => window.vellum.layers.loose().ids.map((id) => window.vellum.state.sheets.find((s) => s.id === id).letter)), ['A1', 'A1.1', 'A1.2']);
    assert.strictEqual(await p.textContent('#liftName'), 'A1 stack · 3');
    assert.deepStrictEqual(await layout(p, '#liftBar'), []);
    await shot(d, `${size}-1-a1-stack`);
    // drag the lowest sheet above the others: the order is kept, and By number puts it back
    const spot = await ev(() => { const v = window.vellum, id = v.layers.loose().ids[0], top = document.querySelector('#board').offsetTop, c = document.querySelector('#board'), found = [];
      for (let y = 0; y < c.clientHeight; y += 4) for (let x = 20; x < c.clientWidth; x += 20) { const s = v.layers.layerAt(x, y); if (s && s.id === id) found.push([x, y + top]); }
      const mid = found.filter(([x]) => Math.abs(x - c.clientWidth / 2) < 40); return (mid.length ? mid : found).pop(); });
    await p.mouse.move(...spot); await p.mouse.down(); await p.mouse.move(spot[0], 90, { steps: 8 }); await p.mouse.up();
    await p.waitForTimeout(200);
    const order = () => ev(() => window.vellum.layers.loose().ids.map((id) => window.vellum.state.sheets.find((s) => s.id === id).letter));
    assert.deepStrictEqual(await order(), ['A1.1', 'A1.2', 'A1'], 'dragged to the top');
    await p.click('#liftDone');
    await p.waitForTimeout(600);
    await ev(() => window.vellum.showStack('A1'));
    assert.deepStrictEqual(await order(), ['A1.1', 'A1.2', 'A1'], 'still so next time');
    await p.click('#liftSort');
    await p.waitForTimeout(200);
    assert.deepStrictEqual(await order(), ['A1', 'A1.1', 'A1.2']);
    await p.click('#liftDone');
    await p.waitForTimeout(600);
    // typed words ask for a stack too
    await use('A2');
    await ev(() => { const n = document.querySelector('#note'); n.value = 'show me the A stack'; n.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(600);
    assert.strictEqual(await p.textContent('#liftName'), 'A stack · 4');
    await shot(d, `${size}-2-a-stack`);
    await p.click('#liftDone');
    await p.waitForTimeout(600);
    ok(`${size}: stacks by number, dragged into a new order and put back`);
    // measure a line, type what it should be: the sheet and its elevation follow
    await use('A1.1');
    await ev(() => window.vellum.setTool('scale'));
    await draw(d, LINE);
    await p.waitForTimeout(80);
    const before = await ev(() => { const v = window.vellum, k = v.inUse().strokes[0].pts; return { len: Math.abs(k[k.length - 1][0] - k[0][0]), win: v.inUse().win.w, two: v.state.sheets.find((s) => s.letter === 'A2').win.w }; });
    const measured = await p.textContent('#scaleNow').then(() => ev(() => null));
    await p.click('#measureScale');
    assert.strictEqual(await p.textContent('#scaleMoreName'), 'Also A1, A1.2');
    const now = await p.textContent('#scaleNow');
    assert.ok(/["']/.test(now), now);
    await p.fill('#scaleTo', '60');
    await p.click('#scaleBar .go');
    const after = await ev(() => { const v = window.vellum; return { win: v.inUse().win.w, scaled: v.inUse().rect.scaled, sib: v.state.sheets.find((s) => s.letter === 'A1').rect.scaled, two: v.state.sheets.find((s) => s.letter === 'A2').win.w, note: document.querySelector('#scaledNote').textContent }; });
    assert.ok(after.scaled > 0 && after.scaled !== 100 && Math.abs(after.win / before.win - after.scaled / 100) < 0.01, JSON.stringify([before, after, measured]));
    assert.strictEqual(after.sib, after.scaled);
    assert.strictEqual(after.two, before.two, 'another elevation is left alone');
    assert.ok(/Rescaled to/.test(after.note));
    ok(`${size}: rescale from a typed length, the elevation with it`);
    // a live copy shows the original as it is drawn
    await ev(() => window.vellum.setTool('pencil'));
    await use('A1');
    await ev(() => window.vellum.liveCopy());
    const copy = await ev(() => { const v = window.vellum, c = v.inUse(), o = v.state.sheets.find((s) => s.letter === 'A1'); return [c.letter, c.rect.ref === o.id, c.strokes.length, c.name]; });
    assert.deepStrictEqual(copy, ['C', true, 0, 'live copy of A1']);
    const ink = () => ev(() => { const v = window.vellum, r = v.screenRect(v.inUse()).body, b = document.querySelector('#board'), k = b.width / b.clientWidth, a = b.getContext('2d').getImageData(r.x * k, r.y * k, r.w * k, r.h * k).data; let n = 0; for (let i = 0; i < a.length; i += 4) n += a[i] - a[i + 1] > 45 && a[i] - a[i + 2] > 45; return n; });      // reddish, a thin line's soft edge included
    await p.waitForTimeout(150);
    const one = await ink();
    assert.ok(one > 20, `the original's red line shows on the copy (${one})`);
    await ev(() => { const v = window.vellum, o = v.state.sheets.find((s) => s.letter === 'A1'), k = o.strokes[0]; o.strokes.push(Object.assign({}, k, { id: 'more', pts: k.pts.map((q) => [q[0], q[1] + o.win.h * 0.15, q[2]]) })); v.draw(); });
    await p.waitForTimeout(150);
    const two = await ink();
    assert.ok(two > one * 1.4, `and a new line on the original shows too (${size} ${one} ${two})`);
    await shot(d, `${size}-3-copy`);
    ok(`${size}: a live copy follows its original`);
    // a picture as an underlay: its own sheet, with the sheet in use laid over it
    const png = path.join(process.argv[2] || require('os').tmpdir(), `${size}-snap.png`);
    const data = await ev(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#9cc'; x.fillRect(0, 0, 400, 300); x.fillStyle = '#245'; x.fillRect(80, 60, 240, 180); return c.toDataURL('image/png').split(',')[1]; });
    fs.writeFileSync(png, Buffer.from(data, 'base64'));
    await use('A2');
    await p.click('#chestOpen'); await p.click('#insertOpen');
    const chooser = p.waitForEvent('filechooser');
    await p.click('#insertUnder');
    await (await chooser).setFiles(png);
    await p.waitForFunction(() => { const v = window.vellum, s = v.inUse(); return !!s.rect.on && !!v.state.sheets.find((q) => q.id === s.rect.on).rect.pics; });
    const under = await ev(() => { const v = window.vellum, s = v.inUse(), b = v.state.sheets.find((q) => q.id === s.rect.on); return [s.letter, b.letter, b.rect.pics.length, (s.rect.pics || []).length, s.rect.see]; });
    assert.deepStrictEqual(under, ['A2', 'D', 1, 0, true]);
    await shot(d, `${size}-4-underlay`);
    ok(`${size}: a snapshot goes under a sheet like a plan`);
    // full screen: ten buttons of my own
    const slots = () => ev(() => document.querySelectorAll('#myTools .slot').length);
    assert.strictEqual(await slots(), 0, 'none of mine on the board');
    await p.click('#maxOpen');
    await p.waitForFunction(() => document.body.classList.contains('maxed'));
    assert.strictEqual(await slots(), 6, 'my five and one empty');
    await ev(() => { window.vellum.prefs.mine = ['h2', 'hb', 'b2', 'red', 'fine', 'bold', 'marker', 'tri', 'curve', 'shield']; window.vellum.chest.refresh(); });
    assert.strictEqual(await p.$$eval('#myTools [data-own]', (l) => l.length), 10);
    assert.deepStrictEqual(await layout(p, '#myTools'), []);
    await p.keyboard.press('0');
    assert.strictEqual(await ev(() => window.vellum.shield.isDown()), true, 'the 0 key is the tenth: the shield goes down');
    await p.keyboard.press('0');
    assert.strictEqual(await ev(() => window.vellum.shield.isDown()), false);
    await p.keyboard.press('2');
    assert.strictEqual(await ev(() => window.vellum.tool()), 'hb');
    await shot(d, `${size}-5-full`);
    await p.click('#maxClose');
    await p.waitForFunction(() => !document.body.classList.contains('maxed'));
    assert.strictEqual(await slots(), 0);
    ok(`${size}: ten of my own tools in full screen, none on the board`);
    assert.deepStrictEqual(d.errors, []);
    await d.context.close();
  }));
});
