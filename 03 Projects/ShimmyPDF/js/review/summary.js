/* ShimmyPDF review/summary: the document as JSON for light reading by an AI or a person: text in reading order,
   images and drawing regions (alt text only when the PDF itself carries it), and the markups.
   Uses SP.review.text and SP.review.tables from compare.js. */
(function () {
  'use strict';
  const UI = SP.ui, h = UI.h, V = SP.viewer, G = SP.geom;
  const R = SP.review;

  // Where on the page, as one of nine words.
  function where(b, w, ht) {
    const x = (b.x + b.w / 2) / w, y = (b.y + b.h / 2) / ht;
    const row = y < 1 / 3 ? 'top' : y < 2 / 3 ? 'middle' : 'bottom', col = x < 1 / 3 ? 'left' : x < 2 / 3 ? 'centre' : 'right';
    return row === 'middle' && col === 'centre' ? 'centre' : row + ' ' + col;
  }
  // Reading order: cut the page at its widest clear gap, columns or bands, and read each part in turn.
  function order(blocks, gapX, gapY) {
    if (blocks.length < 2) return blocks;
    const widest = (at, size) => {
      const sorted = blocks.slice().sort((a, b) => a.box[at] - b.box[at]);
      let end = sorted[0].box[at] + sorted[0].box[size], best = null;
      for (let i = 1; i < sorted.length; i++) {
        const b = sorted[i].box, gap = b[at] - end;
        if (gap > (best ? best.gap : 0)) best = { gap, first: sorted.slice(0, i), rest: sorted.slice(i) };
        end = Math.max(end, b[at] + b[size]);
      }
      return best;
    };
    let col = widest('x', 'w'), band = widest('y', 'h');
    if (col && col.gap < gapX) col = null;
    if (band && band.gap < gapY) band = null;
    // A clear gutter means columns, unless a band gap is wider still.
    const cut = col && (!band || col.gap >= band.gap) ? col : band;
    if (!cut) return blocks.slice().sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
    return order(cut.first, gapX, gapY).concat(order(cut.rest, gapX, gapY));
  }
  const median = (list) => (list.length ? list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)] : 10);

  function blocksOf(lines) {
    const tables = R.tables(lines), used = new Set(tables.flatMap((t) => [...t.lines]));
    // Body size is the size most of the letters are set in.
    const body = median(lines.flatMap((l) => Array(Math.ceil(l.str.length / 10)).fill(l.size)));
    const isHeading = (l) => l.size >= body * 1.18 || (l.str.split(/\s+/).length <= 6 && /[A-Z]{3}/.test(l.str) && l.str === l.str.toUpperCase() && !/[.:;,]$/.test(l.str) && !/\d['"]/.test(l.str));
    const blocks = tables.map((t) => ({ type: 'table', box: t.box, rows: t.rows.map((r) => r.map((c) => c.str)) }));
    let para = null;
    lines.filter((l) => !used.has(l)).sort((a, b) => a.angle - b.angle || a.y - b.y || a.x - b.x).forEach((l) => {
      if (isHeading(l)) { blocks.push({ type: 'heading', box: l.box, text: l.str, size: l.size }); return; }
      // Join with the paragraph just above with the same left edge and size.
      para = blocks.find((p) => p.type === 'paragraph' && p.angle === l.angle && Math.abs(p.size - l.size) < 0.8 && Math.abs(p.box.x - l.box.x) < l.size * 2 && l.y - p.last > 0 && l.y - p.last < l.size * 1.9);
      if (para) { para.text += (para.text.endsWith('-') ? '' : ' ') + l.str; para.box = R.union([para.box, l.box]); para.last = l.y; }
      else blocks.push({ type: 'paragraph', box: l.box, text: l.str, size: l.size, angle: l.angle, last: l.y });
    });
    return order(blocks, body * 2, body * 0.5);
  }

  // Images and drawing regions from the page's drawing instructions, with the marked-content number each sits in.
  async function graphics(pdfPage, page) {
    const vp = R.viewportOf(pdfPage, page), ops = await pdfPage.getOperatorList(), O = pdfjsLib.OPS, U = pdfjsLib.Util;
    const imageOps = new Set([O.paintImageXObject, O.paintInlineImageXObject, O.paintImageMaskXObject, O.paintImageXObjectRepeat, O.paintJpegXObject].filter((x) => x !== undefined));
    const paintOps = new Set([O.stroke, O.closeStroke, O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke, O.shadingFill]);
    let m = vp.transform.slice(), fill = '';
    const saved = [], marked = [], images = [], paths = [];
    const boxOf = (x0, x1, y0, y1) => G.bbox([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => U.applyTransform(p, m)));
    const mcid = () => { for (let i = marked.length - 1; i >= 0; i--) if (marked[i] !== null) return marked[i]; return null; };
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i], a = ops.argsArray[i];
      if (fn === O.save) saved.push(m.slice());
      else if (fn === O.restore) m = saved.pop() || m;
      else if (fn === O.transform) m = U.transform(m, a);
      else if (fn === O.paintFormXObjectBegin) { saved.push(m.slice()); if (a && a[0]) m = U.transform(m, a[0]); }
      else if (fn === O.paintFormXObjectEnd) m = saved.pop() || m;
      else if (fn === O.beginMarkedContent) marked.push(null);
      else if (fn === O.beginMarkedContentProps) marked.push(typeof a[1] === 'number' ? a[1] : null);
      else if (fn === O.endMarkedContent) marked.pop();
      else if (fn === O.setFillRGBColor) fill = `${a[0]},${a[1]},${a[2]}`;
      else if (imageOps.has(fn)) images.push({ box: boxOf(0, 1, 0, 1), mcid: mcid() });
      else if (fn === O.constructPath && a[2] && paintOps.has(ops.fnArray[i + 1])) {
        const box = boxOf(a[2][0], a[2][1], a[2][2], a[2][3]);
        const background = (ops.fnArray[i + 1] === O.fill || ops.fnArray[i + 1] === O.eoFill) && (fill === '255,255,255' || box.w * box.h > vp.width * vp.height * 0.9);
        if (!background && isFinite(box.x + box.w + box.y + box.h)) paths.push({ box, n: 1, mcids: new Set([mcid()]) });
      }
    }
    return { images, paths };
  }
  // Paths that touch or nearly touch make one drawing.
  function regions(paths) {
    const near = (a, b) => a.x <= b.x + b.w + 10 && b.x <= a.x + a.w + 10 && a.y <= b.y + b.h + 10 && b.y <= a.y + a.h + 10;
    let list = paths.slice(0, 6000), merged = true;
    while (merged) {
      merged = false;
      const out = [];
      list.forEach((p) => {
        const hit = out.find((q) => near(p.box, q.box));
        if (hit) { hit.box = R.union([hit.box, p.box]); hit.n += p.n; p.mcids.forEach((x) => hit.mcids.add(x)); merged = true; } else out.push({ box: p.box, n: p.n, mcids: new Set(p.mcids) });
      });
      list = out;
    }
    return list;
  }
  // Alt text from the structure tree: { byMcid: Map, list: [{ alt, ids }] }.
  async function altText(pdfPage) {
    const tree = await pdfPage.getStructTree(), found = [];
    const ids = (node) => (node.children || []).flatMap((c) => (c.type === 'content' ? [c.id] : ids(c)));
    const walk = (node) => {
      if (!node) return;
      if (typeof node.alt === 'string' || node.role === 'Figure') found.push({ alt: node.alt || '', mcids: ids(node).map((id) => Number(String(id).split('_mc')[1])).filter((n) => !isNaN(n)) });
      else (node.children || []).forEach(walk);
    };
    walk(tree);
    return found;
  }
  async function figures(pdfPage, page, tables) {
    const { images, paths } = await graphics(pdfPage, page), alts = await altText(pdfPage), taken = new Set();
    const match = (mcids) => { const i = alts.findIndex((a) => a.mcids.some((n) => mcids.includes(n))); if (i < 0) return ''; taken.add(i); return alts[i].alt; };
    const out = images.filter((i) => i.box.w > 8 && i.box.h > 8).map((i) => ({ kind: 'image', alt: match([i.mcid]), box: i.box }));
    const inTable = (b) => tables.some((t) => b.x >= t.box.x - 30 && b.y >= t.box.y - 14 && b.x + b.w <= t.box.x + t.box.w + 70 && b.y + b.h <= t.box.y + t.box.h + 14);
    regions(paths).filter((r) => r.box.w >= 36 && r.box.h >= 24 && !inTable(r.box)).forEach((r) => out.push({ kind: 'drawing', alt: match([...r.mcids]), box: r.box }));
    // Alt text that could not be placed is still passed on.
    alts.forEach((a, i) => { if (!taken.has(i) && a.alt) out.push({ kind: 'image', alt: a.alt, box: null }); });
    return out;
  }

  const roundBox = (b) => [b.x, b.y, b.w, b.h].map(Math.round);
  async function pageSummary(page, number, compact) {
    const pdfPage = await V.pdfPage(page);
    const lines = pdfPage ? await R.text(pdfPage, page) : [];
    const blocks = blocksOf(lines), at = (b) => where(b, page.w, page.h);
    const headings = blocks.filter((b) => b.type === 'heading');
    const title = headings.length ? headings.reduce((a, b) => (b.size > a.size + 0.5 ? b : a)).text : '';
    const marks = SP.store.markups(page.id);
    if (compact) {
      const out = { page: number, label: page.label || '', title, text: blocks.map((b) => (b.type === 'table' ? b.rows.map((r) => r.join(' | ')).join('\n') : b.text)).join('\n') };
      const notes = marks.filter((m) => m.text).map((m) => m.text);
      if (notes.length) out.markups = notes;
      return out;
    }
    const tables = blocks.filter((b) => b.type === 'table');
    const images = pdfPage ? await figures(pdfPage, page, tables) : [];
    if (pdfPage) pdfPage.cleanup();
    return {
      page: number, label: page.label || '', size: [Math.round(page.w), Math.round(page.h)], title,
      text: blocks.map((b) => (b.type === 'table' ? { type: b.type, position: at(b.box), rows: b.rows } : { type: b.type, position: at(b.box), text: b.text })),
      images: images.map((i) => (i.box ? { kind: i.kind, alt: i.alt, position: at(i.box), box: roundBox(i.box) } : { kind: i.kind, alt: i.alt, position: null })),
      markups: marks.map((m) => {
        const t = SP.types.get(m.type), b = SP.types.bbox(m);
        const o = { type: t ? t.label : m.type, text: m.text || '', author: m.author, date: m.at, status: m.status || 'open', position: at(b), box: roundBox(b) };
        if (m.tier) o.tier = m.tier;
        return o;
      }),
    };
  }
  async function summary(opts) {
    opts = opts || {};
    const pages = SP.store.pages(), out = { file: (SP.doc && SP.doc.name) || '', pages: [] };
    if (!opts.compact) out.units = 'page points (1/72 inch), origin top left, box = [x, y, width, height]';
    for (let i = 0; i < pages.length; i++) {
      if (opts.progress) opts.progress(i + 1, pages.length);
      out.pages.push(await pageSummary(pages[i], i + 1, !!opts.compact));
      if (i % 5 === 4) await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  }

  function dialog() {
    if (!SP.doc) { UI.toast('Open a PDF first.'); return; }
    UI.dialog('Summary as JSON', (body) => {
      body.parentNode.classList.add('rv-wide');
      let text = '', run = 0;
      const compact = h('input', { type: 'checkbox', id: 'rv-compact' });
      const note = h('span', { role: 'status', class: 'rv-status' }), area = h('textarea', { id: 'rv-json', readonly: true, rows: 18, spellcheck: 'false', 'aria-label': 'Summary JSON', style: 'width:100%;font:12px ui-monospace,monospace' });
      const copy = h('button', { type: 'button', id: 'rv-copy', disabled: true, onclick: async () => {
        try { await navigator.clipboard.writeText(text); UI.toast('Summary copied.'); }
        catch (e) { area.value = text; area.focus(); area.select(); if (document.execCommand('copy')) UI.toast('Summary copied.'); else UI.toast('Select the text and copy it.'); }
      } }, 'Copy');
      const save = h('button', { type: 'button', id: 'rv-download', disabled: true, onclick: () => R.download(R.baseName() + '-summary.json', text, 'application/json') }, 'Download');
      const make = async () => {
        const mine = ++run;
        copy.disabled = save.disabled = true; area.value = ''; note.textContent = 'Reading…';
        try {
          const data = await summary({ compact: compact.checked, progress: (i, n) => { if (mine === run) note.textContent = `Reading page ${i} of ${n}…`; } });
          if (mine !== run) return;
          text = JSON.stringify(data, null, compact.checked ? 0 : 1);
          area.value = text.length > 200000 ? text.slice(0, 200000) + '\n… (cut for the preview; Copy and Download hold all of it)' : text;
          note.textContent = `${data.pages.length} pages, ${Math.ceil(text.length / 1024)} KB`;
          copy.disabled = save.disabled = false;
        } catch (e) { SP.err(e); note.textContent = 'The summary could not be made.'; }
      };
      compact.addEventListener('change', make);
      body.append(h('div', { class: 'rv-row' }, h('label', null, compact, ' text only, compact'), copy, save, note), area,
        h('p', { class: 'rv-limits' }, 'Alt text comes only from the PDF itself; where it has none, "alt" is empty. Headings, tables and reading order are worked out from positions and can be wrong. Scanned pages have no text.'));
      make();
    });
  }
  UI.command({ id: 'review.summary', label: 'Summary (JSON)…', menu: 'Review', run: dialog });
  R.summary = summary;
})();
