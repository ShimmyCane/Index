/* Drawing on Vellum: the bar at the top: back to the home page, the project, Find, and whether the work is saved. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const LEVEL = { saved: 'Saved', local: 'On this device', issue: 'Not saved' };
  V.createTop = function (app, ui) {
    const h = V.el,
      bar = root.document.querySelector('#top');
    const name = h('b'),
      light = h('span', { class: 'light', 'aria-hidden': 'true' }),
      words = h('span', { class: 'word' });
    const home = h(
      'a',
      { class: 'plain home', href: '../../index.html', 'aria-label': 'Home page', 'data-help': 'Goes back to the home page. Your drawing is kept.' },
      ui.icon('back')
    );
    const project = h(
      'button',
      { class: 'project', 'aria-haspopup': 'menu', 'data-help': 'The open project. Press it for a new one, another one, its name, and files.', click: files },
      name,
      h('i', { class: 'down' })
    );
    const find = h(
      'button',
      { class: 'plain find', 'data-command': 'app.find', 'aria-label': 'Find', click: () => app.run('app.find') },
      ui.icon('find'),
      h('span', { class: 'word' }, 'Find')
    );
    const save = h(
      'button',
      { class: 'plain save', 'data-help': 'Green: everything is saved. Yellow: it is on this device, and waits to be sent. Red: something needs you.', click: saving },
      light,
      words
    );
    const build = h('span', { class: 'build', title: 'The version of this page' }, `V${app.BUILD}`);
    bar.append(home, project, h('span', { class: 'gap' }), find, save, build);
    const status = () => (app.data && app.data.status && app.data.status()) || { level: 'local', text: '' };

    function files() {
      const row = (c) => ({ name: c.name, icon: c.icon, off: !V.commands.can(app, c.id), run: () => app.run(c.id) });
      const list = V.commands
        .list()
        .filter((c) => c.group === 'file' && !c.on && (!ui.phone() || c.phone))
        .map(row);
      const panel = V.commands.features().find((f) => f.id === 'projects' && f.panel);
      if (panel && !list.length) {
        ui.open('projects');
        return;
      }
      ui.menu(project, [panel && { name: 'All projects', icon: panel.panel.icon, run: () => ui.open('projects') }, ...list]);
    }
    function saving() {
      const s = status(),
        signed = app.data.signedIn && app.data.signedIn(),
        can = V.commands.get('app.signin');
      ui.menu(save, [
        { head: s.why || s.text || LEVEL[s.level] },
        signed && {
          name: 'Send it now',
          icon: 'sync',
          run: () =>
            Promise.resolve(app.data.syncNow())
              .then(() => ui.toast(status().text || 'Saved.'))
              .catch(app.fail),
        },
        !signed && can && { name: 'Sign in', icon: 'person', say: 'To keep it in the database too', run: () => app.run('app.signin') },
        { name: 'Settings', icon: 'settings', run: () => app.run('app.settings') },
      ]);
    }
    function refresh() {
      const p = app.doc.project(),
        s = status(),
        level = LEVEL[s.level] ? s.level : 'local';
      name.textContent = (p && p.name) || 'Drawing on Vellum';
      root.document.title = p && p.name ? `${p.name} · Drawing on Vellum` : 'Drawing on Vellum';
      light.dataset.level = level;
      words.textContent = LEVEL[level];
      save.setAttribute('aria-label', `${LEVEL[level]}. ${s.why || s.text || ''}`.trim());
      save.title = s.why || s.text || LEVEL[level];
    }
    return { refresh };
  };
})(typeof window !== 'undefined' ? window : globalThis);
