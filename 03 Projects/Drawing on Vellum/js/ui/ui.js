/* Drawing on Vellum: the screen round the table, app.ui. It is made from the lists of commands, tools and features, so
   a new one needs no change here. Each bar is in its own file and gives refresh(); all are refreshed together, at most
   once a frame, when the drawing, what is picked, or the saving changes.

   app.ui: el, icon, toast, fail, ask, prompt, menu, dialog, pickFile, copy, open(panel), pref(key, else), keep(key, value),
   phone(), room(), refresh(), errors, chest(). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createUI = function (app) {
    const small = root.matchMedia('(max-width: 599px)'),
      doc = root.document,
      page = doc.documentElement;
    const ui = { el: V.el, icon: V.icon },
      kept = {};
    let parts = [],
      waiting = 0,
      started = false;

    // Preferences are the device's. Before the data is there, what was set in this visit is used.
    // What holds until someone chooses, the same for whoever asks. No pen and no mouse: a finger draws.
    const standard = { finger: !root.matchMedia('(any-pointer: fine)').matches, proposals: false, side: 'left', table: 'sage' };
    ui.pref = (key, other) => {
      let v = kept[key];
      try {
        if (v === undefined && app.data && app.data.prefs) v = app.data.prefs.get(key);
      } catch (e) {
        v = undefined;
      } // the store is not open yet
      return v === undefined || v === null || typeof v.then === 'function' ? (key in standard ? standard[key] : other) : v;
    };
    ui.keep = (key, value) => {
      kept[key] = value;
      if (app.data && app.data.prefs) Promise.resolve(app.data.prefs.set(key, value)).catch(ui.fail);
      ui.look();
      ui.refresh();
    };
    ui.phone = () => small.matches;
    ui.look = () => {
      page.dataset.side = ui.pref('side', 'left');
      page.dataset.size = ui.phone() ? 'phone' : 'full';
      page.dataset.table = ui.pref('table', 'sage');
    };
    ui.copy = async (text, said) => {
      try {
        await root.navigator.clipboard.writeText(text);
        ui.toast(said || 'Copied.');
      } catch (e) {
        // not allowed here: give the words to copy by hand
        const box = V.el('textarea', { class: 'field', rows: 12, readonly: true, value: text, 'aria-label': 'Text to copy', focus: () => box.select() });
        ui.dialog({ title: 'Copy this', make: (el) => el.append(box) });
      }
    };
    ui.open = (id) => app.session.set({ panel: id });
    // How much of the board, in pixels at each edge, is under a bar or a panel now.
    ui.room = () => {
      const board = doc.querySelector('#board').getBoundingClientRect(),
        out = { left: 0, top: 0, right: 0, bottom: 0 };
      const bar = doc.querySelector('#picked'),
        panel = doc.querySelector('#panel');
      if (!bar.hidden && bar.dataset.at !== 'top') out.bottom = Math.max(0, board.bottom - bar.getBoundingClientRect().top);
      if (!panel.hidden && !ui.phone()) {
        const r = panel.getBoundingClientRect();
        if (r.left > board.left + board.width / 2) out.right = Math.max(0, board.right - r.left);
        else out.left = Math.max(0, r.right - board.left);
      }
      return out;
    };
    ui.refreshNow = () => {
      for (const p of parts) {
        try {
          p.refresh();
        } catch (err) {
          ui.fail(err);
        }
      }
    };
    ui.refresh = () => {
      if (waiting || !started) return;
      waiting = root.requestAnimationFrame(() => {
        waiting = 0;
        ui.refreshNow();
      });
    };

    Object.assign(ui, V.createDialogs(app, ui));
    Object.assign(ui, V.createErrors(app, ui));
    Object.assign(ui, V.createLive(app, ui));
    ui.look();
    ui.start = () => {
      const chest = V.createChest(app, ui);
      started = true;
      ui.chest = chest.show;
      ui.look();
      ui.errors.start();
      parts = [V.createTop(app, ui), V.createSide(app, ui), V.createStrip(app, ui), V.createPicked(app, ui)];
      for (const what of ['change', 'open', 'project']) app.doc.on(what, ui.refresh);
      app.session.on('change', ui.refresh);
      const again = () => {
        ui.look();
        ui.refresh();
      };
      for (const what of ['status', 'projects', 'signed', 'ready']) if (app.data && app.data.on) app.data.on(what, again);
      small.addEventListener('change', again);
      root.addEventListener('resize', ui.refresh);
      ui.refreshNow();
    };
    return ui;
  };
})(typeof window !== 'undefined' ? window : globalThis);
