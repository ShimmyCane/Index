/* Drawing on Vellum: keyboard shortcuts. A panel lists every command; tap one and press the key for it. The choices
   are kept as profiles on this device. A profile can be saved to the database (vl_key_profiles), and the one marked
   there is what a new device starts with; after that each device keeps its own. A profile holds only what differs
   from the standard keys, so a new command still arrives with its key. The key rules are pure (tests/test_keys.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  // [id, name, standard keys], in the order and under the headings the panel shows.
  const GROUPS = [
    ['Draw', [['tool:pencil', 'Pencil', ['P']], ['tool:hand', 'Move', ['H']], ['tool:erase', 'Erase', ['E']], ['do:talk', 'Talk (record)', ['R']],
      ['do:undo', 'Undo', ['Ctrl+Z']], ['do:redo', 'Redo', ['Ctrl+Shift+Z', 'Ctrl+Y']]]],
    ['Tools', [['tool:hb', 'HB pencil', []], ['tool:h2', '2H pencil', []], ['tool:b2', '2B pencil', []], ['tool:fine', 'Pen 0.25', []], ['tool:bold', 'Pen 0.70', []], ['tool:marker', 'Grey marker', []],
      ['tool:tri', 'Triangle', []], ['tool:curve', 'French curve', []], ['tool:scale', 'Scale', []], ['tool:shield', 'Erasing shield, down or up', ['S']], ['tool:brush', 'Dusting brush', []]]],
    ['CAD', [['tool:select', 'Select', ['V']], ['tool:cpen', 'Colour pen', []], ['tool:text', 'Text', ['T']], ['tool:dim', 'Dimension', ['D']], ['tool:hatch', 'Hatch', []], ['tool:lens', 'Lens', ['L']]]],
    ['My full screen buttons', Array.from({ length: 10 }, (_, i) => [`own:${i + 1}`, `Button ${i + 1}`, [String((i + 1) % 10)]])],
    ['Look around', [['do:fit', 'Fit', ['F']], ['do:zoomin', 'Zoom in', ['=', '+']], ['do:zoomout', 'Zoom out', ['-']], ['do:full', 'Full screen, on or off', ['M']], ['do:next', 'Next sheet', [']']], ['do:prev', 'Sheet before', ['[']],
      ['do:panel', 'Side panel', ['\\']]]],
    ['Sheets and menus', [['do:newsheet', 'New sheet', ['N']], ['do:chest', 'Toolchest', ['C']], ['do:insert', 'Insert', ['I']], ['do:settings', 'Settings', [',']], ['do:keys', 'This list of shortcuts', ['?']],
      ['do:help', 'Tutorial, on or off', []], ['do:fold', 'Fold the sheet', []], ['do:see', 'See through the sheet', []], ['do:lift', 'Lift the layers', []], ['do:flip', 'Shade the back', []], ['do:rain', 'Rain test', []], ['do:sag', 'Sag test', []]]],
  ];
  const ALL = GROUPS.flatMap(([, list]) => list);
  const NAMES = Object.fromEntries(ALL.map(([id, name]) => [id, name]));
  const REPEATS = new Set(['do:undo', 'do:redo', 'do:zoomin', 'do:zoomout', 'do:next', 'do:prev']);      // these go on while held
  // The browser's own, or fixed here: not to be given away.
  const RESERVED = new Set(['Escape', 'Tab', 'Shift+Tab', 'Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+R', 'Ctrl+Shift+R', 'Ctrl+W', 'Ctrl+T', 'Ctrl+N', 'Ctrl+L', 'Ctrl+Q', 'F5', 'F11', 'F12']);
  const SPOKEN = { ' ': 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down' };

  // The name of the key press, such as P, Ctrl+Shift+Z or Alt+Left. Empty while only Shift, Ctrl or Alt is down.
  function keyName(e) {
    if (!e.key || ['Control', 'Shift', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Dead', 'Unidentified', 'Process'].includes(e.key)) return '';
    let k = e.key;
    if (e.altKey && /^(Key[A-Z]|Digit\d)$/.test(e.code || '')) k = e.code.slice(-1);      // Alt changes the letter on a Mac
    k = SPOKEN[k] || (k.length === 1 ? k.toUpperCase() : k);
    const shift = e.shiftKey && (k.length > 1 || /^[A-Z]$/.test(k));                          // ? and + already say Shift
    return `${e.ctrlKey || e.metaKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${k}`;
  }
  // Every command's keys under a profile's choices. A key belongs to one command only; the profile's choices come first.
  function effective(choices) {
    const out = {}, taken = new Set(), own = choices || {};
    const give = (id, list) => { out[id] = list.filter((k) => typeof k === 'string' && !taken.has(k)); out[id].forEach((k) => taken.add(k)); };
    for (const [id] of ALL) if (Array.isArray(own[id])) give(id, own[id]);
    for (const [id, , std] of ALL) if (!out[id]) give(id, std);
    return out;
  }
  const lookup = (map, key) => Object.keys(map).find((id) => map[id].includes(key)) || '';
  // Only what differs from the standard keys is kept.
  function trim(choices) {
    const std = Object.fromEntries(ALL.map(([id, , k]) => [id, k]));
    return Object.fromEntries(Object.entries(choices).filter(([id, k]) => std[id] && Array.isArray(k) && k.join('\n') !== std[id].join('\n')));
  }
  // Gives a command one key (none: ''), taking it from whoever had it. Returns { keys, from }.
  function assign(choices, id, key) {
    const now = effective(choices), from = key ? Object.keys(now).find((c) => c !== id && now[c].includes(key)) || '' : '';
    const keys = Object.assign({}, choices);
    if (from) keys[from] = now[from].filter((k) => k !== key);
    keys[id] = key ? [key] : [];
    return { keys: trim(keys), from };
  }
  // What was kept or fetched, made safe to use.
  function profile(p) {
    const keys = p && p.keys && typeof p.keys === 'object' && !Array.isArray(p.keys) ? p.keys : {};
    return { id: String((p && p.id) || 'main'), name: String((p && p.name) || 'My keys').slice(0, 60), keys: trim(keys) };
  }
  // The device's profiles: { use: id, list: [profile], chosen: this device has its own now }.
  function device(kept) {
    const list = (kept && Array.isArray(kept.list) ? kept.list : []).map(profile);
    if (!list.length) list.push(profile(null));
    return { use: list.some((p) => p.id === (kept && kept.use)) ? kept.use : list[0].id, list, chosen: !!(kept && kept.chosen) };
  }
  // Takes in the database's profiles: the same id is replaced, the rest are added. With `start`, the one marked for new
  // devices (the latest default_at, else the latest changed) is put in use.
  function take(dev, rows, start) {
    if (!rows.length) return dev;
    const list = dev.list.filter((p) => !rows.some((r) => r.id === p.id) && !(start && !Object.keys(p.keys).length && p.id === 'main'));
    list.push(...rows.map(profile));
    const best = rows.slice().sort((a, b) => String(b.default_at || '').localeCompare(String(a.default_at || '')) || String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0];
    const use = start || !list.some((p) => p.id === dev.use) ? String(best.id) : dev.use;
    return { use, list, chosen: true };
  }

  V.keys = { GROUPS, NAMES, RESERVED, REPEATS, keyName, effective, lookup, assign, trim, profile, device, take };

  // geo: { get() -> what this device kept, set(dev), run(id), cloud (js/cloud.js), toast(t), fail(err), uid(prefix), changed() }
  V.createKeys = function (geo) {
    const doc = root.document, $ = (q) => doc.querySelector(q);
    const el = (tag, props, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (k === 'click') e.addEventListener('click', v); else if (k in e) e[k] = v; else e.setAttribute(k, v); } e.append(...kids); return e; };
    let waiting = '', pulled = false;
    const box = $('#keysBox');
    const dev = () => device(geo.get());
    const current = () => { const d = dev(); return d.list.find((p) => p.id === d.use); };
    const map = () => effective(current().keys);
    function keep(d) { geo.set(d); geo.changed(); fill(); }
    // Any change made here makes this device's profiles its own.
    function change(fn) { const d = dev(); fn(d, d.list.find((p) => p.id === d.use)); d.chosen = true; keep(d); }
    const say = (t) => { $('#keysSays').textContent = t; };
    const shown = (k) => (/Mac|iPad|iPhone/.test(root.navigator.platform) ? k.replace('Ctrl+', '⌘ ').replace('Alt+', '⌥ ') : k);
    const label = (id) => (map()[id] || []).map(shown).join(' or ');

    function fill() {
      if (box.hidden) return;
      const d = dev(), p = current(), now = map();
      $('#keysUse').replaceChildren(...d.list.map((q) => el('option', { value: q.id, textContent: q.name, selected: q.id === d.use })));
      if (doc.activeElement !== $('#keysName')) $('#keysName').value = p.name;
      $('#keysDrop').disabled = d.list.length < 2;
      $('#keysSave').disabled = $('#keysGet').disabled = !geo.cloud.signedIn();
      const top = $('#keysList').scrollTop;
      $('#keysList').replaceChildren(...GROUPS.map(([head, list]) => el('section', null, el('h4', { textContent: head }), ...list.map(([id, name]) =>
        el('button', { type: 'button', class: 'keyRow', 'data-command': id, 'aria-pressed': String(waiting === id), click: () => { waiting = waiting === id ? '' : id; say(''); fill(); const b = $(`#keysList [data-command="${id}"]`); if (b) b.focus(); } },
          el('span', { textContent: name }), el('kbd', { textContent: waiting === id ? 'Press a key…' : now[id].map(shown).join('  ') || '—' }))))));
      $('#keysList').scrollTop = top;
    }
    function show(on) {
      box.hidden = !on;
      waiting = '';
      say(on && !geo.cloud.signedIn() ? 'Sign in (⚙️) to save profiles to the database or get them.' : '');
      if (on) { fill(); $('#keysClose').focus(); }
    }
    function press(e) {
      if (box.hidden) return;
      const key = keyName(e), typing = /^(input|select)$/i.test(e.target.tagName) && e.target.type !== 'checkbox';
      if (!waiting) {
        if (key === 'Escape' || (!typing && lookup(map(), key) === 'do:keys')) { e.preventDefault(); e.stopPropagation(); show(false); }
        else if (!typing) e.stopPropagation();                 // nothing runs behind the panel; a box being typed in gets its keys
        return;
      }
      e.stopPropagation();
      if (!key) return;
      e.preventDefault();
      const id = waiting;
      if (key === 'Escape') { waiting = ''; say(''); fill(); return; }
      if (RESERVED.has(key)) { say(`${shown(key)} belongs to the browser or is fixed. Press another.`); return; }
      const clear = key === 'Backspace' || key === 'Delete';
      waiting = '';
      let from = '';
      change((d, p) => { const got = assign(p.keys, id, clear ? '' : key); p.keys = got.keys; from = got.from; });
      say(clear ? `${NAMES[id]} has no key now.` : `${shown(key)} is ${NAMES[id]}.${from ? ` It was on ${NAMES[from]}.` : ''}`);
    }
    // The key pressed on the board. Returns true when it was a shortcut.
    function handle(e) {
      const key = keyName(e), id = key && lookup(map(), key);
      if (!id) return false;
      if ((key === 'Space' || key === 'Enter') && e.target.closest && e.target.closest('button, a')) return false;      // that presses the button
      e.preventDefault();
      if (!e.repeat || REPEATS.has(id)) geo.run(id);
      return true;
    }

    // ---------- the database -------------------------------------------------
    // A device that has not made its own choice yet takes the database's, once.
    async function start() {
      if (pulled || dev().chosen || !geo.cloud.signedIn()) return;
      pulled = true;
      try {
        const rows = await geo.cloud.listKeyProfiles();
        if (dev().chosen || !rows.length) { pulled = false; return; }
        keep(take(dev(), rows, true));
        geo.toast(`Keyboard shortcuts: “${current().name}” from the database. This device keeps its own from here.`);
      } catch (e) { pulled = false; geo.fail(new Error(`Keyboard shortcuts were not read from the database: ${e.message}`)); }
    }
    async function save() {
      const p = current(), now = new Date().toISOString(), row = { id: p.id, name: p.name, keys: p.keys, updated_at: now };
      if ($('#keysDefault').checked) row.default_at = now;
      say('Saving…');
      try {
        await geo.cloud.saveKeyProfile(row);
        change(() => {});
        say(`“${p.name}” is in the database.${row.default_at ? ' A new device starts with it.' : ''}`);
      } catch (e) { say(`Not saved: ${e.message}`); }
    }
    async function get() {
      say('Reading…');
      try {
        const rows = await geo.cloud.listKeyProfiles();
        if (!rows.length) { say('The database has no profiles yet.'); return; }
        keep(take(dev(), rows, false));
        say(`${rows.length} from the database: ${rows.map((r) => r.name).join(', ')}. Choose one above.`);
      } catch (e) { say(`Not read: ${e.message}`); }
    }

    root.addEventListener('keydown', press, true);
    $('#keysClose').addEventListener('click', () => show(false));
    box.addEventListener('click', (e) => { if (e.target === box) show(false); });
    $('#keysUse').addEventListener('change', (e) => { waiting = ''; change((d) => { d.use = e.target.value; }); });
    $('#keysNew').addEventListener('click', () => change((d, p) => {
      let n = d.list.length + 1;
      while (d.list.some((q) => q.name === `Keys ${n}`)) n++;
      const q = { id: geo.uid('kp'), name: `Keys ${n}`, keys: Object.assign({}, p.keys) };
      d.list.push(q); d.use = q.id; say(`“${q.name}” starts as a copy of “${p.name}”.`);
    }));
    $('#keysName').addEventListener('change', (e) => { const name = e.target.value.trim().slice(0, 60); if (name) change((d, p) => { p.name = name; }); else fill(); });
    $('#keysName').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('#keysDrop').addEventListener('click', () => change((d, p) => { d.list = d.list.filter((q) => q !== p); d.use = d.list[0].id; say(`“${p.name}” is off this device. A copy in the database stays.`); }));
    $('#keysStandard').addEventListener('click', () => change((d, p) => { p.keys = {}; say(`“${p.name}” has the standard keys again.`); }));
    $('#keysSave').addEventListener('click', save);
    $('#keysGet').addEventListener('click', get);
    return { handle, show, open: () => !box.hidden, start, label, current, device: dev };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
