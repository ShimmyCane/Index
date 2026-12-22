/* Drawing on Vellum: the page. An endless board of sheets; Pencil draws on the vellum, fingers move the board.
   Sheets and operations are kept on this device first, and sent to the database when signed in. */
(function () {
  'use strict';
  const V = window.VL;
  const BUILD = '0.3.0';
  const W = 640, H = 460, BAR = 34;               // a sheet on the board, in board units
  const LOD = { card: 240, live: 1000 };          // on-screen widths where the detail changes
  const $ = (s) => document.querySelector(s);
  const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = () => new Date().toISOString();

  const board = $('#board'), ctx = board.getContext('2d');
  let dpr = 1;
  const state = { sheets: [], entries: [], view: { x: -40, y: -40, z: 0.8 }, active: '' };
  const prefs = { invention: 'blank', fingerDraw: false, notes: [], projects: [] };   // shared by every project; invention is the open one
  let tool = 'pencil', viewRev = null, penSeen = false;
  const cache = new Map();                        // sheet id -> { card, preview } pictures
  let cloud, view3d;

  // ---------- data ----------------------------------------------------------
  const sheetById = (id) => state.sheets.find((s) => s.id === id);
  const active = () => sheetById(state.active);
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
  const modelKey = () => `${viewRev}|${state.entries.map((e) => `${e.id}:${e.status[0]}${e.rev ?? ''}`).join(',')}`;
  let mkey = '';
  const contentKey = (s) => `${mkey}|${(s.strokes || []).length}|${(s.strokes || []).filter((x) => x.built).length}|${s.partial ? 'p' : ''}|${s.kind}|${s.win && [s.win.u0, s.win.v0, s.win.w]}`;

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
  // The first empty place on the board, filling rows of two.
  function freeSpot() {
    for (let row = 0; ; row++) for (let col = 0; col < 2; col++) {
      const x = col * 680, y = row * 540;
      if (!state.sheets.some((s) => Math.abs(s.rect.x - x) < W && Math.abs(s.rect.y - y) < H + BAR)) return [x, y];
    }
  }
  function addSheet() {
    const letter = nextLetter(), [x, y] = freeSpot();
    const s = newSheet('sheet', x, y, `${prefs.invention}-${letter}`, letter);
    state.sheets.push(s);
    state.active = s.id;
    fit([s]);
    touch(s);
    panels();
  }
  // What a sheet is, whether said, typed or picked. The latest one wins.
  function define(s, kind, how) {
    if (!s || s.kind === 'view' || s.partial) return;
    s.def = kind === 'sheet' ? null : { how };
    if (s.kind !== kind) {
      s.kind = kind;
      s.name = KINDS[kind];
      if (kind !== 'sketch' && kind !== 'sheet') {
        const model = current().model;
        if (s.strokes.length) V.reframe(s, kind); else s.win = V.defaultWindow(model, s);
        s.win = V.growWindow(model, s);
      }
      cache.delete(s.id);
    }
    touch(s);
    panels();
    draw();
  }

  let saveTimer = 0, sendTimer = 0;
  // Pictures on the screen cannot be stored; the sheet keeps the picture's data instead.
  const stored = (st) => ({ sheets: st.sheets.map((s) => { const c = Object.assign({}, s); delete c.thumb; delete c.fetching; return c; }), entries: st.entries, view: st.view, active: st.active, reply: st.reply });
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
    let opened = false;
    await queued(async () => {
      clearTimeout(saveTimer);
      clearTimeout(sendTimer);
      if (state.sheets.length) await saveNow().catch(fail);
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
      viewRev = null; stroke = null; gesture = null; queue = []; cache.clear();
      if (view3d) view3d.forget();
      cloud.use(which, nameOf(which));
      renderProjects();
      changed();
      if (!saved) fit(state.sheets);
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
      ...prefs.projects.map((p) => option(p.id, p.name)),
      ...Object.keys(V.SEEDS).filter(V.isExample).map((id) => option(id, `Example: ${V.SEEDS[id].name.toLowerCase()}`)),
      option('+new', '＋ New project'));
    $('#invention').value = now;
    const field = $('#projectName'), example = V.isExample(now);
    if (document.activeElement !== field) field.value = nameOf(now);
    field.disabled = $('#renameProject').disabled = example;
    $('#projectList').replaceChildren(...prefs.projects.map((p) => el('li', null,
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
          const others = prefs.projects.map((p) => p.id).concat(Object.keys(V.SEEDS).filter(V.isExample)).filter((id) => id !== prefs.invention);
          for (const id of others) await saveStored(id);
          const open = prefs.projects.find((p) => p.id === prefs.invention);
          if (open && !open.inDb) { await doSync(); await pushEntries(); open.inDb = true; }
          // New names go last, so a project counts as saved only once its sheets are there.
          for (const p of prefs.projects.filter((x) => x.rename)) {
            const name = p.name;
            await cloud.renameBoard(p.id, name);
            p.inDb = true;
            if (p.name === name) delete p.rename;
          }
        } finally {
          cloud.use(prefs.invention, nameOf(prefs.invention));
          renderProjects();
          save();
        }
      });
    } catch (e) { fail(e); }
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
  function screenRect(s) {
    const z = state.view.z;
    const x = (s.rect.x - state.view.x) * z, y = (s.rect.y - state.view.y) * z;
    const bar = Math.max(BAR * z, 20);
    return { x, y, w: W * z, h: H * z, bar, body: { x, y: y + BAR * z, w: W * z, h: H * z } };
  }
  // A sheet that fills most of the board is drawn live, as is the one in use.
  const level = (s, r) => (r.w < LOD.card ? 'card' : r.w > Math.min(LOD.live, size().w * 0.7) || s.id === state.active ? 'live' : 'preview');
  const onScreen = (r) => { const v = size(); return r.x < v.w && r.y < v.h && r.x + r.w > 0 && r.y + r.h + r.bar > 0; };
  function hit(x, y) {
    for (let i = state.sheets.length - 1; i >= 0; i--) {
      const s = state.sheets[i], r = screenRect(s);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.body.y + r.body.h) return { sheet: s, rect: r, bar: y < r.body.y };
    }
    return null;
  }
  const toInches = (s, r, x, y) => [s.win.u0 + (x - r.body.x) * s.win.w / r.body.w, s.win.v0 + (y - r.body.y) * s.win.w / r.body.w];
  function fit(list) {
    if (!list.length) return;
    const x0 = Math.min(...list.map((s) => s.rect.x)), y0 = Math.min(...list.map((s) => s.rect.y));
    const x1 = Math.max(...list.map((s) => s.rect.x + W)), y1 = Math.max(...list.map((s) => s.rect.y + H + BAR));
    const v = size();
    const z = Math.min((v.w - 24) / (x1 - x0), (v.h - 100) / (y1 - y0));
    state.view = { z, x: x0 - (v.w / z - (x1 - x0)) / 2, y: y0 - (v.h / z - (y1 - y0)) / 2 + 22 / z }; // the tools sit along the bottom
    changed(false);
  }

  // ---------- painting ------------------------------------------------------
  // Paints a sheet's body (not its title) into box, at the given level of detail.
  function paintBody(c, s, box, lv) {
    if (!s.win) return;
    c.save();
    c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
    c.fillStyle = V.PAPER;
    c.fillRect(box.x, box.y, box.w, box.h);
    const w = current();
    if (s.kind === 'view') {
      if (view3d) {
        view3d.set(w.model.parts, w.marked);
        c.drawImage(view3d.snapshot(Math.min(box.w, 1600), Math.min(box.w, 1600) * H / W), box.x, box.y, box.w, box.h);
      } else { c.fillStyle = V.INK; c.font = '14px system-ui'; c.fillText('3-D is not available in this browser.', box.x + 12, box.y + 24); }
    } else {
      V.paintDrawing(c, V.derive(w.model, s), s.win, box, { level: lv, marked: w.marked });
      if (w.ghostIds.size) V.paintDrawing(c, V.derive(w.ghost, s).filter((p) => w.ghostIds.has(p.id)), s.win, box, { level: lv, ghost: true });
      V.paintStrokes(c, s.strokes || [], s.win, box);
      if (s.kind === 'sheet' && !(s.strokes || []).length && lv !== 'card') hint(c, box, ['Draw here.', 'Then say “this is a plan” or “this is an elevation”.']);
    }
    if (s.kind === 'view' && !w.model.parts.length && lv !== 'card') hint(c, box, ['Nothing built yet.']);
    c.restore();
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
  function picture(s, lv) {
    const width = lv === 'card' ? 256 : 1200;
    const c = document.createElement('canvas');
    c.width = width; c.height = Math.round(width * H / W);
    paintBody(c.getContext('2d'), s, { x: 0, y: 0, w: c.width, h: c.height }, lv);
    return c;
  }
  let building = false, queue = [];
  function build() {
    if (building || !queue.length) return;
    building = true;
    setTimeout(() => {
      const job = queue.shift();                 // opening another invention empties the queue
      const s = job && sheetById(job.id);
      if (s && !s.partial) {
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
  function paintBoard() {
    drawQueued = false;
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
    for (const s of state.sheets) {
      const r = screenRect(s);
      if (!onScreen(r)) continue;
      const lv = level(s, r);
      const on = s.id === state.active;
      ctx.fillStyle = 'rgba(45,42,38,0.18)';
      ctx.fillRect(r.x + 4, r.y + 5, r.w, BAR * z + r.body.h);
      let note = '';
      if (s.partial && lv === 'live') fetchSheet(s);
      if (s.partial) {
        ctx.fillStyle = V.PAPER;
        ctx.fillRect(r.body.x, r.body.y, r.body.w, r.body.h);
        if (s.thumb && s.thumb.complete) ctx.drawImage(s.thumb, r.body.x, r.body.y, r.body.w, r.body.h);
        note = 'loading…';
      } else if (lv === 'live') {
        if (s.kind === 'view' && on && view3d) live3d = { s, r };
        else paintBody(ctx, s, r.body, 'live');
      } else {
        const have = (cache.get(s.id) || {})[lv];
        if (have) ctx.drawImage(have.canvas, r.body.x, r.body.y, r.body.w, r.body.h);
        else { ctx.fillStyle = V.PAPER; ctx.fillRect(r.body.x, r.body.y, r.body.w, r.body.h); }
        if (!have || have.key !== contentKey(s)) {
          note = have ? 'updating…' : 'drawing…';
          if (!queue.some((q) => q.id === s.id && q.lv === lv)) queue.push({ id: s.id, lv });
        }
      }
      // title bar
      ctx.fillStyle = on ? '#2d2a26' : '#f4efe2';
      ctx.fillRect(r.x, r.y, r.w, BAR * z);
      ctx.strokeStyle = '#2d2a26';
      ctx.lineWidth = on ? 3 : 1.5;
      ctx.strokeRect(r.x, r.y, r.w, BAR * z + r.body.h);
      const font = Math.min(Math.max(15 * z, 9), 18);
      ctx.fillStyle = on ? '#fffdf7' : '#2d2a26';
      ctx.font = `600 ${font}px system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      const stale = viewRev !== null ? ` · revision ${viewRev}` : s.made_at !== null && s.made_at !== V.revision(state.entries) ? ` · drawn on revision ${s.made_at}, model is at ${V.revision(state.entries)}` : '';
      const tag = s.status === 'sent' ? ' · waiting for the AI' : '';
      ctx.save();
      ctx.beginPath(); ctx.rect(r.x, r.y, r.w, BAR * z); ctx.clip();
      let left = r.x + 10 * z;
      if (s.letter) {                                   // the letter is how you name a sheet when you talk
        ctx.font = `800 ${font * 1.15}px system-ui, sans-serif`;
        const wide = ctx.measureText(s.letter).width + font * 0.8;
        ctx.fillStyle = on ? '#ffe3a8' : '#2d2a26';
        ctx.fillRect(left, r.y + BAR * z / 2 - font * 0.85, wide, font * 1.7);
        ctx.fillStyle = on ? '#2d2a26' : '#fffdf7';
        ctx.fillText(s.letter, left + font * 0.4, r.y + BAR * z / 2);
        left += wide + font * 0.6;
        ctx.font = `600 ${font}px system-ui, sans-serif`;
        ctx.fillStyle = on ? '#fffdf7' : '#2d2a26';
      }
      ctx.fillText(s.name + tag + stale, left, r.y + BAR * z / 2);
      if (note) { ctx.textAlign = 'right'; ctx.fillText(note, r.x + r.w - 10 * z, r.y + BAR * z / 2); ctx.textAlign = 'left'; }
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    }
    place3d(live3d);
    build();
  }
  // The one live 3-D view sits over the active 3-D sheet.
  function place3d(at) {
    const holder = $('#live3d');
    if (!at || !view3d) { holder.hidden = true; return; }
    const r = at.r, w = current();
    holder.hidden = false;
    Object.assign(holder.style, { left: `${r.body.x}px`, top: `${r.body.y + board.offsetTop}px`, width: `${r.body.w}px`, height: `${r.body.h}px` });
    view3d.set(w.model.parts, w.marked);
    view3d.size(Math.min(r.body.w * dpr, 2000), Math.min(r.body.w * dpr, 2000) * H / W);
    view3d.draw();
  }

  function changed(model) {
    if (model !== false) {
      W0 = null;
      mkey = modelKey();
      const now = current().model;                     // a bigger invention needs a bigger window
      for (const s of state.sheets) if (s.win && s.kind !== 'view') s.win = V.growWindow(now, s);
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
    const [x, y] = at(e), p = toInches(stroke.s, screenRect(stroke.s), x, y);
    stroke.ink.pts.push([Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100, e.pointerType === 'pen' ? Math.round(e.pressure * 100) / 100 : 0.5]);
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
    const [a, b] = [...pointers.values()];
    dropStroke();
    gesture = { kind: 'pinch', v: Object.assign({}, state.view), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
  }
  function zoomAt(x, y, z) {
    const v = state.view, to = Math.min(Math.max(z, 0.05), 8);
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
    if (h && h.bar) { gesture = { kind: 'sheet', id: e.pointerId, s: h.sheet, from: [x, y], rect: Object.assign({}, h.sheet.rect), moved: false }; return; }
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
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = Math.min(Math.max(g.v.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d, 0.05), 8);
      state.view = { z, x: g.v.x + g.c[0] / g.v.z - c[0] / z, y: g.v.y + g.c[1] / g.v.z - c[1] / z };
      draw();
    } else if (g.id === e.pointerId) {
      if (g.kind === 'erase') { erase(e, g.s); return; }
      if (Math.hypot(x - g.from[0], y - g.from[1]) > 6) g.moved = true;
      if (!g.moved) return;
      if (g.kind === 'pan') { state.view = { z: g.v.z, x: g.v.x - (x - g.from[0]) / g.v.z, y: g.v.y - (y - g.from[1]) / g.v.z }; draw(); }
      if (g.kind === 'sheet') { g.s.rect = { x: g.rect.x + (x - g.from[0]) / state.view.z, y: g.rect.y + (y - g.from[1]) / state.view.z }; draw(); }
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
    if (g.kind === 'sheet' && g.moved) { touch(g.s); return; }
    const s = g.kind === 'sheet' ? g.s : g.h && g.h.sheet;
    if (!g.moved && s && e.type === 'pointerup') {          // a tap chooses a sheet; a second tap fills the screen with it
      const again = lastTap.id === s.id && performance.now() - lastTap.t < 400;
      lastTap = { t: performance.now(), id: s.id };
      state.active = s.id;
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
    const small = previewOf(s, st || state);
    return {
      id: s.id, letter: s.letter || null, kind: s.kind, def: s.def || null, name: s.name, rect: s.rect, win: s.win,
      strokes: s.strokes, speech: s.speech, takes: s.takes, note: s.note, status: s.status, reply: s.reply,
      made_at: s.made_at, preview: small, package: s.package || null, updated_at: s.updated || nowIso(),
    };
  }
  // The small picture, drawn from the sheet's own project. A 3-D view off the screen keeps the one it had.
  function previewOf(s, st) {
    if (st === state) return (s.preview = picture(s, 'card').toDataURL('image/jpeg', 0.7));
    if (s.kind === 'view') return s.preview || null;
    const shown = W0;
    W0 = { model: V.replay(st.entries), marked: new Set(), ghost: null, ghostIds: new Set() };
    try { return (s.preview = picture(s, 'card').toDataURL('image/jpeg', 0.7)); } finally { W0 = shown; }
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
    s.reply = full.reply || s.reply;
    if (!s.def && full.def) Object.assign(s, { kind: full.kind, name: full.name, def: full.def, win: full.win });
    if (Date.parse(full.updated_at) > Date.parse(s.updated)) s.status = full.status;
    s.seen = full.updated_at;
    s.updated = nowIso();
    cache.delete(s.id);
  }
  async function doSync(st = state, id = prefs.invention) {
    await cloud.prepare(V.seedEntries(id));
    for (const r of await cloud.listSheets()) {
      let s = st.sheets.find((x) => x.id === r.id);
      if (s && sameTime(s.seen, r.updated_at)) continue;
      if (s && !s.partial && s.dirty && s.updated) { const full = await cloud.getSheet(r.id); if (full) merge(s, full); continue; }
      if (!s) { s = { id: r.id, strokes: [], speech: [], takes: [], note: '' }; st.sheets.push(s); }
      adopt(s, r);
    }
    for (const s of st.sheets.filter((x) => x.dirty && !x.partial)) {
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
      if (r) Object.assign(s, { strokes: r.strokes || [], speech: r.speech || [], takes: r.takes || [], note: r.note || '', package: r.package, partial: false });
    } catch (e) { fail(e); }
    s.fetching = false;
    changed();
  }
  // Operations changed here are marked until the database has them.
  async function pushEntries(st = state) {
    const mine = st.entries.filter((e) => e.dirty);
    if (!mine.length) return;
    await cloud.pushEntries(mine);
    mine.forEach((e) => { delete e.dirty; });
  }
  // The Refresh button: send what changed here, then bring in the AI's work and anything drawn elsewhere.
  async function refresh() {
    if (!cloud.signedIn()) { toast('Sign in (⚙️) to get the AI’s work, or paste its reply there.'); return; }
    const btn = $('#refresh');
    btn.disabled = true;
    try {
      await queued(async () => {
        await doSync();
        await pushEntries();
        const remote = await cloud.listEntries();
        const had = new Set(state.entries.filter((e) => e.status === 'proposed').map((e) => e.id));
        const byId = new Map(state.entries.map((e) => [e.id, e]));
        for (const e of remote) byId.set(e.id, e);
        state.entries = [...byId.values()];
        const fresh = state.entries.filter((e) => e.status === 'proposed' && !had.has(e.id)).length;
        changed();
        toast(fresh ? `${fresh} new proposal${fresh > 1 ? 's' : ''} from the AI.` : 'Up to date. Nothing new from the AI yet.');
      });
    } catch (e) { fail(e); }
    btn.disabled = false;
  }
  async function sync(entries) {
    const ids = new Set(entries.map((e) => e.id));
    state.entries.forEach((e) => { if (ids.has(e.id) && e.author !== 'seed') e.dirty = true; });
    changed();
    if (!cloud.signedIn()) return;
    try { await queued(async () => { await doSync(); await pushEntries(); save(); }); } catch (e) { fail(e); }
  }

  // ---------- the AI ----------------------------------------------------------
  const ASK = 'We are inventing something together. Below is my drawing board as JSON: lettered sheets (each with what I said it is, what I said or typed, and my strokes read as lines, circles and boxes in inches) and the 3-D model so far. Units are inches: x is width, y is depth (front to back), z is up. Reply with JSON only, so I can paste it back: {"reply": "what you built, what you left as a sketch and any question you have, naming sheets by letter", "operations": [ ... ]}. Add a part with {"op":"add","id","shape","name","color", ...}: shape "box" {"center":[x,y,z],"size":[x,y,z],"turn":[degrees about x,y,z]}; "rod" {"from":[x,y,z],"to":[x,y,z],"d"}; "disc" or "ring" {"center","axis":"x"|"y"|"z","d","t"}; "cone" {"center" of its base,"d","h","sides"}; "ball" {"center","d"}. Colours: wood, darkwood, metal, black, red, green, blue, yellow, white, glass. Also {"op":"modify","id","set":{}} and {"op":"delete","id"}. New ids must be unused. Every part touches the ground or another part. On each operation add "sheet": the letter and "strokes": the "stroke" ids it came from. If a sheet is not defined or a stroke is unclear, ask in the reply instead of guessing.';
  const boardPackage = () => V.packageBoard(V.withProposals(state.entries).model, state.sheets, nameOf(prefs.invention));
  const packageOf = (s) => V.packageSheet(V.withProposals(state.entries).model, s);

  // Every sheet with something new on it goes to the database.
  async function send() {
    const ready = state.sheets.filter((s) => !s.partial && V.hasSomething(s));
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
    const sheetOf = (op) => state.sheets.find((s) => op.sheet && s.letter === op.sheet)
      || state.sheets.find((s) => (op.strokes || []).some((id) => s.strokes.some((q) => q.id === id))) || active();
    const added = r.ops.map((op) => ({ id: uid('e'), seq: ++seq, status: 'proposed', rev: null, batch, author: 'ai', sheet_id: (sheetOf(op) || {}).id || null, note: '', op }));
    state.entries = state.entries.concat(added);
    state.reply = [r.reply, r.refused.length ? `Could not build ${r.refused.join('; ')}` : ''].filter(Boolean).join(' ');
    for (const s of state.sheets.filter((q) => added.some((e) => e.sheet_id === q.id))) { s.status = 'read'; touch(s); }
    sync(added);
    toast(`${added.length} proposal${added.length === 1 ? '' : 's'}${r.refused.length ? `, ${r.refused.length} refused` : ''}.`);
  }
  // Strokes an accepted operation came from fade, and are not sent again.
  function markStrokes(entries, built) {
    const ids = new Set(entries.flatMap((e) => e.op.strokes || []));
    for (const s of state.sheets) {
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
    let s = (d && d.letter && state.sheets.find((q) => q.letter === d.letter)) || active();
    if (!s || s.kind === 'view' || s.partial) s = takeSheet;
    if (!s) return;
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
      if (done && s && done.blob) {
        s.takes.push({ id: done.id, ms: done.ms });
        await V.store.put(`audio:${done.id}`, done.blob).catch(fail);
        touch(s);
      }
      panels();
      return;
    }
    let s = active();
    if (!s || s.kind === 'view') s = state.sheets.find((q) => q.kind !== 'view');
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
    $('#reply').textContent = [s && s.reply, state.reply].filter(Boolean).map((x) => `AI: ${x}`).join(' ');

    const props = state.entries.filter((e) => e.status === 'proposed').sort((a, b) => a.seq - b.seq);
    const problems = current().problems || {};
    $('#propCount').textContent = props.length ? ` (${props.length})` : '';
    $('#proposals').replaceChildren(...(props.length ? props.map((e) => el('li', null,
      el('span', null, V.describe(e.op)), problems[e.id] ? el('em', null, ` Cannot be built: ${problems[e.id]}`) : null,
      el('div', { class: 'row' },
        button('Accept', () => acceptIds([e.id]), { class: 'go', disabled: !!problems[e.id] }),
        button('Refine', () => { reject([e.id]); state.active = sheetById(e.sheet_id) ? e.sheet_id : state.active; const t = active(); t.status = 'draft'; panels(); draw(); $('#note').focus(); toast('Say what to change, then send the sheet again.'); }),
        button('Keep as sketch', () => reject([e.id])))))
      : [el('li', { class: 'quiet' }, 'Nothing waiting.')]));
    $('#acceptAll').hidden = props.length < 2;

    const rev = V.revision(state.entries);
    const rows = [];
    for (let r = rev; r >= 0; r--) {
      const start = V.isExample(prefs.invention) ? `The starting ${V.SEEDS[prefs.invention].name.toLowerCase()}` : 'A blank board';
      const what = r === 0 ? start : state.entries.filter((e) => e.status === 'accepted' && e.rev === r).map((e) => V.describe(e.op)).join('; ');
      const on = viewRev === r || (viewRev === null && r === rev);
      rows.push(el('li', null, button(`${r}. ${what}`, () => { viewRev = r === rev ? null : r; changed(); }, { class: on ? 'rev on' : 'rev' })));
    }
    $('#revisions').replaceChildren(...rows);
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
    $('#define').addEventListener('change', (e) => define(active(), e.target.value || 'sheet', 'picked from the list'));
    $('#paper').addEventListener('change', (e) => {
      const s = active(), width = Number(e.target.value);
      if (!s || !width || width === s.win.w) return;
      V.rescale(s, width);
      cache.delete(s.id);
      touch(s); panels(); draw();
    });
    $('#talk').addEventListener('click', () => record().catch(fail));
    $('#fit').addEventListener('click', () => fit(state.sheets));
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
    $('#signOut').addEventListener('click', () => { cloud.signOut(); account(); status(); });
    $('#finger').addEventListener('change', (e) => { prefs.fingerDraw = e.target.checked; save(); });
    $('#invention').addEventListener('change', (e) => (e.target.value === '+new' ? newProject() : open(e.target.value)).catch(fail));
    $('#newProject').addEventListener('click', () => newProject().catch(fail));
    $('#renameProject').addEventListener('click', renameProject);
    $('#projectName').addEventListener('keydown', (e) => { if (e.key === 'Enter') renameProject(); });
    $('#applyReply').addEventListener('click', () => { try { applyReply($('#replyBox').value); $('#replyBox').value = ''; $('#copyBox').hidden = true; } catch (e) { fail(e); } });
    $('#saveNote').addEventListener('click', async () => {
      const body = $('#feedback').value.trim();
      if (!body) return;
      const n = { id: uid('n'), sheet_id: state.active, body, build: BUILD };
      prefs.notes.push(n);
      $('#feedback').value = '';
      save();
      toast('Note saved.');
      if (cloud.signedIn()) try { await cloud.pushNote(n); } catch (e) { fail(e); }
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
      if (e.key === 'Escape') $('#drawer').hidden = true;
      if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
      if (e.key === 'p') setTool('pencil');
      if (e.key === 'h') setTool('hand');
      if (e.key === 'e') setTool('erase');
      if (e.key === 'f') fit(state.sheets);
    });
    window.addEventListener('resize', resize);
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
    if (window.THREE) view3d = V.createView3d($('#live3d canvas'), () => { state.sheets.filter((s) => s.kind === 'view').forEach((s) => cache.delete(s.id)); });
    let kept = null;
    try { kept = await V.store.get('prefs'); } catch (e) { fail(new Error('This browser will not keep anything after you close it.')); }
    if (kept) Object.assign(prefs, kept);
    prefs.projects = V.projectList(prefs.projects);
    if (!V.isExample(prefs.invention)) {          // a project not yet on this device needs a sign-in to open
      const entry = prefs.projects.find((p) => p.id === prefs.invention);
      const here = entry && (!entry.inDb || cloud.signedIn() || await V.store.get(`state:${entry.id}`).catch(() => null));
      if (!here) prefs.invention = V.FIRST_PROJECT;
    }
    document.body.classList.toggle('panel-closed', window.innerWidth < 900);
    $('#build').textContent = $('#build2').textContent = `v${BUILD}`;
    wire();
    setTool('pencil');
    resize();
    await open(prefs.invention);
    syncProjects();
    // for the browser tests
    window.vellum = { state, prefs, screenRect, fit, applyReply, packageOf, boardPackage, refresh, syncSheets, syncProjects, newProject, level, cache, view3d, open };
  }
  start().catch(fail);
})();
