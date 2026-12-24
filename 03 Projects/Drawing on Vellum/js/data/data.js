/* Drawing on Vellum: app.data. Keeps the open project on this device within a second of a change, sends it on when signed
   in (data/sync.js), and opens, makes and puts away projects. See rewrite/contract.md for what it gives.

   Where a change goes: the document -> `pending` here -> the device, with its mark -> the database.
   What is pending is also written down as the page is closed, so a tab that is shut in the middle loses nothing.
   Two tabs on one project tell each other what they saved, and read it from the device.                              */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const SOON = 350, PIECE = 200, LATE = 90000, LEFT = 'vl2.unsaved.', PREFS = 'vl2.prefs';
  const { IN_PROJECT, newer, tombstone } = V.records;
  const EXAMPLE = /^example-(birdfeeder|bike)(-|$)/;
  const iso = (after) => new Date(Math.max(Date.now(), (Date.parse(after) || 0) + 1)).toISOString();
  const bare = (project) => { const p = Object.assign({}, project); delete p.example; return p; };
  const kept = {                                     // a few words, at once; the device's own store is not ready that early
    read(key) { try { return JSON.parse(root.localStorage.getItem(key) || 'null'); } catch (e) { return null; } },
    write(key, value) {
      try { if (value === null) root.localStorage.removeItem(key); else root.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* full, or a private window */ }
    },
    keys(start) { try { return Object.keys(root.localStorage).filter((k) => k.startsWith(start)); } catch (e) { return []; } },
  };
  // The session goes through here, so a browser that refuses storage still opens the page.
  const storage = { getItem: (k) => root.localStorage.getItem(k), setItem: (k, v) => root.localStorage.setItem(k, v), removeItem: (k) => root.localStorage.removeItem(k) };

  V.createData = function (app) {
    const { doc } = app, events = V.events(), tab = V.uid('tab');
    const device = V.createDevice(), old = V.readOldDevice(root.indexedDB);
    const cloud = V.createCloud({ fetch: (...a) => root.fetch(...a), storage }), left = LEFT + tab;
    const prefs = Object.assign({}, kept.read(PREFS)), projects = new Map(), touched = new Map(), keys = new Map();
    const flying = new Set();                        // on their way to the device
    let pending = new Map(), timer = 0, trouble = '', waiting = 0, turn = Promise.resolve(), started = false, line = null;
    const told = () => events.tell('status', status()), listed = () => events.tell('projects', list());

    // ---------- to the device ----------
    function note(table, record) {
      const key = `${table}/${record.id}`, had = pending.get(key);
      pending.set(key, { table, record: had ? newer(record, had.record) : record });
      if (!timer) timer = setTimeout(() => { flush().catch(app.fail); }, SOON);
    }
    async function flush() {
      clearTimeout(timer); timer = 0;
      if (!pending.size) return;
      const list = [...pending.values()], mine = pending;
      pending = new Map(); flying.add(mine);
      let out;
      try { out = await device.save(list); } catch (err) {
        flying.delete(mine);
        for (const e of mine.values()) { const key = `${e.table}/${e.record.id}`; if (!pending.has(key)) pending.set(key, e); }
        trouble = 'This device could not keep a copy. Free some space, or keep the page open until it saves.';
        timer = setTimeout(() => { flush().catch(app.fail); }, 5000);
        told();
        return;
      }
      trouble = '';
      flying.delete(mine);
      if (!flying.size && !pending.size) for (const key of kept.keys(left)) kept.write(key, null);
      // Another tab was later: its copy is taken here too.
      for (const e of out.newer) show(e.table, [e.record]);
      touch(out.taken);
      if (list.some((e) => e.table !== 'usage')) { say(out.taken); sync.changed(); }
      await count();
    }
    async function count() { waiting = (await device.waiting()).filter((e) => e.table !== 'usage').length; told(); }
    function touch(list) {
      let any = false;
      for (const { table, record } of list) {
        const p = table === 'projects' ? record.id : record.project;
        if (table === 'projects') { projects.set(record.id, record); any = true; }
        if (table === 'keys') { keys.set(record.id, record); any = true; }
        if (p && IN_PROJECT.includes(table) && !(touched.get(p) >= record.updated)) touched.set(p, record.updated);
      }
      if (any) listed();
    }
    // Changes made here that belong to no open document (a name, a profile), or to a project that is not open.
    async function save(list) { const out = await device.save(list); touch(out.taken); say(out.taken); sync.changed(); await count(); }
    async function edit(table, id, fields) {
      if (doc.get(table, id)) { doc.change('Saved', (tx) => tx.patch(table, id, fields), { undo: false }); return; }
      await flush();                                 // the last change to it may not be on the device yet
      const was = await device.get(table, id);
      if (was && !was.deleted) await save([{ table, record: Object.assign({}, was, fields, { updated: iso(was.updated) }) }]);
    }

    // ---------- from the database, or from another tab ----------
    function show(table, records) {
      const open = doc.project();
      const mine = open && IN_PROJECT.includes(table) ? records.filter((r) => r.project === open.id) : [];
      if (mine.length) doc.receive(table, mine);
      if (table === 'usage') app.usage.receive(records);
      if (table === 'keys') for (const r of records) keys.set(r.id, r);
      if (table === 'projects') for (const r of records) { projects.set(r.id, r); if (open && r.id === open.id && !r.deleted) doc.setProject(r); }
    }
    const take = (table, records) => inTurn(async () => {
      await flush();
      const list = [];
      if (table === 'projects') await rescue.hold(records);
      if (table === 'sheets') await rescue.note(records);
      for (const r of records) if (!r.deleted || table === 'projects' || await device.get(table, r.id)) list.push({ table, record: r });
      const { taken } = await device.receive(list);
      if (!taken.length) return;
      show(table, taken.map((e) => e.record));
      touch(taken);
      say(taken);
      if (table === 'keys') listed();
    });
    // Deleted on another device: deleted wins, but what was drawn here and never sent is kept as a project of its own.
    async function gone(id, copy) {
      const open = doc.project();
      pending = new Map([...pending].filter(([, e]) => e.record.project !== id));
      await device.forget(id);
      if (open && open.id === id) {
        app.toast(copy ? `This project was deleted on another device. Your copy, with what you drew since, is “${copy.name}”.` : 'This project was deleted on another device.');
        await load(copy ? copy.id : best());
        pending = new Map([...pending].filter(([, e]) => e.record.project !== id));
      } else if (copy) app.toast(`“${copy.name}”: a project deleted on another device had new work from here.`);
    }
    async function settle() {                         // everything has come down
      await flush();
      await rescue.sheets();
      for (const { id, copy } of await rescue.projects()) await gone(id, copy);
    }
    // One at a time: opening a project, and taking what came down.
    const inTurn = (job) => { const next = turn.then(job, job); turn = next.catch(() => {}); return next; };

    // ---------- other tabs ----------
    function say(list) {
      if (!line || !list.length) return;
      try { line.postMessage({ from: tab, list: list.map((e) => [e.table, e.record.id]) }); } catch (e) { /* the other tab reads it when it is next looked at */ }
    }
    async function hear(e) {
      if (!e.data || e.data.from === tab) return;
      if (e.data.erased) { abandon(); root.location.reload(); return; }
      const by = new Map();
      for (const [table, id] of e.data.list) {
        const r = await device.get(table, id);
        if (r) by.set(table, (by.get(table) || []).concat(r));
      }
      for (const [table, records] of by) {
        show(table, records); touch(records.map((record) => ({ table, record })));
        const open = doc.project(), lost = table === 'projects' && records.find((r) => r.deleted && open && r.id === open.id);
        if (lost) await inTurn(() => load(best()));
      }
      await count();
    }
    // Looked at again: whatever another tab or a closed laptop did meanwhile.
    async function again() {
      cloud.look();
      const p = doc.project();
      if (p && !p.example && device.ok) {
        const records = await device.project(p.id);
        if (doc.project() === p) for (const t of IN_PROJECT) if (records[t].length) doc.receive(t, records[t]);
      }
      sync.tick();
    }

    const media = V.createMedia({ doc, device, old, cloud, edit, told, fail: (e) => app.fail(e) });
    const rescue = V.createRescue({ device, media, projects, save, show, toast: (text) => app.toast(text) });
    const sync = V.createSync({
      device, cloud, take, flush, pulled: () => inTurn(settle), fail: (e) => app.fail(e), files: { send: media.send, tidy: media.tidy },
      told() { told(); if (!sync.state.busy) count().catch(app.fail); },
    });

    // ---------- projects ----------
    const alive = () => [...projects.values()].filter((p) => !p.deleted);
    function list() {
      return alive().map((p) => ({ id: p.id, name: p.name || 'Project', archived: !!p.archived, updated: [p.updated, touched.get(p.id) || ''].sort()[1] }))
        .sort((a, b) => (a.updated < b.updated ? 1 : -1));
    }
    const best = () => { const p = list().find((q) => !q.archived); return p ? p.id : exampleId('birdfeeder'); };
    // An example someone draws on is their project, so each look at one has an id of its own: two devices never mix theirs.
    const exampleId = (which, id) => (/^example-[a-z]+-/.test(id || '') && !projects.has(id) ? id : `example-${which}-${V.uid('n')}`);
    async function load(id, anew) {
      await flush();
      const p = anew ? null : projects.get(id), which = (!p || p.deleted) && /^example-([a-z]+)/.exec(id);
      if ((!p || p.deleted) && !(which && V.SEEDS[which[1]])) throw new Error('That project is not on this device yet. Sign in to bring it down.');
      const from = which ? V.example(which[1], exampleId(which[1], id)) : { project: p, records: await device.project(id) };
      doc.open(from.project, from.records);
      const first = V.sheets.visible(doc.sheets()).filter(V.sheets.isDrawing).sort((a, b) => V.numbers.compare(a.number, b.number))[0];
      app.session.set({ sheet: first ? first.id : null, items: [], full: null });
      setPref('last', doc.project().id);
      if (!sync.state.pulled && cloud.signedIn() && !doc.project().example) app.toast('Still bringing your work down. More sheets may come in a moment.');
      return doc.project();
    }
    const openProject = (id) => inTurn(() => load(id));
    function nextName() { const names = new Set(alive().map((p) => p.name)); let n = alive().length + 1; while (names.has(`Project ${n}`)) n++; return `Project ${n}`; }
    const tidyName = (text) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    async function newProject(name) {
      const e = V.example('blank', V.uid('p')), updated = iso();
      const p = Object.assign(bare(e.project), { name: tidyName(name) || nextName(), updated });
      await add(p, e.records);
      return openProject(p.id);
    }
    // A whole project that was not here: new, brought over from 1.7.0, or from a file.
    async function add(project, records) {
      const all = [{ table: 'projects', record: project }];
      for (const t of IN_PROJECT) for (const r of records[t] || []) all.push({ table: t, record: r });
      await save(all);
      return project;
    }
    async function change(id, fields) {
      const p = projects.get(id) || (doc.project() && doc.project().id === id ? doc.project() : null);
      if (!p || p.deleted) return;
      if (p.example) { adopt(fields); return; }
      const next = Object.assign({}, p, fields, { updated: iso(p.updated) });
      for (const k of Object.keys(next)) if (next[k] === null) delete next[k];
      projects.set(id, next);
      if (doc.project() && doc.project().id === id) doc.setProject(next);
      await save([{ table: 'projects', record: next }]);
    }
    async function archive(id, on) { await change(id, { archived: on === false ? null : true }); if (on !== false && doc.project().id === id) await openProject(best()); }
    // Everything in it goes, here and everywhere: each record keeps only its mark, and our own files leave the bucket.
    async function remove(id) {
      await inTurn(async () => {
        await flush();
        const p = projects.get(id);
        if (!p || p.deleted) return;
        const records = await device.project(id), all = [{ table: 'projects', record: tombstone('projects', p, iso(p.updated)) }];
        for (const t of IN_PROJECT) for (const r of records[t]) if (!r.deleted) all.push({ table: t, record: tombstone(t, r, iso(r.updated)) });
        await media.discard(records.media.filter((r) => !r.deleted), 0);
        await save(all);
        if (doc.project().id === id) await load(best());
      });
      if (!cloud.signedIn()) await media.tidy();
    }
    async function readProject(id) {
      const open = doc.project();
      if (open && open.id === id) return { project: open, records: Object.fromEntries(IN_PROJECT.map((t) => [t, doc.all(t)])) };
      const project = projects.get(id);
      if (!project || project.deleted) return null;
      const records = await device.project(id);
      for (const t of IN_PROJECT) records[t] = records[t].filter((r) => !r.deleted);
      return { project, records };
    }
    // An example someone has changed is their own project from then on.
    function adopt(fields) {
      const p = Object.assign(bare(doc.project()), fields, { updated: iso() });
      projects.set(p.id, p);
      doc.setProject(p);
      note('projects', p);
      for (const t of IN_PROJECT) for (const r of doc.all(t)) note(t, r);
      setPref('last', p.id);
    }
    doc.on('change', ({ changes, source }) => {
      if (source === 'remote') return;
      if (doc.project() && doc.project().example) adopt();
      for (const c of changes) note(c.table, c.after);
    });
    app.usage.on('change', (row) => note('usage', row));

    // ---------- preferences, shortcuts, notes ----------
    function setPref(key, value) {
      prefs[key] = value;
      kept.write(PREFS, Object.assign({}, kept.read(PREFS), { [key]: value }));
      return started ? device.setPref(`my:${key}`, value).catch(app.fail) : Promise.resolve();
    }
    async function saveKeys(profile) {
      const was = keys.get(profile.id), record = Object.assign({}, was, profile, { id: profile.id || V.uid('k'), updated: iso(was && was.updated) });
      keys.set(record.id, record);
      await save([{ table: 'keys', record }]);
      return record;
    }
    async function notes() {                         // of every project, newest first
      await flush();
      return (await device.table('notes')).filter((n) => !n.deleted).sort((a, b) => String(b.at || b.updated).localeCompare(String(a.at || a.updated)));
    }

    // ---------- the light ----------
    function status() {
      const s = sync.state, bad = s.refused.reduce((n, r) => n + r.count, 0), more = { waiting: waiting + pending.size, busy: s.busy, saved: s.at };
      const say = (level, text, why) => Object.assign({ level, text, why }, more);
      if (started && !device.ok) return say('issue', 'ISSUES', 'This browser keeps nothing after you close it (a private window?). Save a copy, or sign in, before you leave.');
      if (trouble || media.trouble()) return say('issue', 'ISSUES', trouble || media.trouble());
      if (!cloud.signedIn()) return say('local', 'LOCAL ONLY', 'Your work is kept on this device. Sign in to save it to the database.');
      if (bad) return say('issue', 'ISSUES', `${bad} ${bad === 1 ? 'change is' : 'changes are'} on this device only. The database said: ${s.refused[0].why}`);
      if (root.navigator.onLine === false) return say('local', 'LOCAL ONLY', 'You are offline. Your work is kept on this device and is sent when you are back.');
      if (s.error) return say('local', 'LOCAL ONLY', `${s.error} It is tried again every minute.`);
      if (!s.pulled) return say('local', 'LOCAL ONLY', 'Bringing your projects down.');
      if (s.since && Date.now() - s.since > LATE) return say('local', 'LOCAL ONLY', 'The newest changes have not reached the database yet.');
      return say('saved', 'AUTOSAVE ON', s.at ? `Last checked with the database at ${new Date(s.at).toLocaleTimeString()}.` : 'Connecting to the database.');
    }

    // ---------- signing in and out ----------
    // What is here goes up and what is there comes down. Nothing on either side is cleared.
    async function arrive() {
      const looking = doc.project() && doc.project().example;
      if (!(await sync.run(true))) return false;
      const p = doc.project();
      if (looking && p.example && list().some((q) => !q.archived)) await openProject(best());
      events.tell('ready');
      return true;
    }
    async function signIn(email, password) {
      await cloud.signIn(String(email).trim(), password);
      media.retry();
      await sync.fresh();
      await arrive();
      if (sync.state.error) throw new Error(sync.state.error);
    }
    async function signOut() { await flush(); if (cloud.signedIn()) await sync.run(false); sync.halt(); cloud.signOut(); }
    function abandon() { sync.halt(); started = false; clearTimeout(timer); pending = new Map(); }
    // Clears this device: every project, file and setting. What the database has stays there. The page opens again, empty.
    async function startOver() {
      abandon();
      if (line) line.postMessage({ from: tab, erased: true });
      await device.erase();
      for (const key of kept.keys('vl2.')) kept.write(key, null);
      cloud.signOut();
      root.location.reload();
    }
    cloud.on('signed', (on) => { events.tell('signed', on); told(); });

    async function start() {
      await device.open();
      const there = await device.prefs().catch(() => ({}));
      for (const [k, v] of Object.entries(there)) if (k.startsWith('my:') && prefs[k.slice(3)] === undefined) prefs[k.slice(3)] = v;
      started = true;
      for (const key of kept.keys(LEFT)) {          // a page was closed before the device had these
        await device.save(kept.read(key) || []).then(() => kept.write(key, null), app.fail);
      }
      await sync.load();
      for (const p of await device.table('projects')) projects.set(p.id, p);
      for (const [p, t] of Object.entries(there.touched || {})) touched.set(p, t);
      for (const k of await device.table('keys')) keys.set(k.id, k);
      if (!prefs.device) setPref('device', V.uid('dev'));
      if (prefs.usage === false) app.usage.open('', []); else app.usage.open(prefs.device, await device.table('usage'));
      const last = projects.get(prefs.last), can = last ? !last.deleted : EXAMPLE.test(prefs.last || '');
      await inTurn(() => load(can ? prefs.last : best()));
      watch();
      await count();
      listed();
      if (cloud.signedIn()) arrive().catch(app.fail); else { media.tidy().catch(app.fail); setTimeout(() => events.tell('ready'), 0); }
    }
    // All that the device does not have yet, in pieces: when the browser has no room for all of them, some still fit.
    function unsaved() {
      const all = [...flying, pending].flatMap((m) => [...m.values()]), out = [];
      for (let i = 0; i < all.length; i += PIECE) out.push(all.slice(i, i + PIECE));
      return out;
    }
    function leave() {                               // the page may not be here a moment from now
      unsaved().forEach((list, i) => kept.write(`${left}.${i}`, list));
      if (started) { flush().catch(() => {}); device.setPref('touched', Object.fromEntries(touched)).catch(() => {}); }
    }
    function watch() {
      const { document: page } = root;
      page.addEventListener('visibilitychange', () => {
        if (page.visibilityState !== 'hidden') { again().catch(app.fail); return; }
        leave();
        if (sync.state.since) sync.run(false);
      });
      root.addEventListener('pagehide', leave);
      // So much at once that it may not fit: the browser asks first.
      root.addEventListener('beforeunload', (e) => { if (unsaved().length > 4) e.preventDefault(); });
      root.addEventListener('pageshow', (e) => { if (e.persisted) again().catch(app.fail); });
      root.addEventListener('online', () => { media.retry(); if (cloud.signedIn()) sync.soon(); told(); });
      root.addEventListener('offline', told);
      root.addEventListener('storage', (e) => {      // signed in or out in another tab
        const was = cloud.signedIn();
        if (e.key !== 'vl.session') return;
        cloud.look();
        if (!was && cloud.signedIn()) sync.fresh().then(arrive).catch(app.fail);
      });
      if (root.BroadcastChannel) { line = new root.BroadcastChannel('vl2'); line.onmessage = (e) => { hear(e).catch(app.fail); }; }
      setInterval(() => { if (page.visibilityState !== 'hidden') sync.tick(); told(); }, 30000);
    }

    const data = {
      start, on: events.on, status, projects: list, openProject, newProject,
      openExample: (which) => inTurn(() => load(`example-${which}`, true)),
      examples: () => Object.keys(V.SEEDS).filter((k) => k !== 'blank').map((id) => ({ id, name: V.SEEDS[id].name })),
      rename: (id, name) => { const n = tidyName(name); return n ? change(id, { name: n }) : Promise.resolve(); },
      archive, remove, readProject, add,
      signedIn: cloud.signedIn, signIn, signOut, startOver,
      // Send and fetch now. True when it all went through.
      syncNow: async () => { media.retry(); return cloud.signedIn() ? sync.run(true) : false; },
      flush, media, device, old,
      ready: () => sync.state.pulled,                // everything the database had has come down once
      prefs: { get: (key) => prefs[key], set: setPref },
      keys: { list: () => [...keys.values()].filter((k) => !k.deleted), save: saveKeys },
      notes: { all: notes },
      cloud: { sketches: cloud.sketches, sketch: cloud.sketch },
      exists: (id) => projects.has(id), wasDeleted: (id) => !!(projects.get(id) || {}).deleted,
    };
    data.from17 = V.createOld({ data, device, cloud, old });
    return data;
  };
})(typeof window !== 'undefined' ? window : globalThis);
