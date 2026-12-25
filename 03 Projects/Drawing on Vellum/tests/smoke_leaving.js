// Work that is under way when the page closes or another project opens is kept.
// Run: node tests/smoke_leaving.js
'use strict';
const assert = require('assert');
const { run } = require('./page.js');
function mic() {
  delete window.SpeechRecognition; window.webkitSpeechRecognition = undefined;
  navigator.mediaDevices.getUserMedia = async () => ({ active: true, getTracks: () => [{ stop() {} }] });
  window.MediaRecorder = class {
    static isTypeSupported() { return true; }
    constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; }
    start() { this.state = 'recording'; this.t = setInterval(() => this.say(), 100); }
    say() { this.ondataavailable({ data: new Blob(['sound'], { type: 'audio/webm' }) }); }
    stop() { clearInterval(this.t); this.state = 'inactive'; this.say(); this.onstop(); }
  };
}
const ready = (d) => d.page.waitForFunction(() => window.vellum && window.vellum.doc.project() && window.vellum.board);
run('leaving', async ({ open }) => {
  const d = await open();
  const first = await d.app(async () => { const p = await window.vellum.data.newProject('First'); return p.id; });
  const sheet = await d.app(() => { const a = window.vellum, s = a.doc.sheets()[0]; a.session.set({ sheet: s.id, tool: 'pencil' }); a.board.fit([s]); return s.id; });
  const talk = async () => { await d.app(mic); await d.app(() => window.vellum.run('talk')); await d.page.waitForTimeout(500); };
  const sounds = () => d.app(async () => { const a = window.vellum, out = []; for (const m of a.doc.all('media')) out.push([m.project, m.ms, ((await a.data.media.get(m.id)) || {}).size]); return out; });

  // another project opens while recording and drawing
  await talk();
  const c = await d.app((q) => { const a = window.vellum, s = a.doc.sheet(q), w = s.window; return a.board.toScreen(s, w.u0 + w.w / 2, w.v0 + w.h / 2); }, sheet);
  const b = await d.page.locator('#board').boundingBox(), x = b.x + c[0], y = b.y + c[1];
  await d.page.mouse.move(x, y); await d.page.mouse.down(); await d.page.mouse.move(x + 40, y + 20, { steps: 4 });
  const other = await d.app(async () => (await window.vellum.data.newProject('Second')).id);
  await d.page.mouse.move(x + 90, y + 20, { steps: 4 }); await d.page.mouse.up();
  assert.strictEqual(await d.app(() => window.vellum.doc.all('items').length), 0, 'nothing of it is in the other project');
  assert.strictEqual(await d.app(() => window.vellum.doc.all('media').length), 0);
  await d.page.waitForTimeout(700);
  await d.app((q) => window.vellum.data.openProject(q), first);
  assert.strictEqual(await d.app((q) => window.vellum.doc.items(q).length, sheet), 1, 'the line stays where it was drawn');
  let had = await sounds();
  assert.strictEqual(had.length, 1);
  assert.ok(had[0][0] === first && had[0][1] > 0 && had[0][2] > 20, `the recording too: ${had}`);
  assert.notStrictEqual(other, first);

  // the page closes while recording
  await talk();
  await d.page.waitForTimeout(500);
  await d.page.reload(); await ready(d);
  had = await sounds();
  assert.strictEqual(had.length, 2, 'the second recording has its record');
  assert.ok(had.every((m) => m[2] > 0), 'and sound');

  // the page closes while much is on its way to the device
  for (const wait of [352, 380, 450]) {
    const n = await d.app((q) => {
      const a = window.vellum, tag = Date.now();
      a.doc.change('Many', (tx) => { for (let i = 0; i < 900; i++) tx.put('items', { id: `n-${tag}-${i}`, sheet: q, kind: 'ink', pen: 'hb', pts: Array.from({ length: 40 }, (_, k) => [k, i / 9, 0.5]) }); });
      return a.doc.items(q).length;
    }, sheet);
    await d.page.waitForTimeout(wait);
    await d.page.reload(); await ready(d);
    assert.strictEqual(await d.app((q) => window.vellum.doc.items(q).length, sheet), n, `closed after ${wait} ms`);
  }
  await d.done();
});
