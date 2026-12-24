/* Drawing on Vellum: tutorial mode. Every button that shows gets a small i; a tap then says what it does and presses
   nothing. The words come from the tool, command or panel itself, so they are written once. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const PRESS = 'button, a, input, select, textarea, label';
  let on = false,
    card = null,
    bar = null;

  // { name, text, key } for what was touched. `el` is inside a bar, a panel or a menu.
  function words(app, el) {
    const at = el.closest('[data-command], [data-panel], [data-option], [data-key], [data-help]') || el,
      d = at.dataset;
    const thing = d.command && V.things.of(app, d.command);
    if (thing) return { name: thing.name, text: thing.help, key: app.ui.keyOf(d.command) };
    if (d.panel) {
      const f = V.commands.feature(d.panel);
      return { name: f.panel.name, text: at.dataset.help };
    }
    const name = (el.getAttribute('aria-label') || at.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (d.option) {
      const o = optionOf(app, d.option),
        tool = V.commands.tool(app.session.get().tool);
      return { name: o ? o.name : name, text: (o && o.say) || `A choice of “${tool ? tool.name : 'this'}”. Press it to change “${o ? o.name.toLowerCase() : name}”.` };
    }
    if (d.key) return { name, text: 'Tap it, then press the key you want for it.' };
    return { name: name || 'This', text: d.help || el.title || 'Part of this panel. Turn the tutorial off to use it.' };
  }
  function optionOf(app, id) {
    const from = [V.commands.tool(app.session.get().tool), ...V.commands.list()];
    for (const c of from) {
      const o = c && c.options && (c.options(app) || []).find((q) => q && q.id === id);
      if (o) return o;
    }
    return null;
  }
  function explain(app, el) {
    const h = app.ui.el,
      w = words(app, el);
    close();
    el.classList.add('explained');
    card = h('div', { class: 'menu explain', role: 'status', 'data-of': w.name }, h('b', null, w.name, w.key ? h('kbd', null, w.key) : null), h('p', null, w.text));
    card.el = el;
    root.document.querySelector('#over').append(card);
    app.ui.place(card, el);
  }
  function close() {
    if (card) {
      card.el.classList.remove('explained');
      card.remove();
      card = null;
    }
  }

  function hear(app) {
    const mine = (e) => {
      const el = e.target.closest && e.target.closest(PRESS);
      return on && el && !el.closest('.tutorial, #board') ? el : null;
    };
    for (const what of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'change', 'input']) {
      root.addEventListener(
        what,
        (e) => {
          if (mine(e)) {
            e.stopPropagation();
            if (what === 'mousedown') e.preventDefault();
          } else if (on && card && what === 'pointerdown' && !card.contains(e.target)) close();
        },
        true
      );
    }
    root.addEventListener(
      'click',
      (e) => {
        const el = mine(e);
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        explain(app, el);
      },
      true
    );
  }
  function set(app, want) {
    const h = app.ui.el;
    on = want;
    close();
    root.document.documentElement.dataset.help = on ? 'on' : 'off';
    if (bar) {
      bar.remove();
      bar = null;
    }
    if (on) {
      bar = h(
        'div',
        { class: 'tutorial', role: 'status' },
        app.ui.icon('help'),
        h('span', null, 'Tap a button to see what it does.'),
        h('button', { class: 'btn', click: () => set(app, false) }, 'Done')
      );
      root.document.body.append(bar);
    }
    app.ui.refresh();
  }
  V.command({
    id: 'app.help',
    name: 'Tutorial',
    icon: 'help',
    group: 'app',
    phone: true,
    active: () => on,
    help: 'Tap any button to read what it does. Nothing is pressed until you turn this off.',
    run: (app) => set(app, !on),
  });
  V.feature({
    id: 'help',
    start(app) {
      app.ui.helping = () => on;
      hear(app);
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
