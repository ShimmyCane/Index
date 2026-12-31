/* Pages one under the other. Only pages near the screen are drawn on canvas, so a 200 page set stays light.
   Over each page: an SVG in page points with two layers, "marks" (from the store) and "hud" (the active tool's). */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const sources = new Map(), shown = new Map();   // source id -> { bytes, pdf }; page id -> { el, canvas, svg, marks, hud, key, visible }
  let zoom = 1, current = null, tool = null, watcher = null;
  const V = SP.viewer = {};
  const main = () => document.getElementById('view');
  const holder = () => document.getElementById('pages');
  const el = (name, attrs, parent) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  V.svgEl = el;
  // Draws primitives into an SVG group.
  V.draw = (parent, prims) => prims.forEach((p) => {
    if (p.k === 'path') el('path', { d: p.d, stroke: p.stroke || 'none', 'stroke-width': p.width, fill: p.fill || 'none', 'stroke-dasharray': p.dash ? p.dash.join(' ') : null, opacity: p.opacity, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, parent);
    else if (p.k === 'text') {
      const t = el('text', { x: p.x, y: p.y, 'font-size': p.size, fill: p.color, 'text-anchor': p.anchor || 'start', 'font-family': 'Helvetica, Arial, sans-serif', 'font-weight': p.bold ? 700 : 400, transform: p.rotate ? `rotate(${p.rotate} ${p.x} ${p.y})` : null }, parent);
      t.textContent = p.text;
    } else if (p.k === 'image') el('image', { x: p.x, y: p.y, width: p.w, height: p.h, href: p.href, opacity: p.opacity, preserveAspectRatio: 'none' }, parent);
  });
  V.addSource = async (id, bytes) => {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
    const copy = bytes.slice(0);      // pdf.js takes the buffer it is given
    const pdf = await pdfjsLib.getDocument({ data: copy, isEvalSupported: false }).promise;
    sources.set(id, { bytes, pdf });
    return pdf;
  };
  V.source = (id) => sources.get(id) || null;
  V.sources = () => [...sources.keys()];
  V.reset = () => { sources.forEach((s) => s.pdf.destroy()); sources.clear(); shown.clear(); holder().textContent = ''; current = null; SP.selection.set([]); };
  // The pdf.js page and its viewport at a given scale, for a page record { src, index, rotate }.
  V.pdfPage = async (page) => (page.src && sources.has(page.src) ? sources.get(page.src).pdf.getPage(page.index + 1) : null);
  V.renderCanvas = async (page, scale, canvas) => {
    canvas = canvas || document.createElement('canvas');
    canvas.width = Math.ceil(page.w * scale); canvas.height = Math.ceil(page.h * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const p = await V.pdfPage(page);
    if (p) await p.render({ canvasContext: ctx, viewport: p.getViewport({ scale, rotation: ((p.rotate + (page.rotate || 0)) % 360 + 360) % 360 }), annotationMode: pdfjsLib.AnnotationMode.ENABLE }).promise;
    return canvas;
  };
  async function paint(rec, page) {
    const want = `${page.src}|${page.index}|${zoom}|${page.rotate || 0}`;
    if (rec.key === want || rec.busy) return;
    rec.busy = true;
    try {
      // At most about 16 million pixels a page: iPad canvases fail above that.
      const scale = Math.min(zoom * (window.devicePixelRatio || 1), Math.sqrt(16e6 / (page.w * page.h)));
      const canvas = await V.renderCanvas(page, scale);
      rec.canvas.width = canvas.width; rec.canvas.height = canvas.height; rec.canvas.getContext('2d').drawImage(canvas, 0, 0);
      rec.key = want; SP.emit('painted', page.id);
    } catch (e) { if (!e || e.name !== 'RenderingCancelledException') SP.err(e); }
    rec.busy = false;
    const now = SP.store.get('page:' + page.id);
    if (rec.visible && now && want !== `${now.src}|${now.index}|${zoom}|${now.rotate || 0}`) paint(rec, now);
  }
  V.marks = (pageId) => {
    const rec = shown.get(pageId);
    if (!rec) return;
    rec.marks.textContent = '';
    SP.store.markups(pageId).forEach((m) => {
      if (SP.viewer.filter && !SP.viewer.filter(m)) return;
      const g = el('g', { 'data-id': m.id, class: SP.selection.has(m.id) ? 'mk selected' : 'mk' }, rec.marks);
      V.draw(g, SP.types.prims(m));
    });
  };
  V.refresh = () => shown.forEach((_, id) => V.marks(id));
  V.hud = (pageId) => (shown.get(pageId) || {}).hud || null;
  V.pageEl = (pageId) => (shown.get(pageId) || {}).el || null;
  V.layout = () => {
    const pages = SP.store.pages(), keep = new Set(pages.map((p) => p.id));
    shown.forEach((rec, id) => { if (!keep.has(id)) { watcher.unobserve(rec.el); rec.el.remove(); shown.delete(id); } });
    pages.forEach((page, i) => {
      let rec = shown.get(page.id);
      if (!rec) {
        const div = document.createElement('div');
        div.className = 'page'; div.dataset.id = page.id;
        const canvas = document.createElement('canvas'), svg = el('svg', {});
        div.appendChild(canvas); div.appendChild(svg);
        rec = { el: div, canvas, svg, marks: el('g', { class: 'marks' }, svg), hud: el('g', { class: 'hud' }, svg), key: '', visible: false };
        shown.set(page.id, rec); holder().appendChild(div); watcher.observe(div); V.marks(page.id);
      }
      if (holder().children[i] !== rec.el) holder().insertBefore(rec.el, holder().children[i] || null);
      rec.el.style.width = page.w * zoom + 'px'; rec.el.style.height = page.h * zoom + 'px';
      rec.svg.setAttribute('viewBox', `0 0 ${page.w} ${page.h}`);
      if (rec.visible) paint(rec, page);
    });
    if (!keep.has(current)) current = pages.length ? pages[0].id : null;
    SP.emit('layout');
  };
  V.zoom = (z, at) => {
    if (z === undefined) return zoom;
    const next = Math.max(0.1, Math.min(8, z)), m = main(), box = m.getBoundingClientRect();
    const x = at ? at[0] - box.left : box.width / 2, y = at ? at[1] - box.top : box.height / 2, k = next / zoom;
    const left = (m.scrollLeft + x) * k - x, top = (m.scrollTop + y) * k - y;
    zoom = next; V.layout(); m.scrollLeft = left; m.scrollTop = top; SP.emit('zoom', zoom);
    return zoom;
  };
  V.fit = () => { const p = SP.store.get('page:' + current); if (p) V.zoom(Math.min((main().clientWidth - 32) / p.w, (main().clientHeight - 32) / p.h)); };
  V.current = () => current;
  V.goTo = (pageId) => { const rec = shown.get(pageId); if (rec) { current = pageId; main().scrollTop = rec.el.offsetTop - 8; SP.emit('page', pageId); } };
  // The active tool: { id, cursor, down(e), move(e), up(e), dbl(e), key(event), stop() }; e = { page, pt:[x,y], shift, alt, ctrl, pointerType, id (markup hit), target, event }.
  V.setTool = (t) => {
    if (tool && tool.stop) tool.stop();
    tool = t; shown.forEach((r) => { r.hud.textContent = ''; });
    holder().dataset.tool = t ? t.id : 'pan'; holder().style.cursor = (t && t.cursor) || '';
    holder().classList.toggle('drawing', !!t && !t.pan);
    SP.emit('tool', t);
  };
  V.tool = () => tool;
  V.toPage = (event, pageId) => {
    const rec = shown.get(pageId), box = rec.el.getBoundingClientRect();
    return [(event.clientX - box.left) / zoom, (event.clientY - box.top) / zoom];
  };
  V.init = () => {
    watcher = new IntersectionObserver((entries) => entries.forEach((en) => {
      const rec = shown.get(en.target.dataset.id);
      if (!rec) return;
      rec.visible = en.isIntersecting;
      const page = SP.store.get('page:' + en.target.dataset.id);
      if (en.isIntersecting && page) paint(rec, page);
      else if (!en.isIntersecting) { rec.canvas.width = 0; rec.canvas.height = 0; rec.key = ''; }
    }), { root: main(), rootMargin: '600px' });
    let drag = null;
    const touches = new Map(); let pinch = null;
    const info = (event, pageId) => {
      const hit = event.target.closest && event.target.closest('[data-id].mk');
      return { page: pageId, pt: V.toPage(event, pageId), shift: event.shiftKey, alt: event.altKey, ctrl: event.ctrlKey || event.metaKey, pointerType: event.pointerType, id: hit ? hit.dataset.id : null, target: event.target, event };
    };
    const send = (name, data) => { if (tool && tool[name]) { try { tool[name](data); } catch (e) { SP.err(e); } } };
    holder().addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch') {
        touches.set(event.pointerId, [event.clientX, event.clientY]);
        if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: SP.geom.dist(a, b), z: zoom }; if (drag && tool && tool.cancel) tool.cancel(); drag = null; return; }
      }
      const div = event.target.closest('.page');
      if (!div) return;
      current = div.dataset.id; SP.emit('page', current);
      if (!tool || tool.pan || event.button !== 0) return;
      event.preventDefault(); main().focus({ preventScroll: true });
      drag = current; holder().setPointerCapture(event.pointerId);
      send('down', info(event, drag));
    });
    holder().addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch' && touches.has(event.pointerId)) {
        touches.set(event.pointerId, [event.clientX, event.clientY]);
        if (pinch && touches.size === 2) { const [a, b] = [...touches.values()]; V.zoom(pinch.z * SP.geom.dist(a, b) / pinch.d, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); return; }
      }
      const div = event.target.closest('.page'), id = drag || (div && div.dataset.id);
      if (id && shown.has(id)) send('move', info(event, id));
    });
    const end = (event) => {
      touches.delete(event.pointerId); if (touches.size < 2) pinch = null;
      if (drag && shown.has(drag)) send(event.type === 'pointercancel' ? 'cancel' : 'up', info(event, drag));
      drag = null;
    };
    holder().addEventListener('pointerup', end);
    holder().addEventListener('pointercancel', end);
    holder().addEventListener('dblclick', (event) => { const under = document.elementFromPoint(event.clientX, event.clientY), div = under && under.closest('.page'); if (div) send('dbl', info(event, div.dataset.id)); });
    main().addEventListener('wheel', (event) => { if (event.ctrlKey || event.metaKey) { event.preventDefault(); V.zoom(zoom * Math.exp(-event.deltaY / 300), [event.clientX, event.clientY]); } }, { passive: false });
    main().addEventListener('scroll', () => {
      const mid = main().scrollTop + main().clientHeight / 2;
      for (const div of holder().children) if (div.offsetTop + div.offsetHeight >= mid) { if (current !== div.dataset.id) { current = div.dataset.id; SP.emit('page', current); } break; }
    }, { passive: true });
  };
  SP.on('change', (c) => {
    if (c.keys.some((k) => k.startsWith('page:'))) V.layout();
    if (c.keys.some((k) => k.startsWith('mk:') || k === 'meta:classes')) V.refresh();
  });
  let picked = new Set();
  SP.selection = {
    ids: () => [...picked].filter((id) => SP.store.get('mk:' + id)),
    has: (id) => picked.has(id),
    set(ids) { picked = new Set(ids); V.refresh(); SP.emit('select', SP.selection.ids()); },
  };
})();
