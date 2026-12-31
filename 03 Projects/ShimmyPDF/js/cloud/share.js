/* ShimmyPDF share links. A link holds a copy of the file (SP.io.build({forSharing:true}), in parts) plus, for a live
   link, the batches of the op log made since. "#share=<token>" only looks; "#edit=<token>" marks up live. The token is
   after the #, so it is never sent to the host of the page. Everyone pushes their new batches and pulls the others'
   every few seconds; the server's order wins (SP.store.merge). Batches waiting while offline are sent later.        */
(function () {
  'use strict';
  const UI = SP.ui, h = UI.h, V = SP.viewer;
  const PART = 39000000, MOST = 200 * 1024 * 1024, PUSH_COUNT = 50, PUSH_CHARS = 600000, BATCH_BYTES = 524288;
  const LINK = /[#&](share|edit)=([\w-]{40,80})(&|$)/;
  const WHY = { size: 'it is too large for a live link', full: 'this link has taken all the changes it can; make a new one', forbidden: 'only the owner can change pages', shape: 'the server did not understand it' };

  const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const tokenIn = (hash) => { const m = LINK.exec(hash || ''); return m ? { kind: m[1], token: m[2] } : null; };
  const linkTo = (t, mode) => { const u = new URL(location.href); u.search = ''; u.hash = `${mode === 'edit' ? 'edit' : 'share'}=${t}`; return u.href; };

  const share = SP.share = { every: 2500, tokenIn, linkTo };
  // The link this window follows: { token, docId, mode, visitor, shareId, cursor, sources, stopped, state }
  let live = null, timer = null, running = null, opening = null;
  let locked = null;                                  // docId that may not be changed

  const here = (s) => s === live && !s.stopped && SP.doc && SP.doc.id === s.docId;
  const waiting = () => SP.store.log().filter((b) => !b.synced && !b.base);
  const canSend = (s) => s.mode === 'edit' && locked !== s.docId;

  // ---------- read only ----------
  const isLocked = () => !!(locked && SP.doc && SP.doc.id === locked);
  let told = 0;
  const refuse = () => {
    if (Date.now() - told > 3000) { told = Date.now(); UI.toast(live && live.mode === 'edit' && !live.stopped ? 'Enter your name in ⚙️ to mark up.' : 'This is a view-only copy.'); }
    return null;
  };
  for (const name of ['tx', 'undo', 'redo']) {
    const own = SP.store[name];
    SP.store[name] = function (...args) { return isLocked() ? refuse() : own.apply(SP.store, args); };
  }
  function lock(docId) {
    locked = docId;
    document.body.classList.toggle('spdf-readonly', isLocked());
    if (isLocked()) { UI.use('pan'); SP.selection.set([]); } else if (V.tool() && V.tool().pan) UI.use('select');
  }
  SP.on('tool', (t) => { if (isLocked() && t && !t.pan) queueMicrotask(() => { if (isLocked()) UI.use('pan'); }); });

  // ---------- the chip in the top bar ----------
  let chip = null;
  function show(state) {
    if (live && state !== undefined) live.state = state;
    if (!chip) return;
    chip.hidden = !live;
    if (!live) return;
    const n = live.stopped || live.mode !== 'edit' ? 0 : waiting().length;
    chip.textContent = live.stopped ? 'Link stopped' : live.mode !== 'edit' ? 'View only'
      : live.state === 'offline' ? `Live: offline, ${n} waiting` : locked === live.docId ? 'Live: looking only' : n ? `Live: sending ${n}` : 'Live: up to date';
    chip.dataset.state = live.stopped ? 'stopped' : live.mode !== 'edit' ? 'view' : live.state || 'live';
  }

  // ---------- syncing ----------
  function stop() { clearTimeout(timer); timer = null; if (live) live.stopped = true; }
  function gone(s) {
    s.stopped = true; clearTimeout(timer);
    if (s.visitor) lock(s.docId); else SP.kv.set('live:' + s.docId, null).catch(SP.err);
    SP.kv.set('pending:' + s.token, null).catch(SP.err);
    UI.toast('This link has been stopped. Nothing more is sent or received.');
    show();
  }
  const schedule = (ms) => { clearTimeout(timer); if (live && !live.stopped) timer = setTimeout(() => share.sync().catch(SP.err), ms); };
  const pendingSoon = (s) => { if (s.visitor && s.mode === 'edit') SP.kv.set('pending:' + s.token, waiting()).catch(SP.err); };

  function warnSources(s, batches) {
    if (s.warned) return;
    const missing = batches.some((b) => b.changes.some((c) => c.v && ((c.k.startsWith('page:') && c.v.src && !s.sources.has(c.v.src)) || (c.v.type === 'snip' && c.v.data && c.v.data.src && !s.sources.has(c.v.data.src)))));
    if (missing) { s.warned = true; SP.err('Pages added from another PDF after the link was made do not reach the other people. Make a new link to send them.'); }
  }

  /* The copy behind a link numbers its pages afresh (page i of the shared file is "main", i) and holds snips as pixels.
     Changes travel in the copy's numbering, which is what visitors have. Only the owner translates, with the map made
     when the link was made. Each side keeps the picture (vector or pixels) it already has for a markup.           */
  const PICTURE = ['src', 'index', 'rect', 'rot', 'masks', 'png'];
  const copyOf = (x) => JSON.parse(JSON.stringify(x));
  function renumber(batch, map, out, unknown) {
    if (!map) return batch;
    batch.changes.forEach((c) => [c.v, c.prev].forEach((v) => {
      if (!v) return;
      const page = c.k.startsWith('page:'), spot = page ? v : c.k.startsWith('mk:') ? v.data : null;
      if (!spot || !spot.src) return;
      const m = map.find((e) => (out ? spot.src === e.src && spot.index === e.index : spot.src === 'main' && spot.index === e.at));
      if (!m) { if (unknown) unknown(); return; }
      const turn = page ? 'rotate' : 'rot';
      spot.src = out ? 'main' : m.src;
      spot.index = out ? m.at : m.index;
      spot[turn] = ((((spot[turn] || 0) + (out ? -m.rot : m.rot)) % 360) + 360) % 360;
    }));
    return batch;
  }
  // What goes out. Pixels that did not change are left behind: the others have them already.
  function outgoing(s, own) {
    const b = copyOf(own);
    delete b.synced;
    b.changes.forEach((c) => {
      if (c.v && c.prev && c.v.data && c.prev.data && c.v.data.png && c.v.data.png === c.prev.data.png) { delete c.v.data.png; delete c.prev.data.png; }
    });
    // A page (or a snip of one) that the copy behind the link does not have.
    return renumber(b, s.map, true, () => {
      if (!s.warned) { s.warned = true; SP.err('A page or snip that is not in the shared copy was changed; others will not see it correctly. Make a new link.'); }
    });
  }
  // What comes in: my own batches as I wrote them; others in my numbering and with my pictures.
  function incoming(s, batches) {
    const mine = new Map(SP.store.log().map((b) => [b.id, b])), now = new Map();
    return batches.map((wire) => {
      const own = mine.get(wire.id);
      const b = own ? Object.assign({}, own) : renumber(copyOf(wire), s.map, false);
      b.changes.forEach((c) => {
        if (!own && c.k.startsWith('mk:')) {
          const held = (now.has(c.k) ? now.get(c.k) : SP.store.get(c.k)) || null;
          if (held && held.data && (held.data.png || held.data.src)) {
            [c.v, c.prev].forEach((v) => {
              if (!v || !v.data) return;
              PICTURE.forEach((f) => { delete v.data[f]; if (held.data[f] !== undefined) v.data[f] = held.data[f]; });
            });
          }
        }
        if (c.v) now.set(c.k, c.v);
      });
      return b;
    });
  }

  async function push(s) {
    const queue = waiting();
    while (queue.length && here(s) && canSend(s)) {
      const group = [], lost = [];
      let size = 0;
      while (queue.length && group.length < PUSH_COUNT) {
        const b = outgoing(s, queue[0]);
        const text = JSON.stringify(b);
        if (new Blob([text]).size > BATCH_BYTES) { queue.shift(); lost.push({ id: b.id, error: 'size' }); continue; }
        if (group.length && size + text.length > PUSH_CHARS) break;
        size += text.length; group.push(b); queue.shift();
      }
      let got = { ok: true, accepted: [], rejected: [] };
      if (group.length) got = await SP.cloud.rpc('spdf_push', { p_token: s.token, p_batches: group });
      if (!here(s)) return;
      if (!got.ok) {
        if (got.error === 'gone') gone(s);
        else if (got.error === 'view') { s.mode = 'view'; lock(s.docId); }
        else if (got.error !== 'rate') SP.err('A change could not be sent: ' + (WHY[got.error] || got.error));
        return got.error;
      }
      const bad = lost.concat(got.rejected || []);
      SP.store.markSynced((got.accepted || []).concat(bad.map((r) => r.id)));
      if (bad.length) SP.err(`A change stayed on this device only, because ${WHY[bad[0].error] || bad[0].error}.`);
    }
  }
  async function pull(s) {
    const got = [];
    let cursor = s.cursor;
    for (;;) {
      const r = await SP.cloud.rpc('spdf_pull', { p_token: s.token, p_after: cursor });
      if (!here(s)) return;
      if (!r.ok) { if (r.error === 'gone') gone(s); return; }
      (r.ops || []).forEach((o) => { got.push(o.batch); cursor = o.seq; });
      if (!r.more || !(r.ops || []).length) break;
    }
    // All pages first, then one merge, so the order is the server's.
    if (got.length) {
      const mineNow = incoming(s, got);
      SP.store.merge(mineNow);
      SP.store.markSynced(mineNow.map((b) => b.id));
      warnSources(s, mineNow);
    }
    s.cursor = cursor;
  }
  async function round() {
    const s = live;
    if (!s || !here(s)) return;
    let next = share.every, state = 'live';
    try {
      const err = canSend(s) ? await push(s) : null;
      if (err === 'rate') next = 15000;
      if (here(s)) await pull(s);
    } catch (e) {
      if (e.why === 'offline' || e.why === 'busy') { state = 'offline'; next = Math.min(15000, share.every * 3); } else { state = 'offline'; next = 15000; SP.err(e); }
    }
    if (s !== live || s.stopped) return;
    pendingSoon(s);
    show(state);
    schedule(document.hidden ? Math.max(next, 10000) : next);
  }
  // One round at a time. Gives the round in progress, or starts one.
  share.sync = () => running || (running = round().finally(() => { running = null; }));
  share.current = () => live && { token: live.token, mode: live.mode, stopped: live.stopped, state: live.state, readOnly: isLocked(), waiting: waiting().length, shareId: live.shareId };

  SP.on('change', (c) => {
    if (!live || live.stopped || c.source !== 'local' || !SP.doc || SP.doc.id !== live.docId || live.mode !== 'edit') return;
    warnSources(live, c.batches);
    pendingSoon(live);
    show();
    schedule(300);
  });
  window.addEventListener('online', () => schedule(100));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(100); });

  // ---------- opening a link (a visitor, or the owner on another device) ----------
  function askName() {
    UI.dialog('Your name on markups', (body, close) => {
      const nick = h('input', { id: 'spdfNick', maxlength: 30, placeholder: 'your name or nickname', 'aria-label': 'Your name' });
      body.append(h('form', { onsubmit: (e) => {
        e.preventDefault();
        if (!nick.value.trim()) return;
        SP.pref('nick', nick.value.trim()); close(); SP.emit('nick');
      } }, h('p', null, 'The others see it beside your markups. It is remembered on this device.'), nick, ' ', h('button', { type: 'submit', id: 'spdfNickOk' }, 'Start marking up')));
    });
  }
  SP.on('nick', () => { if (live && live.visitor && !live.stopped && live.mode === 'edit' && SP.pref('nick') && isLocked()) { lock(null); show(); schedule(100); } });

  share.open = async (t) => {
    if (opening === t) return;
    opening = t;
    try {
      UI.status('Opening the shared copy…');
      const got = await SP.cloud.shared(t);
      if (!SP.io || !SP.io.join) throw new Error('This build cannot join the parts of a shared file.');
      const bytes = await SP.io.join(got.parts);
      stop(); live = null; lock(null);
      const docId = 'link-' + t.slice(0, 16);
      await SP.openBytes(bytes, got.name || 'shared.pdf', { temporary: true, id: docId });
      // What came with the file is the starting point: not undoable here, and already known to everyone.
      const base = SP.store.log().map((b) => Object.assign({}, b, { base: true, synced: true }));
      const seen = new Set(base.map((b) => b.id));
      const saved = got.mode === 'edit' ? (await SP.kv.get('pending:' + t)) || [] : [];
      SP.store.load(base.concat(saved.filter((b) => !seen.has(b.id))));
      live = { token: t, docId, mode: got.mode === 'edit' ? 'edit' : 'view', visitor: true, cursor: 0, sources: new Set(V.sources()), stopped: false, state: 'live' };
      const mayEdit = live.mode === 'edit' && !!SP.pref('nick');
      lock(mayEdit ? null : docId);
      show('live');
      UI.status(`${got.name}: ${live.mode === 'edit' ? 'live markup link' : 'view-only link'}`);
      if (live.mode === 'edit' && !SP.pref('nick')) askName();
      await share.sync();
    } catch (e) {
      UI.status('The link did not open.');
      SP.err(e.why === 'offline' ? 'No connection. Open the link again when you are online.' : e.message);
    } finally { opening = null; }
  };

  // Another file was opened here: leave the link. A kept file that has a live link takes it up again.
  SP.on('opened', async (doc) => {
    if (opening && doc.id.startsWith('link-')) return;
    stop(); live = null; lock(null); show();
    if (tokenIn(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (doc.temporary) return;
    try {
      const rec = await SP.kv.get('live:' + doc.id);
      if (!rec || !SP.doc || SP.doc.id !== doc.id || live) return;
      follow(rec, doc.id);
    } catch (e) { SP.err(e); }
  });
  function follow(rec, docId) {
    stop();
    SP.store.markSynced(rec.base);
    live = { token: rec.token, shareId: rec.shareId, docId, mode: 'edit', visitor: false, cursor: 0, sources: new Set(rec.sources), map: rec.map, stopped: false, state: 'live' };
    show('live');
    schedule(100);
  }

  // ---------- the owner: make, list, revoke ----------
  share.make = async (mode, label) => {
    if (!SP.cloud.signedIn()) throw new Error('Sign in first, in ⚙️.');
    if (!SP.doc || SP.doc.temporary) throw new Error('Open your own file first.');
    if (!SP.io || !SP.io.build || !SP.io.split) throw new Error('This build cannot make the shared copy.');
    const doc = SP.doc;
    if (mode === 'edit') {
      const old = (await SP.cloud.shares()).find((r) => r.doc_id === doc.id && r.mode === 'edit' && !r.revoked_at);
      if (old) {
        // One live link to a file: two would not see each other.
        if (!live || live.token !== old.token) {
          const rec = await SP.kv.get('live:' + doc.id);
          if (rec && rec.token === old.token) follow(rec, doc.id);
        }
        return { url: linkTo(old.token, 'edit'), old: true };
      }
    }
    // Taken before building: anything done meanwhile is sent as a change.
    const base = SP.store.log().map((b) => b.id), sources = V.sources();
    const map = SP.store.pages().map((p, at) => (p.src ? { src: p.src, index: p.index, rot: p.rotate || 0, at } : null)).filter(Boolean);
    const bytes = await SP.io.build({ forSharing: true });
    if (bytes.length > MOST) throw new Error(`This file is ${Math.ceil(bytes.length / 1048576)} MB. A link holds 200 MB at most.`);
    const parts = await SP.io.split(bytes, PART);
    const id = crypto.randomUUID(), token = random(), paths = parts.map((_, i) => `shares/${id}/${String(i).padStart(3, '0')}.part`);
    const sent = [];
    try {
      for (let i = 0; i < parts.length; i++) {
        UI.status(`Uploading part ${i + 1} of ${parts.length}…`);
        await SP.cloud.upload(paths[i], parts[i]);
        sent.push(paths[i]);
      }
      // The row last: a link exists only when its file is there.
      await SP.cloud.addShare({ id, token, doc_id: doc.id, name: doc.name.slice(0, 200), label: String(label || '').trim().slice(0, 80), mode, paths, bytes: bytes.length });
    } catch (e) {
      for (const p of sent) await SP.cloud.removeFile(p).catch(() => {});
      throw e;
    }
    UI.status('The link is ready.');
    if (mode === 'edit' && SP.doc && SP.doc.id === doc.id) {
      const rec = { token, shareId: id, base, sources, map };
      await SP.kv.set('live:' + doc.id, rec);
      follow(rec, doc.id);
    }
    return { url: linkTo(token, mode), old: false };
  };
  share.revoke = async (row) => {
    // The row first: from then on the link gives nothing. Then the files go.
    await SP.cloud.patchShare(row.id, { revoked_at: new Date().toISOString() });
    if (live && live.token === row.token) { stop(); if (!live.visitor) { await SP.kv.set('live:' + live.docId, null); live = null; } show(); }
    for (const p of row.paths || []) await SP.cloud.removeFile(p);
  };

  // ---------- dialogs ----------
  const linkRow = (url) => {
    const input = h('input', { class: 'spdfLink', readonly: true, value: url, 'aria-label': 'Link', onfocus: (e) => e.target.select() });
    return h('div', { class: 'spdfRow' }, input, h('button', { type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(url); UI.toast('Link copied.'); } catch (e) { input.focus(); input.select(); UI.toast('Press Ctrl+C, or hold the link, to copy it.'); }
    } }, 'Copy'));
  };
  const needSignIn = (body, close) => body.append(h('p', null, 'Making and stopping links needs the owner’s sign-in.'),
    h('button', { type: 'button', onclick: () => { close(); UI.settings(); } }, 'Sign in in ⚙️'));

  function newLink() {
    UI.dialog('Share this file', (body, close) => {
      if (!SP.cloud.signedIn()) { needSignIn(body, close); return; }
      if (!SP.doc || SP.doc.temporary) { body.append(h('p', null, 'Open your own file first. A file opened from a link cannot be shared again from here.')); return; }
      const label = h('input', { id: 'spdfLabel', maxlength: 80, placeholder: 'who it is for (optional)', 'aria-label': 'Label' });
      const out = h('div', { id: 'spdfOut', role: 'status' });
      const mode = (value, text, on) => h('label', { class: 'spdfMode' }, h('input', { type: 'radio', name: 'spdfMode', value, checked: on }), ' ' + text);
      const go = h('button', { type: 'button', id: 'spdfMake', onclick: async () => {
        const m = body.querySelector('input[name=spdfMode]:checked').value;
        go.disabled = true; out.textContent = 'Uploading a copy…';
        try {
          const r = await share.make(m, label.value);
          out.textContent = '';
          out.append(h('p', null, r.old ? 'This file already has a live link. Stop it in “Links” to make a fresh one.' : 'Anyone with this link can open the file. No account is needed.'), linkRow(r.url));
        } catch (e) { out.textContent = e.message; }
        go.disabled = false;
      } }, 'Make the link');
      body.append(mode('view', 'View only: a copy as it is now', true), mode('edit', 'Live markup: several people mark up together', false), h('p', null, label), go, out,
        h('p', { class: 'spdfNote' }, 'A copy of the file is uploaded. A cut covers content: cuts made after the link was made do not remove anything from the copy already uploaded. This is not redaction. Pages inserted from other files afterwards are not sent; make a new link.'));
    });
  }
  function links() {
    UI.dialog('Links', (body, close) => {
      if (!SP.cloud.signedIn()) { needSignIn(body, close); return; }
      const box = h('div', { id: 'spdfList' }, 'Reading the links…');
      body.append(box);
      const draw = async () => {
        try {
          const rows = await SP.cloud.shares();
          box.textContent = '';
          if (!rows.length) box.textContent = 'No links yet.';
          rows.forEach((r) => {
            const off = !!r.revoked_at;
            box.append(h('div', { class: 'spdfItem', 'data-share': r.id },
              h('div', null, h('strong', null, r.name || 'file'), ` · ${r.mode === 'edit' ? 'live markup' : 'view only'}${r.label ? ' · ' + r.label : ''}`),
              h('div', { class: 'spdfNote' }, `made ${String(r.created_at || '').slice(0, 10)} · opened ${r.opens || 0} times${off ? ' · stopped ' + String(r.revoked_at).slice(0, 10) : ''}`),
              off ? null : linkRow(linkTo(r.token, r.mode)),
              off ? null : h('button', { type: 'button', class: 'spdfRevoke', onclick: async (e) => {
                const b = e.target;
                if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Press again to stop this link'; return; }
                b.disabled = true;
                try { await share.revoke(r); } catch (err) { SP.err(err); }
                await draw();
              } }, 'Stop link')));
          });
        } catch (e) { box.textContent = e.message; }
      };
      draw();
    });
  }
  UI.command({ id: 'share.new', label: 'Share this file…', menu: 'Share', run: newLink });
  UI.command({ id: 'share.links', label: 'Links: copy or stop…', menu: 'Share', run: links });

  document.head.append(h('style', null, `
    #spdfLive { flex: none; margin-right: 8px; font-size: 12px; }
    #spdfLive[data-state="offline"], #spdfLive[data-state="stopped"] { background: #fbe3e0; }
    #spdfLive[data-state="view"] { background: var(--mark); }
    .spdf-readonly .tools button:not([data-tool="pan"]) { display: none; }
    .spdfRow { display: flex; gap: 6px; margin: 4px 0; }
    .spdfRow input { flex: 1; min-width: 0; }
    .spdfMode { display: block; margin: 4px 0; }
    .spdfMode input { min-height: 0; }
    .spdfItem { border-bottom: 1px solid var(--soft); padding: 8px 0; }
    .spdfNote { font-size: 12px; opacity: .75; }`));

  SP.on('ready', () => {
    chip = h('button', { type: 'button', id: 'spdfLive', hidden: true, onclick: () => { if (live && !live.stopped) { UI.toast(live.visitor ? 'You are on a shared link.' : 'Your file has a live link. Stop it under Share, Links.'); schedule(50); } } });
    document.querySelector('#top .brand').after(chip);      // before the menus: the toolbar can run off a narrow screen
    show();
    const link = tokenIn(location.hash);
    if (link) share.open(link.token);
  });
  window.addEventListener('hashchange', () => { const link = tokenIn(location.hash); if (link && !(live && live.token === link.token && live.visitor)) share.open(link.token); });
})();
