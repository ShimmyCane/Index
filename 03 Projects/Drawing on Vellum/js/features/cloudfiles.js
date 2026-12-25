/* Drawing on Vellum: a PDF from Dropbox, Google Drive or Box, by each one's own window for choosing a file. Nothing of theirs
   is loaded until it is asked for, and only the file that is chosen can be read. The ids are in data/services.js; without
   them the dialog says how to register the app, and that Files on an iPad reaches the same places today. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const doc = root.document, PDF = 'application/pdf', loaded = new Map();
  function load(src, attrs) {
    if (!loaded.has(src)) {
      loaded.set(src, new Promise((yes, no) => {
        const s = doc.createElement('script');
        for (const [k, v] of Object.entries(attrs || {})) s.setAttribute(k, v);
        s.onload = yes;
        s.onerror = () => { s.remove(); loaded.delete(src); no(new Error('It could not be reached. Check the connection and try again.')); };
        s.src = src;
        doc.head.append(s);
      }));
    }
    return loaded.get(src);
  }
  async function fetchFile(url, name, headers) {
    const res = await root.fetch(url, { headers }).catch(() => null);
    if (!res || !res.ok) throw new Error(`“${name}” could not be downloaded${res ? ` (${res.status})` : ''}. Try again, or take it from Files.`);
    return new File([await res.blob()], name, { type: PDF });
  }
  const here = () => root.location.origin, back = () => new URL('js/data/box.html', root.location.href).href;
  const passes = {};                                // service -> { token, until }: for this visit only, never kept
  const pass = (id) => (passes[id] && passes[id].until > Date.now() ? passes[id].token : '');
  const keep = (id, token, seconds) => { passes[id] = { token, until: Date.now() + Math.max(0, (Number(seconds) || 3600) - 120) * 1000 }; return token; };
  const blocked = (name) => new Error(`The window of ${name} could not open. Allow windows from this page and try again.`);

  // ---------- each service: ready(ids), then choose(ids) -> a File, or null when nothing was chosen ----------
  const DROPBOX = {
    name: 'Dropbox', has: (s) => !!s.appKey,
    ready: (s) => load('https://www.dropbox.com/static/api/2/dropins.js', { id: 'dropboxjs', 'data-app-key': s.appKey }),
    choose: () => new Promise((yes, no) => root.Dropbox.choose({
      linkType: 'direct', multiselect: false, extensions: ['.pdf'], cancel: () => yes(null),
      success: (files) => fetchFile(files[0].link, files[0].name).then(yes, no),
    })),
    steps: () => ['Go to dropbox.com/developers and press “Create app”. Choose “Scoped access”, then “App folder”.',
      `On its page, under “Chooser / Saver domains”, add ${root.location.hostname || 'the address of this site'}.`, 'Copy the “App key”.',
      'Put it in js/data/services.js, at dropbox, appKey.'],
  };
  function googlePass(s) {
    const had = pass('google');
    if (had) return Promise.resolve(had);
    return new Promise((yes, no) => {
      root.google.accounts.oauth2.initTokenClient({
        client_id: s.clientId, scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (r) => (r.access_token ? yes(keep('google', r.access_token, r.expires_in)) : no(new Error('Google did not give access.'))),
        error_callback: (e) => (e && e.type === 'popup_closed' ? yes('') : no(blocked('Google'))),
      }).requestAccessToken();
    });
  }
  const DRIVE = {
    name: 'Google Drive', has: (s) => !!(s.clientId && s.apiKey && s.project),
    async ready() {
      await Promise.all([load('https://accounts.google.com/gsi/client'), load('https://apis.google.com/js/api.js')]);
      await new Promise((yes, no) => root.gapi.load('picker', { callback: yes, onerror: () => no(new Error('The window of Google Drive did not load.')) }));
    },
    async choose(s) {
      const token = await googlePass(s);
      if (!token) return null;
      const P = root.google.picker, file = await new Promise((yes) => {
        const view = new P.DocsView(P.ViewId.DOCS).setMimeTypes(PDF).setMode(P.DocsViewMode.LIST);
        const answer = (d) => { if (d.action === P.Action.PICKED) yes(d.docs[0]); else if (d.action === P.Action.CANCEL) yes(null); };
        new P.PickerBuilder().setAppId(s.project).setOAuthToken(token).setDeveloperKey(s.apiKey).setOrigin(here())
          .addView(view).setCallback(answer).build().setVisible(true);
      });
      return file && fetchFile(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`, file.name, { Authorization: `Bearer ${token}` });
    },
    steps: () => ['Go to console.cloud.google.com and make a project. Turn on “Google Drive API” and “Google Picker API”.',
      'Under “Google Auth Platform” fill in the name of the app, and add the scope drive.file. It reads only the files that are chosen.',
      `Make an OAuth client of the kind “Web application” with ${here()} as a JavaScript origin, and an API key limited to this site and to the Picker.`,
      'Put the client id, the key and the project number in js/data/services.js, at google.'],
  };
  // Box asks in a window of its own, which comes back to box.html. It opens in the touch itself, or the browser stops it.
  function boxCode(s) {
    const state = V.uid('box'), q = new URLSearchParams({ response_type: 'code', client_id: s.clientId, redirect_uri: back(), state });
    const w = root.open(`https://account.box.com/api/oauth2/authorize?${q}`, 'box', 'width=520,height=680');
    if (!w) return Promise.reject(blocked('Box'));
    return new Promise((yes, no) => {
      const end = () => { root.removeEventListener('message', hear); root.clearInterval(watch); };
      function hear(e) {
        if (e.origin !== here() || !e.data || e.data.from !== 'box' || e.data.state !== state) return;
        end();
        if (e.data.code) yes(e.data.code); else no(new Error('Box did not give access.'));
      }
      const watch = root.setInterval(() => { if (w.closed) root.setTimeout(() => { end(); yes(''); }, 500); }, 700);
      root.addEventListener('message', hear);
    });
  }
  async function boxPass(s) {
    if (pass('box')) return pass('box');
    const code = await boxCode(s);
    if (!code) return '';
    const ask = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, redirect_uri: back() }) };
    const res = await root.fetch(s.tokenUrl, ask).catch(() => null), d = res && res.ok ? await res.json() : null;
    if (!d || !d.access_token) throw new Error('Box did not give a pass. Check tokenUrl in js/data/services.js.');
    return keep('box', d.access_token, d.expires_in);
  }
  const ELEMENTS = 'https://cdn01.boxcdn.net/platform/elements/26.3.0/en-US/picker';
  const BOX = {
    name: 'Box', has: (s) => !!(s.clientId && s.tokenUrl),
    async ready() {
      if (!doc.querySelector(`link[href="${ELEMENTS}.css"]`)) doc.head.append(V.el('link', { rel: 'stylesheet', href: `${ELEMENTS}.css` }));
      await load(`${ELEMENTS}.js`);
    },
    async choose(s, app) {
      const token = await boxPass(s);
      if (!token) return null;
      const file = await new Promise((yes) => {
        const make = (el) => el.append(V.el('div', { id: 'boxPicker', class: 'boxpicker' }));
        const at = app.ui.dialog({ title: 'Choose a PDF in Box', wide: true, make, closed: () => yes(null) });
        const picker = new root.Box.FilePicker(), pick = (items) => { yes(items[0] || null); picker.hide(); at.close(); };
        picker.addListener('choose', pick);
        picker.addListener('cancel', () => pick([]));
        picker.show('0', token, { container: '#boxPicker', maxSelectable: 1, extensions: ['pdf'], canUpload: false, canCreateNewFolder: false, canSetShareAccess: false });
      });
      return file && fetchFile(`https://api.box.com/2.0/files/${encodeURIComponent(file.id)}/content`, file.name, { Authorization: `Bearer ${token}` });
    },
    steps: () => ['Go to app.box.com/developers/console and make a “Custom App” with “User Authentication (OAuth 2.0)”.',
      `Set its redirect to ${back()} and add ${here()} under “CORS Domains”. It only needs to read files.`,
      'Box gives a pass only in exchange for a secret, and a secret must never be in a web page. A small function of your own has to do that, '
        + 'for example a Supabase Edge Function. js/data/services.js says what it is sent and what it answers.',
      'Put the client id and the address of that function in js/data/services.js, at box.'],
  };

  // ---------- the dialog ----------
  function explain(app, o) {
    const h = app.ui.el;
    app.ui.dialog({ title: `A PDF from ${o.name}`, make(el, close) {
      const pick = h('button', { class: 'btn main', 'data-first': true, click() { close(); app.run('prints.import'); } }, app.ui.icon('folder'), 'Choose from Files');
      el.append(h('p', null, `You can do this today. On an iPad the Files window reaches ${o.name} once its app is installed and turned on in Files, `
        + 'under Browse, the three dots, Edit. On a computer, its folder is among your own.'), pick,
      h('h3', null, `To open ${o.name} straight from here`),
      h('p', { class: 'soft' }, 'The owner of this site has to register it once. Only the file you choose can be read.'),
      h('ol', { class: 'steps' }, o.steps().map((t) => h('li', null, t))));
    } });
  }
  async function bring(app, o, ids) {
    const file = await o.choose(ids, app);
    if (file && !app.run('prints.import', file)) throw new Error('A PDF cannot be imported just now.');
  }
  function open(app, id, o) {
    const ids = V.SERVICES[id], h = app.ui.el;
    if (!o.has(ids)) { explain(app, o); return; }
    if (!/^http/.test(root.location.protocol)) { app.toast(`${o.name} only answers on the web site, not when the page is opened from a file.`); return; }
    app.ui.dialog({ title: `A PDF from ${o.name}`, make(el, close) {
      const says = h('p', { class: 'soft', role: 'status' }, `Reaching ${o.name}…`);
      // Their window has to open in the touch itself, so what it needs is loaded before the button can be pressed.
      const go = h('button', { class: 'btn main', disabled: true, click() { close(); bring(app, o, ids).catch(app.fail); } }, app.ui.icon('cloud'), 'Choose a PDF');
      el.append(says, go);
      o.ready(ids).then(() => { says.textContent = `${o.name} opens its own window. Only the file you choose is read.`; go.disabled = false; },
        (err) => { says.textContent = err.message; });
    } });
  }
  for (const [id, key, o] of [['dropbox', 'dropbox', DROPBOX], ['drive', 'google', DRIVE], ['box', 'box', BOX]]) {
    V.command({ id: `cloud.${id}`, name: `PDF from ${o.name}`, short: o.name, icon: 'cloud', group: 'file', run: (app) => open(app, key, o),
      help: `Chooses a PDF in your ${o.name} and puts its pages on the table.` });
  }
})(typeof window !== 'undefined' ? window : globalThis);
