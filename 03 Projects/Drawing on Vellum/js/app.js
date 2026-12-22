/* Drawing on Vellum: the page. An endless board of sheets; Pencil draws on the vellum, fingers move the board.
   Sheets and operations are kept on this device first, and sent to the database when signed in. */
(function () {
  'use strict';
  const V = window.VL;
  const BUILD = '0.1.0';
  const W = 640, H = 460, BAR = 34;               // a sheet on the board, in board units
  const LOD = { card: 240, live: 1000 };          // on-screen widths where the detail changes
  const $ = (s) => document.querySelector(s);
  const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = () => new Date().toISOString();

  const board = $('#board'), ctx = board.getContext('2d');
  let dpr = 1;
  const state = { sheets: [], entries: [], view: { x: -40, y: -40, z: 0.8 }, active: 'sh-plan', fingerDraw: false, notes: [] };
  let tool = 'pencil', viewRev = null, penSeen = false;
  const cache = new Map();                        // sheet id -> { card, preview } pictures
  let cloud, view3d;

  // ---------- data ----------------------------------------------------------
  const sheetById = (id) => state.sheets.find((s) => s.id === id);
  const active = () => sheetById(state.active);
  const isDrawing = (s) => s.kind !== 'view';
  const KINDS = { plan: 'Plan', south: 'South elevation', north: 'North elevation', east: 'East elevation', west: 'West elevation', section: 'Section A', view: '3-D view', sketch: 'Sketch' };

  // What the sheets show: the model, any proposals on top, or an earlier revision being looked at.
  function world() {
    if (viewRev !== null) {
      const old = V.replay(state.entries, viewRev), now = V.replay(state.entries);
      const ids = (m) => ['walls', 'openings', 'floors', 'solids'].flatMap((k) => m[k].map((o) => o.id));
      const had = new Set(ids(old));
      return { model: old, marked: new Set(), ghost: now, ghostIds: new Set(ids(now).filter((i) => !had.has(i))) };
    }
    const p = V.withProposals(state.entries), base = V.replay(state.entries);
    const ghostIds = new Set([...p.changed, ...p.removed.map((r) => r.obj.id)]);
    return { model: p.model, marked: new Set([...p.added, ...p.changed]), ghost: base, ghostIds, problems: p.problems };
  }
  let W0 = null;                                  // the world, computed once per change
  const current = () => W0 || (W0 = world());
  const modelKey = () => `${viewRev}|${state.entries.map((e) => `${e.id}:${e.status[0]}${e.rev ?? ''}`).join(',')}`;
  let mkey = '';
  const contentKey = (s) => `${mkey}|${(s.strokes || []).length}|${(s.strokes || []).filter((x) => x.built).length}|${s.partial ? 'p' : ''}|${s.win.w}`;

  function newSheet(kind, x, y, id) {
    const s = { id: id || uid('sh'), kind: ['south', 'north', 'east', 'west'].includes(kind) ? 'elevation' : kind, name: KINDS[kind], rect: { x, y }, strokes: [], speech: [], takes: [], note: '', made_at: null, status: 'draft', reply: '', dirty: true };
    if (s.kind === 'elevation') s.face = kind;
    if (s.kind === 'section') s.cut = 72;
    s.win = s.kind === 'sketch' || s.kind === 'view' ? { u0: -48, v0: -172, w: 288, h: 207 } : V.defaultWindow(V.replay(V.seedEntries()), s);
    return s;
  }
  function firstBoard() {
    state.entries = V.seedEntries();
    state.sheets = [newSheet('plan', 0, 0, 'sh-plan'), newSheet('view', 680, 0, 'sh-3d'), newSheet('south', 0, 540, 'sh-south'), newSheet('section', 680, 540, 'sh-section')];
  }

  let saveTimer = 0, sendTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => V.store.put('state', { sheets: state.sheets, entries: state.entries, view: state.view, active: state.active, fingerDraw: state.fingerDraw, notes: state.notes }).catch(fail), 300);
  }
  // Each sheet is saved on its own, a few seconds after its last change, when signed in.
  function touch(s) {
    s.dirty = true;
    s.updated = nowIso();
    save();
    if (cloud.signedIn()) { clearTimeout(sendTimer); sendTimer = setTimeout(() => syncSheets().catch(fail), 3000); }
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
    c.save();
    c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
    c.fillStyle = V.PAPER;
    c.fillRect(box.x, box.y, box.w, box.h);
    const w = current();
    if (s.kind === 'view') {
      if (view3d) {
        view3d.set(V.boxes(w.model), w.marked);
        c.drawImage(view3d.snapshot(Math.min(box.w, 1600), Math.min(box.w, 1600) * H / W), box.x, box.y, box.w, box.h);
      } else { c.fillStyle = V.INK; c.font = '14px system-ui'; c.fillText('3-D is not available in this browser.', box.x + 12, box.y + 24); }
    } else {
      if (s.kind !== 'sketch') {
        V.paintDrawing(c, V.derive(w.model, s), s.win, box, { level: lv, marked: w.marked });
        if (w.ghostIds.size) V.paintDrawing(c, V.derive(w.ghost, s).filter((p) => w.ghostIds.has(p.id)), s.win, box, { level: lv, ghost: true });
      }
      V.paintStrokes(c, s.strokes || [], s.win, box);
    }
    c.restore();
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
      const { id, lv } = queue.shift();
      const s = sheetById(id);
      if (s && !s.partial) {
        const hold = cache.get(id) || {};
        hold[lv] = { canvas: picture(s, lv), key: contentKey(s) };
        cache.set(id, hold);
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
      ctx.fillText(s.name + tag + stale, r.x + 10 * z, r.y + BAR * z / 2);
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
    view3d.set(V.boxes(w.model), w.marked);
    view3d.size(Math.min(r.body.w * dpr, 2000), Math.min(r.body.w * dpr, 2000) * H / W);
    view3d.draw();
  }

  function changed(model) {
    if (model !== false) { W0 = null; mkey = modelKey(); }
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
    const draws = e.pointerType === 'pen' || (e.pointerType === 'mouse' && e.button === 0) || (e.pointerType === 'touch' && state.fingerDraw && !penSeen);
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
  function row(s) {
    const small = picture(s, 'card').toDataURL('image/jpeg', 0.7);
    return {
      id: s.id, kind: s.kind, face: s.face || null, cut: s.cut ?? null, name: s.name, rect: s.rect, win: s.win,
      strokes: s.strokes, speech: s.speech, takes: s.takes, note: s.note, status: s.status, reply: s.reply,
      made_at: s.made_at, preview: small, package: s.package || null, updated_at: s.updated || nowIso(),
    };
  }
  // A sheet is only sent after this device has compared it with the database, so an empty or older copy here
  // never overwrites work done elsewhere. One sync runs at a time.
  let chain = Promise.resolve();
  function syncSheets() {
    chain = chain.catch(() => {}).then(doSync);
    return chain;
  }
  const sameTime = (a, b) => !!a && !!b && Date.parse(a) === Date.parse(b);
  function adopt(s, r) {                        // show its small picture now; load the rest when zoomed in
    Object.assign(s, { kind: r.kind, face: r.face || undefined, cut: r.cut ?? undefined, name: r.name, rect: r.rect, win: r.win, status: r.status, reply: r.reply || '', made_at: r.made_at, seen: r.updated_at, updated: r.updated_at, partial: true, dirty: false });
    if (r.preview) { s.thumb = new Image(); s.thumb.onload = draw; s.thumb.src = r.preview; }
    cache.delete(s.id);
  }
  function merge(s, full) {                     // changed here and elsewhere: keep every stroke and sentence
    const add = (mine, theirs, key) => { const had = new Set(mine.map(key)); return (theirs || []).filter((x) => !had.has(key(x))).concat(mine); };
    s.strokes = add(s.strokes, full.strokes, (x) => x.id);
    s.speech = add(s.speech, full.speech, (x) => `${x.take}|${x.t}|${x.text}`);
    s.takes = add(s.takes, full.takes, (x) => x.id);
    s.note = s.note || full.note || '';
    s.reply = full.reply || s.reply;
    if (Date.parse(full.updated_at) > Date.parse(s.updated)) s.status = full.status;
    s.seen = full.updated_at;
    s.updated = nowIso();
    cache.delete(s.id);
  }
  async function doSync() {
    await cloud.prepare(V.seedEntries());
    for (const r of await cloud.listSheets()) {
      let s = sheetById(r.id);
      if (s && sameTime(s.seen, r.updated_at)) continue;
      if (s && !s.partial && s.dirty && s.updated) { const full = await cloud.getSheet(r.id); if (full) merge(s, full); continue; }
      if (!s) { s = { id: r.id, strokes: [], speech: [], takes: [], note: '' }; state.sheets.push(s); }
      adopt(s, r);
    }
    for (const s of state.sheets.filter((x) => x.dirty && !x.partial)) {
      const before = s.updated;
      const r = row(s);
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
  async function pushEntries() {
    const mine = state.entries.filter((e) => e.dirty);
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
      await syncSheets();
      await pushEntries();
      const remote = await cloud.listEntries();
      const had = new Set(state.entries.filter((e) => e.status === 'proposed').map((e) => e.id));
      const byId = new Map(state.entries.map((e) => [e.id, e]));
      for (const e of remote) byId.set(e.id, e);
      state.entries = [...byId.values()];
      const fresh = state.entries.filter((e) => e.status === 'proposed' && !had.has(e.id)).length;
      changed();
      toast(fresh ? `${fresh} new proposal${fresh > 1 ? 's' : ''} from the AI.` : 'Up to date. Nothing new from the AI yet.');
    } catch (e) { fail(e); }
    btn.disabled = false;
  }
  async function sync(entries) {
    const ids = new Set(entries.map((e) => e.id));
    state.entries.forEach((e) => { if (ids.has(e.id) && e.author !== 'seed') e.dirty = true; });
    changed();
    if (!cloud.signedIn()) return;
    try { await syncSheets(); await pushEntries(); save(); } catch (e) { fail(e); }
  }

  // ---------- the AI ----------------------------------------------------------
  const ASK = 'You are building a 3-D model from a drawing. Read this sheet: its strokes are in inches in the model (x east, y north, z up); "said" and "note" are what the person wants. Reply with JSON only: {"reply": "what you built and what you left as a sketch, in plain words", "operations": [ ... ]}. Operations: {"op":"add_wall","id","start":[x,y],"end":[x,y],"height","thickness"}; {"op":"add_opening","id","kind":"window"|"door","wall","offset","width","sill","head"} (offset from the wall start); {"op":"add_floor","id","x","y","w","d"}; {"op":"add_solid","id","name","center":[x,y,z],"size":[x,y,z],"rotation_z"}; {"op":"modify","id","set":{}}; {"op":"delete","id"}. New ids must be unused. On each operation add "strokes": the "stroke" ids it came from, so the page can fade them. A stroke you are not sure about stays a sketch: leave it out and say so.';
  const packageOf = (s) => V.packageSheet(V.replay(state.entries), s);

  async function send() {
    const s = active();
    if (!s || !isDrawing(s)) return;
    if (!s.strokes.some((x) => !x.built) && !s.note.trim() && !s.speech.length) { toast('Draw or say something on this sheet first.'); return; }
    s.package = packageOf(s);
    s.status = 'sent';
    s.reply = '';
    touch(s);
    panels(); draw();
    if (!cloud.signedIn()) { toast('Kept on this device. Sign in (⚙️) to send it, or use Copy for AI.'); return; }
    try {
      await syncSheets();
      toast('Sent. Ask Claude to “build my Vellum sheets”, then press Refresh.');
    } catch (e) { fail(e); }
  }
  async function copyForAI() {
    const s = active();
    const text = `${ASK}\n\n${JSON.stringify(packageOf(s))}`;
    try { await navigator.clipboard.writeText(text); toast('Copied. Paste it to an AI, then paste its reply in ⚙️.'); }
    catch (e) { const box = $('#copyBox'); box.hidden = false; box.value = text; box.select(); toast('Select all and copy the text in the box.'); }
  }
  function applyReply(text) {
    const r = V.readReply(V.withProposals(state.entries).model, text);
    const batch = uid('b'), sheet = state.active;
    let seq = state.entries.reduce((m, e) => Math.max(m, e.seq), 0);
    const added = r.ops.map((op) => ({ id: uid('e'), seq: ++seq, status: 'proposed', rev: null, batch, author: 'ai', sheet_id: sheet, note: '', op }));
    state.entries = state.entries.concat(added);
    const s = active();
    if (s) { s.reply = [r.reply, r.refused.length ? `Refused: ${r.refused.join('; ')}` : ''].filter(Boolean).join(' '); s.status = 'read'; touch(s); }
    sync(added);
    toast(`${added.length} proposal${added.length === 1 ? '' : 's'}${r.refused.length ? `, ${r.refused.length} refused` : ''}.`);
  }
  // Strokes an accepted operation came from fade, and are not sent again.
  function markStrokes(entries, built) {
    for (const e of entries) {
      const s = sheetById(e.sheet_id);
      if (!e.op.strokes || !s || s.partial) continue;
      s.strokes.forEach((q) => { if (!e.op.strokes.includes(q.id)) return; if (built) q.built = true; else delete q.built; });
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
    if (!ids.length) { toast('Nothing to undo. This is the first room.'); return; }
    state.entries = V.undo(state.entries);
    viewRev = null;
    const undone = state.entries.filter((e) => ids.includes(e.id));
    markStrokes(undone, false);
    sync(undone);
  }

  // ---------- voice -----------------------------------------------------------
  let takeSheet = null;
  async function record() {
    if (V.voice.current()) {
      const done = await V.voice.stop();
      const s = takeSheet;
      if (done && s) {
        s.speech = s.speech.concat(done.speech);
        if (done.blob) { s.takes.push({ id: done.id, ms: done.ms }); await V.store.put(`audio:${done.id}`, done.blob).catch(fail); }
        touch(s);
      }
      panels();
      return;
    }
    const s = active();
    const take = await V.voice.start(() => panels());
    if (!take) { toast('The microphone is not available. Type in the box, or use the keyboard microphone.'); return; }
    takeSheet = s;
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
    $('#sheetName').textContent = s ? s.name : 'No sheet';
    if (s && document.activeElement !== note) note.value = s.note || '';
    const canSend = !!s && isDrawing(s) && !s.partial;
    for (const id of ['#note', '#record', '#send', '#copy']) $(id).disabled = !canSend && !(id === '#record' && V.voice.current());
    $('#record').textContent = V.voice.current() ? '■ Stop recording' : '🎙 Record';
    $('#heard').replaceChildren(...((s && s.speech) || []).map((w) => el('li', null, w.text)));
    $('#takes').replaceChildren(...((s && s.takes) || []).map((t, i) => button(`▶ Recording ${i + 1} (${Math.round(t.ms / 1000)} s)`, () => play(t.id))));
    $('#reply').textContent = s && s.reply ? `AI: ${s.reply}` : '';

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
      const what = r === 0 ? 'The first room' : state.entries.filter((e) => e.status === 'accepted' && e.rev === r).map((e) => V.describe(e.op)).join('; ');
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
    $('#addSheet').addEventListener('change', (e) => {
      if (!e.target.value) return;
      const v = size(), z = state.view.z;
      const s = newSheet(e.target.value, state.view.x + v.w / z / 2 - W / 2, state.view.y + v.h / z / 2 - H / 2);
      state.sheets.push(s);
      state.active = s.id;
      e.target.value = '';
      touch(s); panels(); draw();
    });
    $('#fit').addEventListener('click', () => fit(state.sheets));
    $('#refresh').addEventListener('click', refresh);
    $('#panelToggle').addEventListener('click', () => { document.body.classList.toggle('panel-closed'); resize(); });
    $('#note').addEventListener('input', (e) => { const s = active(); if (s) { s.note = e.target.value; s.status = 'draft'; touch(s); } });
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
      } catch (err) { fail(err); }
    });
    $('#signOut').addEventListener('click', () => { cloud.signOut(); account(); status(); });
    $('#finger').addEventListener('change', (e) => { state.fingerDraw = e.target.checked; save(); });
    $('#applyReply').addEventListener('click', () => { try { applyReply($('#replyBox').value); $('#replyBox').value = ''; $('#drawer').hidden = true; } catch (e) { fail(e); } });
    $('#saveNote').addEventListener('click', async () => {
      const body = $('#feedback').value.trim();
      if (!body) return;
      const n = { id: uid('n'), sheet_id: state.active, body, build: BUILD };
      state.notes.push(n);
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
    $('#finger').checked = state.fingerDraw;
  }
  function resize() {
    dpr = window.devicePixelRatio || 1;
    board.width = Math.round(board.clientWidth * dpr);
    board.height = Math.round(board.clientHeight * dpr);
    draw();
  }

  async function start() {
    cloud = V.createCloud({ fetch: window.fetch.bind(window), storage: window.localStorage });
    if (window.THREE) view3d = V.createView3d($('#live3d canvas'), () => { cache.delete('sh-3d'); });
    let saved = null;
    try { saved = await V.store.get('state'); } catch (e) { fail(new Error('This browser will not keep anything after you close it.')); }
    if (saved && saved.sheets) Object.assign(state, saved); else firstBoard();
    for (const s of state.sheets) delete s.fetching;
    document.body.classList.toggle('panel-closed', window.innerWidth < 900);
    $('#build').textContent = $('#build2').textContent = `v${BUILD}`;
    wire();
    setTool('pencil');
    resize();
    changed();
    if (!saved) fit(state.sheets);
    if (cloud.signedIn()) refresh();
    // for the browser tests
    window.vellum = { state, screenRect, fit, applyReply, packageOf, refresh, syncSheets, level, cache, view3d };
  }
  start().catch(fail);
})();
