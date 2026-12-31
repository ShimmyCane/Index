const { start, assert } = require('./harness');
(async () => {
  const t = await start(), p = t.page;
  await t.open('report');
  await p.keyboard.press('b'); await p.click('#gear');
  await p.fill('#noteText', 'Box corners are hard to grab'); await p.click('#noteSave');
  await p.reload(); await p.waitForSelector('body[data-ready]'); await p.click('#gear');
  const text = await p.textContent('#noteList');
  assert.match(text, /page 1, Box.*Box corners are hard to grab/);
  await p.click('#noteList button'); assert.strictEqual((await p.textContent('#noteList')).trim(), '');
  await p.selectOption('#noteFilter', 'all'); assert.match(await p.textContent('#noteList'), /Reopen/);
  await t.done(); console.log('notes: ok');
})().catch((e) => { console.error(e); process.exit(1); });
