/* Opening a file, the core commands, keeping the work on this device, and start-up. */
(function () {
  'use strict';
  const UI = SP.ui, V = SP.viewer;
  // IndexedDB: the open file and its log, so a reload or a closed tab loses nothing.
  const db = () => new Promise((yes, no) => { const r = indexedDB.open('shimmypdf', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  const kv = SP.kv = {
    async set(key, value) { const d = await db(); await new Promise((yes, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(value, key); t.oncomplete = yes; t.onerror = () => no(t.error); }); d.close(); },
    async get(key) { const d = await db(); const v = await new Promise((yes, no) => { const r = d.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); d.close(); return v; },
  };
  // SP.doc: { id, name, handle } of the open file.
  SP.doc = null;
  let saving = null;
  const keep = () => {
    clearTimeout(saving);
    saving = setTimeout(async () => {
      if (!SP.doc || SP.doc.temporary) return;
      try {
        await kv.set('log', SP.store.log());
        const extra = V.sources().filter((s) => s !== 'main').map((s) => [s, V.source(s).bytes]);
        await kv.set('extra', extra);
      } catch (e) { SP.err(e); }
    }, 500);
  };
  SP.on('change', (c) => { if (c.source !== 'load') keep(); });
  /* openBytes(bytes: Uint8Array, name, opts). opts: { log, extra:[[id,bytes]], temporary, id }.
     SP.io.prepare(bytes), when present, returns { bytes (to show), log (saved inside the file, or null),
     extra:[[id,bytes]], markups(pages) -> markups read from the file's annotations }. */
  SP.openBytes = async (bytes, name, opts) => {
    opts = opts || {};
    const made = SP.io && SP.io.prepare ? await SP.io.prepare(bytes) : { bytes };
    V.setTool(null); V.reset();
    SP.doc = { id: opts.id || SP.uid('d'), name, temporary: !!opts.temporary };
    const pdf = await V.addSource('main', made.bytes);
    for (const [id, data] of opts.extra || made.extra || []) await V.addSource(id, data);
    const log = opts.log || made.log;
    if (log) SP.store.load(log);
    else {
      SP.store.load([]);
      const pages = [];
      for (let i = 0; i < pdf.numPages; i++) {
        const p = await pdf.getPage(i + 1), v = p.getViewport({ scale: 1 });
        pages.push({ id: 'p' + (i + 1), n: i + 1, src: 'main', index: i, w: v.width, h: v.height, rotate: 0 });
      }
      const marks = made.markups ? await made.markups(pages) : [];
      SP.store.tx((t) => { pages.forEach((p) => t.put('page:' + p.id, p)); marks.forEach((m) => t.put('mk:' + m.id, m)); }, { base: true });
    }
    V.layout(); V.refresh(); UI.use('select'); V.fit();
    UI.status(`${name}: ${SP.store.pages().length} pages`);
    if (!SP.doc.temporary) {
      try { await kv.set('file', { id: SP.doc.id, name, bytes: made.bytes }); keep(); } catch (e) { SP.err(e); }
    }
    SP.emit('opened', SP.doc);
  };
  SP.openFile = async (file) => SP.openBytes(new Uint8Array(await file.arrayBuffer()), file.name);

  UI.command({ id: 'file.open', order: -1, label: 'Open PDF…', menu: 'File', key: 'mod+o', run: () => document.getElementById('openInput').click() });
  UI.command({ id: 'edit.undo', order: -1, label: 'Undo', menu: 'Edit', key: 'mod+z', run: () => SP.store.undo(), enabled: () => SP.store.canUndo() });
  UI.command({ id: 'edit.redo', order: -1, label: 'Redo', menu: 'Edit', key: 'mod+shift+z', run: () => SP.store.redo(), enabled: () => SP.store.canRedo() });
  UI.command({ id: 'view.in', order: -1, label: 'Zoom in', menu: 'View', key: 'mod+=', run: () => V.zoom(V.zoom() * 1.25) });
  UI.command({ id: 'view.out', order: -1, label: 'Zoom out', menu: 'View', key: 'mod+-', run: () => V.zoom(V.zoom() / 1.25) });
  UI.command({ id: 'view.fit', order: -1, label: 'Fit page', menu: 'View', key: 'mod+0', run: () => V.fit() });
  UI.tool({ id: 'pan', icon: '✋', label: 'Pan', key: 'h', pan: true, cursor: 'grab' });

  // Page panel: thumbnails, drawn as they scroll into sight.
  UI.panel({ id: 'pages', side: 'left', title: 'Pages', icon: '▤', mount(body) {
    const h = UI.h;
    let watch = null;
    const draw = () => {
      if (watch) watch.disconnect();
      body.textContent = '';
      watch = new IntersectionObserver((es) => es.forEach(async (en) => {
        if (!en.isIntersecting) return;
        watch.unobserve(en.target);
        const p = SP.store.get('page:' + en.target.dataset.page);
        if (p) { try { await V.renderCanvas(p, 120 / p.w, en.target.querySelector('canvas')); } catch (e) { if (e.name !== 'RenderingCancelledException') SP.err(e); } }
      }));
      SP.store.pages().forEach((p, i) => {
        const item = h('button', { type: 'button', class: 'thumb', 'data-page': p.id, 'aria-current': String(p.id === V.current()), onclick: () => V.goTo(p.id) }, h('canvas', { width: 120, height: Math.round(120 * p.h / p.w) }), h('span', null, p.label || String(i + 1)));
        body.append(item); watch.observe(item);
      });
    };
    SP.on('change', (c) => { if (c.keys.some((k) => k.startsWith('page:'))) draw(); });
    SP.on('page', (id) => body.querySelectorAll('.thumb').forEach((t) => t.setAttribute('aria-current', String(t.dataset.page === id))));
  } });

  document.addEventListener('DOMContentLoaded', async () => {
    V.init(); UI.build();
    const input = document.getElementById('openInput');
    input.addEventListener('change', () => { if (input.files[0]) SP.openFile(input.files[0]).catch(SP.err); input.value = ''; });
    const view = document.getElementById('view');
    view.addEventListener('dragover', (e) => e.preventDefault());
    view.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) SP.openFile(f).catch(SP.err); });
    SP.emit('ready');
    if (!/[#&](share|edit)=/.test(location.hash)) {
      try {
        const last = await kv.get('file');
        if (last && !SP.doc) await SP.openBytes(last.bytes, last.name, { id: last.id, log: await kv.get('log'), extra: await kv.get('extra') });
      } catch (e) { SP.err(e); }
    }
    document.body.dataset.ready = '1';
  });
})();
