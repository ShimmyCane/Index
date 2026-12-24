/* Drawing on Vellum: what 1.7.0 saved, as records of today. It is given the rows of 1.7.0's tables, or what 1.7.0 kept on
   this device (`fromDevice` makes that into the same rows), and gives back whole projects. It writes nothing anywhere.
   Ids come from 1.7.0's own, and `updated` is the row's, so doing it twice adds nothing and never wins over later work.
   What has no place here yet is kept under `from17`: nothing is thrown away quietly. Pure (tests/test_import_17.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('./records.js'); require('./hatches.js'); }
  const EXAMPLES = new Set(['blank', 'birdfeeder', 'bike']), NEAR = 5000, OLDEST = '2026-01-01T00:00:00.000Z';
  const KINDS = { front: 'front', side: 'side', top: 'plan', view: 'view', sketch: 'sketch', sheet: 'blank' };
  const TYPES = { section: 'front', detail: 'sketch', rcp: 'top' };       // a kind, and what 1.7.0 drew it as
  const list = (x) => (Array.isArray(x) ? x.filter(Boolean) : []);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const xy = (p) => [p[0], p[1]];
  const yes = (x) => x || undefined;
  const number = (x) => (Number.isFinite(x) ? x : undefined);
  const is = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const some = (o) => { const kept = is(o); return Object.keys(kept).length ? kept : undefined; };
  const rest = (o, known) => some(Object.fromEntries(Object.entries(obj(o)).filter(([k]) => !known.has(k))));
  const hash = (text) => { let h = 5381; for (const c of String(text)) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  const later = (a, b) => ((Date.parse(b) || 0) > (Date.parse(a) || 0) ? b : a);
  const itemId = (sheet, stroke) => `${sheet}.${stroke}`;
  const stamped = (record, updated) => Object.assign(Object.fromEntries(Object.entries(record).filter(([, v]) => v !== undefined && v !== null)), { updated });

  // ---------- one line, note, dimension, hatch or measurement -----------------------------------------------
  const STROKE = new Set(['id', 'pts', 'tool', 'c', 'weight', 'g', 'take', 't', 'text', 'h', 'box', 'mode', 'orient', 'pattern', 'bare', 'built']);
  // It counted a letter's whole height, h; now it is that of a capital. It showed every note in capitals.
  const CAPITAL = 0.72, high = (s) => Math.round((s.h || 1) * CAPITAL * 10000) / 10000;
  function note(s) {
    const [tip, at] = s.pts.map(xy), h = s.h || 1, wide = s.box || h * 20;
    // as 1.7.0 decided it: a leader only when its tip is away from the words
    const away = tip[0] < at[0] - h * 0.3 || tip[0] > at[0] + wide + h * 0.3 || tip[1] < at[1] - h * 0.3 || tip[1] > at[1] + h * 1.8;
    return { kind: 'text', at: [at[0], at[1] + h - high(s)], text: s.text || '', caps: true, h: high(s), width: wide, leader: away ? [tip] : undefined,
      align: away && tip[0] >= at[0] + wide / 2 ? 'end' : undefined };
  }
  function dimension(s) {
    const p = s.pts.map(xy);
    if (s.mode === 'angular') return p[3] ? { kind: 'dim', mode: 'angular', vertex: p[0], a: p[1], b: p[2], at: p[3], h: high(s) } : null;
    return { kind: 'dim', mode: s.mode === 'ortho' ? 'ortho' : 'aligned', orient: s.orient, a: p[0], b: p[1], at: p[2], h: high(s) };
  }
  function hatch(s) {
    const pattern = s.pattern || 'gypsum';
    return { kind: 'hatch', pts: s.pts.map(xy), pattern, bare: yes(s.bare), spacing: V.hatches.spacing17(pattern, s.h || 1) };
  }
  const measure = (s, wide) => ({ kind: 'measure', a: xy(s.pts[0]), b: xy(s.pts[1]), h: wide ? Math.round((wide / 80) * 10000) / 10000 : undefined });
  const MADE = { note: [2, note], dim: [3, dimension], scale: [2, measure], hatch: [3, hatch] };
  // wide: the width of what the sheet shows, for a measurement, which had no size of its own.
  function item(s, sheet, z, wide) {
    const [least, make] = MADE[s.tool] || [], made = make && list(s.pts).length >= least ? make(s, wide) : null;
    const pts = list(s.pts), own = made || { kind: 'ink', pts, pen: make ? undefined : s.tool, straight: yes(pts.length > 2 && pts.length < 20) };
    return Object.assign(own, {
      id: itemId(sheet, s.id), z, color: s.c, weight: s.weight, group: s.g, take: s.take, built: yes(s.built), at: own.at || number(s.t),
      from17: some(Object.assign({}, rest(s, STROKE), !made && make && { stroke: s })),
    });
  }
  const PICTURE = new Set(['id', 'u', 'v', 'w', 'h', 'fade', 'from', 'kind', 'name', 'sent', 'type']);
  const picture = (p, sheet, z) => ({
    kind: 'picture', id: itemId(sheet, p.id), z, u: p.u, v: p.v, w: p.w, h: p.h, media: p.id, name: p.name,
    opacity: p.fade === 1 ? undefined : p.fade, from: some(obj(p.from)), from17: rest(p, PICTURE),
  });
  const BACK = new Set(['id', 'pts', 'c', 'w']);
  const shade = (b, sheet, z) => ({ kind: 'ink', back: true, id: itemId(sheet, b.id), z, pts: list(b.pts), color: b.c, width: b.w, from17: rest(b, BACK) });
  const drawnOn = (row, wide) => [].concat(list(row.rect.back).map((b, i) => shade(b, row.id, i - 2000)),
    list(row.rect.pics).map((p, i) => picture(p, row.id, i - 1000)), list(row.strokes).map((s, i) => item(s, row.id, i, wide)));

  // ---------- a sheet ---------------------------------------------------------------------------------
  const RECT = new Set(['x', 'y', 'w', 'h', 'z', 'type', 'set', 'folded', 'archived', 'archAt', 'deleted', 'on', 'see', 'fade', 'hand', 'scaled', 'lock', 'paper',
    'grid', 'model', 'cam', 'ver', 'pin', 'cut', 'ref', 'lenses', 'leaf', 'snip', 'wear', 'tier', 'named', 'back', 'pics', 'gone']);
  const kindOf = (s) => (s.rect.set ? 'prints' : TYPES[s.rect.type] === s.kind ? s.rect.type : KINDS[s.kind] || 'blank');
  const cut = (c) => c && some({ at: number(c.pos), depth: c.depth > 0 ? c.depth : undefined, flip: yes(c.flip) });
  const wear = (w) => w && some({ rubbed: w.e, moved: w.m, ghosts: list(w.g).length ? w.g : undefined });
  const prints = (q) => q && { name: q.name, at: q.at || 0, pages: list(q.pages).map(({ id, w, h, k }) => ({ id, w, h, k })) };
  const snip = (q) => q && is({ from: q.from, page: q.leaf, box: q.box });
  // Where it lies and what shows in it. A sheet laid on another has the place and window of the one below.
  function place(row, on) {
    const r = (on || row).rect, w = r.w || 640, h = r.h || 460, shared = on && on.kind !== 'view' && row.kind !== 'view';
    const win = (shared && on.win) || row.win || { u0: -20, v0: -20 * h / w, w: 40, h: 40 * h / w };
    return { x: r.x || 0, y: r.y || 0, w, h, window: win, folded: yes(r.folded), liesOn: on ? on.id : undefined };
  }
  function sheet(row, live) {
    const r = row.rect, base = live.get(r.on), kind = kindOf(row), lenses = list(r.lenses).filter((l) => live.has(l.on));
    const left = Object.assign({}, rest(r, RECT), {
      def: rest(row.def, new Set(['how'])), made: row.made_at, set: r.set && rest(r.set, new Set(['name', 'at', 'pages'])),
      type: kind === r.type ? undefined : r.type, ref: live.has(r.ref) ? undefined : r.ref, kind: KINDS[row.kind] ? undefined : row.kind,
    });
    return Object.assign(place(row, base && base !== row && !live.has(base.rect.on) ? base : null), {
      id: row.id, number: row.letter, name: r.named || row.kind === 'view' || r.set ? row.name || '' : '', kind, z: r.z || 0,
      archived: yes(r.archived), order: number(r.tier), opacity: r.see ? Math.min(Math.max(r.fade === undefined ? 0.35 : r.fade, 0.05), 1) : undefined,
      placed: yes(r.hand), scaled: yes(r.scaled), locked: yes(r.lock), paper: yes(r.paper), grid: yes(r.grid), model: yes(r.model),
      camera: r.cam, version: number(r.ver), pinned: yes(r.pin), cut: cut(r.cut), copyOf: live.has(r.ref) ? r.ref : undefined,
      lenses: lenses.length ? lenses : undefined, set: prints(r.set), page: r.leaf, snip: snip(r.snip), wear: wear(r.wear),
      definedBy: obj(row.def).how, note: yes(row.note), status: ['sent', 'read'].includes(row.status) ? row.status : undefined, reply: yes(row.reply), from17: some(left),
    });
  }
  // The files of a sheet stay where 1.7.0 put them, and are never deleted from here: `shared`. One that 1.7.0 never sent
  // is still on its device, and is sent from there to a place of its own.
  function files(row, project) {
    const at = (id, kind, mime, sent, ms) => {
      const old = `${row.id}/${id}`;
      return sent ? { id, kind, mime, path: old, shared: true, sent: true, ms } : { id, kind, mime, path: `2/${project}/${id}`, ms, from17: { path: old } };
    };
    const pages = row.rect.set ? list(row.rect.set.pages).flatMap((p) => ['', '-s', '-t'].map((k) => at(p.id + k, 'page', p.type || 'image/jpeg', p.sent !== false))) : [];
    return [].concat(list(row.rect.pics).map((p) => at(p.id, 'picture', p.type || 'image/png', p.sent)), pages,
      list(row.takes).map((t) => at(t.id, 'recording', t.type || 'audio/webm', t.sent, t.ms)));
  }
  const SAID = new Set(['t', 'take', 'text']);
  function said(row, items) {
    const near = (s) => items.filter((i) => s.take && i.take === s.take && Number.isFinite(i.at) && Math.abs(i.at - s.t) <= NEAR).map((i) => i.id);
    return list(row.speech).map((s) => ({
      id: `${row.id}.w.${s.take || 0}.${s.t || 0}.${hash(s.text)}`, text: s.text || '', at: s.t || 0, take: s.take, items: near(s), from17: rest(s, SAID) }));
  }

  // ---------- a project --------------------------------------------------------------------------------
  const isTest = (s) => !!s.rect.test && !list(s.strokes).length;          // a rain or sag test: a stage, not a drawing
  // Which item each line of 1.7.0 became. Its own sheet is asked first: a copied sheet may have the same line ids.
  function strokeMap(rows) {
    const any = new Map(), on = new Set();
    for (const s of rows) for (const q of list(s.strokes)) { on.add(itemId(s.id, q.id)); if (!any.has(q.id)) any.set(q.id, itemId(s.id, q.id)); }
    return (id, from) => (on.has(itemId(from, id)) ? itemId(from, id) : any.get(id));
  }
  function part(row, item17, live) {
    const o = Object.assign({}, row.op), lost = list(o.strokes).filter((id) => !item17(id, row.sheet_id)), here = live.has(row.sheet_id);
    if (o.strokes) o.strokes = list(o.strokes).map((id) => item17(id, row.sheet_id)).filter(Boolean);
    return {
      id: row.id, seq: row.seq, status: row.status, rev: row.rev, batch: yes(row.batch), author: row.author || 'ai', sheet: here ? row.sheet_id : undefined, op: o,
      note: yes(row.note), from17: some({ strokes: lost.length ? lost : undefined, sheet: here ? undefined : row.sheet_id }) };
  }
  function remark(n, live) {
    const here = live.has(n.sheet_id), known = ['new', 'done'].includes(n.status);
    return { id: n.id, sheet: here ? n.sheet_id : undefined, body: n.body || '', status: known ? n.status : 'new', build: n.build, at: n.created_at,
      from17: some({ sheet: here ? undefined : n.sheet_id, status: known ? undefined : n.status }) };
  }
  // rows: this project's, deleted sheets among them. Gives { project, records, untouched, left: how many sheets stay behind }.
  function project(board, all, ops, notes) {
    const id = board.id, kept = all.filter((s) => !s.rect.deleted && !isTest(s)), live = new Map(kept.map((s) => [s.id, s])), item17 = strokeMap(kept);
    const out = { sheets: [], items: [], ops: [], words: [], media: [], notes: [] }, then = board.updated_at || OLDEST;
    const add = (table, when, records) => { for (const r of records) out[table].push(stamped(Object.assign(r, { project: id }), when || then)); };
    const on = (row, records) => records.map((r) => Object.assign(r, { sheet: row.id }));
    for (const row of kept) {
      const items = drawnOn(row, sheet(row, live).window.w);
      add('sheets', row.updated_at, [sheet(row, live)]);
      add('items', row.updated_at, on(row, items));
      add('words', row.updated_at, on(row, said(row, items)));
      add('media', row.updated_at, on(row, files(row, id)));
    }
    for (const o of ops) add('ops', o.updated_at || o.created_at, [part(o, item17, live)]);
    for (const n of notes) add('notes', n.updated_at || n.created_at, [remark(n, live)]);
    const tests = all.filter((s) => !s.rect.deleted && isTest(s)).map((s) => ({ id: s.id, name: s.name, rect: s.rect }));
    const drawn = out.items.length || out.words.length || out.media.length || out.notes.length || ops.some((o) => o.author !== 'seed');
    const made = { id, name: board.name || 'Project', archived: yes(obj(board.view).archived), from17: some({ tests: tests.length ? tests : undefined }) };
    return { project: stamped(made, then), records: out, untouched: EXAMPLES.has(id) && !drawn, left: all.length - kept.length };
  }
  // Every project in 1.7.0's rows: [{ project, records, untouched, left }]. Deleted ones are not brought.
  function convert(rows) {
    const boards = list(rows.boards).filter((b) => !obj(b.view).deleted), known = new Set(boards.map((b) => b.id));
    const sheets = list(rows.sheets).map((s) => Object.assign({}, s, { rect: obj(s.rect) })), home = new Map(sheets.map((s) => [s.id, s.board_id]));
    // A note about no sheet we know goes with the first project; one of a deleted project stays behind with it.
    const first = (boards[0] || {}).id, of = (n) => (home.has(n.sheet_id) ? (known.has(home.get(n.sheet_id)) ? home.get(n.sheet_id) : null) : first);
    return boards.map((b) => project(b, sheets.filter((s) => s.board_id === b.id), list(rows.ops).filter((o) => o.model_id === b.id),
      list(rows.notes).filter((n) => of(n) === b.id)));
  }

  // ---------- shortcut profiles --------------------------------------------------------------------------
  // now: 'do:fit' -> its command today. The old choices are kept whole beside the new ones.
  const profiles = (rows, now) => list(rows).map((k) => {
    const keys = Object.fromEntries(Object.entries(obj(k.keys)).filter(([c]) => now[c]).map(([c, v]) => [now[c], v]));
    return stamped({ id: k.id, name: k.name || 'Mine', keys, start: yes(!!k.default_at), from17: some({ keys: k.keys }) }, k.updated_at || OLDEST);
  });

  // ---------- what 1.7.0 kept on this device --------------------------------------------------------------
  const union = (a, b, key) => { const had = new Set(list(a).map(key)); return list(b).filter((x) => !had.has(key(x))).concat(list(a)); };
  const byId = (x) => x.id;
  // The device's copy of a sheet and the database's. Changed in both places: nothing drawn on either is dropped.
  function together(mine, theirs) {
    if (!theirs) return mine;
    const ours = later(theirs.updated_at, mine.updated_at) === mine.updated_at;
    if (mine.partial) return theirs;
    if (!mine.dirty) return ours ? mine : theirs;
    if (mine.seen && Date.parse(mine.seen) === Date.parse(theirs.updated_at)) return mine;      // only changed here
    const [a, b] = ours ? [mine, theirs] : [theirs, mine], both = (f) => { const l = union(a.rect[f], obj(b.rect)[f], byId); return l.length ? l : undefined; };
    return Object.assign({}, b, a, {
      rect: Object.assign({}, b.rect, a.rect, some({ pics: both('pics'), back: both('back') })), strokes: union(a.strokes, b.strokes, byId),
      speech: union(a.speech, b.speech, (x) => `${x.take}|${x.t}|${x.text}`), takes: union(a.takes, b.takes, byId), note: a.note || b.note, def: a.def || b.def });
  }
  function boardOf(id, p, had, mine) {
    const view = is({ archived: p.archived, archAt: p.archAt, deleted: yes(p.deleted) });
    const name = p.name || (V.SEEDS && V.SEEDS[id] ? V.SEEDS[id].name : 'Project');
    if (!had) return { id, name, view, updated_at: mine.reduce((m, s) => later(m, s.updated), OLDEST) };
    const newer = p.deleted || (p.archAt && later(obj(had.view).archAt, p.archAt) === p.archAt);
    return newer ? Object.assign({}, had, { view: Object.assign({}, had.view, view) }) : had;
  }
  // prefs, and states: { project id: what was under `state:<id>` }. rows: the database's, or nothing when signed out.
  // Gives rows as `convert` takes them, and `waiting`: projects with a sheet that is not all here, so signing in comes first.
  function fromDevice(prefs, states, rows) {
    const there = rows || {}, by = (l) => new Map(list(l).map((r) => [r.id, r])), waiting = new Set(), named = by(obj(prefs).projects);
    const boards = by(there.boards), sheets = by(there.sheets), ops = by(there.ops), notes = by(list(obj(prefs).notes).concat(list(there.notes)));
    for (const [id, state] of Object.entries(states || {})) {
      const mine = list(obj(state).sheets), p = named.get(id) || {};
      boards.set(id, boardOf(id, p, boards.get(id), mine));
      for (const s of mine) {
        const row = Object.assign({}, s, { board_id: id, rect: obj(s.rect), updated_at: s.updated }), theirs = sheets.get(s.id);
        if (s.partial && !theirs && !row.rect.deleted) waiting.add(id);
        sheets.set(s.id, together(row, theirs));
      }
      for (const e of list(obj(state).entries)) {
        const had = ops.get(e.id);
        const when = later(had && had.updated_at, boards.get(id).updated_at);
        if (!had || e.dirty) ops.set(e.id, Object.assign({}, had, e, { model_id: id, updated_at: when }));
      }
    }
    return { rows: { boards: [...boards.values()], sheets: [...sheets.values()], ops: [...ops.values()], notes: [...notes.values()], keys: there.keys || [] }, waiting };
  }

  V.import17 = { convert, profiles, fromDevice };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
