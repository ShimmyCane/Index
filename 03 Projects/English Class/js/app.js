/* English Class applet. Classic script (works from file://). Build BUILD; bump it with every change.
 * Generic content comes from window.EC_CONTENT (js/content.js, built from content/lessons.json).
 * The learner's own record goes to the Family Supabase project (tables ec_*), only after a family sign-in
 * linked to a family member. Without it, saves stay on this device. The publishable key is the only key here.
 * Text from the page is written with textContent, never innerHTML. */
(function () {
  'use strict';

  var BUILD = '2026-12-28-24';
  /* Version log, newest first. Every merge that changes the app adds a line here and bumps BUILD and the ?b= labels in index.html. */
  var VERSION_LOG = [
    ['2026-12-28-24', 'Books we read together: The Hundred Dresses, with a lesson plan, talk questions, worksheets and a level check.'],
    ['2026-12-23-23', 'Plain reading look. One word at a time (speed reading) on passages and Story steps.'],
    ['2026-12-22-22', 'Story steps: lessons for kindergarten to grade 5, with read-to-me, and a note for the grown-up.'],
    ['2026-12-12-21', 'Practice page: ten ideas to try (pick one, link two, same-day check, and seven more), each with a yes or no.'],
    ['2026-12-12-20', 'Quick practice has a four-week plan with daily ticks, and quick one-to-two-minute drills.'],
    ['2026-12-12-19', 'The sprint panel lists the quick practice exercises and recommendations.'],
    ['2026-12-12-18', 'Recommendations page: what to practise and what to read, linked from home.'],
    ['2026-12-11-17', 'Quick practice: five-minute exercises to catch, name and recall ideas (practice page, linked from home).'],
    ['2026-12-11-16', 'Save this intake says whether the answers reached the family database or are only on this device.'],
    ['2026-12-11-15', 'Settings has a version log; each merge adds a line.'],
    ['2026-12-11-14', "Give this device's saves to the chosen learner (saves made before a learner was chosen)."],
    ['2026-12-11-13', 'Sync all now sends and fetches. Intake answers are kept as revisions; the latest change wins on every device.'],
    ['2026-12-11-12', 'Family notes log: everyone\'s requests first, then done.']
  ];
  var CFG = {
    url: 'https://twvqvutrcobedvuhnzxq.supabase.co',
    key: 'sb_publishable_eqUo8HEdEB1hMQM4CpSVqA_9i6b0qCo'
  };
  var C = window.EC_CONTENT;
  var PREFIX = 'ec.v1.';
  var session = null; // { token, uid, linked, authorId } held in memory only, never stored
  var members = [];   // family members from the database (names and roles), loaded when signed in

  function $(id) { return document.getElementById(id); }
  function nowIso() { return new Date().toISOString(); }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function words(t) { return (t || '').trim().split(/\s+/).filter(Boolean).length; }
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'cls') n.className = props[k];
      else if (k === 'attrs') Object.keys(props[k]).forEach(function (a) { n.setAttribute(a, props[k][a]); });
      else if (k === 'on') Object.keys(props[k]).forEach(function (ev) { n.addEventListener(ev, props[k][ev]); });
      else n[k] = props[k];
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function memberSel() { var s = $('memberSelect'); return s && s.value ? s.value : null; }
  function memberName(id) { var m = members.filter(function (x) { return x.id === id; })[0]; return m ? m.name : ''; }
  function canWrite() { return !!(session && session.linked && memberSel()); }
  function msg(id, text, good) {
    var m = $(id); if (!m) return;
    m.textContent = text; m.className = 'msg' + (good ? ' good' : '');
  }

  /* ---------- device storage (prefixed keys, offline-first) ---------- */
  function load(key, def) {
    try { var v = localStorage.getItem(PREFIX + key); return v ? JSON.parse(v) : def; }
    catch (e) { logError('storage read', e); return def; }
  }
  function store(key, val) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); return true; }
    catch (e) { logError('storage write', e); return false; }
  }
  function patchLocal(key, id, patch) {
    var list = load(key, []);
    list.forEach(function (x) { if (x.id === id) Object.keys(patch).forEach(function (k) { x[k] = patch[k]; }); });
    store(key, list);
  }

  /* ---------- errors: always logged, shown only when the toggle is on (P2) ---------- */
  var errs = load('errors', []);
  function logError(where, err) {
    var text = (err && err.message) ? err.message : String(err);
    errs.unshift({ at: nowIso(), where: where, msg: text.slice(0, 300) });
    errs = errs.slice(0, 100);
    store('errors', errs);
    renderErrors();
  }
  function renderErrors() {
    var list = $('errorList'); clear(list);
    errs.slice(0, 30).forEach(function (e) {
      list.appendChild(el('li', { text: e.at.slice(0, 16).replace('T', ' ') + ' · ' + e.where + ' · ' + e.msg }));
    });
    if (!errs.length) list.appendChild(el('li', { text: 'No errors recorded on this device.' }));
    $('errors').hidden = !$('showErrors').checked;
  }

  /* ---------- family database (REST, publishable key; user token once signed in) ---------- */
  function headers(prefer) {
    var h = { apikey: CFG.key, 'Content-Type': 'application/json' };
    if (session) h.Authorization = 'Bearer ' + session.token;
    if (prefer) h.Prefer = prefer;
    return h;
  }
  function dbFail(res, table) {
    return res.text().then(function (t) { throw new Error(table + ': HTTP ' + res.status + ' ' + t.slice(0, 160)); });
  }
  function dbGet(table, query) {
    return fetch(CFG.url + '/rest/v1/' + table + (query || ''), { headers: headers() })
      .then(function (res) { return res.ok ? res.json() : dbFail(res, table); });
  }
  function dbPost(table, body, query, prefer) {
    return fetch(CFG.url + '/rest/v1/' + table + (query || ''), {
      method: 'POST', headers: headers(prefer || 'return=representation'), body: JSON.stringify(body)
    }).then(function (res) { return res.ok ? res.json() : dbFail(res, table); });
  }

  /* ---------- sign-in: family login, linked to one member by hand ---------- */
  function setAuthUI() {
    var on = canWrite();
    $('deviceNote').textContent = on ? 'Signed in: saved to the family database.' : 'This device only.';
    $('authStatus').textContent = !session ? 'Not signed in. Saves stay on this device.'
      : (session.linked ? (memberSel() ? 'Signed in. Working on ' + memberName(memberSel()) + '.' : 'Signed in. Choose whose record you are working on below.') : 'Signed in, but this login is not linked yet. Ask the owner to link it.');
    $('signIn').hidden = !!session;
    $('signOut').hidden = !session;
    $('syncNow').hidden = !(session && session.linked);
    $('claimSaves').hidden = !(session && session.linked && memberSel());
    $('memberBox').hidden = !(session && session.linked);
  }
  function signIn() {
    var email = $('email').value.trim();
    var pw = $('password').value;
    if (!email || !pw) { msg('authStatus', 'Enter the family email and password.'); return; }
    $('authStatus').textContent = 'Signing in…';
    fetch(CFG.url + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: CFG.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: pw })
    }).then(function (res) {
      $('password').value = '';
      if (!res.ok) { logError('sign-in', 'HTTP ' + res.status); throw new Error('Sign-in did not work. Check the email and password.'); }
      return res.json();
    }).then(function (data) {
      session = { token: data.access_token, uid: data.user.id, linked: false };
      store('session', { refresh: data.refresh_token, uid: data.user.id });
      return dbGet('ec_members', '?select=family_member_id&user_id=eq.' + encodeURIComponent(session.uid));
    }).then(function (rows) {
      if (session && rows && rows.length) { session.linked = true; session.authorId = rows[0].family_member_id; }
      setAuthUI();
      if (session && session.linked) loadMembers();
    }).catch(function (e) {
      session = null; setAuthUI();
      msg('authStatus', e.message);
      if (!/Sign-in did not work/.test(e.message)) logError('sign-in link', e);
    });
  }
  function loadMembers() {
    return dbGet('ec_people', '?select=member_id,name,role,age,band&order=display_order')
      .then(function (rs) {
        return rs.map(function (r) { return { id: r.member_id, name: r.name, role: r.role, age: r.age, band: r.band }; });
      })
      .then(function (rows) {
        members = rows;
        store('members', rows.map(function (m) { return { id: m.id, name: m.name, role: m.role }; }));
        var sel = $('memberSelect'); var keep = load('member', '');
        clear(sel);
        sel.appendChild(el('option', { value: '', text: 'Choose a family member' }));
        rows.forEach(function (m) { sel.appendChild(el('option', { value: m.id, text: m.name + ' (' + m.role + ')' })); });
        sel.value = rows.some(function (m) { return m.id === keep; }) ? keep : '';
        setAuthUI(); onMemberChange(); autoSync(); loadRemoteNotes();
      })
      .catch(function (e) { logError('load family members', e); msg('authStatus', 'Could not load the family list.'); });
  }
  function onMemberChange() {
    flushDrafts();
    store('member', memberSel() || '');
    var id = memberSel();
    $('profileFor').textContent = id ? 'Profile for ' + memberName(id) + '. Personal details stay in the family database.' : 'Choose a family member to see or set their profile.';
    if (canWrite()) { loadProfile(); loadPlan(); loadPersonFromDb(); loadRemoteNotes(); }
    else if (id) fillProfileForm(profilesLocal()[id] || {});
    answers = answersFor(id || null);
    refreshIntakeValues();
    renderRecord();
    setAuthUI();
    renderHome();
    autoSync();
  }
  function signOut() { session = null; members = []; store('session', null); store('members', []); clear($('memberSelect')); setAuthUI(); onMemberChange(); }
  /* Keep the family sign-in on this device (approved by Jimmy): a refresh token in device storage, renewed on load and every 50 minutes. */
  function refreshSession(onDone) {
    var saved = load('session', null);
    if (!saved || !saved.refresh) { if (onDone) onDone(); return; }
    fetch(CFG.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: saved.refresh })
    }).then(function (res) {
      if (!res.ok) { store('session', null); throw new Error('refresh HTTP ' + res.status); }
      return res.json();
    }).then(function (data) {
      session = { token: data.access_token, uid: data.user.id, linked: false };
      store('session', { refresh: data.refresh_token, uid: data.user.id });
      return dbGet('ec_members', '?select=family_member_id&user_id=eq.' + encodeURIComponent(session.uid));
    }).then(function (rows) {
      if (session && rows && rows.length) { session.linked = true; session.authorId = rows[0].family_member_id; }
      setAuthUI();
      if (session && session.linked) loadMembers();
      if (onDone) onDone();
    }).catch(function (e) {
      session = null; setAuthUI();
      logError('restore sign-in', e);
      if (onDone) onDone();
    });
  }

  /* ---------- profile (personal details: database only, never in the repo) ---------- */
  function readProfileForm() {
    return {
      background: $('pBackground').value.trim(),
      goals: $('pGoals').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 20),
      noRewrite: $('gNoRewrite').checked,
      strictLogic: $('gStrictLogic').checked
    };
  }
  function fillProfileForm(p) {
    $('pBackground').value = p.background || '';
    $('pGoals').value = (p.goals || []).join('\n');
    $('gNoRewrite').checked = p.noRewrite !== false;
    $('gStrictLogic').checked = p.strictLogic !== false;
  }
  function profilesLocal() { return load('profiles', {}); }
  function saveProfile() {
    var id = memberSel();
    if (!id) { msg('authStatus', 'Choose a family member first.'); return; }
    var p = readProfileForm(); p.at = nowIso();
    var all = profilesLocal(); all[id] = p; store('profiles', all);
    if (!canWrite()) { msg('authStatus', 'Profile saved on this device.', true); return; }
    dbPost('ec_profile', {
      member_id: id,
      background_context: p.background || null,
      stated_goals: p.goals,
      voice_descriptors: {},
      guardrail_preferences: { no_rewrites_by_default: p.noRewrite, strict_logic_audit: p.strictLogic },
      updated_at: p.at
    }, '?on_conflict=member_id', 'resolution=merge-duplicates,return=representation')
      .then(function () { msg('authStatus', 'Profile saved to the family database.', true); })
      .catch(function (e) { logError('save profile', e); msg('authStatus', 'Profile saved on this device. The database did not take it.'); });
  }
  function loadProfile() {
    var id = memberSel();
    dbGet('ec_profile', '?select=*&member_id=eq.' + id)
      .then(function (rows) {
        if (memberSel() !== id) return;
        if (!rows.length) { fillProfileForm(profilesLocal()[id] || {}); return; }
        var r = rows[0];
        var p = { background: r.background_context || '', goals: r.stated_goals || [],
                  noRewrite: !r.guardrail_preferences || r.guardrail_preferences.no_rewrites_by_default !== false,
                  strictLogic: !r.guardrail_preferences || r.guardrail_preferences.strict_logic_audit !== false, at: r.updated_at };
        var all = profilesLocal(); all[id] = p; store('profiles', all);
        fillProfileForm(p);
      })
      .catch(function (e) { logError('load profile', e); });
  }
  function loadPlan() {
    var box = $('sprintHead'); var id = memberSel();
    var old = $('planNote'); if (old) old.parentNode.removeChild(old);
    if (!canWrite()) return;
    dbGet('ec_plans', '?select=*&member_id=eq.' + id + '&status=eq.active&order=sprint_number.desc&limit=1')
      .then(function (rows) {
        if (memberSel() !== id || !rows.length) return;
        var p = rows[0];
        var old2 = $('planNote'); if (old2) old2.parentNode.removeChild(old2);
        box.appendChild(el('p', { id: 'planNote', cls: 'how', text: 'Plan for ' + memberName(id) + ' from the family database: sprint ' + p.sprint_number + ', ' + p.theme_title + '. Targets are kept there, not in this page.' }));
      })
      .catch(function (e) { logError('load plan', e); });
  }

  /* ---------- saves: device first, then the database when signed in ---------- */
  /* A save is a new row with its time. An edit to an earlier answer is a new row too, linked to the one it replaces,
     so nothing is overwritten and the latest time is the current answer on every device. */
  function ts(x) {
    if (!x) return 0;
    var t = Date.parse(String(x).replace(/(\.\d{3})\d+/, '$1'));
    return isNaN(t) ? 0 : t;
  }
  function saveSubmission(type, ref, promptText, content, who) {
    var member = who === undefined ? memberSel() : who;
    var item = { id: uid(), type: type, ref: ref || null, prompt: promptText || '', content: content,
                 words: words(content), at: nowIso(), synced: false, dbId: null, member: member || null };
    var list = load('submissions', []); list.unshift(item); store('submissions', list.slice(0, 500));
    if (!(session && session.linked && member)) return Promise.resolve(item);
    return pushSubmission(item);
  }
  function previousDbId(item) {
    if (!item.ref) return null;
    var best = null;
    load('submissions', []).forEach(function (x) {
      if (x.id === item.id || !x.dbId || x.type !== item.type || x.ref !== item.ref || (x.member || null) !== (item.member || null)) return;
      if (ts(x.at) <= ts(item.at) && (!best || ts(x.at) > ts(best.at))) best = x;
    });
    return best ? best.dbId : null;
  }
  function pushSubmission(item) {
    return dbPost('ec_submissions', {
      member_id: item.member, submission_type: item.type, prompt_ref: item.ref,
      prompt_text: item.prompt ? item.prompt.slice(0, 4000) : null,
      content_text: item.content.slice(0, 40000), word_count: item.words,
      created_at: item.at, parent_id: previousDbId(item)
    }).then(function (rows) {
      patchLocal('submissions', item.id, { synced: true, dbId: rows[0].id });
      item.synced = true; item.dbId = rows[0].id; return item;
    }).catch(function (e) { logError('save submission', e); return item; });
  }
  /* The newest saved answer for one question, for one learner (null = this device only). */
  function latestItem(type, ref, member) {
    var best = null;
    load('submissions', []).forEach(function (x) {
      if (x.type !== type || x.ref !== ref || (x.member || null) !== (member || null)) return;
      if (!best || ts(x.at) > ts(best.at)) best = x;
    });
    return best;
  }
  function answersFor(member) {
    var out = {};
    load('submissions', []).forEach(function (x) {
      if (x.type !== 'intake' || !x.ref || (x.member || null) !== (member || null)) return;
      if (out[x.ref] === undefined || ts(x.at) > out[x.ref].at) out[x.ref] = { at: ts(x.at), text: x.content };
    });
    Object.keys(out).forEach(function (k) { out[k] = out[k].text; });
    return out;
  }
  function saveCritique(sub, parsed) {
    var item = { id: uid(), subId: sub.id, core_claim: parsed.core_claim, strengths: parsed.strengths,
                 findings: parsed.findings, logic_notes: parsed.logic_notes,
                 socratic_questions: parsed.socratic_questions, at: nowIso(), synced: false, member: sub.member };
    var list = load('critiques', []); list.unshift(item); store('critiques', list.slice(0, 300));
    if (!(canWrite() && sub.dbId)) return Promise.resolve(item);
    return pushCritique(item, sub.dbId);
  }
  function pushCritique(item, dbSubId) {
    return dbPost('ec_critiques', {
      member_id: item.member, submission_id: dbSubId, core_claim: item.core_claim.slice(0, 2000),
      strengths: item.strengths, findings: item.findings, logic_notes: item.logic_notes,
      socratic_questions: item.socratic_questions, source: 'pasted-ai'
    }).then(function (rows) { var dbId = rows && rows[0] ? rows[0].id : null; patchLocal('critiques', item.id, { synced: true, dbId: dbId }); item.synced = true; item.dbId = dbId; return item; })
      .catch(function (e) { logError('save critique', e); return item; });
  }
  function categoryFor(pattern) {
    if (/warrant|premise|equivocat|logic|fallac|assum/.test(pattern)) return 'logic';
    if (/thesis|structure|order|pivot/.test(pattern)) return 'structure';
    if (/reading|inference|tone/.test(pattern)) return 'reading';
    return 'prose';
  }
  function bumpErrors(findings, member) {
    var ledger = load('errors_ledger', {});
    var mkey = member || 'device';
    ledger[mkey] = ledger[mkey] || {};
    var mine = ledger[mkey];
    findings.forEach(function (f) {
      var key = (f.pattern || '').toLowerCase().trim().slice(0, 80);
      if (!key) return;
      mine[key] = { count: (mine[key] ? mine[key].count : 0) + 1, category: categoryFor(key), last: nowIso() };
    });
    store('errors_ledger', ledger);
    if (member && session && session.linked) {
      Object.keys(mine).forEach(function (key) {
        var row = mine[key];
        if (!findings.some(function (f) { return (f.pattern || '').toLowerCase().trim().slice(0, 80) === key; })) return;
        dbPost('ec_errors', { member_id: member, category: row.category, pattern_name: key,
                              occurrence_count: row.count, status: 'active', last_seen: row.last },
               '?on_conflict=member_id,pattern_name', 'resolution=merge-duplicates,return=representation')
          .catch(function (e) { logError('save habit', e); });
      });
    }
  }
  function saveReading() {
    var t = $('rTitle').value.trim(), a = $('rAuthor').value.trim();
    if (!t || !a) { msg('recentMsg', 'Add a title and an author first.'); return; }
    var item = { id: uid(), title: t, author: a, focus: $('rFocus').value.trim(), response: $('rResponse').value.trim(), at: nowIso(), synced: false, member: memberSel() };
    var list = load('reading', []); list.unshift(item); store('reading', list.slice(0, 200));
    ['rTitle', 'rAuthor', 'rFocus', 'rResponse'].forEach(function (id) { $(id).value = ''; });
    if (canWrite()) {
      dbPost('ec_reading_log', { member_id: item.member, title: t, author: a, genre: null,
                                 pedagogical_focus: item.focus || null, user_response: item.response || null, completed_at: item.at })
        .then(function (rows) { patchLocal('reading', item.id, { synced: true, dbId: rows[0].id }); renderRecord(); })
        .catch(function (e) { logError('save reading', e); renderRecord(); });
    } else renderRecord();
  }
  function savePulse() {
    var scores = {}, count = 0;
    C.rubric.axes.forEach(function (a) {
      var v = $('pulse-' + a.id).value;
      if (v) { scores[a.id] = Number(v); count++; }
    });
    if (count < 5) { msg('pulseMsg', 'Score at least five lines (close reading is optional for writing drafts).'); return; }
    var item = { id: uid(), type: $('pulseType').value, scores: scores, summary: $('pulseSummary').value.trim(), at: nowIso(), synced: false, member: memberSel() };
    var list = load('assessments', []); list.unshift(item); store('assessments', list.slice(0, 100));
    var draft = $('pulseDraft').value.trim();
    var after = draft ? saveSubmission('revision', 'PULSE', 'Check-in draft', draft) : Promise.resolve(null);
    after.then(function () {
      if (!canWrite()) { msg('pulseMsg', 'Scores saved on this device.', true); return; }
      var col = function (id) { return scores[id] != null ? scores[id] : null; };
      return dbPost('ec_assessments', {
        member_id: item.member, assessment_type: item.type,
        score_clarity: col('clarity'), score_syntax_variety: col('syntax_variety'),
        score_logical_rigor: col('logical_rigor'), score_concrete_detail: col('concrete_detail'),
        score_economy: col('economy'), score_close_reading: col('close_reading'),
        qualitative_summary: item.summary || null, assessed_at: item.at
      }).then(function (rows) { patchLocal('assessments', item.id, { synced: true, dbId: rows[0].id }); msg('pulseMsg', 'Scores saved to the family database.', true); });
    }).catch(function (e) { logError('save scores', e); msg('pulseMsg', 'Scores saved on this device. The database did not take them.'); });
  }
  /* ---------- sync: automatic once signed in and a learner is chosen; the button is a fallback ---------- */
  var syncing = false;
  var syncAgain = false;
  function pushNote(n) {
    var scope = n.scope === 'framework' ? 'framework' : 'learner';
    return fetch(CFG.url + '/rest/v1/gen_notes', {
      method: 'POST', headers: headers('return=minimal'),
      body: JSON.stringify([{ identifier: n.id, project: 'English Class', sub_project: scope,
        status: n.status || 'open', description: (n.text || '').slice(0, 2000), item: (n.where || '').slice(0, 200),
        identifiers: { learner_id: n.learner || null, learner_name: n.learnerName || '',
                       author_id: n.author || null, author_name: n.authorName || '',
                       panel: n.panel || '', lesson_ref: n.ref || '', scope: scope, build: n.version || BUILD },
        version: n.version || BUILD, noted_at: n.at }])
    }).then(function (res) {
      if (!res.ok) return dbFail(res, 'gen_notes');
      patchLocal('notes', n.id, { synced: true });
    });
  }
  function syncNow(quiet) {
    if (!(session && session.linked)) return Promise.resolve();
    if (syncing) { syncAgain = true; return Promise.resolve(); }
    syncing = true;
    var me = memberSel() || null;
    var waiting = 0;
    // Saves with no learner chosen stay on the device: the page does not guess whose they are.
    ['submissions', 'critiques', 'assessments', 'reading'].forEach(function (k) {
      load(k, []).forEach(function (x) { if (!x.synced && !x.member) waiting++; });
    });
    var pending = function (k) { return load(k, []).filter(function (x) { return !x.synced && x.member === me; }).reverse(); };
    var chain = flushDrafts().then(function () {
      return seq(load('notes', []).filter(function (n) { return !n.synced && (n.scope === 'framework' || n.learner); }).reverse(), pushNote);
    });
    if (me) {
      chain = chain.then(function () { return seq(pending('submissions'), pushSubmission); })
        .then(function () {
          var subsNow = load('submissions', []);
          return seq(pending('critiques'), function (c) {
            var sub = subsNow.filter(function (x) { return x.id === c.subId; })[0];
            return sub && sub.dbId ? pushCritique(c, sub.dbId) : null;
          });
        })
        .then(function () { return seq(pending('assessments'), pushAssessment); })
        .then(function () { return seq(pending('reading'), pushReading); })
        .then(function () { return pullAll(me); });
    }
    return chain.then(function () {
      syncing = false;
      if (me) { answers = answersFor(me); refreshIntakeValues(); }
      renderChip(); renderRecord(); renderNotes();
      if (needHome) { needHome = false; renderHome(); }
      if (!quiet) msg('authStatus', waiting ? 'Sent. ' + waiting + ' saves wait until a learner is chosen.' : 'Everything is saved in the family database, and this device has the latest.', true);
      if (syncAgain) { syncAgain = false; return syncNow(true); }
    }).catch(function (e) {
      syncing = false;
      logError('sync', e);
      if (!quiet) msg('authStatus', 'Some saves did not go. They stay on this device and will be sent next time.');
    });
  }
  /* Saves made before a learner was chosen belong to whoever is chosen now: only the device-only ones move. */
  function claimDeviceSaves() {
    var me = memberSel();
    if (!me) { msg('authStatus', 'Choose a family member first.'); return; }
    var moved = 0;
    ['submissions', 'critiques', 'assessments', 'reading'].forEach(function (k) {
      var list = load(k, []);
      list.forEach(function (x) { if (!x.member) { x.member = me; moved++; } });
      store(k, list);
    });
    if (!moved) { msg('authStatus', 'No device-only saves to move.', true); return; }
    msg('authStatus', 'Moved ' + moved + ' device-only saves to ' + memberName(me) + '. Sending now.', true);
    syncNow(true).then(function () { renderRecord(); });
  }
  function seq(items, fn) {
    return items.reduce(function (p, x) { return p.then(function () { return fn(x); }); }, Promise.resolve());
  }
  function pushAssessment(a) {
    var col = function (id) { return a.scores[id] != null ? a.scores[id] : null; };
    return dbPost('ec_assessments', { member_id: a.member, assessment_type: a.type, assessed_at: a.at,
      score_clarity: col('clarity'), score_syntax_variety: col('syntax_variety'), score_logical_rigor: col('logical_rigor'),
      score_concrete_detail: col('concrete_detail'), score_economy: col('economy'), score_close_reading: col('close_reading'),
      qualitative_summary: a.summary || null })
      .then(function (rows) { patchLocal('assessments', a.id, { synced: true, dbId: rows[0].id }); });
  }
  function pushReading(r) {
    return dbPost('ec_reading_log', { member_id: r.member, title: r.title, author: r.author, genre: null,
      pedagogical_focus: r.focus || null, user_response: r.response || null, completed_at: r.at })
      .then(function (rows) { patchLocal('reading', r.id, { synced: true, dbId: rows[0].id }); });
  }
  /* ---------- pull: the database's rows that this device does not have yet (nothing is overwritten) ---------- */
  var needHome = false;
  function pullAll(me) {
    return pullSubmissions(me)
      .then(function () { return pullCritiques(me); })
      .then(function () { return pullReading(me); })
      .then(function () { return pullAssessments(me); })
      .then(function () { return pullProfile(me); })
      .then(function () { applyQuickAnswers(me); });
  }
  function pullSubmissions(me) {
    return dbGet('ec_submissions', '?select=id,submission_type,prompt_ref,prompt_text,content_text,word_count,created_at&member_id=eq.' + me + '&order=created_at.desc&limit=300')
      .then(function (rows) {
        var list = load('submissions', []);
        var seen = {}; list.forEach(function (x) { if (x.dbId) seen[x.dbId] = true; });
        rows.forEach(function (r) {
          if (seen[r.id]) return;
          list.push({ id: uid(), type: r.submission_type, ref: r.prompt_ref || null, prompt: r.prompt_text || '',
                      content: r.content_text || '', words: r.word_count || words(r.content_text || ''),
                      at: r.created_at, synced: true, dbId: r.id, member: me });
        });
        list.sort(function (a, b) { return ts(b.at) - ts(a.at); });
        store('submissions', list.slice(0, 500));
      });
  }
  function pullCritiques(me) {
    return dbGet('ec_critiques', '?select=id,submission_id,core_claim,strengths,findings,logic_notes,socratic_questions,created_at&member_id=eq.' + me + '&order=created_at.desc&limit=300')
      .then(function (rows) {
        var localSub = {}; load('submissions', []).forEach(function (x) { if (x.dbId) localSub[x.dbId] = x.id; });
        var list = load('critiques', []);
        var seen = {}; list.forEach(function (c) {
          if (c.dbId) seen[c.dbId] = true;
          seen[c.subId + '|' + (c.core_claim || '').slice(0, 200)] = true;
        });
        rows.forEach(function (r) {
          if (seen[r.id]) return;
          var sid = localSub[r.submission_id];
          if (!sid || seen[sid + '|' + (r.core_claim || '').slice(0, 200)]) return;
          list.push({ id: uid(), subId: sid, core_claim: r.core_claim || '', strengths: r.strengths || [],
                      findings: r.findings || [], logic_notes: r.logic_notes || [], socratic_questions: r.socratic_questions || [],
                      at: r.created_at, synced: true, dbId: r.id, member: me });
        });
        list.sort(function (a, b) { return ts(b.at) - ts(a.at); });
        store('critiques', list.slice(0, 300));
      });
  }
  function pullReading(me) {
    return dbGet('ec_reading_log', '?select=id,title,author,pedagogical_focus,user_response,completed_at&member_id=eq.' + me + '&order=completed_at.desc&limit=200')
      .then(function (rows) {
        var list = load('reading', []);
        var seen = {}; list.forEach(function (x) { if (x.dbId) seen[x.dbId] = true; else seen[(x.title || '') + '|' + (x.author || '')] = true; });
        rows.forEach(function (r) {
          if (seen[r.id] || seen[(r.title || '') + '|' + (r.author || '')]) return;
          list.push({ id: uid(), title: r.title || '', author: r.author || '', focus: r.pedagogical_focus || '',
                      response: r.user_response || '', at: r.completed_at, synced: true, dbId: r.id, member: me });
        });
        list.sort(function (a, b) { return ts(b.at) - ts(a.at); });
        store('reading', list.slice(0, 200));
      });
  }
  var SCORE_COLS = { score_clarity: 'clarity', score_syntax_variety: 'syntax_variety', score_logical_rigor: 'logical_rigor',
                     score_concrete_detail: 'concrete_detail', score_economy: 'economy', score_close_reading: 'close_reading' };
  function pullAssessments(me) {
    return dbGet('ec_assessments', '?select=id,assessment_type,score_clarity,score_syntax_variety,score_logical_rigor,score_concrete_detail,score_economy,score_close_reading,qualitative_summary,assessed_at&member_id=eq.' + me + '&order=assessed_at.desc&limit=100')
      .then(function (rows) {
        var list = load('assessments', []);
        var seen = {}; list.forEach(function (x) { if (x.dbId) seen[x.dbId] = true; });
        rows.forEach(function (r) {
          if (seen[r.id]) return;
          var scores = {};
          Object.keys(SCORE_COLS).forEach(function (c) { if (r[c] != null) scores[SCORE_COLS[c]] = r[c]; });
          list.push({ id: uid(), type: r.assessment_type, scores: scores, summary: r.qualitative_summary || '',
                      at: r.assessed_at, synced: true, dbId: r.id, member: me });
        });
        list.sort(function (a, b) { return ts(b.at) - ts(a.at); });
        store('assessments', list.slice(0, 100));
      });
  }
  /* Profile and age: one database row with one time. The newer of this device and the database wins. */
  function pullProfile(me) {
    return dbGet('ec_profile', '?select=*&member_id=eq.' + me).then(function (rows) {
      var all = profilesLocal(), ppl = people();
      var mine = all[me] || null, person = ppl[me] || null;
      var localAt = Math.max(ts(mine && mine.at), ts(person && person.at));
      var row = rows[0];
      if (!row) { if (localAt) return pushProfile(me, mine, person, localAt); return null; }
      var serverAt = ts(row.updated_at);
      if (serverAt > localAt) {
        all[me] = { background: row.background_context || '', goals: row.stated_goals || [],
                    noRewrite: !row.guardrail_preferences || row.guardrail_preferences.no_rewrites_by_default !== false,
                    strictLogic: !row.guardrail_preferences || row.guardrail_preferences.strict_logic_audit !== false,
                    at: row.updated_at };
        store('profiles', all);
        if (row.age != null && row.band) {
          ppl[me] = Object.assign({ name: memberName(me), answers: {}, onboarded: true }, person || {}, { age: row.age, band: row.band, at: row.updated_at });
          store('people', ppl);
          needHome = true;
        }
        if (me === memberSel()) fillProfileForm(all[me]);
        return null;
      }
      if (localAt > serverAt) return pushProfile(me, mine, person, localAt);
      return null;
    });
  }
  function pushProfile(me, mine, person, at) {
    var body = { member_id: me, updated_at: new Date(at).toISOString() };
    if (mine) {
      body.background_context = mine.background || null; body.stated_goals = mine.goals || [];
      body.guardrail_preferences = { no_rewrites_by_default: mine.noRewrite !== false, strict_logic_audit: mine.strictLogic !== false };
    }
    if (person && person.age != null && person.band) { body.age = person.age; body.band = person.band; }
    return dbPost('ec_profile', body, '?on_conflict=member_id', 'resolution=merge-duplicates,return=minimal');
  }
  /* The welcome quick answers are saved as one answer; the newer one replaces the device copy. */
  function applyQuickAnswers(me) {
    var q = latestItem('intake', 'welcome-quick', me);
    var ppl = people(), pe = ppl[me];
    if (q && pe && ts(q.at) > ts(pe.at)) {
      try { pe.answers = JSON.parse(q.content); ppl[me] = pe; store('people', ppl); }
      catch (e) { logError('quick answers', e); }
    }
  }

  function autoSync() { if (session && session.linked) syncNow(true); }

  /* ---------- panels: collapsible, remember state per device (P17, P20) ---------- */
  var lastItem = { id: 'home', label: 'Home' };
  var lastPos = { panel: 'Home', ref: '', label: 'Home' };
  function setPos(panelId, ref, text) {
    var panel = $(panelId);
    var title = panel ? panel.querySelector('.phead span').textContent : 'Home';
    var bits = [title];
    if (text) bits.push(text);
    lastPos = { panel: title, ref: ref || '', label: bits.join(' \u00b7 ') };
    var n = $('notePos'); if (n) n.textContent = lastPos.label + (lastPos.ref ? ' (' + lastPos.ref + ')' : '');
  }
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    var panel = t.closest && t.closest('.panel');
    if (!panel) return;
    var week = t.closest('.week');
    var q = t.closest('[data-ref]:not(.panel)');
    var text = week ? week.querySelector('.phead span').textContent
      : (q && q.querySelector('p') ? q.querySelector('p').textContent.slice(0, 70) : '');
    var ref = (q && q.getAttribute('data-ref')) || (week ? week.getAttribute('data-ref') : '') || '';
    setPos(panel.id, ref, text);
  });
  function setPanel(id, open) {
    var panel = $(id); if (!panel) return;
    if (open) { lastItem = { id: id, label: panel.querySelector('.phead span').textContent }; setPos(id, '', ''); }
    var btn = panel.querySelector('.phead'), body = panel.querySelector('.pbody');
    body.hidden = !open;
    if (!open && window.ECSpeed) window.ECSpeed.stop();
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.querySelector('.mark').textContent = open ? '▾' : '▸';
    var state = load('panels', {}); state[id] = open; store('panels', state);
  }

  /* ---------- A: intake ---------- */
  var ALL_PASSAGES = (window.EC_PASSAGES && window.EC_PASSAGES.passages) || C.intake.passages;
  function currentBand() { var p = getPerson(); return p && p.band ? p.band : 'adult'; }
  function curPassages() {
    var b = currentBand();
    return ALL_PASSAGES.filter(function (x) { return (x.band_for || ['older', 'adult']).indexOf(b) >= 0; });
  }
  var passageIndex = load('passageIdx', 0);
  var answers = {};
  var pendingAns = {};
  /* Typing is kept on screen at once and saved as a new answer after a short pause, for the learner it was typed for. */
  function setAnswer(key, val) {
    answers[key] = val;
    if (pendingAns[key]) clearTimeout(pendingAns[key].timer);
    pendingAns[key] = { member: memberSel() || null, text: val, timer: setTimeout(function () { commitPending(key); }, 1500) };
  }
  function commitPending(key) {
    var p = pendingAns[key];
    if (!p) return Promise.resolve(null);
    clearTimeout(p.timer); delete pendingAns[key];
    return commitAnswer(key, p.member, p.text);
  }
  function flushDrafts() {
    return Promise.all(Object.keys(pendingAns).map(commitPending)).then(function (rs) { return rs.filter(Boolean).length; });
  }
  function commitAnswer(ref, member, text) {
    var t = (text || '').trim();
    var cur = latestItem('intake', ref, member || null);
    if (!t || (cur && cur.content === t)) return Promise.resolve(null);
    var prompt = '';
    intakeQuestions(true).forEach(function (q) { if (q.ref === ref) prompt = q.prompt; });
    return saveSubmission('intake', ref, prompt || (cur && cur.prompt) || '', t, member || null);
  }
  function intakeQuestions(every) {
    var out = [];
    (every ? ALL_PASSAGES : curPassages()).forEach(function (p) { p.questions.forEach(function (q) { out.push({ ref: q.id, prompt: q.prompt }); }); });
    out.push({ ref: C.intake.cold_prompt.id, prompt: C.intake.cold_prompt.text });
    out.push({ ref: C.intake.logic_check.id, prompt: C.intake.logic_check.task });
    C.intake.taste_inventory.forEach(function (t) { out.push({ ref: t.id, prompt: t.prompt }); });
    return out;
  }
  /* Put the saved answers into the boxes on screen, without touching a box someone is typing in. */
  function refreshIntakeValues() {
    document.querySelectorAll('[id^="ans-"]').forEach(function (ta) {
      var v = answers[ta.id.slice(4)] || '';
      if (ta !== document.activeElement && ta.value !== v) { ta.value = v; ta.dispatchEvent(new Event('input')); }
    });
  }
  function questionBlock(q) {
    var ta = el('textarea', { id: 'ans-' + q.id, rows: 3, value: answers[q.id] || '' , placeholder: 'Your answer'});
    ta.value = answers[q.id] || '';
    ta.addEventListener('input', function () { setAnswer(q.id, ta.value); });
    var noteKids = [el('b', { text: 'Answer: ' }), q.key];
    if (q.trace) noteKids.push(el('p', { text: 'Look at the text: “' + q.trace + '”' }));
    if (q.why) noteKids.push(el('p', { cls: 'hint', text: q.why }));
    var notes = el('div', { cls: 'notes', hidden: true }, noteKids);
    var reveal = el('button', { cls: 'segment', text: 'Show notes', attrs: { type: 'button' } });
    reveal.className = 'segment';
    reveal.style.marginTop = '6px';
    reveal.addEventListener('click', function () { notes.hidden = !notes.hidden; reveal.textContent = notes.hidden ? 'Show notes' : 'Hide notes'; });
    return el('div', { cls: 'q', attrs: { 'data-ref': q.id } }, [el('p', { text: q.prompt }), ta, reveal, notes]);
  }
  function goPassage(i) {
    var n = curPassages().length || 1;
    passageIndex = (i + n) % n;
    store('passageIdx', passageIndex);
    renderPassage();
  }
  function renderPassage() {
    var list = curPassages();
    if (!list.length) { $('passageBox').textContent = 'Reading for this age is being prepared.'; $('passageTabs').textContent = ''; return; }
    if (passageIndex >= list.length) passageIndex = 0;
    var p = list[passageIndex];
    var box = $('passageBox'); clear(box);
    box.appendChild(el('p', { cls: 'hint', text: (p.title || 'Passage') + (p.author ? ', ' + p.author : '') + (p.year ? ' (' + p.year + ')' : '') + '. Public domain.' }));
    var body = el('p', { cls: 'passage', text: p.text });
    if (window.ECSpeed) {
      box.appendChild(window.ECSpeed.make(function () { return p.text; },
        function (on) { body.classList.toggle('veiled', on); }, currentBand() === 'adult' ? 250 : 120));
    }
    box.appendChild(body);
    p.questions.forEach(function (q) { box.appendChild(questionBlock(q)); });
    var tabs = $('passageTabs'); clear(tabs);
    var prev = el('button', { text: '‹ Previous', attrs: { type: 'button' } });
    var next = el('button', { text: 'Next ›', attrs: { type: 'button' } });
    prev.addEventListener('click', function () { goPassage(passageIndex - 1); });
    next.addEventListener('click', function () { goPassage(passageIndex + 1); });
    tabs.appendChild(prev);
    tabs.appendChild(el('span', { cls: 'count', text: '  Passage ' + (passageIndex + 1) + ' of ' + list.length + '  ' }));
    tabs.appendChild(next);
  }
  function renderIntakeExtras() {
    var cold = C.intake.cold_prompt;
    var cb = $('coldBox'); clear(cb);
    var ta = el('textarea', { id: 'ans-' + cold.id, rows: 10, placeholder: 'Write here' });
    ta.value = answers[cold.id] || '';
    var count = el('p', { cls: 'count' });
    function upd() {
      var n = words(ta.value);
      count.textContent = n + ' words (aim for ' + cold.min_words + ' to ' + cold.max_words + ')';
      count.className = 'count' + (n >= cold.min_words && n <= cold.max_words ? ' good' : '');
      setAnswer(cold.id, ta.value);
    }
    ta.addEventListener('input', upd);
    cb.appendChild(el('p', { cls: 'how', text: cold.text }));
    ta.setAttribute('data-ref', cold.id); cb.appendChild(ta); cb.appendChild(count); upd();

    var lc = C.intake.logic_check;
    var lb = $('logicBox'); clear(lb);
    lb.appendChild(el('p', { cls: 'passage', text: lc.argument }));
    lb.appendChild(el('p', { cls: 'how', text: lc.task }));
    var lta = el('textarea', { id: 'ans-' + lc.id, rows: 6, placeholder: 'Your rebuttal' });
    lta.value = answers[lc.id] || '';
    lta.addEventListener('input', function () { setAnswer(lc.id, lta.value); });
    var ln = el('div', { cls: 'notes', hidden: true }, [el('b', { text: 'Notes:' })].concat(lc.answer_notes.map(function (n) { return el('p', { text: '• ' + n }); })));
    var lr = el('button', { cls: 'segment', text: 'Show notes', attrs: { type: 'button' } });
    lr.addEventListener('click', function () { ln.hidden = !ln.hidden; lr.textContent = ln.hidden ? 'Show notes' : 'Hide notes'; });
    lta.setAttribute('data-ref', lc.id); lb.appendChild(lta); lb.appendChild(lr); lb.appendChild(ln);

    var tb = $('tasteBox'); clear(tb);
    C.intake.taste_inventory.forEach(function (t) {
      var ta2 = el('textarea', { id: 'ans-' + t.id, rows: 2, placeholder: 'Your answer' });
      ta2.value = answers[t.id] || '';
      ta2.addEventListener('input', function () { setAnswer(t.id, ta2.value); });
      tb.appendChild(el('div', { cls: 'q', attrs: { 'data-ref': t.id } }, [el('p', { text: t.prompt }), ta2]));
    });
  }
  function saveIntake() {
    var any = intakeQuestions(false).some(function (q) { return (answers[q.ref] || '').trim(); });
    if (!any) { msg('intakeMsg', 'Write at least one answer first.'); return; }
    flushDrafts().then(function (n) {
      renderRecord();
      var me = memberSel() || null;
      var waiting = load('submissions', []).filter(function (x) { return x.type === 'intake' && !x.synced && (x.member || null) === me; }).length;
      var how;
      if (!(session && session.linked)) how = 'Saved on this device. Sign in to send it to the family database.';
      else if (!me) how = 'Saved on this device. Choose whose record this is to send it to the family database.';
      else if (waiting) how = 'Saved on this device. The family database could not be reached, so it will be sent the next time you press Sync all now.';
      else how = n ? 'Saved ' + n + ' new answer' + (n === 1 ? '' : 's') + ' to the family database.' : 'Already in the family database. Nothing new to save.';
      msg('intakeMsg', how, !waiting);
    });
  }

  /* ---------- B: critique (paste loop; no AI key in the page) ---------- */
  function buildPrompt(draft) {
    var s = C.critique_schema;
    return [
      'You are a diagnostic editor, not a ghostwriter. Read the text between the markers.',
      'Do not rewrite any sentence and do not offer replacement text. Judge only the writing: its effect on a reader, its logic and its structure.',
      'No advice about the writer’s life or feelings.',
      'Return only one JSON object, with these keys:',
      '- core_claim: one sentence on what the piece argues or shows.',
      '- strengths: up to 3 short strings.',
      '- findings: up to 3 objects with observation, why_it_matters, and pattern (one of: buried thesis, throat-clearing, comma chain, nominalization, abstract noun, unstated premise, missing warrant, equivocation, other).',
      '- logic_notes: up to 3 objects with premise, warrant, conclusion and issue (empty string if none).',
      '- socratic_questions: 2 or 3 questions about what the piece leaves out or assumes.',
      'Keys: ' + s.keys.join(', ') + '. Do not add other keys.',
      '',
      '<<<',
      draft,
      '>>>'
    ].join('\n');
  }
  function copyText(text, ok) {
    function fallback() {
      var t = el('textarea', { value: text }); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { logError('copy', e); }
      document.body.removeChild(t);
      msg('critiqueOut', done ? ok : 'Could not copy on this device. Select the draft and prompt by hand.', !!done);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { msg('critiqueOut', ok, true); }, fallback);
    } else fallback();
  }
  function parseReply(raw) {
    var t = (raw || '').trim().replace(/^```(json)?/i, '').replace(/```$/, '').trim();
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('No JSON object found. Ask the chat to return only the JSON.');
    var obj;
    try { obj = JSON.parse(t.slice(a, b + 1)); }
    catch (e) { throw new Error('That is not valid JSON. Ask the chat again for only the JSON object.'); }
    var forbidden = C.critique_schema.forbidden_keys;
    (function walk(x) {
      if (x && typeof x === 'object') Object.keys(x).forEach(function (k) {
        if (forbidden.indexOf(k) >= 0) throw new Error('This reply rewrites text (key "' + k + '"). Refused. Ask again without rewrites.');
        walk(x[k]);
      });
    })(obj);
    var need = C.critique_schema.keys;
    need.forEach(function (k) { if (!(k in obj)) throw new Error('Missing key: ' + k + '.'); });
    if (typeof obj.core_claim !== 'string' || !obj.core_claim.trim()) throw new Error('core_claim must be a sentence.');
    var strs = function (v, n) { return Array.isArray(v) && v.length <= n && v.every(function (x) { return typeof x === 'string'; }); };
    var objs = function (v, keys, n) { return Array.isArray(v) && v.length <= n && v.every(function (o) { return o && typeof o === 'object' && keys.every(function (k) { return typeof o[k] === 'string'; }); }); };
    if (!strs(obj.strengths, 3)) throw new Error('strengths must be up to 3 strings.');
    if (!objs(obj.findings, C.critique_schema.findings_keys, 3)) throw new Error('findings must be up to 3 objects with observation, why_it_matters and pattern.');
    if (!objs(obj.logic_notes, C.critique_schema.logic_keys, 3)) throw new Error('logic_notes must be up to 3 objects with premise, warrant, conclusion and issue.');
    if (!strs(obj.socratic_questions, 3) || !obj.socratic_questions.length) throw new Error('socratic_questions must be 1 to 3 questions.');
    return obj;
  }
  function checkReply() {
    var draft = $('critiqueDraft').value.trim();
    var out = $('critiqueOut'); clear(out);
    if (words(draft) < 20) { out.appendChild(el('p', { cls: 'msg', text: 'Paste a draft of at least 20 words first.' })); return; }
    var parsed;
    try { parsed = parseReply($('critiqueReply').value); }
    catch (e) { out.appendChild(el('p', { cls: 'msg', text: e.message })); return; }
    out.appendChild(el('p', { cls: 'msg', text: 'Checked. Saving…' }));
    saveSubmission('essay', 'CRIT', 'Draft for a read', draft).then(function (sub) {
      return saveCritique(sub, parsed).then(function (crit) {
        bumpErrors(parsed.findings, sub.member);
        renderCritique(parsed, !!(canWrite() && sub.dbId));
        renderRecord();
        return crit;
      });
    }).catch(function (e) { logError('critique', e); msg('critiqueOut', 'Saved on this device, but something failed. See Errors in settings.'); });
  }
  function renderCritique(p, toDb) {
    var out = $('critiqueOut'); clear(out);
    out.appendChild(el('p', { cls: 'how', text: toDb ? 'Saved to the family database.' : 'Saved on this device.' }));
    out.appendChild(el('h3', { text: 'What the piece argues' }));
    out.appendChild(el('p', { text: p.core_claim }));
    out.appendChild(el('h3', { text: 'Strengths' }));
    out.appendChild(el('ul', { cls: 'list' }, p.strengths.map(function (s) { return el('li', { text: s }); })));
    out.appendChild(el('h3', { text: 'Findings' }));
    p.findings.forEach(function (f) {
      out.appendChild(el('div', { cls: 'flag' }, [el('b', { text: f.pattern + ': ' }), f.observation, el('br'), f.why_it_matters]));
    });
    if (p.logic_notes.length) {
      out.appendChild(el('h3', { text: 'Logic (premise, warrant, conclusion)' }));
      p.logic_notes.forEach(function (n) {
        out.appendChild(el('div', { cls: 'q' }, [el('p', { text: 'Premise: ' + n.premise }), el('p', { text: 'Warrant: ' + n.warrant }), el('p', { text: 'Conclusion: ' + n.conclusion }), el('p', { text: 'Issue: ' + (n.issue || 'none named') })]));
      });
    }
    out.appendChild(el('h3', { text: 'Questions for you' }));
    out.appendChild(el('ul', { cls: 'list' }, p.socratic_questions.map(function (q) { return el('li', { text: q }); })));
    out.appendChild(el('p', { cls: 'hint', text: 'This read checks structure, logic and effect on a reader. It does not check facts about the world, and it does not rewrite your text.' }));
  }

  /* ---------- C: sprint 1 ---------- */
  function detect(text) {
    var flags = [];
    C.throat_clearing.patterns.forEach(function (p) {
      var m = text.match(new RegExp(p.pattern, 'gi'));
      if (m) flags.push({ label: p.label, count: m.length, tip: p.tip });
    });
    var longN = C.throat_clearing.long_sentence_words, longs = 0;
    text.split(/[.!?]+/).forEach(function (s) { if (words(s) > longN) longs++; });
    var n = words(text);
    var total = flags.reduce(function (a, f) { return a + f.count; }, 0);
    return { flags: flags, longs: longs, per100: n ? ((total + longs) / n) * 100 : 0, words: n };
  }
  function weekBlock(w) {
    var box = el('div', { cls: 'week', attrs: { 'data-ref': 'S1-W' + w.week } });
    var body = el('div', { cls: 'wbody' });
    body.hidden = true;
    var head = el('button', { cls: 'phead', attrs: { type: 'button', 'aria-expanded': 'false' } }, [el('span', { text: 'Week ' + w.week + ' · ' + w.title }), el('span', { cls: 'mark', text: '▸' })]);
    head.addEventListener('click', function () {
      setPos('panelC', 'S1-W' + w.week, w.title);
      body.hidden = !body.hidden;
      head.setAttribute('aria-expanded', body.hidden ? 'false' : 'true');
      head.querySelector('.mark').textContent = body.hidden ? '▸' : '▾';
    });
    box.appendChild(head);
    box.appendChild(body);
    body.appendChild(el('p', { cls: 'how', text: 'Exit: ' + w.exit }));
    if (w.week === 1) weekOne(body, w);
    if (w.week === 2) weekTwo(body, w);
    if (w.week === 3) weekThree(body, w);
    if (w.week === 4) weekFour(body, w);
    return box;
  }
  function weekOne(body, w) {
    body.appendChild(el('ol', null, w.steps.map(function (s) { return el('li', { text: s }); })));
    var ta = el('textarea', { rows: 8, placeholder: 'Paste 150 words of your own writing' });
    ta.value = load('w1draft', '');
    var out = el('div', { cls: 'out' });
    var status = el('p', { cls: 'count' });
    function run() {
      store('w1draft', ta.value);
      var d = detect(ta.value);
      clear(out);
      if (!d.words) { status.textContent = ''; return; }
      status.textContent = d.words + ' words · ' + d.per100.toFixed(1) + ' flags per 100 words (exit: under 2)';
      status.className = 'count' + (d.per100 < 2 ? ' good' : '');
      d.flags.forEach(function (f) { out.appendChild(el('div', { cls: 'flag' }, [el('b', { text: f.label + ' ×' + f.count + ': ' }), f.tip])); });
      if (d.longs) out.appendChild(el('div', { cls: 'flag' }, [el('b', { text: 'Long run-on ×' + d.longs + ': ' }), 'more than ' + C.throat_clearing.long_sentence_words + ' words in one sentence. Try a period, a dash or a semicolon.']));
      if (!d.flags.length && !d.longs) out.appendChild(el('p', { cls: 'good', text: 'No flags found by this check. Read it aloud before you call it done.' }));
    }
    ta.addEventListener('input', run);
    body.appendChild(ta); body.appendChild(status); body.appendChild(out);
    var cop = el('textarea', { rows: 3, placeholder: 'Copia: five versions of "The river flooded the lower road."' });
    cop.value = load('w1copia', '');
    cop.addEventListener('input', function () { store('w1copia', cop.value); });
    body.appendChild(el('details', { cls: 'more' }, [el('summary', { text: 'Optional: copia drill' }), cop]));
    var save = el('button', { cls: 'big', text: 'Save week 1 drill', attrs: { type: 'button' } });
    save.addEventListener('click', function () {
      if (!ta.value.trim()) return;
      saveSubmission('drill', 'S1-W1', 'Throat-clearing drill', ta.value.trim());
      if (cop.value.trim()) saveSubmission('drill', 'S1-W1-copia', 'Copia: The river flooded the lower road.', cop.value.trim());
      renderRecord();
      msg('weekMsg', 'Week 1 drill saved ' + (canWrite() ? 'to the family database.' : 'on this device.'), true);
    });
    body.appendChild(save);
  }
  function weekTwo(body, w) {
    body.appendChild(el('div', { cls: 'passage', text: w.model }));
    body.appendChild(el('ol', null, w.steps.map(function (s) { return el('li', { text: s }); })));
    var ta = el('textarea', { rows: 6, placeholder: 'Your imitation, about 120 words' });
    ta.value = load('w2draft', '');
    ta.addEventListener('input', function () { store('w2draft', ta.value); });
    var count = el('p', { cls: 'count', text: '' });
    ta.addEventListener('input', function () { count.textContent = words(ta.value) + ' words (aim for about 120)'; });
    body.appendChild(ta); body.appendChild(count);
    var save = el('button', { cls: 'big', text: 'Save week 2 imitation', attrs: { type: 'button' } });
    save.addEventListener('click', function () {
      if (!ta.value.trim()) return;
      saveSubmission('drill', 'S1-W2', 'Imitation of the model paragraph', ta.value.trim());
      renderRecord();
      msg('weekMsg', 'Week 2 imitation saved ' + (canWrite() ? 'to the family database.' : 'on this device.'), true);
    });
    body.appendChild(save);
  }
  function weekThree(body, w) {
    body.appendChild(el('ol', null, w.steps.map(function (s) { return el('li', { text: s }); })));
    var seg = el('div', { cls: 'segment' });
    var chosen = load('w3prompt', 0);
    function show() {
      clear(seg);
      w.prompts.forEach(function (p, i) {
        var b = el('button', { text: 'Prompt ' + (i + 1), attrs: { type: 'button', 'aria-pressed': i === chosen ? 'true' : 'false' } });
        b.addEventListener('click', function () { chosen = i; store('w3prompt', i); show(); });
        seg.appendChild(b);
      });
      promptBox.textContent = w.prompts[chosen];
    }
    var promptBox = el('p', { cls: 'how' });
    body.appendChild(seg); body.appendChild(promptBox);
    show();
    var ta = el('textarea', { rows: 14, placeholder: 'Your piece, 500 to 800 words' });
    ta.value = load('w3draft', '');
    var count = el('p', { cls: 'count' });
    ta.addEventListener('input', function () {
      store('w3draft', ta.value);
      var n = words(ta.value);
      count.textContent = n + ' words (aim for 500 to 800)';
      count.className = 'count' + (n >= 500 && n <= 800 ? ' good' : '');
    });
    count.textContent = words(ta.value) + ' words (aim for 500 to 800)';
    body.appendChild(ta); body.appendChild(count);
    var save = el('button', { cls: 'big', text: 'Save week 3 piece', attrs: { type: 'button' } });
    save.addEventListener('click', function () {
      if (!ta.value.trim()) return;
      saveSubmission('essay', 'S1-W3', w.prompts[chosen], ta.value.trim());
      renderRecord();
      msg('weekMsg', 'Week 3 piece saved ' + (canWrite() ? 'to the family database.' : 'on this device.'), true);
    });
    body.appendChild(save);
  }
  function weekFour(body, w) {
    body.appendChild(el('ol', null, w.steps.map(function (s) { return el('li', { text: s }); })));
    var targetLine = el('p', { cls: 'how' });
    function latestW3() {
      var list = load('submissions', []).filter(function (s) { return s.ref === 'S1-W3'; });
      return list.length ? list[0] : null;
    }
    function refresh() {
      var s = latestW3();
      if (!s) targetLine.textContent = 'Save your week 3 piece first. The target is 75% of its word count.';
      else targetLine.textContent = 'Week 3 piece: ' + s.words + ' words. Target after the cut: ' + Math.round(s.words * 0.75) + ' words.';
    }
    refresh();
    body.appendChild(targetLine);
    var ta = el('textarea', { rows: 12, placeholder: 'Your cut version' });
    ta.value = load('w4draft', '');
    var count = el('p', { cls: 'count' });
    function upd() {
      store('w4draft', ta.value);
      var s = latestW3(); var target = s ? Math.round(s.words * 0.75) : null;
      var n = words(ta.value);
      count.textContent = n + ' words' + (target ? ' (target ' + target + ')' : '');
      count.className = 'count' + (target && n <= target ? ' good' : '');
    }
    ta.addEventListener('input', upd);
    upd();
    var reasons = el('textarea', { rows: 4, placeholder: 'For each cut: repeated, delayed the claim, or no concrete detail. One line each.' });
    reasons.value = load('w4reasons', '');
    reasons.addEventListener('input', function () { store('w4reasons', reasons.value); });
    body.appendChild(ta); body.appendChild(count);
    body.appendChild(el('details', { cls: 'more' }, [el('summary', { text: 'Optional: why each cut went' }), reasons]));
    var save = el('button', { cls: 'big', text: 'Save week 4 cut', attrs: { type: 'button' } });
    save.addEventListener('click', function () {
      if (!ta.value.trim()) return;
      saveSubmission('revision', 'S1-W4', 'Cut to 75%', ta.value.trim() + (reasons.value.trim() ? '\n\nCut reasons:\n' + reasons.value.trim() : ''));
      renderRecord();
      msg('weekMsg', 'Week 4 cut saved ' + (canWrite() ? 'to the family database.' : 'on this device.'), true);
    });
    body.appendChild(save);
  }
  function renderSprint() {
    var head = $('sprintHead'); clear(head);
    head.appendChild(el('p', { cls: 'how', text: 'Sprint 1 · ' + C.sprint1.theme + '. Do one week at a time.' }));
    head.appendChild(el('p', { id: 'weekMsg', cls: 'msg' }));
    var wk = $('weeks'); clear(wk);
    C.sprint1.weeks.forEach(function (w) { wk.appendChild(weekBlock(w)); });
  }

  /* ---------- D: pulse ---------- */
  function renderPulse() {
    var box = $('pulseAxes'); clear(box);
    C.rubric.axes.forEach(function (a) {
      var sel = el('select', { id: 'pulse-' + a.id });
      sel.appendChild(el('option', { value: '', text: '–' }));
      for (var i = 1; i <= 10; i++) sel.appendChild(el('option', { value: String(i), text: String(i) }));
      box.appendChild(el('div', { cls: 'q' }, [
        el('p', { text: a.label }),
        el('p', { cls: 'hint', text: '1: ' + a.anchor_1 + ' 5: ' + a.anchor_5 + ' 10: ' + a.anchor_10 }),
        sel
      ]));
    });
  }

  /* ---------- E: record ---------- */
  function renderRecord() {
    var rec = $('recent'); clear(rec);
    var me = memberSel() || null;
    var mine = function (x) { return (x.member || null) === me; };
    var subs = load('submissions', []).filter(mine).slice(0, 8);
    if (!subs.length) rec.appendChild(el('li', { text: 'Nothing saved yet.' }));
    subs.forEach(function (s) {
      rec.appendChild(el('li', { text: (s.at || '').slice(0, 10) + ' · ' + s.type + (s.ref ? ' · ' + s.ref : '') + ' · ' + s.words + ' words · ' + (s.synced ? 'family database' : 'this device') }));
    });
    var led = $('ledger'); clear(led);
    var ledger = load('errors_ledger', {})[me || 'device'] || {};
    var keys = Object.keys(ledger).sort(function (a, b) { return ledger[b].count - ledger[a].count; });
    if (!keys.length) led.appendChild(el('li', { text: 'No habits counted yet. They appear after a read is saved.' }));
    keys.slice(0, 8).forEach(function (k) { led.appendChild(el('li', { text: k + ': ' + ledger[k].count + ' (' + ledger[k].category + ')' })); });
  }


  /* ---------- Notes for improvement (local first; shared family table gen_notes when signed in) ---------- */
  function noteId() { return 'EC-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(); }
  var remoteNotes = [];
  function loadRemoteNotes() {
    if (!(session && session.linked)) return Promise.resolve();
    return dbGet('gen_notes', '?select=identifier,sub_project,status,description,identifiers,item,noted_at&project=eq.' + encodeURIComponent('English Class') + '&order=noted_at.desc&limit=200')
      .then(function (rows) { remoteNotes = rows; renderNotes(); })
      .catch(function (e) { logError('load notes', e); });
  }
  /* The family log shows everyone's notes (open first, then done), not only one learner's. */
  function remoteFor() {
    return remoteNotes.slice().sort(function (a, b) {
      var ao = a.status === 'open' ? 0 : 1, bo = b.status === 'open' ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return (b.noted_at || '') < (a.noted_at || '') ? -1 : 1;
    });
  }
  function setRemoteStatus(identifier, status) {
    fetch(CFG.url + '/rest/v1/gen_notes?identifier=eq.' + encodeURIComponent(identifier), {
      method: 'PATCH', headers: headers('return=minimal'), body: JSON.stringify({ status: status })
    }).then(function (res) { if (!res.ok) return dbFail(res, 'gen_notes'); loadRemoteNotes(); })
      .catch(function (e) { logError('note status', e); });
  }
  function renderNotes() {
    var list = $('noteList'); clear(list);
    var filter = $('noteFilter').value;
    var remote = remoteFor().filter(function (r) { return filter === 'all' || r.status === 'open'; });
    remote.slice(0, 50).forEach(function (r) {
      var ids = r.identifiers || {};
      var doneBtn = el('button', { cls: 'segment', text: r.status === 'open' ? 'Mark done' : 'Reopen', attrs: { type: 'button' } });
      doneBtn.addEventListener('click', function () { setRemoteStatus(r.identifier, r.status === 'open' ? 'done' : 'open'); });
      list.appendChild(el('li', null, [
        el('b', { text: (r.status === 'open' ? 'Request' : 'Done') + ' · ' + (r.sub_project === 'framework' ? 'Framework' : (ids.learner_name || 'Learner')) + (ids.author_name ? ' · by ' + ids.author_name : '') + ' · ' + (ids.panel || r.item || '') + ' · ' + (r.noted_at || '').slice(0, 10) }),
        el('p', { text: r.description }), doneBtn
      ]));
    });
    var remoteIds = remoteNotes.map(function (r) { return r.identifier; });
    var notes = load('notes', []).filter(function (n) { return remoteIds.indexOf(n.id) < 0; })
      .filter(function (n) { return filter === 'all' || n.status === 'open'; });
    if (!notes.length) list.appendChild(el('li', { text: filter === 'all' ? 'No notes yet.' : 'No open notes.' }));
    notes.slice(0, 50).forEach(function (n) {
      var doneBtn = el('button', { cls: 'segment', text: n.status === 'open' ? 'Mark done' : 'Reopen', attrs: { type: 'button' } });
      doneBtn.addEventListener('click', function () { setNoteStatus(n.id, n.status === 'open' ? 'done' : 'open'); });
      list.appendChild(el('li', null, [
        el('b', { text: (n.scope === 'framework' ? 'Framework' : (n.learnerName || 'No learner')) + ' · ' + (n.where || '') + ' · ' + (n.at || '').slice(0, 10) + ' · ' + n.status + (n.authorName ? ' · by ' + n.authorName : '') }),
        el('p', { text: n.text }), doneBtn
      ]));
    });
  }
  function setNoteStatus(id, status) {
    var notes = load('notes', []);
    notes.forEach(function (n) { if (n.id === id) n.status = status; });
    store('notes', notes);
    renderNotes();
    var n = notes.filter(function (x) { return x.id === id; })[0];
    if (n && n.synced && session) {
      fetch(CFG.url + '/rest/v1/gen_notes?identifier=eq.' + encodeURIComponent(id), {
        method: 'PATCH', headers: headers('return=minimal'), body: JSON.stringify({ status: status })
      }).then(function (res) { if (!res.ok) return dbFail(res, 'gen_notes'); })
        .catch(function (e) { logError('note status', e); });
    }
  }
  function noteLearner() { var id = memberSel(); return id ? { id: id, name: memberName(id) } : null; }
  function noteAuthor() {
    if (!(session && session.linked && session.authorId)) return null;
    return { id: session.authorId, name: memberName(session.authorId) };
  }
  function saveNote() {
    var text = $('noteText').value.trim();
    if (!text) { msg('noteMsg', 'Write the note first.'); return; }
    var scope = $('noteScope').value === 'framework' ? 'framework' : 'learner';
    var learner = scope === 'learner' ? noteLearner() : null;
    if (scope === 'learner' && !learner) { msg('noteMsg', 'Choose whose record this note is about, or pick Whole framework.'); return; }
    var author = noteAuthor();
    var note = { id: noteId(), at: nowIso(), status: 'open', text: text, scope: scope,
                 learner: learner ? learner.id : null, learnerName: learner ? learner.name : '',
                 author: author ? author.id : null, authorName: author ? author.name : '',
                 panel: lastPos.panel, ref: lastPos.ref, where: lastPos.label, version: BUILD, synced: false };
    var notes = load('notes', []); notes.unshift(note); store('notes', notes.slice(0, 300));
    $('noteText').value = '';
    renderNotes();
    if (!session || !session.linked) { msg('noteMsg', 'Saved on this device.', true); return; }
    pushNote(note).then(function () {
      loadRemoteNotes();
      renderNotes();
      msg('noteMsg', 'Saved, and sent to the family notes list.', true);
    }).catch(function (e) { logError('save note', e); msg('noteMsg', 'Saved on this device. The family list did not take it.'); });
  }


  /* ---------- who is learning: a profile per person, age band, get to know you ---------- */
  var BAND_LABEL = { little: 'Little learner', early: 'Early reader', older: 'Junior', adult: 'Adult' };
  var WQ = [
    { key: 'likes', q: 'Do you like stories?', opts: ['Yes', 'Sometimes', 'Not yet'] },
    { key: 'feel', q: 'How does reading feel?', opts: ['Easy', 'Okay', 'Hard'] },
    { key: 'goal', q: 'What do you want to get better at?', opts: ['Reading', 'Writing', 'Both'] }
  ];
  var wAnswers = {};
  var wAge = null;
  function personKey() { return memberSel() || 'device'; }
  function people() { return load('people', {}); }
  function getPerson() { return people()[personKey()] || null; }
  function savePerson(p) { var all = people(); all[personKey()] = p; store('people', all); }
  function bandFor(age) {
    age = Number(age);
    if (age <= 6) return 'little';
    if (age <= 9) return 'early';
    if (age <= 12) return 'older';
    return 'adult';
  }
  function renderChip() {
    var p = getPerson() || {};
    var name = (canWrite() && memberSel()) ? memberName(memberSel()) : (p.name || '');
    $('whoChip').textContent = name ? name + (p.band ? ' · ' + BAND_LABEL[p.band] : '') : 'Who is learning?';
  }
  function showWelcomeStep(n) {
    ['wStep1', 'wStep2', 'wStep3'].forEach(function (id, i) { $(id).hidden = (i + 1) !== n; });
  }
  function renderAges() {
    var box = $('wAge'); clear(box);
    [4, 5, 6, 7, 8, 9, 10, 11, 12, 13].forEach(function (a) {
      var label = a === 13 ? '13 or older' : String(a);
      var b = el('button', { text: label, attrs: { type: 'button', 'aria-pressed': wAge === a ? 'true' : 'false' } });
      b.addEventListener('click', function () { wAge = a; renderAges(); showWelcomeStep(3); });
      box.appendChild(b);
    });
  }
  function renderQs() {
    var box = $('wQs'); clear(box);
    WQ.forEach(function (item) {
      var row = el('div', { cls: 'q' }, [el('p', { text: item.q })]);
      item.opts.forEach(function (o) {
        var b = el('button', { cls: 'qchoice', text: o, attrs: { type: 'button', 'aria-pressed': wAnswers[item.key] === o ? 'true' : 'false' } });
        b.addEventListener('click', function () { wAnswers[item.key] = o; renderQs(); });
        row.appendChild(b);
      });
      box.appendChild(row);
    });
  }
  function renderWelcome() {
    $('welcome').hidden = false; $('today').hidden = true; $('moreParts').hidden = true;
    var skipName = !!(canWrite() && memberSel());
    if (skipName) { wAge = null; wAnswers = {}; showWelcomeStep(2); }
    else { $('wName').value = ''; showWelcomeStep(1); }
    renderAges(); renderQs();
  }
  function loadPersonFromDb() {
    var id = memberSel();
    if (!id || getPerson()) return;
    var m = members.filter(function (x) { return x.id === id; })[0];
    if (!m || !m.band) return;
    savePerson({ name: m.name, age: m.age, band: m.band, answers: {}, onboarded: true, at: null });
    renderHome();
  }
  function finishWelcome() {
    var name = (canWrite() && memberSel()) ? memberName(memberSel()) : $('wName').value.trim();
    if (!name || wAge === null) { msg('wMsg', 'Please tell us your name and age first.'); return; }
    var p = { name: name, age: wAge, band: bandFor(wAge), answers: wAnswers, onboarded: true, at: nowIso() };
    savePerson(p);
    saveSubmission('intake', 'welcome-quick', 'Quick questions at first open', JSON.stringify(wAnswers), memberSel() || null);
    if (canWrite()) {
      dbPost('ec_profile', { member_id: memberSel(), age: wAge, band: p.band, updated_at: p.at },
             '?on_conflict=member_id', 'resolution=merge-duplicates,return=representation')
        .catch(function (e) { logError('save age band', e); });
    }
    renderHome();
  }
  function renderHome() {
    renderChip();
    var p = getPerson();
    if (!p || !p.onboarded) { renderWelcome(); return; }
    $('welcome').hidden = true; $('today').hidden = false;
    document.body.className = 'band-' + p.band;
    var child = p.band === 'little' || p.band === 'early';
    $('todayHello').textContent = 'Hi, ' + p.name + '!';
    $('todayText').textContent = child ? 'Stories to read, think about and write. About ten minutes.' : 'Let’s start with one short reading. It takes about ten minutes.';
    $('todayBtn').hidden = child;
    $('kidsGo').hidden = p.band === 'adult';
    $('moreParts').hidden = !(p.band === 'older' || p.band === 'adult');
    $('moreParts').open = false;
  }
  function startToday() {
    setPanel('panelA', true);
    $('panelA').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function newPerson() {
    var all = people(); delete all[personKey()]; store('people', all);
    openDrawer(false);
    renderHome();
  }

  /* ---------- settings drawer ---------- */
  function openDrawer(open) {
    $('drawer').hidden = !open; $('sheetBg').hidden = !open;
    $('gearBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function dbCheck() {
    $('authStatus').textContent = 'Checking…';
    fetch(CFG.url + '/auth/v1/health', { headers: { apikey: CFG.key } })
      .then(function (res) {
        if (!res.ok) throw new Error('auth health HTTP ' + res.status);
        return dbGet('ec_members', '?select=user_id&limit=1');
      })
      .then(function () { msg('authStatus', 'Database reachable. ' + (session ? (session.linked ? 'Linked.' : 'Not linked.') : 'Not signed in.'), true); })
      .catch(function (e) { logError('database check', e); msg('authStatus', 'Could not reach the family database. Saves stay on this device.'); });
  }

  /* ---------- wire up ---------- */
  function init() {
    $('buildLabel').textContent = BUILD;
    $('contentLabel').textContent = 'v' + C.version + ', ' + ALL_PASSAGES.length + ' passages, ' + C.sprint1.weeks.length + ' sprint weeks';
    var state = load('panels', {});
    ['panelA', 'panelB', 'panelC', 'panelD', 'panelE'].forEach(function (id) {
      var btn = document.querySelector('#' + id + ' .phead');
      btn.addEventListener('click', function () { setPanel(id, $(id + '-body').hidden); });
      setPanel(id, !!state[id]);
    });
    document.querySelectorAll('.card').forEach(function (c) {
      c.addEventListener('click', function () {
        var id = c.getAttribute('data-open');
        setPanel(id, true);
        $(id).scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    var vl = $('versionList'); clear(vl);
    VERSION_LOG.forEach(function (v) { vl.appendChild(el('li', { text: v[0] + ' · ' + v[1] })); });
    renderPassage(); renderIntakeExtras(); renderSprint(); renderPulse(); renderRecord();
    $('memberSelect').addEventListener('change', onMemberChange);
    window.addEventListener('online', autoSync);
    refreshSession();
    setInterval(function () { if (session) refreshSession(); }, 50 * 60 * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) autoSync(); });
    $('whoChip').addEventListener('click', function () { openDrawer(true); if ($('memberBox').hidden === false) $('memberSelect').focus(); });
    $('wNameNext').addEventListener('click', function () {
      var n = $('wName').value.trim();
      if (!n) { msg('wMsg', 'Please type your first name.'); return; }
      showWelcomeStep(2);
    });
    $('wDone').addEventListener('click', finishWelcome);
    $('todayBtn').addEventListener('click', startToday);
    $('newPerson').addEventListener('click', newPerson);
    renderHome();
    onMemberChange();

    $('saveIntake').addEventListener('click', saveIntake);
    $('copyPrompt').addEventListener('click', function () {
      var draft = $('critiqueDraft').value.trim();
      if (words(draft) < 20) { msg('critiqueOut', 'Paste a draft of at least 20 words first.'); return; }
      copyText(buildPrompt(draft), 'Copied. Paste it into your AI chat, then paste the reply below.');
    });
    $('critiqueDraft').addEventListener('input', function () {
      var t = $('critiqueDraft').value; store('critiqueDraft', t);
      $('critiqueCount').textContent = words(t) + ' words';
    });
    $('critiqueDraft').value = load('critiqueDraft', ''); $('critiqueCount').textContent = words($('critiqueDraft').value) + ' words';
    $('checkReply').addEventListener('click', checkReply);
    $('savePulse').addEventListener('click', savePulse);
    $('saveReading').addEventListener('click', saveReading);

    $('gearBtn').addEventListener('click', function () { openDrawer(true); });
    $('closeDrawer').addEventListener('click', function () { openDrawer(false); });
    $('sheetBg').addEventListener('click', function () { openDrawer(false); });
    $('signIn').addEventListener('click', signIn);
    $('signOut').addEventListener('click', signOut);
    $('syncNow').addEventListener('click', function () { syncNow(false); });
    $('claimSaves').addEventListener('click', claimDeviceSaves);
    $('saveProfile').addEventListener('click', saveProfile);
    onMemberChange();
    $('noteSave').addEventListener('click', saveNote);
    $('noteFilter').addEventListener('change', renderNotes);
    renderNotes();
    $('dbCheck').addEventListener('click', dbCheck);
    $('showErrors').checked = !!state.showErrors;
    $('showErrors').addEventListener('change', function () {
      var s = load('panels', {}); s.showErrors = $('showErrors').checked; store('panels', s); renderErrors();
    });
    renderErrors();
    setAuthUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
