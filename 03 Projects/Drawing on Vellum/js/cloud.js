/* Drawing on Vellum: the Architecture Supabase project, by plain fetch. Owner only (row level security). The key
   below is the publishable key, meant for browsers. No email or password is kept, only the session on this device.
   Pure apart from the fetch and storage it is given, so Node can test it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const CONFIG = { url: 'https://xabgankckrcuhcgdolrg.supabase.co', key: 'sb_publishable_kncKodoYJZ6ByexwWM_TtQ_OpW68M5f', bucket: 'vl-media' };
  const PAGE = 1000;
  const LIGHT = 'id,letter,kind,def,name,rect,win,status,reply,preview,made_at,updated_at';

  V.createCloud = function (opts) {
    const cfg = Object.assign({ board: 'birdfeeder', model: 'birdfeeder', title: 'Birdfeeder' }, CONFIG, opts.config);
    const get = () => { try { return JSON.parse(opts.storage.getItem('vl.session') || 'null'); } catch (e) { return null; } };
    const keep = (s) => { try { if (s) opts.storage.setItem('vl.session', JSON.stringify(s)); else opts.storage.removeItem('vl.session'); } catch (e) { /* private mode */ } };
    let session = get();

    async function token(grant, body) {
      const res = await opts.fetch(`${cfg.url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) throw new Error(data.error_description || data.msg || `Sign-in failed (${res.status}).`);
      session = { access: data.access_token, refresh: data.refresh_token };
      keep(session);
    }
    // One request with the session; a 401 refreshes the session once and tries again. Returns the response.
    async function send(path, init, again) {
      if (!session) throw new Error('Sign in first (⚙️).');
      const headers = Object.assign({ apikey: cfg.key, Authorization: `Bearer ${session.access}`, 'Content-Type': 'application/json' }, init && init.headers);
      const res = await opts.fetch(cfg.url + path, Object.assign({}, init, { headers }));
      if (res.status === 401 && !again) {
        try { await token('refresh_token', { refresh_token: session.refresh }); } catch (e) { session = null; keep(null); throw new Error('Please sign in again (⚙️).'); }
        return send(path, init, true);
      }
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.message || d.error || `The database said ${res.status}.`); }
      return res;
    }
    async function call(path, init) {
      const res = await send(path, init);
      return res.status === 204 || (init && init.method && init.method !== 'GET') ? null : res.json();
    }
    // The database answers with at most 1000 rows at a time, so long lists are read page by page.
    async function all(path) {
      const out = [];
      for (;;) {
        const page = await call(`${path}&limit=${PAGE}&offset=${out.length}`);
        out.push(...page);
        if (page.length < PAGE) return out;
      }
    }
    const upsert = (table, rows, how) => call(`/rest/v1/${table}?on_conflict=id`, { method: 'POST', headers: { Prefer: `resolution=${how || 'merge'}-duplicates,return=minimal` }, body: JSON.stringify(rows) });

    return {
      config: cfg,
      signedIn: () => !!session,
      signIn: (email, password) => token('password', { email, password }),
      signOut() { session = null; keep(null); },
      // Each invention has its own board of sheets and its own model.
      use(id, title) { Object.assign(cfg, { board: id, model: id, title }); },
      // The board and the model must exist before sheets and operations point at them.
      async prepare(seed) {
        await upsert('vl_boards', [{ id: cfg.board, name: cfg.title }], 'ignore');
        await upsert('vl_models', [{ id: cfg.model, name: cfg.title, units: 'in' }], 'ignore');
        if (seed.length) await upsert('vl_ops', seed.map((e) => this.entryRow(e)), 'ignore');
      },
      entryRow: (e) => ({ id: e.id, model_id: cfg.model, seq: e.seq, status: e.status, rev: e.rev === undefined ? null : e.rev, batch: e.batch || null, author: e.author, sheet_id: e.sheet_id || null, note: e.note || null, op: e.op }),
      // Every project the owner has, and a new name for one (it is kept on the board and on the model).
      listBoards: () => call('/rest/v1/vl_boards?select=id,name,view,updated_at&order=updated_at.desc'),
      getBoard: async (id) => (await call(`/rest/v1/vl_boards?id=eq.${encodeURIComponent(id)}&select=id,view`))[0] || null,
      flagBoard: (id, name, view) => upsert('vl_boards', [{ id, name, view, updated_at: new Date().toISOString() }]),
      removeAudio: (path) => call(`/storage/v1/object/${cfg.bucket}/${path}`, { method: 'DELETE' }),
      async renameBoard(id, name) {
        await upsert('vl_boards', [{ id, name, updated_at: new Date().toISOString() }]);
        await upsert('vl_models', [{ id, name, units: 'in' }]);
      },
      pushSheet: (row) => upsert('vl_sheets', [Object.assign({ board_id: cfg.board }, row)]),
      listSheets: () => all(`/rest/v1/vl_sheets?board_id=eq.${cfg.board}&select=${LIGHT}&order=id`),
      getSheet: async (id) => (await call(`/rest/v1/vl_sheets?id=eq.${encodeURIComponent(id)}&select=*`))[0] || null,
      async pushEntries(entries) { for (let i = 0; i < entries.length; i += PAGE) await upsert('vl_ops', entries.slice(i, i + PAGE).map((e) => this.entryRow(e))); },
      listEntries: () => all(`/rest/v1/vl_ops?model_id=eq.${cfg.model}&select=id,seq,status,rev,batch,author,sheet_id,note,op&order=seq,id`),
      pushNote: (note) => upsert('vl_notes', [note], 'ignore'),
      listNotes: () => all('/rest/v1/vl_notes?select=id,sheet_id,body,status,created_at&order=created_at.desc,id'),
      // Keyboard shortcut profiles (js/keys.js). A new default is marked by its default_at; rows are not deleted.
      listKeyProfiles: () => all('/rest/v1/vl_key_profiles?select=id,name,keys,default_at,updated_at&order=id'),
      saveKeyProfile: (row) => upsert('vl_key_profiles', [row]),
      // A picture or recording from the private bucket, as a Blob (the same session and refresh as the rest).
      getMedia: async (path) => (await send(`/storage/v1/object/authenticated/${cfg.bucket}/${path}`)).blob(),
      // The detail library, read only: never written to sketch_details.
      sketches: () => all('/rest/v1/sketch_details?select=id,name,scale,tags,updated_at,thumb:metadata->>thumb,source:metadata->>source&deleted_at=is.null&order=updated_at.desc,id'),
      sketch: async (id) => (await call(`/rest/v1/sketch_details?id=eq.${encodeURIComponent(id)}&select=id,name,scale,items`))[0] || null,
      uploadAudio: (path, blob) => call(`/storage/v1/object/${cfg.bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/webm', 'x-upsert': 'true' }, body: blob }),
      check: async () => ({ sheets: (await all('/rest/v1/vl_sheets?select=id&order=id')).length, operations: (await all('/rest/v1/vl_ops?select=id&order=id')).length }),
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
