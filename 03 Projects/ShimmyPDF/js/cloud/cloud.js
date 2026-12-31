/* ShimmyPDF cloud: the Architecture Supabase project by plain fetch. The key below is the publishable key, meant for
   browsers. Sign-ups on this project are open, so being signed in gives nothing: the tables and the bucket are for the
   owner only (supabase/001_spdf.sql). A visitor only has a link's token. No password is kept, only the session.
   Nothing here makes a request until someone signs in or opens a link.                                              */
(function () {
  'use strict';
  const config = { url: 'https://xabgankckrcuhcgdolrg.supabase.co', key: 'sb_publishable_kncKodoYJZ6ByexwWM_TtQ_OpW68M5f', bucket: 'spdf-files' };
  const SLOW = 30000, FILES = 600000;
  // why: 'offline' (try later), 'busy' (try later), 'sign in', 'gone' (the link), 'refused'
  const failure = (why, text, status) => Object.assign(new Error(text), { why, status });

  const read = () => SP.pref('session') || null;
  const keep = (s) => { SP.pref('session', s); };
  let session = read(), renewing = null;

  async function ask(url, init, slow) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), slow || SLOW);
    try {
      const res = await window.fetch(url, Object.assign({ signal: stop.signal }, init));
      // The body is read inside the time limit too.
      const body = init && init.raw ? await res.arrayBuffer() : await res.text();
      return { ok: res.ok, status: res.status, body, json() { try { return JSON.parse(body); } catch (e) { return {}; } } };
    } catch (err) {
      throw failure('offline', 'No connection just now.');
    } finally { clearTimeout(timer); }
  }
  async function token(grant, body) {
    const res = await ask(`${config.url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = res.json();
    if (!res.ok || !data.access_token) {
      const busy = res.status >= 500 || res.status === 429;
      throw failure(busy ? 'busy' : 'sign in', busy ? 'The database is busy. Try again shortly.' : data.error_description || data.msg || 'That email and password did not match.', res.status);
    }
    session = { access: data.access_token, refresh: data.refresh_token, email: (data.user && data.user.email) || (session && session.email) || '' };
    keep(session);
  }
  // One renewal at a time; another tab may have renewed already.
  async function renew(old) {
    const now = read();
    if (now && now.access !== old) { session = now; return; }
    try { await token('refresh_token', { refresh_token: (now || session || {}).refresh }); } catch (err) {
      if (err.why !== 'sign in') throw err;
      session = null; keep(null); SP.emit('signed', false);
      throw failure('sign in', 'Please sign in again in ⚙️.');
    }
  }
  // Until supabase/001_spdf.sql is applied the tables, functions and bucket are not there.
  const NOT_SET_UP = 'Sharing is not set up on the database yet, so no link can be made or opened. Your file is safe on this device.';
  const missing = (text) => /bucket not found|could not find the (table|function)|relation .* does not exist|requested function was not found|schema cache/i.test(text || '');
  const failed = (res) => {
    const d = res.json(), text = d.message || d.error || `The database said ${res.status}.`;
    if (missing(text)) return failure('refused', NOT_SET_UP, res.status);
    return failure(res.status >= 500 || res.status === 429 || res.status === 408 ? 'busy' : 'refused', text, res.status);
  };
  // A request as the signed-in owner. A 401 renews the session once.
  async function send(path, init, slow, again) {
    if (!session) throw failure('sign in', 'Sign in first, in ⚙️.');
    const mine = session.access;
    const headers = Object.assign({ apikey: config.key, Authorization: `Bearer ${mine}`, 'Content-Type': 'application/json' }, init && init.headers);
    const res = await ask(config.url + path, Object.assign({}, init, { headers }), slow);
    if (res.status === 401 && !again) {
      await (renewing || (renewing = renew(mine).finally(() => { renewing = null; })));
      return send(path, init, slow, true);
    }
    if (!res.ok) throw failed(res);
    return res;
  }
  // A database function that checks a link's token itself. Sent as the owner when signed in, else as nobody.
  async function rpc(name, args) {
    const init = { method: 'POST', body: JSON.stringify(args) };
    if (session) {
      try { return (await send(`/rest/v1/rpc/${name}`, init)).json(); } catch (err) { if (err.why !== 'sign in' && err.status !== 401) throw err; }
    }
    const res = await ask(`${config.url}/rest/v1/rpc/${name}`, Object.assign({ headers: { apikey: config.key, 'Content-Type': 'application/json' } }, init));
    if (!res.ok) throw failed(res);
    return res.json();
  }
  const object = (path) => `/storage/v1/object/${config.bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
  const SHARES = '/rest/v1/spdf_shares';

  SP.cloud = {
    config,
    signedIn: () => !!session,
    email: () => (session && session.email) || '',
    async signIn(email, password) { await token('password', { email, password }); SP.emit('signed', true); },
    signOut() { session = null; keep(null); SP.emit('signed', false); },
    look() { const now = read(), was = !!session; session = now; if (was !== !!now) SP.emit('signed', !!now); },
    rpc,
    upload: (path, bytes) => send(object(path), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }, body: bytes }, FILES),
    async removeFile(path) {
      try { await send(object(path), { method: 'DELETE' }); } catch (err) { if (err.status !== 404 && !/not.?found/i.test(err.message)) throw err; }
    },
    addShare: (row) => send(SHARES, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) }),
    shares: async () => (await send(`${SHARES}?select=id,token,doc_id,name,label,mode,paths,bytes,opens,last_opened_at,revoked_at,created_at&order=created_at.desc&limit=200`)).json(),
    patchShare: (id, fields) => send(`${SHARES}?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(fields) }),
    // What a link holds, asked without a session: the function spdf-file gives short-lived addresses for the parts.
    async shared(t) {
      const res = await ask(`${config.url}/functions/v1/spdf-file`, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ t }) });
      const got = res.json();
      if (!res.ok && missing(got.error || got.message)) throw failure('refused', NOT_SET_UP, res.status);
      if (!res.ok || !got.urls) throw failure(res.status === 404 ? 'gone' : 'busy', got.error || 'This link is not working.', res.status);
      const parts = [];
      for (const url of got.urls) {
        const file = await ask(url, { raw: true }, FILES);
        if (!file.ok) throw failure('busy', 'The shared file did not come down. Open the link again.', file.status);
        parts.push(new Uint8Array(file.body));
      }
      return { name: got.name, mode: got.mode, parts };
    },
  };
  window.addEventListener('storage', (e) => { if (e.key === 'shimmypdf.session') SP.cloud.look(); });

  SP.ui.setting({ title: 'Sharing: owner sign-in', mount(part) {
    const h = SP.ui.h;
    const draw = () => {
      part.querySelectorAll('.spdfSign').forEach((n) => n.remove());
      const says = h('p', { role: 'status' });
      if (session) {
        part.append(h('div', { class: 'spdfSign' }, h('p', null, 'Signed in' + (session.email ? ' as ' + session.email : '') + '.'),
          h('button', { type: 'button', id: 'spdfSignOut', onclick: () => { SP.cloud.signOut(); draw(); } }, 'Sign out')));
        return;
      }
      const email = h('input', { type: 'email', id: 'spdfEmail', autocomplete: 'username', placeholder: 'email', 'aria-label': 'Email' });
      const pass = h('input', { type: 'password', id: 'spdfPass', autocomplete: 'current-password', placeholder: 'password', 'aria-label': 'Password' });
      const go = h('button', { type: 'submit', id: 'spdfSignIn' }, 'Sign in');
      part.append(h('form', { class: 'spdfSign', onsubmit: async (e) => {
        e.preventDefault(); go.disabled = true; says.textContent = 'Signing in…';
        try { await SP.cloud.signIn(email.value.trim(), pass.value); draw(); } catch (err) { says.textContent = err.message; go.disabled = false; }
      } }, h('p', null, 'Only needed to make and stop links. People you send a link to need no account.'), email, ' ', pass, ' ', go, says));
    };
    draw();
  } });
})();
