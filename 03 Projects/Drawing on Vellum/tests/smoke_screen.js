// The screen at three sizes: nothing scrolls sideways, no control lies on another or is too small, every icon is drawn,
// one panel at a time. Run: NODE_PATH=$(npm root -g) node tests/smoke_screen.js [folder for pictures]
const assert = require('assert');
const { run } = require('./page.js');

// What is wrong with the controls that can be seen now: too small, one on another, or under something else.
const faults = () => {
  const list = [...document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]')], seen = [], out = [];
  const name = (el) => `${el.dataset.command || el.getAttribute('aria-label') || el.id || el.textContent.trim().slice(0, 30)} (${el.closest('[id]') ? el.closest('[id]').id : ''})`;
  // the part of it that its scrolling parents let show
  const part = (el) => {
    let { left, top, right, bottom } = el.getBoundingClientRect();
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowY === 'visible' && s.overflowX === 'visible') continue;
      const q = p.getBoundingClientRect();
      left = Math.max(left, q.left); top = Math.max(top, q.top); right = Math.min(right, q.right); bottom = Math.min(bottom, q.bottom);
    }
    return { left, top, right, bottom };
  };
  const modal = document.querySelector('dialog[open], [aria-modal="true"]');
  for (const el of list) {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || (modal && !modal.contains(el))) continue;
    const r = el.getBoundingClientRect(), v = part(el);
    if (r.width < 2 || r.height < 2 || v.right - v.left < r.width / 2 || v.bottom - v.top < r.height / 2) continue;
    if (v.left < -1 || v.right > innerWidth + 1 || v.top < -1 || v.bottom > innerHeight + 1) out.push(`${name(el)} is off the page`);
    const hold = el.matches('input[type="checkbox"], input[type="color"], input[type="range"]') && el.closest('label') ? el.closest('label').getBoundingClientRect() : r;
    if (hold.width < 43.5 || hold.height < 43.5) out.push(`${name(el)} is ${Math.round(hold.width)} x ${Math.round(hold.height)}`);
    const top = document.elementFromPoint((v.left + v.right) / 2, (v.top + v.bottom) / 2);
    if (!top || !(el.contains(top) || top.contains(el))) out.push(`${name(el)} is under ${top ? `${top.tagName}.${top.getAttribute('class')}#${top.id}` : 'nothing'}`);
    seen.push([el, v]);
  }
  for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
    const [a, p] = seen[i], [b, q] = seen[j];
    if (a.contains(b) || b.contains(a)) continue;
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) out.push(`${name(a)} lies on ${name(b)}`);
  }
  const page = document.scrollingElement;
  if (page.scrollWidth > innerWidth) out.push(`the page is ${page.scrollWidth} wide`);
  for (const el of document.querySelectorAll('#panel, #panel *, #over *')) if (getComputedStyle(el).overflowY === 'auto' && el.scrollWidth > el.clientWidth + 1) out.push(`${el.className || el.id} scrolls sideways`);
  return [...new Set(out)];
};

