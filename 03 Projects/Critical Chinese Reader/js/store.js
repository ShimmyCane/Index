/* Critical Chinese Reader: everything that is kept. This device first, then the private tables when signed in.
   Tables ccr_articles, ccr_checks and ccr_voice_notes, bucket ccr-voice (owner only), gen_notes. Publishable key only; the password is never stored. */
(function () {
  'use strict';
  var URL_ = 'https://twvqvutrcobedvuhnzxq.supabase.co', KEY = 'sb_publishable_eqUo8HEdEB1hMQM4CpSVqA_9i6b0qCo';
  var L = CCR.local, session = L.get('ccr.session', null);

  /* The texts themselves are too big for localStorage (a few million characters, shared with every page on the site), so they live
     in IndexedDB and are held in memory while the page is open. Where IndexedDB is blocked, localStorage still serves. */
  var texts = (function () {
    var mem = {}, db = null;
    function tx(mode, fn) { if (db) try { var t = db.transaction('text', mode); fn(t.objectStore('text')); t.onabort = function () { CCR.error('This device could not keep a text: ' + (t.error && t.error.name)); }; } catch (e) { CCR.error('This device could not keep a text: ' + e.name); } }
    var ready = new Promise(function (done) {
      var give = setTimeout(done, 3000);
      function end() { clearTimeout(give); done(); }
      try {
        var r = indexedDB.open('ccr-text', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('text'); };
        r.onerror = end;
        r.onsuccess = function () {
          db = r.result;
          var c = db.transaction('text').objectStore('text').openCursor();
          c.onerror = end;
          c.onsuccess = function () {
            var x = c.result; if (x) { if (!mem[x.key]) mem[x.key] = x.value; x.continue(); return; }
            Object.keys(localStorage).forEach(function (k) {         // copies kept by an older version move over
              if (k.indexOf('ccr.a.') !== 0) return;
              var b = L.get(k, null); if (b) api.set(k.slice(6), b);
              L.del(k);
            });
            end();
          };
        };
      } catch (e) { end(); }
    });
    var api = {
      ready: ready,
      get: function (id) { return mem[id] || L.get('ccr.a.' + id, null); },
      set: function (id, body) { mem[id] = body; if (!db) return L.set('ccr.a.' + id, body); tx('readwrite', function (s) { s.put(body, id); }); return true; },
      del: function (id) { delete mem[id]; L.del('ccr.a.' + id); tx('readwrite', function (s) { s.delete(id); }); }
    };
    return api;
  })();

  function call(method, path, body, headers, token) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 12000);
    var h = Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, headers || {});
    return fetch(URL_ + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal })
      .then(function (r) { return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
        if (!r.ok) { var err = new Error((d && (d.error_description || d.msg || d.message)) || 'HTTP ' + r.status); err.status = r.status; throw err; }
        return d;
      }); }).finally(function () { clearTimeout(timer); });
  }
  function keep(d) {
    session = { a: d.access_token, r: d.refresh_token, until: Date.now() + (d.expires_in || 3600) * 1000 };
    L.set('ccr.session', session);
  }
  var refreshing = null;                       // one refresh at a time: a refresh token works once
  function refresh() {
    if (!refreshing) refreshing = call('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: session.r }).then(keep, function (e) {
      if (e.status >= 400 && e.status < 500) { session = null; L.del('ccr.session'); }
      throw e;
    }).finally(function () { refreshing = null; });
    return refreshing;
  }
  function ready() { return !session ? Promise.reject(new Error('Not signed in')) : session.until - Date.now() < 60000 ? refresh() : Promise.resolve(); }
  function db(method, path, body, headers) { return ready().then(function () { return call(method, '/rest/v1/' + path, body, headers, session.a); }); }
  /* Sound in the private bucket. GET gives a Blob. No short timeout: a long note on a slow line needs its time. */
  function file(method, path, blob, type) {
    return ready().then(function () {
      return fetch(URL_ + '/storage/v1/object/' + (method === 'GET' ? 'authenticated/' : '') + 'ccr-voice/' + path, { method: method, body: blob, headers: Object.assign({ apikey: KEY, Authorization: 'Bearer ' + session.a }, type ? { 'Content-Type': type } : {}) });
    }).then(function (r) {
      if (r.ok) return method === 'GET' ? r.blob() : null;
      return r.text().then(function (t) { var m = t; try { m = JSON.parse(t).message || t; } catch (e) { /* not JSON */ } var err = new Error(m || 'HTTP ' + r.status); err.status = r.status; throw err; });
    });
  }

  /* An article from anywhere is checked before it is drawn. */
  function valid(b) {
    return !!b && Array.isArray(b.paragraphs) && b.paragraphs.length > 0 && b.paragraphs.every(function (p) {
      return /^p\d{2,4}$/.test(p.id) && Array.isArray(p.sentences) && p.sentences.every(function (s) {
        return /^p\d{2,4}s\d{1,3}$/.test(s.id) && Array.isArray(s.tokens) && s.tokens.every(function (t) {
          return typeof t.t === 'string' && (!t.py || (Array.isArray(t.py) && t.py.length === t.t.length));
        }) && s.tokens.map(function (t) { return t.t; }).join('') === s.zh;
      });
    });
  }

  var S = CCR.store = {
    valid: valid, ready: texts.ready, db: db, file: file,
    isCloud: function (id) { return S.list().some(function (a) { return a.id === id && a.cloud; }); },
    /* Checks and notes that are only on this device. Signing out would lose them. */
    unsent: function () { return S.list().filter(function (a) { return a.cloud; }).reduce(function (n, a) { var c = S.checks(a.id); return n + CCR.voice.unsent(a.id) + Object.keys(c).filter(function (k) { return c[k].dirty; }).length; }, 0); },
    sendAll: function () { return Promise.all(S.list().filter(function (a) { return a.cloud; }).map(function (a) { return Promise.all([CCR.voice.sync(a.id), S.syncChecks(a.id)]); })); },
    signedIn: function () { return !!session; },
    signIn: function (email, password) { return call('POST', '/auth/v1/token?grant_type=password', { email: email, password: password }).then(keep); },
    signOut: function () {
      if (session) call('POST', '/auth/v1/logout?scope=local', {}, null, session.a).catch(function () { /* offline: the token still leaves this device */ });
      session = null; L.del('ccr.session');
      S.list().forEach(function (a) { if (a.cloud) { texts.del(a.id); L.del('ccr.checks.' + a.id); L.del('ccr.place.' + a.id); CCR.voice.forget(a.id); } });
      L.set('ccr.list', S.list().filter(function (a) { return !a.cloud; }));
    },

    /* Library: ccr.list is the index; each article is kept under its id (see texts above). */
    list: function () { return L.get('ccr.list', []); },
    cached: function (id) { if (id === 'sample') return window.CCR_SAMPLE; var b = texts.get(id); return valid(b) ? b : null; },
    pullList: function () {
      return db('GET', 'ccr_articles?select=id,parent_id,position,title,prepared,updated_at&order=position,created_at').then(function (rows) {
        var ids = rows.map(function (r) { return r.id; });
        var mine = S.list().filter(function (a) { return !a.cloud && ids.indexOf(a.id) < 0; });
        S.list().forEach(function (a) { if (a.cloud && ids.indexOf(a.id) < 0) texts.del(a.id); });
        L.set('ccr.list', rows.map(function (r) { return { id: r.id, parent: r.parent_id, title: r.title, prepared: r.prepared, at: r.updated_at, cloud: 1 }; }).concat(mine));
        return S.list();
      });
    },
    /* The copy on this device opens at once. The database is asked only when its copy is newer. */
    open: function (id) {
      var b = S.cached(id), row = S.list().find(function (a) { return a.id === id; });
      if (b && (!row || !row.cloud || L.get('ccr.at.' + id, '') === row.at || !session)) return Promise.resolve(b);
      return db('GET', 'ccr_articles?select=body,title,updated_at&id=eq.' + encodeURIComponent(id)).then(function (r) {
        if (!r.length || !r[0].body) throw new Error('This text is stored but not cut into chapters yet.');
        r[0].body.id = id; r[0].body.title = r[0].title;
        if (!valid(r[0].body)) throw new Error('The stored copy of this text did not pass its check.');
        texts.set(id, r[0].body); L.set('ccr.at.' + id, r[0].updated_at);
        return r[0].body;
      }).catch(function (e) { if (b) { CCR.error('Using the copy on this device: ' + e.message); return b; } throw e; });
    },
    add: function (body, source) {
      if (!texts.set(body.id, body)) return Promise.reject(new Error('This device has no room for this text. Try a shorter part.'));
      var row = { id: body.id, title: body.title, prepared: 'device' };
      L.set('ccr.list', S.list().concat([row]));
      L.set('ccr.src.' + body.id, source);
      return S.pushAdded();
    },
    /* Texts pasted while signed out go to the database at the next sign-in. */
    pushAdded: function () {
      if (!session) return Promise.resolve('device');
      var waiting = S.list().filter(function (a) { return !a.cloud; });
      return waiting.reduce(function (chain, a) {
        return chain.then(function () {
          var src = L.get('ccr.src.' + a.id, ''), body = S.cached(a.id);
          if (!src || !body) return;
          return sha(src).then(function (h) {
            return db('POST', 'ccr_articles', { id: a.id, title: a.title, source_text: src, source_hash: h, body: body, prepared: 'device', origin: 'paste', position: 100 }, { Prefer: 'return=minimal' });
          }).catch(function (e) { if (e.status !== 409) throw e; }).then(function () { L.del('ccr.src.' + a.id); });
        });
      }, Promise.resolve()).then(function () { return waiting.length ? S.pullList() : null; }).then(function () { return 'cloud'; });
    },
    saveBody: function (body) {
      texts.set(body.id, body);
      var row = S.list().find(function (a) { return a.id === body.id; });
      if (!row || !row.cloud) return Promise.resolve('device');
      var at = new Date().toISOString();
      return db('PATCH', 'ccr_articles?id=eq.' + encodeURIComponent(body.id), { body: body, updated_at: at }, { Prefer: 'return=minimal' })
        .then(S.pullList).then(function (l) { L.set('ccr.at.' + body.id, l.find(function (a) { return a.id === body.id; }).at); return 'cloud'; });
    },

    /* Checks: one record per word, newest wins, so two devices do not undo each other. */
    checks: function (id) { return L.get('ccr.checks.' + id, {}); },
    setCheck: function (id, key, rec) {
      var all = S.checks(id); rec.at = new Date().toISOString(); rec.dirty = 1; all[key] = rec;
      L.set('ccr.checks.' + id, all); return S.syncChecks(id);
    },
    syncChecks: function (id) {
      var row = S.list().find(function (a) { return a.id === id; });
      if (!session || !row || !row.cloud) return Promise.resolve();
      return db('GET', 'ccr_checks?article_id=eq.' + encodeURIComponent(id)).then(function (rows) {
        var all = S.checks(id);
        rows.forEach(function (r) {
          var k = r.sentence_id + '|' + r.start_at + '|' + r.word, mine = all[k];
          if (!mine || Date.parse(mine.at) < Date.parse(r.updated_at)) all[k] = { v: r.verdict, py: r.pinyin, m: r.meaning, at: r.updated_at };
        });
        L.set('ccr.checks.' + id, all);
        var out = Object.keys(all).filter(function (k) { return all[k].dirty; });
        if (!out.length) return;
        return db('POST', 'ccr_checks?on_conflict=article_id,sentence_id,start_at,word', out.map(function (k) {
          var p = k.split('|'), c = all[k];
          return { article_id: id, sentence_id: p[0], start_at: +p[1], word: p.slice(2).join('|'), verdict: c.v, pinyin: c.py || '', meaning: c.m || '', updated_at: c.at };
        }), { Prefer: 'resolution=merge-duplicates,return=minimal' }).then(function () {
          var now = S.checks(id);
          out.forEach(function (k) { if (now[k] && now[k].at === all[k].at) delete now[k].dirty; });
          L.set('ccr.checks.' + id, now);
        });
      });
    },

    /* Notes for improvement */
    notes: function () { return L.get('ccr.notes', []); },
    addNote: function (n) { L.set('ccr.notes', S.notes().concat([n])); return S.pushNotes(); },
    pushNotes: function () {
      if (!session) return Promise.resolve();
      return S.notes().filter(function (n) { return !n.sent; }).reduce(function (chain, n) {
        return chain.then(function () {
          return db('POST', 'gen_notes', { identifier: n.id, project: 'Critical Chinese Reader', sub_project: 'reader', status: 'open', description: n.text, item: n.item, identifiers: n.where, version: n.version, noted_at: n.at }, { Prefer: 'return=minimal' })
            .catch(function (e) { if (e.status !== 409) throw e; })
            .then(function () { L.set('ccr.notes', S.notes().map(function (x) { return x.id === n.id ? Object.assign(x, { sent: 1 }) : x; })); });
        });
      }, Promise.resolve());
    },
    dbCheck: function () {
      return Promise.all(['ccr_articles?select=id&limit=1', 'ccr_checks?select=word&limit=1', 'ccr_voice_notes?select=id&limit=1', 'gen_notes?select=identifier&limit=1'].map(function (q) {
        var name = q.split('?')[0];
        return db('GET', q).then(function (r) { return '✅ ' + name + (r.length ? '' : ' (empty, or this account may not read it)'); }, function (e) { return '❌ ' + name + ': ' + e.message; });
      }));
    }
  };
  function sha(t) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('Saving to the database needs the published page (https).'));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
})();
