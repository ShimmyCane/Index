/* Drawing on Vellum: the toolchest: every tool and command, in groups, with what it does. Type to look for one. The star
   puts it on the side of the page. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createChest = function (app, ui) {
    const h = V.el;
    const fits = (t, words) => {
      const all = `${t.name} ${t.help} ${V.things.groupName(t.group)}`.toLowerCase();
      return words.every((w) => all.includes(w));
    };
    function card(t, close, again) {
      const can = t.can(),
        on = ui.own.has(t.id),
        key = ui.keyOf ? ui.keyOf(t.id) : '';
      const press = h(
        'button',
        {
          class: 'do',
          'data-command': t.id,
          'aria-pressed': t.toggles ? t.on() : null,
          'aria-disabled': !can,
          click: () => {
            if (!can) {
              ui.toast(`${t.name} cannot be used just now. ${t.o.needs || 'Choose what it is for first.'}`);
              return;
            }
            close();
            app.run(t.id);
          },
        },
        ui.icon(t.icon),
        h('span', { class: 'what' }, h('b', null, t.name, key ? h('kbd', null, key) : null), h('small', null, t.help))
      );
      const star = ui.own.fixed(t.id)
        ? h('span', { class: 'star fixed', title: 'Always on the side' }, ui.icon('pin'))
        : h(
            'button',
            {
              class: 'star',
              'aria-pressed': on,
              'aria-label': on ? `Take ${t.name} off the side` : `Put ${t.name} on the side`,
              click: () => {
                ui.own.toggle(t.id);
                again();
              },
            },
            ui.icon('star')
          );
      return h('div', { class: 'card' }, press, star);
    }
    function show() {
      ui.dialog({
        title: 'Tools',
        wide: true,
        make(el, close) {
          const find = h('input', { class: 'field', type: 'search', placeholder: 'Look for a tool', 'aria-label': 'Look for a tool', input: fill }),
            list = h('div', { class: 'chest' }),
            count = h('span', { class: 'soft' });
          function fill() {
            const words = find.value.toLowerCase().split(/\s+/).filter(Boolean),
              all = V.things.all(app).filter((t) => (!ui.phone() || t.phone) && fits(t, words)),
              top = list.scrollTop;
            const groups = [...new Set(V.things.GROUPS.map((g) => g[0]).concat(all.map((t) => t.group)))];
            list.replaceChildren(
              ...groups
                .map((g) => [g, all.filter((t) => t.group === g)])
                .filter(([, l]) => l.length)
                .map(([g, l]) =>
                  h(
                    'section',
                    null,
                    h('h3', null, V.things.groupName(g)),
                    h(
                      'div',
                      { class: 'cards' },
                      l.map((t) => card(t, close, fill))
                    )
                  )
                )
            );
            if (!all.length) list.append(h('p', { class: 'soft' }, 'Nothing by that name. Try another word.'));
            count.textContent = `${ui.own.list().length} of ${ui.own.MOST} on the side`;
            list.scrollTop = top;
          }
          el.classList.add('full');
          el.append(h('div', { class: 'look' }, find, ui.phone() ? null : count), list);
          list.tabIndex = -1;
          if (!root.matchMedia('(pointer: fine)').matches) list.dataset.first = 'yes'; // no keyboard on the screen until it is asked for
          fill();
        },
      });
    }
    return { show };
  };
})(typeof window !== 'undefined' ? window : globalThis);
