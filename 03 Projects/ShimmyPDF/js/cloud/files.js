/* ShimmyPDF: open a PDF from Dropbox, Google Drive or Box, by each one's own window for choosing a file (copied from
   Drawing on Vellum). Nothing of theirs is loaded until it is asked for, and only the chosen file can be read.

   The ids below are public: they name the app and work only from the web addresses they were registered for. Never put a
   secret here. While one is empty, its command says how to register.
     dropbox.appKey    App key of an app at dropbox.com/developers, with the Chooser on and this site's domain added
     google.clientId   OAuth client id of the kind "Web application" with this site as an origin
     google.apiKey     browser key limited to this site and to the Picker API
     google.project    project number (not its name)
     box.clientId      of a custom app at app.box.com/developers, with this site under CORS and js/cloud/box.html as redirect
     box.tokenUrl      Box asks for a secret to hand out a pass, so a small function of the owner's must do that. It is
                       sent { code, redirect_uri } by POST and answers { access_token, expires_in }.                  */
(function () {
  'use strict';
  const UI = SP.ui, h = UI.h, PDF = 'application/pdf';
  const SERVICES = SP.SERVICES = {
    dropbox: { appKey: '' },
    google: { clientId: '', apiKey: '', project: '' },
    box: { clientId: '', tokenUrl: '' },
  };
  const loaded = new Map();
  function load(src, attrs) {
    if (!loaded.has(src)) {
      loaded.set(src, new Promise((yes, no) => {
        const s = h('script', attrs || {});
        s.onload = yes;
        s.onerror = () => { s.remove(); loaded.delete(src); no(new Error('It could not be reached. Check the connection and try again.')); };
        s.src = src;
        document.head.append(s);
      }));
    }
    return loaded.get(src);
  }
  async function fetchFile(url, name, headers) {
    const res = await window.fetch(url, { headers }).catch(() => null);
    if (!res || !res.ok) throw new Error(`“${name}” could not be downloaded${res ? ` (${res.status})` : ''}. Try again, or open it from this device.`);
    return new File([await res.blob()], name, { type: PDF });
  }
  const here = () => location.origin, back = () => new URL('js/cloud/box.html', location.href.split(/[?#]/)[0]).href;
  const passes = {};                                // for this visit only, never kept
  const pass = (id) => (passes[id] && passes[id].until > Date.now() ? passes[id].token : '');
  const keep = (id, token, seconds) => { passes[id] = { token, until: Date.now() + Math.max(0, (Number(seconds) || 3600) - 120) * 1000 }; return token; };
  const blocked = (name) => new Error(`The window of ${name} could not open. Allow windows from this page and try again.`);

  // ---------- each service: ready(ids), then choose(ids) -> a File, or null when nothing was chosen ----------
  const DROPBOX = {
    name: 'Dropbox', has: (s) => !!s.appKey,
    ready: (s) => load('https://www.dropbox.com/static/api/2/dropins.js', { id: 'dropboxjs', 'data-app-key': s.appKey }),
    choose: () => new Promise((yes, no) => window.Dropbox.choose({
      linkType: 'direct', multiselect: false, extensions: ['.pdf'], cancel: () => yes(null),
      success: (files) => fetchFile(files[0].link, files[0].name).then(yes, no),
    })),
    steps: () => ['Go to dropbox.com/developers and press “Create app”. Choose “Scoped access”, then “App folder”.',
      `On its page, under “Chooser / Saver domains”, add ${location.hostname || 'the address of this site'}.`, 'Copy the “App key”.',
      'Put it in js/cloud/files.js, at dropbox, appKey.'],
  };
  function googlePass(s) {
    const had = pass('google');
    if (had) return Promise.resolve(had);
    return new Promise((yes, no) => {
      window.google.accounts.oauth2.initTokenClient({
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
      await new Promise((yes, no) => window.gapi.load('picker', { callback: yes, onerror: () => no(new Error('The window of Google Drive did not load.')) }));
    },
    async choose(s) {
      const token = await googlePass(s);
      if (!token) return null;
      const P = window.google.picker, file = await new Promise((yes) => {
        const view = new P.DocsView(P.ViewId.DOCS).setMimeTypes(PDF).setMode(P.DocsViewMode.LIST);
        const answer = (d) => { if (d.action === P.Action.PICKED) yes(d.docs[0]); else if (d.action === P.Action.CANCEL) yes(null); };
        new P.PickerBuilder().setAppId(s.project).setOAuthToken(token).setDeveloperKey(s.apiKey).setOrigin(here()).addView(view).setCallback(answer).build().setVisible(true);
      });
      return file && fetchFile(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`, file.name, { Authorization: `Bearer ${token}` });
    },
    steps: () => ['Go to console.cloud.google.com and make a project. Turn on “Google Drive API” and “Google Picker API”.',
      'Under “Google Auth Platform” fill in the name of the app, and add the scope drive.file. It reads only the files that are chosen.',
      `Make an OAuth client of the kind “Web application” with ${here()} as a JavaScript origin, and an API key limited to this site and to the Picker.`,
      'Put the client id, the key and the project number in js/cloud/files.js, at google.'],
  };
  // Box asks in a window of its own, which comes back to box.html. It opens in the touch itself, or the browser stops it.
  function boxCode(s) {
    const state = SP.uid('box'), q = new URLSearchParams({ response_type: 'code', client_id: s.clientId, redirect_uri: back(), state });
    const w = window.open(`https://account.box.com/api/oauth2/authorize?${q}`, 'box', 'width=520,height=680');
    if (!w) return Promise.reject(blocked('Box'));
    return new Promise((yes, no) => {
      let watch = null;
      const end = () => { window.removeEventListener('message', hear); clearInterval(watch); };
      function hear(e) {
        if (e.origin !== here() || !e.data || e.data.from !== 'box' || e.data.state !== state) return;
        end();
        if (e.data.code) yes(e.data.code); else no(new Error('Box did not give access.'));
      }
      watch = setInterval(() => { if (w.closed) setTimeout(() => { end(); yes(''); }, 500); }, 700);
      window.addEventListener('message', hear);
    });
  }
  async function boxPass(s) {
    if (pass('box')) return pass('box');
    const code = await boxCode(s);
    if (!code) return '';
    const ask = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, redirect_uri: back() }) };
    const res = await window.fetch(s.tokenUrl, ask).catch(() => null), d = res && res.ok ? await res.json() : null;
    if (!d || !d.access_token) throw new Error('Box did not give a pass. Check tokenUrl in js/cloud/files.js.');
    return keep('box', d.access_token, d.expires_in);
  }
  const ELEMENTS = 'https://cdn01.boxcdn.net/platform/elements/26.3.0/en-US/picker';
  const BOX = {
    name: 'Box', has: (s) => !!(s.clientId && s.tokenUrl),
    async ready() {
      if (!document.querySelector(`link[href="${ELEMENTS}.css"]`)) document.head.append(h('link', { rel: 'stylesheet', href: `${ELEMENTS}.css` }));
      await load(`${ELEMENTS}.js`);
    },
    async choose(s) {
      const token = await boxPass(s);
      if (!token) return null;
      const file = await new Promise((yes) => {
        let done = false, watch = null;
        const picker = new window.Box.FilePicker();
        const close = UI.dialog('Choose a PDF in Box', (body) => body.append(h('div', { id: 'boxPicker', style: 'height:420px;position:relative' })));
        const pick = (items) => { if (done) return; done = true; clearInterval(watch); picker.hide(); close(); yes(items[0] || null); };
        watch = setInterval(() => { if (!document.getElementById('boxPicker')) pick([]); }, 500);   // the dialog was closed
        picker.addListener('choose', pick);
        picker.addListener('cancel', () => pick([]));
        picker.show('0', token, { container: '#boxPicker', maxSelectable: 1, extensions: ['pdf'], canUpload: false, canCreateNewFolder: false, canSetShareAccess: false });
      });
      return file && fetchFile(`https://api.box.com/2.0/files/${encodeURIComponent(file.id)}/content`, file.name, { Authorization: `Bearer ${token}` });
    },
    steps: () => ['Go to app.box.com/developers/console and make a “Custom App” with “User Authentication (OAuth 2.0)”.',
      `Set its redirect to ${back()} and add ${here()} under “CORS Domains”. It only needs to read files.`,
      'Box gives a pass only in exchange for a secret, and a secret must never be in a web page. A small function of your own has to do that, for example a Supabase Edge Function. js/cloud/files.js says what it is sent and what it answers.',
      'Put the client id and the address of that function in js/cloud/files.js, at box.'],
  };

  // ---------- the dialogs ----------
  function explain(o) {
    UI.dialog(`A PDF from ${o.name}`, (body, close) => {
      body.append(h('p', null, `${o.name} is not set up yet. Today you can still open its files: on an iPad the Files window reaches ${o.name} once its app is installed and turned on in Files; on a computer, its folder is among your own.`),
        h('button', { type: 'button', onclick: () => { close(); UI.run('file.open'); } }, 'Choose from this device'),
        h('h3', null, `To open ${o.name} straight from here`),
        h('p', null, 'The owner of this site has to register it once. Only the file you choose can be read. Saving back is not built: Save downloads the marked copy.'),
        h('ol', null, o.steps().map((t) => h('li', null, t))));
    });
  }
  async function bring(o, ids) {
    const file = await o.choose(ids);
    if (file) await SP.openFile(file);
  }
  function open(id, o) {
    const ids = SERVICES[id];
    if (!o.has(ids)) { explain(o); return; }
    if (!/^http/.test(location.protocol)) { UI.toast(`${o.name} only answers on the web site, not when the page is opened from a file.`); return; }
    UI.dialog(`A PDF from ${o.name}`, (body, close) => {
      const says = h('p', { role: 'status' }, `Reaching ${o.name}…`);
      // Their window has to open in the touch itself, so what it needs is loaded before the button can be pressed.
      const go = h('button', { type: 'button', disabled: true, onclick: () => { close(); bring(o, ids).catch(SP.err); } }, 'Choose a PDF');
      body.append(says, go);
      o.ready(ids).then(() => { says.textContent = `${o.name} opens its own window. Only the file you choose is read.`; go.disabled = false; },
        (err) => { says.textContent = err.message; });
    });
  }
  for (const [id, key, o] of [['dropbox', 'dropbox', DROPBOX], ['drive', 'google', DRIVE], ['box', 'box', BOX]]) {
    UI.command({ id: `file.${id}`, label: `Open from ${o.name}…`, menu: 'File', run: () => open(key, o) });
  }
})();
