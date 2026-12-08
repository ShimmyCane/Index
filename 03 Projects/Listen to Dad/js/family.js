/* Listen to Dad: the family database (sign-in, sayings, recordings, notes). Plain fetch, no library.
   Publishable key only. The family email and password are typed once and sent to sign in; they are not stored.
   The session token is kept in this tab (sessionStorage) until sign-out.
   A sign-in is linked to one family member (listen_members, set by hand). It can write only that member's recordings. */
(function () {
  'use strict';

  var CFG = {
    url: 'https://twvqvutrcobedvuhnzxq.supabase.co',
    key: 'sb_publishable_eqUo8HEdEB1hMQM4CpSVqA_9i6b0qCo'
  };
  var SESSION_KEY = 'listenToDad.session';
  var BUCKET = 'listen-clips';
  var CACHE_KEY = 'listenToDad.members';
  var state = { session: null, memberId: null, members: [], status: 'guest', error: '' };

  // The family list is cached on the device so it still shows when signed out.
  function readCache() {
    try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || '[]'); return Array.isArray(c) ? c : []; } catch (e) { return []; }
  }
  function writeCache(list) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(list)); } catch (e) { /* storage full or blocked */ }
  }

  function readSession() {
    try { var s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); return s && s.access_token ? s : null; } catch (e) { return null; }
  }
  function writeSession(s) {
    try { if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); else sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* private mode */ }
  }
  function parse(res) {
    return res.text().then(function (txt) {
      var d = txt ? JSON.parse(txt) : null;
      if (!res.ok) throw new Error((d && (d.error_description || d.message || d.msg || d.error)) || ('HTTP ' + res.status));
      return d;
    });
  }
  function authPost(path, body) {
    return fetch(CFG.url + path, { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(parse);
  }
  function takeSession(d, uid) {
    state.session = {
      access_token: d.access_token, refresh_token: d.refresh_token,
      user_id: (d.user && d.user.id) || uid, expires_at: Date.now() + (d.expires_in || 3600) * 1000
    };
    writeSession(state.session);
  }
  function refresh() {
    if (!state.session || state.session.expires_at - Date.now() > 60000) return Promise.resolve();
    return authPost('/auth/v1/token?grant_type=refresh_token', { refresh_token: state.session.refresh_token })
      .then(function (d) { takeSession(d, state.session.user_id); });
  }

  // One request with the signed-in token. opts: json (body as JSON), raw (body as is), headers, blob (return a Blob).
  function request(method, path, opts) {
    opts = opts || {};
    return refresh().then(function () {
      var h = { apikey: CFG.key, Authorization: 'Bearer ' + state.session.access_token };
      if (opts.json !== undefined) h['Content-Type'] = 'application/json';
      Object.keys(opts.headers || {}).forEach(function (k) { h[k] = opts.headers[k]; });
      var body = opts.raw !== undefined ? opts.raw : (opts.json !== undefined ? JSON.stringify(opts.json) : undefined);
      return fetch(CFG.url + path, { method: method, headers: h, body: body }).then(function (res) {
        if (res.status === 401 && !opts.retried && state.session) {
          return authPost('/auth/v1/token?grant_type=refresh_token', { refresh_token: state.session.refresh_token })
            .then(function (d) {
              takeSession(d, state.session.user_id);
              return request(method, path, { json: opts.json, raw: opts.raw, headers: opts.headers, blob: opts.blob, retried: true });
            });
        }
        return opts.blob && res.ok ? res.blob() : parse(res);
      });
    });
  }

  /* ---------- Sign-in ---------- */
  // The family members, from the database. Any signed-in person can read them, linked or not.
  function loadPeople() {
    return request('GET', '/rest/v1/family_members?select=id,name,avatar&order=display_order.asc,name.asc')
      .then(function (m) {
        state.members = (m || []).map(function (x) { return { id: x.id, name: x.name, icon: x.avatar || '🙂' }; });
        writeCache(state.members);
        return state.members.slice();
      });
  }
  function loadMember() {
    return loadPeople().catch(function (e) {
      state.error = 'Could not load people: ' + e.message;
    }).then(function () {
      return request('GET', '/rest/v1/listen_members?select=family_member_id&user_id=eq.' + encodeURIComponent(state.session.user_id))
        .then(function (rows) {
          if (!rows || !rows.length) {
            state.memberId = null; state.status = 'not-linked';
            state.error = 'This sign-in is not linked to a family member yet. Ask Jimmy to link it.';
            return;
          }
          state.memberId = rows[0].family_member_id; state.status = 'member';
          state.error = '';
        });
    });
  }
  function signIn(email, password) {
    state.error = '';
    return authPost('/auth/v1/token?grant_type=password', { email: email, password: password })
      .then(function (d) { takeSession(d, null); return loadMember(); })
      .catch(function (e) {
        state.session = null; writeSession(null);
        state.status = 'error'; state.error = e.message;
        throw e;
      });
  }
  function signOut() {
    state.session = null; state.memberId = null; state.members = [];
    state.status = 'guest'; state.error = ''; writeSession(null);
  }
  function init() {
    state.session = readSession();
    if (!state.session) return Promise.resolve();
    state.members = readCache();
    return loadMember().catch(function (e) { state.status = 'error'; state.error = e.message; });
  }

  /* ---------- Sayings (shared list) ---------- */
  function pullSayings() {
    return request('GET', '/rest/v1/listen_sayings?select=id,emoji,text,stock,sort_order&order=sort_order.asc');
  }
  // Upserts the local list, then removes remote sayings that are no longer in it.
  function pushSayings(list) {
    if (!list.length) return Promise.resolve();
    var now = new Date().toISOString();
    var rows = list.map(function (s, i) {
      return { id: s.id, emoji: s.emoji, text: s.text, stock: !!s.stock, sort_order: i, updated_at: now };
    });
    var ids = list.map(function (s) { return encodeURIComponent(s.id); }).join(',');
    return request('POST', '/rest/v1/listen_sayings?on_conflict=id', {
      json: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
    }).then(function () {
      return request('DELETE', '/rest/v1/listen_sayings?id=not.in.(' + ids + ')', { headers: { Prefer: 'return=minimal' } });
    });
  }

  /* ---------- Recordings ---------- */
  function clipIndex() {
    return request('GET', '/rest/v1/listen_clips?select=member_id,saying_id,layer,storage_path');
  }
  function extFor(type) {
    if (/mp4|m4a|aac/.test(type)) return 'm4a';
    if (/ogg/.test(type)) return 'ogg';
    return 'webm';
  }
  // Uploads one recording to the signed-in member's folder, then records it in listen_clips.
  function uploadClip(memberId, sayingId, layer, blob) {
    var type = (blob.type || 'audio/webm').split(';')[0];
    var path = memberId + '/' + sayingId + '/' + layer + '.' + extFor(type);
    return request('POST', '/storage/v1/object/' + BUCKET + '/' + path, {
      raw: blob, headers: { 'Content-Type': type, 'x-upsert': 'true' }
    }).then(function () {
      return request('POST', '/rest/v1/listen_clips?on_conflict=member_id,saying_id,layer', {
        json: [{ member_id: memberId, saying_id: sayingId, layer: layer, storage_path: path, made_at: new Date().toISOString() }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
      });
    }).then(function () { return path; });
  }
  function downloadClip(path) {
    return request('GET', '/storage/v1/object/authenticated/' + BUCKET + '/' + path, { blob: true });
  }

  /* ---------- Notes for improvement (shared table gen_notes) ---------- */
  function sendNote(n) {
    var row = {
      identifier: 'LD-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(),
      project: 'Listen to Dad', sub_project: '', status: n.status || 'open',
      description: n.text, item: (n.where && n.where.label) || '', identifiers: {},
      version: n.version || '', noted_at: n.at
    };
    return request('POST', '/rest/v1/gen_notes', { json: [row], headers: { Prefer: 'return=minimal' } });
  }

  /* ---------- Check ---------- */
  function dbCheck() {
    if (!state.session) return Promise.resolve([{ table: '—', ok: false, message: 'Not signed in: this device only.' }]);
    return Promise.all(['listen_members', 'listen_sayings', 'listen_clips', 'gen_notes'].map(function (t) {
      return request('GET', '/rest/v1/' + t + '?select=*&limit=1')
        .then(function () { return { table: t, ok: true, message: 'reachable' }; })
        .catch(function (e) { return { table: t, ok: false, message: e.message }; });
    }));
  }

  window.ListenFamily = {
    init: init, signIn: signIn, signOut: signOut, dbCheck: dbCheck,
    status: function () { return state.status; },
    error: function () { return state.error; },
    memberId: function () { return state.memberId; },
    // Signed in: the family members from the database. Signed out: the last list seen on this device.
    members: function () { return (state.session ? state.members : readCache()).slice(); },
    loadPeople: loadPeople,
    hasSession: function () { return !!state.session; },
    isMember: function () { return state.status === 'member'; },
    pullSayings: pullSayings, pushSayings: pushSayings,
    clipIndex: clipIndex, uploadClip: uploadClip, downloadClip: downloadClip,
    sendNote: sendNote
  };
})();
