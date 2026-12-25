// Talking while drawing, and the round trip with an AI, through the buttons on the screen.
// Run: node tests/smoke_talk_ai.js [screenshot dir]
'use strict';
const assert = require('assert');
const { run } = require('./page.js');
// A stand-in microphone and listener: window.hear('words') is a sentence as the browser would give it.
function ears() {
  let ear = null;
  window.SpeechRecognition = class { start() { ear = this; } stop() { ear = null; if (this.onend) this.onend(); } };
  window.hear = (text) => ear.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });
  window.stopped = 0;
  navigator.mediaDevices.getUserMedia = async () => ({ active: true, getTracks: () => [{ stop() { window.stopped++; } }] });
  window.MediaRecorder = class {
    static isTypeSupported() { return true; }
    constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['sound'], { type: 'audio/webm' }) }); this.onstop(); }
  };
}
run('talk_ai', async ({ open, shot }) => {
  for (const size of ['pc', 'ipad']) {
    const d = await open({ size });
    await d.app(ears);
    const id = await d.app(() => {
      const a = window.vellum, s = a.doc.change('t', (tx) => tx.put('sheets', window.VL.sheets.make({ id: 's-new', number: 'D', x: 1400, y: 0, z: 9 })));
      a.session.set({ sheet: s.id, tool: 'pencil' }); a.board.fit([s]);
      return s.id;
    });
    await d.page.waitForTimeout(700);
    await d.page.click('#tools [data-command="talk"], #tools [aria-label="Talk"]');
    await d.page.waitForFunction(() => window.vellum.session.get().mode === 'talking');
    await d.draw(id, [[-8, 0], [8, 0]]);
    await d.app(() => window.hear('This is a plan with a long shelf'));
    await d.app(() => window.hear('This is a plan.'));
    await d.page.click('#tools [data-command="talk"], #tools [aria-label*="Talk"]');
    await d.page.waitForFunction(() => window.vellum.doc.all('media').some((m) => m.kind === 'recording' && m.ms >= 0));
    const said = await d.app((q) => { const a = window.vellum; return { kind: a.doc.sheet(q).kind, name: a.doc.sheet(q).name, words: a.doc.all('words').map((w) => [w.text, w.items.length]), line: a.doc.items(q).length, off: window.stopped }; }, id);
    assert.deepStrictEqual([said.kind, said.name, said.line], ['plan', 'Plan', 1], 'it said what the sheet is');
    assert.deepStrictEqual(said.words.map((w) => w[1]), [1, 1], 'each sentence is kept with the line');
    assert.ok(said.off >= 1, 'the microphone is let go');

    // the panels
    await d.app(() => window.vellum.session.set({ panel: 'talk' }));
    await d.page.waitForSelector('#panel .said li');
    await d.page.fill('#say', 'The shelf is oak');
    await d.page.click('#panel >> text=Add these words');
    await d.page.waitForFunction(() => document.querySelectorAll('#panel .said li').length === 3);
    await shot(d, `${size}_words`);
    await d.app(() => window.vellum.session.set({ panel: 'ai' }));
    await d.app(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
    await d.page.click('#panel >> text=Copy for AI');
    const sent = await d.page.waitForFunction(() => window.copied).then((h) => h.jsonValue());
    const pack = JSON.parse(sent.slice(sent.indexOf('\n\n') + 2));
    const sheet = pack.sheets.find((s) => s.sheet === 'D');
    assert.strictEqual(sheet.strokes[0].shape, 'line');
    assert.strictEqual(sheet.said.length, 3);
    const stroke = sheet.strokes[0].stroke, box = (q, c) => ({ op: 'add', id: q, shape: 'box', name: 'shelf', color: 'wood', center: c, size: [16, 6, 1], sheet: 'D', strokes: [stroke] });
    await d.page.fill('#panel textarea', 'nothing to see');
    await d.page.click('#panel >> text=Show the proposals');
    assert.strictEqual(await d.app(() => window.vellum.doc.all('ops').filter((e) => e.status === 'proposed').length), 0, 'a bad reply adds nothing');
    await d.page.fill('#panel textarea', '```json\n' + JSON.stringify({ reply: 'Two shelves.', operations: [box('shelf-a', [0, 0, 30]), box('shelf-b', [0, 0, 40])] }) + '\n```');
    await d.page.click('#panel >> text=Show the proposals');
    await d.page.waitForSelector('#panel .proposals li');
    await shot(d, `${size}_proposals`);
    await d.page.locator('#panel .proposals [aria-label="Accept"]').first().click();
    await d.page.waitForFunction(() => document.querySelectorAll('#panel .proposals li').length === 1);
    await d.page.locator('#panel .proposals [aria-label="Turn down"]').first().click();
    const after = await d.app(() => { const a = window.vellum; return { parts: a.model().model.parts.map((p) => p.id).filter((q) => /shelf/.test(q)), faded: a.doc.all('items').filter((i) => i.built).length }; });
    assert.deepStrictEqual(after, { parts: ['shelf-a'], faded: 1 });
    await d.app(() => { window.vellum.doc.undo(); window.vellum.doc.undo(); });
    assert.strictEqual(await d.app(() => window.vellum.doc.all('ops').filter((e) => e.status === 'proposed').length), 2, 'Undo takes both answers back');
    await d.done();
  }
});
