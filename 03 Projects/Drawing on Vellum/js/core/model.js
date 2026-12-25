/* Drawing on Vellum: the model of an invention. It is a list of parts (boards, rods, discs, rings, cones, balls),
   built by replaying operations. Pure: runs in the page and in Node. Units are inches. x is width, y is depth
   (front to back), z is up. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  const COLORS = ['wood', 'darkwood', 'metal', 'black', 'red', 'green', 'blue', 'yellow', 'white', 'glass'];
  const SHAPES = {
    box: { word: 'board', base: { turn: [0, 0, 0] } },
    rod: { word: 'rod', base: {} },
    disc: { word: 'disc', base: {} },
    ring: { word: 'ring', base: {} },
    cone: { word: 'cone', base: { sides: 24 } },
    ball: { word: 'ball', base: {} },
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

  const emptyModel = () => ({ parts: [] });
  const find = (model, id) => model.parts.find((p) => p.id === id) || null;

  // Problems with one part. An empty list means it is fine.
  function problemsWith(o) {
    const out = [];
    const size = (n) => fin(n) && n > 0 && n <= 2000;
    if (!SHAPES[o.shape]) return [`a part is one of: ${Object.keys(SHAPES).join(', ')}`];
    if (!COLORS.includes(o.color)) out.push(`color is one of: ${COLORS.join(', ')}`);
    if (o.shape === 'rod') {
      if (!point(o.from, 3) || !point(o.to, 3)) return out.concat('a rod needs from [x, y, z] and to [x, y, z]');
      if (Math.hypot(...o.to.map((n, i) => n - o.from[i])) < 0.1) out.push('a rod needs some length');
    } else if (!point(o.center, 3)) return out.concat('this part needs center [x, y, z]');
    if (o.shape === 'box') {
      if (!point(o.size, 3) || !o.size.every(size)) out.push('a board needs size [x, y, z], all over 0');
      if (!point(o.turn, 3)) out.push('turn is [x, y, z] in degrees');
    } else if (!size(o.d)) out.push('d (how thick or how wide across) must be over 0');
    if (o.shape === 'disc' || o.shape === 'ring') {
      if (!['x', 'y', 'z'].includes(o.axis)) out.push('axis is "x", "y" or "z"');
      if (!size(o.t)) out.push('t (thickness) must be over 0');
      if (o.shape === 'ring' && !(o.t < o.d / 2)) out.push('a ring is thinner than half its width');
    }
    if (o.shape === 'cone') {
      if (!size(o.h)) out.push('a cone needs a height h over 0');
      if (!(Number.isInteger(o.sides) && o.sides >= 3 && o.sides <= 48)) out.push('sides is a whole number from 3 to 48');
    }
    return out;
  }

  function made(op) {
    const o = clone(op);
    delete o.op;
    const shape = SHAPES[o.shape];
    return Object.assign({ color: 'wood', name: shape ? shape.word : 'part' }, shape && clone(shape.base), o);
  }

  // Returns a new model. Throws an Error in plain words when the operation cannot be applied.
  function applyOp(model, op) {
    return change(clone(model), op);
  }
  // The same, on the model given: nothing is altered unless the whole operation can be. Replaying a long log
  // copies nothing, so thousands of operations stay quick.
  function change(m, op) {
    if (!op || typeof op.op !== 'string') throw new Error('not an operation');
    if (!op.id || typeof op.id !== 'string') throw new Error(`${op.op} needs an id`);
    if (op.op === 'add') {
      if (find(m, op.id)) throw new Error(`"${op.id}" already exists`);
      const part = made(op);
      const bad = problemsWith(part);
      if (bad.length) throw new Error(bad.join('; '));
      m.parts.push(part);
      return m;
    }
    const i = m.parts.findIndex((p) => p.id === op.id);
    if (i < 0) throw new Error(`there is no "${op.id}"`);
    if (op.op === 'delete') { m.parts.splice(i, 1); return m; }
    if (op.op === 'modify') {
      m.parts[i] = Object.assign({}, m.parts[i], clone(op.set || {}), { id: op.id });
      const bad = problemsWith(m.parts[i]);
      if (bad.length) throw new Error(bad.join('; '));
      return m;
    }
    throw new Error(`unknown operation "${op.op}"`);
  }

  // An entry is { id, seq, status: proposed|accepted|rejected, rev, batch, author, sheet_id, note, op }.
  // rev is the revision an accepted entry took effect in. The starting parts are revision 0.
  const order = (a, b) => (a.rev || 0) - (b.rev || 0) || a.seq - b.seq;

  function replay(entries, upTo) {
    let model = emptyModel();
    const skipped = [];
    for (const e of entries.filter((x) => x.status === 'accepted' && (upTo === undefined || x.rev <= upTo)).sort(order)) {
      try { model = change(model, e.op); } catch (err) { skipped.push({ id: e.id, reason: err.message }); }
    }
    model.skipped = skipped;
    return model;
  }

  // The model with every proposal laid on top. Also says which parts each proposal adds, changes or removes.
  function withProposals(entries) {
    let model = replay(entries);
    const added = new Set(), changed = new Set(), removed = [], problems = {};
    for (const e of entries.filter((x) => x.status === 'proposed').sort((a, b) => a.seq - b.seq)) {
      try {
        const gone = e.op.op === 'delete' ? find(model, e.op.id) : null;
        model = change(model, e.op);
        if (e.op.op === 'add') added.add(e.op.id);
        else if (e.op.op === 'modify') changed.add(e.op.id);
        else if (gone) removed.push(gone);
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
      try { model = change(model, e.op); e.status = 'accepted'; e.rev = rev; } catch (err) { refused[e.id] = err.message; }
    }
    return { entries: next, refused };
  }

  // Undo the last accept: those entries go back to being proposals. The starting parts (revision 0) stay.
  function undo(entries) {
    const rev = revision(entries);
    if (!rev) return entries;
    return entries.map((e) => (e.status === 'accepted' && e.rev === rev ? Object.assign({}, e, { status: 'proposed', rev: null }) : e));
  }

  function describe(op) {
    const L = formatLength;
    if (op.op === 'modify') return `Change ${op.id}: ${Object.keys(op.set || {}).join(', ')}`;
    if (op.op === 'delete') return `Remove ${op.id}`;
    if (op.op !== 'add' || problemsWith(made(op)).length) return `${op.op} ${op.id}`;
    const o = made(op), word = SHAPES[o.shape].word;
    const what = o.name && o.name !== word ? `${word} “${o.name}”` : word;
    if (o.shape === 'box') return `New ${what}, ${o.size.map(L).join(' × ')}`;
    if (o.shape === 'rod') return `New ${what}, ${L(Math.hypot(...o.to.map((n, i) => n - o.from[i])))} long, ${L(o.d)} thick`;
    if (o.shape === 'cone') return `New ${what}, ${L(o.d)} across, ${L(o.h)} high`;
    return `New ${what}, ${L(o.d)} across`;
  }

  // Starting points. Both are made up.
  const box = (id, name, color, center, size, turn) => Object.assign({ shape: 'box', id, name, color, center, size }, turn ? { turn } : {});
  const rod = (id, name, color, from, to, d) => ({ shape: 'rod', id, name, color, from, to, d });
  const flat = (shape, id, name, color, center, axis, d, t) => ({ shape, id, name, color, center, axis, d, t });
  const ball = (id, name, color, center, d) => ({ shape: 'ball', id, name, color, center, d });
  const both = (make) => [-1, 1].map(make);

  const SEEDS = {
    birdfeeder: { name: 'Birdfeeder', parts: () => [
      flat('disc', 'base', 'base', 'darkwood', [0, 0, 0.5], 'z', 10, 1),
      rod('post', 'post', 'wood', [0, 0, 1], [0, 0, 10], 1.75),
      box('tray', 'tray', 'wood', [0, 0, 10.5], [14, 12, 1]),
      box('hopper', 'seed hopper', 'glass', [0, 0, 15], [6, 5, 8]),
      ...both((x) => rod(`upright-front-${x < 0 ? 'left' : 'right'}`, 'upright', 'wood', [5 * x, -4, 11], [5 * x, -4, 19], 0.75)),
      ...both((x) => rod(`upright-back-${x < 0 ? 'left' : 'right'}`, 'upright', 'wood', [5 * x, 4, 11], [5 * x, 4, 19], 0.75)),
      box('roof-left', 'roof', 'green', [-4, 0, 20.01], [9.24, 14, 0.75], [0, -30, 0]),
      box('roof-right', 'roof', 'green', [4, 0, 20.01], [9.24, 14, 0.75], [0, 30, 0]),
      rod('ridge', 'ridge', 'darkwood', [0, -7, 22.5], [0, 7, 22.5], 0.75),
      rod('perch', 'perch', 'darkwood', [-8, -7, 10.5], [8, -7, 10.5], 0.75),
      ...both((x) => rod(`perch-arm-${x < 0 ? 'left' : 'right'}`, 'perch arm', 'darkwood', [6 * x, -6, 10.5], [6 * x, -7, 10.5], 0.5)),
      ball('bird', 'bird', 'red', [3, -7, 12], 2.4),
      ball('bird-head', 'bird head', 'red', [3.9, -7, 13.5], 1.4),
    ] },
    bike: { name: 'Stationary bike', parts: () => [
      rod('foot-back', 'back foot', 'black', [-10, -16, 1.25], [10, -16, 1.25], 2.5),
      rod('foot-front', 'front foot', 'black', [-10, 19, 1.25], [10, 19, 1.25], 2.5),
      rod('spine', 'floor tube', 'red', [0, -16, 1.5], [0, 19, 1.5], 2),
      rod('rear-stay', 'back brace', 'red', [0, -16, 2], [0, -2, 12], 2),
      rod('seat-tube', 'seat tube', 'red', [0, -2, 12], [0, -10, 30], 2),
      rod('seat-post', 'seat post', 'metal', [0, -10, 30], [0, -11.5, 34], 1.25),
      box('saddle', 'saddle', 'black', [0, -11.5, 34.75], [6, 10, 1.75]),
      rod('down-tube', 'down tube', 'red', [0, -2, 12], [0, 12, 30], 2),
      rod('top-tube', 'top tube', 'red', [0, -8.2, 26], [0, 12, 30], 1.75),
      rod('head-tube', 'head tube', 'red', [0, 12, 29], [0, 12.5, 40], 2),
      rod('fork-crown', 'fork crown', 'red', [-1.75, 12, 30], [1.75, 12, 30], 1.5),
      ...both((x) => rod(`fork-${x < 0 ? 'left' : 'right'}`, 'fork', 'red', [1.5 * x, 12, 30], [1.5 * x, 14, 13], 1.25)),
      ...both((x) => rod(`front-stay-${x < 0 ? 'left' : 'right'}`, 'front brace', 'red', [1.5 * x, 14, 13], [1.5 * x, 19, 2], 1.25)),
      flat('disc', 'flywheel', 'flywheel', 'metal', [0, 14, 13], 'x', 17, 1.5),
      flat('ring', 'tyre', 'rim', 'black', [0, 14, 13], 'x', 19.5, 1.5),
      rod('wheel-axle', 'wheel axle', 'metal', [-2, 14, 13], [2.75, 14, 13], 1),
      flat('disc', 'sprocket', 'small sprocket', 'darkwood', [2.5, 14, 13], 'x', 3.5, 0.5),
      rod('crank-axle', 'crank axle', 'metal', [-4, -2, 12], [4, -2, 12], 1),
      flat('disc', 'chainring', 'chain wheel', 'yellow', [2.5, -2, 12], 'x', 8, 0.5),
      rod('belt-top', 'belt', 'black', [2.5, -2, 16], [2.5, 14, 14.75], 0.4),
      rod('belt-bottom', 'belt', 'black', [2.5, -2, 8], [2.5, 14, 11.25], 0.4),
      rod('crank-right', 'crank', 'metal', [4, -2, 12], [4, 1, 7.5], 1),
      rod('crank-left', 'crank', 'metal', [-4, -2, 12], [-4, -5, 16.5], 1),
      box('pedal-right', 'pedal', 'black', [5.5, 1, 7.5], [4, 3.5, 1]),
      box('pedal-left', 'pedal', 'black', [-5.5, -5, 16.5], [4, 3.5, 1]),
      rod('stem', 'handlebar stem', 'metal', [0, 12.5, 40], [0, 12, 43], 1.25),
      rod('handlebar', 'handlebar', 'black', [-9, 12, 43], [9, 12, 43], 1.25),
      ...both((x) => rod(`grip-${x < 0 ? 'left' : 'right'}`, 'grip', 'black', [9 * x, 12, 43], [9 * x, 16.5, 45], 1.25)),
      rod('screen-arm', 'screen arm', 'metal', [0, 12, 43], [0, 14.5, 44], 0.6),
      box('screen', 'screen', 'blue', [0, 14.75, 45.5], [6, 1, 4], [20, 0, 0]),
    ] },
    blank: { name: 'New invention', parts: () => [] },
  };

  function seedEntries(which) {
    if (!SEEDS[which]) return [];               // a project of your own starts empty
    const key = which;
    return SEEDS[key].parts().map((part, i) => ({ id: `${key}-seed-${i + 1}`, seq: i + 1, status: 'accepted', rev: 0, batch: 'seed', author: 'seed', sheet_id: null,
      note: 'starting parts', op: Object.assign({ op: 'add' }, part) }));
  }

  Object.assign(V, { COLORS, SHAPES, SEEDS, formatLength, emptyModel, find, problemsWith, applyOp, replay, withProposals, revision, accept, undo, describe, seedEntries });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
