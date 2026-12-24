/* Drawing on Vellum: two helpers every panel uses. ui.live rebuilds a part only when what it shows has changed, and never
   under someone who is typing. ui.group is a heading that opens and closes; which ones are open is kept on the device. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TYPED = 'input:not([type="range"]):not([type="checkbox"]), textarea';
  V.createLive = function (app, ui) {
    const h = V.el,
      doc = root.document;
    // const refresh = live(el, () => key, () => [elements])
    function live(el, key, make) {
      let was;
      return function refresh() {
        const now = JSON.stringify(key());
        if (now === was) return;
        const box = el.contains(doc.activeElement) ? doc.activeElement : null;
        if (box && box.matches(TYPED) && was !== undefined) {
          box.addEventListener('blur', () => ui.refresh(), { once: true });
          return;
        }
        was = now;
        const all = 'button, input, select, textarea, a',
          i = box ? [...el.querySelectorAll(all)].indexOf(box) : -1;
        el.replaceChildren(...[].concat(make()).flat().filter(Boolean));
        const same = i >= 0 && [...el.querySelectorAll(all)][i];
        if (same) same.focus({ preventScroll: true });
      };
    }
    // group({ id, name, now, open, kids }): `now` is said at the right while it is closed.
    function group(o) {
      const kept = ui.pref('groups', {}),
        open = kept[o.id] === undefined ? !!o.open : kept[o.id];
      const inside = h('div', { class: 'in', hidden: !open }, o.kids),
        now = h('span', { class: 'now' }, open ? '' : o.now || '');
      const head = h(
        'button',
        {
          'aria-expanded': open,
          'data-help': o.help || `Opens and closes “${o.name}”.`,
          click: () => {
            const on = inside.hidden;
            inside.hidden = !on;
            now.textContent = on ? '' : o.now || '';
            head.setAttribute('aria-expanded', String(on));
            ui.keep('groups', Object.assign({}, ui.pref('groups', {}), { [o.id]: on }));
          },
        },
        h('span', null, o.name),
        now,
        h('i', { class: 'down' })
      );
      return h('div', { class: 'group' }, head, inside);
    }
    // A command as a button in a panel.
    function press(id, o) {
      const c = V.commands.get(id);
      return (
        c &&
        h(
          'button',
          {
            class: `btn ${(o && o.cls) || ''}`,
            'data-command': id,
            disabled: !V.commands.can(app, id),
            'aria-pressed': c.active ? !!c.active(app) : null,
            click: () => app.run(id),
          },
          ui.icon(c.icon),
          (o && o.name) || c.name
        )
      );
    }
    return { live, group, press };
  };
})(typeof window !== 'undefined' ? window : globalThis);
