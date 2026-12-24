/* Drawing on Vellum: pictures under the lines. From a file, the camera, a paste or a drop. A picture is made smaller if it
   is large, and is drawn again as it is kept, so where and when a photo was taken is dropped. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 2000,
    PNG = 1.5 * 1024 * 1024,
    S = V.sheets;
  const isPicture = (f) => /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif|avif|svg)$/i.test(f.name || '');
  const nameOf = (f) =>
    String(f.name || '')
      .replace(/\.[a-z0-9]+$/i, '')
      .slice(0, 80) || 'Picture';

  // { blob, w, h }: at most 2000 px on its long side. A drawing saved as PNG stays PNG if that is small; the rest are JPEG.
  async function prepare(file) {
    const url = URL.createObjectURL(file),
      img = new Image();
    try {
      img.src = url;
      await img.decode().catch(() => {
        throw new Error(`“${nameOf(file)}” could not be opened. Try a JPEG or a PNG.`);
      });
      const w0 = img.naturalWidth || 1000,
        h0 = img.naturalHeight || 1000,
        k = Math.min(1, MOST / Math.max(w0, h0)),
        c = root.document.createElement('canvas');
      c.width = Math.max(1, Math.round(w0 * k));
      c.height = Math.max(1, Math.round(h0 * k));
      const ctx = c.getContext('2d'),
        as = (type, q) => new Promise((done) => c.toBlob(done, type, q));
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let blob = /png|svg|gif|webp/.test(file.type) ? await as('image/png') : null;
      if (!blob || blob.size > PNG) {
        // JPEG has no see-through: white paper goes behind it
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        blob = await as('image/jpeg', 0.86);
      }
      if (!blob) throw new Error('This device could not keep that picture. Try a smaller one.');
      return { blob, w: c.width, h: c.height, name: nameOf(file) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Under every line, over the other pictures.
  function under(items) {
    const z = (l) => l.map((i) => i.z || 0),
      pics = z(items.filter((i) => i.kind === 'picture')),
      lines = z(items.filter((i) => i.kind !== 'picture'));
    const top = pics.length ? Math.max(...pics) : -Infinity,
      low = lines.length ? Math.min(...lines) : Infinity;
    if (low === Infinity) return top === -Infinity ? 1 : top + 1;
    return top < low && top !== -Infinity ? (top + low) / 2 : low - 1;
  }
  // Where it goes: round the point it was dropped on, else in the middle, each one after the first a step on.
  function box(win, p, n, at, part) {
    const ratio = p.w / p.h,
      w = Math.min((part || 0.6) * win.w, (part || 0.8) * win.h * ratio),
      h = w / ratio,
      step = at ? 0 : Math.min(win.w, win.h) * 0.04 * (n % 8);
    const c = at || [win.u0 + win.w / 2, win.v0 + win.h / 2];
    return { u: c[0] - w / 2 + step, v: c[1] - h / 2 + step, w, h };
  }
  const usable = (s) => !!s && S.isDrawing(s) && !s.locked;
  const fresh = (app) =>
    V.sheetWork.add(app, 'New sheet', {
      number: V.numbers.next(
        app.doc
          .sheets()
          .map((s) => s.number)
          .filter(Boolean)
      ),
      kind: 'sketch',
    });

  function put(app, tx, sheet, p, place) {
    const id = V.uid('i'),
      media = app.data.media.put(p.blob, { id: V.uid('m'), sheet: sheet.id, kind: 'picture', name: p.name, tx });
    tx.put('items', Object.assign({ id, sheet: sheet.id, kind: 'picture', media: media.id, name: p.name, opacity: 1, z: under(tx.items(sheet.id)) }, place));
    return id;
  }
  // Puts files on a sheet. to: { sheet, at: [u, v] } when dropped on one.
  async function insert(app, files, to) {
    const list = [...files].filter(isPicture),
      ready = [],
      ids = [];
    if (!list.length) {
      if (files.length) app.toast('That is not a picture. Try a JPEG or a PNG.');
      return [];
    }
    for (const f of list) {
      try {
        ready.push(await prepare(f));
      } catch (err) {
        app.fail(err);
      }
    }
    if (!ready.length) return [];
    const drop = to && usable(to.sheet) ? to : null,
      own = usable(app.sheet()) ? app.sheet() : null,
      sheet = (drop && drop.sheet) || own || fresh(app);
    const count = app.doc.items(sheet.id).filter((i) => i.kind === 'picture').length;
    app.doc.change(ready.length > 1 ? 'Insert pictures' : 'Insert a picture', (tx) =>
      ready.forEach((p, i) => ids.push(put(app, tx, sheet, p, box(sheet.window, p, count + i, drop && !i ? drop.at : null))))
    );
    pick(app, sheet.id, ids);
    return ids;
  }
  function pick(app, sheet, ids) {
    if (V.commands.tool('select') && !app.ui.phone()) app.session.set({ tool: 'select' });
    app.session.set({ sheet, items: ids.slice(-1) });
  }
  // The picture fills a sheet of its own, and the sheet in use is laid over it, to trace.
  async function underlay(app) {
    const over = app.sheet(),
      [file] = await app.ui.pickFile({ accept: 'image/*' });
    if (!file) return;
    const p = await prepare(file),
      win = over.window,
      id = V.uid('s');
    const s = S.make({
      id,
      kind: 'sketch',
      name: p.name,
      x: over.x,
      y: over.y,
      w: over.w,
      h: over.h,
      z: S.topZ(app.doc.sheets()) + 1,
      placed: true,
      window: Object.assign({}, win),
    });
    app.doc.change('Underlay', (tx) => {
      tx.put('sheets', s);
      put(app, tx, s, p, box(win, p, 0, null, 0.94));
      for (const [q, f] of S.lay(tx.sheets(), over, tx.get('sheets', id))) tx.patch('sheets', q, f);
    });
    app.toast(`${S.title(over) || 'The sheet'} lies over “${p.name}”. Draw on it to trace.`);
  }

  // ---------- what can be done to one ----------
  const one = (app) => {
    const p = app.picked();
    return p.kind === 'picture' ? p.items[0] : null;
  };
  const change = (app, name, f, join) => {
    const i = one(app);
    if (i) app.doc.change(name, (tx) => tx.patch('items', i.id, f), join && { join: `${join}:${i.id}` });
  };
  function order(app, way) {
    const it = one(app),
      list = app.doc.items(it.sheet).filter((i) => i.kind === 'picture'),
      by = list[list.indexOf(it) + way];
    if (!by) {
      app.toast(way > 0 ? 'It is already over the other pictures.' : 'It is already under the other pictures.');
      return;
    }
    const a = it.z || 0,
      b = by.z || 0;
    app.doc.change('Order of pictures', (tx) => {
      tx.patch('items', it.id, { z: a === b ? b + way * 0.5 : b });
      if (a !== b) tx.patch('items', by.id, { z: a });
    });
  }
  function options(app) {
    const i = one(app);
    if (!i) return [];
    const width = (w) => {
        if (w > 0) change(app, 'Width of a picture', { w, h: (w * i.h) / i.w });
      },
      fade = (v) => change(app, 'See through a picture', { opacity: v / 100 }, 'fade');
    return [
      { kind: 'length', id: 'width', name: 'Width', value: i.w, say: 'How wide the picture is on the sheet. Its shape is kept.', set: width },
      {
        kind: 'slider',
        id: 'fade',
        name: 'Strength',
        value: Math.round((i.opacity === undefined ? 1 : i.opacity) * 100),
        min: 10,
        max: 100,
        step: 5,
        unit: '%',
        say: 'How strongly the picture shows under your lines.',
        set: fade,
      },
    ];
  }
  function remove(app) {
    const i = one(app);
    app.doc.change('Remove a picture', (tx) => {
      tx.remove('items', i.id);
      app.data.media.remove(tx, i.media);
    });
    app.session.set({ items: [] });
  }
  const its = { on: ['picture'], when: (app) => !!one(app), group: 'item', needs: 'Pick a picture first.' };
  const list = [
    [
      'picture.insert',
      'Insert a picture',
      'picture',
      'Puts a photo or a picture on the sheet, under your lines. You can also paste one, or drop it on a sheet.',
      async (app) => insert(app, await app.ui.pickFile({ accept: 'image/*', many: true })),
      { keys: ['I'], short: 'Picture' },
    ],
    [
      'picture.camera',
      'Take a photo',
      'camera',
      'Opens the camera and puts the photo on the sheet, under your lines.',
      async (app) => insert(app, await app.ui.pickFile({ accept: 'image/*', camera: true })),
      { short: 'Photo' },
    ],
    [
      'picture.underlay',
      'Trace over a picture',
      'underlay',
      'Puts a picture on a sheet of its own, and lays the sheet in use over it, to trace.',
      underlay,
      { when: (app) => usable(app.sheet()), needs: 'Choose a drawing first.', short: 'Underlay' },
    ],
    [
      'picture.look',
      'Width and strength',
      'size',
      'How wide the picture is, and how strongly it shows under your lines.',
      undefined,
      Object.assign({ options, short: 'Width', rank: 10 }, its),
    ],
    [
      'picture.over',
      'Over the other pictures',
      'to-front',
      'Brings the picture up, over the next one.',
      (app) => order(app, 1),
      Object.assign({ short: 'Over', rank: 11 }, its),
    ],
    [
      'picture.below',
      'Under the other pictures',
      'to-back',
      'Sends the picture down, under the next one.',
      (app) => order(app, -1),
      Object.assign({ short: 'Under', rank: 12 }, its),
    ],
    ['picture.remove', 'Remove the picture', 'delete', 'Takes the picture off the sheet. Undo brings it back.', remove, Object.assign({ short: 'Remove', rank: 13 }, its)],
  ];
  for (const [id, name, icon, help, run, more] of list) V.command(Object.assign({ id, name, icon, help, run, group: 'file' }, more));

  // ---------- pasted and dropped ----------
  function start(app) {
    const typing = (t) => t && t.closest && t.closest('input, textarea, select');
    root.addEventListener('paste', (e) => {
      const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter(isPicture);
      if (!files.length || typing(e.target) || app.ui.busy()) return;
      e.preventDefault();
      app.usage.count('picture.insert');
      insert(app, files).catch(app.fail);
    });
    const files = (e) => [...((e.dataTransfer && e.dataTransfer.items) || [])].some((i) => i.kind === 'file');
    root.addEventListener('dragover', (e) => {
      if (files(e)) e.preventDefault();
    }); // or the browser would leave the page for the file
    root.addEventListener('drop', (e) => {
      if (!files(e)) return;
      e.preventDefault();
      const pics = [...e.dataTransfer.files].filter(isPicture),
        r = app.board.el.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top,
        hit = app.board.hit(x, y);
      if (pics.length) {
        app.usage.count('picture.insert');
        insert(app, pics, hit && { sheet: hit.sheet, at: app.board.toSheet(hit.sheet, x, y).slice(0, 2) }).catch(app.fail);
      }
    });
  }
  V.pictures = { prepare, insert, under, box, isPicture };
  V.feature({ id: 'pictures', start });
})(typeof window !== 'undefined' ? window : globalThis);
