/* Drawing on Vellum: the page. An endless board of sheets; Pencil draws on the vellum, fingers move the board.
   Sheets and operations are kept on this device first, and sent to the database when signed in. */
(function () {
  'use strict';
  const V = window.VL;
  const BUILD = '0.7.0';
  const B = V.board, { W, H, BAR } = B;           // a sheet on the board, in board units (js/board.js)
  const LOD = { card: 240, live: 1000 };          // on-screen widths where the detail changes
  const $ = (s) => document.querySelector(s);
  const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = () => new Date().toISOString();

  const board = $('#board'), ctx = board.getContext('2d');
  let dpr = 1;
  const state = { sheets: [], entries: [], view: { x: -40, y: -40, z: 0.8 }, active: '' };
  const prefs = { invention: 'blank', fingerDraw: false, notes: [], projects: [] };   // shared by every project; invention is the open one
  let tool = 'pencil', viewRev = null, penSeen = false;
  let turnedId = null, allVersions = false, remoteNotes = null, doneNotes = false, barNews = null, refreshing = false, renders = 0;
  const versions = new Map(), stills = new Map();   // past models, and pictures of the 3-D views held on one
  const cache = new Map();                        // sheet id -> { card, preview } pictures
  let cloud, view3d, anim = null;

  // ---------- data ----------------------------------------------------------
  const sheetById = (id) => state.sheets.find((s) => s.id === id);
  const active = () => { const s = sheetById(state.active); return s && !V.sheetHidden(s) ? s : undefined; };
  const shownSheets = () => V.shownSheets(state.sheets);          // not archived, not deleted
  const isDrawing = (s) => s.kind !== 'view';
  const KINDS = { sheet: 'not defined yet', front: 'Front elevation', side: 'Side elevation', top: 'Plan', sketch: 'Sketch', view: '3-D view' };
  const title = (s) => (s.letter ? `${s.letter} · ${s.name}` : s.name);

  // What the sheets show: the model, any proposals on top, or an earlier revision being looked at.
  function world() {
    if (viewRev !== null) {
      const old = V.replay(state.entries, viewRev), now = V.replay(state.entries);
      const had = new Set(old.parts.map((o) => o.id));
      return { model: old, marked: new Set(), ghost: now, ghostIds: new Set(now.parts.map((o) => o.id).filter((i) => !had.has(i))) };
    }
    const p = V.withProposals(state.entries), base = V.replay(state.entries);
    const ghostIds = new Set([...p.changed, ...p.removed.map((r) => r.id)]);
    return { model: p.model, marked: new Set([...p.added, ...p.changed]), ghost: base, ghostIds, problems: p.problems };
  }
  let W0 = null;                                  // the world, computed once per change
  const current = () => W0 || (W0 = world());
  // A 3-D view that was stepped back or pinned shows that version, with no proposals. Any other shows the latest.
  const held = (s) => s.kind === 'view' && s.rect.ver !== undefined;
  function worldOf(s) {
    if (!held(s)) return current();
    const v = Math.min(s.rect.ver, V.revision(state.entries));
    let w = versions.get(v);
    if (!w) {
      const model = V.replay(state.entries, v);
      versions.set(v, w = { model, marked: new Set(), ghost: null, ghostIds: new Set(), sig: JSON.stringify(model.parts) });
    }
    return w;
  }
  const modelKey = () => `${viewRev}|${state.entries.map((e) => `${e.id}:${e.status[0]}${e.rev ?? ''}`).join(',')}`;
  let mkey = '';
  const contentKey = (s) => `${!!s.rect.see}|${s.kind === 'view' ? JSON.stringify([s.rect.cam || null, s.rect.ver ?? null]) : ''}|${held(s) ? worldOf(s).sig : mkey}|${(s.strokes || []).length}|${(s.strokes || []).filter((x) => x.built).length}|${s.partial ? 'p' : ''}|${s.kind}|${s.win && [s.win.u0, s.win.v0, s.win.w]}`;

  function newSheet(kind, x, y, id, letter) {
    const s = { id, letter: letter || null, kind, name: KINDS[kind], def: null, rect: { x, y }, strokes: [], speech: [], takes: [], note: '', made_at: null, status: 'draft', reply: '', dirty: true };
    s.win = V.defaultWindow(V.replay(state.entries), s);
    return s;
  }
  // A new invention starts with one blank sheet, A, and the 3-D view. The examples come with three defined sheets.
  function firstBoard(which) {
    state.entries = V.seedEntries(which);
    state.sheets = [];
    state.reply = '';
    const add = (key, kind, x, y, letter) => state.sheets.push(newSheet(kind, x, y, `${which}-${key}`, letter));
    if (!V.isExample(which)) { add('A', 'sheet', 0, 0, 'A'); add('view', 'view', 680, 0); }
    else { add('A', 'front', 0, 0, 'A'); add('view', 'view', 680, 0); add('B', 'side', 0, 540, 'B'); add('C', 'top', 680, 540, 'C'); }
    state.active = `${which}-A`;
    state.view = { x: -40, y: -40, z: 0.8 };
  }
  const nextLetter = () => V.letter(state.sheets.reduce((m, s) => (s.letter ? Math.max(m, V.letterIndex(s.letter)) : m), -1) + 1);
  function addSheet() {
    const letter = nextLetter(), [x, y] = B.freeSpot(shownSheets());
    const s = newSheet('sheet', x, y, `${prefs.invention}-${letter}`, letter);
    s.rect.z = B.nextZ(shownSheets());
    state.sheets.push(s);
    state.active = s.id;
    fit([s]);
    touch(s);
    panels();
  }
  // ---------- the roll: folding, see-through, order, more views (js/board.js) --
  function place(s, to) {
    s.rect = Object.assign({}, s.rect, to);
    touch(s); panels(); draw();
  }
  const O = V.overlay;                            // trace paper: js/overlay.js
  function fold(s) {                               // a stack folds as one
    const folded = !s.rect.folded;
    for (const q of O.stack(shownSheets(), s)) { cache.delete(q.id); q.rect = Object.assign({}, q.rect, { folded }); touch(q); }
    panels(); draw();
  }
  function raise(s) { const up = O.raise(shownSheets(), s); if (up.length) { up.forEach(touch); draw(); } }
  // Laying over, lifting off, redefining and resizing all move inches, so every sheet involved must be loaded.
  function loaded(list) {
    const waiting = list.filter((s) => s.partial);
    if (!waiting.length) return true;
    waiting.forEach(fetchSheet);
    toast('Still loading. Try again in a moment.');
    return false;
  }
  function layOver(s, onto) {
    const b = s && onto && O.target(shownSheets(), s, onto);
    if (!b || !loaded(O.stack(shownSheets(), s).concat(O.stack(shownSheets(), b)))) return;
    O.lay(shownSheets(), s, b).forEach((q) => { cache.delete(q.id); touch(q); });
    state.active = s.id;
    raise(s); fit([s]); panels();
  }
  function liftOff(s) {
    if (!s || !O.base(shownSheets(), s)) return;
    cache.delete(s.id);
    O.lift(s, B.freeSpot(shownSheets()));
    s.rect.z = B.nextZ(shownSheets());
    touch(s); fit([s]); panels();
  }
  // The "lay over" picker for the sheet in use: the sheets it could go on, the one under it first.
  function renderOverlay() {
    const s = active(), pick = $('#layBase');
    const could = s ? B.ordered(shownSheets()).reverse().filter((b) => O.target(shownSheets(), s, b) === b) : [];
    could.sort((x, y) => B.overlaps(s, y) - B.overlaps(s, x));
    const keep = pick.value;
    pick.replaceChildren(...(could.length ? could : [null]).map((b) => el('option', { value: b ? b.id : '' }, b ? title(b) : 'no sheet to lie on')));
    if (could.some((b) => b.id === keep)) pick.value = keep;
    pick.disabled = $('#layOver').disabled = !could.length;
    $('#liftOff').disabled = !s || !O.base(shownSheets(), s);
  }
  const sheetActions = {
    fold,
    see: (s) => { cache.delete(s.id); place(s, { see: !s.rect.see }); },
    go: (s) => {
      state.active = s.id;
      if (s.rect.folded) fold(s);
      raise(s); fit([s]); panels();
    },
  };
  function foldOthers() {
    const keep = active() ? O.stack(shownSheets(), active()) : [];
    for (const s of shownSheets()) if (!keep.includes(s) && !s.rect.folded) fold(s);
  }
  function unfoldAll() { for (const s of shownSheets()) if (s.rect.folded) fold(s); }
  function arrange(how) {
    const moved = how(shownSheets().filter((s) => !O.base(shownSheets(), s)));   // a stack is arranged as one
    new Set(moved.concat(O.settle(shownSheets()))).forEach(touch);
    fit(shownSheets()); panels();
  }
  // Another look at the same model, with its own camera. Given a version, the new view is pinned to it.
  function addView(ver) {
    const [x, y] = B.freeSpot(shownSheets());
    const s = newSheet('view', x, y, `${prefs.invention}-${uid('view')}`);
    const turn = shownSheets().filter((q) => q.kind === 'view').length;
    s.rect.z = B.nextZ(shownSheets());
    s.rect.cam = { theta: ANGLE.theta + turn * 1.57, phi: ANGLE.phi };
    if (Number.isInteger(ver)) Object.assign(s.rect, { ver, pin: true });
    state.sheets.push(s);
    state.active = s.id;
    fit([s]); touch(s); panels();
  }
  // The one renderer draws every view: lend it this sheet's angle, then give it back.
  const ANGLE = { theta: -0.75, phi: 1.12 };      // until a view has been turned by hand
  const angleOf = (s) => Object.assign({ radius: 90, span: 0 }, ANGLE, s.rect.cam);
  function withCamera(s, paint) {
    if (s.id === liveId) return paint();
    const keep = Object.assign({}, view3d.camera);
    Object.assign(view3d.camera, angleOf(s));
    const out = paint();
    Object.assign(view3d.camera, keep);
    const live = liveId && sheetById(liveId);       // the live view gets its own parts back
    if (live) { const w = worldOf(live); view3d.set(w.model.parts, w.marked); }
    view3d.draw();
    return out;
  }
  let liveId = null;                              // the view sheet the live 3-D camera belongs to
  // What a sheet is, whether said, typed or picked. The latest one wins.
  function define(s, kind, how) {
    if (!s || s.kind === 'view' || s.partial) return;
    const layers = O.stack(shownSheets(), s);
    if (layers.length > 1 && !loaded(layers)) return;
    s.def = kind === 'sheet' ? null : { how };
    if (s.kind !== kind) {
      s.kind = kind;
      s.name = KINDS[kind];
      if (kind !== 'sketch' && kind !== 'sheet') {
        const model = current().model;
        if (layers.length > 1) {                     // shift them all alike, so their lines still match
          if (s === layers[0] && layers.some((q) => q.strokes.length)) layers.forEach((q) => V.reframe(q, kind));
        } else if (s.strokes.length) V.reframe(s, kind); else s.win = V.defaultWindow(model, s);
        s.win = V.growWindow(model, s);
        if (layers.length > 1) { O.settle(shownSheets()); layers.forEach((q) => { cache.delete(q.id); touch(q); }); }
      }
      cache.delete(s.id);
    }
    touch(s);
    panels();
    draw();
  }

  let saveTimer = 0, sendTimer = 0;
  // Pictures on the screen cannot be stored; the sheet keeps the picture's data instead.
  const stored = (st) => ({ sheets: st.sheets.map((s) => { const c = Object.assign({}, s); delete c.thumb; delete c.fetching; return c; }), entries: st.entries, view: max && st === state ? max.view : st.view, active: st.active, reply: st.reply });
  const snapshotState = () => stored(state);
  const saveNow = () => Promise.all([V.store.put(`state:${prefs.invention}`, snapshotState()), V.store.put('prefs', prefs)]);
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveNow().catch(fail), 300);
  }
  // Each sheet is saved on its own, a few seconds after its last change, when signed in.
  function touch(s) {
    s.dirty = true;
    s.updated = nowIso();
    save();
    if (cloud.signedIn()) { clearTimeout(sendTimer); sendTimer = setTimeout(() => syncSheets().catch(fail), 3000); }
  }

  // Each project keeps its own sheets and parts. Switching puts one away and brings the other out.
  const nameOf = (id) => V.projectName(prefs.projects, id);
  const thumbOf = (s) => { if (s.preview) { s.thumb = new Image(); s.thumb.onload = draw; s.thumb.src = s.preview; } };
  // A project that is in the database but not on this device is read from there, never started afresh over it.
  async function load(which) {
    if (!cloud.signedIn()) { toast(`“${nameOf(which)}” is in the database. Sign in (⚙️) to load it.`); return null; }
    cloud.use(which, nameOf(which));
    try {
      const st = { sheets: [], entries: await cloud.listEntries(), view: { x: -40, y: -40, z: 0.8 }, active: '', reply: '' };
      for (const r of await cloud.listSheets()) { const s = { id: r.id, strokes: [], speech: [], takes: [], note: '' }; adopt(s, r); st.sheets.push(s); }
      st.sheets.sort((x, y) => (x.letter ? V.letterIndex(x.letter) : 1e6) - (y.letter ? V.letterIndex(y.letter) : 1e6));
      st.active = (st.sheets[0] || {}).id || '';
      return st;
    } catch (e) { toast(`Could not load “${nameOf(which)}”. Are you online?`); return null; }
  }
  async function open(which) {
    if (V.voice.current()) await record();
    unmax();
    let opened = false;
    await queued(async () => {
      clearTimeout(saveTimer);
      clearTimeout(sendTimer);
      if (state.sheets.length && !isGone(prefs.invention)) await saveNow().catch(fail);
      const saved = await V.store.get(`state:${which}`).catch(() => null);
      const entry = prefs.projects.find((p) => p.id === which);
      let remote = null;
      if (!(saved && saved.sheets) && entry && entry.inDb && (cloud.signedIn() || which !== V.FIRST_PROJECT)) {
        remote = await load(which);
        if (!remote) { cloud.use(prefs.invention, nameOf(prefs.invention)); renderProjects(); return; }
      }
      prefs.invention = which;
      Object.assign(state, { sheets: [], entries: [], reply: '' });
      if (saved && saved.sheets) { Object.assign(state, saved); state.sheets.forEach((s) => { if (s.partial) thumbOf(s); }); }
      else if (remote && remote.sheets.length) Object.assign(state, remote);
      else { firstBoard(which); if (remote && remote.entries.length) state.entries = remote.entries; }
      for (const s of state.sheets) delete s.fetching;
      if (!active()) state.active = (shownSheets()[0] || {}).id || '';
      viewRev = null; stroke = null; gesture = null; queue = []; cache.clear();
      if (view3d) view3d.forget();
      cloud.use(which, nameOf(which));
      renderProjects();
      changed();
      if (!saved) fit(shownSheets());
      if (!saved && !remote && !V.isExample(which)) toast('Draw on sheet A, then say or type what it is: “this is a plan”.');
      opened = true;
    });
    if (opened && cloud.signedIn()) await refresh();
  }

  // ---------- projects --------------------------------------------------------
  function renderProjects() {
    const now = prefs.invention;
    const option = (value, text) => el('option', { value }, text);
    $('#invention').replaceChildren(
      ...V.visibleProjects(prefs.projects).map((p) => option(p.id, p.name)),
      ...Object.keys(V.SEEDS).filter(V.isExample).map((id) => option(id, `Example: ${V.SEEDS[id].name.toLowerCase()}`)),
      option('+new', '＋ New project'));
    $('#invention').value = now;
    const field = $('#projectName'), example = V.isExample(now);
    if (document.activeElement !== field) field.value = nameOf(now);
    field.disabled = $('#renameProject').disabled = example;
    $('#archiveProject').disabled = $('#deleteProject').disabled = example || V.visibleProjects(prefs.projects).length < 2;
    const away = prefs.projects.filter((p) => p.archived && !p.deleted);
    $('#archivedProjectsBox').hidden = !away.length;
    $('#archivedProjects').replaceChildren(...away.map((p) => el('li', null, el('span', null, p.name), el('div', { class: 'row' },
      button('Restore', () => archiveProject(p.id, false), { 'data-restore': p.id }),
      button('Delete…', () => askDeleteProject(p.id), { 'data-delete': p.id })))));
    $('#projectList').replaceChildren(...V.visibleProjects(prefs.projects).map((p) => el('li', null,
      button(`${p.name} · ${p.inDb ? (p.rename ? 'in the database, new name waiting' : 'in the database') : 'on this device only'}`,
        () => open(p.id).catch(fail), { class: p.id === now ? 'rev on' : 'rev', 'data-project': p.id }))));
  }
  async function newProject() {
    const id = V.newProjectId();
    prefs.projects.push({ id, name: V.nextName(prefs.projects), inDb: false });
    await open(id);
    save();
    syncProjects();
  }
  function renameProject() {
    const entry = prefs.projects.find((p) => p.id === prefs.invention), name = V.cleanName($('#projectName').value);
    if (!entry || !name || name === entry.name) { renderProjects(); return; }
    Object.assign(entry, { name, rename: true });
    $('#projectName').blur();
    renderProjects();
    save();
    syncProjects();
  }
  // Puts one stored project into the database while another stays on the screen.
  async function saveStored(id) {
    const st = await V.store.get(`state:${id}`).catch(() => null);
    if (!st || !st.sheets) return;
    const entry = prefs.projects.find((p) => p.id === id);
    // Your own project: anything not yet sent. An example: only what was changed by hand.
    const waiting = st.sheets.some((s) => s.dirty && !s.partial && (entry || s.updated)) || st.entries.some((e) => e.dirty);
    if (!waiting && !(entry && !entry.inDb)) return;
    cloud.use(id, nameOf(id));
    await doSync(st, id);
    await pushEntries(st);
    await V.store.put(`state:${id}`, stored(st));
    if (entry) entry.inDb = true;
  }
  // When signed in: learn which projects the database has, send new names, and save every project kept here.
  async function syncProjects() {
    if (!cloud.signedIn()) return;
    try {
      await queued(async () => {
        try {
          prefs.projects = V.mergeProjects(prefs.projects, await cloud.listBoards());
          renderProjects();
          for (const p of prefs.projects.filter((x) => x.deleted)) {
            if (await V.store.get(`state:${p.id}`).catch(() => null)) await clearDevice(p.id);
            if (p.purge) await purgeProject(p);
          }
          const others = prefs.projects.filter((p) => !p.deleted).map((p) => p.id).concat(Object.keys(V.SEEDS).filter(V.isExample)).filter((id) => id !== prefs.invention);
          for (const id of others) await saveStored(id);
          const open = prefs.projects.find((p) => p.id === prefs.invention);
          if (open && !open.inDb && !open.deleted) { await doSync(); await pushEntries(); open.inDb = true; }
          // New names go last, so a project counts as saved only once its sheets are there.
          for (const p of prefs.projects.filter((x) => x.rename && !x.deleted)) {
            const name = p.name;
            await cloud.renameBoard(p.id, name);
            p.inDb = true;
            if (p.name === name) delete p.rename;
          }
          for (const p of prefs.projects.filter((x) => x.flag && !x.deleted)) {
            const at = p.archAt;
            await cloud.flagBoard(p.id, p.name, { archived: !!p.archived, archAt: at });
            p.inDb = true;
            if (p.archAt === at) delete p.flag;
          }
        } finally {
          cloud.use(prefs.invention, nameOf(prefs.invention));
          renderProjects();
          await V.store.put('prefs', prefs).catch(fail);      // what was learned is not left to a timer
          save();
        }
      });
      await leave();                                // outside the queue: opening takes its own turn
    } catch (e) { fail(e); }
  }

  // ---------- archive and delete (js/remove.js) ------------------------------
  const entryOf = (id) => prefs.projects.find((p) => p.id === id);
  const isGone = (id) => !!(entryOf(id) || {}).deleted;
  const forget = (takes) => Promise.all(takes.map((t) => V.store.del(`audio:${t}`).catch(fail)));
  function ask(text, run) {
    $('#confirmText').textContent = text;
    $('#confirm').hidden = false;
    $('#confirmYes').onclick = () => { $('#confirm').hidden = true; Promise.resolve(run()).catch(fail); };
    $('#confirmNo').onclick = () => { $('#confirm').hidden = true; };
  }
  function after(s) {                                // a sheet has left the roll, or come back
    cache.delete(s.id);
    if (!active()) state.active = (shownSheets()[0] || {}).id || '';
    touch(s); panels(); draw();
    if (cloud.signedIn()) syncSheets().catch(fail);
  }
  async function archiveSheet(s, on) {
    if (!s) return;
    if (V.voice.current()) await record();
    s.rect = Object.assign({}, s.rect, { archived: on, archAt: nowIso() });
    if (!on) { s.rect.z = B.nextZ(shownSheets()); state.active = s.id; }
    after(s);
  }
  function askDeleteSheet(s) {
    if (!s) return;
    ask(`Delete ${s.letter ? `sheet ${title(s)}` : s.name}? Its drawing, words and recordings are removed everywhere. This cannot be undone.`, async () => {
      if (V.voice.current()) await record();
      await forget(V.wipe(s));                     // the database row says which were uploaded
      after(s);
      await saveNow();
    });
  }
  // The open project was put away: go to another.
  async function leave() {
    const entry = entryOf(prefs.invention);
    if (V.isExample(prefs.invention) || (entry && !entry.deleted && !entry.archived)) return;
    prefs.projects = V.projectList(prefs.projects);
    await open(V.visibleProjects(prefs.projects)[0].id);
  }
  // A deleted project leaves nothing on this device.
  async function clearDevice(id) {
    const st = id === prefs.invention ? state : await V.store.get(`state:${id}`).catch(() => null);
    if (st && st.sheets) await forget(st.sheets.flatMap((s) => V.wipe(s)));
    if (id === prefs.invention) { state.entries = []; cache.clear(); }
    await V.store.del(`state:${id}`).catch(fail);
  }
  async function archiveProject(id, on) {
    const p = entryOf(id);
    if (!p || (on && V.visibleProjects(prefs.projects).length < 2)) return;
    Object.assign(p, { archived: on, archAt: nowIso(), flag: true });
    if (on && id === prefs.invention) await leave();
    renderProjects(); save();
    await syncProjects();
  }
  function askDeleteProject(id) {
    const p = entryOf(id);
    if (!p || (!p.archived && V.visibleProjects(prefs.projects).length < 2)) return;
    ask(`Delete the project “${p.name}”? All its drawings, words and recordings are removed everywhere. This cannot be undone.`, async () => {
      if (V.voice.current()) await record();
      clearTimeout(saveTimer); clearTimeout(sendTimer);
      await queued(async () => {
        Object.assign(p, { deleted: true, purge: true, rename: false, flag: false });
        await V.store.put('prefs', prefs);                 // the mark is kept before anything else
        await clearDevice(id);
      });
      await leave();
      renderProjects(); save();
      await syncProjects();
    });
  }
  // In the database: mark the project first, so other devices stop writing to it, then empty each sheet.
  async function purgeProject(p) {
    cloud.use(p.id, p.name);
    await cloud.flagBoard(p.id, p.name, { deleted: true });
    let clean = true;
    for (const r of await cloud.listSheets()) {
      const full = await cloud.getSheet(r.id);
      if (!full) continue;
      for (const t of V.wipe(full)) clean = (await dropAudio(full.id, t)) && clean;
      if (clean) await cloud.pushSheet(V.tombstoneRow(full, nowIso()));      // else keep the list of recordings, to retry
    }
    if (clean) delete p.purge;
  }
  async function dropAudio(sheetId, take) {
    try { await cloud.removeAudio(`${sheetId}/${take}`); return true; } catch (e) { return /not.?found/i.test(e.message); }
  }

  // ---------- messages ------------------------------------------------------
  let toastTimer = 0;
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
  }
  function fail(err) {
    const li = document.createElement('li');
    li.textContent = (err && err.message) || String(err);
    $('#errorList').appendChild(li);
    $('#errors').hidden = false;
  }
  function status() {
    $('#pill').textContent = cloud.signedIn() ? (state.sheets.some((s) => s.dirty && s.updated) ? 'Saving…' : 'Saved to the database') : 'Saved on this device';
  }

  // ---------- board geometry -------------------------------------------------
  const size = () => ({ w: board.clientWidth, h: board.clientHeight });

  // ---------- maximize (js/max.js): one sheet, or one stack, fills the screen --
  let max = null;                                  // { id, view, size }: the board as it was
  const maxStack = () => { const s = max && shownSheets().find((q) => q.id === max.id); return s ? O.stack(shownSheets(), s) : []; };
  // The sheet being drawn on: the chosen one of the stack, else the top one.
  const maxSheet = () => { const all = maxStack(); return all.find((s) => s.id === state.active) || B.ordered(all).pop(); };
  const zoomLimit = (z) => (max ? V.max.clamp(z, V.max.fit(maxSheet().rect, size()).z) : Math.min(Math.max(z, 0.05), 8));
  function settleInput() {                          // nothing half done is carried across
    if (stroke) endStroke();
    gesture = null;
    pointers.clear();
  }
  function reshape(on) {                            // the board takes the whole window, or gives it back
    document.body.classList.toggle('maxed', on);
    shown = null;
    resize();
  }
  function maximize(s) {
    if (max || !s || s.rect.folded) return;
    settleInput();
    max = { id: s.id, view: Object.assign({}, state.view), size: size() };
    state.active = s.id;
    $('#drawer').hidden = true;
    reshape(true);
    state.view = V.max.fit(s.rect, size());
    panels();
    draw();
  }
  function unmax() {
    if (!max) return;
    settleInput();
    const was = max;
    max = null;
    reshape(false);
    state.view = V.max.back(was.view, was.size, size());
    draw();
    save();
  }
  // The Close bar while maximized, or the ⤢ button on the sheet in use.
  function maxControls() {
    const bar = $('#maxBar'), open = $('#maxOpen');
    bar.hidden = !max;
    if (max) {
      const all = maxStack(), on = maxSheet(), name = (s) => (s.letter ? `${s.letter} · ${s.name}` : s.name);
      $('#maxName').textContent = name(on);
      const key = all.length < 2 ? '' : all.map((s) => `${s.id}|${name(s)}|${s === on}`).join();
      if ($('#maxLayers').dataset.key !== key) {
        $('#maxLayers').dataset.key = key;
        $('#maxLayers').replaceChildren(...(key ? all : []).map((s) => button(s.letter || s.name, () => { state.active = s.id; panels(); draw(); },
          { 'data-layer': s.id, 'aria-pressed': String(s === on), 'aria-label': `Draw on ${name(s)}` })));
      }
    }
    const s = !max && active(), at = s && !s.rect.deleted && !s.rect.archived && V.max.spot(screenRect(s), size());
    open.hidden = !at;
    if (at) Object.assign(open.style, { left: `${at[0]}px`, top: `${at[1] + board.offsetTop}px` });
    // the 🎬 animation button sits just left of ⤢ on a 3-D view
    const animBtn = $('#animOpen'), onView = !!(s && at && s.kind === 'view');
    animBtn.hidden = !onView;
    if (onView) Object.assign(animBtn.style, { left: `${Math.max(at[0] - V.max.BUTTON - 6, 4)}px`, top: `${at[1] + board.offsetTop}px` });
  }
  function screenRect(s) {
    const k = state.view.z, folded = !!s.rect.folded;
    const x = (s.rect.x - state.view.x) * k, y = (s.rect.y - state.view.y) * k;
    const w = folded ? Math.max(B.TAB * k, 96) : W * k;
    const tall = Math.max(BAR * k, folded ? 22 : 14);        // the title as drawn: a name stays readable far out
    return { x, y, w, h: folded ? 0 : H * k, bar: tall, folded, body: { x, y: y + tall, w, h: folded ? 0 : H * k } };
  }
  // A sheet that fills most of the board is drawn live, as is the one in use.
  const level = (s, r) => (r.w < LOD.card ? 'card' : r.w > Math.min(LOD.live, size().w * 0.7) || s.id === state.active ? 'live' : 'preview');
  const onScreen = (r) => { const v = size(); return r.x < v.w && r.y < v.h && r.x + r.w > 0 && r.y + r.bar + r.h > 0; };
  // The fold control at the right of a title: at least 44 px for a finger, reaching above a thin title.
  // A tiny sheet has none (use the Sheets panel); a folded one unfolds from its control or a second tap.
  const foldable = (r) => r.w >= 96 && r.bar >= 12;
  function hit(x, y) {
    if (max) {                                       // only the maximized sheet: no titles, no carrying, no folding
      const s = maxSheet(), r = s && screenRect(s);
      return r && x >= r.x && x <= r.x + r.w && y >= r.body.y && y <= r.body.y + r.h ? { sheet: s, rect: r, bar: false } : null;
    }
    const list = B.ordered(shownSheets()).reverse();           // the top sheet first
    for (const s of list) {
      const r = screenRect(s), base = r.y + r.bar;
      if (foldable(r) && x >= r.x + r.w - 44 && x <= r.x + r.w && y >= Math.min(r.y, base - 44) && y <= base) return { sheet: s, rect: r, bar: true, control: true };
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= base + r.h) return { sheet: s, rect: r, bar: y < base };
    }
    return null;
  }
  const toInches = (s, r, x, y) => [s.win.u0 + (x - r.body.x) * s.win.w / r.body.w, s.win.v0 + (y - r.body.y) * s.win.w / r.body.w];
  function fit(list) {
    if (max) { state.view = V.max.fit(maxSheet().rect, size()); changed(false); return; }
    if (!list.length) return;
    const { x0, y0, x1, y1 } = B.bounds(list);
    const v = size();
    const z = Math.min((v.w - 24) / (x1 - x0), (v.h - 100) / (y1 - y0));
    state.view = { z, x: x0 - (v.w / z - (x1 - x0)) / 2, y: y0 - (v.h / z - (y1 - y0)) / 2 + 22 / z }; // the tools sit along the bottom
    changed(false);
  }

  // ---------- painting ------------------------------------------------------
  // Paints a sheet's body (not its title) into box, at the given level of detail.
  function paintBody(c, s, box, lv, opaque) {
    if (!s.win) return;
    c.save();
    c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
    c.fillStyle = V.PAPER;
    c.globalAlpha = s.rect.see && !opaque ? 0.35 : 1;          // tracing paper: what lies under shows
    c.fillRect(box.x, box.y, box.w, box.h);
    c.globalAlpha = 1;
    const w = worldOf(s);
    if (s.kind === 'view') {
      if (view3d) {
        const still = stillOf(s, w, Math.round(Math.min(box.w, 1600)));
        c.globalAlpha = s.rect.see && !opaque ? 0.6 : 1;
        c.drawImage(still, box.x, box.y, box.w, box.h);
        c.globalAlpha = 1;
      } else { c.fillStyle = V.INK; c.font = '14px system-ui'; c.fillText('3-D is not available in this browser.', box.x + 12, box.y + 24); }
    } else {
      let lines = V.derive(w.model, s);              // a layer leaves the grid and axis names to the sheet below
      if (O.base(shownSheets(), s)) lines = lines.filter((p) => p.k !== 'grid' && p.k !== 'label');
      V.paintDrawing(c, lines, s.win, box, { level: lv, marked: w.marked });
      if (w.ghostIds.size) V.paintDrawing(c, V.derive(w.ghost, s).filter((p) => w.ghostIds.has(p.id)), s.win, box, { level: lv, ghost: true });
      V.paintStrokes(c, s.strokes || [], s.win, box);
      if (s.kind === 'sheet' && !(s.strokes || []).length && lv !== 'card' && !s.rect.see) hint(c, box, ['Draw here.', 'Then say “this is a plan” or “this is an elevation”.']);
    }
    if (s.kind === 'view' && !w.model.parts.length && lv !== 'card') hint(c, box, ['Nothing built yet.']);
    c.restore();
  }
  // A view held on a version is drawn once and kept; it is drawn again only when its angle or size changes.
  function stillOf(s, w, width) {
    const key = held(s) && `${s.id}|${width}|${JSON.stringify(s.rect.cam || null)}|${w.sig}`;
    if (key && stills.has(key)) return stills.get(key);
    renders++;
    const out = withCamera(s, () => { view3d.set(w.model.parts, w.marked); return view3d.snapshot(width, width * H / W); });
    if (key) {
      if (stills.size >= 24) stills.delete(stills.keys().next().value);
      stills.set(key, out);
    }
    return out;
  }
  function hint(c, box, lines) {
    const size = Math.max(9, box.w * 0.028);
    c.fillStyle = 'rgba(45,42,38,0.45)';
    c.font = `${size}px system-ui, sans-serif`;
    c.textAlign = 'center';
    lines.forEach((line, i) => c.fillText(line, box.x + box.w / 2, box.y + box.h / 2 + (i - (lines.length - 1) / 2) * size * 1.6));
    c.textAlign = 'left';
  }
  // A small stored picture of a sheet: 256 px for far away, 1200 px for middle distance.
  function picture(s, lv, opaque) {
    const width = lv === 'card' ? 256 : 1200;
    const c = document.createElement('canvas');
    c.width = width; c.height = Math.round(width * H / W);
    paintBody(c.getContext('2d'), s, { x: 0, y: 0, w: c.width, h: c.height }, lv, opaque);
    return c;
  }
  let building = false, queue = [];
  function build() {
    if (building || !queue.length) return;
    building = true;
    setTimeout(() => {
      const job = queue.shift();                 // opening another invention empties the queue
      const s = job && sheetById(job.id);
      if (s && !V.sheetHidden(s) && !s.partial && !s.rect.folded && onScreen(screenRect(s))) {
        const hold = cache.get(job.id) || {};
        hold[job.lv] = { canvas: picture(s, job.lv), key: contentKey(s) };
        cache.set(job.id, hold);
      }
      building = false;
      draw();
      build();
    }, 30);
  }

  let drawQueued = false;
  function draw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(paintBoard);
  }
  let paintMs = 0;                                 // the last paint, for the tests
  function paintBoard() {
    const began = performance.now();
    drawQueued = false;
    if (max && !maxStack().length) unmax();           // archived or deleted elsewhere meanwhile
    const v = size(), z = state.view.z;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#e9e2d3';
    ctx.fillRect(0, 0, v.w, v.h);
    // dot grid on the board
    const step = 80 * z > 18 ? 80 * z : 320 * z;
    ctx.fillStyle = '#c9c0ac';
    for (let x = ((-state.view.x * z) % step + step) % step; x < v.w; x += step) for (let y = ((-state.view.y * z) % step + step) % step; y < v.h; y += step) ctx.fillRect(x - 1, y - 1, 2, 2);
    let live3d = null;
    const seen = new Set(), bars = [];
    if (turnedId !== state.active) turnedId = null;
    const used = active(), usedStack = !max && used && !used.rect.deleted && !used.rect.archived ? O.stack(shownSheets(), used) : [];
    for (const s of B.ordered(max ? maxStack() : shownSheets())) {      // bottom first
      const r = screenRect(s);
      if (!onScreen(r)) continue;
      seen.add(s.id);
      const lv = max ? 'live' : level(s, r);         // maximized is always drawn from the lines, so it stays crisp
      const on = s.id === (max ? maxSheet().id : state.active);
      if (!s.rect.see && !max) { ctx.fillStyle = 'rgba(45,42,38,0.18)'; ctx.fillRect(r.x + 4, r.y + 5, r.w, r.bar + r.h); }
      let note = '';
      if (s.partial && lv === 'live' && !r.folded) fetchSheet(s);
      if (r.folded) { /* only its name: nothing is painted, built or fetched */ }
      else if (s.partial) {
        ctx.globalAlpha = s.rect.see ? 0.5 : 1;
        ctx.fillStyle = V.PAPER;
        ctx.fillRect(r.body.x, r.body.y, r.body.w, r.body.h);
        if (s.thumb && s.thumb.complete) ctx.drawImage(s.thumb, r.body.x, r.body.y, r.body.w, r.body.h);
        ctx.globalAlpha = 1;
        note = 'loading…';
      } else if (lv === 'live') {
        // the live 3-D sits above the canvas, so only a view with nothing lying over it may be live
        if (s.kind === 'view' && on && view3d && !s.rect.see && (!s.rect.pin || turnedId === s.id) && (max || !B.covered(shownSheets(), s))) live3d = { s, r };
        else paintBody(ctx, s, r.body, 'live');
      } else {
        const held = cache.get(s.id) || {}, have = held[lv], stand = have || held.card;
        if (stand) ctx.drawImage(stand.canvas, r.body.x, r.body.y, r.body.w, r.body.h);
        else { ctx.globalAlpha = s.rect.see ? 0.35 : 1; ctx.fillStyle = V.PAPER; ctx.fillRect(r.body.x, r.body.y, r.body.w, r.body.h); ctx.globalAlpha = 1; }
        if (!have || have.key !== contentKey(s)) {
          note = have ? 'updating…' : 'drawing…';
          if (!queue.some((q) => q.id === s.id && q.lv === lv)) queue.push({ id: s.id, lv });
        }
      }
      if (s.kind === 'view' && !r.folded && r.w >= 180 && (max || !B.covered(shownSheets(), s))) bars.push(barOf(s, r));
      if (max) {                                     // no title bar: the bar at the top names the sheet
        ctx.strokeStyle = '#2d2a26';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(r.x, r.body.y, r.w, r.h);
        continue;
      }
      // title bar
      ctx.fillStyle = on ? '#2d2a26' : '#f4efe2';
      ctx.fillRect(r.x, r.y, r.w, r.bar);
      ctx.strokeStyle = '#2d2a26';
      ctx.lineWidth = on ? 3 : 1.5;
      ctx.strokeRect(r.x, r.y, r.w, r.bar + r.h);
      const font = Math.min(Math.max(15 * z, 9), 18);
      const mid = r.y + r.bar / 2, control = foldable(r) ? Math.min(Math.max(r.bar * 1.3, 22), 44) : 0;
      ctx.fillStyle = on ? '#fffdf7' : '#2d2a26';
      ctx.font = `600 ${font}px system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      const stale = held(s) ? ` · ${V.versions.label(s.rect, V.revision(state.entries), viewRev)}` : viewRev !== null ? ` · revision ${viewRev}` : s.made_at !== null && s.made_at !== V.revision(state.entries) ? ` · drawn on revision ${s.made_at}, model is at ${V.revision(state.entries)}` : '';
      const tag = s.status === 'sent' ? ' · waiting for the AI' : '';
      ctx.save();
      const room = usedStack.includes(s) && V.max.spot(r, v) ? V.max.BUTTON + 2 : 0;     // the ⤢ button's place
      ctx.beginPath(); ctx.rect(r.x, r.y, r.w - control - room, r.bar); ctx.clip();
      let left = r.x + 10 * z;
      if (s.letter) {                                   // the letter is how you name a sheet when you talk
        ctx.font = `800 ${font * 1.15}px system-ui, sans-serif`;
        const wide = ctx.measureText(s.letter).width + font * 0.8;
        ctx.fillStyle = on ? '#ffe3a8' : '#2d2a26';
        ctx.fillRect(left, mid - font * 0.85, wide, font * 1.7);
        ctx.fillStyle = on ? '#2d2a26' : '#fffdf7';
        ctx.fillText(s.letter, left + font * 0.4, mid);
        left += wide + font * 0.6;
        ctx.font = `600 ${font}px system-ui, sans-serif`;
        ctx.fillStyle = on ? '#fffdf7' : '#2d2a26';
      }
      ctx.fillText(s.name + O.note(shownSheets(), s) + tag + stale, left, mid);
      if (note) { ctx.textAlign = 'right'; ctx.fillText(note, r.x + r.w - control - room - 8 * z, mid); ctx.textAlign = 'left'; }
      ctx.restore();
      if (control) {
        ctx.fillStyle = on ? '#fffdf7' : '#2d2a26';
        ctx.textAlign = 'center';
        ctx.font = `700 ${Math.max(font * 1.2, 13)}px system-ui, sans-serif`;
        ctx.fillText(r.folded ? '▸' : '▾', r.x + r.w - control / 2, mid);
        ctx.textAlign = 'left';
      }
      ctx.textBaseline = 'alphabetic';
    }
    place3d(live3d);
    maxControls();
    V.versions.bars($('#viewbars'), bars);
    B.trim(cache, shownSheets(), seen);
    queue = queue.filter((q) => seen.has(q.id));
    paintMs = performance.now() - began;
    build();
  }
  // The one live 3-D view sits over the active 3-D sheet.
  function place3d(at) {
    const holder = $('#live3d');
    if (!at || !view3d) { holder.hidden = true; liveId = null; return; }
    const r = at.r, w = worldOf(at.s);
    holder.hidden = false;
    Object.assign(holder.style, { left: `${r.body.x}px`, top: `${r.body.y + board.offsetTop}px`, width: `${r.body.w}px`, height: `${r.body.h}px` });
    if (liveId !== at.s.id) { liveId = at.s.id; Object.assign(view3d.camera, angleOf(at.s)); }
    view3d.set(w.model.parts, w.marked);
    view3d.size(Math.min(r.body.w * dpr, 2000), Math.min(r.body.w * dpr, 2000) * H / W);
    view3d.draw();
  }

  // ---------- versions of the model, on each 3-D view -----------------------------
  function barOf(s, r) {
    const latest = V.revision(state.entries), v = V.versions.shown(s.rect, latest, viewRev);
    return {
      id: s.id, left: r.body.x, width: r.w, bottom: r.body.y + r.h + board.offsetTop,
      label: barNews && barNews.id === s.id ? barNews.text : V.versions.label(s.rect, latest, viewRev),
      back: v > 0, forward: v < latest, pinned: !!s.rect.pin, turn: !!s.rect.pin && !!view3d && turnedId !== s.id && !s.rect.see, busy: refreshing,
    };
  }
  function news(id, text) {
    barNews = { id, text };
    setTimeout(() => { if (barNews && barNews.text === text) { barNews = null; draw(); } }, 4500);
    draw();
  }
  async function barPress(id, act) {
    const s = sheetById(id);
    if (!s) return;
    if (act === 'turn') { state.active = turnedId = id; panels(); draw(); return; }
    if (act === 'refresh') {
      news(id, 'Refreshing…');
      news(id, await refresh());
      return syncProjects();
    }
    const latest = V.revision(state.entries);
    s.rect = act === 'pin' ? V.versions.pin(s.rect, !s.rect.pin, latest, viewRev) : V.versions.step(s.rect, act === 'back' ? -1 : 1, latest, viewRev);
    barNews = null;
    cache.delete(s.id);
    touch(s);
    draw();
  }

  // ---------- notes for improvement ------------------------------------------------
  const noteRow = (n) => ({ id: n.id, sheet_id: n.sheet_id, body: n.body.slice(0, 4000), build: n.build, created_at: n.created_at || nowIso() });
  async function sendNote(n) {
    await cloud.pushNote(noteRow(n));
    n.sent = true;
    if (remoteNotes && !remoteNotes.some((x) => x.id === n.id)) remoteNotes.push(Object.assign(noteRow(n), { status: n.status || 'new' }));
  }
  // Send what is still only here, then read the list (with what has been marked done).
  async function loadNotes() {
    if (!cloud.signedIn()) return;
    for (const n of prefs.notes.filter((x) => !x.sent)) await sendNote(n);
    remoteNotes = await cloud.listNotes();
    const there = new Map(remoteNotes.map((n) => [n.id, n]));
    for (const n of prefs.notes) if (there.has(n.id)) n.status = there.get(n.id).status;
    save();
    noteList();
  }
  function noteList() {
    const list = V.versions.notes(prefs.notes, cloud.signedIn() ? remoteNotes : null);
    const open = list.filter((n) => n.status !== 'done').length;
    $('#noteCount').textContent = open ? ` (${open})` : '';
    const rows = list.filter((n) => doneNotes || n.status !== 'done').map((n) => {
      const s = n.sheet_id && sheetById(n.sheet_id);
      const about = [s ? title(s) : '', n.status === 'done' ? 'done' : '', n.unsent ? 'not sent yet' : ''].filter(Boolean).join(' · ');
      return el('li', { class: n.status === 'done' ? 'done' : null }, el('span', { class: 'body' }, n.body), about && el('div', { class: 'quiet small' }, about));
    });
    $('#noteList').replaceChildren(...(rows.length ? rows : [el('li', { class: 'quiet' }, 'No open notes.')]));
  }

  function changed(model) {
    if (model !== false) {
      W0 = null;
      versions.clear();
      mkey = modelKey();
      const now = current().model;                     // a bigger invention needs a bigger window
      for (const s of shownSheets()) if (s.win && s.kind !== 'view') s.win = V.growWindow(now, s);
      O.settle(shownSheets());
    }
    draw();
    if (model !== false) panels();
    status();
    save();
  }

  // ---------- drawing and moving --------------------------------------------
  const pointers = new Map();
  let gesture = null, stroke = null, lastTap = { t: 0, id: null };
  const at = (e) => { const b = board.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

  function startStroke(e, h) {
    const s = h.sheet;
    if (state.active !== s.id) { state.active = s.id; panels(); }
    if (tool === 'erase') { gesture = { kind: 'erase', id: e.pointerId, s }; erase(e, s); return; }
    if (!s.strokes.length) s.made_at = V.revision(state.entries);
    const take = V.voice.current();
    stroke = { id: e.pointerId, s, ink: { id: uid('st'), pts: [], t: take ? take.ms() : null, take: take ? take.id : null } };
    addPoint(e);
  }
  function addPoint(e) {
    const [x, y] = at(e), r = screenRect(stroke.s), p = toInches(stroke.s, r, x, y);
    const fine = r.body.w / stroke.s.win.w > 100 ? 1000 : 100;        // zoomed right in, a finer grain of inches
    stroke.ink.pts.push([Math.round(p[0] * fine) / fine, Math.round(p[1] * fine) / fine, e.pointerType === 'pen' ? Math.round(e.pressure * 100) / 100 : 0.5]);
    if (stroke.ink.pts.length === 2) stroke.s.strokes.push(stroke.ink);
    draw();
  }
  function endStroke() {
    if (!stroke) return;
    if (stroke.ink.pts.length >= 2) { stroke.s.status = 'draft'; touch(stroke.s); panels(); }
    stroke = null;
    draw();
  }
  function dropStroke() {
    if (stroke) stroke.s.strokes = stroke.s.strokes.filter((x) => x !== stroke.ink);
    stroke = null;
  }
  function erase(e, s) {
    const [x, y] = at(e), r = screenRect(s), p = toInches(s, r, x, y), near = 10 * s.win.w / r.body.w;
    const hits = (q) => q.pts.some((a, i) => {
      const b = q.pts[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < near;
    });
    const left = s.strokes.filter((q) => !hits(q));
    if (left.length !== s.strokes.length) { s.strokes = left; touch(s); draw(); panels(); }
  }

  function startPinch() {
    if (gesture && gesture.kind === 'sheet' && gesture.moved) touch(gesture.s);
    const [a, b] = [...pointers.values()];
    dropStroke();
    gesture = { kind: 'pinch', v: Object.assign({}, state.view), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
  }
  function zoomAt(x, y, z) {
    const v = state.view, to = zoomLimit(z);
    const bx = v.x + x / v.z, by = v.y + y / v.z;
    state.view = { z: to, x: bx - x / to, y: by - y / to };
    draw();
    save();
  }

  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const [x, y] = at(e);
    if (e.pointerType === 'pen') penSeen = true;
    if (stroke && e.pointerType !== 'pen') return;          // the Pencil wins: a resting palm does nothing
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    const h = hit(x, y);
    if (e.pointerType === 'touch') {
      pointers.set(e.pointerId, [x, y]);
      if (pointers.size === 2) { startPinch(); return; }
    }
    if (e.pointerType === 'pen') gesture = null;
    const draws = e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0) || (e.pointerType === 'touch' && prefs.fingerDraw && !penSeen);
    if (h && h.bar) { gesture = { kind: 'sheet', id: e.pointerId, s: h.sheet, from: [x, y], rect: Object.assign({}, h.sheet.rect), control: h.control, moved: false }; return; }
    if (h && draws && tool !== 'hand' && isDrawing(h.sheet) && viewRev === null && !h.sheet.partial) { startStroke(e, h); return; }
    gesture = { kind: 'pan', id: e.pointerId, from: [x, y], v: Object.assign({}, state.view), h, moved: false };
  });
  board.addEventListener('pointermove', (e) => {
    const [x, y] = at(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y]);
    if (stroke && e.pointerId === stroke.id) { (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(addPoint); return; }
    const g = gesture;
    if (!g) return;
    if (g.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = zoomLimit(g.v.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d);
      state.view = { z, x: g.v.x + g.c[0] / g.v.z - c[0] / z, y: g.v.y + g.c[1] / g.v.z - c[1] / z };
      draw();
    } else if (g.id === e.pointerId) {
      if (g.kind === 'erase') { erase(e, g.s); return; }
      if (Math.hypot(x - g.from[0], y - g.from[1]) > 6) g.moved = true;
      if (!g.moved) return;
      if (g.kind === 'pan') { state.view = { z: g.v.z, x: g.v.x - (x - g.from[0]) / g.v.z, y: g.v.y - (y - g.from[1]) / g.v.z }; draw(); }
      if (g.kind === 'sheet') {
        raise(g.s);                                  // the sheet being carried goes on top
        const to = { x: g.rect.x + (x - g.from[0]) / state.view.z, y: g.rect.y + (y - g.from[1]) / state.view.z };
        for (const q of O.stack(shownSheets(), g.s)) q.rect = Object.assign({}, q.rect, to);
        draw();
      }
    }
  });
  function lift(e) {
    pointers.delete(e.pointerId);
    if (stroke && e.pointerId === stroke.id) { endStroke(); return; }
    const g = gesture;
    if (!g) return;
    if (g.kind === 'pinch') { if (pointers.size < 2) { gesture = null; save(); } return; }
    if (g.id !== e.pointerId) return;
    gesture = null;
    if (g.kind === 'sheet' && g.moved) { raise(g.s); O.stack(shownSheets(), g.s).forEach(touch); draw(); return; }
    if (g.kind === 'sheet' && g.control) { if (e.type === 'pointerup') fold(g.s); return; }
    const s = g.kind === 'sheet' ? g.s : g.h && g.h.sheet;
    if (!g.moved && s && e.type === 'pointerup') {          // a tap chooses a sheet; a second tap fills the screen with it
      const again = lastTap.id === s.id && performance.now() - lastTap.t < 400;
      lastTap = { t: performance.now(), id: s.id };
      state.active = s.id;
      raise(s);
      if (again && s.rect.folded) fold(s);
      panels();
      if (again) fit([s]);
    }
    draw();
    save();
  }
  board.addEventListener('pointerup', lift);
  board.addEventListener('pointercancel', lift);
  board.addEventListener('contextmenu', (e) => e.preventDefault());
  board.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = at(e); zoomAt(x, y, state.view.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
  for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });

  // ---------- the database ---------------------------------------------------
  function row(s, st) {
    const small = s.rect.folded ? undefined : previewOf(s, st || state);   // folded: keep the stored one
    return {
      id: s.id, letter: s.letter || null, kind: s.kind, def: s.def || null, name: s.name, rect: s.rect, win: s.win,
      strokes: s.strokes, speech: s.speech, takes: s.takes, note: s.note, status: s.status, reply: s.reply,
      made_at: s.made_at, preview: small, package: s.package || null, updated_at: s.updated || nowIso(),
    };
  }
  // The small picture, drawn from the sheet's own project. A 3-D view off the screen keeps the one it had.
  function previewOf(s, st) {
    if (st === state) return (s.preview = picture(s, 'card', true).toDataURL('image/jpeg', 0.7));
    if (s.kind === 'view') return s.preview || null;
    const shown = W0;
    W0 = { model: V.replay(st.entries), marked: new Set(), ghost: null, ghostIds: new Set() };
    try { return (s.preview = picture(s, 'card', true).toDataURL('image/jpeg', 0.7)); } finally { W0 = shown; }
  }
  // A sheet is only sent after this device has compared it with the database, so an empty or older copy here
  // never overwrites work done elsewhere. Syncing and switching inventions take turns.
  let chain = Promise.resolve();
  const queued = (job) => (chain = chain.catch(() => {}).then(() => job()));
  const syncSheets = () => queued(() => doSync());
  const sameTime = (a, b) => !!a && !!b && Date.parse(a) === Date.parse(b);
  function adopt(s, r) {                        // show its small picture now; load the rest when zoomed in
    Object.assign(s, { letter: r.letter || null, kind: r.kind, def: r.def || null, name: r.name, rect: r.rect, win: r.win, status: r.status, reply: r.reply || '', made_at: r.made_at, seen: r.updated_at, updated: r.updated_at, partial: true, dirty: false, preview: r.preview || null });
    thumbOf(s);
    cache.delete(s.id);
  }
  function merge(s, full) {                     // changed here and elsewhere: keep every stroke and sentence
    const add = (mine, theirs, key) => { const had = new Set(mine.map(key)); return (theirs || []).filter((x) => !had.has(key(x))).concat(mine); };
    s.strokes = add(s.strokes, full.strokes, (x) => x.id);
    s.speech = add(s.speech, full.speech, (x) => `${x.take}|${x.t}|${x.text}`);
    s.takes = add(s.takes, full.takes, (x) => x.id);
    s.note = s.note || full.note || '';
    s.rect = V.mergeFlags(s.rect, full.rect);                // archived elsewhere since we last looked
    s.reply = full.reply || s.reply;
    if (!s.def && full.def) Object.assign(s, { kind: full.kind, name: full.name, def: full.def, win: full.win });
    if (Date.parse(full.updated_at) > Date.parse(s.updated)) s.status = full.status;
    s.seen = full.updated_at;
    s.updated = nowIso();
    cache.delete(s.id);
  }
  async function doSync(st = state, id = prefs.invention) {
    if (isGone(id)) return;
    const there = await cloud.getBoard(id);
    if (there && there.view && there.view.deleted) {          // deleted on another device: send nothing
      const p = entryOf(id);
      if (p) Object.assign(p, { deleted: true, rename: false, flag: false });
      return;
    }
    await cloud.prepare(V.seedEntries(id));
    for (const r of await cloud.listSheets()) {
      let s = st.sheets.find((x) => x.id === r.id);
      if (s && sameTime(s.seen, r.updated_at)) continue;
      if (s && V.sheetDeleted(s)) continue;                 // deleted here: the tombstone below replaces the row
      if (V.sheetDeleted(r)) {                              // deleted elsewhere: it wins over anything kept here
        if (!s) { s = { id: r.id, strokes: [], speech: [], takes: [], note: '' }; st.sheets.push(s); }
        adopt(s, r);
        await forget(V.wipe(s));
        delete s.purge;
        continue;
      }
      if (s && !s.partial && s.dirty && s.updated) { const full = await cloud.getSheet(r.id); if (full) merge(s, full); continue; }
      if (!s) { s = { id: r.id, strokes: [], speech: [], takes: [], note: '' }; st.sheets.push(s); }
      const moved = s.partial && s.dirty ? V.mergeFlags(s.rect, r.rect) : null;        // moved or folded here before it was loaded
      adopt(s, r);
      if (moved) Object.assign(s, { rect: moved, dirty: true, updated: nowIso() });
    }
    // A deleted sheet: remove its recordings, then send a row with nothing in it but the mark.
    for (const s of st.sheets.filter((x) => x.dirty && V.sheetDeleted(x))) {
      const full = await cloud.getSheet(s.id);
      const takes = [...new Set((s.purge || []).concat(((full && full.takes) || []).map((k) => k.id)))];
      const left = [];
      for (const t of takes) if (!(await dropAudio(s.id, t))) left.push(t);
      await forget(takes);
      const updated_at = s.updated || nowIso();
      await cloud.pushSheet(V.tombstoneRow(s, updated_at));
      s.seen = updated_at;
      s.purge = left;
      s.dirty = left.length > 0;                            // try the recordings again next time
    }
    for (const s of O.settle(V.shownSheets(st.sheets))) Object.assign(s, { dirty: true, updated: nowIso() });
    // A sheet not loaded yet can still be moved or folded: send only what is known, so its drawing is left alone.
    for (const s of st.sheets.filter((x) => x.dirty && x.partial && !V.sheetDeleted(x))) {
      const updated_at = s.updated || nowIso();
      await cloud.pushSheet({ id: s.id, letter: s.letter || null, kind: s.kind, def: s.def || null, name: s.name, rect: s.rect, win: s.win, status: s.status, reply: s.reply, made_at: s.made_at, updated_at });
      s.seen = updated_at;
      s.dirty = false;
    }
    for (const s of st.sheets.filter((x) => x.dirty && !x.partial && !V.sheetDeleted(x))) {
      const before = s.updated;
      const r = row(s, st);
      await cloud.pushSheet(r);
      for (const k of s.takes.filter((x) => !x.sent)) {
        const blob = await V.store.get(`audio:${k.id}`);
        if (blob) { await cloud.uploadAudio(`${s.id}/${k.id}`, blob); k.sent = true; }
      }
      s.seen = r.updated_at;
      if (s.updated === before) { s.updated = r.updated_at; s.dirty = false; }
    }
    status();
    save();
    draw();
  }
  async function fetchSheet(s) {
    if (s.fetching || !cloud.signedIn()) return;
    s.fetching = true;
    try {
      const r = await cloud.getSheet(s.id);
      if (r && V.sheetDeleted(r)) await forget(V.wipe(s));
      else if (r && !V.sheetDeleted(s)) Object.assign(s, { strokes: r.strokes || [], speech: r.speech || [], takes: r.takes || [], note: r.note || '', package: r.package, partial: false });
    } catch (e) { fail(e); }
    s.fetching = false;
    changed();
  }
  // Operations changed here are marked until the database has them.
  async function pushEntries(st = state) {
    if (st === state && isGone(prefs.invention)) return;
    const mine = st.entries.filter((e) => e.dirty);
    if (!mine.length) return;
    await cloud.pushEntries(mine);
    mine.forEach((e) => { delete e.dirty; });
  }
  // The Refresh button: send what changed here, then bring in the AI's work and anything drawn elsewhere.
  async function refresh() {
    if (!cloud.signedIn()) { toast('Sign in (⚙️) to get the AI’s work, or paste its reply there.'); return 'Sign in (⚙️) to refresh'; }
    if (refreshing) return 'Refreshing…';
    const btn = $('#refresh');
    let said = 'Could not refresh';
    btn.disabled = refreshing = true;
    try {
      await queued(async () => {
        await doSync();
        await pushEntries();
        const remote = await cloud.listEntries();
        const had = new Set(state.entries.filter((e) => e.status === 'proposed').map((e) => e.id)), was = V.revision(state.entries);
        const byId = new Map(state.entries.map((e) => [e.id, e]));
        for (const e of remote) byId.set(e.id, e);
        state.entries = [...byId.values()];
        const fresh = state.entries.filter((e) => e.status === 'proposed' && !had.has(e.id)).length;
        const now = V.revision(state.entries);
        changed();
        const parts = [fresh && `${fresh} new proposal${fresh > 1 ? 's' : ''} from the AI`, now !== was && `the model is now v${now}`].filter(Boolean);
        said = parts.length ? `${parts.join(', ')}.` : 'Up to date. Nothing new from the AI yet.';
        toast(said);
      });
      await loadNotes();
    } catch (e) { fail(e); }
    btn.disabled = refreshing = false;
    draw();
    return said;
  }
  async function sync(entries) {
    const ids = new Set(entries.map((e) => e.id));
    state.entries.forEach((e) => { if (ids.has(e.id) && e.author !== 'seed') e.dirty = true; });
    changed();
    if (!cloud.signedIn()) return;
    try { await queued(async () => { await doSync(); await pushEntries(); save(); }); } catch (e) { fail(e); }
  }

  // ---------- the AI ----------------------------------------------------------
  const ASK = 'We are inventing something together. Below is my drawing board as JSON: lettered sheets (each with what I said it is, what I said or typed, and my strokes read as lines, circles and boxes in inches) and the 3-D model so far. Units are inches: x is width, y is depth (front to back), z is up. A sheet with "lies_on" is trace paper laid over that sheet, at the same scale with the same origin. Reply with JSON only, so I can paste it back: {"reply": "what you built, what you left as a sketch and any question you have, naming sheets by letter", "operations": [ ... ]}. Add a part with {"op":"add","id","shape","name","color", ...}: shape "box" {"center":[x,y,z],"size":[x,y,z],"turn":[degrees about x,y,z]}; "rod" {"from":[x,y,z],"to":[x,y,z],"d"}; "disc" or "ring" {"center","axis":"x"|"y"|"z","d","t"}; "cone" {"center" of its base,"d","h","sides"}; "ball" {"center","d"}. Colours: wood, darkwood, metal, black, red, green, blue, yellow, white, glass. Also {"op":"modify","id","set":{}} and {"op":"delete","id"}. New ids must be unused. Every part touches the ground or another part. On each operation add "sheet": the letter and "strokes": the "stroke" ids it came from. If a sheet is not defined or a stroke is unclear, ask in the reply instead of guessing.';
  const boardPackage = () => V.packageBoard(V.withProposals(state.entries).model, shownSheets(), nameOf(prefs.invention));
  const liesOn = (s) => { const b = O.base(shownSheets(), s); return b ? b.letter : undefined; };
  const packageOf = (s) => Object.assign(V.packageSheet(V.withProposals(state.entries).model, s), { lies_on: liesOn(s) });

  // A folded or far-off sheet from another device may not be loaded yet; fetch those before packaging.
  async function loadAll() {
    const waiting = shownSheets().filter((s) => s.partial);
    if (!waiting.length || !cloud.signedIn()) return;
    await Promise.all(waiting.map((s) => fetchSheet(s)));
    if (waiting.some((s) => s.partial)) toast('Some sheets could not be loaded and are left out.');
  }
  // Every sheet with something new on it goes to the database.
  async function send() {
    await loadAll();
    const ready = shownSheets().filter((s) => !s.partial && V.hasSomething(s));
    if (!ready.length) { toast('Draw or say something on a sheet first.'); return; }
    for (const s of ready) { s.package = packageOf(s); s.status = 'sent'; s.reply = ''; touch(s); }
    panels(); draw();
    if (!cloud.signedIn()) { toast('Kept on this device. Without signing in, use Copy for AI.'); return; }
    try {
      await syncSheets();
      toast(`Sent sheet ${ready.map((s) => s.letter).join(', ')}. Ask Claude to “build my Vellum sheets”, then press Refresh.`);
    } catch (e) { fail(e); }
  }
  async function copyForAI() {
    await loadAll();
    const pkg = boardPackage();
    if (!pkg.sheets.length) { toast('Draw or say something on a sheet first.'); return; }
    const text = `${ASK}\n\n${JSON.stringify(pkg)}`;
    try { await navigator.clipboard.writeText(text); toast(`Copied sheet ${pkg.sheets.map((s) => s.sheet).join(', ')}. Paste it to Claude, then paste the reply back here.`); }
    catch (e) { const box = $('#copyBox'); box.hidden = false; box.value = text; box.select(); toast('Select all and copy the text in the box.'); }
  }
  function applyReply(text) {
    const r = V.readReply(V.withProposals(state.entries).model, text);
    const batch = uid('b');
    let seq = state.entries.reduce((m, e) => Math.max(m, e.seq), 0);
    const sheetOf = (op) => shownSheets().find((s) => op.sheet && s.letter === op.sheet)
      || shownSheets().find((s) => (op.strokes || []).some((id) => s.strokes.some((q) => q.id === id))) || active();
    const added = r.ops.map((op) => ({ id: uid('e'), seq: ++seq, status: 'proposed', rev: null, batch, author: 'ai', sheet_id: (sheetOf(op) || {}).id || null, note: '', op }));
    state.entries = state.entries.concat(added);
    state.reply = [r.reply, r.refused.length ? `Could not build ${r.refused.join('; ')}` : ''].filter(Boolean).join(' ');
    for (const s of shownSheets().filter((q) => added.some((e) => e.sheet_id === q.id))) { s.status = 'read'; touch(s); }
    sync(added);
    toast(`${added.length} proposal${added.length === 1 ? '' : 's'}${r.refused.length ? `, ${r.refused.length} refused` : ''}.`);
  }
  // Strokes an accepted operation came from fade, and are not sent again.
  function markStrokes(entries, built) {
    const ids = new Set(entries.flatMap((e) => e.op.strokes || []));
    for (const s of shownSheets()) {
      if (s.partial || !s.strokes.some((q) => ids.has(q.id))) continue;
      s.strokes.forEach((q) => { if (!ids.has(q.id)) return; if (built) q.built = true; else delete q.built; });
      touch(s);
    }
  }
  function acceptIds(ids) {
    const a = V.accept(state.entries, ids);
    state.entries = a.entries;
    Object.values(a.refused).forEach((why) => fail(new Error(`Not accepted: ${why}`)));
    markStrokes(a.entries.filter((x) => ids.includes(x.id) && x.status === 'accepted'), true);
    sync(a.entries.filter((e) => ids.includes(e.id)));
  }
  function reject(ids) {
    state.entries = state.entries.map((e) => (ids.includes(e.id) ? Object.assign({}, e, { status: 'rejected' }) : e));
    sync(state.entries.filter((e) => ids.includes(e.id)));
  }
  function undoModel() {
    const rev = V.revision(state.entries);
    const ids = state.entries.filter((e) => e.status === 'accepted' && e.rev === rev && rev).map((e) => e.id);
    if (!ids.length) { toast('Nothing to undo. This is the starting point.'); return; }
    state.entries = V.undo(state.entries);
    viewRev = null;
    const undone = state.entries.filter((e) => ids.includes(e.id));
    markStrokes(undone, false);
    sync(undone);
  }

  // ---------- voice -----------------------------------------------------------
  let takeSheet = null;
  // A sentence as it arrives while recording. It goes on the sheet it names, or the one in use, and may define it.
  function hear(said) {
    const d = V.readDefinition(said.text);
    let s = (d && d.letter && shownSheets().find((q) => q.letter === d.letter)) || active();
    if (!s || s.kind === 'view' || s.partial) s = takeSheet;
    if (!s || V.sheetHidden(s)) return;
    s.speech.push(said);
    if (d && d.letter && s.letter !== d.letter) toast(`There is no sheet ${d.letter} yet.`);
    if (d && (!d.letter || d.letter === s.letter)) { define(s, d.kind, `said: “${d.words}”`); toast(`Sheet ${s.letter}: ${KINDS[d.kind]}.`); }
    else touch(s);
    panels();
  }
  async function record() {
    if (V.voice.current()) {
      const done = await V.voice.stop();
      const s = takeSheet;
      if (done && s && !V.sheetDeleted(s) && done.blob) {
        s.takes.push({ id: done.id, ms: done.ms });
        await V.store.put(`audio:${done.id}`, done.blob).catch(fail);
        touch(s);
      }
      panels();
      return;
    }
    let s = active();
    if (!s || s.kind === 'view') s = shownSheets().find((q) => q.kind !== 'view');
    if (!s) { toast('Add a sheet first.'); return; }
    takeSheet = s;
    const take = await V.voice.start(hear);
    if (!take) { toast('The microphone is not available. Type in the box, or use the keyboard microphone.'); return; }
    if (!V.voice.canWrite()) toast('This browser records but cannot write the words down. Type them in the note box.');
    panels();
  }
  async function play(id) {
    const blob = await V.store.get(`audio:${id}`);
    if (!blob) { toast('That recording is on the device that made it.'); return; }
    const url = URL.createObjectURL(blob), a = new Audio(url);
    a.onended = () => URL.revokeObjectURL(url);
    a.play().catch(fail);
  }

  // ---------- panels ----------------------------------------------------------
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === 'click') e.addEventListener('click', v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
    return e;
  }
  const button = (text, click, attrs) => el('button', Object.assign({ type: 'button', click }, attrs), text);
  function panels() {
    const s = active(), note = $('#note');
    const drawing = !!s && isDrawing(s) && !s.partial;
    $('#sheetName').textContent = !s ? 'No sheet' : s.letter ? `Sheet ${title(s)}` : s.name;
    if (s && document.activeElement !== note) note.value = s.note || '';
    for (const id of ['#note', '#define', '#paper']) $(id).disabled = !drawing;
    $('#record').disabled = !drawing && !V.voice.current();
    $('#define').value = drawing && s.kind !== 'sheet' ? s.kind : '';
    $('#defHow').textContent = drawing && s.def ? `Defined: ${s.def.how}` : '';
    const paper = $('#paper').options[0];
    paper.value = drawing ? String(s.win.w) : '';
    paper.textContent = drawing ? `${V.formatLength(s.win.w)} wide` : '';
    $('#paper').selectedIndex = 0;
    const on = !!V.voice.current();
    $('#record').textContent = on ? '■ Stop recording' : '🎙 Record';
    $('#talk').innerHTML = on ? '■<small>Stop</small>' : '🎙<small>Talk</small>';
    $('#talk').setAttribute('aria-pressed', String(on));
    $('#heard').replaceChildren(...((s && s.speech) || []).map((w) => el('li', null, w.text)));
    $('#takes').replaceChildren(...((s && s.takes) || []).map((k, i) => button(`▶ Recording ${i + 1} (${Math.round(k.ms / 1000)} s)`, () => play(k.id))));
    B.list($('#sheetList'), shownSheets(), state.active, (s) => title(s) + O.note(shownSheets(), s), sheetActions);
    renderOverlay();
    $('#sheetCount').textContent = ` (${shownSheets().length})`;
    $('#archiveSheet').disabled = $('#deleteSheet').disabled = !s;
    const away = state.sheets.filter((q) => V.sheetArchived(q));
    $('#archivedSheetsBox').hidden = !away.length;
    $('#archivedSheets').replaceChildren(...B.byName(away).map((q) => el('li', null, el('span', null, title(q)), el('div', { class: 'row' },
      button('Restore', () => archiveSheet(q, false).catch(fail), { 'data-restore': q.id }),
      button('Delete…', () => askDeleteSheet(q), { 'data-delete': q.id })))));
    $('#reply').textContent = [s && s.reply, state.reply].filter(Boolean).map((x) => `AI: ${x}`).join(' ');

    const props = state.entries.filter((e) => e.status === 'proposed').sort((a, b) => a.seq - b.seq);
    const problems = current().problems || {};
    $('#propCount').textContent = props.length ? ` (${props.length})` : '';
    $('#proposals').replaceChildren(...(props.length ? props.map((e) => el('li', null,
      el('span', null, V.describe(e.op)), problems[e.id] ? el('em', null, ` Cannot be built: ${problems[e.id]}`) : null,
      el('div', { class: 'row' },
        button('Accept', () => acceptIds([e.id]), { class: 'go', disabled: !!problems[e.id] }),
        button('Refine', () => { reject([e.id]); const to = sheetById(e.sheet_id); state.active = to && !V.sheetHidden(to) ? e.sheet_id : state.active; const t = active(); if (t) t.status = 'draft'; panels(); draw(); $('#note').focus(); toast('Say what to change, then send the sheet again.'); }),
        button('Keep as sketch', () => reject([e.id])))))
      : [el('li', { class: 'quiet' }, 'Nothing waiting.')]));
    $('#acceptAll').hidden = props.length < 2;

    const rev = V.revision(state.entries);
    const rows = [], made = new Map();
    for (const e of state.entries) if (e.status === 'accepted') { if (!made.has(e.rev)) made.set(e.rev, []); made.get(e.rev).push(e); }
    for (let r = rev; r >= (allVersions ? 0 : Math.max(0, rev - 4)); r--) {       // the last five changes
      const start = V.isExample(prefs.invention) ? `The starting ${V.SEEDS[prefs.invention].name.toLowerCase()}` : 'A blank board';
      const did = (made.get(r) || []).sort((a, b) => a.seq - b.seq);
      const what = r === 0 ? start : did.slice(0, 3).map((e) => V.describe(e.op)).join('; ') + (did.length > 3 ? `; and ${did.length - 3} more` : '');
      const on = viewRev === r || (viewRev === null && r === rev);
      rows.push(el('li', { class: 'ver' }, button(`${r}. ${what}`, () => { viewRev = r === rev ? null : r; changed(); }, { class: on ? 'rev on' : 'rev' }),
        button('📌', () => addView(r), { 'data-pin': r, 'aria-label': `Pin version ${r} to a new 3-D view`, title: 'Pin in a new 3-D view' })));
    }
    $('#revisions').replaceChildren(...rows);
    $('#allVersions').hidden = rev < 5;
    $('#allVersions').textContent = allVersions ? 'Show the last 5' : `Show all (${rev + 1})`;
    noteList();
    $('#back').hidden = viewRev === null;
    $('#undoModel').disabled = !rev;
  }

  // ---------- controls ---------------------------------------------------------
  function setTool(t) {
    tool = t;
    for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
  }
  function wire() {
    for (const b of document.querySelectorAll('[data-tool]')) b.addEventListener('click', () => setTool(b.dataset.tool));
    $('#undoStroke').addEventListener('click', () => { const s = active(); if (s && s.strokes.length) { s.strokes.pop(); touch(s); draw(); panels(); } });
    $('#addSheet').addEventListener('click', addSheet);
    $('#addView').addEventListener('click', () => addView());
    $('#foldOthers').addEventListener('click', foldOthers);
    $('#unfoldAll').addEventListener('click', unfoldAll);
    $('#stagger').addEventListener('click', () => arrange(B.stagger));
    $('#spread').addEventListener('click', () => arrange(B.spread));
    $('#layOver').addEventListener('click', () => layOver(active(), sheetById($('#layBase').value)));
    $('#liftOff').addEventListener('click', () => liftOff(active()));
    $('#live3d').addEventListener('wheel', () => draw(), { passive: true });
    $('#define').addEventListener('change', (e) => define(active(), e.target.value || 'sheet', 'picked from the list'));
    $('#paper').addEventListener('change', (e) => {
      const s = active(), width = Number(e.target.value);
      if (!s || !width || width === s.win.w) return;
      const layers = O.stack(shownSheets(), s);
      if (layers.length > 1 && !loaded(layers)) { panels(); return; }
      for (const q of layers) { V.rescale(q, width); cache.delete(q.id); touch(q); }
      panels(); draw();
    });
    $('#talk').addEventListener('click', () => record().catch(fail));
    $('#fit').addEventListener('click', () => fit(shownSheets()));
    $('#archiveSheet').addEventListener('click', () => archiveSheet(active(), true).catch(fail));
    $('#deleteSheet').addEventListener('click', () => askDeleteSheet(active()));
    $('#archiveProject').addEventListener('click', () => archiveProject(prefs.invention, true).catch(fail));
    $('#deleteProject').addEventListener('click', () => askDeleteProject(prefs.invention));
    $('#refresh').addEventListener('click', () => refresh().then(syncProjects));
    $('#panelToggle').addEventListener('click', () => { document.body.classList.toggle('panel-closed'); resize(); });
    $('#note').addEventListener('input', (e) => {
      const s = active();
      if (!s || !isDrawing(s)) return;
      s.note = e.target.value;
      s.status = 'draft';
      const d = V.readDefinition(s.note), key = d ? `${d.letter || ''}:${d.kind}` : '';
      const news = key && key !== s.noteDef && (!d.letter || d.letter === s.letter);
      s.noteDef = key;
      if (news) define(s, d.kind, `typed: “${d.words}”`); else touch(s);
    });
    $('#record').addEventListener('click', () => record().catch(fail));
    $('#send').addEventListener('click', () => send().catch(fail));
    $('#copy').addEventListener('click', () => copyForAI().catch(fail));
    $('#acceptAll').addEventListener('click', () => acceptIds(state.entries.filter((e) => e.status === 'proposed').map((e) => e.id)));
    $('#back').addEventListener('click', () => { viewRev = null; changed(); });
    $('#undoModel').addEventListener('click', undoModel);
    $('#viewbars').addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) barPress(b.parentElement.dataset.view, b.dataset.act).catch(fail); });
    $('#allVersions').addEventListener('click', () => { allVersions = !allVersions; panels(); });
    $('#showDone').addEventListener('change', (e) => { doneNotes = e.target.checked; noteList(); });
    for (const head of document.querySelectorAll('.panelHead')) head.addEventListener('click', () => {
      const open = head.parentElement.dataset.collapsed === 'true';
      head.parentElement.dataset.collapsed = String(!open);
      head.setAttribute('aria-expanded', String(open));
    });

    $('#gear').addEventListener('click', () => { $('#drawer').hidden = !$('#drawer').hidden; account(); });
    $('#closeDrawer').addEventListener('click', () => { $('#drawer').hidden = true; });
    $('#closeErrors').addEventListener('click', () => { $('#errors').hidden = true; $('#errorList').replaceChildren(); });
    $('#signIn').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await cloud.signIn($('#email').value.trim(), $('#password').value);
        $('#password').value = '';
        account();
        await refresh();
        await syncProjects();
      } catch (err) { fail(err); }
    });
    $('#signOut').addEventListener('click', () => { cloud.signOut(); remoteNotes = null; account(); status(); noteList(); });
    $('#finger').addEventListener('change', (e) => { prefs.fingerDraw = e.target.checked; save(); });
    $('#invention').addEventListener('change', (e) => (e.target.value === '+new' ? newProject() : open(e.target.value)).catch(fail));
    $('#newProject').addEventListener('click', () => newProject().catch(fail));
    $('#renameProject').addEventListener('click', renameProject);
    $('#projectName').addEventListener('keydown', (e) => { if (e.key === 'Enter') renameProject(); });
    $('#applyReply').addEventListener('click', () => { try { applyReply($('#replyBox').value); $('#replyBox').value = ''; $('#copyBox').hidden = true; } catch (e) { fail(e); } });
    $('#saveNote').addEventListener('click', async () => {
      const body = $('#feedback').value.trim();
      if (!body) return;
      const n = { id: uid('n'), sheet_id: state.active, body, build: BUILD, created_at: nowIso() };
      prefs.notes.push(n);
      $('#feedback').value = '';
      save();
      toast('Note saved.');
      noteList();
      if (cloud.signedIn()) try { await sendNote(n); save(); noteList(); } catch (e) { fail(e); }
    });
    $('#check').addEventListener('click', async () => {
      try { const c = await cloud.check(); $('#checkResult').textContent = `The database answers: ${c.sheets} sheets, ${c.operations} operations.`; }
      catch (e) { $('#checkResult').textContent = e.message; }
    });
    $('#startOver').addEventListener('click', async () => {
      if (!window.confirm('Start over on this device? Sheets and recordings kept here are removed. The database is not touched.')) return;
      await V.store.clear();
      location.reload();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (max && $('#drawer').hidden && $('#confirm').hidden) unmax(); $('#drawer').hidden = true; }
      if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
      if (e.key === 'p') setTool('pencil');
      if (e.key === 'h') setTool('hand');
      if (e.key === 'e') setTool('erase');
      if (e.key === 'f') fit(shownSheets());
    });
    $('#maxOpen').addEventListener('click', () => maximize(active()));
    $('#animOpen').addEventListener('click', () => { if (anim) anim.open(); });
    $('#maxClose').addEventListener('click', unmax);
    window.addEventListener('resize', () => { resize(); if (max && maxSheet()) state.view = V.max.fit(maxSheet().rect, size()); });
  }
  function account() {
    const on = cloud.signedIn();
    $('#signIn').hidden = on;
    $('#signedIn').hidden = !on;
    $('#finger').checked = prefs.fingerDraw;
  }
  let shown = null;                              // the board's size last time, so its middle stays put
  function resize() {
    if (shown) {
      state.view.x += (shown.w - board.clientWidth) / 2 / state.view.z;
      state.view.y += (shown.h - board.clientHeight) / 2 / state.view.z;
    }
    shown = { w: board.clientWidth, h: board.clientHeight };
    dpr = window.devicePixelRatio || 1;
    board.width = Math.round(board.clientWidth * dpr);
    board.height = Math.round(board.clientHeight * dpr);
    draw();
  }

  async function start() {
    cloud = V.createCloud({ fetch: window.fetch.bind(window), storage: window.localStorage });
    if (window.THREE) view3d = V.createView3d($('#live3d canvas'), () => {   // turned by hand: that view keeps its angle
      const s = sheetById(liveId);
      if (s) { s.rect = Object.assign({}, s.rect, { cam: Object.assign({}, view3d.camera) }); cache.delete(s.id); touch(s); }
    });
    if (window.THREE) anim = V.createAnim(window.THREE);   // the 🎬 animation panel (js/anim.js)
    let kept = null;
    try { kept = await V.store.get('prefs'); } catch (e) { fail(new Error('This browser will not keep anything after you close it.')); }
    if (kept) Object.assign(prefs, kept);
    prefs.projects = V.projectList(prefs.projects);
    if (!V.isExample(prefs.invention)) {          // a project not yet on this device needs a sign-in to open
      const entry = prefs.projects.find((p) => p.id === prefs.invention);
      const here = entry && !entry.deleted && !entry.archived && (!entry.inDb || cloud.signedIn() || await V.store.get(`state:${entry.id}`).catch(() => null));
      if (!here) prefs.invention = V.visibleProjects(prefs.projects)[0].id;
    }
    document.body.classList.toggle('panel-closed', window.innerWidth < 900);
    $('#build').textContent = $('#build2').textContent = `v${BUILD}`;
    wire();
    setTool('pencil');
    resize();
    await open(prefs.invention);
    syncProjects();
    loadNotes().catch(fail);
    // for the browser tests
    window.vellum = { state, prefs, screenRect, fit, applyReply, packageOf, boardPackage, refresh, syncSheets, syncProjects, newProject, level, cache, view3d, open, addSheet, addView, stats: () => ({ paintMs, renders }), draw };
  }
  start().catch(fail);
})();
