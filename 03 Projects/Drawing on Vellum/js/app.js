/* Drawing on Vellum: the page. An endless board of sheets; Pencil draws on the vellum, fingers move the board.
   Sheets and operations are kept on this device first, and sent to the database when signed in. */
(function () {
  'use strict';
  const V = window.VL;
  const BUILD = '1.7.0';
  const B = V.board, F = V.frame, { BAR } = B;     // panels on the board, in board units (js/board.js, js/frame.js)
  const LOD = { card: 240, live: 1000 };          // on-screen widths where the detail changes
  const $ = (s) => document.querySelector(s);
  const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = () => new Date().toISOString();

  const board = $('#board'), ctx = board.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let dpr = 1;
  const state = { sheets: [], entries: [], view: { x: -40, y: -40, z: 0.8 }, active: '' };
  const prefs = { invention: 'blank', fingerDraw: false, notes: [], projects: [] };   // shared by every project; invention is the open one
  let tool = 'pencil', viewRev = null, penSeen = false;
  let turnedId = null, allVersions = false, remoteNotes = null, doneNotes = false, barNews = null, refreshing = false, renders = 0;
  let inside = null, modelOnly = false, quietUntil = 0;              // the sheet whose drawing is being moved in its frame; deleting without asking until then
  const versions = new Map(), stills = new Map();   // past models, and pictures of the 3-D views held on one
  const cache = new Map();                        // sheet id -> { card, preview } pictures
  let cloud, view3d, prints = null, ins = null;     // ins: pictures on a sheet (js/insert.js)
  const anims = new Map(), madeFor = new Map(), MAX_ANIMS = 3;   // the animations open, by 3-D view: each has its own picture and panel
  let layers = null, bench = null, chest = null;  // flip and lift (js/layers.js), tests (js/bench.js), tools (js/chest.js)
  let table = null, lead = '', measured = null, measureTag = null;   // the table's edges now; the pencil or pen last picked, for the guides; what the scale reads, and where its tag is
  let cad = null;                                 // select, colour pen, text, dimension and hatch (js/cadui.js)
  let shield = null;                              // the erasing shield, lying on a sheet (js/shield.js)
  let keys = null;                                // keyboard shortcuts and their profiles (js/keys.js)
  let help = null;                                // tutorial mode (js/help.js)
  // past: what was done to the lines, as { sheet, changes } (js/cad.js), so Undo puts back what was erased or moved too.
  const past = [], undone = [], edits = new Map();     // edits: how often a sheet's lines changed in place, for its pictures

  // ---------- data ----------------------------------------------------------
  const sheetById = (id) => state.sheets.find((s) => s.id === id);
  const active = () => { const s = sheetById(state.active); return s && !V.sheetHidden(s) ? drawingOf(s) : undefined; };
  // Not archived, not deleted. A test is there only while the drawing it lies on is.
  const shownSheets = () => { const all = V.prints.visible(V.shownSheets(state.sheets)); return all.some((s) => s.rect.test) ? all.filter((s) => !s.rect.test || all.some((b) => b.id === s.rect.on)) : all; };
  const papers = () => shownSheets().filter((s) => !s.rect.test);      // without the tests, which are worked from their own bar
  // A test is a film over a drawing: whatever is done to it is done to the drawing.
  function drawingOf(s) {
    if (!s.rect.test) return s;
    const all = O.stack(shownSheets(), s).filter((q) => !q.rect.test);
    return all.find((q) => q.id === state.active) || all.filter(isDrawing).pop() || all[0] || s;
  }
  const isDrawing = (s) => s.kind !== 'view';
  const KINDS = { sheet: 'not defined yet', front: 'Front elevation', side: 'Side elevation', top: 'Plan', sketch: 'Sketch', view: '3-D view' };
  // A track sheet (rect.track) is a plan that an animation follows. It is not part of the model, so the AI does not get it.
  const TRACK = 'Skating track', TRACK_WIDE = 430;
  const isTrack = (s) => !!s.rect.track && isDrawing(s);
  // A helpful tag on a sheet (rect.type). Each one is drawn and built as the view beside it.
  const TYPES = { section: ['front', 'Section'], detail: ['sketch', 'Detail'], rcp: ['top', 'Reflected ceiling plan'] };
  const kindName = (s) => (isTrack(s) ? TRACK : (TYPES[s.rect.type] || [])[1] || KINDS[s.kind]);
  // A title is the number and the name you gave it; what kind of drawing it is stays off it.
  const origin = (s) => { const q = s.rect.ref && sheetById(s.rect.ref); return q && !V.sheetDeleted(q) ? q : null; };      // what a live copy shows
  const named = (s) => (s.kind === 'view' ? s.name : isTrack(s) ? (s.rect.named ? `${s.name} (skating track)` : TRACK) : s.rect.ref && !origin(s) ? `${s.name} (its original is gone)` : s.rect.named ? s.name : '');
  const title = (s) => (!s.letter ? named(s) || s.name : named(s) ? `${s.letter} · ${named(s)}` : s.letter);
  const N = V.numbers;                            // sheet numbers and their stacks: js/numbers.js
  const sameNumber = (a, b) => !!a && !!b && N.compare(a, b) === 0;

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
  // Proposals show in their own colours unless asked to be red. A 3-D view may be cut down to a height.
  const NONE = new Set();
  const redOf = (w) => (prefs.markProposed ? w.marked : NONE);
  const lookOf = (s) => ({ red: !!prefs.markProposed, cut: s.rect.cut ? s.rect.cut.pos : undefined });
  const partsKey = (s) => `${held(s) ? `v${worldOf(s).sig}` : `m${mkey}`}|${JSON.stringify(lookOf(s))}`;
  const contentKey = (s) => `${s.rect.track ? 'track|' : ''}${JSON.stringify(s.rect.cut || null)}|${prefs.markProposed ? 1 : 0}|${s.rect.see ? F.paper(s.rect) : 1}|${B.dims(s).w}x${B.dims(s).h}|${s.rect.model ? 1 : 0}|${s.rect.grid || 0}|${s.kind === 'view' ? JSON.stringify([s.rect.cam || null, s.rect.ver ?? null]) : ''}|${held(s) ? worldOf(s).sig : mkey}|${(s.strokes || []).length}.${edits.get(s.id) || 0}|${(s.strokes || []).filter((x) => x.built).length}|${s.partial ? 'p' : ''}|${s.kind}|${s.win && [s.win.u0, s.win.v0, s.win.w, s.win.h]}|${ins ? ins.key(s) : ''}|${V.marks.key(s, V.revision(state.entries))}${s.rect.test ? testKey(O.stack(shownSheets(), s).filter((q) => !q.rect.test)) : ''}${s.rect.ref && origin(s) ? `|of ${contentKey(Object.assign({}, origin(s), { rect: Object.assign({}, origin(s).rect, { ref: null }) }))}` : ''}`;
  // What a test depends on: the lines, the pictures and the model of the drawings under it, wherever their frame is.
  const testKey = (list) => String(V.look.seedOf(JSON.stringify(list.map((s) => [s.id, (s.strokes || []).map((k) => [k.id, k.pts.length, k.pts[0]]), (s.rect.pics || []).filter((p) => p.kind === 'detail').map((p) => [p.id, p.u, p.v, p.w]), s.rect.model && canUnder(s) ? [s.kind, s.rect.cut || 0, current().model.parts] : 0]))));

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
    const add = (key, kind, x, y, letter) => {
      const s = newSheet(kind, x, y, `${which}-${key}`, letter);
      if (canUnder(s)) s.rect.model = true;           // an example is there to show its drawings
      state.sheets.push(s);
    };
    if (!V.isExample(which)) { add('A', 'sheet', 0, 0, 'A'); add('view', 'view', 680, 0); }
    else { add('A', 'front', 0, 0, 'A'); add('view', 'view', 680, 0); add('B', 'side', 0, 540, 'B'); add('C', 'top', 680, 540, 'C'); }
    state.active = `${which}-A`;
    state.view = { x: -40, y: -40, z: 0.8 };
  }
  const nextLetter = () => N.next(state.sheets.map((s) => s.letter).filter(Boolean));
  // A sheet keeps its id when it is renumbered, so a later sheet with that number needs another.
  const sheetId = (letter) => { const id = `${prefs.invention}-${letter}`; return state.sheets.some((s) => s.id === id) ? uid(id) : id; };
  function addSheet() {
    const letter = nextLetter(), [x, y] = B.freeSpot(shownSheets());
    const s = newSheet('sheet', x, y, sheetId(letter), letter);
    s.rect.z = B.nextZ(shownSheets());
    state.sheets.push(s);
    state.active = s.id;
    fit([s]);
    touch(s);
    panels();
    return s;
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
    const could = s ? B.ordered(papers()).reverse().filter((b) => O.target(shownSheets(), s, b)) : [];      // every sheet: one already on another leads to that stack
    could.sort((x, y) => (x.kind === 'view') - (y.kind === 'view'));      // drawings first, then 3-D views
    could.sort((x, y) => B.overlaps(s, y) - B.overlaps(s, x));
    const keep = s && pick.dataset.sheet === s.id ? pick.value : '';      // a choice made for this sheet
    pick.dataset.sheet = s ? s.id : '';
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
    for (const s of papers()) if (!keep.includes(s) && !s.rect.folded) fold(s);
  }
  function unfoldAll() { for (const s of papers()) if (s.rect.folded) fold(s); }
  function arrange(how) {
    const moved = how(shownSheets().filter((s) => !O.base(shownSheets(), s)));   // a stack is arranged as one
    new Set(moved.concat(O.settle(shownSheets()))).forEach(touch);
    fit(shownSheets()); panels();
  }
  // Another look at the same model, with its own camera. Given a version, the new view is pinned to it.
  function addView(ver) {
    const [x, y] = B.freeSpot(shownSheets());
    const s = newSheet('view', x, y, `${prefs.invention}-${uid('view')}`);
    const turn = papers().filter((q) => q.kind === 'view').length;
    s.rect.z = B.nextZ(shownSheets());
    s.rect.cam = { theta: ANGLE.theta + turn * 1.57, phi: ANGLE.phi };
    if (Number.isInteger(ver)) Object.assign(s.rect, { ver, pin: true });
    state.sheets.push(s);
    state.active = s.id;
    fit([s]); touch(s); panels();
  }
  // The one renderer draws every view: lend it this sheet's angle, then give it back.
  const ANGLE = { theta: -0.75, phi: 1.12 };      // until a view has been turned by hand
  const angleOf = (s) => Object.assign({ radius: 90, span: 0, pan: [0, 0, 0] }, ANGLE, s.rect.cam);
  function withCamera(s, paint) {
    if (s.id === liveId) return paint();
    const keep = Object.assign({}, view3d.camera);
    Object.assign(view3d.camera, angleOf(s));
    const out = paint();
    Object.assign(view3d.camera, keep);
    const live = liveId && sheetById(liveId);       // the live view gets its own parts back
    if (live) { const w = worldOf(live); view3d.set(w.model.parts, w.marked, partsKey(live), lookOf(live)); }
    view3d.draw();
    return out;
  }
  let liveId = null;                              // the view sheet the live 3-D camera belongs to
  // What a sheet is, whether said, typed or picked. The latest one wins.
  function define(s, kind, how) {
    if (!s || s.kind === 'view' || s.partial || s.rect.set) return;
    const type = TYPES[kind] ? kind : '';
    if (type) kind = TYPES[type][0];
    const track = kind === 'track', was = isTrack(s), blank = !(s.strokes || []).length && !V.marks.any(s);
    if (track) kind = 'top';
    const stack = O.stack(shownSheets(), s), toOrigin = (q) => { if ((q.rect.lenses || []).some((l) => !l.fit && !stack.some((x) => x.id === l.on))) return; const before = Object.assign({}, q.win); V.reframe(q, kind); V.marks.follow(q, before); lensShift(q, q.win.u0 - before.u0, q.win.v0 - before.v0, stack); };      // pictures, shading, tests and bubbles go with the lines; a detail drawn in place stays with its section
    if (stack.length > 1 && !loaded(stack)) return;
    if (s.kind !== kind) forgetUndo(stack);             // the lines may move to their new origin
    s.def = kind === 'sheet' ? null : { how };
    if ((s.rect.type || '') !== type) { s.rect = Object.assign({}, s.rect, { type }); cache.delete(s.id); }      // kept as '', like the track
    if (track !== was) {
      s.rect = Object.assign({}, s.rect, { track });          // kept as false, so another device's copy does not bring it back
      cache.delete(s.id);
    }
    if (s.kind !== kind) {
      s.kind = kind;
      if (s.rect.cut) s.rect = Object.assign({}, s.rect, { cut: {} });      // a cut belongs to the view it was made on
      if (kind !== 'sketch' && kind !== 'sheet') {
        const model = current().model;
        if (stack.length > 1) {                      // shift them all alike, so their lines still match
          if (s === stack[0] && stack.some(V.marks.any)) stack.forEach(toOrigin);
        } else if (V.marks.any(s)) toOrigin(s); else { delete s.rect.hand; s.win = V.defaultWindow(model, s); }
        if (s.rect.model) s.win = V.growWindow(model, s);
        if (stack.length > 1) { O.settle(shownSheets()); stack.forEach((q) => { cache.delete(q.id); touch(q); }); }
      }
      cache.delete(s.id);
    }
    if (!s.rect.named) s.name = kindName(s);
    if (track && !was && blank && stack.length === 1) { const h = TRACK_WIDE * B.dims(s).h / B.dims(s).w; s.win = { u0: -TRACK_WIDE / 2, v0: -h / 2, w: TRACK_WIDE, h }; }      // room for a skater
    touch(s);
    panels();
    draw();
  }

  let saveTimer = 0, sendTimer = 0;
  // Pictures on the screen cannot be stored; the sheet keeps the picture's data instead.
  const stored = (st) => ({ sheets: st.sheets.map((s) => { const c = Object.assign({}, s); delete c.thumb; delete c.fetching; return c; }), entries: st.entries, view: max && st === state ? max.view : st.view, active: st.active, reply: st.reply });
  const snapshotState = () => stored(state);
  const saver = { storage: true, error: '', since: 0, saved: 0, used: Date.now() };       // what the light goes by (js/autosave.js)
  const saveNow = () => Promise.all([V.store.put(`state:${prefs.invention}`, snapshotState()), V.store.put('prefs', prefs)])
    .then(() => { saver.storage = true; status(); }, (e) => { saver.storage = false; status(); throw e; });
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveNow().catch(fail), 300);
  }
  // Each sheet is saved on its own, a few seconds after its last change, when signed in.
  function touch(s) {
    s.dirty = true;
    s.updated = nowIso();
    save();
    if (!saver.since) saver.since = Date.now();
    if (cloud.signedIn()) { clearTimeout(sendTimer); sendTimer = setTimeout(autosave, V.autosave.wait(Date.now(), saver.since)); }
    status();
  }
  // What is still only here, of the open project.
  const waiting = () => state.sheets.some((s) => s.dirty && s.updated) || state.entries.some((e) => e.dirty);
  // Bring the database up to date. A failed save shows on the light and is tried again; it does not interrupt.
  async function autosave() {
    if (!cloud.signedIn()) { status(); return; }
    try {
      if (waiting()) await queued(async () => { await doSync(); await pushEntries(); });
      else await cloud.getBoard(prefs.invention);         // nothing to send: only make sure it is there
      saver.error = '';
      saver.saved = Date.now();
    } catch (e) { saver.error = e.message; }
    if (!waiting()) saver.since = 0;
    status();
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
      st.sheets.sort((x, y) => N.compare(x.letter, y.letter));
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
      past.length = undone.length = 0;            // another project's lines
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
      if (!active()) state.active = (papers()[0] || {}).id || '';
      viewRev = null; stroke = null; gesture = null; queue = []; cache.clear();
      measured = null; table = null; layers.reset(); bench.stop();
      if (view3d) view3d.forget();
      cloud.use(which, nameOf(which));
      renderProjects();
      changed();
      if (!saved && size().w >= 700) fitBox(V.table.want(shownSheets())); else if (!saved) fit(shownSheets());      // a first look at the whole table, where there is room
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
  const forget = (takes) => Promise.all(takes.flatMap((t) => ['audio', 'pic', 'splat'].map((k) => V.store.del(`${k}:${t}`).catch(fail))));
  function ask(text, run, quiet) {                 // quiet: also offer not to be asked again for a minute
    $('#confirmText').textContent = text;
    $('#confirmQuiet').hidden = !quiet;
    $('#confirmQuiet').onclick = () => { quietUntil = Date.now() + 60000; $('#confirmYes').onclick(); };
    $('#confirm').hidden = false;
    $('#confirmYes').onclick = () => { $('#confirm').hidden = true; Promise.resolve(run()).catch(fail); };
    $('#confirmNo').onclick = () => { $('#confirm').hidden = true; };
  }
  function after(s) {                                // a sheet has left the roll, or come back
    cache.delete(s.id);
    if (!active()) state.active = (papers()[0] || {}).id || '';
    touch(s); panels(); draw();
    if (cloud.signedIn()) autosave();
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
    const what = s.letter ? `sheet ${title(s)}` : s.name;
    const run = async () => {
      if (V.voice.current()) await record();
      const films = s.rect.on ? [] : state.sheets.filter((q) => (q.rect.test || (q.rect.leaf && !V.sheetDeleted(q))) && q.rect.on === s.id);
      await forget(V.wipe(s));                     // the database row says which were uploaded
      for (const q of films) { V.wipe(q); cache.delete(q.id); touch(q); }
      after(s);
      const left = Math.ceil((quietUntil - Date.now()) / 1000);
      if (left > 0) toast(`Deleted ${what}. No warning for ${left} more seconds.`);
      await saveNow();
    };
    if (Date.now() < quietUntil) { run().catch(fail); return; }
    const traces = s.rect.set ? V.prints.traced(state.sheets, s).size : 0;
    if (s.rect.set) ask(`Delete ${what}? All its pages${traces ? ` and the trace on ${traces} of them` : ''} are removed everywhere. This cannot be undone.`, run);
    else ask(`Delete ${what}? Its drawing, words and recordings are removed everywhere. This cannot be undone.`, run, true);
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
    const now = V.autosave.light({ signedIn: cloud.signedIn(), online: navigator.onLine !== false, error: saver.error, since: waiting() ? saver.since : 0, saved: saver.saved,
      storage: saver.storage, warnings: V.autosave.warnings(shownSheets(), current().model.parts.length), time: Date.now() });
    const pill = $('#pill');
    if (pill.dataset.level !== now.level) pill.dataset.level = now.level;
    if (pill.lastChild.textContent !== now.text) pill.lastChild.textContent = now.text;
    pill.title = now.why;
    return now;
  }

  // ---------- board geometry -------------------------------------------------
  const size = () => ({ w: board.clientWidth, h: board.clientHeight });

  // ---------- maximize (js/max.js): one sheet, or one stack, fills the screen --
  let max = null;                                  // { id, view, size }: the board as it was
  const maxStack = () => { const s = max && shownSheets().find((q) => q.id === max.id); return s ? O.stack(shownSheets(), s) : []; };
  // The sheet being drawn on: the chosen one of the stack, else the top one.
  const maxSheet = () => { const all = maxStack().filter((s) => !s.rect.test); return all.find((s) => s.id === state.active) || B.ordered(all).pop(); };
  const maxFit = (rect) => V.max.fit(rect, size(), Math.max(V.max.BOTTOM, window.innerHeight - $('#toolRows').getBoundingClientRect().top + 8));
  const zoomLimit = (z) => (max ? V.max.clamp(z, maxFit(maxSheet().rect).z) : Math.min(Math.max(z, 0.05), 8));
  function settleInput() {                          // nothing half done is carried across
    if (stroke) endStroke();
    if (ins) ins.settle();
    endGesture();
    gesture = null;
    pointers.clear();
  }
  function reshape(on) {                            // the board takes the whole window, or gives it back
    document.body.classList.toggle('maxed', on);
    if (chest) chest.refresh();                   // full screen shows all of my buttons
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
    state.view = maxFit(s.rect);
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
      const all = maxStack().filter((s) => !s.rect.test), on = maxSheet(), name = title;
      $('#maxFlip').hidden = !layers.backUp(on);      // turning a sheet over is in ⚙️; this is the way back
      $('#maxFlip').setAttribute('aria-pressed', String(layers.backUp(on)));
      $('#maxLift').hidden = maxStack().length < 2;
      $('#maxName').textContent = name(on);
      $('#maxUnder').hidden = !canUnder(on);
      $('#maxUnder').setAttribute('aria-pressed', String(!!on.rect.model));
      $('#maxInside').hidden = !isDrawing(on);
      $('#maxInside').setAttribute('aria-pressed', String(inside === on.id));
      const key = all.length < 2 ? '' : all.map((s) => `${s.id}|${name(s)}|${s === on}`).join();
      if ($('#maxLayers').dataset.key !== key) {
        $('#maxLayers').dataset.key = key;
        $('#maxLayers').replaceChildren(...(key ? all : []).map((s) => button(s.letter || s.name, () => { state.active = s.id; panels(); draw(); },
          { 'data-layer': s.id, 'aria-pressed': String(s === on), 'aria-label': `Draw on ${name(s)}` })));
      }
    }
    const s = !max && active(), at = s && !s.rect.deleted && !s.rect.archived && V.max.spot(screenRect(s), size());
    const rr = s ? screenRect(s) : null, k = rr ? scaleOf(rr) : 1, tiny = rr ? tinyOf(rr) : true;
    open.hidden = !at || tiny;
    if (at) Object.assign(open.style, { left: `${at[0]}px`, top: `${at[1] + board.offsetTop}px`, transform: `scale(${k})`, transformOrigin: 'top left' });
    // 🎬 goes in the first free place after the chips on the sheet in use (chips() below), and only when there is room.
    const animBtn = $('#animOpen'), onView = !!(s && at && s.kind === 'view' && !tiny), slot = onView ? chipsOf(s, rr).length + 1 : 0;
    const animX = onView ? at[0] - 50 * k * slot : 0;
    animBtn.hidden = !onView || animX < 4 || anims.has(s.id);
    if (!animBtn.hidden) Object.assign(animBtn.style, { left: `${animX}px`, top: `${at[1] + board.offsetTop}px`, transform: `scale(${k})`, transformOrigin: 'top left' });
    chips(at && !layers.raised() ? s : null, at);
    if (layers.raised()) open.hidden = animBtn.hidden = true;
  }
  // ---------- the buttons on the sheet in use: see-through, lock, move inside, stretch --
  // What it could be locked over: the panel it covers most.
  const under = (s) => B.ordered(papers()).reverse().filter((b) => O.target(shownSheets(), s, b) === b && B.overlaps(s, b))
    .sort((a, b) => Math.hypot(a.rect.x - s.rect.x, a.rect.y - s.rect.y) - Math.hypot(b.rect.x - s.rect.x, b.rect.y - s.rect.y))[0];
  const canUnder = (s) => ['front', 'side', 'top'].includes(s.kind) && !s.partial;      // a print set is a 'sketch', so never
  const canFlip = (s) => isDrawing(s) && !s.rect.test && !s.partial;
  // Which buttons there is room for, the first ones first.
  function chipsOf(s, r) {
    if (layers.backUp(s)) return ['flip'];             // turning a sheet over is in ⚙️; this is the way back
    const want = ['fade', O.base(shownSheets(), s) || under(s) ? 'lock' : '', canUnder(s) ? 'under' : '', isDrawing(s) && !s.rect.set ? 'inside' : '', O.stack(shownSheets(), s).length > 1 ? 'lift' : ''].filter(Boolean);
    return want.slice(0, Math.max(0, Math.floor((r.w - 210) / 50)));
  }
  function chips(s, at) {
    const v = size(), r = s && screenRect(s), have = s ? chipsOf(s, r) : [], k = r ? scaleOf(r) : 1, tiny = r ? tinyOf(r) : true;
    for (const key of ['fade', 'lock', 'under', 'inside', 'flip', 'lift']) {
      const chip = $(`#${key}Open`), i = have.indexOf(key), x = at && at[0] - 50 * k * (i + 1);
      chip.hidden = tiny || i < 0 || x < Math.max(r.x, 4);
      if (!chip.hidden) Object.assign(chip.style, { left: `${x}px`, top: `${at[1] + board.offsetTop}px`, transform: `scale(${k})`, transformOrigin: 'top left' });
    }
    if (have.includes('lock')) {
      const on = O.base(shownSheets(), s), to = on || under(s), chip = $('#lockOpen'), says = on ? `Locked over ${title(on)}. Tap to unlock` : `Lock over ${title(to)}`;
      chip.textContent = on ? '🔒' : '🔓';
      chip.title = says;
      chip.setAttribute('aria-label', says);
      chip.setAttribute('aria-pressed', String(!!on));
    }
    $('#flipOpen').setAttribute('aria-pressed', String(layers.backUp(s)));
    $('#insideOpen').setAttribute('aria-pressed', String(!!s && inside === s.id));
    $('#underOpen').setAttribute('aria-pressed', String(!!s && !!s.rect.model));
    const grip = $('#grip'), corner = s && !r.folded && r.w >= (s.kind === 'view' ? 290 : 120) && [r.x + r.w, r.body.y + r.body.h];
    grip.hidden = !corner || corner[0] < 48 || corner[1] < 48 || corner[0] > v.w || corner[1] > v.h || max || layers.any();
    if (!grip.hidden) Object.assign(grip.style, { left: `${corner[0] - 48}px`, top: `${corner[1] - 48 + board.offsetTop}px` });
    // While the drawing is being moved in its frame
    const on = inside && (max ? maxSheet() : active()), bar = $('#insideBar');
    if (inside && (!on || on.id !== inside || on.rect.folded)) inside = null;
    bar.hidden = !inside;
    if (inside) {
      const choice = together(on).some((q) => q.rect.model);
      if (!choice) modelOnly = false;
      $('#insideWhat').hidden = !choice;
      for (const b of document.querySelectorAll('[data-moves]')) b.setAttribute('aria-pressed', String((b.dataset.moves === 'model') === modelOnly));
      const says = `Drag to place the ${modelOnly ? 'model under your lines' : 'drawing'} · pinch or scroll to zoom`;
      if ($('#insideSays').textContent !== says) $('#insideSays').textContent = says;
      const q = screenRect(on), half = bar.offsetWidth / 2 + 6, low = q.body.y + q.body.h;
      Object.assign(bar.style, { left: `${Math.min(Math.max(q.x + q.w / 2, half), Math.max(v.w - half, v.w / 2))}px`, top: `${(low + bar.offsetHeight + 90 < v.h ? low + bar.offsetHeight + 8 : Math.min(Math.max(low, bar.offsetHeight + 60), v.h - 80) - 6) + board.offsetTop}px` });      // under the panel if there is room
    }
    if (!s && !max) $('#fadeBox').hidden = true;
  }
  const inUse = () => (max ? maxSheet() : active());
  function lockChip(s) {
    if (!O.base(shownSheets(), s)) { layOver(s, under(s)); return; }
    const kept = s.rect.fade;                        // unlocked where it lies, still see-through
    O.lift(s, [s.rect.x + 30, s.rect.y + 30]);
    Object.assign(s.rect, { see: true, z: B.nextZ(shownSheets()) }, kept === undefined ? {} : { fade: kept });
    cache.delete(s.id);
    touch(s); panels(); draw();
  }
  function fadeChip(s, from) {
    const box = $('#fadeBox');
    if (!box.hidden) { box.hidden = true; return; }
    const b = from.getBoundingClientRect();
    box.hidden = false;
    Object.assign(box.style, { left: `${Math.max(8, Math.min(b.left, window.innerWidth - 278))}px`, top: `${b.bottom + 6}px` });
    showFade(s);
  }
  function showFade(s) {
    const n = Math.round(F.paper(s.rect) * 100);
    $('#fade').value = n;
    $('#fadeSaid').textContent = n >= 99 ? 'Solid' : `${n}%`;
  }
  function insideChip(s) {
    if (!isDrawing(s) || !loaded(O.stack(shownSheets(), s))) return;
    settleInput();
    if (layers.backUp(s)) layers.flip(s, false);
    inside = inside === s.id ? null : s.id;
    modelOnly = false;
    raise(s); draw();
  }
  // Turning the model on also opens the ✥ bar, ready to place it under the lines already drawn.
  function showUnder(s, on) {
    if (!canUnder(s) || !loaded(O.stack(shownSheets(), s))) { panels(); return; }
    settleInput();
    s.rect = Object.assign({}, s.rect, { model: on });
    if (!on) { delete s.rect.model; if (inside === s.id) inside = null; } else {
      const model = current().model, win = V.growWindow(model, { kind: s.kind, win: s.win, rect: B.dims(s) });      // all of it in sight, placed by hand or not
      for (const q of together(s)) { q.win = Object.assign({}, win); cache.delete(q.id); touch(q); }
      if (!model.parts.length) toast('Nothing is built yet, so there is no model to show.');
      else { inside = s.id; modelOnly = together(s).some(V.marks.any); }
    }
    cache.delete(s.id);
    raise(s); touch(s); panels(); draw();
  }
  // The drawings of a stack move together, so a tracing stays on what it traces.
  const together = (s) => O.stack(shownSheets(), s).filter(isDrawing);
  function moveInside(from, du, dv, k, about) {
    for (const [q, win] of from) {
      q.win = F.shift(win, du, dv, k, about);
      if (from.strokes) { q.strokes = F.carry(from.strokes.get(q), win, q.win); q.rect = V.marks.carryRect(from.rects.get(q), win, q.win); forgetUndo([q]); }
      if (!q.rect.hand) q.rect = Object.assign({}, q.rect, { hand: true });
    }
    draw();
  }
  function lensCarry(from) {
    const moved = [...from.keys()];
    for (const d of papers()) {
      if (!(d.rect.lenses || []).some((l) => moved.some((q) => q.id === l.on))) continue;
      d.rect = Object.assign({}, d.rect, { lenses: d.rect.lenses.map((l) => {
        const q = moved.find((x) => x.id === l.on);
        if (!q) return l;
        const was = from.get(q), k = q.win.w / was.w;      // the detail is no longer in the same inches: fitted into the bubble
        return Object.assign(V.lens.map(l, (p) => [q.win.u0 + (p[0] - was.u0) * k, q.win.v0 + (p[1] - was.v0) * k], k), moved.includes(d) ? {} : { fit: true });
      }) });
      touch(d);
    }
  }
  function windowsOf(s) {
    const all = together(s), from = new Map(all.map((q) => [q, Object.assign({}, q.win)]));
    if (inside && modelOnly) { from.strokes = new Map(all.map((q) => [q, q.strokes || []])); from.rects = new Map(all.map((q) => [q, q.rect])); }
    return from;
  }
  function centre(s) {
    const all = together(s), d = B.dims(s), boxes = [];
    for (const q of all) {
      q.rect = Object.assign({}, q.rect); delete q.rect.hand;
      const marks = (q.strokes || []).concat(V.marks.back(q)).flatMap((x) => x.pts);
      if (current().model.parts.length && q.rect.model && canUnder(q)) boxes.push(V.defaultWindow(current().model, q));
      for (const p of q.rect.pics || []) boxes.push({ u0: p.u, v0: p.v, w: p.w, h: p.h });
      if (marks.length) { const us = marks.map((p) => p[0]), vs = marks.map((p) => p[1]), at = [us, vs].map((n) => n.reduce((m, x) => [Math.min(m[0], x), Math.max(m[1], x)], [Infinity, -Infinity])); boxes.push({ u0: at[0][0], v0: at[1][0], w: at[0][1] - at[0][0], h: at[1][1] - at[1][0] }); }
    }
    const win = F.cover(boxes.length ? boxes : [V.defaultWindow(current().model, s)], d.w / d.h);
    for (const q of all) { q.win = Object.assign({}, win); cache.delete(q.id); touch(q); }
    changed();
  }
  // ---------- the model as a file (js/export3d.js) -------------------------------
  let exporting = null;
  function askExport(id) {
    exporting = sheetById(id);
    const w = exporting && worldOf(exporting);
    if (!w || !w.model.parts.length) { toast('Nothing is built yet, so there is nothing to save.'); return; }
    $('#exportText').textContent = `Save version ${V.versions.shown(exporting.rect, V.revision(state.entries), viewRev)} of “${nameOf(prefs.invention)}” as a file: ${w.model.parts.length} parts, in inches.${w.marked.size ? ' Proposals you have not accepted yet are included.' : ''}`;
    $('#exportBox').hidden = false;
  }
  function exportAs(kind) {
    const w = worldOf(exporting), version = V.versions.shown(exporting.rect, V.revision(state.entries), viewRev), E = V.export3d, name = E.fileName(nameOf(prefs.invention), version, kind);
    const data = kind === 'json' ? E.json(w.model.parts, { project: nameOf(prefs.invention), version }) : E[kind](view3d.triangles(w.model.parts));
    const url = URL.createObjectURL(new Blob([data], { type: { json: 'application/json', dxf: 'image/vnd.dxf', glb: 'model/gltf-binary' }[kind] }));
    const a = el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    $('#exportBox').hidden = true;
    toast(`Saved ${name}.`);
  }
  // The buttons on a sheet shrink as it is zoomed out (down to 42%), and go when it is under a quarter of the page's width.
  const scaleOf = (r) => Math.min(1, Math.max(0.42, r.w / (0.6 * size().w)));
  const tinyOf = (r) => r.w < 0.25 * size().w;
  function screenRect(s) {
    const k = state.view.z, folded = !!s.rect.folded;
    const x = (s.rect.x - state.view.x) * k, y = (s.rect.y - state.view.y) * k;
    const { w: W, h: H } = B.dims(s), w = folded ? Math.max(B.TAB * k, 96) : W * k;
    const tall = Math.max(BAR * k, folded ? 22 : 14);        // the title as drawn: a name stays readable far out
    return { x, y, w, h: folded ? 0 : H * k, bar: tall, folded, body: { x, y: y + tall, w, h: folded ? 0 : H * k } };
  }
  // A sheet that fills most of the board is drawn live, as is the one in use.
  const level = (s, r) => (r.w < LOD.card ? 'card' : r.w > Math.min(LOD.live, size().w * 0.7) || s.id === state.active ? 'live' : 'preview');
  const onScreen = (r) => { const v = size(); return r.x < v.w && r.y < v.h && r.x + r.w > 0 && r.y + r.bar + r.h > 0; };
  // The fold control at the right of a title: at least 44 px for a finger, reaching above a thin title.
  // A tiny sheet has none (use the Sheets panel); a folded one unfolds from its control or a second tap.
  const foldable = (r) => r.w >= 96 && r.bar >= 12;
  // Bottom first, as they are painted: a test lies over its whole stack, and a sheet being turned over is on top.
  function inOrder(list) {
    const all = B.ordered(list), tests = all.filter((s) => s.rect.test), out = all.filter((s) => !s.rect.test);
    for (const t of tests) { const under = O.stack(shownSheets(), t).filter((q) => !q.rect.test); out.splice(Math.max(...under.map((q) => out.indexOf(q))) + 1, 0, t); }
    const turned = out.find((s) => layers.turnOf(s));
    return turned ? out.filter((s) => s !== turned).concat(turned) : out;
  }
  function hit(x, y) {
    if (layers.raised()) { const s = layers.layerAt(x, y); return s ? { sheet: s, rect: screenRect(s), bar: false, layer: true } : null; }
    if (max) {                                       // only the maximized sheet: no titles, no carrying, no folding
      const s = maxSheet(), r = s && screenRect(s);
      return r && x >= r.x && x <= r.x + r.w && y >= r.body.y && y <= r.body.y + r.h ? { sheet: s, rect: r, bar: false } : null;
    }
    const list = inOrder(shownSheets()).reverse();             // the top sheet first
    for (let s of list) {
      if (s.rect.test) s = drawingOf(s);
      const r = screenRect(s), base = r.y + r.bar;
      if (foldable(r) && x >= r.x + r.w - 44 && x <= r.x + r.w && y >= Math.min(r.y, base - 44) && y <= base) return { sheet: s, rect: r, bar: true, control: true };
      const on = active();                            // a 3-D view laid over the drawing in use lets the Pencil through
      if (s.kind === 'view' && y >= base && on && isDrawing(on) && O.stack(shownSheets(), on).includes(s)) s = on;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= base + r.h) return { sheet: s, rect: r, bar: y < base };
    }
    return null;
  }
  const toInches = (s, r, x, y) => [s.win.u0 + (x - r.body.x) * s.win.w / r.body.w, s.win.v0 + (y - r.body.y) * s.win.w / r.body.w];
  function fit(list) {
    if (max) { state.view = maxFit(maxSheet().rect); changed(false); return; }
    if (!list.length) return;
    const box = B.bounds(list);
    if (list.some((s) => s.rect.set)) box.y1 += (box.y1 - box.y0) * 0.14;      // room under a print for its bar
    fitBox(box);
  }
  function fitBox({ x0, y0, x1, y1 }) {
    const v = size();
    const z = Math.min((v.w - 24) / (x1 - x0), (v.h - 100) / (y1 - y0));
    state.view = { z, x: x0 - (v.w / z - (x1 - x0)) / 2, y: y0 - (v.h / z - (y1 - y0)) / 2 + 22 / z }; // the tools sit along the bottom
    changed(false);
  }

  // The Fit button: every sheet; pressed again, the whole table.
  function fitAll() {
    const was = JSON.stringify(state.view);
    fit(shownSheets());
    if (!max && JSON.stringify(state.view) === was) fitBox(V.table.want(shownSheets()));
  }

  // ---------- painting ------------------------------------------------------
  // Paints a sheet's body (not its title) into box, at the given level of detail.
  // opaque: a stored picture, on plain paper. behind: seen from the back (the caller has turned the page over).
  function paintBody(c, s, box, lv, opaque, behind) {
    if (!s.win) return;
    const strong = opaque ? 1 : F.paper(s.rect), film = !!s.rect.test;         // tracing paper: what lies under shows
    c.save();
    if (opaque || s.kind === 'view') {
      c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
      c.fillStyle = V.PAPER;
      c.globalAlpha = strong;
      c.fillRect(box.x, box.y, box.w, box.h);
    } else V.look.lay(c, s, box, film ? 0.16 : strong, V.revision(state.entries));      // with its texture, inside its torn edge
    c.globalAlpha = opaque || film ? 1 : F.ink(s.rect);
    const w = worldOf(s);
    if (lv === 'paper') { /* the live 3-D goes on top */ }
    else if (s.rect.set) {                          // a print: the page, and nothing is drawn on it
      const inUseNow = lv === 'live' && !opaque && !!prints && !!prints.current() && prints.current().id === s.id;
      if (prints) prints.paint(c, s, box, inUseNow);
    }
    else if (s.kind === 'view') {
      if (view3d) {
        c.drawImage(stillOf(s, w, box.w * (c === ctx ? dpr : 1), opaque), box.x, box.y, box.w, box.h);
      } else { c.fillStyle = V.INK; c.font = '14px system-ui'; c.fillText('3-D is not available in this browser.', box.x + 12, box.y + 24); }
    } else {
      const from = s.rect.ref ? origin(s) : null, live = from && Object.assign({}, from, { win: s.win });      // a live copy shows its original
      if (from && from.partial) fetchSheet(from);
      if (!behind) V.look.shading(c, s, box);         // the back shows through a little
      const ink = c.globalAlpha;
      if (live && !behind) V.look.shading(c, live, box);
      if (ins && live) ins.paint(c, live, box, opaque);
      if (ins) ins.paint(c, s, box, opaque);          // pictures go under the grid and the lines, so a drawing can be traced over
      c.globalAlpha = ink;
      V.look.ghosts(c, s, box);
      const under = !!s.rect.model;                  // the model shows under a drawing only when asked for
      let lines = film || s.rect.leaf ? [] : V.derive(under ? w.model : V.emptyModel(), s);              // a layer leaves the grid and axis names to the sheet below
      if (O.base(shownSheets(), s)) lines = lines.filter((p) => p.k !== 'grid' && p.k !== 'label');
      V.paintDrawing(c, lines, s.win, box, { level: lv, marked: redOf(w) });
      if (under && prefs.markProposed && w.ghostIds.size) V.paintDrawing(c, V.derive(w.ghost, s).filter((p) => w.ghostIds.has(p.id)), s.win, box, { level: lv, ghost: true });
      const looks = lv === 'live' && !behind && !film;                // lenses, and the section faint under a detail
      if (looks) paintHost(c, s, box);
      V.paintStrokes(c, from ? (from.strokes || []).concat(s.strokes || []) : s.strokes || [], s.win, box);
      if (looks && paintLenses(c, s, box, 0) && stroke && stroke.s === s) V.paintStrokes(c, [stroke.ink], s.win, box);      // a line being drawn is never hidden
      if (isTrack(s) && !behind) V.trackMark(c, s, box);
      if (film) bench.paint(c, s, box, lv, c === ctx && !opaque);
      if (behind) { V.look.veil(c, s, box, 0.62, V.revision(state.entries)); c.globalAlpha = 1; V.look.shading(c, s, box, true); }
      if (s.kind === 'sheet' && !s.rect.ref && !behind && !V.marks.back(s).length && !(s.strokes || []).length && !(s.rect.pics || []).length && lv !== 'card' && !s.rect.see) hint(c, box, ['Draw here.', 'Then say “this is a plan” or “this is an elevation”.']);
    }
    if (s.kind === 'view' && !w.model.parts.length && lv !== 'card' && lv !== 'paper') hint(c, box, ['Nothing built yet.']);
    c.restore();
  }
  // ---------- lenses: a detail sheet shown inside its bubble (js/lens.js, rect.lenses) ------
  const lensesOn = (host) => papers().flatMap((d) => (d.id === host.id || !isDrawing(d) ? [] : (d.rect.lenses || []).filter((l) => l.on === host.id).map((lens) => ({ sheet: d, lens }))));
  // Over the sheet's lines: each detail linked to a bubble on it, once the bubble is big enough to look into.
  function paintLenses(c, s, box, depth) {
    const on = lensesOn(s);
    let open = false;
    if (!on.length) return open;
    const k = box.w / s.win.w, stack = O.stack(shownSheets(), s), alpha = c.globalAlpha;
    for (const { sheet: d, lens } of on) {
      if (stack.includes(d)) continue;              // laid on it: it is there already
      const x = box.x + (lens.u - s.win.u0) * k, y = box.y + (lens.v - s.win.v0) * k, rx = lens.rx * k, ry = lens.ry * k, across = 2 * Math.max(rx, ry);
      if (across < 28) continue;
      const a = V.lens.strength(across), oval = () => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); };
      c.save();
      if (a && d.partial) fetchSheet(d);
      if (a && !d.partial) {
        c.save(); c.beginPath(); c.ellipse(x, y, rx * 0.95, ry * 0.95, 0, 0, 7); c.clip();      // the drawn bubble stays round it
        c.globalAlpha = a * 0.86; c.fillStyle = V.PAPER; c.fill();                        // the section's lines stay, very faint
        open = true;
        c.globalAlpha = a;
        const square = { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }, inner = Object.assign({}, d, { win: V.lens.view(d, lens) });
        if (ins) ins.paint(c, inner, square, false);
        c.globalAlpha = a;
        V.paintStrokes(c, d.strokes || [], inner.win, square);
        if (depth < 2) paintLenses(c, inner, square, depth + 1);      // a bubble inside the detail
        c.restore();
      }
      c.globalAlpha = 1;
      c.strokeStyle = '#2456c7'; c.lineWidth = a === 1 ? 2 : 1.5; c.setLineDash(a === 1 ? [] : [6, 4]);
      oval(); c.stroke(); c.setLineDash([]);
      const text = `🔍 ${d.letter || d.name}`;
      c.font = '700 12px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const wide = c.measureText(text).width + 12;
      c.fillStyle = '#2456c7'; c.beginPath(); c.roundRect(x - wide / 2, y + ry - 9, wide, 18, 9); c.fill();
      c.fillStyle = '#fffdf7'; c.fillText(text, x, y + ry + 1);
      c.restore();
    }
    c.globalAlpha = alpha;
    return open;
  }
  // On a detail drawn in place, the section it belongs to shows faintly, to draw over.
  function paintHost(c, s, box) {
    for (const l of s.rect.lenses || []) {
      const host = !l.fit && papers().find((q) => q.id === l.on);
      if (!host) continue;
      const keep = c.globalAlpha;
      c.globalAlpha = keep * 0.2;
      V.paintStrokes(c, O.stack(shownSheets(), host).filter((q) => isDrawing(q) && q.id !== s.id).flatMap((q) => q.strokes || []), s.win, box);
      c.globalAlpha = keep;
      return;
    }
  }
  // The linked detail under a point of the screen, when it is big enough there to be seen.
  function lensAt(s, p, least) {
    const r = screenRect(s), k = r.body.w / s.win.w;
    for (const q of O.stack(shownSheets(), s)) for (const got of lensesOn(q)) if (V.lens.inside(got.lens, p) && 2 * Math.max(got.lens.rx, got.lens.ry) * k >= (least || 0)) return got;
    return null;
  }
  // The lines under an open lens are hidden, so they are not drawn on or rubbed out without saying so.
  const lensOver = (s, p, share) => { const got = lensAt(s, p, V.lens.FULL); return got && got.lens.on === s.id && V.lens.inside({ u: got.lens.u, v: got.lens.v, rx: got.lens.rx * share, ry: got.lens.ry * share }, p) ? got : null; };
  const sameBubble = (a, b) => a.on === b.on && Math.hypot(a.u - b.u, a.v - b.v) < Math.min(a.rx, a.ry) / 2;
  const dropLens = (bubble) => { for (const q of papers()) if ((q.rect.lenses || []).some((l) => sameBubble(l, bubble))) { q.rect = Object.assign({}, q.rect, { lenses: q.rect.lenses.filter((l) => !sameBubble(l, bubble)) }); touch(q); } };
  function linkLens(id, mark) {
    const d = sheetById(id), host = sheetById(mark.on);
    if (!d || !host || !loaded([d])) return;
    const b = V.lens.bounds(d);
    dropLens(mark);                                  // one detail to a bubble
    d.rect = Object.assign({}, d.rect, { lenses: (d.rect.lenses || []).concat(Object.assign({}, mark, { fit: !!b && !V.lens.inPlace(b, mark) })) });
    touch(d); panels(); draw();
    toast(`${d.letter} shows in this bubble. Zoom in on it to see.`);
  }
  function unlinkLens(id, lens) {
    const d = sheetById(id);
    if (!d) return;
    d.rect = Object.assign({}, d.rect, { lenses: (d.rect.lenses || []).filter((l) => !sameBubble(l, lens)) });
    touch(d); panels(); draw();
  }
  // A small sheet for a bubble, numbered under the sheet the bubble is on. Its paper is the bubble's own inches.
  function newDetail(mark) {
    const host = sheetById(mark.on);
    if (!host) return;
    const letter = V.lens.nextUnder(host.letter, state.sheets.filter((q) => !V.sheetDeleted(q)).map((q) => q.letter)) || nextLetter();
    const [x, y] = B.freeSpot(shownSheets()), s = newSheet('sheet', x, y, sheetId(letter), letter), side = Math.max(mark.rx, mark.ry) * 2.15;
    Object.assign(s.rect, { w: 440, h: 440, hand: true, z: B.nextZ(shownSheets()), lenses: [Object.assign({}, mark, { fit: false })] });
    s.win = { u0: mark.u - side / 2, v0: mark.v - side / 2, w: side, h: side };
    dropLens(mark);
    state.sheets.push(s);
    state.active = s.id;
    if (max) unmax();
    setTool('pencil'); fit([s]); touch(s); panels(); draw();
    toast(`${letter} is the detail. Draw it here: it shows in the bubble on ${host.letter}.`);
  }
  function openSheet(id) {
    const s = sheetById(id);
    if (!s || V.sheetHidden(s)) return;
    if (max) unmax();
    settleInput(); inside = null; measured = null;
    state.active = s.id;
    raise(s); fit([s]); panels(); draw();
  }
  // From a detail back to its bubble, close enough to see into it.
  function showBubble(id) {
    const d = sheetById(id), l = d && (d.rect.lenses || []).find((q) => sheetById(q.on)), host = l && sheetById(l.on);
    if (!host || V.sheetHidden(host)) return;
    if (max) unmax();
    const per = B.dims(host).w / host.win.w, x = host.rect.x + (l.u - host.win.u0) * per, y = host.rect.y + BAR + (l.v - host.win.v0) * per, half = Math.max(l.rx, l.ry) * per * 1.3;
    state.active = host.id;
    raise(host); fitBox({ x0: x - half, y0: y - half, x1: x + half, y1: y + half }); panels(); draw();
  }
  // A bubble is kept in its sheet's inches. When those move under it (a new origin), so do the bubble and a detail drawn in place.
  function lensShift(host, du, dv, moved) {
    if (!du && !dv) return;
    for (const d of papers()) {
      const lenses = d.rect.lenses || [];
      if (!lenses.some((l) => l.on === host.id)) continue;
      const inPlace = !moved.includes(d) && lenses.some((l) => l.on === host.id && !l.fit);
      d.rect = Object.assign({}, d.rect, { lenses: lenses.map((l) => (l.on === host.id ? V.lens.map(l, (p) => [p[0] + du, p[1] + dv], 1) : l)) });
      if (inPlace) {
        const before = Object.assign({}, d.win);
        d.strokes = d.strokes.map((k) => V.cad.move(k, du, dv));
        d.win = Object.assign({}, d.win, { u0: d.win.u0 + du, v0: d.win.v0 + dv });
        V.marks.follow(d, before);
        forgetUndo([d]);
      }
      cache.delete(d.id); touch(d);
    }
  }
  // A view is baked: drawn once as a picture and kept, one for each view, no bigger than it is shown. It is drawn
  // again only when its angle, its parts or its size step changes, and forgotten when it leaves the screen.
  function stillOf(s, w, wide, opaque) {
    const width = [256, 640, 1200, 1600].find((n) => n >= wide) || 1600, d = B.dims(s), through = !!s.rect.see && !opaque;
    const key = `${width}|${through}|${contentKey(s)}`, kept = stills.get(s.id);
    if (kept && kept.key === key) return kept.canvas;
    renders++;
    const out = withCamera(s, () => { view3d.set(w.model.parts, w.marked, partsKey(s), lookOf(s)); return view3d.snapshot(width, width * d.h / d.w, through); });
    if (width > 256) stills.set(s.id, { key, canvas: out });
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
    c.width = width; c.height = Math.round(width * B.dims(s).h / B.dims(s).w);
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
    layers.step();
    const edges = V.table.want(shownSheets());         // the table grows as a sheet comes near its edge, and draws back
    if (!table) table = edges; else if (V.table.ease(table, edges, calm.matches ? 1 : 0.2)) draw();
    V.table.draw(ctx, table, v, state.view, prefs.table, !!max, max ? '' : inHand(), dpr);
    let live3d = null, acting = new Map();           // acting: the 3-D views with an animation, and where each is on the page
    const seen = new Set(), near = new Set(), bars = [];
    const carried = gesture && gesture.kind === 'inside' ? O.stack(shownSheets(), gesture.s) : [];
    if (turnedId !== state.active) turnedId = null;
    const used = active(), usedStack = !max && used && !used.rect.deleted && !used.rect.archived ? O.stack(shownSheets(), used) : [];
    const aloft = gesture && gesture.kind === 'sheet' && gesture.moved ? O.stack(shownSheets(), gesture.s) : [];      // carried: a deeper shadow
    const mainStack = max ? maxStack() : usedStack;
    for (const s of inOrder(max ? maxStack() : shownSheets())) {        // bottom first
      const r = screenRect(s);
      if (!onScreen(r)) continue;
      seen.add(s.id);
      if (layers.inStack(s)) { near.add(s.id); if (s.partial) fetchSheet(s); continue; }      // painted last, standing apart
      const film = !!s.rect.test, turn = film ? null : layers.turnOf(s);
      const lv = max || turn || carried.includes(s) || (film && mainStack.includes(s)) ? 'live' : level(s, r);         // maximized is always drawn from the lines, so it stays crisp
      if (lv !== 'card') near.add(s.id);
      if (s.rect.set && s.rect.set.pages.length > 1 && !r.folded) V.look.pile(ctx, r.x, r.y, r.w, r.bar + r.h, z, Math.min(8, s.rect.set.pages.length - 1));      // thick with its pages
      const on = s.id === (max ? maxSheet().id : state.active);
      if (turn) { ctx.save(); ctx.translate(r.x + r.w / 2, 0); ctx.scale(turn.sx, 1); ctx.translate(-r.x - r.w / 2, 0); }
      if (!max && !film) {                          // every sheet has a small shadow; lifted, a deeper one
        const over = O.base(shownSheets(), s), many = over ? 0 : O.stack(shownSheets(), s).filter((q) => !q.rect.test).length - 1;
        if (!over || turn) V.look.shadow(ctx, r.x, r.y, r.w, r.bar + r.h, z, turn ? 1 + 6 * (1 - turn.sx) : aloft.includes(s) ? 6 : 0.7 + many * 0.5);
        if (many && !r.folded) V.look.pile(ctx, r.x, r.y, r.w, r.bar + r.h, z, many);
      }
      let note = '';
      if (s.partial && lv === 'live' && !r.folded) fetchSheet(s);
      if (r.folded) { /* only its name: nothing is painted, built or fetched */ }
      else if (s.rect.set && !s.partial && !turn) { if (prints) prints.paint(ctx, s, r.body, lv === 'live'); }      // straight from its picture: nothing cached
      else if (s.partial) {
        ctx.globalAlpha = s.rect.see ? 0.5 : 1;
        ctx.fillStyle = V.PAPER;
        ctx.fillRect(r.body.x, r.body.y, r.body.w, r.body.h);
        if (s.thumb && s.thumb.complete) ctx.drawImage(s.thumb, r.body.x, r.body.y, r.body.w, r.body.h);
        ctx.globalAlpha = 1;
        note = 'loading…';
      } else if (lv === 'live') {
        // the live 3-D sits above the canvas, so only a view with nothing lying over it may be live
        if (anims.has(s.id)) paintBody(ctx, s, r.body, 'live');
        else if (s.kind === 'view' && on && view3d && (!s.rect.pin || turnedId === s.id) && (max || !B.covered(shownSheets(), s))) {
          live3d = { s, r };
          if (liveId !== s.id) wake();
          paintBody(ctx, s, r.body, Date.now() > restAt ? 'live' : 'paper');       // left alone, it is a picture too
        } else if (turn && turn.back) {              // the page turned over: left is right
          ctx.save(); ctx.translate(2 * r.body.x + r.body.w, 0); ctx.scale(-1, 1);
          paintBody(ctx, s, r.body, 'live', false, true);
          ctx.restore();
        } else paintBody(ctx, s, r.body, 'live');
      } else {
        const held = cache.get(s.id) || {}, have = held[lv], stand = have || held.card;
        if (stand) ctx.drawImage(stand.canvas, r.body.x, r.body.y, r.body.w, r.body.h);
        else { ctx.globalAlpha = F.paper(s.rect); ctx.fillStyle = V.PAPER; ctx.fillRect(r.body.x, r.body.y, r.body.w, r.body.h); ctx.globalAlpha = 1; }
        if (!have || have.key !== contentKey(s)) {
          note = have ? 'updating…' : 'drawing…';
          if (!queue.some((q) => q.id === s.id && q.lv === lv)) queue.push({ id: s.id, lv });
        }
      }
      if (film) continue;                            // it has no title of its own: see the bar at the top
      const inst = anims.get(s.id), plays = !!inst;
      if (plays) {
        acting.set(s.id, r);
        if (!max && !r.folded && B.covered(shownSheets(), s) && inst.canvas().width > 1) { ctx.globalAlpha = F.ink(s.rect); ctx.drawImage(inst.canvas(), r.body.x, r.body.y, r.body.w, r.body.h); ctx.globalAlpha = 1; }      // a sheet lies over it
      }
      if (s.kind === 'view' && !plays && !r.folded && r.w >= 180 && (max || !B.covered(shownSheets(), s))) bars.push(barOf(s, r));
      if (max) {                                     // no title bar: the bar at the top names the sheet
        if (s.kind === 'view') { ctx.strokeStyle = '#2d2a26'; ctx.lineWidth = 1.5; ctx.strokeRect(r.x, r.body.y, r.w, r.h); }
        if (turn) ctx.restore();
        continue;
      }
      // title bar
      ctx.fillStyle = on ? '#2d2a26' : '#f4efe2';
      ctx.fillRect(r.x, r.y, r.w, r.bar);
      ctx.strokeStyle = '#2d2a26';
      ctx.lineWidth = on ? 2.5 : 1;
      if (s.kind === 'view' || r.folded || s.partial) ctx.strokeRect(r.x, r.y, r.w, r.bar + r.h);
      else { ctx.strokeRect(r.x, r.y, r.w, r.bar); if (on) V.look.rim(ctx, s, r.body, '#2d2a26', 2.5, V.revision(state.entries), !!(turn && turn.back)); }
      const font = Math.min(Math.max(15 * z, 9), 18);
      const mid = r.y + r.bar / 2, control = foldable(r) ? Math.min(Math.max(r.bar * 1.3, 22), 44) : 0;
      ctx.fillStyle = on ? '#fffdf7' : '#2d2a26';
      ctx.font = `600 ${font}px system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      const stale = held(s) ? ` · ${V.versions.label(s.rect, V.revision(state.entries), viewRev)}` : viewRev !== null ? ` · revision ${viewRev}` : s.made_at !== null && s.made_at !== V.revision(state.entries) ? ` · drawn on revision ${s.made_at}, model is at ${V.revision(state.entries)}` : '';
      const tag = s.status === 'sent' ? ' · waiting for the AI' : '';
      ctx.save();
      const room = usedStack.includes(s) && V.max.spot(r, v) ? (V.max.BUTTON + 2) * (1 + chipsOf(used, r).length) : 0;     // the buttons' place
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
      const film1 = O.stack(shownSheets(), s).find((q) => q.rect.test);
      ctx.fillText(((turn && turn.back ? 'the back' : s.rect.set && prints ? prints.name(s) : named(s)) + O.note(shownSheets(), s) + (s.rect.lenses || []).map((l) => sheetById(l.on)).filter((h) => h && !V.sheetHidden(h)).map((h) => ` · 🔍 on ${h.letter}`).join('') + (film1 ? ` · ${film1.name.toLowerCase()}` : '') + tag + (plays ? ` · 🎬 ${inst.track() ? inst.track().name : 'playing'}` : stale)).replace(/^ · /, ''), left, mid);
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
      if (inside === s.id) { ctx.strokeStyle = '#e0962e'; ctx.lineWidth = 5; ctx.strokeRect(r.x + 3, r.body.y + 3, r.w - 6, r.h - 6); }
      if (turn) ctx.restore();
    }
    if (layers.raised()) { layers.paint(ctx); live3d = null; }
    reading(ctx);
    if (ins && layers.any()) ins.unpick();
    if (ins) ins.overlay(ctx);                       // the picked picture: its outline, corner handle and bar
    if (shield && !layers.any()) shield.paint(ctx);
    if (cad) { cad.paint(ctx); cad.place(); }
    place3d(live3d);
    bench.place();
    if (prints) prints.place(layers.any());
    if (cache.size > 60) for (const id of cache.keys()) if (!seen.has(id)) cache.delete(id);      // a big table: keep only the pictures in view
    maxControls();
    for (const [id, inst] of anims) placeAnim(id, acting.get(id));
    acting.clear();
    placeMeasure();
    V.versions.bars($('#viewbars'), bars);
    B.trim(cache, shownSheets(), seen, near);
    for (const id of stills.keys()) if (!near.has(id)) stills.delete(id);
    queue = queue.filter((q) => seen.has(q.id));
    paintMs = performance.now() - began;
    build();
  }
  // What the scale reads: a line with its length, until the next touch.
  function reading(c) {
    measureTag = null;
    const m = measured, s = m && inUse();
    if (!m || !s || s.id !== m.id || layers.any()) return;
    const r = screenRect(s), k = r.body.w / s.win.w, P = (p) => [r.body.x + (p[0] - s.win.u0) * k, r.body.y + (p[1] - s.win.v0) * k], a = P(m.a), b = P(m.b);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 4) return;
    measureTag = V.paintDim(c, a, b, V.formatLength(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1])), k / V.designK);
  }
  // The ✓ beside the reading: it keeps the measurement in the drawing.
  function placeMeasure() {
    const ok = $('#measureOk'), t = measureTag, wide = board.clientWidth, high = board.clientHeight;
    const seen = !!t && t.x + t.w > 0 && t.x < wide && t.y + t.h > 0 && t.y < high;      // while the tag is in sight, ✓ stays on the screen
    const fix = $('#measureScale');
    ok.hidden = fix.hidden = !seen;
    if (!seen) return;
    const floor = Math.min(high, $('#toolRows').getBoundingClientRect().top - board.offsetTop);      // above the tools
    const x = t.x + t.w + 50 <= wide ? t.x + t.w + 6 : t.x - 50;                          // beside the tag, on whichever side has room
    const left = Math.max(4, Math.min(x, wide - 98)), top = `${Math.round(Math.max(4, Math.min(t.y + t.h / 2 - 22, floor - 48)) + board.offsetTop)}px`;
    Object.assign(ok.style, { left: `${Math.round(left)}px`, top });
    Object.assign(fix.style, { left: `${Math.round(left + 50)}px`, top });      // ⇲ rescale, beside ✓
  }
  // ✓: the reading becomes a dimension in the drawing. It is a stroke, so Undo, Redo and the eraser know it.
  function keepMeasure() {
    const m = measured, s = m && sheetById(m.id);
    if (!s || s.partial) return;
    const was = (s.strokes || []).slice();
    s.strokes = was.concat({ id: uid('dim'), pts: [[m.a[0], m.a[1], 0.5], [m.b[0], m.b[1], 0.5]], tool: 'scale' });
    jot(s, V.cad.diff(was, s.strokes));
    measured = null;
    measureTag = null;
    $('#measureOk').hidden = true;
    touch(s); draw(); panels();
  }
  // The one live 3-D view sits over the active 3-D sheet. Twenty seconds after the last touch it rests: the board
  // shows its picture and the live one gives its memory back. The next touch wakes it.
  const REST = 20000;
  let restAt = 0, restTimer = 0;
  function wake() {
    const slept = Date.now() > restAt;
    restAt = Date.now() + REST;
    clearTimeout(restTimer);
    restTimer = setTimeout(draw, REST + 60);
    if (slept) draw();
  }
  function place3d(at) {
    const holder = $('#live3d');
    if (!at || !view3d) { holder.hidden = true; liveId = null; return; }
    const r = at.r, w = worldOf(at.s);
    holder.hidden = false;
    Object.assign(holder.style, { left: `${r.body.x}px`, top: `${r.body.y + board.offsetTop}px`, width: `${r.body.w}px`, height: `${r.body.h}px` });
    if (liveId !== at.s.id) { liveId = at.s.id; Object.assign(view3d.camera, angleOf(at.s)); }
    const rest = Date.now() > restAt, wide = Math.min(r.body.w * dpr, 2000);
    holder.dataset.rest = String(rest);
    holder.style.opacity = rest ? 0 : F.ink(at.s.rect);
    if (rest) { view3d.size(2, 2); return; }
    view3d.locked = !!at.s.rect.lock;   // a locked view does not turn or zoom
    view3d.set(w.model.parts, w.marked, partsKey(at.s), lookOf(at.s));
    view3d.clear(!!at.s.rect.see);
    view3d.size(wide, wide * r.body.h / r.body.w);
    view3d.draw();
  }

  // ---------- versions of the model, on each 3-D view -----------------------------
  function barOf(s, r) {
    const latest = V.revision(state.entries), v = V.versions.shown(s.rect, latest, viewRev);
    return {
      id: s.id, left: r.body.x, width: r.w, bottom: r.body.y + r.h + board.offsetTop,
      label: barNews && barNews.id === s.id ? barNews.text : V.versions.label(s.rect, latest, viewRev),
      back: v > 0, forward: v < latest, pinned: !!s.rect.pin, turn: !!s.rect.pin && !!view3d && turnedId !== s.id, busy: refreshing,
      locked: !!s.rect.lock, scale: scaleOf(r), hide: tinyOf(r),
    };
  }
  function news(id, text) {
    barNews = { id, text };
    setTimeout(() => { if (barNews && barNews.text === text) { barNews = null; draw(); } }, 4500);
    draw();
  }
  // What the animation panel gets: each version of the model, and the paths drawn on sheets (the tracks).
  function animData(id) {
    const latest = V.revision(state.entries), versions = [];
    for (let r = 0; r <= latest; r++) { const m = V.replay(state.entries, r); if (m.parts.length) versions.push({ id: `v${r}`, label: r ? `v${r}` : 'Start', parts: m.parts }); }      // an example starts with a model
    const paths = shownSheets().filter(isTrack), s = sheetById(id);
    paths.filter((q) => q.partial).forEach(fetchSheet);       // it joins the list once it is here
    const tracks = paths.filter((q) => (q.strokes || []).length).map((q) => ({ id: q.id, name: `${q.letter ? q.letter + ' · ' : ''}${q.name}`, strokes: q.strokes }));
    return { view: id, versions, tracks, track: s && s.rect.path, version: s && `v${V.versions.shown(s.rect, latest, viewRev)}` };
  }
  // What the animation was made from; when it changes, the animation follows.
  const animKey = () => `${mkey}|${shownSheets().filter(isTrack).map((q) => `${q.id}:${q.name}:${edits.get(q.id) || 0}:${(q.strokes || []).map((k) => `${k.id}.${k.pts.length}`)}`)}`;
  // Where the animation goes on this paint: in its 3-D view, or the whole screen when that view is maximized.
  // seen: the view's place on the screen, if it is on it. A sheet lying over the view covers the animation too.
  function placeAnim(id, seen) {
    const inst = anims.get(id);
    if (!inst || !inst.isOpen()) return;
    const s = sheetById(id);
    if (!s || V.sheetHidden(s) || s.rect.folded) { inst.close(); return; }
    if (madeFor.get(id) !== animKey()) { madeFor.set(id, animKey()); inst.renew(animData(id)); }
    if (max && maxSheet().id === s.id) { inst.place({ full: true, top: Math.round($('#maxBar').getBoundingClientRect().bottom + 6) }); return; }
    if (max || !seen || layers.raised() || seen.body.w < 60) { inst.place(null); return; }
    const b = seen.body;
    inst.place({ x: b.x, y: b.y + board.offsetTop, w: b.w, h: b.h, scale: scaleOf(seen), use: state.active === s.id && !tinyOf(seen), locked: !!s.rect.lock, opacity: F.ink(s.rect), under: B.covered(shownSheets(), s) });
  }
  // A new 3-D view's animation. Closing it frees its picture; the page may have up to MAX_ANIMS.
  function makeAnim(id) {
    if (!window.THREE) return null;
    return V.createAnim(window.THREE, {      // js/anim.js
      redraw: draw, fresh: newTrack,
      closed() { const inst = anims.get(id); anims.delete(id); madeFor.delete(id); if (inst) inst.dispose(); draw(); },
      track(view, tid) { const s = sheetById(view); if (s) { s.rect = Object.assign({}, s.rect, { path: tid }); touch(s); } },      // each 3-D view keeps its own track
    });
  }
  // A blank sheet to draw a path on.
  function newTrack() { define(addSheet(), 'track', 'asked for from an animation'); toast('Draw one path, all the way round. It joins the animation’s list.'); }
  // The version log (version log.md, which is also on the GitHub page), in settings.
  async function loadVersionLog() {
    if (location.protocol === 'file:') { $('#versionLogNote').textContent = 'The version log is on the GitHub page for this project.'; return; }   // a file cannot be fetched
    try {
      const text = await (await fetch(encodeURI('version log.md'))).text();
      const rows = text.split('\n').filter((l) => /^\|\s*\d+\.\d+\.\d+/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
      $('#versionLog').replaceChildren(...rows.map(([v, d, , what]) => { const li = document.createElement('li'); li.textContent = `${v} · ${d} · ${what.replace(/`/g, '')}`; return li; }));
    } catch (e) {
      $('#versionLogNote').textContent = 'The version log is on the GitHub page for this project.';
    }
  }
  // The animation panel; a browser without WebGL is told so, rather than nothing happening.
  function openAnim(id) {
    let inst = anims.get(id);
    if (!inst) {
      if (anims.size >= MAX_ANIMS) { toast(`Up to ${MAX_ANIMS} animations at a time. End one first.`); return; }
      inst = makeAnim(id);
      if (!inst) { toast('The animation needs a browser that can show 3-D (WebGL).'); return; }
      anims.set(id, inst);
    }
    if (!inst.open(Object.assign({ view: id }, animData(id)))) { anims.delete(id); toast('The animation needs a browser that can show 3-D (WebGL).'); return; }
    madeFor.set(id, animKey());
    draw();
  }
  async function barPress(id, act) {
    const s = sheetById(id);
    if (!s) return;
    if (act === 'export') { askExport(id); return; }
    if (act === 'lock') { s.rect = Object.assign({}, s.rect, { lock: !s.rect.lock }); touch(s); draw(); return; }
    if (act === 'animate') { openAnim(id); return; }
    if (act === 'centre') {
      s.rect = Object.assign({}, s.rect, { cam: Object.assign({}, s.rect.cam, { span: 0, pan: [0, 0, 0] }) });
      if (liveId === id) Object.assign(view3d.camera, { span: 0, pan: [0, 0, 0] });
      wake(); touch(s); draw();
      return;
    }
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
      for (const s of shownSheets()) if (s.win && s.kind !== 'view' && s.rect.model) s.win = V.growWindow(now, s);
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
    const [x, y] = at(e), does = doing();
    if (layers.backUp(s)) {                          // on the back there is only shading, so no line can be harmed
      gesture = { kind: 'back', id: e.pointerId, s };
      undone.length = 0;
      layers.down(s, x, y, does === 'erase' || does === 'cut');
      return;
    }
    if (does === 'erase' || does === 'dust') {
      const through = does === 'erase' && !!shield.mask(s);      // with the shield down, only its openings rub out
      undone.length = 0; gesture = { kind: through ? 'cut' : does, through, id: e.pointerId, s, gone: [], trail: [], before: (s.strokes || []).slice() }; rubOut(e, gesture); return;
    }
    if (does === 'measure') { const p = toInches(s, screenRect(s), x, y); measured = { id: s.id, a: p, b: p }; gesture = { kind: 'measure', id: e.pointerId, s }; draw(); return; }
    if (!s.strokes.length) s.made_at = V.revision(state.entries);
    const take = V.voice.current(), with_ = V.tools.TOOLS[tool] && V.tools.TOOLS[tool].ink ? tool : lead;
    undone.length = 0;
    stroke = { id: e.pointerId, s, does, from: [x, y], ink: { id: uid('st'), pts: [], t: take ? take.ms() : null, take: take ? take.id : null } };
    if (with_) stroke.ink.tool = with_;               // none for the red pencil, as it always was
    if (with_ === 'cpen') Object.assign(stroke.ink, cad.pen());
    addPoint(e);
  }
  // What the tool in the hand does: draw, straight, smooth, erase, cut, dust or measure (js/tools.js).
  const doing = () => (tool === 'erase' ? 'erase' : V.tools.known(tool) ? V.tools.TOOLS[tool].does : 'draw');
  const inHand = () => (tool === 'pencil' ? 'red' : tool === 'erase' ? 'rubber' : tool === 'hand' ? '' : tool);
  const grainOf = (s) => (screenRect(s).body.w / s.win.w > 100 ? 1000 : 100);        // zoomed right in, a finer grain of inches
  function addPoint(e) {
    const [x, y] = at(e), r = screenRect(stroke.s), p = toInches(stroke.s, r, x, y);
    const fine = grainOf(stroke.s), near = (q) => [Math.round(q[0] * fine) / fine, Math.round(q[1] * fine) / fine].concat(q.slice(2));
    const next = [p[0], p[1], e.pointerType === 'pen' ? Math.round(e.pressure * 100) / 100 : 0.5], pts = stroke.ink.pts;
    if (stroke.does === 'straight' && pts.length) { if (!stroke.in && Math.hypot(x - stroke.from[0], y - stroke.from[1]) < 3) return; stroke.ink.pts = V.tools.straight(pts[0], next).map(near); } else pts.push(near(next));
    if (stroke.ink.pts.length >= 2 && !stroke.in) { stroke.in = true; stroke.s.strokes.push(stroke.ink); }
    draw();
  }
  function endStroke() {
    if (!stroke) return;
    const { s, ink, does } = stroke, r = screenRect(s), k = r.body.w / s.win.w, p0 = ink.pts[0];
    if (p0 && ink.pts.every((q) => Math.hypot(q[0] - p0[0], q[1] - p0[1]) * k < 5) && bench.tap(p0)) { dropStroke(); draw(); return; }      // a tap picks a line for the test
    if (ink.pts.length >= 2) {
      if (does === 'smooth') { const f = grainOf(s); ink.pts = V.tools.smooth(ink.pts).map((q) => [Math.round(q[0] * f) / f, Math.round(q[1] * f) / f, q[2]]); }
      jot(s, V.cad.diff(s.strokes.filter((x) => x !== ink), s.strokes));
      s.status = 'draft'; touch(s); panels();
      const hid = lensOver(s, p0, 0.95);
      if (hid && lensOver(s, ink.pts[ink.pts.length - 1], 0.95)) toast(`That line is on ${s.letter}, under the lens. Double tap the bubble with the hand to draw on ${hid.sheet.letter}.`);
    }
    stroke = null;
    draw();
  }
  function dropStroke() {
    if (stroke) stroke.s.strokes = stroke.s.strokes.filter((x) => x !== stroke.ink);
    stroke = null;
  }
  // Rubbing out: whole lines with the eraser, only what shows through the shield's openings, old ghosts with the brush.
  function rubOut(e, g) {
    const [x, y] = at(e), s = g.s, r = screenRect(s), p = toInches(s, r, x, y), per = s.win.w / r.body.w;
    if (g.kind === 'dust') { if (V.marks.dust(s, p, 26 * per)) { touch(s); draw(); } return; }
    if (lensOver(s, p, 0.85)) return;                  // what is under a lens cannot be seen, so it is not rubbed out
    if (g.kind === 'cut') {
      const m = shield.mask(s);
      if (!m) return;                              // taken off half way through
      const { list, cut } = V.tools.cut(s.strokes, p, 10 * per, m.through, m.step);
      const whole = m.through(p) ? list.filter((q) => V.cad.isItem(q) && V.cad.near(q, p) < 10 * per) : [];      // words go whole
      if (!cut && !whole.length) return;
      s.strokes = list.filter((q) => !whole.includes(q)); g.trail.push(p);
    } else {
      const away = (q) => (V.cad.isItem(q) ? V.cad.near(q, p) : V.tools.distance(p, q.pts));
      let hits = s.strokes.filter((q) => away(q) < 10 * per);
      if (hits.some((q) => q.tool !== 'hatch')) hits = hits.filter((q) => q.tool !== 'hatch');      // a line on a hatch goes first
      if (!hits.length) return;
      g.gone.push(...hits);
      s.strokes = s.strokes.filter((q) => !hits.includes(q));
    }
    touch(s); draw(); panels();
  }
  // The end of a gesture that changes a sheet. drop: a second finger came down, so a mark just begun goes again.
  function endGesture(drop) {
    const g = gesture;
    if (!g) return;
    if (g.kind === 'back') layers.up(drop);
    if (g.kind === 'dry' && bench.dragging()) bench.up();
    if (g.before) jot(g.s, V.cad.diff(g.before, g.s.strokes));
    const gone = g.kind === 'cut' && g.trail.length ? [{ pts: g.trail }] : (g.gone || []).filter((q) => !V.cad.isItem(q));
    if (gone.length) { V.marks.worn(g.s, { erased: gone }); touch(g.s); draw(); }      // rubbing out leaves a ghost
    if (g.through && !g.trail.length) shield.missed();
  }

  function startPinch() {
    if (cad) cad.cancel();
    if (shield) shield.up();
    if (ins) ins.settle();
    if (gesture && gesture.kind === 'sheet' && gesture.moved) touch(gesture.s);
    endGesture(true);
    const [a, b] = [...pointers.values()];
    dropStroke();
    const s = inside && inUse();
    if (s) { gesture = { kind: 'inside', pinch: true, s, from: windowsOf(s), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; return; }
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
    if (cad.busy() && e.pointerType === 'touch' && penSeen) return;
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    const h = hit(x, y);
    if (e.pointerType === 'touch') {
      pointers.set(e.pointerId, [x, y]);
      if (pointers.size === 2) { startPinch(); return; }
    }
    if (e.pointerType === 'pen') { endGesture(true); gesture = null; }
    if (layers.raised()) {                          // a lifted layer can be dragged up or down; beside them the table slides
      const held = h && h.layer && layers.dragStart(h.sheet.id);
      gesture = { kind: held ? 'layer' : 'pan', id: e.pointerId, from: [x, y], v: Object.assign({}, state.view), h, moved: false };
      return;
    }
    const test = h && !h.bar && !layers.any() && bench.current();
    if (test && O.stack(shownSheets(), h.sheet).includes(test) && bench.down(toInches(h.sheet, h.rect, x, y))) { gesture = { kind: 'dry', id: e.pointerId, s: h.sheet }; return; }
    if (!layers.any() && shield.down(e, x, y)) { gesture = null; return; }      // the plate or its handles (js/shield.js)
    const draws = e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0) || (e.pointerType === 'touch' && prefs.fingerDraw && !penSeen);
    let on = h;
    if (on && !on.bar && on.sheet.rect.set && draws && tool !== 'hand' && tool !== 'erase' && !inside && !e.shiftKey && !on.sheet.partial && prints) {
      prints.trace(on.sheet);                       // a print is solid: the line goes on trace over this page
      on = hit(x, y);
      if (!on || on.sheet.rect.set) return;
      Object.assign(h, on);
    }
    if (cad.picking() && !inside && !(e.shiftKey && e.pointerType === 'mouse')) {      // select, text, dimension, hatch (js/cadui.js)
      if (ins) ins.unpick();
      if (cad.down(e, x, y, h, draws)) { gesture = null; return; }
    } else if (ins && !(h && layers.backUp(h.sheet)) && ins.down(e, [x, y], h)) return;      // a picture being moved or picked (js/insert.js)
    if (h && h.bar && h.sheet.rect.lock) return;   // locked: it does not move
    if (h && h.bar) { gesture = { kind: 'sheet', id: e.pointerId, s: h.sheet, from: [x, y], rect: Object.assign({}, h.sheet.rect), control: h.control, moved: false }; return; }
    if (h && isDrawing(h.sheet) && !h.sheet.partial && (inside === h.sheet.id || (e.shiftKey && e.pointerType === 'mouse'))) {
      if (!loaded(O.stack(shownSheets(), h.sheet))) return;
      if (state.active !== h.sheet.id) { state.active = h.sheet.id; panels(); }
      gesture = { kind: 'inside', id: e.pointerId, s: h.sheet, from: windowsOf(h.sheet), at: [x, y], moved: false };
      return;
    }
    if (h && draws && tool !== 'hand' && (!cad.picking() || layers.backUp(h.sheet)) && isDrawing(h.sheet) && viewRev === null && !h.sheet.partial) { startStroke(e, h); return; }
    gesture = { kind: 'pan', id: e.pointerId, from: [x, y], v: Object.assign({}, state.view), h, moved: false };
  });
  board.addEventListener('pointermove', (e) => {
    const [x, y] = at(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y]);
    chest.follow(e, true);
    if (shield.move(e, x, y)) return;
    if (cad.move(e, x, y)) return;
    if (ins && ins.move(e, [x, y])) return;
    if (stroke && e.pointerId === stroke.id) { (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(addPoint); return; }
    const g = gesture;
    if (!g) return;
    if (g.kind === 'inside') {
      const r = screenRect(g.s), win = g.from.get(g.s);
      if (g.pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1) / g.d;
        const p = [win.u0 + (g.c[0] - r.body.x) * win.w / r.body.w, win.v0 + (g.c[1] - r.body.y) * win.w / r.body.w], per = win.w / k / r.body.w;
        moveInside(g.from, (c[0] - g.c[0]) * per, (c[1] - g.c[1]) * per, k, p);
        g.moved = true;
      } else if (g.id === e.pointerId) {
        if (Math.hypot(x - g.at[0], y - g.at[1]) > 3) g.moved = true;
        if (g.moved) moveInside(g.from, (x - g.at[0]) * win.w / r.body.w, (y - g.at[1]) * win.w / r.body.w);
      }
      return;
    }
    if (g.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = zoomLimit(g.v.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d);
      state.view = { z, x: g.v.x + g.c[0] / g.v.z - c[0] / z, y: g.v.y + g.c[1] / g.v.z - c[1] / z };
      draw();
    } else if (g.id === e.pointerId) {
      if (g.kind === 'erase' || g.kind === 'cut' || g.kind === 'dust') { rubOut(e, g); return; }
      if (g.kind === 'back') { layers.move(x, y); return; }
      if (g.kind === 'dry') { bench.move(toInches(g.s, screenRect(g.s), x, y)); return; }
      if (g.kind === 'measure') { measured.b = V.tools.straight(measured.a, toInches(g.s, screenRect(g.s), x, y))[1]; draw(); return; }
      if (Math.hypot(x - g.from[0], y - g.from[1]) > 6) g.moved = true;
      if (!g.moved) return;
      if (g.kind === 'layer') { layers.drag(y - g.from[1]); return; }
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
    chest.follow(e, true);
    if (stroke && e.pointerId === stroke.id) { endStroke(); return; }
    if (shield.up(e)) return;
    if (cad.up(e, ...at(e))) return;
    if (ins && ins.lift(e)) return;
    const g = gesture;
    if (!g) return;
    if (g.kind === 'inside') {
      if (g.pinch ? pointers.size >= 2 : g.id !== e.pointerId) return;
      gesture = null;
      if (g.moved) { if (g.from.strokes) lensCarry(g.from); [...g.from.keys()].forEach((q) => { cache.delete(q.id); touch(q); }); panels(); }
      draw();
      return;
    }
    if (g.kind === 'pinch') { if (pointers.size < 2) { gesture = null; save(); } return; }
    if (g.id !== e.pointerId) return;
    endGesture();
    gesture = null;
    if (['erase', 'cut', 'dust', 'back', 'dry', 'measure'].includes(g.kind)) return;
    if (g.kind === 'layer') { const got = layers.drop(g.moved && e.type === 'pointerup'); if (got) reorderLayers(got); if (g.moved) return; }
    if (g.kind === 'sheet' && g.moved) { raise(g.s); O.stack(shownSheets(), g.s).forEach((q) => { if (isDrawing(q) && !q.rect.test) V.marks.worn(q, { moved: 1 }); touch(q); }); draw(); return; }
    if (!g.moved && e.type === 'pointerup' && layers.raised()) {      // a tap on a lifted layer takes it up; the stack lies down again
      if (g.h) { const loose = layers.loose(); state.active = drawingOf(g.h.sheet).id; if (loose) { raise(inUse()); fit([inUse()]); } panels(); }
      layers.flat();
      return;
    }
    if (!g.moved && e.type === 'pointerup' && !g.h && !max) {         // a tap on the table picks up what lies there
      const b = [state.view.x + g.from[0] / state.view.z, state.view.y + g.from[1] / state.view.z], got = state.view.z >= 0.09 && V.table.touch(table, b, 14 / state.view.z);
      if (got === 'chest') chest.show(true); else if (got) { pick(got); if (got !== 'shield' && (tool !== 'pencil' || got === 'red')) toast(`${V.tools.TOOLS[got].name}. ${V.tools.TOOLS[got].say}.`); }
      if (got) return;
    }
    if (!g.moved && g.h && !g.h.bar && e.type === 'pointerup' && isDrawing(g.h.sheet) && bench.current() && O.stack(shownSheets(), g.h.sheet).includes(bench.current()) && bench.tap(toInches(g.h.sheet, g.h.rect, g.from[0], g.from[1]))) return;
    if (!g.moved && e.type === 'pointerup' && g.h && !g.h.bar && cad.picking() && !inside && viewRev === null && isDrawing(g.h.sheet) && !g.h.sheet.partial && !layers.backUp(g.h.sheet)) { cad.tap(g.h.sheet, g.from[0], g.from[1]); save(); return; }      // a finger's tap, for the CAD tool
    if (g.kind === 'sheet' && g.control) { if (e.type === 'pointerup') fold(g.s); return; }
    const s = g.kind === 'sheet' ? g.s : g.h && g.h.sheet;
    if (!g.moved && s && e.type === 'pointerup') {          // a tap chooses a sheet; a second tap fills the screen with it
      const again = lastTap.id === s.id && performance.now() - lastTap.t < 400;
      lastTap = { t: performance.now(), id: s.id };
      state.active = s.id;
      raise(s);
      if (again && s.rect.folded) fold(s);
      panels();
      const into = again && g.h && !g.h.bar && s.win && lensAt(s, toInches(s, screenRect(s), g.from[0], g.from[1]), V.lens.FULL);
      if (into) { lastTap = { t: 0, id: null }; openSheet(into.sheet.id); } else if (again) fit([s]);
    }
    draw();
    save();
  }
  board.addEventListener('pointerup', lift);
  board.addEventListener('pointercancel', lift);
  board.addEventListener('pointerleave', () => chest.drop());
  board.addEventListener('contextmenu', (e) => e.preventDefault());
  let wheelTimer = 0;
  board.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [x, y] = at(e), by = e.deltaY || e.deltaX, h = hit(x, y), s = h && !h.bar && isDrawing(h.sheet) && !h.sheet.partial && h.sheet;
    if (s && (inside === s.id || e.shiftKey) && loaded(O.stack(shownSheets(), s))) {       // zoom the drawing in its frame
      moveInside(windowsOf(s), 0, 0, Math.exp(-by * (e.ctrlKey ? 0.01 : 0.0015)), toInches(s, h.rect, x, y));
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { together(s).forEach((q) => { cache.delete(q.id); touch(q); }); panels(); }, 250);
      return;
    }
    zoomAt(x, y, state.view.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  }, { passive: false });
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
    s.rect = Object.assign(V.mergeFlags(s.rect, full.rect), V.pics.mergeRect(s.rect, full.rect), V.marks.mergeRect(s.rect, full.rect));   // archived elsewhere since we last looked; pictures from both sides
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
      const takes = [...new Set((s.purge || []).concat(((full && full.takes) || []).map((k) => k.id), V.pictureFiles(full && full.rect)))];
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
      if (ins) await ins.sync(s, cloud);             // pictures: uploads, and bucket files of removed ones (before the row goes)
      if (prints) await prints.sync(s, cloud);       // the pages of a print set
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
      Object.assign(saver, { error: '', saved: Date.now(), since: waiting() ? saver.since : 0 });
    } catch (e) { saver.error = e.message; fail(e); }
    status();
    btn.disabled = refreshing = false;
    draw();
    return said;
  }
  async function sync(entries) {
    const ids = new Set(entries.map((e) => e.id));
    state.entries.forEach((e) => { if (ids.has(e.id) && e.author !== 'seed') e.dirty = true; });
    changed();
    if (!cloud.signedIn()) return;
    if (!saver.since) saver.since = Date.now();
    await autosave();
    save();
  }

  // ---------- the AI ----------------------------------------------------------
  const ASK = 'We are inventing something together. Below is my drawing board as JSON: lettered sheets (each with what I said it is, what I said or typed, and my strokes read as lines, circles and boxes in inches) and the 3-D model so far. Units are inches: x is width, y is depth (front to back), z is up. A sheet with "lies_on" is trace paper laid over that sheet, at the same scale with the same origin. A sheet may have "annotations": words with arrows, dimensions and hatched materials I put on it; they say what I mean, and a dimension is the size to build. Reply with JSON only, so I can paste it back: {"reply": "what you built, what you left as a sketch and any question you have, naming sheets by letter", "operations": [ ... ]}. Add a part with {"op":"add","id","shape","name","color", ...}: shape "box" {"center":[x,y,z],"size":[x,y,z],"turn":[degrees about x,y,z]}; "rod" {"from":[x,y,z],"to":[x,y,z],"d"}; "disc" or "ring" {"center","axis":"x"|"y"|"z","d","t"}; "cone" {"center" of its base,"d","h","sides"}; "ball" {"center","d"}. Colours: wood, darkwood, metal, black, red, green, blue, yellow, white, glass. Also {"op":"modify","id","set":{}} and {"op":"delete","id"}. New ids must be unused. Every part touches the ground or another part. On each operation add "sheet": the letter and "strokes": the "stroke" ids it came from. If a sheet is not defined or a stroke is unclear, ask in the reply instead of guessing.';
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
    const want = N.ask(said.text);
    if (want) { showStack(want); return; }
    const d = V.readDefinition(said.text);
    let s = (d && d.letter && shownSheets().find((q) => sameNumber(q.letter, d.letter))) || active();
    if (!s || s.kind === 'view' || s.partial) s = takeSheet;
    if (!s || V.sheetHidden(s)) return;
    s.speech.push(said);
    if (d && d.letter && !sameNumber(s.letter, d.letter)) toast(`There is no sheet ${d.letter} yet.`);
    if (d && (!d.letter || sameNumber(d.letter, s.letter))) { define(s, d.kind, `said: “${d.words}”`); toast(`Sheet ${s.letter}: ${kindName(s)}.`); }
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
    for (const id of ['#note', '#define', '#grid', '#paper', '#flipSheet', '#testRain', '#testSag']) $(id).disabled = !drawing || !!s.rect.set;
    if (drawing) $('#paper').value = V.look.paperOf(s);
    $('#liftSheets').disabled = !canLift();
    const label = $('#rename'), num = $('#number');
    label.disabled = !s || !!s.partial;
    if (document.activeElement !== label) label.value = !s ? '' : s.kind === 'view' || s.rect.named ? s.name : '';
    num.disabled = !s || !s.letter || !!s.partial;
    if (document.activeElement !== num) num.value = (s && s.letter) || '';
    $('#liveCopy').disabled = !drawing || !!s.rect.set;
    $('#scaledNote').textContent = drawing && s.rect.scaled && s.rect.scaled !== 100 ? `Rescaled to ${s.rect.scaled}% of how it was drawn.` : '';
    $('#underlay').disabled = !drawing || !canUnder(s);
    $('#underlay').checked = !!s && !!s.rect.model;
    renderCut(s);
    $('#redProps').checked = !!prefs.markProposed;
    $('#record').disabled = !drawing && !V.voice.current();
    $('#define').value = !drawing || (s.kind === 'sheet' && !s.rect.type) ? '' : isTrack(s) ? 'track' : s.rect.type || s.kind;
    $('#defHow').textContent = drawing && s.def ? `Defined: ${s.def.how}` : '';
    const grid = $('#grid'), step = drawing ? O.stack(shownSheets(), s).find(isDrawing).rect.grid || '' : '', listed = [...grid.options].some((q) => q.value === String(step));
    grid.options[grid.options.length - 1].textContent = listed ? 'Custom…' : `Custom: ${V.formatLength(step)}`;
    if (grid.dataset.sheet !== (s ? s.id : '') || document.activeElement !== grid) grid.value = listed ? String(step) : 'custom';
    if (grid.dataset.sheet !== (s ? s.id : '')) $('#gridCustom').hidden = true;
    grid.dataset.sheet = s ? s.id : '';
    const on = !!V.voice.current();
    $('#record').textContent = on ? '■ Stop recording' : '🎙 Record';
    $('#talk').innerHTML = on ? '■<small>Stop</small>' : '🎙<small>Talk</small>';
    $('#talk').setAttribute('aria-pressed', String(on));
    $('#heard').replaceChildren(...((s && s.speech) || []).map((w) => el('li', null, w.text)));
    $('#takes').replaceChildren(...((s && s.takes) || []).map((k, i) => button(`▶ Recording ${i + 1} (${Math.round(k.ms / 1000)} s)`, () => play(k.id))));
    B.list($('#sheetList'), papers(), state.active, (s) => title(s) + O.note(shownSheets(), s), sheetActions,
      (sorted) => N.tree(sorted, (s) => O.base(shownSheets(), s), (s) => (s.rect.lenses || []).map((l) => sheetById(l.on)).find((h) => h && sorted.includes(h))));
    renderStacks();
    renderOverlay();
    $('#sheetCount').textContent = ` (${papers().length})`;
    $('#archiveSheet').disabled = $('#deleteSheet').disabled = !s;
    const away = state.sheets.filter((q) => V.sheetArchived(q) && !q.rect.test);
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
    if (chest) chest.refresh();
    $('#back').hidden = viewRev === null;
    $('#undoModel').disabled = !rev;
    const redo = $('#redoStroke');
    if (redo) redo.disabled = !undone.length;
  }

  // ---------- undo and redo: lines, CAD edits and shading ------------------------
  // undone: what Undo took back, newest last. Anything new starts afresh, so it is cleared then, as in most drawing programs.
  function jot(s, changes) {
    if (!changes.length) return;
    undone.length = 0;
    past.push({ sheet: s.id, changes });
    if (past.length > 300) past.shift();
  }
  // The inches under these sheets' lines changed, so what is remembered of them no longer fits.
  function forgetUndo(list) {
    for (let i = past.length - 1; i >= 0; i--) if (list.some((q) => q.id === past[i].sheet)) past.splice(i, 1);
    undone.length = 0;
  }
  function put(s, strokes) {
    s.strokes = strokes;
    edits.set(s.id, (edits.get(s.id) || 0) + 1);
    touch(s); draw(); panels();
  }
  // A change made by a CAD tool (js/cadui.js). before: the lines as they were, when they have been previewed.
  function commit(s, strokes, before) {
    const was = before || s.strokes || [], changes = V.cad.diff(was, strokes);
    s.strokes = strokes;
    if (!changes.length) { draw(); return; }
    if (!was.length) s.made_at = V.revision(state.entries);
    jot(s, changes);
    s.status = 'draft';
    put(s, strokes);
  }
  function preview(s, strokes) { s.strokes = strokes; edits.set(s.id, (edits.get(s.id) || 0) + 1); draw(); }
  function undoStroke() {
    const on = inUse();
    if (on && layers.backUp(on)) { const b = V.marks.back(on); if (b.length) undone.push({ sheet: on.id, back: b[b.length - 1] }); layers.undo(on); panels(); return; }
    if (ins && ins.undoRemove()) return;
    const s = inUse();
    if (!s || s.partial) return;
    const strokes = s.strokes || [];
    for (let i = past.length - 1; i >= 0; i--) {
      if (past[i].sheet !== s.id) continue;
      const [e] = past.splice(i, 1), next = V.cad.step(strokes, e.changes, true);
      if (next.length === strokes.length && next.every((q, n) => q === strokes[n])) continue;      // changed elsewhere since: the one before
      undone.push(e); put(s, next); return;
    }
    if (strokes.length) { const next = strokes.slice(0, -1); undone.push({ sheet: s.id, changes: V.cad.diff(next, strokes) }); put(s, next); }      // drawn before this visit: the last line
  }
  function redoLast() {
    const e = undone.pop();
    if (!e) { toast('Nothing to redo.'); return; }
    const s = sheetById(e.sheet);
    if (!s || s.partial) { toast('That sheet is no longer here, so there is nothing to put back.'); panels(); return; }
    if (e.changes) { past.push(e); put(s, V.cad.step(s.strokes || [], e.changes, false)); return; }
    s.rect = Object.assign({}, s.rect, { back: V.marks.back(s).concat([e.back]) });
    touch(s); draw(); panels();
  }
  // ---------- controls ---------------------------------------------------------
  function setTool(t) {
    tool = t;
    if (t === 'pencil') lead = ''; else if (V.tools.known(t) && V.tools.TOOLS[t].ink) lead = t;      // what the triangle and the curve draw with
    for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
    chest.refresh();
    if (cad) cad.toolChanged();
    draw();
  }
  // What a keyboard shortcut does (js/keys.js names them).
  function command(id) {
    const [kind, what] = id.split(':');
    if (kind === 'tool') { if (what === 'pencil' || what === 'hand' || what === 'erase') setTool(what); else pick(what); return; }
    if (kind === 'own') { const mine = V.tools.own(prefs.mine)[what - 1]; if (mine) pick(mine); return; }
    if (max && ['next', 'prev', 'panel', 'newsheet', 'settings', 'fold'].includes(what)) { toast('Leave full screen first.'); return; }
    const s = inUse(), zoom = (by) => { const b = size(); zoomAt(b.w / 2, b.h / 2, state.view.z * by); };
    const go = (n) => { const list = B.byName(papers()), i = list.findIndex((q) => q.id === state.active), to = list[(Math.max(i, 0) + n + list.length) % list.length]; if (to) sheetActions.go(to); };
    const act = {
      talk: () => record().catch(fail), undo: undoStroke, redo: redoLast, fit: fitAll, zoomin: () => zoom(1.25), zoomout: () => zoom(0.8),
      full: () => (max ? unmax() : maximize(active())), next: () => go(1), prev: () => go(-1), panel: () => $('#panelToggle').click(),
      newsheet: () => $('#addSheet').click(), chest: () => chest.show(!chest.isOpen()), insert: () => { chest.show(false); $('#insertOpen').click(); },
      settings: () => $('#gear').click(), keys: () => { $('#drawer').hidden = true; chest.show(false); keys.show(true); },
      help: () => { help.set(!help.on()); $('#tutorial').checked = help.on(); },
      fold: () => { if (s) fold(s); }, see: () => { if (s) sheetActions.see(s); }, lift: () => { if (canLift()) liftSheets(); },
      flip: () => { if (s && canFlip(s)) flipSheet(); }, rain: () => addTest('rain'), sag: () => addTest('sag'),
    }[what];
    if (act) act();
  }
  // The key for each button on the bar, where it can be read.
  function titles() {
    for (const [q, id, says] of [['[data-tool="pencil"]', 'tool:pencil', 'Pencil'], ['[data-tool="hand"]', 'tool:hand', 'Move'], ['[data-tool="erase"]', 'tool:erase', 'Erase'], ['#talk', 'do:talk', 'Record while you draw'],
      ['#undoStroke', 'do:undo', 'Undo the last change'], ['#redoStroke', 'do:redo', 'Put back what Undo took back'], ['#fit', 'do:fit', 'Show every sheet. Again: the whole table'], ['#chestOpen', 'do:chest', 'The toolchest: every tool, Insert and Redo']]) {
      const k = keys.label(id);
      $(q).title = k ? `${says} (${k})` : says;
    }
    chest.refresh();
  }
  // A tool from the table, the toolchest or my own buttons. Picked again, it goes back and the red pencil comes up.
  function pick(id) {
    if (V.tools.TOOLS[id].does === 'shield') { shield.toggle(); return; }      // not held: laid on the sheet
    const t = V.tools.TOOLS[id], to = t.does === 'pencil' ? 'pencil' : t.does === 'erase' ? 'erase' : id;
    setTool(to === tool ? 'pencil' : to);
  }
  // ---------- stacks by number -------------------------------------------------
  const numbered = () => papers().filter((s) => s.letter && isDrawing(s));
  // Stands up every sheet under a number ('all': every sheet), each with whatever is laid over it.
  function showStack(key) {
    let members = key === 'all' ? numbered() : numbered().filter((s) => N.inStack(key, s.letter));
    for (let more = members; more.length;) {          // and the details linked to bubbles on them, whatever their numbers
      more = numbered().filter((d) => !members.includes(d) && (d.rect.lenses || []).some((l) => members.some((m) => m.id === l.on)));
      members = members.concat(more);
    }
    if (!members.length) { toast(`No sheet is numbered under ${key}.`); return; }
    let list = [];
    for (const s of N.order(members)) for (const q of O.stack(shownSheets(), s)) if (!q.rect.test && isDrawing(q) && !list.includes(q)) list.push(q);
    if (list.some((q) => Number.isFinite(q.rect.tier))) list = N.order(list);      // as they were last dragged
    if (!loaded(list)) return;
    if (max) unmax();
    settleInput(); inside = null; measured = null;
    state.active = list[list.length - 1].id;
    fit([list[0]]);
    layers.show(list.map((s) => s.id), key);
    panels(); draw();
  }
  function renderStacks() {
    const all = numbered(), offer = N.stacks(all.map((s) => s.letter)).concat(all.length > 1 ? [{ key: 'all', count: all.length }] : []);
    const list = $('#stackList'), key = JSON.stringify(offer);
    $('#stackBox').hidden = !offer.length;
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren(...offer.map((o) => button(o.key === 'all' ? `All sheets · ${o.count}` : `${o.key} stack · ${o.count}`, () => showStack(o.key), { 'data-stack': o.key })));
  }
  // A sheet was dragged up or down in a stack. A number stack remembers the order (rect.tier); a laid one changes it.
  function reorderLayers({ ids, loose }) {
    if (!loose) O.reorder(shownSheets(), ids).forEach((q) => { cache.delete(q.id); touch(q); });
    else {
      const all = N.order(numbered()), mine = ids.filter((id) => all.some((s) => s.id === id)), slots = mine.map((id) => all.findIndex((s) => s.id === id)).sort((a, b) => a - b);
      const next = all.slice();
      mine.forEach((id, i) => { next[slots[i]] = sheetById(id); });
      next.forEach((s, i) => { if (s.rect.tier !== i) { s.rect = Object.assign({}, s.rect, { tier: i }); touch(s); } });
    }
    panels(); draw();
  }
  function sortStack() {
    const now = layers.loose();
    if (!now) return;
    for (const s of numbered()) if (Number.isFinite(s.rect.tier)) { s.rect = Object.assign({}, s.rect, { tier: null }); touch(s); }
    layers.reset(); showStack(now.name);
  }
  function renumber(text) {
    const s = active();
    if (!s || !s.letter || s.partial) return;
    const no = N.clean(text);
    if (!no) toast('A number is letters then figures, like A1 or A1.1.');
    else if (state.sheets.some((q) => q !== s && !V.sheetDeleted(q) && sameNumber(q.letter, no))) toast(`${no} is already used. Pick another number.`);
    else { s.letter = no; s.rect = Object.assign({}, s.rect, { tier: null }); cache.delete(s.id); touch(s); }      // back in its place by number
    $('#number').value = s.letter;
    panels(); draw();
  }
  // ---------- cuts, sections and view depth (rect.cut, worked out in js/derive.js) ----------
  const canCut = (s) => !!s && !s.partial && (s.kind === 'view' || canUnder(s));
  const AXIS_OF = { top: 2, view: 2, front: 1, side: 0 };
  const extent = (kind) => { const b = V.bounds(current().model.parts), i = AXIS_OF[kind]; return b ? [Math.floor(b.min[i]), Math.ceil(b.max[i])] : [0, 120]; };
  function setCut(s, to) {
    if (!canCut(s)) return;
    const cut = Object.assign({}, s.rect.cut, to);
    for (const k of Object.keys(cut)) if (cut[k] === null || cut[k] === undefined || cut[k] === false) delete cut[k];
    s.rect = Object.assign({}, s.rect, { cut });
    if (s.kind !== 'view' && !s.rect.model && V.cutOf(s)) showUnder(s, true);      // there is nothing to cut until the model shows
    cache.delete(s.id); stills.delete(s.id); touch(s); panels(); draw();
  }
  // North and south are fronts, east and west are sides. The cut stays only while it runs the same way.
  function setLooking(s, way) {
    if (!s || !V.lookingOf(s) || !loaded(O.stack(shownSheets(), s))) return;
    const kind = way === 'north' || way === 'south' ? 'front' : 'side', turned = kind !== s.kind, had = s.rect.cut || {};
    const cut = { flip: way === 'south' || way === 'east' };
    if (had.depth) cut.depth = had.depth;
    if (had.pos !== undefined) cut.pos = turned ? Math.round((extent(kind)[0] + extent(kind)[1]) / 2) : had.pos;
    s.kind = kind;
    if (!s.rect.named) s.name = kindName(s);
    if (!V.marks.any(s) && !(s.strokes || []).length) { s.rect = Object.assign({}, s.rect, { hand: false, cut }); s.win = V.defaultWindow(current().model, s); }
    setCut(s, cut);
  }
  // A new sheet that already shows a cut: a plan at 4 ft, or a section through the middle looking north.
  function newCut(what) {
    if (!current().model.parts.length) { toast('Nothing is built yet, so there is nothing to cut.'); return null; }
    const s = addSheet(), plan = what === 'plan', kind = plan ? 'top' : 'front', [lo, hi] = extent(kind);
    Object.assign(s, { kind, name: plan ? 'Plan' : 'Section' });
    Object.assign(s.rect, { type: plan ? '' : 'section', model: true, cut: { pos: plan ? Math.min(48, hi) : Math.round((lo + hi) / 2) } });
    s.win = V.defaultWindow(current().model, s);
    cache.delete(s.id); touch(s); fit([s]); panels(); draw();
    toast(`${s.letter} is a ${plan ? 'plan cut' : 'section'}. Move the cut in the Sheet panel, then draw over it.`);
    return s;
  }
  function renderCut(s) {
    const box = $('#cutBox');
    box.hidden = !canCut(s);
    if (box.hidden) return;
    const look = V.lookingOf(s), cut = s.rect.cut || {}, height = !look;
    $('#lookRow').hidden = !look;
    if (look) $('#look').value = look;
    $('#cutLabel').textContent = height ? 'Cut height above ground' : `Section: cut at, ${s.kind === 'front' ? 'north' : 'east'} of the middle (− is ${s.kind === 'front' ? 'south' : 'west'})`;
    const at = $('#cutAt'), deep = $('#cutDepth'), slide = $('#cutSlide'), [lo, hi] = extent(s.kind);
    if (document.activeElement !== at) at.value = Number.isFinite(cut.pos) ? V.formatLength(cut.pos) : '';
    if (document.activeElement !== deep) deep.value = cut.depth ? V.formatLength(cut.depth) : '';
    at.placeholder = height ? 'no cut, e.g. 4\'' : 'no cut (elevation)';
    slide.min = height ? Math.max(0, lo) : lo; slide.max = hi;
    if (document.activeElement !== slide) slide.value = Number.isFinite(cut.pos) ? cut.pos : height ? hi : lo;
    $('#cutOff').disabled = !Number.isFinite(cut.pos);
    $('#depthRow').hidden = s.kind === 'view';
  }
  function typedCut(key, text) {
    const n = text.trim() ? V.parseLength(text) : null;
    if (text.trim() && n === null) toast('Type a length like 4\' or 4\'-6" or 54". A bare number is feet.');
    else setCut(active(), { [key]: key === 'depth' && !(n > 0) ? null : n });
    renderCut(active());
  }

  // A second sheet that shows this one as it is drawn, to lay under others while you go on working on this one.
  function liveCopy() {
    const s = active();
    if (!s || !isDrawing(s) || !loaded([s])) return;
    const src = origin(s) || s, letter = nextLetter(), [x, y] = B.freeSpot(shownSheets()), c = newSheet('sheet', x, y, sheetId(letter), letter);
    Object.assign(c.rect, B.dims(src), { ref: src.id, type: src.rect.type || '', cut: Object.assign({}, src.rect.cut), z: B.nextZ(shownSheets()), named: true, hand: true });
    Object.assign(c, { kind: src.kind, win: Object.assign({}, src.win), name: `live copy of ${src.letter}` });
    state.sheets.push(c);
    state.active = c.id;
    fit([c]); touch(c); panels(); draw();
    toast(`${letter} shows ${src.letter} as you draw it. Lay another sheet over ${letter} to use it as an underlay.`);
  }
  // A new sheet the size and window of the one in use, to hold a picture under it. Null when there is nothing to go under.
  function underSheet(name) {
    const top = active();
    if (!top || !isDrawing(top)) { toast('Choose the drawing to put it under.'); return null; }
    if (!loaded(O.stack(shownSheets(), top))) return null;
    const letter = nextLetter(), s = newSheet('sheet', top.rect.x, top.rect.y, sheetId(letter), letter);
    Object.assign(s.rect, B.dims(top), { named: true, hand: true, z: 0 });
    Object.assign(s, { name: String(name || 'underlay').slice(0, 40), win: Object.assign({}, top.win) });
    state.sheets.push(s);
    return s;
  }
  function layUnder(base) {
    const top = active(), bottom = O.base(shownSheets(), top) || top;      // the whole stack goes on top of the picture
    O.lay(shownSheets(), bottom, base).forEach((q) => { cache.delete(q.id); touch(q); });
    state.active = top.id;
    raise(top); fit([top]); panels(); draw();
    toast(`${base.letter} is the underlay. Draw on ${top.letter} to trace it.`);
  }
  // Rescale: the measured length is typed as what it should be, and every inch on the sheet follows.
  let rescaling = null;                           // { id, length, more: ids of the same elevation }
  function askScale() {
    const s = inUse(), m = measured;
    if (!m || !s || s.id !== m.id) return;
    const stack = O.stack(shownSheets(), s), more = numbered().filter((q) => !stack.includes(q) && N.level(q.letter) === N.level(s.letter));
    rescaling = { id: s.id, length: Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]), more: more.map((q) => q.id) };
    $('#scaleNow').textContent = V.formatLength(rescaling.length);
    $('#scaleMoreRow').hidden = !more.length;
    $('#scaleMoreName').textContent = `Also ${more.map((q) => q.letter).join(', ')}`;
    $('#scaleMore').checked = true;
    $('#scaleTo').value = '';
    $('#scaleBar').hidden = false;
    $('#scaleTo').focus();
  }
  function closeScale() { rescaling = null; $('#scaleBar').hidden = true; }
  function applyScale(e) {
    e.preventDefault();
    const s = rescaling && sheetById(rescaling.id), to = V.pics.inches($('#scaleTo').value);
    if (!s) { closeScale(); return; }
    if (!to) { toast('Type a length like 30, 2\'-6" or 6 1/2".'); return; }
    const f = to / rescaling.length;
    if (!(f > 0.001 && f < 1000)) { toast('That is too far from what was measured.'); return; }
    const list = [], take = (q) => { for (const x of O.stack(shownSheets(), q)) if (isDrawing(x) && !list.includes(x)) list.push(x); };
    take(s);
    if ($('#scaleMore').checked) rescaling.more.map(sheetById).filter(Boolean).forEach(take);
    for (const q of numbered()) if (q.rect.ref && list.some((x) => x.id === q.rect.ref) && !list.includes(q)) take(q);      // live copies of them too
    for (let more = true; more;) {                   // a detail drawn in place is in the same inches as its section
      const had = list.length;
      for (const d of papers()) for (const l of d.rect.lenses || []) { const host = !l.fit && sheetById(l.on); if (host && list.includes(host) !== list.includes(d)) take(list.includes(host) ? d : host); }
      more = list.length > had;
    }
    if (!loaded(list)) return;
    const built = list.some((q) => (q.strokes || []).some((k) => k.built));
    forgetUndo(list);
    for (const q of list) { V.marks.rescale(q, f); q.rect.hand = true; q.status = 'draft'; cache.delete(q.id); touch(q); }
    const on = (l) => list.some((q) => q.id === l.on);
    for (const d of papers()) if ((d.rect.lenses || []).some(on)) { d.rect = Object.assign({}, d.rect, { lenses: d.rect.lenses.map((l) => (on(l) ? V.lens.map(l, (p) => [p[0] * f, p[1] * f], f) : l)) }); touch(d); }
    if (measured) measured = { id: measured.id, a: [measured.a[0] * f, measured.a[1] * f], b: [measured.b[0] * f, measured.b[1] * f] };
    closeScale();
    panels(); draw();
    toast(`Rescaled to ${Math.round(f * 1000) / 10}%: ${list.filter((q) => !q.rect.test).map((q) => q.letter).join(', ')}.${built ? ' Parts already built in 3-D keep their size.' : ''}`);
  }
  const canLift = () => { const s = inUse(); return !!s && O.stack(shownSheets(), s).length > 1; };
  function setPaper(type) {
    const s = inUse();
    if (!s || !canFlip(s)) return;
    s.rect = Object.assign({}, s.rect, { paper: type });
    touch(s); panels(); draw();
  }
  function flipSheet() {
    const s = inUse();
    if (!s) return;
    settleInput(); inside = null;
    if (s.rect.folded) fold(s);
    layers.flip(s);
    if (s.id !== state.active) state.active = s.id;
  }
  function liftSheets() { const s = inUse(); if (s) { settleInput(); inside = null; if (s.rect.folded) fold(s); layers.lift(s); } }
  // A test laid over the drawing in use. One at a time: another kind takes its place.
  function addTest(kind) {
    const s = inUse();
    if (!s || !canFlip(s)) { toast('Choose a drawing first, then lay a test over it.'); return null; }
    if (!loaded(O.stack(shownSheets(), s))) return null;
    settleInput(); layers.reset(); inside = null;
    if (s.rect.folded) fold(s);
    let t = O.stack(shownSheets(), s).find((q) => q.rect.test);
    bench.stop();
    if (!t) {
      t = newSheet('sketch', s.rect.x, s.rect.y, `${prefs.invention}-${uid('test')}`);
      t.win = Object.assign({}, s.win);
      state.sheets.push(t);
      O.lay(shownSheets().concat(t).filter((q, i, all) => all.indexOf(q) === i), t, s);
    }
    t.name = bench.NAMES[kind];
    t.rect = Object.assign({}, t.rect, { named: true, test: bench.FRESH[kind]() });
    cache.delete(t.id); touch(t); panels(); draw();
    return t;
  }
  function wire() {
    for (const b of document.querySelectorAll('[data-tool]')) b.addEventListener('click', () => setTool(b.dataset.tool));
    $('#undoStroke').addEventListener('click', undoStroke);
    $('#redoStroke').addEventListener('click', redoLast);
    $('#measureOk').addEventListener('click', keepMeasure);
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
    // The grid is only the grid: the drawing keeps its inches. The sheet zooms if the squares would not show.
    const setGrid = (step) => {
      const s = active();
      $('#gridCustom').hidden = true;
      if (!s || !isDrawing(s) || !loaded(O.stack(shownSheets(), s))) { panels(); return; }
      const all = together(s), win = step ? F.forGrid(s.win, step) : s.win;
      for (const q of all) {
        q.rect = Object.assign({}, q.rect, { grid: step });
        if (!step) delete q.rect.grid;
        if (win !== s.win) q.rect.hand = true;
      }
      for (const q of all) { q.win = Object.assign({}, win); cache.delete(q.id); touch(q); }
      $('#grid').blur();
      panels(); draw();
    };
    $('#grid').addEventListener('change', (e) => {
      if (e.target.value === 'custom') { $('#gridCustom').hidden = false; $('#gridSize').focus(); return; }
      setGrid(Number(e.target.value) || 0);
    });
    const custom = () => { const step = F.gridSize($('#gridSize').value, $('#gridUnit').value); if (step) setGrid(step); else toast('Type a size, for example 25 feet.'); };
    $('#gridSet').addEventListener('click', custom);
    $('#gridSize').addEventListener('keydown', (e) => { if (e.key === 'Enter') custom(); });
    $('#rename').addEventListener('change', (e) => {
      const s = active(), name = e.target.value.trim();
      if (!s || s.partial || name === s.name) { panels(); return; }
      s.rect = Object.assign({}, s.rect, { named: !!name });
      if (!name) delete s.rect.named;
      s.name = name || kindName(s) || '3-D view';
      cache.delete(s.id);
      touch(s); panels(); draw();
    });
    $('#rename').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('#underlay').addEventListener('change', (e) => { const s = active(); if (s) showUnder(s, e.target.checked); });
    for (const b of document.querySelectorAll('[data-moves]')) b.addEventListener('click', () => { modelOnly = b.dataset.moves === 'model'; draw(); });
    $('#talk').addEventListener('click', () => record().catch(fail));
    $('#fit').addEventListener('click', fitAll);
    $('#paper').addEventListener('change', (e) => setPaper(e.target.value));
    $('#flipSheet').addEventListener('click', () => { $('#drawer').hidden = true; flipSheet(); });
    $('#liftSheets').addEventListener('click', liftSheets);
    $('#liftSort').addEventListener('click', sortStack);
    $('#number').addEventListener('change', (e) => renumber(e.target.value));
    $('#number').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('#liveCopy').addEventListener('click', liveCopy);
    $('#look').addEventListener('change', (e) => setLooking(active(), e.target.value));
    for (const [id, key] of [['#cutAt', 'pos'], ['#cutDepth', 'depth']]) {
      $(id).addEventListener('change', (e) => typedCut(key, e.target.value));
      $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    }
    $('#cutSlide').addEventListener('input', (e) => setCut(active(), { pos: Number(e.target.value) }));
    $('#cutOff').addEventListener('click', () => setCut(active(), { pos: null }));
    $('#newPlanCut').addEventListener('click', () => newCut('plan'));
    $('#newSection').addEventListener('click', () => newCut('section'));
    $('#redProps').addEventListener('change', (e) => { prefs.markProposed = e.target.checked; cache.clear(); stills.clear(); save(); draw(); });
    $('#measureScale').addEventListener('click', askScale);
    $('#scaleBar').addEventListener('submit', applyScale);
    $('#scaleOff').addEventListener('click', closeScale);
    $('#testRain').addEventListener('click', () => { $('#drawer').hidden = true; addTest('rain'); });
    $('#testSag').addEventListener('click', () => { $('#drawer').hidden = true; addTest('sag'); });
    $('#surfaces').replaceChildren(...Object.entries(V.table.SURFACES).map(([id, [name, colour]]) => button(name, () => { prefs.table = id; surfaces(); save(); draw(); }, { 'data-surface': id, style: `background:${colour}` })));
    surfaces();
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
      const news = key && key !== s.noteDef && (!d.letter || sameNumber(d.letter, s.letter));
      s.noteDef = key;
      if (news) define(s, d.kind, `typed: “${d.words}”`); else touch(s);
      const want = /stack[.!]?\s*$/i.test(s.note) ? N.ask(s.note) : null;      // "show me the A stack", typed
      if (want) { e.target.blur(); showStack(want); }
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
        await keys.start();                     // a new device takes the database’s shortcuts, once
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
      if (e.key === 'Escape' && !$('#exportBox').hidden) { $('#exportBox').hidden = true; return; }
      if (e.key === 'Escape' && chest.isOpen()) { chest.show(false); return; }
      if (e.key === 'Escape' && layers.any()) { layers.flat(); layers.flip(inUse(), false); return; }
      if (e.key === 'Escape' && cad.key(e)) return;
      if (e.key === 'Escape' && inside) { inside = null; draw(); return; }
      if (e.key === 'Escape') { if (max && $('#drawer').hidden && $('#confirm').hidden) unmax(); $('#drawer').hidden = true; }
      if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
      if (!$('#confirm').hidden || !$('#exportBox').hidden || [...document.querySelectorAll('.dl-backdrop, .splat-dialog')].some((d) => getComputedStyle(d).display !== 'none')) return;
      if (cad.key(e)) return;                                   // arrows, Delete, Ctrl+D and Ctrl+G on picked lines come first
      keys.handle(e);
    });
    for (const b of document.querySelectorAll('[data-do]')) b.addEventListener('click', () => {
      const s = inUse();
      if (!s) return;
      if (b.dataset.do !== 'fade') $('#fadeBox').hidden = true;
      if (b.dataset.do === 'flip') flipSheet(); else if (b.dataset.do === 'lift') liftSheets(); else if (b.dataset.do === 'fade') fadeChip(s, b); else if (b.dataset.do === 'lock') lockChip(s); else if (b.dataset.do === 'under') showUnder(s, !s.rect.model); else insideChip(s);
    });
    $('#fade').addEventListener('input', (e) => {
      const s = inUse();
      if (!s) return;
      s.rect = F.fade(s.rect, e.target.value / 100);
      cache.delete(s.id);
      showFade(s); wake(); draw();
    });
    $('#fade').addEventListener('change', () => { const s = inUse(); if (s) { touch(s); panels(); } });
    document.addEventListener('pointerdown', (e) => { saver.used = Date.now(); if (!e.target.closest('#fadeBox, [data-do="fade"]')) $('#fadeBox').hidden = true; }, true);
    $('#insideDone').addEventListener('click', () => { inside = null; draw(); });
    $('#insideCentre').addEventListener('click', () => { const s = inUse(); if (s && isDrawing(s)) centre(s); });
    // Stretching: the corner is dragged, the upper left stays.
    let pull = null;
    const grip = $('#grip');
    grip.addEventListener('pointerdown', (e) => {
      const s = active();
      if (!s) return;
      e.preventDefault();
      try { grip.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
      const stack = O.stack(shownSheets(), s);
      pull = { id: e.pointerId, stack, at: [e.clientX, e.clientY], size: B.dims(s), was: new Map(stack.map((q) => [q, Object.assign({ win: isDrawing(q) && q.win ? Object.assign({}, q.win) : null }, B.dims(q))])) };
    });
    grip.addEventListener('pointermove', (e) => {
      if (!pull || e.pointerId !== pull.id) return;
      const z = state.view.z;
      F.stretch(pull.was, pull.size.w + (e.clientX - pull.at[0]) / z, pull.size.h + (e.clientY - pull.at[1]) / z);
      wake(); draw();
    });
    const drop = (e) => { if (!pull || e.pointerId !== pull.id) return; pull.stack.forEach((q) => { cache.delete(q.id); touch(q); }); pull = null; panels(); draw(); };
    grip.addEventListener('pointerup', drop);
    grip.addEventListener('pointercancel', drop);
    $('#live3d').addEventListener('pointerdown', wake, true);
    $('#live3d').addEventListener('pointermove', (e) => { if (e.buttons) wake(); }, true);
    $('#live3d').addEventListener('wheel', wake, { capture: true, passive: true });
    $('#exportBox').addEventListener('click', (e) => {
      const b = e.target.closest('[data-file]');
      if (b) { try { exportAs(b.dataset.file); } catch (err) { fail(err); } } else if (e.target.id === 'exportBox' || e.target.id === 'exportClose') $('#exportBox').hidden = true;
    });
    $('#pill').addEventListener('click', () => toast(status().why));
    // At least once a minute while the page is in use, and at once when it is put away or comes back online.
    setInterval(() => { if (!document.hidden && (waiting() || Date.now() - saver.used < 5 * V.autosave.EVERY)) autosave(); else status(); }, V.autosave.EVERY);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { saveNow().catch(() => {}); if (waiting()) autosave(); } });
    window.addEventListener('online', autosave);
    window.addEventListener('offline', status);
    $('#maxOpen').addEventListener('click', () => maximize(active()));
    $('#animOpen').addEventListener('click', () => { const v = active(); if (v) openAnim(v.id); });
    $('#maxClose').addEventListener('click', unmax);
    window.addEventListener('resize', () => { resize(); if (max && maxSheet()) state.view = maxFit(maxSheet().rect); });
  }
  function surfaces() { for (const b of document.querySelectorAll('[data-surface]')) b.setAttribute('aria-pressed', String(b.dataset.surface === V.table.surfaceOf(prefs.table))); }
  function account() {
    const on = cloud.signedIn();
    $('#signIn').hidden = on;
    $('#signedIn').hidden = !on;
    $('#finger').checked = prefs.fingerDraw;
  }
  // ---------- what a test sees of the drawings under it ----------------------------
  const solidOf = (s) => (s.rect.model && canUnder(s) ? V.derive(current().model, s).filter((p) => p.k === 'poly') : []);
  function testExtent(list) {
    const us = [], vs = [], add = (p) => { us.push(p[0]); vs.push(p[1]); };
    for (const s of list) {
      (s.strokes || []).forEach((k) => k.pts.forEach(add));
      solidOf(s).forEach((p) => p.pts.forEach(add));
      for (const p of s.rect.pics || []) if (p.kind === 'detail') { add([p.u, p.v]); add([p.u + p.w, p.v + p.h]); }
    }
    return us.length ? [us, vs].map((n) => n.reduce((m, x) => [Math.min(m[0], x), Math.max(m[1], x)], [Infinity, -Infinity])).reduce((a, b) => [a[0], b[0], a[1], b[1]]) : null;
  }
  // Everything drawn, in black on nothing: what stops the water. thick: how wide a line is, in pixels.
  function testSolids(list, c, win, box, thick) {
    const k = box.w / win.w, path = (pts) => pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k));
    c.strokeStyle = c.fillStyle = '#000'; c.lineWidth = thick; c.lineCap = c.lineJoin = 'round';
    for (const s of list) {
      for (const q of s.strokes || []) if (V.cad.isLine(q)) { c.beginPath(); path(q.pts); c.stroke(); }      // words and hatching hold no water
      for (const p of solidOf(s)) { c.beginPath(); path(p.pts); c.closePath(); for (const h of p.holes || []) { path(h); c.closePath(); } c.fill('evenodd'); c.stroke(); }
      if (ins) ins.paint(c, Object.assign({}, s, { win }), box, true, 'detail');
    }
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
    layers = V.createLayers({
      inUse, sheet: (id) => shownSheets().find((s) => s.id === id), stack: (s) => inOrder(O.stack(shownSheets(), s)), canFlip,
      there: (s) => !V.sheetHidden(s),
      close: (a, b) => b.rect.on === a.id || (!!a.rect.on && a.rect.on === b.rect.on) || N.level(a.letter) === N.level(b.letter),      // one elevation
      common: (list) => { const d = B.dims(list[0]), wins = list.map((s) => s.win).filter(Boolean); return wins.length ? F.cover(wins, d.w / d.h) : null; }, loaded, size, title, paintBody, screenRect, toInches, touch, draw, uid, toast,
      revision: () => V.revision(state.entries),
    });
    bench = V.createBench({
      inUse, stack: (s) => inOrder(O.stack(shownSheets(), s)), screenRect, size, top: () => board.offsetTop, draw, touch, toast,
      changedKey: testKey, extent: testExtent, solids: testSolids,
      hidden: (t) => !!t.rect.folded || layers.any(), busy: () => !!stroke || !!(gesture && ['erase', 'cut', 'inside', 'pinch'].includes(gesture.kind)) || !!ins && ins.busy && ins.busy(),
      remove: (t) => { V.wipe(t); after(t); },
    });
    chest = V.createChest({
      own: () => V.tools.own(prefs.mine), roomy: () => !!max && !!maxSheet() && isDrawing(maxSheet()), keep: (ids) => { prefs.mine = V.tools.own(ids); save(); }, held: inHand, shieldDown: () => !!shield && shield.isDown(), keyFor: (i) => (keys ? keys.label(`own:${i + 1}`) : ''), pick, toast,
      sheet: () => { const s = inUse(); return s && canFlip(s) ? s : null; }, paper: setPaper, lift: liftSheets, canLift,
    });
    cad = V.createCad({
      tool: () => tool, setTool, style: () => prefs.cad || {}, keepStyle: (o) => { prefs.cad = o; save(); }, inUse, sheet: (id) => shownSheets().find((s) => s.id === id),
      use: (s) => { if (state.active !== s.id) { state.active = s.id; raise(s); panels(); } }, usable: (s) => isDrawing(s) && !s.partial && viewRev === null,
      back: (s) => layers.backUp(s), hidden: () => layers.any() || !!inside || viewRev !== null, screenRect, toInches, commit, preview, uid, toast, draw,
      lens: {
        at: (s, p) => { const got = lensAt(s, p); return got && { id: got.sheet.id, label: title(got.sheet), lens: got.lens }; },
        sheets: (host, mark) => numbered().filter((d) => !O.stack(shownSheets(), host).includes(d)).map((d) => {
          const w = d.win;                             // one not loaded yet, whose paper reaches the bubble, is read: it may be drawn there
          if (d.partial && w && w.u0 < mark.u + mark.rx && w.u0 + w.w > mark.u - mark.rx && w.v0 < mark.v + mark.ry && w.v0 + w.h > mark.v - mark.ry) fetchSheet(d);
          const b = !d.partial && V.lens.bounds(d);
          return { id: d.id, label: title(d), here: !!b && V.lens.inPlace(b, mark) };
        }),
        waiting: () => numbered().filter((d) => d.partial).length,
        of: (s) => (s.rect.lenses || []).map((l) => sheetById(l.on)).filter((h) => h && !V.sheetHidden(h)).map((h) => ({ on: h.letter })),
        link: linkLens, unlink: unlinkLens, make: newDetail, open: openSheet, back: showBubble,
        stack: (id) => { const h = sheetById(id); if (h && h.letter) showStack(h.letter); },
      },
    });
    shield = V.createShield({
      sheet: (id) => shownSheets().find((s) => s.id === id), inUse, usable: (s) => isDrawing(s) && !s.partial && !s.rect.folded && viewRev === null && !layers.backUp(s),
      screenRect, toInches, same: (a, b) => O.stack(shownSheets(), a).some((q) => q.id === b.id), at: (x, y) => { const h = hit(x, y); return h && h.sheet; },
      erasing: () => tool === 'erase', size, toast, changed: () => chest.refresh(), draw,
    });
    // Tutorial mode (js/help.js): what is drawn on the board has no element of its own, so its places are given here.
    help = V.createHelp({
      get: () => !!prefs.help, set: (on) => { if (!!prefs.help !== on) { prefs.help = on; save(); } },
      extra: () => {
        const out = [], s = inUse(), top = board.offsetTop, held = shield.handles();
        if (s && !max && !layers.any()) {
          const r = screenRect(s);
          if (!tinyOf(r)) out.push({ x: r.x + Math.min(70, r.w / 2), y: r.y + top + r.bar / 2, name: 'The sheet’s top bar', text: 'Drag it to move the sheet. ▼ rolls the sheet up. Tap a sheet twice to zoom to it.' });
        }
        if (held) out.push({ x: held.mid[0], y: held.mid[1] + top, name: 'Erasing shield', text: V.help.TOOLS.shield });
        return out;
      },
    });
    $('#tutorial').addEventListener('change', (e) => { help.set(e.target.checked); if (e.target.checked) $('#drawer').hidden = true; });
    keys = V.createKeys({ get: () => prefs.keys, set: (d) => { prefs.keys = d; V.store.put('prefs', prefs).catch(fail); }, run: command, cloud, toast, fail, uid, changed: titles });
    wire();
    $('#keysOpen').addEventListener('click', () => { $('#drawer').hidden = true; keys.show(true); });
    // What js/insert.js (pictures), js/detail.js (the sketch library) and js/splat.js (3-D splats) need from this page.
    const geo = {
      sheets: shownSheets, inUse, addSheet, underSheet, layUnder, together, screenRect, toInches, hit, cloud, touch, draw, toast, fail,
      tool: () => tool, signedIn: () => cloud.signedIn(), boardTop: () => board.offsetTop, boardSize: size,
      unfold: (s) => { if (s.rect.folded) fold(s); },
      redraw: (s) => { if (s) cache.delete(s.id); draw(); },
    };
    prints = V.createPrints({
      sheets: () => state.sheets, shown: shownSheets, inUse, screenRect, touch, draw, panels, fit, toast, fail, cloud,
      signedIn: () => cloud.signedIn(), boardTop: () => board.offsetTop, boardSize: size,
      settle: () => { settleInput(); forgetUndo(state.sheets.filter((q) => q.rect.leaf)); measured = null; },
      letter: nextLetter, taken: (letter) => state.sheets.some((q) => q.letter === letter),
      make: (letter, x, y) => { if (x === undefined) [x, y] = B.freeSpot(shownSheets()); const s = newSheet('sheet', x, y, sheetId(letter), letter); s.rect.z = B.nextZ(shownSheets()); state.sheets.push(s); return s; },
      select: (s) => { state.active = s.id; panels(); draw(); },
      redraw: (s) => { cache.delete(s.id); panels(); draw(); },
    });
    V.createSources({ importPdf: (f) => prints.importPdf(f), toast, fail, buttons: [$('#insertDropbox'), $('#printDropbox')] });
    ins = V.createInserts(geo);
    ins.attach({
      library: V.createLibrary ? V.createLibrary({ cloud, signedIn: () => cloud.signedIn(), insertDetail: ins.insertDetail, insertPicture: ins.insertPicture, toast }) : null,
      splats: V.createSplats ? V.createSplats({ insertStill: ins.insertStill, updateStill: ins.updateStill, toast, store: V.store }) : null,
    });
    setTool('pencil');
    resize();
    await open(prefs.invention);
    ins.tidy();
    syncProjects();
    loadNotes().catch(fail);
    loadVersionLog();
    // for the browser tests
    $('#tutorial').checked = !!prefs.help;
    if (prefs.help) help.set(true);
    titles();
    keys.start();
    window.vellum = { newCut, setCut, setLooking, showStack, openSheet, showBubble, renumber, liveCopy, askScale, reorderLayers, anim: (id) => (id ? anims.get(id) : [...anims.values()][0]), anims: () => anims, measureTag: () => measureTag, addView, openAnim, newTrack, layers, bench, chest, shield, help, keys, command, addTest, pick, setTool, tool: () => tool, table: () => table, inUse, hit, fitAll, inserts: ins, askDeleteSheet, state, prefs, screenRect, fit, applyReply, packageOf, boardPackage, refresh, syncSheets, syncProjects, newProject, level, cache, view3d, open, addSheet, addView, define, layOver, saver, autosave, status, rest: () => { restAt = 0; draw(); }, stills, stats: () => ({ paintMs, renders }), draw };
  }
  start().catch(fail);
})();
