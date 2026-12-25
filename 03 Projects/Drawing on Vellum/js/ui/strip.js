/* Drawing on Vellum: the thin strip of panels on the other edge, and the panel that is open. One at a time, none at first.
   Settings stays in the lower right. A feature gives { icon, name, order, make(app, el), quiet, count }: count(app) is a
   number shown on its button; a quiet one is not on the
   strip; a command opens it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createStrip = function (app, ui) {
    const h = V.el,
      bar = root.document.querySelector('#strip'),
      box = root.document.querySelector('#panel');
    const list = V.commands
      .features()
      .filter((f) => f.panel)
      .sort((a, b) => (a.panel.order || 50) - (b.panel.order || 50));
    let open = null,
      again = null;
    const toggle = (id) => ui.open(app.session.get().panel === id ? null : id);
    const buttons = list
      .filter((f) => !f.panel.quiet)
      .map((f) =>
        h(
          'button',
          {
            class: `tool ${f.id === 'settings' ? 'gear' : ''}`,
            'data-panel': f.id,
            title: f.panel.name,
            'aria-label': f.panel.name,
            'data-help': f.panel.help || `Opens “${f.panel.name}”. Press again to close it.`,
            click: () => toggle(f.id),
          },
          ui.icon(f.panel.icon),
          h('span', null, f.panel.short || f.panel.name)
        )
      );
    const gear = buttons.filter((b) => b.dataset.panel === 'settings'),
      rest = buttons.filter((b) => b.dataset.panel !== 'settings');
    bar.append(h('div', { class: 'panels' }, rest), ...gear);

    function show(id) {
      const f = list.find((q) => q.id === id),
        was = open;
      open = f ? id : null;
      again = null;
      box.hidden = !f;
      root.document.documentElement.dataset.panel = f ? 'open' : 'none';
      box.replaceChildren();
      if (!f) {
        const b = was && bar.querySelector(`[data-panel="${was}"]`);
        if (b && root.document.activeElement === root.document.body) b.focus({ preventScroll: true });
        return;
      }
      const body = h('div', { class: 'body', 'data-panel-body': id });
      box.setAttribute('aria-label', f.panel.name);
      box.append(
        h(
          'header',
          null,
          ui.icon(f.panel.icon),
          h('h2', null, f.panel.name),
          h('button', { class: 'plain', 'aria-label': `Close ${f.panel.name}`, click: () => ui.open(null) }, ui.icon('close'))
        ),
        body
      );
      again = f.panel.make(app, body) || null;
    }
    function refresh() {
      const want = app.session.get().panel;
      if ((want || null) !== open) {
        try {
          show(want);
        } catch (err) {
          app.fail(err);
        }
      }
      for (const b of buttons) {
        const f = list.find((q) => q.id === b.dataset.panel),
          n = f.panel.count ? f.panel.count(app) : 0;
        b.setAttribute('aria-pressed', String(b.dataset.panel === open));
        b.dataset.count = n || '';
        b.setAttribute('aria-label', n ? `${f.panel.name}, ${n} waiting` : f.panel.name);
      }
      if (again && !box.hidden) again();
    }
    app.doc.on('open', () => {
      if (open) show(open);
    });
    return { refresh };
  };
})(typeof window !== 'undefined' ? window : globalThis);
