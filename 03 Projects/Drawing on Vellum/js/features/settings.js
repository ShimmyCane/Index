/* Drawing on Vellum: settings, behind the gear in the lower right: how the page looks and works, signing in, help, the older
   versions, and starting over. On a phone it is also the way to what has no button there. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TABLES = [
    ['sage', 'Sage', '#dfe9e2'],
    ['maple', 'Maple', '#ecd9b8'],
    ['ivory', 'Ivory', '#f6f0e2'],
    ['none', 'No table', '#eef5f1'],
  ];

  // ---------- signing in ----------
  function signIn(app) {
    const { ui } = app,
      h = ui.el;
    ui.dialog({
      title: 'Sign in',
      make(el, close) {
        const mail = h('input', { class: 'field', id: 'mail', type: 'email', autocomplete: 'username' }),
          pass = h('input', { class: 'field', id: 'pass', type: 'password', autocomplete: 'current-password' });
        const wrong = h('p', { class: 'wrong', role: 'alert' }),
          go = h('button', { class: 'btn main', type: 'submit' }, 'Sign in');
        async function send(e) {
          e.preventDefault();
          go.disabled = true;
          go.textContent = 'Signing in…';
          wrong.textContent = '';
          try {
            await app.data.signIn(mail.value.trim(), pass.value);
            close();
            ui.toast('Signed in. Your work is kept in the database too.');
          } catch (err) {
            if (app.data.signedIn()) {
              close();
              app.fail(err);
              return;
            } // signed in; something after it failed
            wrong.textContent = /invalid|credential|400|401/i.test(err.message) ? 'That email and password do not go together.' : err.message;
            go.disabled = false;
            go.textContent = 'Sign in';
          }
        }
        el.append(
          h('p', { class: 'soft' }, 'For the owner of this page. Everyone else can use it without signing in; their work stays on their device.'),
          h(
            'form',
            { class: 'form', submit: send },
            h('label', { for: 'mail' }, 'Email'),
            mail,
            h('label', { for: 'pass' }, 'Password'),
            pass,
            wrong,
            h('div', { class: 'answers' }, h('button', { class: 'btn', click: close }, 'Cancel'), go)
          )
        );
      },
    });
  }
  // Sends, fetches, and says how it went.
  async function check(app) {
    app.ui.toast('Asking the database…');
    const ok = await app.data.syncNow(),
      s = app.data.status();
    app.ui.toast(ok === false ? `The database did not take everything. ${s.why || s.text || ''}` : `The database answers. ${s.why || s.text || ''}`);
  }
  async function startOver(app) {
    const { ui } = app,
      signed = app.data.signedIn();
    const text = signed
      ? 'Clear this device? Everything in the database stays, and comes back when you sign in again. Work that was not sent yet is lost.'
      : 'Clear this device? Every project, picture and setting here is lost. There is no other copy unless you saved one.';
    if (!(await ui.ask({ text, yes: 'Clear this device', danger: true }))) return;
    if (app.data.startOver) await app.data.startOver();
    else throw new Error('This device could not be cleared from here. Clear the data of this site in the settings of the browser.');
  }

  // ---------- the version log ----------
  async function log(app) {
    const { ui } = app,
      h = ui.el;
    let text = '';
    try {
      const r = await root.fetch('version%20log.md');
      if (r.ok) text = await r.text();
    } catch (e) {
      text = '';
    } // opened from a file: a page may not read its neighbours
    ui.dialog({
      title: 'Version log',
      wide: true,
      make(el) {
        if (!text) {
          el.append(
            h('p', null, 'The log can be read here when the page is on its web site.'),
            h('a', { href: 'version%20log.md', target: '_blank', rel: 'noopener' }, 'Open the file')
          );
          return;
        }
        const lines = text
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l && !/^\|?[\s|:-]+\|?$/.test(l)),
          plain = (l) =>
            l
              .replace(/^#+\s*|^[-*]\s+/, '')
              .replace(/\*\*|`/g, '')
              .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
              .replace(/^\||\|$/g, '')
              .replace(/\s*\|\s*/g, ' · ');
        el.append(...lines.map((l) => (/^#/.test(l) ? h('h3', null, plain(l)) : h('p', { class: 'logged' }, plain(l)))));
      },
    });
  }

  // ---------- the panel ----------
  const flip = (app, id, name, otherwise, say, icon) =>
    app.ui.control({
      kind: 'toggle',
      id,
      name,
      icon,
      say,
      value: app.ui.pref(id, otherwise),
      set: (v) => {
        app.ui.keep(id, v);
        if (app.board) app.board.redraw();
      },
    });
  function look(app) {
    const { ui } = app,
      h = ui.el,
      now = ui.pref('table', 'sage');
    const set = (id) => {
      ui.keep('table', id);
      app.board.redraw();
    };
    const tables = h(
      'div',
      { class: 'tables', role: 'group', 'aria-label': 'Table' },
      TABLES.map(([id, name, c]) =>
        h(
          'button',
          { 'aria-pressed': now === id, 'data-table-choice': id, 'data-help': `Makes the table ${name.toLowerCase()}.`, click: () => set(id) },
          h('span', { style: { background: c } }),
          name
        )
      )
    );
    return [
      h('h3', null, 'Table'),
      tables,
      ui.phone()
        ? null
        : ui.control({
            kind: 'choice',
            id: 'side',
            name: 'Tools on the',
            value: ui.pref('side', 'left'),
            choices: [
              { id: 'left', name: 'Left' },
              { id: 'right', name: 'Right' },
            ],
            set: (v) => ui.keep('side', v),
          }),
      ui.phone()
        ? null
        : flip(app, 'finger', 'Draw with a finger', !root.matchMedia('(any-pointer: fine)').matches, 'Off: a finger moves the table and only the Pencil draws.', 'pencil'),
      flip(app, 'proposals', 'Show proposals in red', false, 
        'Parts the AI proposes show in their own colours, with a red edge while the AI panel is open. This fills them red until you accept them.', 'ai'),
    ];
  }
  function account(app) {
    const { ui } = app,
      h = ui.el,
      s = app.data.status(),
      signed = app.data.signedIn();
    return [
      h('p', { class: 'soft' }, s.why || s.text),
      signed
        ? h(
            'div',
            { class: 'acts' },
            h('button', { class: 'btn', click: () => check(app).catch(app.fail) }, ui.icon('sync'), 'Check the database'),
            h('button', { class: 'btn', click: () => app.data.signOut().catch(app.fail) }, ui.icon('out'), 'Sign out')
          )
        : ui.press('app.signin', { cls: 'main' }),
    ];
  }
  function phoneMore(app) {
    const { ui } = app,
      h = ui.el,
      had = ['app.sheets', 'sheet.previous', 'sheet.next', 'talk', 'note.new', 'app.settings', 'app.find', 'app.help', 'app.welcome', 'app.signin'];
    const list = V.commands.list().filter((c) => c.phone && !had.includes(c.id) && !c.on && c.group !== 'file'),
      panels = V.commands.features().filter((f) => f.panel && ['projects', 'talk', 'usage'].includes(f.id));
    return h(
      'div',
      { class: 'acts' },
      list.map((c) => ui.press(c.id)),
      panels.map((f) => h('button', { class: 'btn', click: () => ui.open(f.id) }, ui.icon(f.panel.icon), f.panel.short || f.panel.name))
    );
  }
  const link = (app, href, name, icon) => app.ui.el('a', { class: 'btn', href, 'data-help': `Goes to “${name}”. Your drawing is kept.` }, app.ui.icon(icon), name);
  function make(app) {
    const { ui } = app,
      h = ui.el,
      count = ui.errors.list().length;
    return [
      ui.phone() ? ui.group({ id: 'g.more', name: 'More', open: true, kids: phoneMore(app) }) : null,
      ui.group({ id: 'g.look', name: 'How it looks and draws', open: true, kids: look(app) }),
      ui.group({ id: 'g.account', name: 'Saving', open: true, now: app.data.signedIn() ? 'Signed in' : 'On this device', kids: account(app) }),
      ui.group({
        id: 'g.help',
        name: 'Help',
        open: true,
        kids: h(
          'div',
          { class: 'acts' },
          ui.press('app.help'),
          ui.press('app.welcome'),
          ui.phone() ? null : ui.press('app.keys'),
          h('button', { class: 'btn', click: () => log(app).catch(app.fail) }, ui.icon('history'), 'Version log')
        ),
      }),
      ui.group({
        id: 'g.links',
        name: 'Other versions and ideas',
        kids: h(
          'div',
          { class: 'acts' },
          link(app, 'v1.7.0/index.html', 'Open V1.7.0', 'history'),
          link(app, 'v0.12/index.html', 'Open V0.12', 'history'),
          link(app, 'ideas/index.html', 'Ideas', 'idea')
        ),
      }),
      ui.group({
        id: 'g.fix',
        name: 'If something is wrong',
        now: count ? `${count} ${count === 1 ? 'error' : 'errors'}` : '',
        kids: [
          ui.control({
            kind: 'toggle',
            id: 'errors',
            name: 'Show errors',
            icon: 'warn',
            value: ui.errors.shown(),
            say: 'A list of what went wrong, at the foot of the page.',
            set: ui.errors.show,
          }),
          h(
            'button',
            { class: 'btn danger', 'data-help': 'Clears this device. It asks first.', click: () => startOver(app).catch(app.fail) },
            ui.icon('delete'),
            'Start over on this device'
          ),
        ],
      }),
      h('p', { class: 'soft version' }, `Drawing on Vellum ${app.BUILD}`),
    ];
  }
  const key = (app) => [
    app.data.signedIn(),
    app.data.status().text,
    app.data.status().why,
    ['table', 'side', 'finger', 'proposals'].map((k) => app.ui.pref(k, '')),
    app.ui.errors.shown(),
    app.ui.errors.list().length,
    app.ui.phone(),
    app.ui.helping && app.ui.helping(),
  ];
  V.command({
    id: 'app.settings',
    name: 'Settings',
    icon: 'settings',
    group: 'app',
    keys: [','],
    phone: true,
    active: (app) => app.session.get().panel === 'settings',
    run: (app) => app.ui.open(app.session.get().panel === 'settings' ? null : 'settings'),
    help: 'The table, which side the tools are on, signing in, help, and the older versions.',
  });
  V.command({
    id: 'app.signin',
    name: 'Sign in',
    icon: 'person',
    group: 'app',
    phone: true,
    when: (app) => !!app.data && !app.data.signedIn(),
    run: signIn,
    help: 'For the owner: keeps the work in the database too, so it is on every device.',
    needs: 'You are signed in.',
  });
  V.feature({
    id: 'settings',
    panel: {
      icon: 'settings',
      name: 'Settings',
      order: 999,
      help: 'The table, the side the tools are on, signing in, help, and the older versions.',
      make: (app, el) =>
        app.ui.live(
          el,
          () => key(app),
          () => make(app)
        ),
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
