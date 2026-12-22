/* Drawing on Vellum: the design model. Walls, openings, floors and plain solids, built by replaying operations.
   Pure: runs in the page and in Node. Units are inches. Z is up. Walls are given by their centre line. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  const DEFAULTS = {
    wall: { height: 108, thickness: 4.5 },
    window: { sill: 36, head: 84 },
    door: { sill: 0, head: 80 },
    floor: { thickness: 6 },
  };

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const fin = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 10000;
  const point = (p, n) => Array.isArray(p) && p.length === n && p.every(fin);

  // Feet and inches, to the nearest 1/8 in: 10'-4 1/2"
  function formatLength(inches) {
    const units = Math.round(Math.abs(inches) * 8);
    const feet = Math.floor(units / 96);
    const rem = units - feet * 96;
    const whole = Math.floor(rem / 8);
    let n = rem - whole * 8, d = 8;
    while (n && n % 2 === 0) { n /= 2; d /= 2; }
    const frac = n ? `${n}/${d}` : '';
    const inText = whole && frac ? `${whole} ${frac}` : frac || String(whole);
    const sign = inches < 0 && units ? '-' : '';
    return sign + (feet ? `${feet}'-${inText}"` : `${inText}"`);
  }

  const wallLength = (w) => Math.hypot(w.end[0] - w.start[0], w.end[1] - w.start[1]);

  function emptyModel() { return { walls: [], openings: [], floors: [], solids: [] }; }

  function find(model, id) {
    for (const list of ['walls', 'openings', 'floors', 'solids']) {
      const i = model[list].findIndex((o) => o.id === id);
      if (i >= 0) return { list, i, obj: model[list][i] };
    }
    return null;
  }

  // Problems with one object, in the model it would live in. An empty list means it is fine.
  function problemsWith(model, list, o) {
    const out = [];
    if (list === 'walls') {
      if (!point(o.start, 2) || !point(o.end, 2)) return ['a wall needs start [x, y] and end [x, y] in inches'];
      if (wallLength(o) < 6) out.push('a wall must be at least 6" long');
      if (!(fin(o.height) && o.height >= 6 && o.height <= 480)) out.push('wall height must be 6" to 40\'');
      if (!(fin(o.thickness) && o.thickness > 0 && o.thickness <= 48)) out.push('wall thickness must be over 0 and at most 4\'');
    } else if (list === 'openings') {
      const wall = model.walls.find((w) => w.id === o.wall);
      if (!wall) return [`there is no wall "${o.wall}" for this opening`];
      if (!['window', 'door'].includes(o.kind)) out.push('an opening is a "window" or a "door"');
      if (![o.offset, o.width, o.sill, o.head].every(fin)) return out.concat('an opening needs offset, width, sill and head');
      if (o.width < 6) out.push('an opening must be at least 6" wide');
      if (o.offset < -0.01 || o.offset + o.width > wallLength(wall) + 0.01) out.push(`it does not fit along the wall (${formatLength(wallLength(wall))} long)`);
      if (!(o.sill >= 0 && o.head > o.sill && o.head <= wall.height + 0.01)) out.push('sill and head must sit inside the wall height');
      for (const other of model.openings) {
        if (other.id !== o.id && other.wall === o.wall && o.offset < other.offset + other.width - 0.01 && other.offset < o.offset + o.width - 0.01
          && o.sill < other.head && other.sill < o.head) out.push(`it overlaps "${other.id}"`);
      }
    } else if (list === 'floors') {
      if (![o.x, o.y, o.w, o.d, o.thickness].every(fin) || !(o.w > 0 && o.d > 0 && o.thickness > 0)) out.push('a floor needs x, y, w, d and thickness');
    } else if (list === 'solids') {
      if (!point(o.center, 3) || !point(o.size, 3) || !o.size.every((n) => n > 0)) out.push('a solid needs center [x, y, z] and size [x, y, z]');
      if (!fin(o.rotation_z)) out.push('rotation_z must be a number');
    }
    return out;
  }

  const ADD = { add_wall: 'walls', add_opening: 'openings', add_floor: 'floors', add_solid: 'solids' };

  function made(op) {
    const o = clone(op);
    delete o.op;
    if (op.op === 'add_wall') return Object.assign({}, DEFAULTS.wall, o);
    if (op.op === 'add_opening') { const kind = o.kind || 'window'; return Object.assign({ kind }, DEFAULTS[kind] || {}, o); }
    if (op.op === 'add_floor') return Object.assign({}, DEFAULTS.floor, o);
    return Object.assign({ name: 'solid', rotation_z: 0 }, o);
  }

  // Returns a new model. Throws an Error in plain words when the operation cannot be applied.
  function applyOp(model, op) {
    const m = clone(model);
    if (!op || typeof op.op !== 'string') throw new Error('not an operation');
    if (!op.id || typeof op.id !== 'string') throw new Error(`${op.op} needs an id`);
    if (ADD[op.op]) {
      if (find(m, op.id)) throw new Error(`"${op.id}" already exists`);
      const obj = made(op);
      const bad = problemsWith(m, ADD[op.op], obj);
      if (bad.length) throw new Error(bad.join('; '));
      m[ADD[op.op]].push(obj);
      return m;
    }
    const hit = find(m, op.id);
    if (!hit) throw new Error(`there is no "${op.id}"`);
    if (op.op === 'delete') {
      m[hit.list].splice(hit.i, 1);
      if (hit.list === 'walls') m.openings = m.openings.filter((o) => o.wall !== op.id);
      return m;
    }
    if (op.op === 'modify') {
      const next = Object.assign({}, hit.obj, clone(op.set || {}), { id: op.id });
      m[hit.list][hit.i] = next;
      const bad = problemsWith(m, hit.list, next);
      if (hit.list === 'walls') for (const o of m.openings.filter((x) => x.wall === op.id)) bad.push(...problemsWith(m, 'openings', o).map((p) => `${o.id}: ${p}`));
      if (bad.length) throw new Error(bad.join('; '));
      return m;
    }
    throw new Error(`unknown operation "${op.op}"`);
  }

  // An entry is { id, seq, status: proposed|accepted|rejected, rev, batch, author, sheet_id, note, op }.
  // rev is the revision an accepted entry took effect in. The first room is revision 0.
  const order = (a, b) => (a.rev || 0) - (b.rev || 0) || a.seq - b.seq;

  function replay(entries, upTo) {
    let model = emptyModel();
    const skipped = [];
    for (const e of entries.filter((x) => x.status === 'accepted' && (upTo === undefined || x.rev <= upTo)).sort(order)) {
      try { model = applyOp(model, e.op); } catch (err) { skipped.push({ id: e.id, reason: err.message }); }
    }
    model.skipped = skipped;
    return model;
  }

  // The model with every proposal laid on top. Also says which objects each proposal adds, changes or removes.
  function withProposals(entries) {
    let model = replay(entries);
    const added = new Set(), changed = new Set(), removed = [], problems = {};
    for (const e of entries.filter((x) => x.status === 'proposed').sort((a, b) => a.seq - b.seq)) {
      try {
        const hit = e.op.op === 'delete' ? find(model, e.op.id) : null;
        model = applyOp(model, e.op);
        if (ADD[e.op.op]) added.add(e.op.id);
        else if (e.op.op === 'modify') changed.add(e.op.id);
        else if (hit) removed.push(hit);
      } catch (err) { problems[e.id] = err.message; }
    }
    return { model, added, changed, removed, problems };
  }

  const revision = (entries) => entries.reduce((r, e) => (e.status === 'accepted' && e.rev > r ? e.rev : r), 0);

  // Accept: the chosen proposals become one new revision. Returns { entries, refused: {id: reason} }.
  function accept(entries, ids) {
    const rev = revision(entries) + 1;
    let model = replay(entries);
    const refused = {};
    const next = entries.map((e) => Object.assign({}, e));
    for (const e of next.filter((x) => x.status === 'proposed' && ids.includes(x.id)).sort((a, b) => a.seq - b.seq)) {
      try { model = applyOp(model, e.op); e.status = 'accepted'; e.rev = rev; } catch (err) { refused[e.id] = err.message; }
    }
    return { entries: next, refused };
  }

  // Undo the last accept: those entries go back to being proposals. The starting room (revision 0) stays.
  function undo(entries) {
    const rev = revision(entries);
    if (!rev) return entries;
    return entries.map((e) => (e.status === 'accepted' && e.rev === rev ? Object.assign({}, e, { status: 'proposed', rev: null }) : e));
  }

  function describe(op) {
    const L = formatLength;
    if (op.op === 'add_wall') return `New wall, ${L(Math.hypot(op.end[0] - op.start[0], op.end[1] - op.start[1]))} long`;
    if (op.op === 'add_opening') {
      const o = made(op);
      return `New ${o.kind} in ${o.wall}: ${L(o.width)} wide, ${L(o.sill)} to ${L(o.head)}`;
    }
    if (op.op === 'add_floor') return `New floor, ${L(op.w)} by ${L(op.d)}`;
    if (op.op === 'add_solid') return `New ${op.name || 'solid'}`;
    if (op.op === 'modify') return `Change ${op.id}: ${Object.keys(op.set || {}).join(', ')}`;
    if (op.op === 'delete') return `Remove ${op.id}`;
    return op.op;
  }

  // The first room: 16 ft by 12 ft, measured to the wall centres. One door, two windows. Made up.
  function seedEntries() {
    const ops = [
      { op: 'add_floor', id: 'floor-1', x: 0, y: 0, w: 192, d: 144 },
      { op: 'add_wall', id: 'wall-south', start: [0, 0], end: [192, 0] },
      { op: 'add_wall', id: 'wall-east', start: [192, 0], end: [192, 144] },
      { op: 'add_wall', id: 'wall-north', start: [192, 144], end: [0, 144] },
      { op: 'add_wall', id: 'wall-west', start: [0, 144], end: [0, 0] },
      { op: 'add_opening', id: 'door-1', kind: 'door', wall: 'wall-south', offset: 24, width: 36 },
      { op: 'add_opening', id: 'window-1', wall: 'wall-north', offset: 72, width: 48 },
      { op: 'add_opening', id: 'window-2', wall: 'wall-east', offset: 48, width: 36 },
    ];
    return ops.map((op, i) => ({ id: `seed-${i + 1}`, seq: i + 1, status: 'accepted', rev: 0, batch: 'seed', author: 'seed', sheet_id: null, note: 'first room', op }));
  }

  Object.assign(V, { DEFAULTS, formatLength, wallLength, emptyModel, find, problemsWith, applyOp, replay, withProposals, revision, accept, undo, describe, seedEntries });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
