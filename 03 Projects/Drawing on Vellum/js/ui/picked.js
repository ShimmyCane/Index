/* Drawing on Vellum: the one bar over the foot of the table. First what matters most now: with lines or a picture picked,
   what can be done to them; else the choices of the tool in hand; then what can be done to the sheet. What does not fit
   goes under More. If it would lie on what was picked, it goes to the top instead. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createPicked = function (app, ui) {
    const h = V.el,
      bar = root.document.querySelector('#picked'),
      board = root.document.querySelector('#board'),
      control = (ui.control = V.createControls(app, ui));
    let shown = '',
      pickedKey = '',
      rest = [],
      pop = null,
      from = null;

    const optionsOf = (o) => {
      const list = o && o.options ? o.options(app) : [];
      return (list || []).filter(Boolean);
    };
    function commands(p) {
      if (!p.kind) return [];
      const has = (c) =>
        c.on &&
        ([].concat(c.on).includes(p.kind) ||
          (p.stack && !p.items.length && [].concat(c.on).includes('stack')) ||
          (p.kind === 'picture' && [].concat(c.on).includes('items')) ||
          (p.kind !== 'items' && p.kind !== 'picture' && [].concat(c.on).includes('sheet')));
      // what is only for this comes before what is for all; on a trace over a page, turning the page comes first
      // and with one sheet filling the screen, the way out is always in sight
      const rank = (c) => (c.id === 'look.full' && app.session.get().full ? -2 : p.sheet.page && c.group === 'print' ? -1 : [].concat(c.on).includes(p.kind) ? 0 : 1);
      return V.commands
        .list()
        .filter((c) => has(c) && (!ui.phone() || c.phone) && V.commands.can(app, c.id))
        .map((c, i) => ({ c, i }))
        .sort((a, b) => rank(a.c) - rank(b.c) || (a.c.rank || 50) - (b.c.rank || 50) || a.i - b.i)
        .map((q) => q.c);
    }
    function title(p) {
      if (p.items.length > 1) return `${p.items.length} picked`;
      if (p.items.length) return V.items.of(p.items[0]).name;
      return p.sheet ? p.sheet.number || p.sheet.name || V.sheets.kindOf(p.sheet).name : '';
    }
    function parts() {
      const p = app.picked(),
        tool = V.commands.tool(app.session.get().tool),
        hold = ui.phone() ? [] : optionsOf(tool).map((o) => ({ option: o, of: tool.id }));
      const run = commands(p).map((c) => ({ command: c, options: c.options ? optionsOf(c) : null }));
      const items = p.kind === 'items' || p.kind === 'picture';
      return { p, tool, list: items ? run.concat(hold.length ? ['|'] : [], hold) : hold.concat(hold.length && run.length ? ['|'] : [], run) };
    }
    function face(q) {
      if (q === '|') return h('span', { class: 'rule', 'aria-hidden': 'true' });
      if (q.option) return control(q.option);
      const c = q.command,
        on = c.active ? !!c.active(app) : null;
      return h(
        'button',
        { class: 'act', 'data-command': c.id, 'aria-pressed': on, title: c.name, 'aria-label': c.name, click: (e) => press(q, e.currentTarget) },
        ui.icon(c.icon),
        h('span', null, c.short || c.name)
      );
    }
    function press(q, at) {
      from = at;
      app.run(q.command.id);
      from = null;
    }
    // The choices of a command that has nothing to run, at the button that was pressed, or at the bar when it came from a
    // key, Find or the toolchest.
    ui.choices = function (c) {
      if (!optionsOf(c).length) return;
      more(from || (bar.hidden ? board : bar), () => optionsOf(c).map((option) => ({ option })), c.name);
    };
    function more(at, list, head) {
      const make = () =>
        list().map((q) =>
          q === '|'
            ? h('hr')
            : q.option
              ? control(q.option)
              : h(
                  'button',
                  {
                    class: 'row',
                    'data-command': q.command.id,
                    'aria-pressed': q.command.active ? !!q.command.active(app) : null,
                    click: () => {
                      pop.close();
                      press(q, at);
                    },
                  },
                  ui.icon(q.command.icon),
                  h('span', null, q.command.name)
                )
        );
      pop = ui.pop(at, {
        head,
        make,
        closed: () => {
          pop = null;
        },
      });
    }
    const key = (list) =>
      JSON.stringify(
        list.map((q) =>
          q === '|'
            ? q
            : q.option
              ? [q.of, q.option.id, q.option.name, q.option.value, !!q.option.off, (q.option.choices || []).length]
              : [q.command.id, q.command.name, q.command.active && !!q.command.active(app)]
        )
      );

    // Everything is put in, then taken out from the end until it fits.
    function fill(what) {
      const label = title(what.p),
        typing = bar.contains(root.document.activeElement) && root.document.activeElement;
      const held = typing && ((typing.closest('[data-option]') || {}).dataset || typing.dataset || {});
      const kids = what.list.map(face),
        btn = h(
          'button',
          { class: 'act more', 'aria-label': 'More', 'aria-haspopup': 'menu', click: (e) => more(e.currentTarget, () => what.list.slice(what.list.length - rest.length)) },
          ui.icon('more'),
          h('span', null, 'More')
        );
      bar.replaceChildren(
        ...(label ? [h('b', { class: 'of', title: what.p.sheet && !what.p.items.length ? V.sheets.title(what.p.sheet) : null }, label)] : []),
        ...kids,
        btn
      );
      bar.hidden = false;
      const wide = () => bar.scrollWidth > bar.clientWidth + 1;
      btn.hidden = true;
      rest = [];
      if (wide()) {
        btn.hidden = false;
        for (let i = kids.length - 1; i >= 0 && wide(); i--) {
          kids[i].hidden = true;
          rest.unshift(what.list[i]);
        }
        const last = kids.length - rest.length - 1;
        if (what.list[last] === '|') kids[last].hidden = true;
        if (rest[0] === '|') rest.shift();
      }
      if (held && (held.option || held.command)) {
        const q = bar.querySelector(
          held.option
            ? `[data-option="${held.option}"] button, [data-option="${held.option}"] input, button[data-option="${held.option}"]`
            : `[data-command="${held.command}"]`
        );
        if (q && !q.closest('[hidden]')) q.focus();
      }
    }
    // Lines or a picture under the bar, with room over them: the bar goes to the top. Looked at when the pick changes only.
    function settle(p) {
      const now = p.items.map((i) => i.id).join() || (p.sheet && p.sheet.id) || '';
      if (now === pickedKey) return;
      pickedKey = now;
      bar.dataset.at = 'foot';
      const b = p.items.length && app.board && V.items.bounds(p.items);
      if (!b) return;
      const y = [b[1], b[3]].map((v) => app.board.toScreen(p.sheet, b[0], v)[1]),
        t = board.getBoundingClientRect().top,
        r = bar.getBoundingClientRect();
      if (Math.max(...y) + t > r.top - 8 && Math.min(...y) > r.height + 32) bar.dataset.at = 'top';
    }
    function refresh() {
      const what = parts(),
        now = `${what.p.kind}|${title(what.p)}|${root.innerWidth}|${root.document.querySelector('#panel').hidden}|${key(what.list)}`;
      if (!what.list.length) {
        bar.hidden = true;
        shown = '';
        if (pop) pop.close();
        return;
      }
      const box = root.document.activeElement;
      if (now !== shown && !(bar.contains(box) && box.matches('input') && box.type === 'range')) {
        shown = now;
        fill(what);
      }
      settle(what.p);
      if (pop) pop.refresh();
    }
    return { refresh };
  };
})(typeof window !== 'undefined' ? window : globalThis);
