/* Drawing on Vellum: keyboard shortcuts. Every tool and command can have a key: tap it in the panel, then press the key.
   The choices are profiles, saved with app.data.keys; each device remembers which one it uses. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const R = V.keyRules,
    OWN = 10;
  let waiting = '',
    said = '';

  const list = (app) =>
    V.things
      .all(app)
      .filter((t) => t.o.run || t.tool)
      .map((t) => ({ id: t.id, name: t.name, group: t.group, icon: t.icon, keys: t.keys, repeats: t.o.repeats }))
      .concat(Array.from({ length: OWN }, (_, i) => ({ id: `own:${i + 1}`, name: `Your button ${i + 1}`, group: 'own', icon: 'star', keys: [String((i + 1) % 10)] })));
  const profiles = (app) => {
    try {
      return app.data.keys.list();
    } catch (e) {
      return [];
    }
  }; // asked for before the store is open
  // The one in use here: the one chosen on this device, else the one marked for new devices, else the standard keys.
  function current(app) {
    const all = profiles(app),
      use = app.ui.pref('keys', null);
    if (use === 'standard') return null;
    return all.find((p) => p.id === use) || (use ? null : all.find((p) => p.start)) || null;
  }
  const map = (app) => R.effective(list(app), (current(app) || {}).keys);
  const mac = /Mac|iPad|iPhone/.test(root.navigator.platform || '');
  const shown = (k) => (mac ? k.replace('Ctrl+', '⌘').replace('Alt+', '⌥').replace('Shift+', '⇧') : k);

  // ---------- pressing a key ----------
  function run(app, id) {
    if (!id.startsWith('own:')) return app.run(id);
    const at = app.ui.own.list()[Number(id.slice(4)) - 1];
    return at ? app.run(at) : false;
  }
  const can = (app, id) => (id.startsWith('own:') ? !!app.ui.own.list()[Number(id.slice(4)) - 1] : id.startsWith('tool:') || V.commands.can(app, id));
  // Escape goes back one step: the open panel, full screen, what is picked, then the pencil put down.
  function back(app) {
    const s = app.session.get();
    if (app.ui.helping && app.ui.helping()) app.run('app.help');
    else if (s.panel) app.ui.open(null);
    else if (s.items.length) app.session.set({ items: [] });
    else if (s.full) app.board.full(null);
    else if (s.tool !== 'move' && V.commands.tool('move')) app.session.set({ tool: 'move' });
  }
  const WAY = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] };
  function pan(app, key) {
    const c = app.board.camera(),
      [x, y] = WAY[key];
    app.board.look({ x: c.x + (x * 80) / c.zoom, y: c.y + (y * 80) / c.zoom, zoom: c.zoom });
  }
  function press(app, e) {
    if (e.defaultPrevented || app.ui.busy()) return;
    const key = R.nameOf(e),
      at = e.target && e.target.closest ? e.target : null;
    if (!key) return;
    if (at && at.closest('input:not([type="range"]), textarea, select, [contenteditable]')) {
      if (key === 'Escape') at.blur();
      return;
    }
    if (at && at.closest('button, a, input') && ['Space', 'Enter'].includes(key)) return; // that presses the button
    const phone = app.ui.phone(),
      tool = V.commands.tool(app.session.get().tool);
    if (!phone && tool && tool.key && tool.key(app, e)) {
      e.preventDefault();
      return;
    }
    if (key === 'Escape') {
      e.preventDefault();
      back(app);
      return;
    }
    if (at && at.matches('input[type="range"]') && WAY[key]) return;
    const id = R.lookup(map(app), key).find((c) => can(app, c));
    if (id) {
      e.preventDefault();
      const c = V.commands.get(id);
      if (!e.repeat || (c && c.repeats)) run(app, id);
    } else if (WAY[key]) {
      e.preventDefault();
      pan(app, key);
    }
  }

  // A button that may be repeated goes on while it is held down.
  function holding(app) {
    let timer = 0,
      ran = false;
    const stop = () => {
      clearTimeout(timer);
      timer = 0;
    };
    root.addEventListener(
      'pointerdown',
      (e) => {
        const b = e.target.closest && e.target.closest('button[data-command]'),
          c = b && V.commands.get(b.dataset.command);
        stop();
        ran = false;
        if (!c || !c.repeats || (app.ui.helping && app.ui.helping())) return;
        const again = () => {
          if (!b.isConnected || !V.commands.can(app, c.id)) {
            stop();
            return;
          }
          ran = true;
          app.run(c.id);
          timer = setTimeout(again, 140);
        };
        timer = setTimeout(again, 480);
      },
      true
    );
    for (const what of ['pointerup', 'pointercancel', 'blur']) root.addEventListener(what, stop, true);
    root.addEventListener(
      'click',
      (e) => {
        if (ran) {
          ran = false;
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    ); // the lift after a hold is not one more press
  }

  // ---------- the panel ----------
  const save = (app, p) => Promise.resolve(app.data.keys.save(p)).catch(app.fail);
  async function set(app, id, key) {
    const now = current(app),
      got = R.assign(list(app), now ? now.keys : {}, id, key),
      nameOf = (c) => (list(app).find((t) => t.id === c) || { name: c }).name;
    const p = await save(app, now ? Object.assign({}, now, { keys: got.keys }) : { id: V.uid('k'), name: 'My keys', keys: got.keys });
    if (p) app.ui.keep('keys', p.id);
    said = key ? `${shown(key)} is now ${nameOf(id)}.${got.from.length ? ` It was ${got.from.map(nameOf).join(' and ')}.` : ''}` : `${nameOf(id)} has no key now.`;
    app.ui.refresh();
  }
  function choose(app, e) {
    // the panel waits for a key
    if (!waiting || app.session.get().panel !== 'keys') return;
    const key = R.nameOf(e);
    e.stopImmediatePropagation();
    if (!key) return;
    e.preventDefault();
    const id = waiting;
    if (key === 'Escape') {
      waiting = '';
      said = '';
      app.ui.refresh();
      return;
    }
    if (R.RESERVED.has(key)) {
      said = `${shown(key)} is fixed, or belongs to the browser. Press another.`;
      app.ui.refresh();
      return;
    }
    waiting = '';
    set(app, id, key === 'Backspace' || key === 'Delete' ? '' : key).catch(app.fail);
  }
  const use = (app, id) => {
    said = '';
    app.ui.keep('keys', id);
  };
  const tidy = (name, other) =>
    String(name || '')
      .trim()
      .slice(0, 60) || other;
  async function another(app) {
    const now = current(app),
      name = await app.ui.prompt({ text: 'Name of the new set of keys', value: `Keys ${profiles(app).length + 1}` });
    const p = name && (await save(app, { id: V.uid('k'), name: tidy(name, 'My keys'), keys: now ? now.keys : {} }));
    if (p) use(app, p.id);
  }
  async function rename(app) {
    const now = current(app),
      name = await app.ui.prompt({ text: 'Name of this set of keys', value: now.name });
    if (name) await save(app, Object.assign({}, now, { name: tidy(name, now.name) }));
    app.ui.refresh();
  }
  async function drop(app) {
    const now = current(app);
    if (!(await app.ui.ask({ text: `Delete the keys “${now.name}”?`, yes: 'Delete', danger: true }))) return;
    await save(app, Object.assign({}, now, { deleted: true }));
    use(app, 'standard');
  }
  async function forNew(app, on) {
    // one set at most is what a new device starts with
    const now = current(app);
    for (const p of profiles(app)) {
      const want = on && p.id === now.id;
      if (!!p.start !== want) await save(app, Object.assign({}, p, { start: want }));
    }
    app.ui.refresh();
  }
  function profileBox(app) {
    const { ui } = app,
      h = ui.el,
      now = current(app),
      choices = [{ id: 'standard', name: 'Standard' }].concat(profiles(app).map((p) => ({ id: p.id, name: p.name || 'My keys' })));
    const b = (name, icon, fn) => h('button', { class: 'btn', click: () => fn(app).catch(app.fail) }, ui.icon(icon), name);
    return [
      ui.control({ kind: 'choice', id: 'profile', name: 'Set of keys', value: now ? now.id : 'standard', choices, set: (id) => use(app, id) }),
      h('div', { class: 'acts' }, b('New set', 'plus', another), now ? b('Rename', 'text', rename) : null, now ? b('Delete', 'delete', drop) : null),
      now ? ui.control({ kind: 'toggle', id: 'startkeys', name: 'Use these on a new device', value: !!now.start, set: (v) => forNew(app, v) }) : null,
    ];
  }
  function row(app, t, keys) {
    const h = app.ui.el,
      now = waiting === t.id;
    const press = () => {
      waiting = now ? '' : t.id;
      said = '';
      app.ui.refresh();
    };
    const what = now ? h('em', null, 'Press a key') : keys.length ? keys.map((k) => h('kbd', null, shown(k))) : h('span', { class: 'soft none' }, 'none');
    return h('button', { class: 'row', 'data-key': t.id, 'aria-pressed': now, click: press }, app.ui.icon(t.icon), h('span', null, t.name), what);
  }
  function rows(app) {
    const h = app.ui.el,
      all = list(app),
      now = map(app),
      groups = V.things.GROUPS.concat([['own', 'Your buttons on the side']]);
    const of = groups.map(([g, name]) => [name, all.filter((t) => t.group === g)]).filter(([, l]) => l.length);
    return of.map(([name, l]) =>
      h(
        'section',
        null,
        h('h3', null, name),
        l.map((t) => row(app, t, now[t.id]))
      )
    );
  }
  function panel(app, el) {
    const { ui } = app,
      h = ui.el,
      say = h('p', { class: 'said1', role: 'status' }),
      sets = h('div', { class: 'stackd' }),
      box = h('div', { class: 'keys' });
    waiting = '';
    said = '';
    const paint = ui.live(
      box,
      () => [waiting, map(app), ui.pref('keys', null)],
      () => rows(app)
    );
    const paintSets = ui.live(
      sets,
      () => [profiles(app).map((p) => [p.id, p.name, p.start]), ui.pref('keys', null)],
      () => profileBox(app)
    );
    el.append(
      h('p', { class: 'soft' }, 'Tap one, then press the key for it. Backspace takes its key away; Escape leaves it as it was.'),
      say,
      sets,
      box,
      h('p', { class: 'soft' }, 'Always the same: Escape goes back one step, and the arrows move the table.')
    );
    return () => {
      say.textContent = said;
      say.hidden = !said;
      paintSets();
      paint();
    };
  }

  function start(app) {
    app.ui.keyOf = (id) => (map(app)[id] || []).map(shown).join(' or ');
    root.addEventListener('keydown', (e) => choose(app, e), true);
    root.addEventListener('keydown', (e) => press(app, e));
    holding(app);
  }
  V.command({
    id: 'app.keys',
    name: 'Shortcuts',
    icon: 'keys',
    group: 'app',
    keys: ['?'],
    help: 'Every key and what it does. You can change them.',
    active: (app) => app.session.get().panel === 'keys',
    run: (app) => app.ui.open(app.session.get().panel === 'keys' ? null : 'keys'),
  });
  V.feature({ id: 'keys', start, panel: { icon: 'keys', name: 'Shortcuts', quiet: true, make: panel } });
})(typeof window !== 'undefined' ? window : globalThis);
