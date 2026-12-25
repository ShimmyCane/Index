/* Drawing on Vellum: print sets. A PDF becomes one solid stack of pages on the table (rect.set), each page kept as
   three JPEGs, and the screen gets the smallest that is sharp enough: pic:<id>-t tiny (zoomed out), -s medium, and
   pic:<id> sharp. A big PDF becomes stacks of 10 pages. A snip is a box lifted off a page: a one-page set of its own. A trace sheet belongs to one
   page (rect.on = the set, rect.leaf = the page) and shows only while that page is up. The set's frame stays the
   same size; its window is worked out from the page and its scale, so traces stay put through any flipping.
   The rules at the top are pure (tests/test_prints.js). pdf.js is loaded only when a PDF is brought in. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const SHARP = 4500, DPI = 200, PART = 10, PAGES = 300, SEND_LIMIT = 24 * 1024 * 1024;
  // [suffix, long side in pixels, JPEG quality], smallest first. The budget is for decoded medium and sharp pictures.
  const TIERS = [['-t', 320, 0.7], ['-s', 1200, 0.78], ['', SHARP, 0.82]], BUDGET = 200 * 1024 * 1024, TINY = 500, AT_ONCE = 2;
  // Inches of the building on one inch of paper.
  const SCALES = [[1, 'Paper size (no scale)'], [192, '1/16" = 1\'-0"'], [128, '3/32" = 1\'-0"'], [96, '1/8" = 1\'-0"'], [64, '3/16" = 1\'-0"'], [48, '1/4" = 1\'-0"'], [32, '3/8" = 1\'-0"'], [24, '1/2" = 1\'-0"'], [16, '3/4" = 1\'-0"'], [12, '1" = 1\'-0"'], [8, '1 1/2" = 1\'-0"'], [4, '3" = 1\'-0"'], [240, '1" = 20\''], [360, '1" = 30\''], [480, '1" = 40\''], [600, '1" = 50\'']];
  const setOf = (s) => (s && s.rect && s.rect.set) || null;
  const pageOf = (s) => { const set = setOf(s); return set ? set.pages[Math.min(Math.max(set.at || 0, 0), set.pages.length - 1)] : null; };
  const boxOf = (page) => ({ u0: 0, v0: 0, w: page.w * (page.k || 1), h: page.h * (page.k || 1) });
  // The page whole, centred, in a window of the frame's shape.
  const windowOf = (page, aspect) => V.frame.shape(boxOf(page), aspect);
  // A trace shows only over its own page; with its set put away it is put away too. Lifted off, it is a sheet again.
  function visible(list) {
    if (!list.some((s) => s.rect.leaf)) return list;
    return list.filter((s) => {
      if (!s.rect.leaf || !s.rect.on) return true;
      const base = list.find((b) => b.id === s.rect.on);
      return !!base && (!setOf(base) || pageOf(base).id === s.rect.leaf);
    });
  }
  const traced = (sheets, set) => new Set(sheets.filter((s) => s.rect.on === set.id && s.rect.leaf && !s.rect.deleted && !s.rect.archived).map((s) => s.rect.leaf));
  const files = (rect) => (((rect && rect.set) || {}).pages || []).flatMap((p) => TIERS.map((t) => p.id + t[0]));
  // The tier for a picture drawn this many screen pixels on its long side.
  const tierFor = (px) => (px <= 420 ? 0 : px <= 1500 ? 1 : 2);
  const parts = (count) => Array.from({ length: Math.ceil(count / PART) }, (_, i) => [i * PART + 1, Math.min(count, (i + 1) * PART)]);
  // A dragged box, as parts of the page [x, y, w, h] in 0..1; null if too small to be meant.
  function snipBox(a, b) {
    const clamp = (n) => Math.min(1, Math.max(0, n));
    const x = clamp(Math.min(a[0], b[0])), y = clamp(Math.min(a[1], b[1])), w = clamp(Math.max(a[0], b[0])) - x, h = clamp(Math.max(a[1], b[1])) - y;
    return w < 0.02 || h < 0.02 ? null : [x, y, w, h];
  }
  // The first clear place for a w by h sheet, four across, from (x, y).
  function place(sheets, x, y, w, h) {
    for (let row = 0; ; row++) for (let col = 0; col < 4; col++) {
      const spot = { rect: { x: x + col * (w + 40), y: y + row * (h + 70), w, h } };
      if (!sheets.some((s) => V.board.overlaps(spot, s))) return [spot.rect.x, spot.rect.y];
    }
  }
  // The number of a page's trace: C3 for page 3 of set C.
  const traceNumber = (letter, n) => (/\d$/.test(letter) ? `${letter}.${n}` : `${letter}${n}`);
  Object.assign(V, { prints: { SCALES, setOf, pageOf, boxOf, windowOf, visible, traced, files, traceNumber, tierFor, parts, snipBox, place } });
  if (typeof module !== 'undefined' && module.exports) { module.exports = V; return; }

  // ---------- the page ----------------------------------------------------------------
  // From app.js (geo): sheets (all), shown, inUse, make(letter) a new sheet placed and added, screenRect, boardTop,
  // boardSize, touch, redraw, draw, panels, fit, toast, fail, cloud, signedIn, settle, letter, taken, select, folded.
  const place2 = place;
  V.createPrints = function (geo) {
    const $ = (q) => document.querySelector(q);
    const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const images = new Map();     // file id -> { state, src, bytes, seen, sid }
    const waiting = [];
    let reading = 0, clock = 0, held = 0, redrawn = false, snipping = false;
    let busy = false;
    const sheetOf = (id) => geo.sheets().find((s) => s.id === id);
    const decode = async (blob) => {
      if (window.createImageBitmap) return createImageBitmap(blob);
      const url = URL.createObjectURL(blob);
      try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { URL.revokeObjectURL(url); }
    };
    async function fileOf(id, sid) {
      let blob = await V.store.get(`pic:${id}`).catch(() => null);
      if (!blob && geo.signedIn()) { blob = await geo.cloud.getMedia(`${sid}/${id}`); await V.store.put(`pic:${id}`, blob).catch(() => {}); }
      if (!blob) throw new Error('not on this device');
      return blob;
    }
    function image(id, sid) {
      let e = images.get(id);
      if (!e || (e.state === 'missing' && Date.now() - e.at > 15000 && geo.signedIn())) {
        images.set(id, e = { state: 'loading', sid, id });
        waiting.push(e);
        pump();
      }
      e.seen = ++clock;
      return e;
    }
    // A few at a time, the latest asked for first: what is on screen now.
    function pump() {
      while (reading < AT_ONCE && waiting.length) {
        const e = waiting.pop();
        reading++;
        fileOf(e.id, e.sid).then(decode).then((src) => {
          Object.assign(e, { src, state: 'ready', bytes: src.width * src.height * 4, seen: ++clock });
          held += e.bytes;
          trim();
        }, () => Object.assign(e, { state: 'missing', at: Date.now() })).finally(() => {
          reading--;
          pump();
          if (!redrawn) { redrawn = true; requestAnimationFrame(() => { redrawn = false; geo.draw(); }); }
        });
      }
    }
    // The longest unused go first. Tiny ones are cheap, so many of them stay.
    function trim() {
      const old = [...images.values()].filter((e) => e.state === 'ready').sort((a, b) => a.seen - b.seen);
      let tiny = old.filter((e) => e.id.endsWith('-t')).length;
      for (const e of old) {
        const small = e.id.endsWith('-t');
        if (small ? tiny <= TINY : held <= BUDGET) continue;
        if (small) tiny--;
        held -= e.bytes;
        if (e.src.close) e.src.close();
        images.delete(e.id);
      }
    }
    // The sharp enough picture for its size on screen; until it is read, whatever is already here stands in.
    function paint(c, s, box, live) {
      const page = pageOf(s), at = boxOf(page), k = box.w / s.win.w;
      const x = box.x + (at.u0 - s.win.u0) * k, y = box.y + (at.v0 - s.win.v0) * k, w = at.w * k, h = at.h * k;
      c.fillStyle = '#fff';
      c.fillRect(x, y, w, h);
      const m = c.getTransform(), px = Math.max(w, h) * Math.hypot(m.a, m.b);
      let want = tierFor(px);
      if (want === 2 && !live && px < 2200) want = 1;
      const have = (t) => (images.get(page.id + TIERS[t][0]) || {}).state === 'ready';
      let e = image(page.id + TIERS[want][0], s.id);
      if (e.state !== 'ready') {
        const stand = [2, 1, 0].find(have);
        e = stand === undefined ? (want ? image(`${page.id}-t`, s.id) : e) : image(page.id + TIERS[stand][0], s.id);
      }
      if (e.state === 'ready') c.drawImage(e.src, x, y, w, h);
      else { c.fillStyle = '#2d2a26'; c.font = `${Math.max(8, w / 30)}px system-ui, sans-serif`; c.fillText(e.state === 'missing' ? 'Not on this device.' : 'Reading…', x + 8, y + Math.max(16, w / 20)); }
      c.strokeStyle = '#2d2a26'; c.lineWidth = 1; c.strokeRect(x, y, w, h);
      // Where details have been snipped from this page.
      const snips = geo.sheets().filter((t) => t.rect.snip && t.rect.snip.from === s.id && t.rect.snip.leaf === page.id && !t.rect.deleted);
      if (!snips.length) return;
      c.save(); c.strokeStyle = '#c8462c'; c.fillStyle = '#c8462c'; c.lineWidth = Math.max(1, w / 500); c.setLineDash([w / 90, w / 140]);
      c.font = `bold ${Math.max(7, w / 60)}px system-ui, sans-serif`;
      for (const t of snips) {
        const [bx, by, bw, bh] = t.rect.snip.box;
        c.strokeRect(x + bx * w, y + by * h, bw * w, bh * h);
        c.fillText(t.letter || '', x + bx * w + 2, y + by * h - 3);
      }
      c.restore();
    }
    const name = (s) => { const set = setOf(s); return set.pages.length > 1 ? `${set.name} · p. ${(set.at || 0) + 1} of ${set.pages.length}` : set.name; };

    // ---------- flipping, tracing, pulling a page out ---------------------------------
    const tracesOf = (set, page) => geo.sheets().filter((t) => t.rect.on === set.id && t.rect.leaf === page.id && !t.rect.deleted);
    const dims = (s) => V.board.dims(s);
    // Sets the window of the set, and of the traces of the page that is up, from the page.
    function frame(set) {
      const d = dims(set), win = windowOf(pageOf(set), d.w / d.h);
      for (const s of [set].concat(tracesOf(set, pageOf(set)))) {
        if (s.win && ['u0', 'v0', 'w', 'h'].every((q) => Math.abs(s.win[q] - win[q]) < 1e-6)) continue;
        s.win = Object.assign({}, win);
        geo.touch(s);
      }
    }
    function flip(set, to) {
      const n = setOf(set).pages.length, at = Math.min(Math.max(to, 0), n - 1);
      if (at === (setOf(set).at || 0)) return;
      geo.settle();
      const onTrace = geo.inUse() && geo.inUse().rect.on === set.id;
      set.rect = Object.assign({}, set.rect, { set: Object.assign({}, set.rect.set, { at }) });
      geo.touch(set);
      frame(set);
      V.overlay.settle(geo.shown()).forEach(geo.touch);
      const t = geo.shown().find((q) => q.rect.on === set.id && q.rect.leaf === pageOf(set).id);
      geo.select(onTrace && t ? t : set);
    }
    // The trace of the page that is up: the one there is, or a new one laid over the set.
    function trace(set) {
      const page = pageOf(set), had = tracesOf(set, page).find((t) => !t.rect.archived);
      if (had) { geo.select(had); return had; }
      let letter = traceNumber(set.letter || 'P', (setOf(set).at || 0) + 1);
      if (geo.taken(letter)) letter = geo.letter();
      const t = geo.make(letter);
      Object.assign(t.rect, { x: set.rect.x, y: set.rect.y, w: dims(set).w, h: dims(set).h, on: set.id, leaf: page.id, see: true, fade: 0.3, paper: 'trace', hand: true });
      t.win = Object.assign({}, set.win);
      V.overlay.settle(geo.shown()).forEach(geo.touch);
      geo.touch(t);
      geo.select(t);
      return t;
    }
    // A copy of the page on a sheet of its own, under the lines, at its scale.
    async function pull(set) {
      const page = pageOf(set), blob = await fileOf(page.id, set.id).catch(() => null);
      if (!blob) { geo.toast('This page is not on this device yet.'); return null; }
      const id = uid('pic'), at = boxOf(page), title = `${setOf(set).name} p. ${(setOf(set).at || 0) + 1}`.slice(0, 60);
      await V.store.put(`pic:${id}`, blob);
      const s = geo.make(geo.letter());
      Object.assign(s.rect, { w: dims(set).w, h: dims(set).h, named: true, hand: true, pics: [{ id, kind: 'photo', name: title, u: 0, v: 0, w: at.w, h: at.h, fade: 1, type: 'image/jpeg', sent: false, from: {} }] });
      Object.assign(s, { name: title, win: windowOf(page, dims(set).w / dims(set).h) });
      geo.touch(s); geo.select(s); geo.fit([s]);
      geo.toast(`${s.letter} has page ${(setOf(set).at || 0) + 1} under it. Draw on it, or lay it over another sheet.`);
      return s;
    }
    // A new scale keeps the lines where they are on the page.
    function scale(set, k) {
      const page = pageOf(set), from = page.k || 1;
      if (!(k > 0) || k === from) return;
      geo.settle();
      for (const t of tracesOf(set, page)) {
        t.strokes = V.frame.carry(t.strokes || [], { u0: 0, v0: 0, w: from }, { u0: 0, v0: 0, w: k });
        geo.touch(t);
      }
      const pages = setOf(set).pages.map((p) => (p.id === page.id ? Object.assign({}, p, { k }) : p));
      set.rect = Object.assign({}, set.rect, { set: Object.assign({}, set.rect.set, { pages }) });
      geo.touch(set);
      frame(set);
      geo.redraw(set); geo.panels();
    }

    // ---------- snipping: a box lifted off the page onto the table --------------------
    async function snip(set, box) {
      const page = pageOf(set), [x, y, w, h] = box;
      const blob = await fileOf(page.id, set.id).catch(() => null);
      if (!blob) { geo.toast('This page is not on this device yet.'); return null; }
      const src = await decode(blob), cut = canvas(w * src.width, h * src.height), ctx = cut.getContext('2d');
      ctx.drawImage(src, x * src.width, y * src.height, w * src.width, h * src.height, 0, 0, cut.width, cut.height);
      if (src.close) src.close();
      const made = await keep(cut, { w: Math.round(w * page.w * 1000) / 1000, h: Math.round(h * page.h * 1000) / 1000 });
      if (page.k) made.k = page.k;
      const n = geo.sheets().filter((t) => t.rect.snip && t.rect.snip.from === set.id && !t.rect.deleted).length + 1;
      const title = `${setOf(set).name.slice(0, 40)} p.${(setOf(set).at || 0) + 1} detail ${n}`;
      const across = Math.round(Math.min(760, Math.max(280, w * dims(set).w * 1.6))), down = Math.round(across * made.h / made.w);
      const [px, py] = place2(geo.shown(), set.rect.x + dims(set).w + 60, set.rect.y, across, down);
      const s = geo.make(geo.letter(), px, py);
      Object.assign(s.rect, { w: across, h: down, named: true, hand: true, set: { name: title, at: 0, pages: [made] }, snip: { from: set.id, leaf: page.id, box: box.map((q) => Math.round(q * 1e4) / 1e4) } });
      Object.assign(s, { name: title, kind: 'sketch', win: windowOf(made, across / down) });
      geo.touch(s); geo.draw(); geo.panels();
      geo.toast(`${s.letter}: detail ${n} is on the table.`);
      return s;
    }
    // While snipping, a pad lies over the page and a drag on it makes a box.
    function pad(set) {
      const el = $('#snipPad'), on = snipping && !!set && !set.rect.folded;
      el.hidden = !on;
      if (!on) return;
      const r = geo.screenRect(set), at = boxOf(pageOf(set)), k = r.body.w / set.win.w;
      Object.assign(el.style, { left: `${r.body.x + (at.u0 - set.win.u0) * k}px`, top: `${r.body.y + (at.v0 - set.win.v0) * k + geo.boardTop()}px`, width: `${at.w * k}px`, height: `${at.h * k}px` });
    }
    function wirePad() {
      const el = $('#snipPad'), mark = $('#snipMark');
      let from = null;
      const at = (e) => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
      const show = (box) => { mark.hidden = !box; if (box) Object.assign(mark.style, { left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%` }); };
      el.addEventListener('pointerdown', (e) => { if (from) { from = null; show(null); return; } e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } from = { id: e.pointerId, p: at(e) }; });
      el.addEventListener('pointermove', (e) => { if (from && from.id === e.pointerId) show(snipBox(from.p, at(e))); });
      el.addEventListener('pointerup', (e) => {
        if (!from || from.id !== e.pointerId) return;
        const box = snipBox(from.p, at(e)), set = current();
        from = null; show(null);
        if (box && set) snip(set, box).catch(geo.fail);
      });
      el.addEventListener('pointercancel', () => { from = null; show(null); });
    }

    // ---------- bringing a PDF in -----------------------------------------------------
    const script = (src) => new Promise((ok, no) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => { el.remove(); no(new Error('The PDF reader could not be loaded. Are you online?')); }; document.head.append(el); });
    async function reader() {
      if (!window.pdfjsLib) {
        await script('vendor/pdfjs/pdf.min.js');
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
      }
      if (location.protocol === 'file:' && !window.pdfjsWorker) await script('vendor/pdfjs/pdf.worker.min.js');      // no workers from a file
      return window.pdfjsLib;
    }
    const jpeg = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('This page is too big for this device.'))), 'image/jpeg', q));
    const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
    // A drawn canvas kept as its three pictures, then let go.
    async function keep(big, page) {
      const id = uid('page');
      for (const [end, side, q] of TIERS) {
        const k = Math.min(1, side / Math.max(big.width, big.height));
        let c = big;
        if (k < 1) { c = canvas(big.width * k, big.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, c.width, c.height); }
        await V.store.put(`pic:${id}${end}`, await jpeg(c, q));
        if (c !== big) c.width = c.height = 1;
      }
      big.width = big.height = 1;                   // give the memory back now
      return Object.assign({ id }, page);
    }
    // A big file is read a piece at a time, as pdf.js asks for it, not all into memory.
    function source(lib, file) {
      const range = new lib.PDFDataRangeTransport(file.size, null);
      range.requestDataRange = (begin, end) => { file.slice(begin, end).arrayBuffer().then((b) => range.onDataRange(begin, new Uint8Array(b)), geo.fail); };
      return range;
    }
    function stack(title, pages) {
      const aspect = pages[0].w / pages[0].h, w = aspect >= 1 ? 900 : Math.round(900 * aspect), h = Math.round(w / aspect);
      const list = geo.shown(), x0 = list.length ? Math.min(...list.map((q) => q.rect.x)) : 0, y1 = list.length ? V.board.bounds(list).y1 + 90 : 0;
      const [x, y] = place2(list, x0, y1, w, h);
      const s = geo.make(geo.letter(), x, y);
      Object.assign(s.rect, { w, h, named: true, hand: true, set: { name: title, at: 0, pages } });
      Object.assign(s, { name: title, kind: 'sketch', win: windowOf(pages[0], w / h) });
      geo.touch(s);
      return s;
    }
    async function importPdf(file) {
      if (busy) { geo.toast('One PDF is still being read.'); return null; }
      busy = true;
      let pages = [], first = null;
      try {
        geo.toast('Opening the PDF…');
        const lib = await reader();
        // isEvalSupported off: this version of pdf.js can run script hidden in a font otherwise (CVE-2024-4367).
        const doc = await lib.getDocument({ range: source(lib, file), rangeChunkSize: 1 << 20, disableAutoFetch: true, disableStream: true, isEvalSupported: false }).promise;
        const count = Math.min(doc.numPages, PAGES), title = (file.name || 'Prints').replace(/\.pdf$/i, '').slice(0, 45);
        for (const [a, b] of parts(count)) {
          for (let n = a; n <= b; n++) {
            geo.toast(`Reading page ${n} of ${count}…`);
            const page = await doc.getPage(n), one = page.getViewport({ scale: 1 }), long = Math.max(one.width, one.height);
            const view = page.getViewport({ scale: Math.min(SHARP, long / 72 * DPI) / long });
            const big = canvas(view.width, view.height), ctx = big.getContext('2d');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, big.width, big.height);
            await page.render({ canvasContext: ctx, viewport: view }).promise;
            pages.push(await keep(big, { w: Math.round(one.width / 72 * 1000) / 1000, h: Math.round(one.height / 72 * 1000) / 1000 }));
            page.cleanup();
          }
          const s = stack(count > PART ? `${title} · pp. ${a}–${b}` : title, pages);
          pages = [];                                     // on the table now: a later failure leaves it there
          if (!first) { first = s; geo.select(s); geo.fit([s]); }
          geo.draw(); geo.panels();
          await doc.cleanup();
        }
        const many = parts(count).length;
        if (doc.numPages > PAGES) geo.toast(`Only the first ${PAGES} pages were read.`);
        else geo.toast(`${count} ${count === 1 ? 'page' : 'pages'}${many > 1 ? ` in ${many} stacks` : ''}. Flip with ◀ ▶; ✂ Snip lifts a detail off.`);
        doc.destroy();
        return first;
      } catch (e) {
        for (const p of pages) for (const [end] of TIERS) V.store.del(`pic:${p.id}${end}`).catch(geo.fail);
        geo.toast(e.name === 'PasswordException' ? 'That PDF needs a password, so it was not opened.' : e.name === 'InvalidPDFException' ? 'That file is not a PDF that can be read.' : `The PDF was not all brought in. ${e.message}`);
        return first;
      } finally { busy = false; }
    }

    // ---------- saving: pages not yet in the bucket -----------------------------------
    async function sync(s, c) {
      if (!setOf(s)) return;
      for (const page of setOf(s).pages.filter((p) => !p.sent && !p.local)) {
        const blobs = [];
        for (const [end] of TIERS) blobs.push(await V.store.get(`pic:${page.id}${end}`).catch(() => null));
        if (blobs.some((b) => !b)) continue;
        const local = blobs.some((b) => b.size > SEND_LIMIT);
        if (!local) for (const [i, [end]] of TIERS.entries()) await c.uploadAudio(`${s.id}/${page.id}${end}`, blobs[i]);
        if (!setOf(s)) return;                          // deleted while it was sending
        const pages = setOf(s).pages.map((p) => (p.id === page.id ? Object.assign({}, p, local ? { local: true } : { sent: true }) : p));
        s.rect = Object.assign({}, s.rect, { set: Object.assign({}, s.rect.set, { pages }) });
      }
    }

    // ---------- the bar under the set -------------------------------------------------
    // The set being worked on: the sheet in use, or what it is laid over.
    function current() {
      const s = geo.inUse();
      if (!s) return null;
      if (setOf(s)) return s;
      const base = s.rect.on && s.rect.leaf && sheetOf(s.rect.on);
      return base && setOf(base) ? base : null;
    }
    function bar_(hide) {
      const bar = $('#printBar'), set = !hide && current();
      bar.hidden = !set || !!set.rect.folded || geo.screenRect(set).w < 150;      // far off, it would only cover the table
      if (bar.hidden) snipping = false;
      pad(set || null);
      if (bar.hidden) return;
      const at = setOf(set).at || 0, n = setOf(set).pages.length, has = traced(geo.sheets(), set).has(pageOf(set).id);
      for (const id of ['#printPrev', '#printSlide', '#printNext', '#printCount']) $(id).hidden = n < 2;
      $('#printSnip').textContent = snipping ? '✓ Done snipping' : '✂ Snip';
      $('#printSnip').setAttribute('aria-pressed', String(snipping));
      const slide = $('#printSlide'), sel = $('#printScale'), k = pageOf(set).k || 1;
      slide.max = String(n); if (document.activeElement !== slide) slide.value = String(at + 1);
      $('#printCount').textContent = `${at + 1} / ${n}${has ? ' ✎' : ''}`;
      $('#printPrev').disabled = at <= 0; $('#printNext').disabled = at >= n - 1;
      if (document.activeElement !== sel) sel.value = String(k);
      $('#printTrace').textContent = has ? '✎ Go to trace' : '✎ Trace';
      const r = geo.screenRect(set), v = geo.boardSize(), top = geo.boardTop(), floor = $('#toolRows').getBoundingClientRect().top - top;
      const x = Math.min(Math.max(r.x, 6), Math.max(6, v.w - bar.offsetWidth - 6));
      const y = Math.min(Math.max(r.body.y + r.h + 8, 6), Math.max(6, Math.min(v.h, floor) - bar.offsetHeight - 6));
      Object.assign(bar.style, { left: `${x}px`, top: `${y + top}px` });
    }
    const step = (by) => { const set = current(); if (set) flip(set, (setOf(set).at || 0) + by); };
    const isPdf = (f) => !!f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));
    function wire() {
      const board = $('#board');
      const choose = () => { $('#insertMenu').hidden = true; $('#printFile').click(); };
      $('#printOpen').addEventListener('click', choose);
      $('#insertPdf').addEventListener('click', choose);
      $('#printFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importPdf(f).catch(geo.fail); });
      board.addEventListener('drop', (e) => { const f = [...(e.dataTransfer ? e.dataTransfer.files : [])].find(isPdf); if (f) { e.preventDefault(); importPdf(f).catch(geo.fail); } });
      $('#printScale').replaceChildren(...SCALES.map(([k, text]) => new Option(text, String(k))));
      $('#printPrev').addEventListener('click', () => step(-1));
      $('#printNext').addEventListener('click', () => step(1));
      $('#printSlide').addEventListener('input', (e) => { const set = current(); if (set) flip(set, Number(e.target.value) - 1); });
      $('#printTrace').addEventListener('click', () => { const set = current(); if (set) trace(set); });
      $('#printSnip').addEventListener('click', () => { snipping = !snipping; if (snipping) geo.toast('Drag a box around a detail.'); geo.draw(); });
      wirePad();
      $('#printPull').addEventListener('click', () => { const set = current(); if (set) pull(set).catch(geo.fail); });
      $('#printScale').addEventListener('change', (e) => { const set = current(); if (set) scale(set, Number(e.target.value)); e.target.blur(); });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && snipping) { snipping = false; geo.draw(); return; }
        if ((e.key !== 'PageUp' && e.key !== 'PageDown') || /^(input|textarea|select)$/i.test(e.target.tagName) || !current()) return;
        e.preventDefault();
        step(e.key === 'PageUp' ? -1 : 1);
      });
    }
    wire();
    return { paint, name, place: bar_, sync, flip, trace, snip, pull, scale, frame, importPdf, current };
  };
})(typeof window !== 'undefined' ? window : globalThis);
