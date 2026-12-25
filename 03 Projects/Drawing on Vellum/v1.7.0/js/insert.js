/* Drawing on Vellum: pictures on a sheet. A photo, a sketch detail or a splat still is a record in s.rect.pics (bottom
   first). Its file is kept on this device as pic:<id> and, when signed in, in the bucket at <sheet>/<id>.
   The rules at the top are pure (tests/test_insert.js). The page part below reads the page through `geo`, the small
   set of functions app.js hands over, so this file does not reach into app.js's closure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const FINGER = 48, MAX_SIDE = 2000, PNG_LIMIT = 1.5 * 1024 * 1024, SEND_LIMIT = 24 * 1024 * 1024;
  const CLEAN = (t) => String(t).replace(/[“”″]/g, '"').replace(/[‘’′]/g, "'").replace(/\s+/g, ' ').trim();

  // ---------- pure rules ---------------------------------------------------------------
  // A number: 6, 6.5, 1/2, 6 1/2. NaN for anything else.
  function num(t) {
    const whole = /^(\d+) (\d+)\/(\d+)$/.exec(t), frac = /^(\d+)\/(\d+)$/.exec(t);
    if (whole) return whole[3] > 0 ? Number(whole[1]) + whole[2] / whole[3] : NaN;
    if (frac) return frac[2] > 0 ? frac[1] / frac[2] : NaN;
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }
  // A length typed by hand: 30, 30", 2', 2'-6", 2' 6 1/2", 6 1/2". Inches out, or null for anything else.
  function inches(text) {
    const t = CLEAN(text || '');
    const ft = /^(.*?)'(?:\s*-?\s*(.*))?$/.exec(t);
    let total;
    if (ft) {
      const feet = num(ft[1].trim()), rest = (ft[2] || '').replace(/\s*(?:"|in|inches)$/, '').trim();
      total = feet * 12 + (rest ? num(rest) : 0);
    } else total = num(t.replace(/\s*(?:"|in|inches)$/, '').trim());
    return Number.isFinite(total) && total > 0 && total <= 100000 ? Math.round(total * 1000) / 1000 : null;
  }
  // The longest side is at most MAX_SIDE; a smaller picture is left as it is.
  function fitSize(w, h, max = MAX_SIDE) {
    const k = Math.min(1, max / Math.max(w, h, 1));
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  }
  // A PNG source stays PNG when its PNG is under the limit (snips are line art). Everything else is a JPEG.
  const keepType = (source, pngBytes) => (source === 'image/png' && pngBytes <= PNG_LIMIT ? 'image/png' : 'image/jpeg');
  // The box of a w by h picture in a window, centred. Each one after the first in a row steps down and right a little.
  function boxIn(win, w, h, n = 0) {
    const k = Math.min(win.w, win.h) * 0.04 * (n % 8);
    return { u: win.u0 + (win.w - w) / 2 + k, v: win.v0 + (win.h - h) / 2 + k, w, h };
  }
  // The same, centred exactly on a point (inches), for a picture dropped on a sheet.
  const boxAt = (at, w, h) => ({ u: at[0] - w / 2, v: at[1] - h / 2, w, h });
  // The size of a new picture on a window: at most 60% of its width and 80% of its height, with its shape kept.
  function fitBox(win, ratio) {
    const w = Math.min(0.6 * win.w, 0.8 * win.h * ratio);
    return { w, h: w / ratio };
  }
  const inside = (win, b) => b.u >= win.u0 - 1e-9 && b.v >= win.v0 - 1e-9 && b.u + b.w <= win.u0 + win.w + 1e-9 && b.v + b.h <= win.v0 + win.h + 1e-9;
  function pad(b, f = 0.1) { return { u0: b.u0 - b.w * f, v0: b.v0 - b.h * f, w: b.w * (1 + 2 * f), h: b.h * (1 + 2 * f) }; }
  // The window for a box that must be seen. Unchanged if it fits; else widened to show it, never shrunk. On an empty
  // sheet the window is fitted round the box instead. The frame's shape (aspect) is kept.
  function windowFor(win, box, aspect, empty) {
    if (empty) return V.frame.cover([pad({ u0: box.u, v0: box.v, w: box.w, h: box.h })], aspect);
    if (inside(win, box)) return win;
    const u0 = Math.min(win.u0, box.u), v0 = Math.min(win.v0, box.v);
    const u1 = Math.max(win.u0 + win.w, box.u + box.w), v1 = Math.max(win.v0 + win.h, box.v + box.h);
    return V.frame.shape({ u0, v0, w: u1 - u0, h: v1 - v0 }, aspect);
  }
  // A corner is dragged; the opposite corner stays where it is and the picture keeps its proportions.
  // corner: 'se' | 'ne' | 'sw' | 'nw'. at: the dragged point, in sheet inches. Returns { u, v, w, h }.
  function resized(p, corner, at, minW = 0.2) {
    const aspect = p.w / p.h, right = corner.includes('e'), bottom = corner.includes('s');
    const ax = right ? p.u : p.u + p.w, ay = bottom ? p.v : p.v + p.h;     // the fixed corner
    const dx = at[0] - ax, dy = at[1] - ay;
    const w = Math.max(minW, Math.abs(dx), Math.abs(dy) * aspect), h = w / aspect;
    return { u: right ? ax : ax - w, v: bottom ? ay : ay - h, w, h };
  }
  // The same picture at another width (inches), upper left kept, proportions kept.
  const scaled = (p, w) => ({ u: p.u, v: p.v, w, h: w * p.h / p.w });
  // Two copies of a sheet's pictures, kept by id, minus any either side has removed. Mine goes on top of theirs.
  function mergeRect(mine = {}, theirs = {}) {
    const gone = [...new Set([...(mine.gone || []), ...(theirs.gone || [])])];
    const had = new Set((mine.pics || []).map((p) => p.id));
    const pics = (theirs.pics || []).filter((p) => !had.has(p.id)).concat(mine.pics || []).filter((p) => !gone.includes(p.id));
    return { pics, gone };
  }

  Object.assign(V, {
    pics: { MAX_SIDE, PNG_LIMIT, SEND_LIMIT, inches, fitSize, keepType, fitBox, boxIn, boxAt, inside, windowFor, resized, scaled, mergeRect },
  });

  // ---------- the page ----------------------------------------------------------------
  // The functions this file needs from app.js (geo): sheets, inUse, addSheet, unfold, together, screenRect,
  // toInches, hit, tool, touch, redraw, draw, toast, fail, cloud, signedIn, boardTop, boardSize.
  function createInserts(geo) {
    const board = document.querySelector('#board');
    const $ = (sel) => document.querySelector(sel);
    const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const images = new Map();   // pic id -> { state: 'loading' | 'ready' | 'missing', src, items, factor, b, at }
    let picked = null;          // { sheet, pic }: the picture being handled
    let drag = null;            // { kind: 'move' | 'size', id, s, p, xy, from, u, v, moved }
    let tap = null;             // a press with the Move tool on a picture: it is picked on lift if it did not move
    let lib = null, splats = null;
    let pendingFiles = [];      // removed pictures whose files go at the next change or page load
    let lastRemoved = null;     // { sheet, pic, strokes }: what Undo puts back
    let wantUnder = false;      // the next file picked goes under the sheet, as its own sheet
    const pictures = (s) => (s && s.rect && s.rect.pics) || [];
    const sheetOf = (id) => geo.sheets().find((s) => s.id === id);
    const pickedPic = () => {
      const s = picked && sheetOf(picked.sheet), p = s && pictures(s).find((q) => q.id === picked.pic);
      if (!p) { picked = null; return null; }
      return { s, p };
    };
    const boxOf = (s, p, r) => { const k = r.body.w / s.win.w; return { x: r.body.x + (p.u - s.win.u0) * k, y: r.body.y + (p.v - s.win.v0) * k, w: p.w * k, h: p.h * k }; };
    const inBox = (xy, b) => {                             // a small picture still has a finger-sized area to touch
      const px = Math.max(0, (FINGER - b.w) / 2), py = Math.max(0, (FINGER - b.h) / 2);
      return xy[0] >= b.x - px && xy[0] <= b.x + b.w + px && xy[1] >= b.y - py && xy[1] <= b.y + b.h + py;
    };
    // Where the corner handle's middle goes: on the corner, or just outside it when the picture is too small to share.
    const gripAt = (b) => { const out = Math.min(b.w, b.h) < 2 * FINGER ? FINGER / 2 + Math.max(0, (FINGER - Math.min(b.w, b.h)) / 2) : 0; return [b.x + b.w + out, b.y + b.h + out]; };
    const isPicture = (f) => !!f && (/^image\//.test(f.type || '') || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(f.name || ''));
    const nameOf = (f, fallback) => ((f && f.name) || '').replace(/\.[^.]+$/, '').trim().slice(0, 60) || fallback || 'Picture';
    const touch = (s) => geo.touch(s);

    // ---------- reading and making the pictures ------------------------------------
    const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), type, q));
    // Any picture the browser can read; an <img> when the decoder refuses (phone photos are upright either way).
    async function decode(blob) {
      if (window.createImageBitmap) { try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { /* try the <img> below */ } }
      const url = URL.createObjectURL(blob);
      try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { URL.revokeObjectURL(url); }
    }
    // Shrinks a picture to MAX_SIDE. Re-encoding through a canvas also drops the photo's location data (EXIF GPS).
    async function prepare(file) {
      const src = await decode(file);
      const size = V.pics.fitSize(src.width, src.height);
      const c = document.createElement('canvas');
      c.width = size.w; c.height = size.h;
      c.getContext('2d').drawImage(src, 0, 0, size.w, size.h);
      if (src.close) src.close();
      const png = file.type === 'image/png' ? await toBlob(c, 'image/png') : null;
      const type = V.pics.keepType(file.type, png ? png.size : Infinity);
      const blob = type === 'image/png' ? png : await toBlob(c, 'image/jpeg', 0.85);
      return { blob, type, w: size.w, h: size.h, src: c };
    }
    const photoRec = (prep, name, from, kind = 'photo') => ({ id: uid('pic'), kind, name, blob: prep.blob, type: prep.type, w0: prep.w, h0: prep.h, src: prep.src, from });

    // The sheet to put things on: the one in use; a new sheet if there is none, or it is a 3-D view or still loading.
    function target() {
      let s = geo.inUse();
      if (!s || s.kind === 'view' || s.partial) s = geo.addSheet();
      if (s.rect.folded) geo.unfold(s);
      return s;
    }
    const usable = (spot) => !!spot && !!sheetOf(spot.sheet.id) && spot.sheet.kind !== 'view' && !spot.sheet.partial && !spot.sheet.rect.folded;

    // ---------- putting pictures on a sheet -----------------------------------------
    // A change to the pictures: the last removal can no longer be undone, so its file goes now.
    function changed() {
      const ids = pendingFiles;
      pendingFiles = []; lastRemoved = null;
      for (const id of ids) forgetFiles(id).catch(geo.fail);
    }
    // A picture's files on this device: its picture, and a splat's own file (kept here only, never uploaded).
    const forgetFiles = (id) => Promise.all([V.store.del(`pic:${id}`), V.store.del(`splat:${id}`)]);
    function setPics(s, list) { s.rect = Object.assign({}, s.rect, { pics: list }); }
    function putPic(s, id, patch) { setPics(s, pictures(s).map((q) => (q.id === id ? Object.assign({}, q, patch) : q))); }
    function edit(s, id, patch) { changed(); putPic(s, id, patch); touch(s); geo.redraw(s); }

    // Photos and splat stills: each one centred in the window (60% of its width), or on the point dropped on.
    async function commit(recs, spot) {
      for (const r of recs) await V.store.put(`pic:${r.id}`, r.blob);
      const s = usable(spot) ? spot.sheet : target();
      changed();
      const base = pictures(s).length;                       // each one after the first steps down and right, even when pasted apart
      const made = recs.map((r, n) => {
        const size = V.pics.fitBox(s.win, r.w0 / r.h0), w = size.w, h = size.h;
        const b = spot && usable(spot) && spot.at ? V.pics.boxAt(spot.at, w, h) : V.pics.boxIn(s.win, w, h, base + n);
        return { id: r.id, kind: r.kind, name: r.name, u: b.u, v: b.v, w: b.w, h: b.h, fade: 1, type: r.type, sent: false, from: r.from };
      });
      setPics(s, pictures(s).concat(made));
      for (const r of recs) images.set(r.id, { state: 'ready', src: r.src });
      picked = { sheet: s.id, pic: made[made.length - 1].id };
      touch(s); geo.redraw(s);
      return made;
    }
    // A sketch detail goes down at real size, centred. The window is widened to show it, or fitted on an empty sheet.
    async function commitDetail(rec) {
      await V.store.put(`pic:${rec.id}`, rec.blob);
      const s = target(), win = s.win, d = V.board.dims(s);
      const empty = !(s.strokes || []).length && !pictures(s).length;
      const nwin = V.pics.windowFor(win, V.pics.boxIn(win, rec.w, rec.h), d.w / d.h, empty);
      const box = V.pics.boxIn(nwin, rec.w, rec.h);
      changed();
      if (nwin !== win) for (const q of geo.together(s)) { q.win = Object.assign({}, nwin); q.rect = Object.assign({}, q.rect, { hand: true }); touch(q); }
      const pic = { id: rec.id, kind: 'detail', name: rec.name, u: box.u, v: box.v, w: rec.w, h: rec.h, fade: 1, type: 'application/json', sent: false, from: rec.from };
      setPics(s, pictures(s).concat([pic]));
      images.set(rec.id, { state: 'ready', items: rec.items, factor: rec.factor, b: rec.b });
      picked = { sheet: s.id, pic: pic.id };
      touch(s); geo.redraw(s);
      return pic;
    }

    async function addFiles(files, spot, fallback) {
      const recs = [];
      for (const f of [...files].filter(isPicture)) {
        try { recs.push(photoRec(await prepare(f), nameOf(f, fallback), { file: nameOf(f, fallback) })); }
        catch (e) { geo.toast('This picture could not be opened. Try a JPEG or PNG.'); }
      }
      if (!recs.length) { if (![...files].some(isPicture)) geo.toast('That is not a picture. Try a JPEG or PNG.'); return []; }
      return (await commit(recs, spot)).map((p) => p.id);
    }
    // ---------- a picture as a sheet of its own, under the one in use, so it is traced like a plan ----------
    async function asUnderlay(rec, at) {
      await V.store.put(`pic:${rec.id}`, rec.blob);
      const base = geo.underSheet(rec.name);
      if (!base) return null;
      const win = base.win, ratio = rec.w0 / rec.h0, w = Math.min(win.w * 0.94, win.h * 0.94 * ratio), h = w / ratio;
      const box = at || { u: win.u0 + (win.w - w) / 2, v: win.v0 + (win.h - h) / 2, w, h };      // kept where it was, or filling the sheet
      changed();
      setPics(base, [{ id: rec.id, kind: 'photo', name: rec.name, u: box.u, v: box.v, w: box.w, h: box.h, fade: 1, type: rec.type, sent: false, from: rec.from }]);
      images.set(rec.id, { state: 'ready', src: rec.src });
      unpick(); touch(base); geo.layUnder(base);
      return base;
    }
    async function underlayFiles(files) {
      const f = [...files].find(isPicture);
      let rec = null;
      try { if (f) rec = photoRec(await prepare(f), nameOf(f, 'underlay'), { file: nameOf(f, 'underlay') }); } catch (e) { rec = null; }
      if (!rec) { geo.toast('That picture could not be opened. Try a JPEG or PNG.'); return null; }
      return asUnderlay(rec);
    }
    // The picked picture moves to its own sheet under the one it was on, in the same place.
    async function pickedUnder() {
      const pk = pickedPic();
      if (!pk || pk.p.kind === 'detail') { geo.toast('A sketch detail stays on its sheet. Pick a photo or a snip.'); return; }
      const blob = await V.store.get(`pic:${pk.p.id}`).catch(() => null);
      if (!blob) { geo.toast('That picture is not on this device yet.'); return; }
      const { p } = pk, rec = { id: uid('pic'), name: p.name, blob, type: p.type, w0: p.w, h0: p.h, src: (images.get(p.id) || {}).src || await decode(blob), from: p.from };
      if (await asUnderlay(rec, { u: p.u, v: p.v, w: p.w, h: p.h })) { removePic(pk.s, p); lastRemoved = null; }
    }
    async function insertDetail(d) {
      if (!V.detail) { geo.toast('Details cannot be shown in this copy of the page.'); return null; }
      const factor = d.factor > 0 ? d.factor : 1, b = V.detail.bounds(d.items, factor);
      const w = b.w, h = b.h;                                // Quick Detail draws in real inches; the scale only sizes its notes
      if (!(w > 0 && h > 0)) { geo.toast('That detail has nothing in it to put on the sheet.'); return null; }
      const blob = new Blob([JSON.stringify({ items: d.items, factor })], { type: 'application/json' });
      return commitDetail({ id: uid('pic'), name: (d.name || 'Detail').slice(0, 60), blob, w, h, items: d.items, factor, b, from: d.from || {} });
    }
    async function insertPicture(d) {
      try {
        const rec = photoRec(await prepare(d.blob), (d.name || 'Picture').slice(0, 60), d.from || {});
        return commit([rec]);
      } catch (e) { geo.toast('This picture could not be opened. Try a JPEG or PNG.'); return null; }
    }
    async function insertStill(d) {
      let prep;
      try { prep = await prepare(d.blob); } catch (e) { geo.toast('This picture could not be opened. Try a JPEG or PNG.'); return null; }
      const rec = photoRec(prep, (d.name || 'Splat').slice(0, 60), d.from || {}, 'splat');
      if (d.aspect > 0) { rec.w0 = d.aspect; rec.h0 = 1; }
      if (d.splat) await V.store.put(`splat:${rec.id}`, d.splat);      // the splat itself stays on this device
      return commit([rec]);
    }
    async function updateStill(id, d) {
      const s = geo.sheets().find((q) => pictures(q).some((p) => p.id === id)), p = s && pictures(s).find((q) => q.id === id);
      if (!p) { geo.toast('That splat is no longer on the sheet.'); return; }
      let prep;
      try { prep = await prepare(d.blob); } catch (e) { geo.toast('This picture could not be opened. Try a JPEG or PNG.'); return; }
      await V.store.put(`pic:${id}`, prep.blob);
      images.set(id, { state: 'ready', src: prep.src });
      const aspect = d.aspect > 0 ? d.aspect : prep.w / prep.h;
      edit(s, id, { type: prep.type, from: d.from || p.from, sent: false, h: p.w / aspect });
    }

    // ---------- loading the files to paint them -------------------------------------
    function entry(p, sid) {
      let e = images.get(p.id);
      if (!e || (e.state === 'missing' && Date.now() - e.at > 15000 && geo.signedIn())) {
        e = { state: 'loading', at: Date.now() };
        images.set(p.id, e);
        load(p, sid, e);
      }
      return e;
    }
    // From this device; if it is not here and the user is signed in, from the bucket (then kept here too).
    async function load(p, sid, e) {
      try {
        let blob = await V.store.get(`pic:${p.id}`).catch(() => null);
        if (!blob && geo.signedIn()) { blob = await geo.cloud.getMedia(`${sid}/${p.id}`); await V.store.put(`pic:${p.id}`, blob).catch(() => {}); }
        if (!blob) throw new Error('not on this device');
        if (p.kind === 'detail') {
          const j = JSON.parse(await blob.text());
          Object.assign(e, { items: j.items, factor: j.factor || 1, b: V.detail ? V.detail.bounds(j.items, j.factor || 1) : null, state: 'ready' });
        } else Object.assign(e, { src: await decode(blob), state: 'ready' });
      } catch (err) { Object.assign(e, { state: 'missing', at: Date.now() }); }
      const s = sheetOf(sid);
      if (s) geo.redraw(s);
    }
    function placeholder(c, x, y, w, h, name, state) {
      c.fillStyle = 'rgba(255,253,247,0.85)';
      c.fillRect(x, y, w, h);
      c.setLineDash([6, 4]); c.strokeStyle = '#8d877b'; c.lineWidth = 1.5;
      c.strokeRect(x, y, w, h);
      c.setLineDash([]);
      const f = Math.max(4, w / 14);                       // the name grows with the picture
      c.save();
      c.beginPath(); c.rect(x, y, w, h); c.clip();
      c.fillStyle = '#2d2a26';
      c.font = `${f}px system-ui, sans-serif`;
      c.fillText(state === 'missing' ? `${name} (not on this device)` : `${name}…`, x + 6, y + f + 6);
      c.restore();
    }
    // Pictures are painted under the grid and the lines, so a drawing is always on top and can be traced over.
    function paint(c, s, box, opaque, only) {
      const list = pictures(s);
      if (!list.length) return;
      const kk = box.w / s.win.w, keep = c.globalAlpha, ink = opaque ? 1 : V.frame.ink(s.rect);
      for (const p of list) {
        const x = box.x + (p.u - s.win.u0) * kk, y = box.y + (p.v - s.win.v0) * kk, w = p.w * kk, h = p.h * kk;
        if ((only && p.kind !== only) || x > box.x + box.w || y > box.y + box.h || x + w < box.x || y + h < box.y) continue;
        const e = entry(p, s.id);
        c.globalAlpha = ink * (p.fade === undefined ? 1 : p.fade);
        if (e.state === 'ready' && p.kind === 'detail' && e.b) {
          V.detail.paint(c, e.items, e.factor, { x: x - e.b.u0 * kk, y: y - e.b.v0 * kk, k: kk });
        } else if (e.state === 'ready' && e.src && p.kind !== 'detail') c.drawImage(e.src, x, y, w, h);
        else placeholder(c, x, y, w, h, p.name, e.state);
      }
      c.globalAlpha = keep;
    }
    // Part of the sheet's cache key, so a picture that arrives or moves is drawn again.
    const key = (s) => pictures(s).map((p) => `${p.id}:${p.u},${p.v},${p.w},${p.h},${p.fade}:${(images.get(p.id) || {}).state || '-'}`).join('|');

    // ---------- the picked picture: its outline, handle and bar ----------------------
    function fillBar(s, p) {
      const name = $('#pickName'), width = $('#pickWidth'), fade = $('#pickFade'), scale = $('#pickScale');
      if (name.textContent !== p.name) name.textContent = p.name;
      width.readOnly = p.kind === 'detail';
      if (document.activeElement !== width) { const v = V.formatLength(p.w); if (width.value !== v) width.value = v; }
      const sc = p.kind === 'detail' && p.from && p.from.scale;
      scale.hidden = !sc;
      if (sc && scale.textContent !== `Scale ${sc}`) scale.textContent = `Scale ${sc}`;
      if (document.activeElement !== fade) fade.value = String(Math.round((p.fade === undefined ? 1 : p.fade) * 100));
      const many = pictures(s).length > 1;
      $('#pickBack').hidden = $('#pickFront').hidden = !many;
      $('#pickTurn').hidden = !(p.kind === 'splat' && splats);
    }
    function overlay(c) {
      const pk = pickedPic(), bar = $('#pickBar'), grip = $('#pickHandle');
      if (!pk) { bar.hidden = true; grip.hidden = true; return; }
      const box = boxOf(pk.s, pk.p, geo.screenRect(pk.s)), v = geo.boardSize(), top = geo.boardTop();
      const seen = !pk.s.rect.folded && box.x < v.w && box.y < v.h && box.x + box.w > 0 && box.y + box.h > 0;
      bar.hidden = grip.hidden = !seen;
      if (!seen) return;
      grip.hidden = pk.p.kind === 'detail';                     // a detail keeps its true size
      c.save();
      c.setLineDash([8, 5]); c.strokeStyle = '#2d2a26'; c.lineWidth = 2;
      c.strokeRect(box.x, box.y, box.w, box.h);
      c.restore();
      const g = gripAt(box);
      Object.assign(grip.style, { left: `${g[0] - FINGER / 2}px`, top: `${g[1] - FINGER / 2 + top}px` });
      fillBar(pk.s, pk.p);
      const bw = bar.offsetWidth, bh = bar.offsetHeight;
      let y = box.y - bh - 10;
      if (y < 44) y = box.y + box.h + 10;                                  // above the picture (not over the sheet's title), else below it
      Object.assign(bar.style, {
        left: `${Math.min(Math.max(box.x, 6), Math.max(6, v.w - bw - 6))}px`,
        top: `${Math.min(Math.max(y, 6), Math.max(6, v.h - bh - 6)) + top}px`,
      });
    }
    function unpick() { if (picked) { picked = null; geo.draw(); } }
    function pick(s, p) { picked = { sheet: s.id, pic: p.id }; geo.draw(); }

    // A picture goes; its file stays until Undo is no longer possible, and its bucket file goes at the next sync.
    function removePic(s, p) {
      changed();
      setPics(s, pictures(s).filter((q) => q.id !== p.id));
      s.rect = Object.assign({}, s.rect, { gone: [...(s.rect.gone || []), p.id] });
      if (p.sent) s.dropFiles = [...(s.dropFiles || []), p.id];
      pendingFiles.push(p.id);
      lastRemoved = { sheet: s.id, pic: p, strokes: (s.strokes || []).length };
      unpick(); touch(s); geo.redraw(s);
    }
    // The Undo button, right after a removal: puts the picture back. False when there is nothing to put back.
    function undoRemove() {
      const r = lastRemoved;
      if (!r) return false;
      lastRemoved = null;
      const s = sheetOf(r.sheet);
      if (!s || (s.strokes || []).length !== r.strokes) return false;
      pendingFiles = pendingFiles.filter((id) => id !== r.pic.id);
      s.rect = Object.assign({}, s.rect, { gone: (s.rect.gone || []).filter((id) => id !== r.pic.id) });
      s.dropFiles = (s.dropFiles || []).filter((id) => id !== r.pic.id);
      setPics(s, pictures(s).concat([Object.assign({}, r.pic, { sent: false })]));     // sent again: the bucket may have lost it
      picked = { sheet: s.id, pic: r.pic.id };
      touch(s); geo.redraw(s);
      return true;
    }
    function reorder(front) {
      const pk = pickedPic();
      if (!pk) return;
      const rest = pictures(pk.s).filter((q) => q.id !== pk.p.id);
      changed();
      setPics(pk.s, front ? rest.concat([pk.p]) : [pk.p].concat(rest));
      touch(pk.s); geo.redraw(pk.s);
    }

    // ---------- gestures, called first from app.js ----------------------------------
    // A press. True when the picture took it. The Move tool picks a picture on a tap, and still pans on a drag.
    function down(e, xy, h) {
      const pk = pickedPic();
      if (pk) {
        if (inBox(xy, boxOf(pk.s, pk.p, geo.screenRect(pk.s))) && !pk.s.rect.lock) { startMove(e, xy, pk); return true; }
        unpick();
      }
      if (h && !h.bar && geo.tool() === 'hand' && !h.sheet.rect.lock) {
        const under = pictures(h.sheet).slice().reverse().find((p) => inBox(xy, boxOf(h.sheet, p, h.rect)));
        if (under) tap = { id: e.pointerId, s: h.sheet.id, p: under.id, at: xy };
      }
      return false;
    }
    function startMove(e, xy, pk) {
      changed();
      drag = { kind: 'move', id: e.pointerId, s: pk.s.id, p: pk.p.id, xy, from: geo.toInches(pk.s, geo.screenRect(pk.s), xy[0], xy[1]), u: pk.p.u, v: pk.p.v, moved: false };
    }
    // A move. True when the picture took it; false lets the board pan (or the Pencil draw).
    function move(e, xy) {
      if (tap && tap.id === e.pointerId) { if (Math.hypot(xy[0] - tap.at[0], xy[1] - tap.at[1]) > 6) tap = null; return false; }
      if (!drag || drag.id !== e.pointerId || drag.kind !== 'move') return false;
      const s = sheetOf(drag.s);
      if (!s) { drag = null; return true; }
      if (!drag.moved && Math.hypot(xy[0] - drag.xy[0], xy[1] - drag.xy[1]) < 4) return true;
      const now = geo.toInches(s, geo.screenRect(s), xy[0], xy[1]);
      drag.moved = true;
      putPic(s, drag.p, { u: drag.u + now[0] - drag.from[0], v: drag.v + now[1] - drag.from[1] });
      geo.redraw(s);
      return true;
    }
    // A release or a cancel. True when a drag was ended here; a tap picks the picture.
    function lift(e) {
      if (tap && tap.id === e.pointerId) {
        const t = tap;
        tap = null;
        const s = sheetOf(t.s), p = s && pictures(s).find((q) => q.id === t.p);
        if (p && e.type === 'pointerup') pick(s, p);
        return false;
      }
      if (drag && drag.id === e.pointerId) {
        const d = drag;
        drag = null;
        const s = sheetOf(d.s);
        if (d.moved && s) touch(s);
        return true;
      }
      return false;
    }
    // Something else starts (a second finger, a pinch): any drag or tap is let go, and kept if it moved.
    function settle() {
      const d = drag;
      drag = null; tap = null;
      if (d && d.moved) { const s = sheetOf(d.s); if (s) touch(s); }
    }

    // ---------- saving: uploads and bucket deletes, called from app.js doSync -------
    const gone = async (c, path) => { try { await c.removeAudio(path); return true; } catch (e) { return /not.?found/i.test(e.message); } };
    // Uploads the pictures not yet in the bucket, then deletes the files of removed ones. Every step works on the
    // CURRENT list after each await, so a picture moved, added or removed during a slow upload is left as it is.
    async function sync(s, c) {
      const waiting = pictures(s).filter((p) => !p.sent && !p.local).map((p) => p.id);
      for (const id of waiting) {
        const blob = await V.store.get(`pic:${id}`).catch(() => null);
        if (!blob) continue;                                   // not on this device: already in the bucket, or still on its way
        if (blob.size > SEND_LIMIT) {
          if (pictures(s).some((q) => q.id === id)) putPic(s, id, { local: true });
          geo.toast('A picture over 24 MB is kept on this device only.');
          continue;
        }
        await c.uploadAudio(`${s.id}/${id}`, blob);
        if (pictures(s).some((q) => q.id === id)) putPic(s, id, { sent: true });
        else s.dropFiles = [...(s.dropFiles || []), id];       // removed while it was uploading: its bucket file goes below
      }
      for (const id of [...(s.dropFiles || [])]) {
        if (await gone(c, `${s.id}/${id}`)) s.dropFiles = (s.dropFiles || []).filter((x) => x !== id);
      }
    }
    // At page load: files of pictures removed before this page was opened can no longer be undone.
    function tidy() { for (const s of geo.sheets()) for (const id of s.rect.gone || []) forgetFiles(id).catch(() => {}); }

    // ---------- the menu, paste and drop --------------------------------------------
    function closeMenu() { $('#insertMenu').hidden = true; $('#insertOpen').setAttribute('aria-expanded', 'false'); }
    function openMenu() {
      const menu = $('#insertMenu'), b = $('#chestOpen').getBoundingClientRect();      // Insert is in the toolchest, which closes
      menu.hidden = false;
      $('#insertOpen').setAttribute('aria-expanded', 'true');
      Object.assign(menu.style, { left: `${Math.max(6, Math.min(b.left, window.innerWidth - menu.offsetWidth - 6))}px`, bottom: `${window.innerHeight - b.top + 8}px` });
    }
    async function pasteButton() {
      let files = [];
      try {
        const items = await navigator.clipboard.read();
        for (const it of items) { const type = it.types.find((t) => t.startsWith('image/')); if (type) files.push(await it.getType(type)); }
      } catch (e) { files = []; }
      if (!files.length) { geo.toast('Press Ctrl+V (or Cmd+V) to paste a snip.'); return; }
      addFiles(files, null, 'Snip').catch(geo.fail);
    }
    // A snip or a picture pasted anywhere: into the sheet in use. Text in a text field is left to the field.
    function onPaste(e) {
      const cd = e.clipboardData;
      if (!cd) return;
      const files = [...cd.items].filter((i) => i.kind === 'file' && /^image\//.test(i.type)).map((i) => i.getAsFile()).filter(Boolean);
      if (!files.length) return;
      const field = /^(input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable;
      if (field && cd.getData('text/plain')) return;
      e.preventDefault();
      addFiles(files, null, 'Snip').catch(geo.fail);
    }
    function onDrop(e) {
      const files = [...(e.dataTransfer ? e.dataTransfer.files : [])].filter(isPicture);
      if (!files.length) return;
      e.preventDefault();
      const b = board.getBoundingClientRect(), xy = [e.clientX - b.left, e.clientY - b.top], h = geo.hit(xy[0], xy[1]);
      const spot = h && !h.bar && h.sheet.kind !== 'view' && !h.sheet.partial && !h.sheet.rect.folded ? { sheet: h.sheet, at: geo.toInches(h.sheet, h.rect, xy[0], xy[1]) } : null;
      addFiles(files, spot).catch(geo.fail);
    }
    function onKey(e) {
      if (e.key === 'Escape') { if (!$('#insertMenu').hidden) closeMenu(); else if (picked) unpick(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !/^(input|textarea|select)$/i.test(e.target.tagName) && !e.target.isContentEditable) {
        const pk = pickedPic();
        if (!pk) return;
        e.preventDefault();
        removePic(pk.s, pk.p);
      }
    }
    function typedWidth(e) {
      const pk = pickedPic();
      if (!pk || pk.p.kind === 'detail') return;
      const w = V.pics.inches(e.target.value);
      if (!w) { geo.toast('Type a width like 30, 2\'-6" or 2\' 6 1/2".'); e.target.value = V.formatLength(pk.p.w); return; }
      edit(pk.s, pk.p.id, V.pics.scaled(pk.p, w));
    }

    function wire() {
      $('#insertOpen').addEventListener('click', () => (($('#insertMenu').hidden) ? openMenu() : closeMenu()));
      $('#insertPhoto').addEventListener('click', () => { closeMenu(); wantUnder = false; $('#insertFile').click(); });
      $('#insertUnder').addEventListener('click', () => { closeMenu(); wantUnder = true; $('#insertFile').click(); });
      $('#pickUnder').addEventListener('click', () => pickedUnder().catch(geo.fail));
      $('#insertPaste').addEventListener('click', () => { closeMenu(); pasteButton(); });
      $('#insertDetail').addEventListener('click', () => { closeMenu(); if (lib) lib.open(); else geo.toast('The sketch detail library is not in this copy of the page.'); });
      $('#insertSplat').addEventListener('click', () => { closeMenu(); if (splats) splats.open(); else geo.toast('Splats are not available in this copy of the page.'); });
      $('#insertFile').addEventListener('change', (e) => { const files = [...e.target.files]; e.target.value = ''; (wantUnder ? underlayFiles(files) : addFiles(files)).catch(geo.fail); wantUnder = false; });
      document.addEventListener('pointerdown', (e) => { if (!$('#insertMenu').hidden && !e.target.closest('#insertMenu, #insertOpen')) closeMenu(); }, true);
      document.addEventListener('paste', onPaste);
      board.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
      board.addEventListener('drop', onDrop);
      document.addEventListener('keydown', onKey);
      // The picked picture's bar
      $('#pickDone').addEventListener('click', unpick);
      $('#pickRemove').addEventListener('click', () => { const pk = pickedPic(); if (pk) removePic(pk.s, pk.p); });
      $('#pickBack').addEventListener('click', () => reorder(false));
      $('#pickFront').addEventListener('click', () => reorder(true));
      $('#pickTurn').addEventListener('click', () => { const pk = pickedPic(); if (pk && splats) splats.reopen(pk.p); });
      $('#pickWidth').addEventListener('change', typedWidth);
      $('#pickWidth').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
      $('#pickFade').addEventListener('input', (e) => { const pk = pickedPic(); if (pk) { putPic(pk.s, pk.p.id, { fade: Math.round(Number(e.target.value)) / 100 }); geo.redraw(pk.s); } });
      $('#pickFade').addEventListener('change', (e) => { const pk = pickedPic(); if (pk) edit(pk.s, pk.p.id, { fade: Math.round(Number(e.target.value)) / 100 }); });
      // The corner handle: the opposite corner stays, the proportions stay.
      const grip = $('#pickHandle');
      grip.addEventListener('pointerdown', (e) => {
        const pk = pickedPic();
        if (!pk || pk.s.rect.lock) return;
        e.preventDefault();
        try { grip.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic event */ }
        changed();
        const b = board.getBoundingClientRect(), box = boxOf(pk.s, pk.p, geo.screenRect(pk.s));     // off: from the finger to the corner, so it does not jump
        drag = { kind: 'size', id: e.pointerId, s: pk.s.id, p: pk.p.id, moved: false, off: [box.x + box.w - (e.clientX - b.left), box.y + box.h - (e.clientY - b.top)] };
      });
      grip.addEventListener('pointermove', (e) => {
        if (!drag || drag.kind !== 'size' || drag.id !== e.pointerId) return;
        const s = sheetOf(drag.s), p = s && pictures(s).find((q) => q.id === drag.p);
        if (!p) return;
        const b = board.getBoundingClientRect();
        putPic(s, p.id, V.pics.resized(p, 'se', geo.toInches(s, geo.screenRect(s), e.clientX - b.left + drag.off[0], e.clientY - b.top + drag.off[1])));
        drag.moved = true;
        geo.redraw(s);
      });
      grip.addEventListener('pointerup', lift);
      grip.addEventListener('pointercancel', lift);
    }

    wire();
    return {
      add: (file, spot) => addFiles([file], spot),
      picked: () => { const pk = pickedPic(); return pk ? Object.assign({ sheet: pk.s.id }, pk.p) : null; },
      pics: (s) => pictures(s),
      attach(parts) { lib = parts.library || null; splats = parts.splats || null; },
      insertDetail, insertPicture, insertStill, updateStill,
      down, move, lift, settle, overlay, paint, key, sync, undoRemove, tidy, unpick, pick,
    };
  }
  V.createInserts = createInserts;
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
