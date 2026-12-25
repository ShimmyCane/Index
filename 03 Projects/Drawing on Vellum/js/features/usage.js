/* Drawing on Vellum: "What I use": which tools and commands are used, so the next work goes where it counts. The counting
   is in state/usage.js; this shows it, and makes a short table to give to Claude. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const SPANS = [
      [7, '7 days'],
      [30, '30 days'],
      [0, 'All'],
    ],
    FIRST = 12;
  let days = 30,
    all = false;

  // ---------- the rules; pure ----------
  const held = (s) => (s < 30 ? '' : s < 90 ? '1 min' : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
  // report: from usage.report. things: id -> { name, group }. Splits what was used from what was not, and adds up by group.
  function sort(report, things) {
    const rows = report.map((r) => Object.assign({}, r, things.get(r.command) || { name: r.command.replace(/^tool:/, ''), group: 'gone', gone: true }));
    const used = rows.filter((r) => r.uses || r.picks || r.seconds >= 30),
      never = rows.filter((r) => !r.gone && !used.includes(r)),
      groups = new Map();
    // A tool that is picked up and never makes anything (Move) counts by its picks.
    for (const r of used) r.count = Math.max(r.uses, r.picks);
    used.sort((a, b) => b.count - a.count || b.seconds - a.seconds);
    for (const r of used) groups.set(r.group, (groups.get(r.group) || 0) + r.count);
    return { used, never, groups: [...groups].map(([group, count]) => ({ group, count })).sort((a, b) => b.count - a.count) };
  }
  function table(got, o) {
    const cell = (t) => String(t).replace(/\|/g, '/'),
      line = (r) => `| ${[r.name, o.groupName(r.group), r.uses, r.picks, (r.seconds / 60).toFixed(1), r.days, r.last].map(cell).join(' | ')} |`;
    return [
      `Drawing on Vellum ${o.build}: what I use, ${o.span}, ${o.devices} ${o.devices === 1 ? 'device' : 'devices'}.`,
      'Use this to suggest what to improve next, what to simplify, and what could be taken out.',
      '',
      '| Tool or command | Group | Used | Picked up | Minutes held | Days used | Last |',
      '|---|---|---:|---:|---:|---:|---|',
      ...got.used.map(line),
      '',
      `Not used: ${got.never.map((r) => r.name).join(', ') || 'nothing; all have been used'}.`,
    ].join('\n');
  }
  V.usageRules = { sort, table, held };

  // ---------- the page ----------
  const when = (day) => {
    const d = new Date(`${day}T12:00:00`),
      n = Math.round((new Date().setHours(12, 0, 0, 0) - d) / 86400000);
    return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };
  const known = (app) => new Map(V.things.all(app).map((t) => [t.id, { name: t.name, group: t.group, icon: t.icon }]));
  const counting = (app) => app.ui.pref('usage', true) !== false;
  // Counting stops when there is no device to count for.
  const apply = (app) => app.usage.open(counting(app) ? app.data.prefs.get('device') || 'this-device' : '', []);

  function bars(app, got) {
    const h = app.ui.el,
      top = got.used[0],
      shown = all ? got.used : got.used.slice(0, FIRST);
    const row = (r) =>
      h(
        'li',
        null,
        app.ui.icon(r.icon || 'more'),
        h(
          'span',
          { class: 'what' },
          h('b', null, r.name),
          h('span', { class: 'bar', style: { '--part': `${Math.max(2, (100 * r.count) / top.count)}%` }, 'aria-hidden': 'true' }),
          h('small', null, [`Last ${when(r.last)}`, held(r.seconds) && `held ${held(r.seconds)}`].filter(Boolean).join(' · '))
        ),
        h('span', { class: 'n' }, r.count.toLocaleString())
      );
    return [
      h('ul', { class: 'uses' }, shown.map(row)),
      got.used.length > FIRST
        ? h(
            'button',
            {
              class: 'btn',
              click: () => {
                all = !all;
                app.ui.refresh();
              },
            },
            all ? 'Show fewer' : `Show all ${got.used.length}`
          )
        : null,
    ];
  }
  function groups(app, got) {
    const h = app.ui.el,
      sum = got.groups.reduce((n, g) => n + g.count, 0),
      most = got.groups[0].count;
    const row = (g) => {
      const bar = h('span', { class: 'bar', style: { '--part': `${Math.max(2, (100 * g.count) / most)}%` }, 'aria-hidden': 'true' });
      return h(
        'li',
        null,
        h('span', { class: 'what' }, h('b', null, V.things.groupName(g.group)), bar),
        h('span', { class: 'n' }, `${Math.round((100 * g.count) / sum)}%`)
      );
    };
    return h('ul', { class: 'uses plainly' }, got.groups.map(row));
  }
  function never(app, got) {
    const h = app.ui.el,
      by = V.things.GROUPS.map(([g, name]) => [name, got.never.filter((r) => r.group === g)]).filter(([, l]) => l.length);
    return by.map(([name, l]) => h('p', { class: 'never' }, h('b', null, name), l.map((r) => r.name).join(', ')));
  }
  async function clear(app) {
    if (await app.ui.ask({ text: 'Clear every count, on all your devices? Your drawings are not touched.', yes: 'Clear', danger: true })) {
      app.usage.clear();
      app.ui.refresh();
    }
  }
  function keptWords(signed, devices) {
    const where = !signed ? 'It stays on this device.' : `${devices === 1 ? 'One device is' : `${devices} devices are`} added together, in your own database.`;
    return `How often each tool was picked up and used, for how long, by day. Never what you draw, write or say. ${where}`;
  }
  function make(app) {
    const { ui } = app,
      h = ui.el,
      things = known(app),
      got = sort(app.usage.report(days, [...things.keys()]), things),
      rows = app.usage.rows(),
      devices = new Set(rows.map((r) => r.device)).size || 1;
    const span = SPANS.find((s) => s[0] === days)[1],
      signed = app.data.signedIn();
    const copy = () =>
      ui.copy(
        table(got, { build: V.BUILD, span: days ? `last ${span}` : 'all time', devices, groupName: V.things.groupName }),
        'Copied. Paste it into a chat with Claude.'
      );
    const on = counting(app),
      flip = (v) => {
        ui.keep('usage', v);
        apply(app);
      };
    return [
      h(
        'span',
        { class: 'seg', role: 'group', 'aria-label': 'How far back' },
        SPANS.map(([n, name]) =>
          h(
            'button',
            {
              'aria-pressed': days === n,
              click: () => {
                days = n;
                ui.refresh();
              },
            },
            name
          )
        )
      ),
      got.used.length ? bars(app, got) : h('p', { class: 'soft' }, on ? 'Nothing counted yet. Use a few tools and look again.' : 'Counting is off.'),
      got.used.length ? h('button', { class: 'btn main', click: copy }, ui.icon('copy'), 'Copy for Claude') : null,
      got.used.length ? ui.group({ id: 'u.groups', name: 'By group', now: V.things.groupName(got.groups[0].group), kids: groups(app, got) }) : null,
      ui.group({ id: 'u.never', name: 'Not used yet', now: String(got.never.length), kids: never(app, got) }),
      ui.group({
        id: 'u.kept',
        name: 'What is kept',
        now: on ? 'On' : 'Off',
        kids: [
          h('p', { class: 'soft' }, keptWords(signed, devices)),
          ui.control({ kind: 'toggle', id: 'counting', name: 'Count what I use', value: on, set: flip }),
          app.usage.clear && rows.length ? h('button', { class: 'btn', click: () => clear(app).catch(app.fail) }, ui.icon('delete'), 'Clear the counts') : null,
        ],
      }),
    ];
  }
  function start(app) {
    app.usage.on('change', () => {
      if (app.session.get().panel === 'usage') app.ui.refresh();
    });
    app.data.on('ready', () => {
      if (!counting(app)) apply(app);
    });
  }
  const key = (app) => [days, all, counting(app), app.data.signedIn(), app.usage.rows().map((r) => r.updated)];
  V.feature({
    id: 'usage',
    start,
    panel: {
      icon: 'usage',
      name: 'What I use',
      short: 'Usage',
      order: 80,
      help: 'Which tools and commands you use most, and which not yet.',
      make: (app, el) =>
        app.ui.live(
          el,
          () => key(app),
          () => make(app)
        ),
    },
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
