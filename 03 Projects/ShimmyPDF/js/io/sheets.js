/* ShimmyPDF io/sheets: page operations (new, insert, delete, reorder, rotate, extract) and the snip tool.
   Every operation is one store transaction, so one undo takes it back. */
(function () {
  'use strict';
  const V = SP.viewer, G = SP.geom, UI = SP.ui, h = UI.h;
  const S = SP.sheets = {};
  const num = (v) => Math.round(v * 100) / 100;

  const SIZES = [['Letter', 612, 792], ['Legal', 612, 1008], ['Tabloid', 792, 1224], ['A4', 595.28, 841.89], ['A3', 841.89, 1190.55], ['A1', 1683.78, 2383.94],
    ['ARCH A', 648, 864], ['ARCH B', 864, 1296], ['ARCH C', 1296, 1728], ['ARCH D', 1728, 2592], ['ARCH E', 2592, 3456]];
  S.sizes = SIZES;

  const pages = () => SP.store.pages();
  const indexOf = (id) => pages().findIndex((p) => p.id === id);
  const currentPage = () => SP.store.get('page:' + V.current());
  const need = (fn) => () => {
    if (!SP.doc) { UI.toast('Open a PDF first.'); return undefined; }
    return fn();
  };
  // Writes the page order: n = position, only for records that change.
  const renumber = (t, list) => list.forEach((p, i) => { const old = t.get('page:' + p.id); if (!old || old.n !== i + 1) t.put('page:' + p.id, Object.assign({}, p, { n: i + 1 })); });

  S.addBlank = (w, ht, after) => {
    const list = pages(), at = after === undefined ? indexOf(V.current()) + 1 : after;
    const page = { id: SP.uid('p'), n: 0, src: null, index: 0, w, h: ht, rotate: 0 };
    list.splice(at, 0, page);
    SP.store.tx((t) => renumber(t, list));
    V.goTo(page.id);
    return page;
  };

  // Another PDF's pages (and the markups saved in it) after the current sheet. which: zero-based list, or null for all.
  S.insert = async (bytes, which, after) => {
    const made = await SP.io.prepare(bytes), src = SP.uid('s');
    const pdf = await V.addSource(src, made.bytes);
    const records = [];
    let marks = [];
    if (made.log) {
      // The other file has its own log: take what it shows now.
      const state = new Map();
      made.log.forEach((b) => b.changes.forEach((c) => { if (c.v === null) state.delete(c.k); else state.set(c.k, c.v); }));
      const theirs = [...state.entries()].filter(([k]) => k.startsWith('page:')).map(([, v]) => v).sort((a, b) => a.n - b.n);
      const wanted = theirs.filter((p, i) => !which || which.includes(i));
      for (const p of wanted) {
        // Their own extra sources are added under new names when a page needs one.
        let from = src;
        if (p.src && p.src !== 'main') {
          const found = (made.extra || []).find(([id]) => id === p.src);
          if (found) { from = SP.uid('s'); await V.addSource(from, found[1]); }
        }
        const id = SP.uid('p');
        records.push(Object.assign({}, p, { id, src: p.src ? from : null }));
        [...state.entries()].forEach(([k, v]) => {
          if (!k.startsWith('mk:') || v.page !== p.id) return;
          const m = Object.assign({}, v, { id: SP.uid('m'), page: id });
          if (m.data && m.data.src) return;    // a snip of their file cannot follow
          marks.push(m);
        });
      }
    } else {
      const list = which || [...Array(pdf.numPages).keys()], all = [];
      for (let i = 0; i < pdf.numPages; i++) {
        const v = (await pdf.getPage(i + 1)).getViewport({ scale: 1 });
        all.push({ id: SP.uid('p'), n: 0, src, index: i, w: v.width, h: v.height, rotate: 0 });
      }
      const read = made.markups ? await made.markups(all) : [];
      list.forEach((i) => records.push(all[i]));
      const keep = new Set(records.map((p) => p.id));
      marks = read.filter((m) => keep.has(m.page)).map((m) => Object.assign({}, m, { id: SP.uid('m') }));
    }
    const now = pages(), at = after === undefined ? indexOf(V.current()) + 1 : after;
    now.splice(at, 0, ...records);
    SP.store.tx((t) => { renumber(t, now); marks.forEach((m) => t.put('mk:' + m.id, m)); });
    if (records.length) V.goTo(records[0].id);
    return records;
  };

  S.remove = (ids) => {
    const list = pages(), keep = list.filter((p) => !ids.includes(p.id));
    if (!keep.length) { UI.toast('A file needs at least one sheet.'); return false; }
    const next = keep[Math.min(keep.length - 1, Math.max(0, list.findIndex((p) => ids.includes(p.id))))].id;
    SP.store.tx((t) => {
      SP.store.markups().filter((m) => ids.includes(m.page)).forEach((m) => t.del('mk:' + m.id));
      ids.forEach((id) => t.del('page:' + id));
      renumber(t, keep);
    });
    V.goTo(next);
    return true;
  };

  S.move = (id, to) => {
    const list = pages(), from = list.findIndex((p) => p.id === id);
    const at = Math.max(0, Math.min(list.length - 1, to));
    if (from < 0 || from === at) return;
    list.splice(at, 0, list.splice(from, 1)[0]);
    SP.store.tx((t) => renumber(t, list));
    V.goTo(id);
  };
  S.order = (ids) => {
    const list = ids.map((id) => SP.store.get('page:' + id));
    SP.store.tx((t) => renumber(t, list));
  };

  // Quarter turns. The page, its markups and its scale regions turn together.
  S.rotate = (id, dir) => {
    const p = SP.store.get('page:' + id);
    if (!p) return;
    const m = dir > 0 ? [0, 1, -1, 0, p.h, 0] : [0, -1, 1, 0, 0, p.w];
    const turn = (pt) => G.apply(m, pt).map(num);
    const next = Object.assign({}, p, { w: p.h, h: p.w });
    if (p.src) next.rotate = (((p.rotate || 0) + dir * 90) % 360 + 360) % 360;
    if (p.scales) {
      next.scales = p.scales.map((s) => {
        if (!s.rect) return s;
        const [x, y, w, ht] = s.rect, b = G.bbox([turn([x, y]), turn([x + w, y + ht])]);
        return Object.assign({}, s, { rect: [b.x, b.y, b.w, b.h] });
      });
    }
    SP.store.tx((t) => {
      t.put('page:' + id, next);
      SP.store.markups(id).forEach((mk) => {
        const turned = Object.assign({}, mk, { pts: mk.pts.map(turn) });
        // A horizontal dimension stands upright after a quarter turn.
        const way = (mk.data || {}).dir;
        if (way === 'h' || way === 'v') turned.data = Object.assign({}, mk.data, { dir: way === 'h' ? 'v' : 'h' });
        t.put('mk:' + mk.id, turned);
      });
    });
    V.goTo(id);
  };

  S.extract = async (indexes) => {
    const list = pages(), ids = indexes.map((i) => list[i].id);
    const bytes = await SP.io.build({ pages: ids });
    const nums = indexes.map((i) => i + 1), run = nums.length > 1 && nums.every((n, i) => !i || n === nums[i - 1] + 1);
    SP.io.download(bytes, SP.io.outName(false).replace(/-marked\.pdf$/, `-page${nums.length > 1 ? 's' : ''}-${run ? nums[0] + '-' + nums[nums.length - 1] : nums.join('-')}.pdf`));
    return bytes;
  };

  /* ---------- dialogs ---------- */
  const row = (...kids) => h('div', { class: 'io-row' }, ...kids);
  const blankDialog = () => UI.dialog('New blank sheet', (body, close) => {
    const size = h('select', { id: 'sheetSize' }, SIZES.map(([n, w, ht]) => h('option', { value: n }, `${n}  (${num(w / 72)} × ${num(ht / 72)} in)`)));
    const way = h('select', { id: 'sheetWay' }, h('option', { value: 'portrait' }, 'Portrait'), h('option', { value: 'landscape' }, 'Landscape'));
    // Start from the sheet in view.
    const p = currentPage();
    if (p) {
      const same = SIZES.find(([, w, ht]) => Math.abs(Math.min(p.w, p.h) - w) < 2 && Math.abs(Math.max(p.w, p.h) - ht) < 2);
      if (same) size.value = same[0];
      way.value = p.w > p.h ? 'landscape' : 'portrait';
    }
    body.append(row(h('label', null, 'Size ', size), h('label', null, 'Orientation ', way)), h('p', null, 'The new sheet goes after the one in view.'), row(h('button', { type: 'button', id: 'sheetAdd', onclick: () => {
      const [, w, ht] = SIZES.find(([n]) => n === size.value), wide = way.value === 'landscape';
      close(); S.addBlank(wide ? ht : w, wide ? w : ht);
    } }, 'Add sheet'), h('button', { type: 'button', onclick: close }, 'Cancel')));
  });

  const insertDialog = () => UI.dialog('Insert pages from a PDF', (body, close) => {
    const file = h('input', { type: 'file', id: 'insertFile', accept: 'application/pdf,.pdf' });
    const range = h('input', { id: 'insertRange', placeholder: 'all, or e.g. 1-3, 7', size: 18 });
    const problem = h('p', { class: 'io-problem', role: 'alert' });
    const go = h('button', { type: 'button', id: 'insertGo', onclick: async () => {
      const f = file.files[0];
      if (!f) { problem.textContent = 'Choose a PDF.'; return; }
      go.disabled = true;
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        let which = null;
        if (range.value.trim() && range.value.trim().toLowerCase() !== 'all') {
          const look = await pdfjsLib.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
          const count = look.numPages;
          look.destroy();
          which = SP.io.parseRange(range.value, count);
        }
        const added = await S.insert(bytes, which);
        close(); UI.toast(`Inserted ${added.length} page(s).`);
      } catch (e) { problem.textContent = e.message; go.disabled = false; }
    } }, 'Insert');
    body.append(row(file), row(h('label', null, 'Pages ', range)), h('p', null, 'They go after the sheet in view.'), problem, row(go, h('button', { type: 'button', onclick: close }, 'Cancel')));
  });

  const orderDialog = () => UI.dialog('Reorder sheets', (body, close) => {
    const list = h('ol', { class: 'sh-order' });
    const ids = pages().map((p) => p.id), names = new Map(pages().map((p, i) => [p.id, p.label || `Sheet ${i + 1}`]));
    let chosen = V.current();
    const draw = () => {
      list.textContent = '';
      ids.forEach((id, i) => {
        const p = SP.store.get('page:' + id), canvas = h('canvas', { width: 48, height: Math.round(48 * p.h / p.w) });
        const move = (to) => { if (to < 0 || to >= ids.length) return; ids.splice(to, 0, ids.splice(ids.indexOf(id), 1)[0]); chosen = id; draw(); const b = list.querySelector(`[data-page="${id}"] button`); if (b) b.focus(); };
        const item = h('li', { 'data-page': id, draggable: 'true', 'aria-current': String(id === chosen),
          ondragstart: (e) => e.dataTransfer.setData('text/plain', id), ondragover: (e) => e.preventDefault(),
          ondrop: (e) => { e.preventDefault(); const from = ids.indexOf(e.dataTransfer.getData('text/plain')); if (from >= 0) { ids.splice(i, 0, ids.splice(from, 1)[0]); draw(); } } },
          canvas, h('span', null, names.get(id)),
          h('button', { type: 'button', 'aria-label': `Move ${names.get(id)} earlier`, disabled: i === 0, onclick: () => move(i - 1) }, '▲'),
          h('button', { type: 'button', 'aria-label': `Move ${names.get(id)} later`, disabled: i === ids.length - 1, onclick: () => move(i + 1) }, '▼'));
        list.append(item);
        if (ids.length <= 60) V.renderCanvas(p, 48 / p.w, canvas).catch(SP.err);
      });
    };
    draw();
    body.append(list, row(h('button', { type: 'button', id: 'orderGo', onclick: () => { close(); S.order(ids); } }, 'Apply'), h('button', { type: 'button', onclick: close }, 'Cancel')));
  });

  const extractDialog = () => UI.dialog('Extract pages to a new PDF', (body, close) => {
    const count = pages().length, range = h('input', { id: 'extractRange', value: String(indexOf(V.current()) + 1), size: 18 });
    const problem = h('p', { class: 'io-problem', role: 'alert' });
    body.append(row(h('label', null, `Pages (1 to ${count}) `, range)), h('p', null, 'The new PDF has these pages with their markups. This file stays as it is.'), problem, row(h('button', { type: 'button', id: 'extractGo', onclick: () => {
      let list;
      try { list = SP.io.parseRange(range.value, count); } catch (e) { problem.textContent = e.message; return; }
      close(); S.extract(list).catch((e) => SP.err('Extract failed: ' + e.message));
    } }, 'Extract'), h('button', { type: 'button', onclick: close }, 'Cancel')));
  });

  /* ---------- snip ---------- */
  // A mask is the white box a cut leaves behind. A snip is a piece of a source page, drawn as vectors when saved.
  SP.types.register('mask', { label: 'Cut (white mask)', style: { stroke: 'none', width: 0, fill: '#ffffff' }, prims: (m, s) => [{ k: 'path', d: G.line(m.pts, true), fill: s.fill, stroke: s.stroke, width: s.width }] });
  SP.types.register('snip', { label: 'Snip', style: { stroke: 'none', width: 0 }, prims(m, s) {
    const out = SP.io.picturePrims(m);
    if (s.stroke && s.stroke !== 'none' && s.width > 0) out.push({ k: 'path', d: G.line(m.pts, true), stroke: s.stroke, width: s.width, dash: s.dash, fill: 'none' });
    return out;
  } });

  let clip = null;
  S.clipboard = () => clip;
  // The region [x, y, w, h] of a page, as what a paste needs. Null when there is no drawing under it.
  S.copyRegion = (pageId, rect) => {
    const p = SP.store.get('page:' + pageId);
    const x = Math.max(0, rect[0]), y = Math.max(0, rect[1]);
    const r = [num(x), num(y), num(Math.min(p.w, rect[0] + rect[2]) - x), num(Math.min(p.h, rect[1] + rect[3]) - y)];
    if (!(r[2] > 1 && r[3] > 1)) return null;
    // Pieces already on the sheet: parts cut away stay blank in the copy.
    const masks = SP.store.markups(pageId).filter((m) => m.type === 'mask').map((m) => G.bbox(m.pts))
      .filter((b) => b.x < r[0] + r[2] && b.x + b.w > r[0] && b.y < r[1] + r[3] && b.y + b.h > r[1])
      .map((b) => { const l = Math.max(b.x, r[0]), top = Math.max(b.y, r[1]); return [num(l - r[0]), num(top - r[1]), num(Math.min(b.x + b.w, r[0] + r[2]) - l), num(Math.min(b.y + b.h, r[1] + r[3]) - top)]; });
    if (!p.src) { UI.toast('A snip takes the drawing from a PDF page. This sheet has none.'); return null; }
    clip = { pageId, at: [r[0], r[1]], w: r[2], h: r[3], pageSize: [p.w, p.h], data: { src: p.src, index: p.index, rect: r, rot: p.rotate || 0, masks } };
    return clip;
  };
  S.cutRegion = (pageId, rect) => {
    const c = S.copyRegion(pageId, rect);
    if (!c) return null;
    const [x, y] = c.at;
    const low = Math.min(0, ...SP.store.markups(pageId).map((m) => m.z || 0));
    SP.store.addMarkup(SP.store.newMarkup('mask', pageId, G.rectPts([x, y], [num(x + c.w), num(y + c.h)]), { z: low - 1, data: { cut: true } }));
    return c;
  };
  const snipMarkup = (c, pageId, x, y) => SP.store.newMarkup('snip', pageId, G.rectPts([num(x), num(y)], [num(x + c.w), num(y + c.h)]), { data: JSON.parse(JSON.stringify(c.data)) });
  const picked = (m) => {
    UI.use('select'); SP.selection.set([m.id]);
  };
  // Pastes at x, y (top left); without them, in the same place it came from.
  S.paste = (pageId, x, y) => {
    if (!clip) { UI.toast('Snip something first.'); return null; }
    if (!V.source(clip.data.src)) { UI.toast('That snip belongs to a file that is no longer open.'); return null; }
    const m = SP.store.addMarkup(snipMarkup(clip, pageId, x === undefined ? clip.at[0] : x, y === undefined ? clip.at[1] : y));
    picked(m);
    return m;
  };
  S.pasteOnNewSheet = () => {
    if (!clip || !V.source(clip.data.src)) { UI.toast('Snip something first.'); return null; }
    const list = pages(), [w, ht] = clip.pageSize;
    const page = { id: SP.uid('p'), n: 0, src: null, index: 0, w, h: ht, rotate: 0 };
    list.splice(indexOf(V.current()) + 1, 0, page);
    const m = snipMarkup(clip, page.id, clip.at[0], clip.at[1]);
    SP.store.tx((t) => { renumber(t, list); t.put('mk:' + m.id, m); });
    V.goTo(page.id);
    picked(m);
    return page;
  };

  // Click to place: an outline follows the pointer.
  const outline = (pageId, x, y, w, ht) => {
    const hud = V.hud(pageId);
    if (!hud) return;
    document.querySelectorAll('.sh-outline').forEach((e) => e.remove());
    V.svgEl('rect', { class: 'sh-outline', x, y, width: w, height: ht }, hud);
  };
  const placeTool = {
    id: 'snip-place', label: 'Place snip', cursor: 'copy',
    down(e) { this.pressed = e.page; outline(e.page, e.pt[0] - clip.w / 2, e.pt[1] - clip.h / 2, clip.w, clip.h); },
    move(e) { outline(e.page, e.pt[0] - clip.w / 2, e.pt[1] - clip.h / 2, clip.w, clip.h); },
    up(e) { if (this.pressed) S.paste(this.pressed, e.pt[0] - clip.w / 2, e.pt[1] - clip.h / 2); this.pressed = null; },
    cancel() { this.pressed = null; },
  };
  S.place = () => {
    if (!clip || !V.source(clip.data.src)) { UI.toast('Snip something first.'); return; }
    V.setTool(placeTool);
    UI.status('Click a sheet to place the snip. Esc to leave. Sheet menu: same place, or new sheet.');
  };

  const choose = (pageId, rect) => UI.dialog('✂ Snip', (body, close) => {
    const clear = () => document.querySelectorAll('.sh-outline').forEach((e) => e.remove());
    const act = (fn) => () => { close(); clear(); if (fn(pageId, rect)) S.place(); };
    body.append(h('p', null, `${num(rect[2] / 72)} × ${num(rect[3] / 72)} in on this sheet. After Copy or Cut, click where it goes.`),
      row(h('button', { type: 'button', id: 'snipCopy', onclick: act(S.copyRegion) }, 'Copy'), h('button', { type: 'button', id: 'snipCut', onclick: act(S.cutRegion) }, 'Cut'), h('button', { type: 'button', onclick: () => { close(); clear(); } }, 'Cancel')),
      h('p', { class: 'sh-note' }, 'A snip stays vector. Content outside the cut stays hidden inside an editable file, and content under a Cut stays under its white mask: this is not redaction. “Save as, Flattened” and shared copies turn them into pixels with nothing hidden.'));
  });
  let start = null, box = null;
  UI.tool({
    id: 'snip', icon: '✂', label: 'Snip', key: 'x', cursor: 'crosshair',
    down(e) { start = e; box = null; },
    move(e) {
      if (!start || e.page !== start.page) return;
      const b = G.bbox([start.pt, e.pt]);
      box = [b.x, b.y, b.w, b.h];
      outline(e.page, b.x, b.y, b.w, b.h);
    },
    up() {
      const from = start;
      start = null;
      if (from && box && box[2] > 3 && box[3] > 3) choose(from.page, box);
      else document.querySelectorAll('.sh-outline').forEach((e) => e.remove());
    },
    cancel() { start = null; document.querySelectorAll('.sh-outline').forEach((e) => e.remove()); },
    stop() { start = null; },
  });
  SP.on('opened', () => { clip = null; });
  // The "click a sheet" line goes when the placing is over.
  let placing = false;
  SP.on('tool', (t) => { if (placing && t !== placeTool) { placing = false; UI.status(''); } if (t === placeTool) placing = true; });

  document.head.append(h('style', null, `
    .sh-outline { fill: rgba(31,95,139,.08); stroke: var(--accent); stroke-width: 1; stroke-dasharray: 5 3; vector-effect: non-scaling-stroke; pointer-events: none; }
    .sh-order { list-style: none; margin: 0; padding: 0; max-height: 55vh; overflow: auto; }
    .sh-order li { display: flex; align-items: center; gap: 8px; padding: 3px; border-bottom: 1px solid var(--soft); cursor: move; }
    .sh-order li[aria-current="true"] { background: var(--mark); }
    .sh-order li span { flex: 1; }
    .sh-order canvas { border: 1px solid var(--soft); background: #fff; flex: none; }
    .sh-note { font-size: 12px; opacity: .8; }`));

  const cmd = (id, label, run) => UI.command({ id, label, menu: 'Sheet', run: need(run) });
  cmd('sheet.new', 'New blank sheet…', blankDialog);
  cmd('sheet.insert', 'Insert pages from a PDF…', insertDialog);
  cmd('sheet.delete', 'Delete this sheet', () => { const n = indexOf(V.current()) + 1; if (S.remove([V.current()])) UI.toast(`Sheet ${n} deleted. Undo brings it back.`); });
  cmd('sheet.up', 'Move sheet earlier', () => S.move(V.current(), indexOf(V.current()) - 1));
  cmd('sheet.down', 'Move sheet later', () => S.move(V.current(), indexOf(V.current()) + 1));
  cmd('sheet.order', 'Reorder sheets…', orderDialog);
  cmd('sheet.rotr', 'Rotate sheet right', () => S.rotate(V.current(), 1));
  cmd('sheet.rotl', 'Rotate sheet left', () => S.rotate(V.current(), -1));
  cmd('sheet.extract', 'Extract pages…', extractDialog);
  cmd('sheet.snip', 'Snip a region (x)', () => UI.use('snip'));
  cmd('sheet.paste', 'Paste snip: click to place', () => S.place());
  cmd('sheet.pasteplace', 'Paste snip in the same place', () => S.paste(V.current()));
  cmd('sheet.pastenew', 'Paste snip on a new sheet', () => S.pasteOnNewSheet());
})();
