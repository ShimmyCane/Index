/* Drawing on Vellum: the Architecture Supabase project, by plain fetch. Owner only (row level security). The key below is
   the publishable key, meant for browsers. No email or password is kept, only the session, under the name 1.7.0 uses, so
   signing in once is enough for both. With no session nothing here makes a request.
   Pure apart from the fetch and the storage it is given, so Node can test it.                                          */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const CONFIG = { url: 'https://xabgankckrcuhcgdolrg.supabase.co', key: 'sb_publishable_kncKodoYJZ6ByexwWM_TtQ_OpW68M5f', bucket: 'vl-media' };
  const PAGE = 1000, SLOW = 45000;

  // why: 'offline' (try later), 'busy' (try later), 'sign in', 'refused' (this request will never do)
  function failure(why, text, status) { return Object.assign(new Error(text), { why, status }); }

  V.createCloud = function (o) {
    const cfg = Object.assign({}, CONFIG, o.config), events = V.events();
    const read = () => { try { return JSON.parse(o.storage.getItem('vl.session') || 'null'); } catch (e) { return null; } };
    const keep = (s) => {
      try { if (s) o.storage.setItem('vl.session', JSON.stringify(s)); else o.storage.removeItem('vl.session'); } catch (e) { /* a private window: signed in until it closes */ }
    };
    let session = read(), renewing = null;

    async function ask(url, init, slow) {
      const stop = root.AbortController ? new root.AbortController() : null, timer = stop && setTimeout(() => stop.abort(), slow || SLOW);
      try { return await o.fetch(url, Object.assign(stop ? { signal: stop.signal } : {}, init)); } catch (err) {
        throw failure('offline', 'No connection just now. Your work is on this device and is sent later.');
      } finally { clearTimeout(timer); }
    }
    async function token(grant, body) {
      const headers = { apikey: cfg.key, 'Content-Type': 'application/json' };
      const res = await ask(`${cfg.url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) {
        const busy = res.status >= 500 || res.status === 429;
        const text = busy ? 'The database is busy. It is tried again soon.' : data.error_description || data.msg || 'That email and password did not match.';
        throw failure(busy ? 'busy' : 'sign in', text, res.status);
      }
      session = { access: data.access_token, refresh: data.refresh_token };
      keep(session);
    }
    // One renewal at a time. Another tab, or 1.7.0, may have renewed it already: then theirs is used.
    async function renew(old) {
      const now = read();
      if (now && now.access && now.access !== old) { session = now; return; }
      try { await token('refresh_token', { refresh_token: (now || session).refresh }); } catch (err) {
        if (err.why !== 'sign in') throw err;
        const theirs = read();
        if (theirs && theirs.access !== old) { session = theirs; return; }
        session = null; keep(null); events.tell('signed', false);
        throw failure('sign in', 'Please sign in again in settings. Your work is on this device.');
      }
    }
    // One request with the session; a 401 renews the session once and tries again.
    async function send(path, init, how) {
      if (!session) throw failure('sign in', 'Sign in first, in settings.');
      const mine = session.access;
      const headers = Object.assign({ apikey: cfg.key, Authorization: `Bearer ${mine}`, 'Content-Type': 'application/json' }, init && init.headers);
      const res = await ask(cfg.url + path, Object.assign({}, init, { headers }), how && how.slow);
      if (res.status === 401 && !(how && how.again)) {
        await (renewing || (renewing = renew(mine).finally(() => { renewing = null; })));
        return send(path, init, Object.assign({}, how, { again: true }));
      }
      if (res.ok) return res;
      const d = await res.json().catch(() => ({})), text = d.message || d.error || `The database said ${res.status}.`;
      throw failure(res.status >= 500 || res.status === 429 || res.status === 408 ? 'busy' : 'refused', text, res.status);
    }
    const list = async (path) => (await send(path)).json();
    // The database answers with 1000 rows at most, so a long list is read a page at a time.
    async function all(path) {
      const out = [];
      for (;;) {
        const page = await list(`${path}&limit=${PAGE}&offset=${out.length}`);
        out.push(...page);
        if (page.length < PAGE) return out;
      }
    }
    // Every row of a table changed since a time, oldest first, a page at a time: take(rows, the last row's time). Each page
    // starts from the last time seen and not from a count, so a row that changes meanwhile is never skipped.
    async function changes(table, since, take) {
      let from = since || '', skip = 0;
      for (;;) {
        const rows = await list(`/rest/v1/${table}?select=*${from ? `&synced_at=gte.${encodeURIComponent(from)}` : ''}&order=synced_at,id&limit=${PAGE}&offset=${skip}`);
        const last = rows.length ? rows[rows.length - 1].synced_at : from;
        if (rows.length) await take(rows, last);
        if (rows.length < PAGE) return;
        if (last === from) skip += PAGE; else { from = last; skip = 0; }
      }
    }
    const file = (path) => `/storage/v1/object/${cfg.bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;

    const post = (type, body, more) => ({ method: 'POST', headers: Object.assign({ 'Content-Type': type }, more), body });
    const LIBRARY = '/rest/v1/sketch_details?select=id,name,scale,tags,updated_at,thumb:metadata->>thumb,source:metadata->>source&deleted_at=is.null';

    return {
      config: cfg, on: events.on,
      signedIn: () => !!session,
      async signIn(email, password) { await token('password', { email, password }); events.tell('signed', true); },
      signOut() { session = null; keep(null); events.tell('signed', false); },
      // Another tab signed in or out.
      look() { const now = read(), was = !!session; session = now; if (was !== !!now) events.tell('signed', !!now); },
      changes, all, list,
      upsert: (table, rows) => send(`/rest/v1/${table}?on_conflict=id`, post('application/json', JSON.stringify(rows), { Prefer: 'resolution=merge-duplicates,return=minimal' })),
      upload: (path, blob) => send(file(path), post(blob.type || 'application/octet-stream', blob, { 'x-upsert': 'true' }), { slow: 600000 }),
      download: async (path) => (await send(file(path).replace('/object/', '/object/authenticated/'), null, { slow: 600000 })).blob(),
      // True once the file is gone, whether or not it was there.
      async removeFile(path) {
        try { await send(file(path), { method: 'DELETE' }); } catch (err) { if (!/not.?found/i.test(err.message) && err.status !== 404) throw err; }
        return true;
      },
      // The detail library of the sketch app: read only, never written to.
      sketches: () => all(`${LIBRARY}&order=updated_at.desc,id`),
      sketch: async (id) => (await list(`/rest/v1/sketch_details?id=eq.${encodeURIComponent(id)}&select=id,name,scale,items`))[0] || null,
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