run('screen', async ({ open, shot, sizes }) => {
  const wrong = [];
  for (const size of Object.keys(sizes)) {
    const d = await open({ size }), phone = size === 'phone';
    const look = async (what) => {
      await d.page.waitForTimeout(350);
      await shot(d, `${size}_${what}`);
      for (const f of await d.app(faults)) wrong.push(`${size}, ${what}: ${f}`);
    };
    await look('table');
    const panels = await d.app(() => VL.commands.features().filter((f) => f.panel).map((f) => f.id));
    assert(panels.includes('sheet') && panels.includes('settings'));
    for (const id of panels) {
      await d.app((p) => vellum.ui.open(p), id);
      await look(`panel_${id}`);
      assert.strictEqual(await d.page.locator('#panel:not([hidden])').count(), 1, `${id} is the one panel`);
      assert.strictEqual(await d.app(() => vellum.session.get().panel), id);
    }
    // every group in the settings opened: still nothing out of place
    await d.app(() => vellum.ui.open('settings'));
    await d.page.waitForTimeout(100);
    await d.app(() => { document.querySelectorAll('#panel [aria-expanded="false"]').forEach((b) => b.click()); });
    await look('settings_open');
    await d.app(() => vellum.ui.open(null));
    await d.page.waitForTimeout(100);
    assert.strictEqual(await d.page.locator('#panel:not([hidden])').count(), 0, 'closed');

    if (!phone) {
      await d.app(() => vellum.run('app.tools'));
      await look('chest');
      await d.page.keyboard.press('Escape');
      // every tool in hand: its choices fit on the bar
      for (const t of await d.app(() => VL.commands.tools().map((q) => q.id))) { await d.app((q) => vellum.session.set({ tool: q }), t); await look(`tool_${t}`); }
    } else {
      const shown = await d.app(() => [...document.querySelectorAll('#tools [data-command]')].map((b) => b.dataset.command));
      assert(shown.length && !shown.some((c) => c.startsWith('tool:')), 'no drawing tools on a phone');
      const at = () => d.app(() => vellum.sheet().id), first = await at();
      await d.page.click('#tools [data-command="sheet.next"]');
      assert.notStrictEqual(await at(), first, 'the next sheet');
      await d.app(() => vellum.run('app.sheets'));
      await look('sheets');
    }
    assert.deepStrictEqual(await d.app(() => [...VL.commands.list(), ...VL.commands.tools(), ...VL.commands.features().filter((f) => f.panel).map((f) => Object.assign({ id: f.id }, f.panel))]
      .filter((c) => !VL.icons.has(c.icon)).map((c) => c.id).concat(VL.icons.missing())), [], 'an icon is not drawn');
    // errors stay out of sight until they are asked for
    const foot = () => d.app(() => [...document.querySelectorAll('body *')].some((el) => el.checkVisibility() && !el.children.length && /it went wrong/.test(el.textContent) && !el.closest('#over')));
    await d.app(() => { vellum.ui.open(null); const w = console.warn; console.warn = () => {}; vellum.fail(new Error('it went wrong')); console.warn = w; });
    await d.page.waitForTimeout(100);
    assert.strictEqual(await foot(), false, 'not forced on anyone');
    await d.app(() => vellum.ui.open('settings'));
    await d.page.waitForTimeout(100);
    const group = d.page.locator('#panel').getByRole('button', { name: /If something is wrong/ });
    if (await group.getAttribute('aria-expanded') === 'false') await group.click();
    await d.page.locator('#panel').getByRole('button', { name: 'Show errors' }).click();
    await d.page.waitForTimeout(200);
    assert.strictEqual(await foot(), true, 'shown when asked for');
    await look('errors');
    // names for everything that can be pressed
    assert.deepStrictEqual(await d.app(() => [...document.querySelectorAll('button')].filter((b) => !b.textContent.trim() && !b.getAttribute('aria-label')).map((b) => b.outerHTML.slice(0, 90))), []);
    // starting over asks first, then this device is as new
    await d.app(() => { vellum.doc.change('t', (tx) => tx.patch('sheets', vellum.sheet().id, { name: 'Changed' })); vellum.ui.keep('table', 'maple'); vellum.ui.open('settings'); });
    await d.page.waitForTimeout(300);
    await d.page.locator('#panel').getByRole('button', { name: 'Start over on this device' }).click();
    await d.page.waitForTimeout(200);
    await shot(d, `${size}_startover`);
    await Promise.all([d.page.waitForEvent('load'), d.page.locator('dialog, [role="alertdialog"], [role="dialog"]').last().locator('button').last().click()]);
    await d.ready();
    assert.deepStrictEqual(await d.app(() => [vellum.ui.pref('table'), vellum.doc.sheets().some((s) => s.name === 'Changed')]), ['sage', false]);
    await d.done();
  }
  assert.deepStrictEqual(wrong, []);
});
