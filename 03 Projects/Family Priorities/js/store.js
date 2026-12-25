/* Family Priorities: data layer. window.FP.store (contract in schematic.md). Plain ES5, no libraries. */
(function () {
  'use strict';
  window.FP = window.FP || {};
  var CFG = window.FP_CONFIG || {};

  /* ---------- environment ---------- */
  var DEMO = false;
  try { DEMO = /[?&]demo=1(&|$)/.test((window.location && window.location.search) || (typeof location !== 'undefined' ? location.search : '')); } catch (e0) { DEMO = false; }

  var LS = null;
  try { LS = window.localStorage || null; } catch (e1) { LS = null; }
  var memKv = {};
  var kv = {
    getRaw: function (k) {
      if (DEMO) return Object.prototype.hasOwnProperty.call(memKv, k) ? memKv[k] : null;
      try { var v = LS ? LS.getItem('fp.' + k) : null; return v === undefined ? null : v; } catch (e) { return null; }
    },
    setRaw: function (k, v) {
      if (DEMO) { memKv[k] = String(v); return; }
      try { if (LS) LS.setItem('fp.' + k, String(v)); } catch (e) { emitError('save on this device', e); }
    },
    del: function (k) {
      if (DEMO) { delete memKv[k]; return; }
      try { if (LS) LS.removeItem('fp.' + k); } catch (e) { /* ignore */ }
    },
    get: function (k, dflt) {
      var raw = kv.getRaw(k);
      if (raw === null) return dflt;
      try { return JSON.parse(raw); } catch (e) { return dflt; }
    },
    set: function (k, v) { kv.setRaw(k, JSON.stringify(v)); }
  };

  /* ---------- small helpers ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr() { return dateStr(new Date()); }
  function addDays(s, n) {
    var p = String(s).split('-');
    return dateStr(new Date(+p[0], +p[1] - 1, +p[2] + n));
  }
  function nowIso() { return new Date().toISOString(); }
  function ms(s) { var t = Date.parse(s); return isNaN(t) ? 0 : t; }
  function clone(o) { return o && typeof o === 'object' ? JSON.parse(JSON.stringify(o)) : o; }
  function rnd() { return Math.random().toString(36).slice(2, 12); }
  function uuid() {
    try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch (e) { /* fall through */ }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function isLoc(id) { return typeof id === 'string' && id.indexOf('loc-') === 0; }
  function newId() { return mode === 'device' ? 'loc-' + rnd() : uuid(); }
  function fail(msg, where) { var e = new Error(msg); e.where = where || 'store'; return Promise.reject(e); }

  /* ---------- events and errors ---------- */
  var handlers = { change: [], status: [], error: [] };
  var errors = [];
  function on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); }
  function off(ev, fn) {
    var a = handlers[ev] || [];
    for (var i = a.length - 1; i >= 0; i--) if (a[i] === fn) a.splice(i, 1);
  }
  function emit(ev, arg) {
    var a = (handlers[ev] || []).slice();
    for (var i = 0; i < a.length; i++) { try { a[i](arg); } catch (e) { /* a listener must not break the store */ } }
  }
  function emitError(where, err) {
    var e = err instanceof Error ? err : new Error(String(err));
    e.where = where;
    errors.push({ at: nowIso(), where: where, message: e.message });
    if (errors.length > 100) errors.shift();
    emit('error', e);
    return e;
  }

  /* ---------- column mapping (camelCase <-> snake_case), one table ---------- */
  /* [camel, snake, type] types: s string, n number, d date, t timestamp, b boolean */
  var MAP = {
    fp_lists: [['id', 'id', 's'], ['name', 'name', 's'], ['emoji', 'emoji', 's'], ['displayOrder', 'display_order', 'n'], ['createdAt', 'created_at', 't']],
    fp_tasks: [['id', 'id', 's'], ['title', 'title', 's'], ['notes', 'notes', 's'], ['listId', 'list_id', 's'], ['owner', 'owner', 's'],
      ['createdBy', 'created_by', 's'], ['status', 'status', 's'], ['handoffFrom', 'handoff_from', 's'], ['handoffAt', 'handoff_at', 't'],
      ['sortKey', 'sort_key', 'n'], ['dueDate', 'due_date', 'd'], ['startDate', 'start_date', 'd'], ['endDate', 'end_date', 'd'],
      ['estHours', 'est_hours', 'n'], ['priority', 'priority', 'n'], ['price', 'price', 'n'], ['forTag', 'for_tag', 's'],
      ['snoozedUntil', 'snoozed_until', 'd'], ['closedReason', 'closed_reason', 's'], ['closedAt', 'closed_at', 't'],
      ['createdAt', 'created_at', 't'], ['updatedAt', 'updated_at', 't']],
    fp_messages: [['id', 'id', 's'], ['taskId', 'task_id', 's'], ['author', 'author', 's'], ['body', 'body', 's'], ['createdAt', 'created_at', 't']],
    fp_shopping: [['id', 'id', 's'], ['name', 'name', 's'], ['quantity', 'quantity', 's'], ['ticked', 'ticked', 'b'], ['addedBy', 'added_by', 's'], ['createdAt', 'created_at', 't']],
    family_members: [['name', 'name', 's'], ['avatar', 'avatar', 's'], ['color', 'color', 's'], ['role', 'role', 's']]
  };
  var SERVER_SET = { id: 1, createdAt: 1, updatedAt: 1 };
  function cleanVal(type, v) {
    if (v === undefined || v === null || v === '') return type === 'b' ? false : null;
    if (type === 'n') { var n = Number(v); return isNaN(n) ? null : n; }
    if (type === 'b') return !!v;
    return String(v);
  }
  function fromRow(table, row) {
    var o = {}, m = MAP[table];
    for (var i = 0; i < m.length; i++) o[m[i][0]] = cleanVal(m[i][2], row[m[i][1]]);
    return o;
  }
  /* keys: array of camel keys to include (default all but server-set ones); withId adds id */
  function toRow(table, obj, keys, withId) {
    var m = MAP[table], r = {};
    for (var i = 0; i < m.length; i++) {
      var k = m[i][0];
      if (keys && keys.indexOf(k) < 0) continue;
      if (SERVER_SET[k] && !(k === 'id' && withId)) continue;
      if (!keys && k === 'id' && !withId) continue;
      r[m[i][1]] = cleanVal(m[i][2], obj[k]);
    }
    return r;
  }
  function typeOf(table, k) {
    var m = MAP[table];
    for (var i = 0; i < m.length; i++) if (m[i][0] === k) return m[i][2];
    return null;
  }

  /* ---------- state ---------- */
  var DEFAULT_LISTS = [['Home: daily living', '\uD83C\uDFE0'], ['Home: garden', '\uD83C\uDF31'], ['Home: repair', '\uD83D\uDD27'], ['Work', '\uD83D\uDCBC'],
    ['Children', '\uD83E\uDDD2'], ['Purchases', '\uD83D\uDECD\uFE0F'], ['Gifts', '\uD83C\uDF81']];
  var DEFAULT_MEMBERS = [{ name: 'Alex', avatar: '\uD83D\uDE42', color: '#5b8a8a', role: 'parent' }, { name: 'Sam', avatar: '\uD83D\uDE0A', color: '#8a7a5b', role: 'parent' }];
  var DEFAULT_SETTINGS = { showAll: false, dueWindowDays: 3, showErrors: false };

  var mode = 'device';
  var session = null;           /* { token, refresh, uid, email } */
  var members = [];
  var lists = [], tasksA = [], msgs = [], shop = [];
  var queue = [];
  var loadedTasks = {};         /* task ids whose messages were loaded one by one */
  var pollTimer = null, refreshTimer = null, initP = null;
  var flushP = null, needRevert = false;

  function setMode(m) {
    if (m === mode) return;
    mode = m; emit('status', { mode: mode, user: user() });
  }
  function user() { return session && session.email ? { email: session.email } : (session ? { email: '' } : null); }

  function roster() { return members.length ? members : (kv.get('roster', null) || DEFAULT_MEMBERS); }
  function hasMember(n) { var r = roster(); for (var i = 0; i < r.length; i++) if (r[i].name === n) return true; return false; }

  /* ---------- persistence of the local copy ---------- */
  function save() {
    if (DEMO) return;
    if (mode === 'device') kv.set('device', { lists: lists, tasks: tasksA, messages: msgs, shopping: shop });
    else kv.set('cache', { members: members, lists: lists, tasks: tasksA, messages: msgs, shopping: shop });
  }
  function saveQueue() { if (!DEMO) kv.set('queue', queue.map(function (o) { return { k: o.k, t: o.t, id: o.id, row: o.row }; })); }
  function loadDevice() {
    var d = kv.get('device', null);
    members = [];
    if (d) { lists = d.lists || []; tasksA = d.tasks || []; msgs = d.messages || []; shop = d.shopping || []; }
    else { lists = []; tasksA = []; msgs = []; shop = []; }
    if (!lists.length && !d) {
      lists = DEFAULT_LISTS.map(function (l, i) { return { id: 'loc-list-' + (i + 1), name: l[0], emoji: l[1], displayOrder: i + 1, createdAt: nowIso() }; });
      kv.set('device', { lists: lists, tasks: tasksA, messages: msgs, shopping: shop });
    }
  }
  function loadCache() {
    var c = kv.get('cache', null);
    if (!c) return;
    members = c.members || []; lists = c.lists || []; tasksA = c.tasks || []; msgs = c.messages || []; shop = c.shopping || [];
  }

  /* ---------- demo data (memory only) ---------- */
  function buildDemo() {
    var t = todayStr(), now = Date.now();
    function ago(h) { return new Date(now - h * 3600000).toISOString(); }
    members = clone(DEFAULT_MEMBERS);
    lists = DEFAULT_LISTS.map(function (l, i) { return { id: 'loc-list-' + (i + 1), name: l[0], emoji: l[1], displayOrder: i + 1, createdAt: ago(500) }; });
    function mk(n, title, owner, o) {
      var base = { id: 'loc-demo-' + n, title: title, notes: null, listId: null, owner: owner, createdBy: owner, status: 'open', handoffFrom: null, handoffAt: null,
        sortKey: n, dueDate: null, startDate: null, endDate: null, estHours: null, priority: null, price: null, forTag: null, snoozedUntil: null,
        closedReason: null, closedAt: null, createdAt: ago(100 - n), updatedAt: ago(100 - n) };
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) base[k] = o[k];
      return base;
    }
    tasksA = [
      mk(1, 'Book the boiler service', 'Alex', { listId: 'loc-list-3', dueDate: addDays(t, 1), notes: 'Ask for a morning slot.' }),
      mk(2, 'Order school shoes', 'Alex', { listId: 'loc-list-5', price: 45, forTag: 'Mia', sortKey: 2 }),
      mk(3, 'Plan the vegetable beds', 'Alex', { listId: 'loc-list-2', priority: 2, estHours: 3, sortKey: 3 }),
      mk(4, 'Renew car insurance', 'Alex', { listId: 'loc-list-1', dueDate: addDays(t, 12), sortKey: 4, priority: 5 }),
      mk(5, 'Call the dentist about Tom', 'Sam', { listId: 'loc-list-5', dueDate: addDays(t, -1), sortKey: 1, forTag: 'Tom' }),
      mk(6, 'Birthday gift for Grandma', 'Sam', { listId: 'loc-list-7', dueDate: addDays(t, 2), sortKey: 2, price: 30 }),
      mk(7, 'Fix the garden gate', 'Sam', { listId: 'loc-list-3', sortKey: 3, estHours: 2 }),
      mk(8, 'Send the tax papers', 'Alex', { listId: 'loc-list-4', status: 'pending', handoffFrom: 'Sam', handoffAt: ago(3), sortKey: 0, notes: 'The folder is on the shelf.' }),
      mk(9, 'Old curtains to charity', 'Sam', { listId: 'loc-list-1', status: 'completed', closedAt: ago(30), closedReason: 'Dropped off', sortKey: 9 })
    ];
    msgs = [
      { id: 'loc-dm-1', taskId: 'loc-demo-8', author: 'Sam', body: 'Could you take this one? I am away on Friday.', createdAt: ago(3) },
      { id: 'loc-dm-2', taskId: 'loc-demo-1', author: 'Sam', body: 'The number is on the fridge.', createdAt: ago(20) },
      { id: 'loc-dm-3', taskId: 'loc-demo-1', author: 'Alex', body: 'Thanks, calling tomorrow.', createdAt: ago(19) },
      { id: 'loc-dm-4', taskId: 'loc-demo-6', author: 'Alex', body: 'Maybe a scarf?', createdAt: ago(8) }
    ];
    shop = [
      { id: 'loc-ds-1', name: 'Milk', quantity: '2', ticked: false, addedBy: 'Alex', createdAt: ago(5) },
      { id: 'loc-ds-2', name: 'Bread', quantity: null, ticked: false, addedBy: 'Sam', createdAt: ago(4) },
      { id: 'loc-ds-3', name: 'Lightbulbs', quantity: '4', ticked: true, addedBy: 'Sam', createdAt: ago(3) },
      { id: 'loc-ds-4', name: 'Birthday card', quantity: null, ticked: false, addedBy: 'Alex', createdAt: ago(2) }
    ];
  }

  /* ---------- settings, me, partner ---------- */
  function setting(key) {
    var s = kv.get('settings', {});
    if (s && Object.prototype.hasOwnProperty.call(s, key)) return s[key];
    return DEFAULT_SETTINGS[key];
  }
  function setSetting(key, value) {
    var s = kv.get('settings', {}) || {};
    s[key] = value; kv.set('settings', s);
    emit('change', { what: 'setting', key: key });
  }
  function windowDays() { var n = Number(setting('dueWindowDays')); return isNaN(n) || n < 0 ? 3 : n; }
  function me() {
    var n = kv.get('me', null);
    if (!n && DEMO) n = 'Alex';
    return n && hasMember(n) ? n : null;
  }
  function partner() {
    var m = me();
    if (!m) return null;
    var p = kv.get('partner', null);
    if (!p && DEMO) p = 'Sam';
    if (p && p !== m && hasMember(p)) return p;
    var r = roster(), i;
    for (i = 0; i < r.length; i++) if (r[i].name !== m && r[i].role === 'parent') return r[i].name;
    for (i = 0; i < r.length; i++) if (r[i].name !== m) return r[i].name;
    return null;
  }
  function setMe(name) {
    kv.set('me', name || null);
    if (name && kv.get('partner', null) === name) kv.set('partner', null);
    emit('change', { what: 'me' });
  }
  function setPartner(name) { kv.set('partner', name || null); emit('change', { what: 'partner' }); }

  /* ---------- network ---------- */
  function headers(prefer) {
    var h = { apikey: CFG.key, 'Content-Type': 'application/json' };
    if (session && session.token) h.Authorization = 'Bearer ' + session.token;
    if (prefer) h.Prefer = prefer;
    return h;
  }
  function httpError(res, where) {
    return res.text().then(function (t) {
      var e = new Error(where + ': HTTP ' + res.status + ' ' + String(t).slice(0, 160));
      e.where = where; e.status = res.status;
      e.retry = res.status >= 500 || res.status === 408 || res.status === 429;
      throw e;
    });
  }
  function netError(err, where) {
    var e = new Error(where + ': network ' + (err && err.message ? err.message : 'failed'));
    e.where = where; e.network = true; e.retry = true;
    return e;
  }
  function request(method, path, body, prefer, retried) {
    var where = method + ' ' + path.split('?')[0];
    var opts = { method: method, headers: headers(prefer) };
    if (body !== undefined) opts.body = JSON.stringify(body);
    return fetch(CFG.url + '/rest/v1/' + path, opts).then(function (res) {
      if (res.status === 401 && !retried && session && session.refresh) {
        return refreshSession().then(function () { return request(method, path, body, prefer, true); });
      }
      if (!res.ok) return httpError(res, where);
      if (res.status === 204) return [];
      return res.text().then(function (t) { return t ? JSON.parse(t) : []; });
    }, function (err) { throw netError(err, where); });
  }
  function dbGet(path) { return request('GET', path); }

  var refreshP = null;
  function refreshSession() {
    if (refreshP) return refreshP;
    if (!session || !session.refresh) return Promise.reject(new Error('no session'));
    refreshP = fetch(CFG.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh })
    }).then(function (res) {
      if (!res.ok) {
        var e = new Error('refresh: HTTP ' + res.status); e.where = 'refresh sign-in'; e.status = res.status; e.retry = res.status >= 500;
        throw e;
      }
      return res.json();
    }, function (err) { throw netError(err, 'refresh sign-in'); }).then(function (data) {
      session.token = data.access_token;
      session.refresh = data.refresh_token || session.refresh;
      if (data.user) { session.uid = data.user.id; session.email = data.user.email || session.email; }
      kv.set('session', { refresh: session.refresh, uid: session.uid, email: session.email });
      refreshP = null;
    }, function (e) {
      refreshP = null;
      if (!e.network && !e.retry) dropSession(e);
      throw e;
    });
    return refreshP;
  }
  function dropSession(e) {
    session = null; kv.del('session'); kv.del('cache');
    stopTimers();
    queue = []; saveQueue();
    loadDevice();
    setMode('device');
    if (e) emitError('sign-in expired', e);
    emit('change', { what: 'signout' });
  }

  /* ---------- write queue ---------- */
  function mergeServer(table, id, rows) {
    if (!rows || !rows.length) return;
    var r = fromRow(table, rows[0]), arr = table === 'fp_tasks' ? tasksA : table === 'fp_messages' ? msgs : table === 'fp_shopping' ? shop : lists;
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) {
      if (r.createdAt) arr[i].createdAt = r.createdAt;
      if (r.updatedAt && table === 'fp_tasks') arr[i].updatedAt = r.updatedAt;
      return;
    }
  }
  function sendOp(op) {
    if (op.k === 'ins') {
      return request('POST', op.t, op.row, 'return=representation').then(function (rows) { mergeServer(op.t, op.id, rows); }, function (e) {
        if (e.status === 409) return; /* already stored by an earlier try whose answer was lost */
        throw e;
      });
    }
    if (op.k === 'upd') return request('PATCH', op.t + '?id=eq.' + encodeURIComponent(op.id), op.row, 'return=representation').then(function (rows) { mergeServer(op.t, op.id, rows); });
    return request('DELETE', op.t + '?id=eq.' + encodeURIComponent(op.id), undefined, 'return=minimal').then(function () { return null; });
  }
  function flush() {
    if (mode === 'device' || DEMO) return Promise.resolve();
    if (flushP) return flushP;
    var stopped = false;
    function step() {
      if (!queue.length) return Promise.resolve();
      var go = session && session.token ? Promise.resolve() : (session && session.refresh ? refreshSession() : Promise.reject(netError(new Error('no token'), 'flush')));
      return go.then(function () { return sendOp(queue[0]); }).then(function () {
        queue.shift(); saveQueue(); setMode('live'); return step();
      }, function (e) {
        if (!session) { stopped = true; return; }
        if (e.network || e.retry) { stopped = true; setMode('offline'); return; }
        var op = queue.shift(); if (op) op.err = e;
        saveQueue(); needRevert = true; emitError(e.where || 'save', e);
        return step();
      });
    }
    flushP = step().then(function () {
      flushP = null;
      if (!stopped && queue.length) return flush();
      if (needRevert && !queue.length) { needRevert = false; return pull(true).then(null, function () { /* offline: keep what we have */ }); }
    }, function (e) { flushP = null; emitError('save', e); });
    return flushP;
  }
  function commit(ops, result) {
    save();
    emit('change', { what: 'data' });
    if (mode === 'device' || DEMO) return Promise.resolve(result);
    for (var i = 0; i < ops.length; i++) queue.push(ops[i]);
    saveQueue();
    if (mode === 'offline') { flush(); return Promise.resolve(result); }
    return flush().then(function () {
      for (var j = 0; j < ops.length; j++) if (ops[j].err) throw ops[j].err;
      return result;
    });
  }

  /* ---------- pulling from the database ---------- */
  function sortById(a) { return a.slice().sort(function (x, y) { return x.id < y.id ? -1 : x.id > y.id ? 1 : 0; }); }
  function sig() { return JSON.stringify([members, sortById(lists), sortById(tasksA), sortById(msgs), sortById(shop)]); }
  function fetchAll() {
    return Promise.all([
      dbGet('family_members?select=name,avatar,color,role&order=display_order.asc'),
      dbGet('fp_lists?select=*&order=display_order.asc'),
      dbGet('fp_tasks?select=*&order=created_at.asc'),
      dbGet('fp_messages?select=*&order=created_at.desc&limit=500'),
      dbGet('fp_shopping?select=*&order=created_at.asc')
    ]);
  }
  function pull(force) {
    var before = sig();
    return fetchAll().then(function (r) {
      var fetchedIds = {};
      var newMsgs = r[3].map(function (x) { return fromRow('fp_messages', x); }).reverse();
      newMsgs.forEach(function (m) { fetchedIds[m.id] = 1; });
      msgs.forEach(function (m) { if (loadedTasks[m.taskId] && !fetchedIds[m.id]) newMsgs.push(m); });
      newMsgs.sort(function (a, b) { return ms(a.createdAt) - ms(b.createdAt); });
      members = r[0].map(function (x) { return fromRow('family_members', x); });
      lists = r[1].map(function (x) { return fromRow('fp_lists', x); });
      tasksA = r[2].map(function (x) { return fromRow('fp_tasks', x); });
      msgs = newMsgs;
      shop = r[4].map(function (x) { return fromRow('fp_shopping', x); });
      if (members.length) kv.set('roster', members);
      setMode('live');
      var changed = sig() !== before;
      if (changed) save();
      if (changed || force) emit('change', { what: 'pull' });
    }, function (e) {
      if (e.network || e.retry) { setMode('offline'); return; }
      emitError(e.where || 'load', e); throw e;
    });
  }
  function poll() {
    if (DEMO || !session || mode === 'device') return;
    try { if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return; } catch (e) { return; }
    if (flushP) return;
    var go = session.token ? Promise.resolve() : refreshSession();
    go.then(function () { return queue.length ? flush() : null; }).then(function () {
      if (!queue.length && !flushP) return pull(false);
    }).then(null, function (e) { if (e && !e.network && !e.retry) emitError(e.where || 'refresh', e); else setMode('offline'); });
  }
  function startTimers() {
    stopTimers();
    pollTimer = setInterval(poll, 20000);
    refreshTimer = setInterval(function () { if (session) refreshSession().then(null, function (e) { if (e.network || e.retry) setMode('offline'); }); }, 50 * 60 * 1000);
  }
  function stopTimers() {
    if (pollTimer) clearInterval(pollTimer);
    if (refreshTimer) clearInterval(refreshTimer);
    pollTimer = refreshTimer = null;
  }

  /* ---------- device -> database migration (once, at sign-in) ---------- */
  function migrate() {
    var d = kv.get('device', null);
    if (!d) return Promise.resolve();
    var dl = d.lists || [], dt = (d.tasks || []).filter(function (t) { return isLoc(t.id); });
    var dm = (d.messages || []).filter(function (m) { return isLoc(m.id); });
    var ds = (d.shopping || []).filter(function (s) { return isLoc(s.id); });
    if (!dt.length && !dm.length && !ds.length && !dl.length) { kv.del('device'); return Promise.resolve(); }
    var names = {}, mem = me(), srvLists = [], rosterNames;
    return Promise.all([dbGet('family_members?select=name,avatar,color,role&order=display_order.asc'), dbGet('fp_lists?select=*&order=display_order.asc')]).then(function (r) {
      members = r[0].map(function (x) { return fromRow('family_members', x); });
      rosterNames = {}; members.forEach(function (m) { rosterNames[m.name] = 1; });
      var fallback = (mem && rosterNames[mem]) ? mem : (members[0] ? members[0].name : null);
      function nm(n) { return n && rosterNames[n] ? n : fallback; }
      srvLists = r[1].map(function (x) { return fromRow('fp_lists', x); });
      var listMap = {}, missing = [];
      dl.forEach(function (l) {
        var f = null; srvLists.forEach(function (s) { if (s.name === l.name) f = s; });
        if (f) listMap[l.id] = f.id; else missing.push(l);
      });
      var maxOrder = 0; srvLists.forEach(function (s) { if (s.displayOrder > maxOrder) maxOrder = s.displayOrder; });
      var insLists = missing.length ? request('POST', 'fp_lists', missing.map(function (l, i) { return { name: l.name, emoji: l.emoji || null, display_order: maxOrder + i + 1 }; }), 'return=representation') : Promise.resolve([]);
      return insLists.then(function (rows) {
        rows.forEach(function (row, i) { listMap[missing[i].id] = row.id; });
        var tsorted = dt.slice().sort(function (a, b) { return a.sortKey - b.sortKey; });
        var rowsT = tsorted.map(function (t) {
          var row = toRow('fp_tasks', t);
          row.owner = nm(t.owner); row.created_by = nm(t.createdBy);
          row.handoff_from = t.handoffFrom && rosterNames[t.handoffFrom] ? t.handoffFrom : null;
          if (!row.handoff_from) { row.handoff_at = null; if (row.status === 'pending') row.status = 'open'; }
          row.list_id = t.listId && listMap[t.listId] ? listMap[t.listId] : null;
          return row;
        });
        return (rowsT.length ? request('POST', 'fp_tasks', rowsT, 'return=representation') : Promise.resolve([])).then(function (ins) {
          var taskMap = {};
          ins.forEach(function (row, i) { taskMap[tsorted[i].id] = row.id; });
          var rowsM = [];
          dm.forEach(function (m) { if (taskMap[m.taskId]) rowsM.push({ task_id: taskMap[m.taskId], author: nm(m.author), body: m.body }); });
          var rowsS = ds.map(function (s) { return { name: s.name, quantity: s.quantity || null, ticked: !!s.ticked, added_by: s.addedBy || null }; });
          return (rowsM.length ? request('POST', 'fp_messages', rowsM, 'return=minimal') : Promise.resolve()).then(function () {
            return rowsS.length ? request('POST', 'fp_shopping', rowsS, 'return=minimal') : null;
          });
        });
      });
    }).then(function () { kv.del('device'); }, function (e) {
      emitError('move device data to the database', e);
    });
  }

  /* ---------- init, sign-in, sign-out ---------- */
  function init() {
    if (initP) return initP;
    if (DEMO) { buildDemo(); mode = 'device'; initP = Promise.resolve(); emit('change', { what: 'init' }); return initP; }
    var saved = kv.get('session', null);
    if (!saved || !saved.refresh) {
      loadDevice(); mode = 'device'; initP = Promise.resolve(); emit('change', { what: 'init' }); return initP;
    }
    session = { token: null, refresh: saved.refresh, uid: saved.uid, email: saved.email || '' };
    queue = kv.get('queue', []) || [];
    loadCache(); mode = 'offline';
    emit('change', { what: 'init' });
    initP = refreshSession().then(function () {
      return migrate();
    }).then(function () {
      return flush();
    }).then(function () {
      startTimers();
      return pull(true);
    }).then(null, function (e) {
      if (session) { startTimers(); setMode('offline'); }
    }).then(function () { emit('status', { mode: mode, user: user() }); });
    return initP;
  }
  function signIn(email, password) {
    if (DEMO) return fail('Sign-in is off in demo mode.', 'sign-in');
    return fetch(CFG.url + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      if (!res.ok) { var e = new Error('Sign-in did not work. Check the email and password.'); e.where = 'sign-in'; e.status = res.status; throw e; }
      return res.json();
    }, function (err) { throw netError(err, 'sign-in'); }).then(function (data) {
      session = { token: data.access_token, refresh: data.refresh_token, uid: data.user && data.user.id, email: (data.user && data.user.email) || email };
      kv.set('session', { refresh: session.refresh, uid: session.uid, email: session.email });
      queue = [];
      mode = 'live';
      return migrate();
    }).then(function () {
      startTimers();
      return pull(true);
    }).then(function () {
      emit('status', { mode: mode, user: user() });
    }, function (e) {
      if (!session) { emitError(e.where || 'sign-in', e); throw e; }
      if (e.network || e.retry) { setMode('offline'); emit('status', { mode: mode, user: user() }); return; }
      emitError(e.where || 'sign-in', e); throw e;
    });
  }
  function signOut() {
    var done = session && queue.length && mode === 'live' ? flush() : Promise.resolve();
    return done.then(function () {
      stopTimers();
      session = null; kv.del('session'); kv.del('cache'); queue = []; saveQueue();
      loadDevice();
      mode = 'device';
      emit('status', { mode: mode, user: null });
      emit('change', { what: 'signout' });
    });
  }

  /* ---------- reading ---------- */
  function findTask(id) { for (var i = 0; i < tasksA.length; i++) if (tasksA[i].id === id) return tasksA[i]; return null; }
  function task(id) { var t = findTask(id); return t ? clone(t) : null; }
  function isOpenish(t) { return t.status === 'open' || t.status === 'pending'; }
  function isSnoozed(t, today) { return !!(t.snoozedUntil && t.snoozedUntil > today); }
  function ordered(owner, listId) {
    var today = todayStr(), lim = addDays(today, windowDays());
    var pend = [], due = [], rest = [];
    for (var i = 0; i < tasksA.length; i++) {
      var t = tasksA[i];
      if (t.owner !== owner || !isOpenish(t) || isSnoozed(t, today)) continue;
      if (listId !== undefined && listId !== null && listId !== '') {
        if (listId === 'none') { if (t.listId) continue; } else if (t.listId !== listId) continue;
      }
      if (t.status === 'pending') pend.push(t);
      else if (t.dueDate && t.dueDate <= lim) due.push(t);
      else rest.push(t);
    }
    function bySort(a, b) { return (a.sortKey - b.sortKey) || (ms(a.createdAt) - ms(b.createdAt)); }
    pend.sort(function (a, b) { return ms(b.handoffAt) - ms(a.handoffAt); });
    due.sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : bySort(a, b); });
    rest.sort(bySort);
    return pend.concat(due, rest).map(clone);
  }
  function topFive(owner) { return ordered(owner).slice(0, 5); }
  function counts() {
    var c = { none: 0 }, today = todayStr(), i;
    for (i = 0; i < lists.length; i++) c[lists[i].id] = 0;
    for (i = 0; i < tasksA.length; i++) {
      var t = tasksA[i];
      if (!isOpenish(t) || isSnoozed(t, today)) continue;
      if (t.listId && c[t.listId] !== undefined) c[t.listId]++; else c.none++;
    }
    return c;
  }
  function done() {
    return tasksA.filter(function (t) { return t.status === 'completed' || t.status === 'abandoned'; })
      .sort(function (a, b) { return ms(b.closedAt) - ms(a.closedAt); }).map(clone);
  }
  function snoozed() {
    var today = todayStr();
    return tasksA.filter(function (t) { return t.status === 'open' && isSnoozed(t, today); }).map(clone);
  }
  function topKey(owner, exceptId) {
    var min = null;
    for (var i = 0; i < tasksA.length; i++) {
      var t = tasksA[i];
      if (t.owner === owner && isOpenish(t) && t.id !== exceptId && (min === null || t.sortKey < min)) min = t.sortKey;
    }
    return min === null ? 0 : min - 1;
  }

  /* ---------- tasks: writing ---------- */
  var TASK_FIELDS = ['title', 'notes', 'listId', 'owner', 'createdBy', 'status', 'handoffFrom', 'handoffAt', 'sortKey', 'dueDate', 'startDate', 'endDate',
    'estHours', 'priority', 'price', 'forTag', 'snoozedUntil', 'closedReason', 'closedAt'];
  function applyPatch(t, patch) {
    var changed = [];
    for (var i = 0; i < TASK_FIELDS.length; i++) {
      var k = TASK_FIELDS[i];
      if (!Object.prototype.hasOwnProperty.call(patch, k)) continue;
      var v = cleanVal(typeOf('fp_tasks', k), patch[k]);
      t[k] = v; changed.push(k);
    }
    if (changed.length) t.updatedAt = nowIso();
    return changed;
  }
  function change(id, patch, extraOps) {
    var t = findTask(id);
    if (!t) return fail('Task not found.', 'task');
    if (Object.prototype.hasOwnProperty.call(patch, 'title') && !String(patch.title || '').trim()) return fail('A task needs a title.', 'task');
    var keys = applyPatch(t, patch);
    var ops = [];
    if (keys.length) ops.push({ k: 'upd', t: 'fp_tasks', id: id, row: toRow('fp_tasks', t, keys) });
    return commit(ops.concat(extraOps || []), clone(t));
  }
  function updateTask(id, patch) { return change(id, patch || {}); }
  function addTask(partial) {
    partial = partial || {};
    var title = String(partial.title || '').trim();
    if (!title) return fail('A task needs a title.', 'addTask');
    var m = me(), owner = partial.owner || m;
    if (!m) return fail('Choose who you are first.', 'addTask');
    if (!owner || !hasMember(owner)) return fail('Unknown owner.', 'addTask');
    var t = { id: newId(), title: title, notes: null, listId: null, owner: owner, createdBy: m, status: 'open', handoffFrom: null, handoffAt: null, sortKey: 0,
      dueDate: null, startDate: null, endDate: null, estHours: null, priority: null, price: null, forTag: null, snoozedUntil: null, closedReason: null, closedAt: null,
      createdAt: nowIso(), updatedAt: nowIso() };
    t.sortKey = topKey(owner);
    for (var i = 0; i < TASK_FIELDS.length; i++) {
      var k = TASK_FIELDS[i];
      if (k === 'title' || k === 'createdBy' || k === 'status' || k === 'owner') continue;
      if (Object.prototype.hasOwnProperty.call(partial, k) && partial[k] !== undefined) t[k] = cleanVal(typeOf('fp_tasks', k), partial[k]);
    }
    if (t.sortKey === null) t.sortKey = topKey(owner);
    tasksA.push(t);
    return commit([{ k: 'ins', t: 'fp_tasks', id: t.id, row: toRow('fp_tasks', t, null, true) }], clone(t));
  }
  function reorder(owner, orderedIds) {
    var seen = {}, n = 0, ops = [], i, t;
    var rest = tasksA.filter(function (x) { return x.owner === owner && isOpenish(x) && orderedIds.indexOf(x.id) < 0; })
      .sort(function (a, b) { return (a.sortKey - b.sortKey) || (ms(a.createdAt) - ms(b.createdAt)); });
    function setKey(tt) {
      n++;
      if (tt.sortKey !== n) { tt.sortKey = n; tt.updatedAt = nowIso(); ops.push({ k: 'upd', t: 'fp_tasks', id: tt.id, row: { sort_key: n } }); }
    }
    for (i = 0; i < orderedIds.length; i++) {
      t = findTask(orderedIds[i]);
      if (!t || seen[t.id] || t.owner !== owner) continue;
      seen[t.id] = 1; setKey(t);
    }
    for (i = 0; i < rest.length; i++) setKey(rest[i]);
    return commit(ops, true).then(function () { return true; });
  }
  function otherOf(owner) { var m = me(), p = partner(); return owner === m ? p : owner === p ? m : null; }
  function handOver(id) {
    var t = findTask(id);
    if (!t) return fail('Task not found.', 'handOver');
    var m = me(), p = partner();
    if (!m || !p) return fail('Choose who you are and who you plan with first.', 'handOver');
    if (t.owner !== m && t.owner !== p) return fail('This task belongs to someone else, so it cannot be handed over here.', 'handOver');
    var to = otherOf(t.owner);
    return change(id, { owner: to, status: 'pending', handoffFrom: t.owner, handoffAt: nowIso(), sortKey: topKey(to, id) });
  }
  function accept(id) { return change(id, { status: 'open', handoffFrom: null, handoffAt: null }); }
  function sendBack(id, note) {
    var t = findTask(id);
    if (!t) return fail('Task not found.', 'sendBack');
    var m = me();
    if (!m) return fail('Choose who you are first.', 'sendBack');
    var to = t.handoffFrom || otherOf(t.owner);
    if (!to) return fail('Nobody to send it back to.', 'sendBack');
    var msg = makeMessage(id, 'Sent back' + (note && String(note).trim() ? ': ' + String(note).trim() : ''));
    msgs.push(msg);
    return change(id, { owner: to, status: 'open', handoffFrom: null, handoffAt: null, sortKey: topKey(to, id) },
      [{ k: 'ins', t: 'fp_messages', id: msg.id, row: toRow('fp_messages', msg, null, true) }]);
  }
  function complete(id, reason) { return change(id, { status: 'completed', closedReason: reason || null, closedAt: nowIso() }); }
  function abandon(id, reason) { return change(id, { status: 'abandoned', closedReason: reason || null, closedAt: nowIso() }); }
  function snooze(id, dateStr) { return change(id, { snoozedUntil: dateStr || null }); }
  function moveToList(id, listId) { return change(id, { listId: listId || null }); }
  function reopen(id) {
    var t = findTask(id);
    if (!t) return fail('Task not found.', 'reopen');
    return change(id, { status: 'open', closedReason: null, closedAt: null, sortKey: topKey(t.owner, id) });
  }
  function remove(id) {
    var t = findTask(id);
    if (!t) return fail('Task not found.', 'remove');
    tasksA = tasksA.filter(function (x) { return x.id !== id; });
    msgs = msgs.filter(function (m) { return m.taskId !== id; });
    return commit([{ k: 'del', t: 'fp_tasks', id: id }], true).then(function () { return true; });
  }

  /* ---------- lists ---------- */
  function listsOut() { return lists.slice().sort(function (a, b) { return (a.displayOrder || 0) - (b.displayOrder || 0); }).map(clone); }
  function addList(name, emoji) {
    name = String(name || '').trim();
    if (!name) return fail('A list needs a name.', 'addList');
    for (var i = 0; i < lists.length; i++) if (lists[i].name === name) return fail('That list already exists.', 'addList');
    var max = 0; lists.forEach(function (l) { if ((l.displayOrder || 0) > max) max = l.displayOrder || 0; });
    var l = { id: newId(), name: name, emoji: emoji || null, displayOrder: max + 1, createdAt: nowIso() };
    lists.push(l);
    return commit([{ k: 'ins', t: 'fp_lists', id: l.id, row: toRow('fp_lists', l, null, true) }], clone(l));
  }
  function findList(id) { for (var i = 0; i < lists.length; i++) if (lists[i].id === id) return lists[i]; return null; }
  function updateList(id, patch) {
    var l = findList(id);
    if (!l) return fail('List not found.', 'updateList');
    patch = patch || {};
    var keys = [];
    if (Object.prototype.hasOwnProperty.call(patch, 'name')) {
      var name = String(patch.name || '').trim();
      if (!name) return fail('A list needs a name.', 'updateList');
      for (var i = 0; i < lists.length; i++) if (lists[i].id !== id && lists[i].name === name) return fail('That list already exists.', 'updateList');
      if (name !== l.name) { l.name = name; keys.push('name'); }
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'emoji')) {
      var emoji = String(patch.emoji || '').trim() || null;
      if (emoji !== l.emoji) { l.emoji = emoji; keys.push('emoji'); }
    }
    if (!keys.length) return Promise.resolve(clone(l));
    return commit([{ k: 'upd', t: 'fp_lists', id: id, row: toRow('fp_lists', l, keys) }], clone(l));
  }
  /* Removing a list moves its tasks to "No list" (listId null), here and on the server. */
  function removeList(id) {
    var l = findList(id);
    if (!l) return fail('List not found.', 'removeList');
    var ops = [];
    tasksA.forEach(function (t) {
      if (t.listId === id) {
        t.listId = null; t.updatedAt = nowIso();
        ops.push({ k: 'upd', t: 'fp_tasks', id: t.id, row: toRow('fp_tasks', t, ['listId', 'updatedAt']) });
      }
    });
    lists = lists.filter(function (x) { return x.id !== id; });
    ops.push({ k: 'del', t: 'fp_lists', id: id });
    return commit(ops, true).then(function () { return true; });
  }

  /* ---------- messages and badge ---------- */
  function makeMessage(taskId, body) {
    return { id: newId(), taskId: taskId, author: me(), body: body, createdAt: nowIso() };
  }
  function messagesOf(taskId) {
    return msgs.filter(function (m) { return m.taskId === taskId; }).sort(function (a, b) { return ms(a.createdAt) - ms(b.createdAt); }).map(clone);
  }
  function loadMessages(taskId) {
    if (mode === 'device' || DEMO || !session) return Promise.resolve(messagesOf(taskId));
    return dbGet('fp_messages?select=*&task_id=eq.' + encodeURIComponent(taskId) + '&order=created_at.asc').then(function (rows) {
      loadedTasks[taskId] = 1;
      var before = JSON.stringify(messagesOf(taskId));
      var fresh = rows.map(function (r) { return fromRow('fp_messages', r); });
      var pendingIds = {}; queue.forEach(function (o) { if (o.t === 'fp_messages') pendingIds[o.id] = 1; });
      var keep = msgs.filter(function (m) { return m.taskId !== taskId || pendingIds[m.id]; });
      msgs = keep.concat(fresh.filter(function (m) { return !pendingIds[m.id]; }));
      setMode('live');
      if (JSON.stringify(messagesOf(taskId)) !== before) { save(); emit('change', { what: 'messages', taskId: taskId }); }
      return messagesOf(taskId);
    }, function (e) {
      if (e.network || e.retry) { setMode('offline'); return messagesOf(taskId); }
      emitError(e.where || 'load messages', e); throw e;
    });
  }
  function addMessage(taskId, body) {
    body = String(body || '').trim();
    if (!body) return fail('Write something first.', 'addMessage');
    if (body.length > 2000) return fail('Messages can be up to 2000 characters.', 'addMessage');
    if (!findTask(taskId)) return fail('Task not found.', 'addMessage');
    if (!me()) return fail('Choose who you are first.', 'addMessage');
    var m = makeMessage(taskId, body);
    msgs.push(m);
    return commit([{ k: 'ins', t: 'fp_messages', id: m.id, row: toRow('fp_messages', m, null, true) }], clone(m));
  }
  function readTime(taskId) { var r = kv.getRaw('read.' + taskId); return r ? ms(r) : 0; }
  function isSentBackMsg(m) { return m.body === 'Sent back' || m.body.indexOf('Sent back:') === 0; }
  function unread(taskId, skipSentBack) {
    var m = me(); if (!m) return 0;
    var since = readTime(taskId), n = 0;
    for (var i = 0; i < msgs.length; i++) {
      var x = msgs[i];
      if (x.taskId === taskId && x.author !== m && ms(x.createdAt) > since && !(skipSentBack && isSentBackMsg(x))) n++;
    }
    return n;
  }
  function markRead(taskId) {
    var latest = Date.now();
    for (var i = 0; i < msgs.length; i++) if (msgs[i].taskId === taskId && ms(msgs[i].createdAt) > latest) latest = ms(msgs[i].createdAt);
    kv.setRaw('read.' + taskId, new Date(latest).toISOString());
    kv.setRaw('sbseen.' + taskId, new Date(latest).toISOString());
    emit('change', { what: 'read', taskId: taskId });
  }
  /* time of the newest "Sent back" note from the other person on a task I now own, or 0 */
  function sentBackAt(t, m) {
    if (t.owner !== m || !isOpenish(t)) return 0;
    var at = 0;
    for (var i = 0; i < msgs.length; i++) {
      var x = msgs[i];
      if (x.taskId === t.id && x.author !== m && isSentBackMsg(x) && ms(x.createdAt) > at) at = ms(x.createdAt);
    }
    return at;
  }
  function badge() {
    var m = me(), b = { pending: 0, messages: 0, sentBack: 0, total: 0 };
    if (!m) return b;
    for (var i = 0; i < tasksA.length; i++) {
      var t = tasksA[i];
      if (t.status === 'pending' && t.owner === m) b.pending++;
      if (isOpenish(t) && (t.owner === m || t.createdBy === m)) {
        var sb = sentBackAt(t, m), seen = ms(kv.getRaw('sbseen.' + t.id));
        var counted = sb > 0 && sb > seen;
        if (counted) b.sentBack++;
        b.messages += unread(t.id, counted);
      }
    }
    b.total = b.pending + b.messages + b.sentBack;
    return b;
  }

  /* ---------- shopping ---------- */
  function shopping() { return shop.map(clone); }
  function addItem(name, quantity) {
    name = String(name || '').trim();
    if (!name) return fail('An item needs a name.', 'addItem');
    var it = { id: newId(), name: name, quantity: quantity ? String(quantity).trim() || null : null, ticked: false, addedBy: me(), createdAt: nowIso() };
    shop.push(it);
    return commit([{ k: 'ins', t: 'fp_shopping', id: it.id, row: toRow('fp_shopping', it, null, true) }], clone(it));
  }
  function tickItem(id, ticked) {
    for (var i = 0; i < shop.length; i++) if (shop[i].id === id) {
      shop[i].ticked = !!ticked;
      return commit([{ k: 'upd', t: 'fp_shopping', id: id, row: { ticked: !!ticked } }], clone(shop[i]));
    }
    return fail('Item not found.', 'tickItem');
  }
  function removeItem(id) {
    var before = shop.length;
    shop = shop.filter(function (s) { return s.id !== id; });
    if (shop.length === before) return fail('Item not found.', 'removeItem');
    return commit([{ k: 'del', t: 'fp_shopping', id: id }], true).then(function () { return true; });
  }
  function clearTicked() {
    var gone = shop.filter(function (s) { return s.ticked; });
    shop = shop.filter(function (s) { return !s.ticked; });
    return commit(gone.map(function (s) { return { k: 'del', t: 'fp_shopping', id: s.id }; }), true).then(function () { return true; });
  }

  /* ---------- database check ---------- */
  function check() {
    if (mode === 'device') return Promise.resolve({ ok: true, detail: [{ table: 'all', ok: true, rows: 0, note: 'device only' }] });
    var tables = ['fp_lists', 'fp_tasks', 'fp_messages', 'fp_shopping'];
    return Promise.all(tables.map(function (t) {
      return dbGet(t + '?select=id&limit=1').then(function (rows) { return { table: t, ok: true, rows: rows.length }; },
        function (e) { return { table: t, ok: false, error: e.message }; });
    })).then(function (detail) {
      var ok = detail.every(function (d) { return d.ok; });
      return { ok: ok, detail: detail };
    });
  }

  /* ---------- wiring ---------- */
  try {
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('online', function () {
        if (!session) return;
        flush().then(function () { return refreshSession().then(null, function () { /* stale token is retried on 401 */ }); }).then(function () { return pull(false); }).then(null, function () { /* still offline */ });
      });
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', function () { poll(); });
    }
  } catch (e2) { /* no DOM */ }

  /* ---------- notes for improvement (shared table gen_notes, project "Family Priorities") ----------
     Local first: notes live in the device cache (key "notes") and are written to gen_notes when signed in.
     A note made while offline stays unsynced and is sent the next time loadNotes() runs. */
  var NOTE_PROJECT = 'Family Priorities';
  var notesA = kv.get('notes', []);
  function saveNotes() { kv.set('notes', notesA); }
  function noteRow(n) {
    return { identifier: n.id, project: NOTE_PROJECT, sub_project: n.screen || '', status: n.status, description: n.text,
      item: n.where || '', identifiers: { author_name: n.author || '', screen: n.screen || '', build: CFG.build || '' },
      version: n.version || CFG.version || '', noted_at: n.at };
  }
  function noteFromRow(r) {
    var ids = r.identifiers || {};
    return { id: r.identifier, at: r.noted_at, status: r.status || 'open', text: r.description || '', where: r.item || '',
      screen: r.sub_project || ids.screen || '', author: ids.author_name || '', version: r.version || '', synced: true };
  }
  function notesOut() {
    return notesA.slice().sort(function (a, b) { return ms(b.at) - ms(a.at); }).map(clone);
  }
  function addNote(text, where, screen) {
    text = String(text || '').trim().slice(0, 2000);
    if (!text) return fail('Write a note first.', 'notes');
    var n = { id: 'FP-' + Date.now().toString(36).toUpperCase() + '-' + rnd().slice(0, 3).toUpperCase(), at: nowIso(),
      status: 'open', text: text, where: String(where || '').slice(0, 200), screen: String(screen || '').slice(0, 60),
      author: me() || '', version: CFG.version, synced: false };
    notesA.unshift(n); saveNotes(); emit('change', { what: 'notes' });
    if (!session) return Promise.resolve(clone(n));
    return request('POST', 'gen_notes', [noteRow(n)], 'return=minimal').then(function () {
      n.synced = true; saveNotes(); emit('change', { what: 'notes' }); return clone(n);
    }, function (e) { emitError('notes', e); return clone(n); });
  }
  function setNoteStatus(id, status) {
    var n = null;
    notesA.forEach(function (x) { if (x.id === id) n = x; });
    if (!n) return fail('That note is not on this device.', 'notes');
    n.status = status === 'done' ? 'done' : 'open'; saveNotes(); emit('change', { what: 'notes' });
    if (!session || !n.synced) return Promise.resolve(clone(n));
    return request('PATCH', 'gen_notes?identifier=eq.' + encodeURIComponent(id), { status: n.status }, 'return=minimal')
      .then(function () { return clone(n); }, function (e) { emitError('notes', e); return clone(n); });
  }
  function loadNotes() {
    if (!session) return Promise.resolve(notesOut());
    var unsynced = notesA.filter(function (n) { return !n.synced; });
    var sendAll = Promise.resolve();
    unsynced.forEach(function (n) {
      sendAll = sendAll.then(function () {
        return request('POST', 'gen_notes', [noteRow(n)], 'return=minimal').then(function () { n.synced = true; }, function () { /* try again next time */ });
      });
    });
    return sendAll.then(function () {
      return dbGet('gen_notes?select=identifier,sub_project,status,description,item,identifiers,version,noted_at&project=eq.' +
        encodeURIComponent(NOTE_PROJECT) + '&order=noted_at.desc&limit=200');
    }).then(function (rows) {
      var keep = notesA.filter(function (n) { return !n.synced; });
      notesA = keep.concat(rows.map(noteFromRow));
      saveNotes(); emit('change', { what: 'notes' });
      return notesOut();
    }, function (e) { emitError('notes', e); return notesOut(); });
  }

  window.FP.store = {
    init: init, mode: function () { return mode; }, user: user, signIn: signIn, signOut: signOut,
    notes: notesOut, addNote: addNote, setNoteStatus: setNoteStatus, loadNotes: loadNotes,
    members: function () { return clone(roster()); },
    me: me, partner: partner, setMe: setMe, setPartner: setPartner,
    setting: setting, setSetting: setSetting,
    lists: listsOut, addList: addList, updateList: updateList, removeList: removeList,
    tasks: function () { return tasksA.map(clone); }, task: task,
    ordered: ordered, topFive: topFive, counts: counts,
    addTask: addTask, updateTask: updateTask, reorder: reorder,
    handOver: handOver, accept: accept, sendBack: sendBack, complete: complete, abandon: abandon,
    snooze: snooze, moveToList: moveToList, remove: remove, reopen: reopen, done: done, snoozed: snoozed,
    messages: messagesOf, loadMessages: loadMessages, addMessage: addMessage,
    unread: function (id) { return unread(id, false); }, markRead: markRead, badge: badge,
    shopping: shopping, addItem: addItem, tickItem: tickItem, removeItem: removeItem, clearTicked: clearTicked,
    on: on, off: off, check: check,
    version: function () { return { version: CFG.version, build: CFG.build }; },
    lastErrors: function () { return errors.slice(); }
  };
}());
