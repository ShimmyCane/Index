/* Drawing on Vellum: working with an AI. Copy the drawings out, paste the reply in, and decide on each proposal. Signed
   in, the drawings can also go to the database, where a Claude session reads them. Nothing is accepted but by a person. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  let reply = '', box = null;                        // the last reply; the paste box
  const project = (app) => ({ sheets: app.doc.sheets(), items: app.doc.items, words: app.doc.all('words'), model: app.model().model, name: (app.doc.project() || {}).name });
  const proposed = (app) => app.doc.all('ops').filter((e) => e.status === 'proposed').sort((a, b) => a.seq - b.seq);
  const names = (list) => list.map((s) => s.number || s.name).join(', ');

  async function copy(app) {
    const ready = V.package.ready(project(app));
    if (!ready.length) { app.toast('Draw or say something on a sheet first.'); return; }
    const text = `${V.ASK}\n\n${JSON.stringify(V.package.whole(project(app)))}`;
    try { await root.navigator.clipboard.writeText(text); app.toast(`Copied ${names(ready)}. Paste it to Claude, then paste the reply here.`); } catch (e) {
      const t = app.ui.el('textarea', { rows: 10, readonly: '', 'aria-label': 'Text for the AI' });
      t.value = text;
      app.ui.dialog({ title: 'Copy this', make: (el) => { el.append(t); setTimeout(() => t.select()); } });
    }
  }
  function apply(app, text) {
    const r = V.package.readReply(app.model().model, text), sheets = app.doc.sheets().filter((s) => !s.archived), batch = V.uid('b');
    let seq = app.doc.all('ops').reduce((m, e) => Math.max(m, e.seq), 0);
    const from = (op) => sheets.find((s) => op.sheet && s.number === op.sheet) || app.doc.sheet((app.doc.item((op.strokes || [])[0]) || {}).sheet) || app.sheet();
    app.doc.change('Proposals from the AI', (tx) => {
      for (const op of r.ops) tx.put('ops', { id: V.uid('e'), seq: ++seq, status: 'proposed', batch, author: 'ai', sheet: (from(op) || {}).id, op });
    });
    reply = [r.reply, r.refused.length ? `Could not build ${r.refused.join('; ')}.` : ''].filter(Boolean).join(' ');
    app.toast(`${r.ops.length} proposal${r.ops.length === 1 ? '' : 's'}${r.refused.length ? `, ${r.refused.length} refused: ${r.refused[0]}` : ''}.`);
    app.ui.refresh();
  }
  // Saves entries that changed, and fades the lines an accepted part was built from.
  function settle(app, name, next, built) {
    app.doc.change(name, (tx) => {
      for (const e of next) {
        const was = app.doc.get('ops', e.id);
        if (was.status === e.status && was.rev === e.rev) continue;
        tx.patch('ops', e.id, { status: e.status, rev: e.rev === undefined ? null : e.rev });
        if (built !== null) for (const id of e.op.strokes || []) if (app.doc.item(id)) tx.patch('items', id, { built: built || null });
      }
    });
  }
  function accept(app, ids) {
    const list = ids || proposed(app).map((e) => e.id), a = V.accept(app.doc.all('ops'), list), why = Object.values(a.refused);
    settle(app, 'Accept', a.entries, true);
    if (why.length) app.toast(`Not accepted: ${why.join('; ')}`);
  }
  function reject(app, ids) {
    const list = new Set(ids || proposed(app).map((e) => e.id));
    settle(app, 'Turn down', app.doc.all('ops').filter((e) => list.has(e.id)).map((e) => Object.assign({}, e, { status: 'rejected' })), null);
  }

  // The last accept, taken back: its parts are proposals again and their lines show as before. Works after a reload too.
  const canBack = (app) => V.revision(app.doc.all('ops')) > 0;
  function back(app) {
    const was = app.doc.all('ops'), next = V.undo(was);
    settle(app, 'Take back the last accept', next.filter((e) => app.doc.get('ops', e.id).status !== e.status), false);
  }
  // Back to the drawing: the proposal goes, and its sheet comes up with a box to say what should differ.
  function refine(app, e) {
    reject(app, [e.id]);
    if (e.sheet && app.doc.sheet(e.sheet)) V.sheetWork.go(app, e.sheet);
    app.session.set({ panel: 'talk' });
    app.toast('Draw or say what should be different, then copy for the AI again.');
  }
  // Every version of the model, newest first: what it changed, and a view that stays on it.
  function versions(app) {
    const h = app.ui.el, by = new Map();
    for (const e of app.doc.all('ops')) if (e.status === 'accepted' && e.rev > 0) by.set(e.rev, (by.get(e.rev) || []).concat(e));
    const pin = (rev) => V.sheetWork.add(app, 'New 3-D view', { kind: 'view', name: `Version ${rev}`, version: rev, pinned: true });
    return [...by].sort((a, b) => b[0] - a[0]).map(([rev, list]) => h('div', { class: 'past' }, h('b', null, `Version ${rev}`),
      h('p', { class: 'soft' }, list.slice(0, 4).map((e) => V.describe(e.op)).join('; ') + (list.length > 4 ? `; and ${list.length - 4} more` : '')),
      h('button', { type: 'button', class: 'btn', onclick: () => pin(rev) }, app.ui.icon('view'), 'Show in a new 3-D view')));
  }

  // What each sheet says goes with it to the database, marked "sent", for a Claude session to read.
  async function send(app) {
    const p = project(app), ready = V.package.ready(p);
    if (!ready.length) { app.toast('Draw or say something on a sheet first.'); return; }
    const mark = (tx) => { for (const s of ready) tx.patch('sheets', s.id, { status: 'sent', reply: null, package: V.package.sheet(p, s) }); };
    app.doc.change('Send to the database', mark, { undo: false });
    await app.data.syncNow();
    app.toast(`Sent ${names(ready)}. Ask Claude to “build my Vellum sheets”, then press Refresh.`);
  }
  async function refresh(app) {
    await app.data.syncNow();
    const n = proposed(app).length;
    app.toast(n ? `${n} proposal${n === 1 ? '' : 's'} to look at.` : 'Nothing new.');
  }
  const signed = (app) => app.data.signedIn(), waiting = (app) => proposed(app).length > 0;
  const commands = [
    ['copy', 'Copy for AI', 'copy', 'Copies every sheet with something on it, in words and inches, ready to paste into any AI chat.', copy],
    ['paste', 'Paste the reply', 'paste', 'Takes the AI’s reply. Its parts show as proposals until you accept them.', 
      (app) => { app.session.set({ panel: 'ai' }); if (box) box.focus(); }],
    ['send', 'Send to the database', 'send', 'Puts your sheets where a Claude session can read them. You need to be signed in.', send, signed],
    ['refresh', 'Refresh', 'refresh', 'Looks for new proposals and for work done on another device.', refresh, signed],
    ['accept', 'Accept all', 'accept', 'Adds every proposal to the model, as one new version. The lines they came from fade.', accept, waiting],
    ['back', 'Take back the last accept', 'undo', 'The parts you accepted last become proposals again. Works after a reload too.', back, canBack],
    ['reject', 'Turn down all', 'reject', 'Takes every proposal away. The model stays as it is.', reject, waiting],
  ];
  for (const [id, name, icon, help, run, when] of commands) V.command({ id: `ai.${id}`, name, icon, group: 'ai', help, when, run: (app) => run(app) });

  function panel(app, el) {
    const h = app.ui.el, wide = (onclick, ...kids) => h('button', { type: 'button', class: 'wide', onclick }, ...kids);
    const press = (id) => { const c = V.commands.get(`ai.${id}`); return wide(() => app.run(c.id), app.ui.icon(c.icon), c.name); };
    const paste = () => {
      if (!box.value.trim()) return;
      try { apply(app, box.value); box.value = ''; } catch (err) { app.toast(err.message); }
    };
    box = h('textarea', { rows: 4, 'aria-label': 'The reply from the AI', placeholder: 'Paste the whole reply here' });
    const use = wide(paste, 'Show the proposals');
    const said = h('p', { class: 'reply' }), list = h('ul', { class: 'proposals' });
    const all = h('div', { class: 'pair' }, press('accept'), press('reject')), cloud = h('div', null, press('send'), press('refresh')), undo = press('back'), past = h('div');
    el.append(h('h3', null, '1. Copy the drawings'), press('copy'));
    el.append(h('h3', null, '2. Paste the reply'), box, use);
    el.append(h('h3', null, '3. Look and decide'), said, all, list, undo, past, cloud);
    const small = (name, icon, onclick) => h('button', { type: 'button', class: 'small', 'aria-label': name, onclick }, app.ui.icon(icon));
    const row = (e, problems) => h('li', null, h('span', null, V.describe(e.op) + (problems[e.id] ? ` (${problems[e.id]})` : '')),
      small('Refine: say what should differ', 'pencil', () => refine(app, e)),
      small('Accept', 'accept', () => accept(app, [e.id])), small('Turn down', 'reject', () => reject(app, [e.id])));
    const old = app.ui.live(past, () => app.doc.all('ops').map((e) => [e.id, e.status, e.rev]), () => {
      const list = versions(app);
      return list.length ? app.ui.group({ id: 'ai.versions', name: 'Versions', now: String(list.length), kids: list }) : [];
    });
    return function refresh() {
      const open = proposed(app), s = app.sheet(), problems = app.model().problems;
      said.textContent = (s && s.reply) || reply || (open.length ? '' : 'No proposals yet. They show in the 3-D view and on the sheets first.');
      list.replaceChildren(...open.map((e) => row(e, problems)));
      all.hidden = !open.length;
      cloud.hidden = !signed(app);
      undo.hidden = !canBack(app);
      old();
    };
  }
  V.feature({ id: 'ai', start: (app) => app.doc.on('open', () => { reply = ''; }),
    panel: { icon: 'ai', name: 'Build with AI', short: 'AI', order: 40, make: panel, count: (app) => proposed(app).length } });
})(window);
