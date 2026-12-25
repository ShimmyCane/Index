/* Drawing on Vellum: the library of sketch details, read only. One goes on the sheet at its true size, as lines, words and
   hatches like any others. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // The window a detail needs: as it is if it fits, wider if not, and fitted round it on an empty sheet.
  function windowFor(s, b, empty) {
    const w = s.window,
      W = b[2] - b[0],
      H = b[3] - b[1],
      pad = Math.max(W, H) * 0.1;
    if (empty) return V.sheets.shape({ u0: -W / 2 - pad, v0: -H / 2 - pad, w: W + 2 * pad, h: H + 2 * pad }, V.sheets.aspect(s));
    if (W <= w.w && H <= w.h) return w;
    const box = { u0: w.u0 + w.w / 2 - W / 2 - pad, v0: w.v0 + w.h / 2 - H / 2 - pad, w: W + 2 * pad, h: H + 2 * pad };
    return V.sheets.cover([w, box], V.sheets.aspect(s));
  }
  function place(app, row) {
    const got = V.details.convert(row),
      was = app.sheet();
    if (!got.items.length) {
      app.toast(`“${row.name || 'That detail'}” has nothing in it that can be put on a sheet.`);
      return;
    }
    const number = V.numbers.next(
      app.doc
        .sheets()
        .map((q) => q.number)
        .filter(Boolean)
    );
    const s = was && V.sheets.isDrawing(was) ? was : V.sheetWork.add(app, 'New sheet', { number, kind: 'detail', name: row.name });
    const b = V.items.bounds(got.items),
      had = app.doc.items(s.id),
      win = windowFor(s, b, !had.length && !s.model),
      group = V.uid('g'),
      ids = [];
    const du = win.u0 + win.w / 2 - (b[0] + b[2]) / 2,
      dv = win.v0 + win.h / 2 - (b[1] + b[3]) / 2;
    let z = had.reduce((n, i) => Math.max(n, i.z || 0), 0);
    app.doc.change('Insert a detail', (tx) => {
      if (win !== s.window) for (const [id, f] of V.sheets.together(app.doc.sheets(), s, { window: win, placed: true })) tx.patch('sheets', id, f);
      for (const i of got.items) {
        const id = V.uid('i');
        ids.push(id);
        tx.put('items', Object.assign(V.items.transform(i, { du, dv }), { id, sheet: s.id, z: ++z, group, from: row.id }));
      }
    });
    if (V.commands.tool('select') && !app.ui.phone()) app.session.set({ tool: 'select' });
    app.session.set({ sheet: s.id, items: ids });
    const size = `${V.units.format(b[2] - b[0])} by ${V.units.format(b[3] - b[1])}`,
      left = got.left ? ` ${got.left} of its parts could not be brought.` : '';
    app.toast(`“${row.name}” is on ${V.sheets.title(s)} at true size, ${size}.${left}`);
  }
  const picture = (src) => (/^(data:image\/|https:)/.test(src || '') ? src : null);

  const has = (r, words) => {
    const all = `${r.name} ${[].concat(r.tags || []).join(' ')}`.toLowerCase();
    return words.every((w) => all.includes(w));
  };
  async function take(app, r, close) {
    const row = await app.data.cloud.sketch(r.id);
    close();
    if (!row) throw new Error(`“${r.name}” is not in the library any more.`);
    place(app, row);
  }
  function card(app, r, close) {
    const h = app.ui.el,
      thumb = picture(r.thumb) ? h('img', { src: r.thumb, alt: '', loading: 'lazy' }) : app.ui.icon('detail');
    const press = (e) => {
      e.currentTarget.disabled = true;
      take(app, r, close).catch((err) => {
        close();
        app.fail(err);
      });
    };
    return h('button', { class: 'detail', click: press }, h('span', { class: 'thumb' }, thumb), h('b', null, r.name || 'No name'), h('small', null, r.scale || 'No scale'));
  }
  function fillLibrary(app, el, close) {
    const h = app.ui.el,
      list = h('div', { class: 'chest library' }),
      say = (t) => list.replaceChildren(h('p', { class: 'soft' }, t));
    const find = h('input', { class: 'field', type: 'search', placeholder: 'A name or a tag', 'aria-label': 'Look for a detail', input: () => fill() });
    let rows = [];
    function fill() {
      const words = find.value.toLowerCase().split(/\s+/).filter(Boolean),
        found = rows.filter((r) => has(r, words));
      if (found.length)
        list.replaceChildren(
          h(
            'div',
            { class: 'details' },
            found.map((r) => card(app, r, close))
          )
        );
      else say(rows.length ? 'Nothing by that name.' : 'The library is empty.');
    }
    el.classList.add('full');
    el.append(h('div', { class: 'look' }, find), list);
    say('Reading the library…');
    const failed = (err) => {
      say('The library could not be read just now.');
      app.fail(err);
    };
    app.data.cloud.sketches().then((got) => {
      rows = got;
      fill();
    }, failed);
  }
  function open(app) {
    if (!app.data.signedIn()) app.toast('The library is in your database. Sign in first, in settings.');
    else app.ui.dialog({ title: 'Sketch details', wide: true, make: (el, close) => fillLibrary(app, el, close) });
  }
  V.command({
    id: 'detail.insert',
    name: 'Insert a sketch detail',
    short: 'Detail',
    icon: 'detail',
    group: 'insert',
    run: open,
    help: 'Puts a detail from your sketch library on the sheet, at its true size. You need to be signed in.',
  });
  V.placeDetail = place;
})(typeof window !== 'undefined' ? window : globalThis);
