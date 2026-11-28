/* Family sign-in and sync for Massage Map. Plain fetch, no library. Publishable key only.
   Email and password are typed in the settings panel and sent once; they are never stored in the page.
   The session token is kept in this tab (sessionStorage) until sign-out.
   Signed in and listed in mm_members: choices, notes and feedback are saved to the family database and
   everyone's choices are read from it. Guests (not signed in) keep everything on this device. */
(function () {
  'use strict';
  var SESSION_KEY = 'mm2.session', CHOICES_LOCAL = 'mm2.ratings', FEEDBACK_LOCAL = 'mm2.feedback';
  var state = { session: null, people: [], person: null, status: 'guest', error: '', choices: null, feedback: null, adjust: null };
  /* One family sign-in can be linked to Ying, Jimmy or both (mm_members). A write is for one person, and only if that person is linked. */
  function canWrite(person) { return state.status === 'member' && state.people.indexOf(person) >= 0; }
  var ADJ_LOCAL = 'mm2.adjust';

  function report(msg) { if (window.MM_logError) window.MM_logError(msg); }
  function readJSON(key, fb) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fb : v; } catch (e) { report('read ' + key + ': ' + e.message); return fb; } }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { report('write ' + key + ': ' + e.message); } }
  function readSession() { try { var s = JSON.parse(sessionStorage.getItem(SESSION_KEY)); return s && s.access_token ? s : null; } catch (e) { return null; } }
  function writeSession(s) { try { if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); else sessionStorage.removeItem(SESSION_KEY); } catch (e) { report('session: ' + e.message); } }
  function cfg() { return window.MM_CONFIG; }

  function authPost(path, body) {
    return fetch(cfg().url + path, { method: 'POST', headers: { apikey: cfg().key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (res) {
        return res.text().then(function (txt) {
          var data = txt ? JSON.parse(txt) : {};
          if (!res.ok) throw new Error(data.error_description || data.msg || data.message || ('HTTP ' + res.status));
          return data;
        });
      });
  }
  function takeSession(d, userId) {
    state.session = { access_token: d.access_token, refresh_token: d.refresh_token, user_id: (d.user && d.user.id) || userId, expires_at: Date.now() + (d.expires_in || 3600) * 1000 };
    writeSession(state.session);
  }
  function refreshIfNeeded() {
    if (!state.session || state.session.expires_at - Date.now() > 60000) return Promise.resolve();
    return authPost('/auth/v1/token?grant_type=refresh_token', { refresh_token: state.session.refresh_token }).then(function (d) { takeSession(d, state.session.user_id); });
  }
  function api(path, opts, retried) {
    opts = opts || {};
    return refreshIfNeeded().then(function () {
      var headers = { apikey: cfg().key, Authorization: 'Bearer ' + state.session.access_token, 'Content-Type': 'application/json' };
      Object.keys(opts.headers || {}).forEach(function (k) { headers[k] = opts.headers[k]; });
      return fetch(cfg().url + path, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
        .then(function (res) {
          if (res.status === 401 && !retried && state.session) {
            return authPost('/auth/v1/token?grant_type=refresh_token', { refresh_token: state.session.refresh_token })
              .then(function (d) { takeSession(d, state.session.user_id); return api(path, opts, true); });
          }
          return res.text().then(function (txt) {
            var data = txt ? JSON.parse(txt) : null;
            if (!res.ok) throw new Error((data && (data.message || data.msg || data.error)) || ('HTTP ' + res.status));
            return data;
          });
        });
    });
  }

  function loadMember() {
    return api('/rest/v1/mm_members?select=person&user_id=eq.' + encodeURIComponent(state.session.user_id)).then(function (rows) {
      state.people = (rows || []).map(function (r) { return r.person; });
      state.person = state.people.length ? state.people.join(' & ') : null;
      state.status = state.people.length ? 'member' : 'not-member';
    });
  }
  function loadShared() {
    if (state.status !== 'member') { state.choices = null; state.feedback = null; state.adjust = null; return Promise.resolve(); }
    return Promise.all([
      api('/rest/v1/mm_choices?select=person,part_id,verdict,notes,updated_at'),
      api('/rest/v1/mm_feedback?select=id,person,text,page,part,version,status,noted_at&order=noted_at.desc'),
      api('/rest/v1/mm_adjust?select=person,part_id,dx,dy,s')
    ]).then(function (r) { state.choices = r[0] || []; state.feedback = r[1] || []; state.adjust = r[2] || []; });
  }
  function signIn(email, password) {
    state.error = '';
    return authPost('/auth/v1/token?grant_type=password', { email: email, password: password })
      .then(function (d) { takeSession(d, null); return loadMember(); })
      .then(loadShared)
      .catch(function (e) { state.error = e.message; state.status = state.session ? 'error' : 'guest'; report('sign-in: ' + e.message); throw e; });
  }
  function signOut() {
    state.session = null; state.people = []; state.person = null; state.status = 'guest'; state.error = ''; state.choices = null; state.feedback = null;
    writeSession(null);
  }
  function init() {
    state.session = readSession();
    if (!state.session) return Promise.resolve();
    return loadMember().then(loadShared).catch(function (e) { state.status = 'error'; state.error = e.message; report('family: ' + e.message); });
  }

  /* Choices and notes: write to the database when signed in, otherwise to this device */
  function choicesAll() {
    var local = readJSON(CHOICES_LOCAL, {}) || {};
    if (state.status === 'member' && state.choices) {
      var out = {};
      state.choices.forEach(function (c) { out[c.person] = out[c.person] || {}; out[c.person][c.part_id] = { verdict: c.verdict, notes: c.notes || '' }; });
      return out;
    }
    return local;
  }
  function choiceOf(person, part) { return Object.assign({ verdict: null, notes: '' }, (choicesAll()[person] || {})[part] || {}); }
  function saveChoice(person, part, patch) {
    var local = readJSON(CHOICES_LOCAL, {}) || {};
    local[person] = local[person] || {};
    local[person][part] = Object.assign({ verdict: null, notes: '' }, local[person][part] || {}, patch);
    writeJSON(CHOICES_LOCAL, local);
    if (canWrite(person)) {
      var row = { user_id: state.session.user_id, person: person, part_id: part, verdict: local[person][part].verdict, notes: local[person][part].notes, updated_at: new Date().toISOString() };
      return api('/rest/v1/mm_choices?on_conflict=person,part_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: [row] })
        .then(loadShared).catch(function (e) { report('save choice: ' + e.message); state.error = e.message; });
    }
    return Promise.resolve();
  }

  /* Spot adjustments: nudge (dx, dy) and dot size (s) per person and spot. Members save to mm_adjust. */
  function adjustOf(person, part) {
    if (state.status !== 'member' || !state.adjust) return null;
    var hit = state.adjust.filter(function (r) { return r.person === person && r.part_id === part; })[0];
    return hit ? MM.cleanAdjust({ dx: hit.dx, dy: hit.dy, s: hit.s }) : null;
  }
  function saveAdjust(person, part, value) {
    if (value && !MM.cleanAdjust(value)) return Promise.resolve();
    if (canWrite(person)) {
      if (!value) {
        return api('/rest/v1/mm_adjust?person=eq.' + encodeURIComponent(person) + '&part_id=eq.' + encodeURIComponent(part), { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
          .then(loadShared).catch(function (e) { report('reset adjustment: ' + e.message); state.error = e.message; });
      }
      var row = { user_id: state.session.user_id, person: person, part_id: part, dx: value.dx, dy: value.dy, s: value.s, updated_at: new Date().toISOString() };
      return api('/rest/v1/mm_adjust?on_conflict=person,part_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: [row] })
        .then(loadShared).catch(function (e) { report('save adjustment: ' + e.message); state.error = e.message; });
    }
    return Promise.resolve();
  }

  /* Feedback notes */
  function feedbackList() {
    if (state.status === 'member' && state.feedback) return state.feedback;
    return readJSON(FEEDBACK_LOCAL, []) || [];
  }
  function addFeedback(person, text, page, part, version) {
    var local = readJSON(FEEDBACK_LOCAL, []) || [];
    var row = { id: 'f-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), person: person, text: text, page: page, part: part, version: version, status: 'open', noted_at: new Date().toISOString() };
    local.unshift(row); writeJSON(FEEDBACK_LOCAL, local);
    if (canWrite(person)) {
      var dbrow = Object.assign({}, row, { user_id: state.session.user_id }); delete dbrow.id;
      return api('/rest/v1/mm_feedback', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: [dbrow] })
        .then(loadShared).catch(function (e) { report('feedback: ' + e.message); state.error = e.message; });
    }
    return Promise.resolve();
  }

  function dbCheck() {
    if (!state.session) return Promise.resolve([{ table: '—', ok: false, message: 'Not signed in: this device only.' }]);
    return Promise.all(['mm_members', 'mm_choices', 'mm_feedback', 'mm_adjust'].map(function (t) {
      return api('/rest/v1/' + t + '?select=*&limit=1').then(function () { return { table: t, ok: true, message: 'reachable' }; })
        .catch(function (e) { return { table: t, ok: false, message: e.message }; });
    }));
  }

  window.MM_FAMILY = {
    init: init, signIn: signIn, signOut: signOut, dbCheck: dbCheck,
    status: function () { return state.status; }, person: function () { return state.person; }, error: function () { return state.error; },
    choiceOf: choiceOf, saveChoice: saveChoice, choicesAll: choicesAll,
    adjustOf: adjustOf, saveAdjust: saveAdjust, ADJ_LOCAL: ADJ_LOCAL,
    feedbackList: feedbackList, addFeedback: addFeedback
  };
})();
