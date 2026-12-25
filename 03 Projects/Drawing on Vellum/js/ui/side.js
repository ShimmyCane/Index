/* Drawing on Vellum: the tools down the side: eight that are always there, then up to ten of your own. On a phone this is
   the bar at the foot: sheets, before, after, talk, note, settings. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const ALWAYS = ['tool:pencil', 'tool:move', 'tool:erase', 'talk', 'sheet.new', 'app.undo', 'look.fit', 'app.tools'],
    MOST = 10;
  const PHONE = ['app.sheets', 'sheet.previous', 'sheet.next', 'talk', 'note.new', 'app.settings'];

  V.createSide = function (app, ui) {
    const h = V.el,
      bar = root.document.querySelector('#tools');
    let shown = '';
    const own = () => {
      const l = ui.pref('own', []);
      return (Array.isArray(l) ? l : []).filter((id) => V.things.of(app, id)).slice(0, MOST);
    };
    ui.own = {
      MOST,
      ALWAYS,
      list: own,
      has: (id) => own().includes(id),
      fixed: (id) => ALWAYS.includes(id),
      // Puts one on the side or takes it off. False when all ten are used.
      toggle(id) {
        const list = own();
        if (!list.includes(id) && list.length >= MOST) {
          ui.toast(`All ${MOST} places are used. Take one off first.`);
          return false;
        }
        ui.keep('own', list.includes(id) ? list.filter((q) => q !== id) : list.concat(id));
        return true;
      },
    };
    const button = (id) => {
      const t = V.things.of(app, id);
      return (
        t && h('button', { class: 'tool', 'data-command': id, 'aria-label': t.name, title: t.name, click: () => app.run(id) }, ui.icon(t.icon), h('span', null, t.short))
      );
    };
    function refresh() {
      const phone = ui.phone(),
        mine = phone ? [] : own(),
        key = JSON.stringify([phone, mine]);
      if (key !== shown) {
        shown = key;
        const held = bar.contains(root.document.activeElement) && root.document.activeElement.dataset.command;
        bar.replaceChildren(...(phone ? PHONE : ALWAYS).map(button).filter(Boolean), ...(mine.length ? [h('hr')] : []), ...mine.map(button));
        const again = held && bar.querySelector(`[data-command="${held}"]`);
        if (again) again.focus();
      }
      for (const b of bar.querySelectorAll('[data-command]')) {
        const t = V.things.of(app, b.dataset.command),
          can = t.can();
        if (t.toggles) b.setAttribute('aria-pressed', String(t.on()));
        b.setAttribute('aria-disabled', String(!can)); // still there to press and to explain, but grey
      }
    }
    return { refresh };
  };
})(typeof window !== 'undefined' ? window : globalThis);
