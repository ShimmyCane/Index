/* ShimmyPDF io/io: the file format. Reading a PDF (prepare), writing one (build), upload parts (split, join),
   Save, Save as and Print.
   A saved file holds: standard annotations with appearance streams (drawn from SP.types.prims), the operation log
   as an attachment, and, when the log still refers to pages no longer shown, one small attachment with those pages. */
(function () {
  'use strict';
  const L = () => window.PDFLib;
  const V = SP.viewer, G = SP.geom;
  const IO = SP.io = {};
  const LOG_NAME = 'shimmypdf-log.json', SRC_PREFIX = 'shimmypdf-src-';
  const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const mod360 = (a) => ((a % 360) + 360) % 360;
  const N = (v) => L().PDFName.of(v);
  const num = (v) => Math.round(v * 1000) / 1000;

  /* ---------- matrices [a b c d e f] ---------- */
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const inv = (m) => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
  // PDF user space -> page view (origin top left, y down, as pdf.js shows it) for a page box and a rotation.
  const viewMatrix = (box, rot) => {
    const x0 = box.x, y0 = box.y, x1 = box.x + box.width, y1 = box.y + box.height;
    return { 0: [1, 0, 0, -1, -x0, y1], 90: [0, 1, 1, 0, -y0, -x0], 180: [-1, 0, 0, 1, x1, -y0], 270: [0, -1, -1, 0, y1, x1] }[mod360(rot)] || [1, 0, 0, -1, -x0, y1];
  };
  const pageBox = (page) => {
    const m = page.getMediaBox(), c = page.getCropBox();
    const x = Math.max(m.x, c.x), y = Math.max(m.y, c.y), r = Math.min(m.x + m.width, c.x + c.width), t = Math.min(m.y + m.height, c.y + c.height);
    return r > x && t > y ? { x, y, width: r - x, height: t - y } : m;
  };
  const rectOf = (pts) => { const b = G.bbox(pts); return [b.x, b.y, b.x + b.w, b.y + b.h]; };
  IO.mul = mul; IO.inv = inv; IO.viewMatrix = viewMatrix;

  /* ---------- bytes ---------- */
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  IO.b64 = b64; IO.unb64 = unb64;
  // Upload parts: plain byte ranges (views, not copies). join puts them back.
  IO.split = (bytes, maxBytes) => {
    if (!(maxBytes > 0)) throw new Error('split: maxBytes must be more than 0');
    const out = [];
    for (let i = 0; i < bytes.length; i += maxBytes) out.push(bytes.subarray(i, i + maxBytes));
    return out;
  };
  IO.join = (parts) => {
    if (parts.length === 1) return parts[0];
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    parts.forEach((p) => { out.set(p, at); at += p.length; });
    return out;
  };

  /* ---------- pictures: a piece of a PDF page, or a PNG, placed on three or four corner points ----------
     A markup is a picture when data has { src, index, rect, rot } (a snip), { ap } (a stamp read from another
     program, as a small PDF in base64) or { png } (a snip turned into pixels for a shared copy).
     pts are the corners: top left, top right, bottom right, bottom left. */
  const loaded = new Map(), crops = new Map(), composed = new Map(), apDocs = new Map();
  const picture = IO.picture = (m) => {
    const d = m.data || {};
    if (d.png) return { kind: 'png', key: 'png:' + d.png.length + ':' + d.png.slice(-60), png: d.png, w: d.w, h: d.h, masks: [] };
    if (d.ap) return { kind: 'ap', key: 'ap:' + d.ap.length + ':' + d.ap.slice(-80), ap: d.ap, rect: [0, 0, d.w, d.h], rot: 0, index: 0, w: d.w, h: d.h, masks: [] };
    if (d.src && d.rect) return { kind: 'src', key: `src:${d.src}:${d.index}:${d.rect.map(num).join()}:${d.rot || 0}:${JSON.stringify(d.masks || [])}`, src: d.src, index: d.index, rect: d.rect, rot: d.rot || 0, w: d.rect[2], h: d.rect[3], masks: d.masks || [] };
    return null;
  };
  // Picture space (0..w, 0..h) -> page view, from the corners.
  const placing = (m, pic) => {
    const p0 = m.pts[0], p1 = m.pts[1], p3 = m.pts[3] || m.pts[2];
    return [(p1[0] - p0[0]) / pic.w, (p1[1] - p0[1]) / pic.w, (p3[0] - p0[0]) / pic.h, (p3[1] - p0[1]) / pic.h, p0[0], p0[1]];
  };
  const image = (href) => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = () => no(new Error('picture could not be drawn')); i.src = href; });
  async function crop(pic) {
    if (crops.has(pic.key)) return crops.get(pic.key);
    const job = (async () => {
      if (pic.kind === 'png') return image(pic.png);
      let page, rotation;
      if (pic.kind === 'ap') {
        if (!apDocs.has(pic.key)) apDocs.set(pic.key, pdfjsLib.getDocument({ data: unb64(pic.ap), isEvalSupported: false }).promise);
        page = await (await apDocs.get(pic.key)).getPage(1); rotation = 0;
      } else {
        const s = V.source(pic.src);
        if (!s) throw new Error('The sheet a snip came from is missing');
        page = await s.pdf.getPage(pic.index + 1); rotation = mod360(page.rotate + pic.rot);
      }
      const [x, y, w, h] = pic.rect, k = Math.min(3, Math.sqrt(8e6 / (w * h)));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext('2d');
      if (pic.kind !== 'ap') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      await page.render({ canvasContext: ctx, viewport: page.getViewport({ scale: k, rotation, offsetX: -x * k, offsetY: -y * k }), background: 'rgba(0,0,0,0)' }).promise;
      ctx.fillStyle = '#ffffff';
      (pic.masks || []).forEach((r) => ctx.fillRect(r[0] * k, r[1] * k, r[2] * k, r[3] * k));
      return canvas;
    })();
    crops.set(pic.key, job);
    job.catch(() => crops.delete(pic.key));
    return job;
  }
  const composeKey = (m, pic) => { const b = G.bbox(m.pts); return pic.key + '|' + m.pts.map((p) => num(p[0] - b.x) + ',' + num(p[1] - b.y)).join(';'); };
  // The picture as it sits in its bounding box (so turned or flipped pictures show on screen too).
  async function compose(m) {
    const pic = picture(m), key = composeKey(m, pic);
    if (composed.has(key)) return composed.get(key);
    const src = await crop(pic), b = G.bbox(m.pts), k = Math.min(3, Math.sqrt(8e6 / Math.max(1, b.w * b.h)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(b.w * k)); canvas.height = Math.max(1, Math.round(b.h * k));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(...mul([k, 0, 0, k, -b.x * k, -b.y * k], placing(m, pic)));
    ctx.drawImage(src, 0, 0, pic.w, pic.h);
    const href = canvas.toDataURL('image/png');
    composed.set(key, href);
    return href;
  }
  const asked = new Set();
  let waiting = null;
  IO.picturePrims = (m) => {
    const pic = picture(m), b = G.bbox(m.pts);
    if (pic) {
      const key = composeKey(m, pic), href = composed.get(key);
      if (href) return [{ k: 'image', x: b.x, y: b.y, w: b.w, h: b.h, href }];
      if (!asked.has(key) && m.pts.length >= 3) {
        asked.add(key);
        compose(m).then(() => { clearTimeout(waiting); waiting = setTimeout(() => V.refresh(), 30); }).catch(SP.err);
      }
    }
    return [{ k: 'path', d: G.line(m.pts, true), stroke: '#888888', width: 0.75, dash: [3, 3], fill: 'rgba(0,0,0,0.02)' }];
  };
  SP.on('opened', () => { crops.clear(); composed.clear(); asked.clear(); apDocs.clear(); });
  // Waits until every picture given is ready to be drawn.
  IO.ready = async (marks) => { for (const m of marks) if (picture(m)) await compose(m); };

  /* ---------- types for annotations made in other programs ---------- */
  const paint = (s) => ({ stroke: s.stroke, width: s.width, dash: s.dash, fill: s.fill, opacity: s.opacity });
  const path = (d, s, more) => Object.assign({ k: 'path', d }, paint(s), more);
  const corners = (p) => G.line(p, true);
  const ellipse = (p) => {
    const [a, b, c, d] = p, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], k = 0.5523;
    const t = mid(a, b), r = mid(b, c), bt = mid(d, c), l = mid(a, d);
    const toward = (u, v) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k];
    const seg = (u, v, w) => 'C' + [...toward(u, v), ...toward(w, v), ...w].map(num).join(' ');
    return `M${num(t[0])} ${num(t[1])} ${seg(t, b, r)} ${seg(r, c, bt)} ${seg(bt, d, l)} ${seg(l, a, t)} Z`;
  };
  const arrow = (tip, from, s, closed) => {
    const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), n = 6 + s.width * 2;
    const at = (t) => [tip[0] - n * Math.cos(a + t), tip[1] - n * Math.sin(a + t)];
    return { k: 'path', d: G.line([at(0.4), tip, at(-0.4)], closed), stroke: s.stroke, width: s.width, fill: closed ? s.stroke : 'none', opacity: s.opacity };
  };
  // Scallops along a closed outline, for revision clouds.
  const cloud = (pts, size) => {
    let area = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const ring = area < 0 ? pts.slice().reverse() : pts, r = 4 + size * 4;
    let d = `M${num(ring[0][0])} ${num(ring[0][1])}`;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], len = G.dist(p, q), count = Math.max(1, Math.round(len / (r * 1.6)));
      const ux = (q[0] - p[0]) / (len || 1), uy = (q[1] - p[1]) / (len || 1), nx = uy, ny = -ux, bulge = len / count * 0.6;
      for (let j = 0; j < count; j++) {
        const s = [p[0] + (q[0] - p[0]) * j / count, p[1] + (q[1] - p[1]) * j / count], e = [p[0] + (q[0] - p[0]) * (j + 1) / count, p[1] + (q[1] - p[1]) * (j + 1) / count];
        d += ' C' + [s[0] + nx * bulge, s[1] + ny * bulge, e[0] + nx * bulge, e[1] + ny * bulge, e[0], e[1]].map(num).join(' ');
      }
    });
    return d + ' Z';
  };
  const lines = (m, s, x, y, w) => {
    const out = [], size = s.size || 11, ctx = document.createElement('canvas').getContext('2d');
    ctx.font = size + 'px Helvetica, Arial, sans-serif';
    String(m.text || '').split(/\r\n|\r|\n/).forEach((para) => {
      let line = '';
      para.split(' ').forEach((word) => { const next = line ? line + ' ' + word : word; if (line && w > 0 && ctx.measureText(next).width > w) { out.push(line); line = word; } else line = next; });
      out.push(line);
    });
    return out.map((text, i) => ({ k: 'text', x, y: y + size + i * size * 1.2, text, size, color: s.color }));
  };
  const imported = (name, label, style, prims) => SP.types.register(name, { label, style, prims, picture: false });
  imported('pdf-square', 'Box (other program)', {}, (m, s) => [path(corners(m.pts), s)]);
  imported('pdf-circle', 'Ellipse (other program)', {}, (m, s) => [path(ellipse(m.pts), s)]);
  imported('pdf-line', 'Line (other program)', {}, (m, s) => {
    const ends = (m.data || {}).ends || [], out = [path(G.line(m.pts), s, { fill: 'none' })];
    [[0, 1], [1, 0]].forEach(([i, j]) => { if (ends[i] && ends[i] !== 'None') out.push(arrow(m.pts[i], m.pts[j], s, /Closed/.test(ends[i]))); });
    return out;
  });
  imported('pdf-polyline', 'Polyline (other program)', {}, (m, s) => [path(G.line(m.pts), s, { fill: 'none' })]);
  imported('pdf-polygon', 'Polygon (other program)', {}, (m, s) => [path((m.data || {}).cloud ? cloud(m.pts, m.data.cloud) : G.line(m.pts, true), s)]);
  imported('pdf-ink', 'Pen (other program)', {}, (m, s) => {
    let at = 0;
    return ((m.data || {}).strokes || [m.pts.length]).map((n) => { const part = m.pts.slice(at, at + n); at += n; return path(G.line(part.length > 1 ? part : [part[0], part[0]]), s, { fill: 'none' }); });
  });
  imported('pdf-freetext', 'Text (other program)', { width: 0 }, (m, s) => {
    const box = m.pts.slice(0, 4), call = m.pts.slice(4), b = G.bbox(box), out = [];
    if (call.length) out.push(path(G.line(call), Object.assign({}, s, { width: s.width || 1 }), { fill: 'none' }), arrow(call[0], call[1] || box[0], Object.assign({}, s, { width: s.width || 1 }), true));
    if (s.width > 0 || s.fill !== 'none') out.push(path(corners(box), s, { stroke: s.width > 0 ? s.stroke : 'none' }));
    return out.concat(lines(m, s, b.x + 2 + s.width, b.y, b.w - 4 - s.width * 2));
  });
  imported('pdf-note', 'Note (other program)', { stroke: '#7a5b00', fill: '#ffe9a8', width: 1 }, (m, s) => {
    const [x, y] = m.pts[0];
    return [path(G.line([[x, y], [x + 18, y], [x + 18, y + 13], [x + 13, y + 18], [x, y + 18]], true), s),
      path(`M${x + 4} ${y + 5} L${x + 14} ${y + 5} M${x + 4} ${y + 9} L${x + 14} ${y + 9} M${x + 4} ${y + 13} L${x + 10} ${y + 13}`, s, { fill: 'none' })];
  });
  imported('pdf-stamp', 'Stamp (other program)', { stroke: 'none', width: 0 }, (m, s) => {
    if ((m.data || {}).ap) return IO.picturePrims(m);
    const b = G.bbox(m.pts), size = Math.max(6, Math.min(b.h * 0.5, b.w / Math.max(4, String(m.text).length) * 1.5));
    return [path(corners(m.pts), Object.assign({}, s, { stroke: '#c02626', width: 2 })), { k: 'text', x: b.x + b.w / 2, y: b.y + b.h / 2 + size * 0.35, text: m.text || 'STAMP', size, color: '#c02626', anchor: 'middle', bold: true }];
  });

  /* ---------- drawing primitives into PDF content ---------- */
  let colorCtx = null;
  const color = (c) => {
    if (!c || c === 'none' || c === 'transparent') return null;
    colorCtx = colorCtx || document.createElement('canvas').getContext('2d');
    colorCtx.fillStyle = '#000000'; colorCtx.fillStyle = c;
    const v = colorCtx.fillStyle;
    if (v[0] === '#') return { rgb: [1, 3, 5].map((i) => num(parseInt(v.slice(i, i + 2), 16) / 255)), a: 1 };
    const p = v.match(/[\d.]+/g).map(Number);
    return p[3] === 0 ? null : { rgb: p.slice(0, 3).map((x) => num(x / 255)), a: p[3] === undefined ? 1 : p[3] };
  };
  // Hit paths are only for fingers on the screen: never saved or printed.
  const shownOnly = (list) => list.filter((p) => !p.hit);
  // Characters Helvetica cannot write in a PDF are replaced; the full text stays in /Contents and in the log.
  const SWAP = { '\u2032': "'", '\u2033': '"', '\u2300': '\u00d8', '\u2205': '\u00d8', '\u2212': '-', '\u2192': '->', '\u2190': '<-', '\u2264': '<=', '\u2265': '>=', '\u2011': '-', '\u202f': ' ', '\t': ' ', '\n': ' ', '\r': '' };
  const safeText = (font, text) => [...String(text)].map((c) => {
    const x = SWAP[c] !== undefined ? SWAP[c] : c;
    try { font.encodeText(x); return x; } catch (e) { return '?'; }
  }).join('');
  // Per output document: fonts and images are embedded once.
  async function writer(doc) {
    const lib = L(), cache = { images: new Map(), pages: new Map(), libs: new Map() };
    const font = async (bold) => cache['f' + bold] || (cache['f' + bold] = await doc.embedFont(bold ? lib.StandardFonts.HelveticaBold : lib.StandardFonts.Helvetica));
    const png = async (href) => {
      if (cache.images.has(href)) return cache.images.get(href);
      let img;
      if (/^data:image\/png/.test(href)) img = await doc.embedPng(href);
      else if (/^data:image\/jpe?g/.test(href)) img = await doc.embedJpg(href);
      else { const i = await image(href), c = document.createElement('canvas'); c.width = i.naturalWidth || 400; c.height = i.naturalHeight || 400; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); img = await doc.embedPng(c.toDataURL('image/png')); }
      cache.images.set(href, img);
      return img;
    };
    // A piece of a source page as a form XObject (vector): { ref, toUser } where toUser is the source's view matrix.
    const piece = async (pic) => {
      if (cache.pages.has(pic.key)) return cache.pages.get(pic.key);
      const key = pic.kind === 'ap' ? pic.key : pic.src;
      if (!cache.libs.has(key)) cache.libs.set(key, await lib.PDFDocument.load(pic.kind === 'ap' ? unb64(pic.ap) : V.source(pic.src).bytes, { updateMetadata: false }));
      const page = cache.libs.get(key).getPage(pic.index), view = viewMatrix(pageBox(page), page.getRotation().angle + pic.rot);
      const [x, y, w, h] = pic.rect, back = inv(view);
      const r = rectOf([[x, y], [x + w, y + h]].map((p) => G.apply(back, p)));
      const made = { view, ref: null };
      try { made.ref = (await doc.embedPage(page, { left: r[0], bottom: r[1], right: r[2], top: r[3] }, [1, 0, 0, 1, 0, 0])).ref; } catch (e) { if (!/Contents/.test(e.message)) throw e; }   // an empty source page draws nothing
      cache.pages.set(pic.key, made);
      return made;
    };
    // A painter collects operators and the resources they use. Its coordinates are the page view (y down).
    const painter = () => {
      const ops = [], fonts = {}, states = {}, xobjects = {};
      const alpha = (a) => {
        const key = 'GS' + Math.round(a * 100);
        states[key] = states[key] || { Type: 'ExtGState', ca: num(a), CA: num(a) };
        ops.push(`/${key} gs`);
      };
      const xobject = (ref) => { const found = Object.keys(xobjects).find((k) => xobjects[k] === ref); if (found) return found; const key = 'SPX' + ref.objectNumber; xobjects[key] = ref; return key; };
      const ob = {
        ops, fonts, states, xobjects,
        async prims(list) {
          for (const p of shownOnly(list)) {
            ops.push('q');
            if (p.k === 'path') {
              const s = color(p.stroke), f = color(p.fill), stroked = s && p.width !== 0;
              if (stroked || f) {
                const o = p.opacity === undefined ? 1 : p.opacity;
                const a = o * Math.min(s ? s.a : 1, f ? f.a : 1);
                if (a < 1) alpha(a);
                if (stroked) ops.push(s.rgb.join(' ') + ' RG', num(p.width === undefined ? 1 : p.width) + ' w', '1 J 1 j');
                if (stroked && p.dash && p.dash.length) ops.push(`[${p.dash.join(' ')}] 0 d`);
                if (f) ops.push(f.rgb.join(' ') + ' rg');
                const tokens = String(p.d).match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
                let cmd = 'M', args = [];
                tokens.forEach((t) => {
                  if (/^[MLCZ]$/i.test(t)) { cmd = t.toUpperCase(); args = []; if (cmd === 'Z') ops.push('h'); return; }
                  args.push(num(+t));
                  if ((cmd === 'M' || cmd === 'L') && args.length === 2) { ops.push(args.join(' ') + (cmd === 'M' ? ' m' : ' l')); args = []; cmd = 'L'; }
                  else if (cmd === 'C' && args.length === 6) { ops.push(args.join(' ') + ' c'); args = []; }
                });
                ops.push(stroked && f ? 'B' : f ? 'f' : 'S');
              }
            } else if (p.k === 'text') {
              const c = color(p.color) || { rgb: [0, 0, 0], a: 1 }, ft = await font(!!p.bold), key = p.bold ? 'SPF2' : 'SPF1';
              fonts[key] = ft.ref;
              const text = safeText(ft, p.text), wide = ft.widthOfTextAtSize(text, p.size);
              const shift = p.anchor === 'middle' ? -wide / 2 : p.anchor === 'end' ? -wide : 0;
              const t = (p.rotate || 0) * Math.PI / 180, cos = Math.cos(t), sin = Math.sin(t);
              if (c.a < 1 || (p.opacity !== undefined && p.opacity < 1)) alpha(c.a * (p.opacity === undefined ? 1 : p.opacity));
              ops.push('BT', `/${key} ${num(p.size)} Tf`, c.rgb.join(' ') + ' rg', [cos, sin, sin, -cos, p.x + shift * cos, p.y + shift * sin].map(num).join(' ') + ' Tm', ft.encodeText(text).toString() + ' Tj', 'ET');
            } else if (p.k === 'image') {
              const img = await png(p.href);
              if (p.opacity !== undefined && p.opacity < 1) alpha(p.opacity);
              ops.push([p.w, 0, 0, -p.h, p.x, p.y + p.h].map(num).join(' ') + ' cm', `/${xobject(img.ref)} Do`);
            }
            ops.push('Q');
          }
        },
        // A snip or an imported stamp kept as vectors.
        async vector(m, pic) {
          const made = await piece(pic), place = placing(m, pic);
          if (made.ref) ops.push('q', mul(place, mul([1, 0, 0, 1, -pic.rect[0], -pic.rect[1]], made.view)).map((v) => +v.toFixed(6)).join(' ') + ' cm', `/${xobject(made.ref)} Do`, 'Q');
          // Cuts inside the snipped region are painted out.
          for (const r of pic.masks) await ob.prims([{ k: 'path', d: G.line(G.rectPts([r[0], r[1]], [r[0] + r[2], r[1] + r[3]]).map((p) => G.apply(place, p)), true), fill: '#ffffff', stroke: 'none' }]);
        },
        async markup(m) {
          const pic = picture(m);
          if (pic && pic.kind !== 'png') await ob.vector(m, pic);
          else { if (pic) await IO.ready([m]); await ob.prims(SP.types.prims(m)); }
        },
        resources() {
          const r = {};
          if (Object.keys(fonts).length) r.Font = fonts;
          if (Object.keys(states).length) r.ExtGState = states;
          if (Object.keys(xobjects).length) r.XObject = xobjects;
          return r;
        },
      };
      return ob;
    };
    return { painter, font };
  }

  /* ---------- annotations ---------- */
  const KNOWN = { rect: 'Square', highlight: 'Polygon', mlength: 'Line', mpath: 'PolyLine', marea: 'Polygon' };
  const subtypeOf = (m, prims) => {
    const t = m.type.toLowerCase(), n = m.pts.length;
    if (KNOWN[m.type]) return KNOWN[m.type] === 'Line' && n !== 2 ? 'PolyLine' : KNOWN[m.type];
    if (picture(m) || /stamp|signature|count|symbol|snip|view3d|group|dim|angle|radius/.test(t)) return 'Stamp';
    if (/ellipse|circle/.test(t)) return 'Circle';
    if (/cloud|polygon|area|perimeter|change/.test(t)) return 'Polygon';
    if (/poly|arc|chain/.test(t)) return 'PolyLine';
    if (/highlight|pen|ink|free.?hand/.test(t) && !/text/.test(t)) return 'Ink';
    if (/arrow|leader|callout|text|note/.test(t)) return 'FreeText';
    if (/box|rect|square|mask/.test(t)) return 'Square';
    if (/line|measure|length/.test(t)) return n === 2 ? 'Line' : 'PolyLine';
    const paths = prims.filter((p) => p.k === 'path'), texts = prims.filter((p) => p.k === 'text');
    if (!paths.length && texts.length) return 'FreeText';
    if (paths.length === 1 && !texts.length) return /Z\s*$/i.test(paths[0].d) ? 'Polygon' : n === 2 ? 'Line' : 'PolyLine';
    return 'Stamp';
  };
  // Everything the markup draws, as [x0 y0 x1 y1] in view coordinates.
  const extent = async (m, prims, w) => {
    const pts = m.pts.slice();
    let pad = 1;
    for (const p of prims) {
      if (p.k === 'path') {
        const v = (String(p.d).match(/-?\d*\.?\d+/g) || []).map(Number);
        for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
        pad = Math.max(pad, (p.width || 1) / 2 + 1);
      } else if (p.k === 'text') {
        const font = await w.font(!!p.bold), wide = font.widthOfTextAtSize(safeText(font, p.text), p.size);
        const left = p.anchor === 'middle' ? -wide / 2 : p.anchor === 'end' ? -wide : 0, t = (p.rotate || 0) * Math.PI / 180;
        [[left, -p.size], [left + wide, -p.size], [left, p.size * 0.3], [left + wide, p.size * 0.3]].forEach(([x, y]) => pts.push([p.x + x * Math.cos(t) - y * Math.sin(t), p.y + x * Math.sin(t) + y * Math.cos(t)]));
      } else if (p.k === 'image') pts.push([p.x, p.y], [p.x + p.w, p.y + p.h]);
    }
    const r = rectOf(pts);
    return [r[0] - pad, r[1] - pad, r[2] + pad, r[3] + pad];
  };
  const pdfDate = (d) => 'D:' + new Date(d).toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z';
  const hex = (s) => L().PDFHexString.fromText(String(s));
  // What another program would change if it edited the annotation.
  const signature = (dict) => {
    const lib = L(), arr = (name) => { const a = dict.lookup(N(name)); return a instanceof lib.PDFArray ? flat(a) : null; };
    const flat = (a) => a.asArray().flatMap((x, i) => { const v = a.lookup(i); return v instanceof lib.PDFArray ? flat(v) : v instanceof lib.PDFNumber ? [num(v.asNumber())] : []; });
    const str = (name) => { const s = dict.lookup(N(name)); return s && s.decodeText ? s.decodeText() : ''; };
    const bs = dict.lookup(N('BS'));
    const width = bs && bs.lookup && bs.lookup(N('W'));
    return { r: arr('Rect'), c: str('Contents'), v: arr('Vertices') || arr('L') || arr('InkList'), col: arr('C'), w: width ? num(width.asNumber()) : null };
  };
  // A measurement's number is worked out when drawn; m.text is only its note.
  const MEASURES = ['dim', 'dimchain', 'dimangle', 'dimradius', 'mlength', 'mpath', 'marea'];
  const labelOf = (m, prims) => (SP.measure && SP.measure.value && MEASURES.includes(m.type) ? [SP.measure.value(m).text, m.text].filter(Boolean).join(' ') : '') || m.text || prims.filter((p) => p.k === 'text').map((p) => p.text).join(' ') || ((SP.types.get(m.type) || {}).label || m.type);

  // Writes one markup on an output page. toView: the page's user -> view matrix.
  async function annotate(doc, page, toView, m, w, when) {
    const lib = L(), ctx = doc.context, pic = picture(m);
    if (pic && pic.kind === 'png') await IO.ready([m]);
    const prims = pic ? [] : shownOnly(SP.types.prims(m));
    const s = SP.types.style(m), back = inv(toView);
    const view = await extent(m, prims, w);
    const rect = rectOf([[view[0], view[1]], [view[2], view[1]], [view[2], view[3]], [view[0], view[3]]].map((p) => G.apply(back, p))).map(num);
    const p = w.painter();
    p.ops.push(back.map((v) => +v.toFixed(6)).join(' ') + ' cm');
    await p.markup(m);
    const ap = ctx.register(ctx.flateStream(p.ops.join('\n'), { Type: 'XObject', Subtype: 'Form', FormType: 1, BBox: rect, Resources: p.resources() }));
    const subtype = subtypeOf(m, prims);
    const user = (pts) => pts.flatMap((q) => G.apply(back, q).map(num));
    const dict = ctx.obj({ Type: 'Annot', Subtype: subtype, Rect: rect, F: 4, P: page.ref, AP: { N: ap } });
    const set = (k, v) => dict.set(N(k), v);
    set('NM', lib.PDFString.of('spdf:' + m.id));
    set('T', hex(m.author || ''));
    set('M', lib.PDFString.of(pdfDate(when)));
    set('CreationDate', lib.PDFString.of(pdfDate(m.at || when)));
    set('Contents', hex(labelOf(m, prims)));
    set('Subj', hex((SP.types.get(m.type) || {}).label || m.type));
    const stroke = color(s.stroke) || color(s.color), fill = color(s.fill);
    if (stroke && subtype !== 'FreeText') set('C', ctx.obj(stroke.rgb));
    if (fill) set(subtype === 'FreeText' ? 'C' : 'IC', ctx.obj(fill.rgb));
    if (s.opacity < 1) set('CA', ctx.obj(s.opacity));
    set('BS', ctx.obj(Object.assign({ W: s.width || 0 }, s.dash && s.dash.length ? { S: 'D', D: [].concat(s.dash) } : { S: 'S' })));
    let fromPts = false;
    if (subtype === 'Line') {
      set('L', ctx.obj(user([m.pts[0], m.pts[m.pts.length - 1]]))); fromPts = m.pts.length === 2;
      const ends = (m.data || {}).ends; if (ends) set('LE', ctx.obj(ends.map((e) => N(e))));
    }
    if (subtype === 'PolyLine' || subtype === 'Polygon') {
      let pts = m.pts;
      if (/arc/i.test(m.type)) { const d = prims.find((x) => x.k === 'path'), v = d ? (d.d.match(/-?\d*\.?\d+/g) || []).map(Number) : []; pts = v.length ? [[v[0], v[1]]] : m.pts; for (let i = 6; i + 1 < v.length; i += 6) pts.push([v[i], v[i + 1]]); }
      else fromPts = true;
      set('Vertices', ctx.obj(user(pts)));
      if ((m.data || {}).cloud || /cloud|change/i.test(m.type)) set('BE', ctx.obj({ S: 'C', I: 1 }));
    }
    if (subtype === 'Ink') {
      let at = 0;
      set('InkList', ctx.obj(((m.data || {}).strokes || [m.pts.length]).map((n) => { const part = m.pts.slice(at, at + n); at += n; return user(part); })));
    }
    if (subtype === 'FreeText') {
      const c = (color(s.color) || { rgb: [0, 0, 0] }).rgb;
      set('DA', lib.PDFString.of(`${c.join(' ')} rg /Helv ${s.size} Tf`));
    }
    if (subtype === 'Stamp') set('Name', N('ShimmyPDF'));
    const json = JSON.stringify(m);
    if (json.length < 20000) set('SPDF', hex(json));    // lets another reader of ours recover the markup if the attachment is lost
    const ref = ctx.register(dict);
    page.node.addAnnot(ref);
    const reply = (i, fields) => {
      const r = ctx.obj(Object.assign({ Type: 'Annot', Subtype: 'Text', Rect: [rect[0], rect[3], rect[0], rect[3]], F: 30, IRT: ref, P: page.ref }, fields));
      r.set(N('NM'), lib.PDFString.of(`spdf:${m.id}:r${i}`));
      page.node.addAnnot(ctx.register(r));
    };
    ((m.data || {}).replies || []).forEach((x, i) => reply(i, { T: hex(x.author || ''), Contents: hex(x.text || ''), M: lib.PDFString.of(pdfDate(x.at || when)) }));
    if (m.status === 'done') reply('s', { T: hex(m.author || ''), State: lib.PDFString.of('Completed'), StateModel: lib.PDFString.of('Review'), Contents: hex('Completed'), M: lib.PDFString.of(pdfDate(when)) });
    return { m: pdfDate(when), sig: signature(dict), vp: fromPts, page: m.page };
  }

  /* ---------- writing a file ---------- */
  const replay = (log) => {
    const state = new Map();
    log.forEach((b) => b.changes.forEach((c) => { if (c.v === null) state.delete(c.k); else state.set(c.k, c.v); }));
    return state;
  };
  // Every page record and snip in the log: fn(value) on new and previous values.
  const eachValue = (log, fn) => log.forEach((b) => b.changes.forEach((c) => { ['v', 'prev'].forEach((f) => {
    const v = c[f];
    if (!v) return;
    if (c.k.startsWith('page:') && v.src) fn(v, 'page');
    else if (c.k.startsWith('mk:') && v.data && v.data.src && v.data.rect) fn(v.data, 'snip');
  }); }));
  const dropLinks = (doc, page) => {
    const annots = page.node.Annots();
    if (!annots) return;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const d = annots.lookup(i), type = d && d.get && String(d.get(N('Subtype')));
      if (type === '/Link') annots.remove(i);
      else if (type === '/Widget') { d.delete(N('Parent')); d.delete(N('P')); }
    }
  };
  async function rasterPage(doc, page, masks) {
    const scale = Math.min(150 / 72, Math.sqrt(16e6 / (page.w * page.h)));
    const canvas = await V.renderCanvas(page, scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    masks.forEach((m) => { ctx.beginPath(); m.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] * scale, p[1] * scale)); ctx.closePath(); ctx.fill(); });
    const made = doc.addPage([page.w, page.h]);
    made.drawImage(await doc.embedPng(canvas.toDataURL('image/png')), { x: 0, y: 0, width: page.w, height: page.h });
    return made;
  }

  /* opts: { flatten, forSharing, pages:[page ids], history:false, markups:false }
     flatten: markups drawn into the page, no log, nothing hidden by a cut.
     forSharing: still editable, log reduced to what is shown, nothing hidden by a cut, no deleted pages. */
  IO.build = async (opts) => {
    opts = opts || {};
    const lib = L();
    if (!SP.doc) throw new Error('No file is open');
    if (SP.doc.encrypted) throw new Error('This PDF is password protected. ShimmyPDF can show it but cannot save it.');
    const all = SP.store.pages(), pages = opts.pages ? all.filter((p) => opts.pages.includes(p.id)) : all;
    if (!pages.length) throw new Error('No pages to save');
    const clean = !!(opts.flatten || opts.forSharing), history = !(clean || opts.history === false || opts.pages);
    const when = new Date().toISOString();
    const marks = opts.markups === false ? [] : SP.store.markups().filter((m) => pages.some((p) => p.id === m.page));
    const masksOn = (id) => marks.filter((m) => m.page === id && m.type === 'mask');
    const loadSrc = async (id) => {
      const s = V.source(id);
      if (!s) throw new Error('A source PDF is missing: ' + id);
      return lib.PDFDocument.load(s.bytes, { updateMetadata: false });
    };

    // Keep the main file as it is (bookmarks, links, forms) when its pages are all there and in order.
    let doc = null, inPlace = false;
    if (!clean && !opts.pages) {
      const main = pages.filter((p) => p.src === 'main');
      const first = V.source('main') ? await loadSrc('main') : null;
      inPlace = !!first && main.length === first.getPageCount() && main.every((p, i) => p.index === i);
      if (inPlace) doc = first;
    }
    if (!doc) doc = await lib.PDFDocument.create();
    const libs = new Map(), out = [], baseRot = [];
    if (inPlace) {
      const own = doc.getPages();
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        if (p.src === 'main') { out.push(own[p.index]); baseRot.push(own[p.index].getRotation().angle); continue; }
        let made;
        if (!p.src) { made = doc.insertPage(i, [p.w, p.h]); baseRot.push(0); }
        else {
          if (!libs.has(p.src)) libs.set(p.src, await loadSrc(p.src));
          const [c] = await doc.copyPages(libs.get(p.src), [p.index]);
          made = doc.insertPage(i, c); baseRot.push(c.getRotation().angle);
        }
        out.push(made);
      }
    } else {
      const raster = new Set(pages.filter((p) => clean && masksOn(p.id).length).map((p) => p.id));
      // One copy call per source, so fonts and images are shared between its pages.
      const want = new Map();
      pages.forEach((p) => { if (p.src && !raster.has(p.id)) { if (!want.has(p.src)) want.set(p.src, []); want.get(p.src).push(p.index); } });
      const copies = new Map();
      for (const [src, list] of want) {
        const from = await loadSrc(src), unique = [...new Set(list)];
        if (clean || opts.pages) unique.forEach((i) => dropLinks(from, from.getPage(i)));
        const made = await doc.copyPages(from, unique);
        unique.forEach((index, i) => copies.set(src + '|' + index, made[i]));
        libs.set(src, from);
      }
      const used = new Set();
      for (const p of pages) {
        if (raster.has(p.id)) { await rasterPage(doc, p, masksOn(p.id)); out.push(doc.getPage(doc.getPageCount() - 1)); baseRot.push(null); }
        else if (!p.src) { out.push(doc.addPage([p.w, p.h])); baseRot.push(0); }
        else {
          const key = p.src + '|' + p.index;
          let c = copies.get(key);
          if (used.has(key)) [c] = await doc.copyPages(libs.get(p.src), [p.index]);
          used.add(key); doc.addPage(c); out.push(c); baseRot.push(c.getRotation().angle);
        }
      }
    }
    out.forEach((page, i) => {
      if (baseRot[i] !== null && pages[i].src) page.setRotation(lib.degrees(mod360(baseRot[i] + (pages[i].rotate || 0))));
      page.node.delete(N('SPDFPage'));
    });
    const baked = new Set(marks.filter((m) => clean && m.type === 'mask').map((m) => m.id));
    const drawn = marks.filter((m) => !baked.has(m.id));
    const w = await writer(doc), saved = {};
    // A shared copy gets snips as pixels, so nothing outside the cut travels with it.
    const shown = new Map();
    for (const m of drawn) {
      const pic = picture(m);
      if (opts.forSharing && pic && pic.kind === 'src') {
        const canvas = await crop(pic);
        const data = Object.assign({}, m.data, { png: canvas.toDataURL('image/png'), w: pic.w, h: pic.h });
        delete data.src; delete data.index; delete data.rect; delete data.rot; delete data.masks;
        shown.set(m.id, Object.assign({}, m, { data }));
      } else shown.set(m.id, m);
    }
    for (let i = 0; i < pages.length; i++) {
      const page = out[i], toView = viewMatrix(pageBox(page), page.getRotation().angle);
      const here = drawn.filter((m) => m.page === pages[i].id).map((m) => shown.get(m.id));
      if (opts.flatten) {
        if (!here.length) continue;
        const p = w.painter(), pic = [];
        p.ops.push('q', inv(toView).map((v) => +v.toFixed(6)).join(' ') + ' cm');
        for (const m of here) {
          // Snips are flattened as pixels: nothing outside the cut stays in the file.
          const at = picture(m);
          if (at && at.kind === 'src') { const href = await compose(m), b = G.bbox(m.pts); await p.prims([{ k: 'image', x: b.x, y: b.y, w: b.w, h: b.h, href }]); }
          else await p.markup(m);
        }
        p.ops.push('Q');
        const ctx = doc.context;
        page.node.normalize();
        const res = page.node.Resources();
        const put = (kind, name, value) => {
          let d = res.lookup(N(kind));
          if (!d) { d = ctx.obj({}); res.set(N(kind), d); }
          d.set(N(name), value);
        };
        const r = p.resources();
        Object.entries(r.Font || {}).forEach(([k, v]) => put('Font', k, v));
        Object.entries(r.XObject || {}).forEach(([k, v]) => put('XObject', k, v));
        Object.entries(r.ExtGState || {}).forEach(([k, v]) => put('ExtGState', k, ctx.obj(v)));
        // The page's own drawing is wrapped so its graphics state cannot move the markups.
        page.node.wrapContentStreams(ctx.register(ctx.contentStream([lib.pushGraphicsState()])), ctx.register(ctx.contentStream([lib.popGraphicsState()])));
        page.node.addContentStream(ctx.register(ctx.flateStream(p.ops.join('\n'))));
      } else {
        page.node.set(N('SPDFPage'), lib.PDFString.of(pages[i].id));
        for (const m of here) saved[m.id] = await annotate(doc, page, toView, m, w, when);
      }
    }
    if (!opts.flatten) await attachLog(doc, { pages, out, baseRot, saved, history, drawn: drawn.map((m) => shown.get(m.id)), opts, when, loadSrc });
    doc.setProducer('ShimmyPDF ' + SP.BUILD); doc.setModificationDate(new Date(when));
    return doc.save({ useObjectStreams: true, updateFieldAppearances: false });
  };

  // The log as it goes into the file: page records point at the pages of this file.
  async function attachLog(doc, f) {
    const lib = L();
    let log;
    if (f.history) log = copy(SP.store.log()).map((b) => { delete b.synced; return b; });
    else {
      const changes = [], put = (k, v) => changes.push({ k, v: copy(v), prev: null });
      replay(SP.store.log()).forEach((v, k) => { if (k.startsWith('meta:')) put(k, v); });
      f.pages.forEach((p, i) => put('page:' + p.id, f.baseRot[i] === null ? Object.assign({}, p, { src: 'main', index: i, rotate: 0, raster: true }) : p));
      f.drawn.forEach((m) => put('mk:' + m.id, m));
      log = [{ id: SP.uid('b'), by: SP.nick(), at: f.when, base: true, changes }];
    }
    const where = new Map(), at = {};
    f.pages.forEach((p, i) => {
      at[p.id] = i;
      if (p.src && f.baseRot[i] !== null) { const key = p.src + '|' + p.index; if (!where.has(key)) where.set(key, { src: 'main', index: i, delta: p.rotate || 0 }); }
    });
    // Pages the history still needs but the file no longer shows go into one extra attachment.
    const missing = new Map();
    eachValue(log, (v, kind) => {
      if (kind === 'page' && v.raster) return;
      const key = v.src + '|' + v.index;
      if (!where.has(key)) { if (!missing.has(v.src)) missing.set(v.src, new Set()); missing.get(v.src).add(v.index); }
    });
    const sources = [];
    if (missing.size) {
      const id = SP.uid('g'), keep = await lib.PDFDocument.create();
      let n = 0;
      for (const [src, set] of missing) {
        const list = [...set], from = await f.loadSrc(src), made = await keep.copyPages(from, list);
        made.forEach((page, i) => { keep.addPage(page); where.set(src + '|' + list[i], { src: id, index: n++, delta: 0 }); });
      }
      await doc.attach(await keep.save(), SRC_PREFIX + id + '.pdf', { mimeType: 'application/pdf', description: 'Pages ShimmyPDF keeps for undo' });
      sources.push(id);
    }
    const moved = new Set();
    eachValue(log, (v, kind) => {
      if (moved.has(v) || (kind === 'page' && v.raster)) return;
      moved.add(v);
      const to = where.get(v.src + '|' + v.index);
      if (!to) return;
      v.src = to.src; v.index = to.index;
      const field = kind === 'page' ? 'rotate' : 'rot';
      v[field] = mod360((v[field] || 0) - to.delta);
    });
    const meta = { app: 'shimmypdf', v: 1, at: f.when, log, saved: f.saved, pages: at, sources };
    await doc.attach(new TextEncoder().encode(JSON.stringify(meta)), LOG_NAME, { mimeType: 'application/json', description: 'ShimmyPDF markups and undo history' });
  }

  /* ---------- reading a file ---------- */
  // Leaf arrays of the embedded files name tree.
  const nameLeaves = (doc) => {
    const lib = L(), out = [], seen = new Set();
    const walk = (node) => {
      if (!(node instanceof lib.PDFDict) || seen.has(node)) return;
      seen.add(node);
      const names = node.lookup(N('Names')), kids = node.lookup(N('Kids'));
      if (names instanceof lib.PDFArray) out.push(names);
      if (kids instanceof lib.PDFArray) for (let i = 0; i < kids.size(); i++) walk(kids.lookup(i));
    };
    const names = doc.catalog.lookup(N('Names'));
    if (names instanceof lib.PDFDict) walk(names.lookup(N('EmbeddedFiles')));
    return out;
  };
  // Reads our attachments and takes them out of the document.
  const takeAttachments = (doc) => {
    const lib = L(), found = {}, gone = new Set();
    nameLeaves(doc).forEach((arr) => {
      for (let i = arr.size() - 2; i >= 0; i -= 2) {
        const key = arr.lookup(i), name = key && key.decodeText ? key.decodeText() : '';
        if (name !== LOG_NAME && !name.startsWith(SRC_PREFIX)) continue;
        try {
          const file = arr.lookup(i + 1).lookup(N('EF')).lookup(N('F'));
          found[name] = lib.decodePDFRawStream(file).decode();
        } catch (e) { SP.err('ShimmyPDF data in this file could not be read: ' + e.message); }
        if (arr.get(i + 1) instanceof lib.PDFRef) gone.add(arr.get(i + 1));
        arr.remove(i + 1); arr.remove(i);
      }
    });
    const af = doc.catalog.lookup(N('AF'));
    if (af instanceof lib.PDFArray) for (let i = af.size() - 1; i >= 0; i--) if (gone.has(af.get(i))) af.remove(i);
    return found;
  };
  // Removes objects nothing points to any more (old appearances, old attachments), so files do not grow.
  const collect = (doc) => {
    const lib = L(), ctx = doc.context, seen = new Set(), stack = Object.values(ctx.trailerInfo).filter(Boolean);
    while (stack.length) {
      let o = stack.pop();
      if (o instanceof lib.PDFRef) { if (seen.has(o)) continue; seen.add(o); o = ctx.lookup(o); }
      if (o instanceof lib.PDFStream) o = o.dict;
      if (o instanceof lib.PDFDict) for (const v of o.values()) stack.push(v);
      else if (o instanceof lib.PDFArray) for (const v of o.asArray()) stack.push(v);
    }
    ctx.enumerateIndirectObjects().forEach(([ref]) => { if (!seen.has(ref)) ctx.delete(ref); });
  };
  const EDITABLE = ['Square', 'Circle', 'Line', 'PolyLine', 'Polygon', 'Ink', 'FreeText', 'Stamp', 'Text'];
  const text = (d, k) => { const v = d.lookup(N(k)); return v && v.decodeText ? v.decodeText() : ''; };
  const name = (d, k) => { const v = d.lookup(N(k)); return v instanceof L().PDFName ? v.decodeText() : ''; };
  const numbers = (a) => (a instanceof L().PDFArray ? a.asArray().map((x, i) => a.lookup(i).asNumber()) : null);
  const array = (d, k) => numbers(d.lookup(N(k)));
  const number = (d, k, fallback) => { const v = d && d.lookup(N(k)); return v instanceof L().PDFNumber ? v.asNumber() : fallback; };
  const cssColor = (c) => {
    if (!c || !c.length) return 'none';
    const rgb = c.length === 1 ? [c[0], c[0], c[0]] : c.length === 4 ? [0, 1, 2].map((i) => (1 - c[i]) * (1 - c[3])) : c;
    return '#' + rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  };
  const isoDate = (s) => {
    const m = String(s).match(/D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?([Z+-])?(\d\d)?'?(\d\d)?/);
    if (!m) return new Date().toISOString();
    const zone = m[7] && m[7] !== 'Z' ? `${m[7]}${m[8] || '00'}:${m[9] || '00'}` : 'Z';
    const d = new Date(`${m[1]}-${m[2] || '01'}-${m[3] || '01'}T${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}${zone}`);
    return isNaN(d) ? new Date().toISOString() : d.toISOString();
  };
  // A stamp's own drawing, as a one page PDF the size of its box, so it stays vector.
  async function stampPicture(doc, dict, rect) {
    const lib = L(), ap = dict.lookup(N('AP'));
    if (!ap) return null;
    let ref = ap.get(N('N'));
    let stream = doc.context.lookup(ref);
    if (stream instanceof lib.PDFDict) { ref = stream.get(dict.get(N('AS'))); stream = doc.context.lookup(ref); }
    if (!(stream instanceof lib.PDFStream)) return null;
    const box = numbers(stream.dict.lookup(N('BBox'))), matrix = numbers(stream.dict.lookup(N('Matrix'))) || [1, 0, 0, 1, 0, 0];
    const q = rectOf([[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map((p) => G.apply(matrix, p)));
    const w = rect[2] - rect[0], h = rect[3] - rect[1];
    if (!(w > 0 && h > 0 && q[2] > q[0] && q[3] > q[1])) return null;
    const out = await lib.PDFDocument.create(), page = out.addPage([w, h]);
    const form = lib.PDFObjectCopier.for(doc.context, out.context).copy(stream);
    const formRef = out.context.register(form);
    page.node.setXObject(N('S'), formRef);
    const sx = w / (q[2] - q[0]), sy = h / (q[3] - q[1]);
    page.node.addContentStream(out.context.register(out.context.flateStream(`q ${[sx, 0, 0, sy, -q[0] * sx, -q[1] * sy].map(num).join(' ')} cm /S Do Q`)));
    return { ap: b64(await out.save()), w: num(w), h: num(h) };
  }
  // An annotation from another program (or ours when the log is gone) as a markup without a page id.
  async function fromAnnot(doc, dict, toView) {
    const own = text(dict, 'SPDF');
    if (own) { try { const m = JSON.parse(own); if (!(m.data && m.data.src)) return m; } catch (e) { /* fall through to the plain reading */ } }
    const type = name(dict, 'Subtype'), rect = rectOf([array(dict, 'Rect').slice(0, 2), array(dict, 'Rect').slice(2)]);
    const at = (x, y) => G.apply(toView, [x, y]).map(num);
    const pairs = (v) => { const out = []; for (let i = 0; i + 1 < v.length; i += 2) out.push(at(v[i], v[i + 1])); return out; };
    const boxAt = (r) => [at(r[0], r[3]), at(r[2], r[3]), at(r[2], r[1]), at(r[0], r[1])];
    const upright = (r) => { const b = G.bbox(boxAt(r)); return G.rectPts([num(b.x), num(b.y)], [num(b.x + b.w), num(b.y + b.h)]); };
    const bs = dict.lookup(N('BS')), border = array(dict, 'Border');
    const width = number(bs, 'W', border ? border[2] : 1);
    const dash = bs && bs.lookup(N('S')) && String(bs.lookup(N('S'))) === '/D' ? array(bs, 'D') || [3] : null;
    const style = { stroke: cssColor(array(dict, 'C') || []), fill: cssColor(array(dict, 'IC') || []), width, dash, opacity: number(dict, 'CA', 1) };
    const data = {};
    let pts, kind, inset = () => {
      const d = array(dict, 'RD');
      return d ? [rect[0] + d[0], rect[1] + d[3], rect[2] - d[2], rect[3] - d[1]] : rect;
    };
    if (type === 'Square' || type === 'Circle') { kind = type === 'Square' ? 'pdf-square' : 'pdf-circle'; pts = upright(inset()); }
    else if (type === 'Line') {
      kind = 'pdf-line'; pts = pairs(array(dict, 'L'));
      const le = dict.lookup(N('LE'));
      if (le instanceof L().PDFArray) data.ends = le.asArray().map((x) => x.decodeText());
    } else if (type === 'PolyLine' || type === 'Polygon') {
      kind = type === 'Polygon' ? 'pdf-polygon' : 'pdf-polyline'; pts = pairs(array(dict, 'Vertices') || []);
      const be = dict.lookup(N('BE'));
      if (be && name(be, 'S') === 'C') data.cloud = number(be, 'I', 1);
    } else if (type === 'Ink') {
      kind = 'pdf-ink';
      const list = dict.lookup(N('InkList')), strokes = [];
      for (let i = 0; i < list.size(); i++) { const s = pairs(numbers(list.lookup(i))); strokes.push(s); }
      pts = strokes.flat(); data.strokes = strokes.map((s) => s.length);
    } else if (type === 'FreeText') {
      kind = 'pdf-freetext'; pts = upright(inset());
      const da = text(dict, 'DA'), size = da.match(/([\d.]+)\s+Tf/), rgb = da.match(/([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+rg/), gray = da.match(/([\d.]+)\s+g\b/);
      style.size = size && +size[1] > 0 ? +size[1] : 11;
      style.color = rgb ? cssColor(rgb.slice(1).map(Number)) : gray ? cssColor([+gray[1]]) : '#000000';
      style.fill = cssColor(array(dict, 'C') || []);
      style.stroke = style.color;
      const cl = array(dict, 'CL');
      if (cl) pts = pts.concat(pairs(cl));
    } else if (type === 'Text') { kind = 'pdf-note'; pts = [at(rect[0], rect[3])]; delete style.width; delete style.stroke; delete style.fill; }
    else {
      kind = 'pdf-stamp'; pts = boxAt(rect);
      const pic = await stampPicture(doc, dict, rect);
      if (pic) Object.assign(data, pic);
      delete style.stroke; delete style.fill; delete style.width; delete style.dash;
    }
    if (!pts || !pts.length) return null;
    if (style.stroke === 'none' && style.fill === 'none' && !['pdf-freetext', 'pdf-stamp', 'pdf-note'].includes(kind)) style.stroke = '#c02626';
    const nm = text(dict, 'NM');
    return { id: nm.startsWith('spdf:') ? nm.slice(5) : SP.uid('m'), type: kind, pts, style, text: text(dict, 'Contents') || (type === 'Stamp' ? name(dict, 'Name') : ''), author: text(dict, 'T') || 'unknown', at: isoDate(text(dict, 'CreationDate') || text(dict, 'M')), status: 'open', data, z: 0 };
  }

  // Applies what another program changed to the markup from the log.
  function edited(m, annot, was, toView) {
    const now = signature(annot), old = was.sig, next = copy(m), style = Object.assign({}, m.style);
    const same = (a, b) => (a === null || b === null ? a === b : a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.05));
    if (now.c !== old.c) next.text = now.c;
    if (!same(now.col, old.col) && now.col) { if (name(annot, 'Subtype') === 'FreeText') style.fill = cssColor(now.col); else style.stroke = cssColor(now.col); }
    if (now.w !== old.w && now.w !== null) style.width = now.w;
    const moved = !same(now.r, old.r), shaped = !same(now.v, old.v);
    if (shaped && was.vp && now.v) {
      const pts = [];
      for (let i = 0; i + 1 < now.v.length; i += 2) pts.push(G.apply(toView, [now.v[i], now.v[i + 1]]).map(num));
      next.pts = pts;
    } else if ((moved || shaped) && old.r && now.r) {
      const a = rectOf([G.apply(toView, old.r.slice(0, 2)), G.apply(toView, old.r.slice(2))]), b = rectOf([G.apply(toView, now.r.slice(0, 2)), G.apply(toView, now.r.slice(2))]);
      const sx = (b[2] - b[0]) / (a[2] - a[0] || 1), sy = (b[3] - b[1]) / (a[3] - a[1] || 1);
      // A move keeps the size exactly.
      const stretch = Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002;
      next.pts = m.pts.map((p) => (stretch ? [num(b[0] + (p[0] - a[0]) * sx), num(b[1] + (p[1] - a[1]) * sy)] : [num(p[0] + b[0] - a[0]), num(p[1] + b[1] - a[1])]));
    }
    next.style = style;
    return next;
  }

  IO.prepare = async (bytes) => {
    const lib = L();
    let doc;
    try { doc = await lib.PDFDocument.load(bytes, { updateMetadata: false }); }
    catch (e) {
      const locked = /encrypt/i.test(e.message);
      SP.ui.toast(locked ? 'Password protected PDF: it can be shown, not saved.' : 'This PDF has a fault: markups inside it may not be read.');
      if (locked) setTimeout(() => { if (SP.doc) SP.doc.encrypted = true; }, 0);
      return { bytes };
    }
    const found = takeAttachments(doc);
    let meta = null;
    if (found[LOG_NAME]) { try { meta = JSON.parse(new TextDecoder().decode(found[LOG_NAME])); } catch (e) { SP.err('The markup history in this file is damaged: ' + e.message); } }

    // Sort every annotation into: ours, one we can edit, a reply to one of those, or one to leave alone.
    const sheets = doc.getPages(), taken = [];
    let stripped = Object.keys(found).length > 0;
    for (let i = 0; i < sheets.length; i++) {
      const page = sheets[i], annots = page.node.Annots();
      if (!annots) continue;
      const toView = viewMatrix(pageBox(page), page.getRotation().angle);
      const list = [];
      for (let j = 0; j < annots.size(); j++) { const d = annots.lookup(j); if (d instanceof lib.PDFDict) list.push({ ref: annots.get(j), d, at: j }); }
      const take = new Map();
      list.forEach((a) => {
        const type = name(a.d, 'Subtype'), flags = number(a.d, 'F', 0), ours = text(a.d, 'NM').startsWith('spdf:');
        if (a.d.has(N('IRT')) || !EDITABLE.includes(type)) return;
        if (!ours && (flags & (2 | 32 | 64 | 128))) return;    // hidden, no view, read only, locked
        if (!ours && !array(a.d, 'Rect')) return;
        take.set(a.ref, Object.assign(a, { replies: [], page: i, toView, nm: text(a.d, 'NM') }));
      });
      list.forEach((a) => {
        const parent = take.get(a.d.get(N('IRT')));
        if (parent) { parent.replies.push(a); return; }
        if (name(a.d, 'Subtype') === 'Popup' && take.has(a.d.get(N('Parent')))) take.set(a.ref, { popup: true, ref: a.ref });
      });
      if (!take.size) continue;
      stripped = true;
      const drop = new Set([...take.keys()]);
      take.forEach((a) => { if (a.replies) a.replies.forEach((r) => drop.add(r.ref)); });
      for (let j = annots.size() - 1; j >= 0; j--) if (drop.has(annots.get(j))) annots.remove(j);
      take.forEach((a) => { if (!a.popup) taken.push(a); });
    }
    if (!stripped && !meta) return { bytes };

    const withReplies = (m, a) => {
      const replies = [];
      a.replies.forEach((r) => {
        const state = text(r.d, 'State');
        if (state) { if (/Completed|Accepted/.test(state)) m.status = 'done'; return; }
        replies.push({ author: text(r.d, 'T'), text: text(r.d, 'Contents'), at: isoDate(text(r.d, 'M')) });
      });
      if (replies.length || (m.data && m.data.replies)) m.data = Object.assign({}, m.data, { replies });
      return m;
    };
    const bring = async (a) => {
      try {
        const m = await fromAnnot(doc, a.d, a.toView);
        return m ? withReplies(m, a) : null;
      } catch (e) { SP.err('A markup from another program could not be read: ' + e.message); return null; }
    };

    // Reconcile the log with what the file now shows: changes made elsewhere win.
    let log = null;
    const extra = [];
    if (meta) {
      log = meta.log;
      Object.keys(found).filter((k) => k.startsWith(SRC_PREFIX)).forEach((k) => extra.push([k.slice(SRC_PREFIX.length, -4), found[k]]));
      const state = replay(log), changes = [];
      const put = (k, v) => { changes.push({ k, v, prev: state.has(k) ? state.get(k) : null }); if (v === null) state.delete(k); else state.set(k, v); };
      // Pages reordered, added or removed by another program.
      const ids = sheets.map((p) => { const s = p.node.lookup(N('SPDFPage')); return s && s.decodeText ? s.decodeText() : null; });
      const expected = meta.pages || {}, count = Object.keys(expected).length;
      if (ids.some(Boolean) && (sheets.length !== count || Object.entries(expected).some(([id, i]) => ids[i] !== id))) {
        const where = new Map();
        ids.forEach((id, i) => { if (id && !where.has(id) && state.has('page:' + id)) where.set(id, i); });
        Object.keys(expected).forEach((id) => {
          const rec = state.get('page:' + id);
          if (!rec) return;
          if (!where.has(id)) { put('page:' + id, null); [...state.entries()].filter(([k, v]) => k.startsWith('mk:') && v.page === id).forEach(([k]) => put(k, null)); return; }
          const i = where.get(id);
          put('page:' + id, Object.assign({}, rec, { n: i + 1 }, rec.src ? { src: 'main', index: i } : null));
        });
        const used = new Set(where.values());
        sheets.forEach((p, i) => {
          if (used.has(i)) return;
          const v = viewMatrix(pageBox(p), p.getRotation().angle), b = pageBox(p), c = G.bbox([G.apply(v, [b.x, b.y]), G.apply(v, [b.x + b.width, b.y + b.height])]);
          const id = SP.uid('p');
          ids[i] = id;
          put('page:' + id, { id, n: i + 1, src: 'main', index: i, w: c.w, h: c.h, rotate: 0 });
        });
      }
      const pageAt = (i) => {
        if (ids[i] && state.has('page:' + ids[i])) return ids[i];
        const p = [...state.entries()].find(([k, v]) => k.startsWith('page:') && v.src === 'main' && v.index === i);
        return p ? p[1].id : null;
      };
      const present = new Map(), fresh = [];
      taken.forEach((a) => {
        const id = a.nm.startsWith('spdf:') ? a.nm.slice(5) : null;
        if (id && meta.saved[id] && !present.has(id)) present.set(id, a); else fresh.push(a);
      });
      for (const [id, was] of Object.entries(meta.saved)) {
        const m = state.get('mk:' + id), a = present.get(id);
        if (!m) continue;
        if (!a) { put('mk:' + id, null); continue; }
        const stamp = text(a.d, 'M'), differs = JSON.stringify(signature(a.d)) !== JSON.stringify(was.sig);
        let next = m;
        if (differs || (stamp && stamp !== was.m)) next = edited(m, a.d, was, a.toView);
        if (a.replies.length) {
          const seen = withReplies(copy(next), a);
          const old = (m.data || {}).replies || [];
          if (seen.status !== m.status || JSON.stringify((seen.data || {}).replies || []).replace(/"at":"[^"]*"/g, '') !== JSON.stringify(old).replace(/"at":"[^"]*"/g, '')) next = seen;
        }
        const page = pageAt(a.page);
        if (page && page !== next.page) next = Object.assign({}, next, { page });
        if (JSON.stringify(next) !== JSON.stringify(m)) put('mk:' + id, next);
      }
      for (const a of fresh) {
        const m = await bring(a), page = pageAt(a.page);
        if (!m || !page) continue;
        if (state.has('mk:' + m.id)) m.id = SP.uid('m');
        put('mk:' + m.id, Object.assign(m, { page }));
      }
      if (changes.length) {
        log = log.concat([{ id: SP.uid('b'), by: 'another program', at: new Date().toISOString(), base: true, changes }]);
        setTimeout(() => SP.ui.toast(`Changes made in another program were read in (${changes.length}).`), 0);
      }
    }
    let made = null;
    if (!log && taken.length) {
      made = [];
      for (const a of taken) { const m = await bring(a); if (m) made.push({ page: a.page, m, z: a.at }); }
    }
    let shownBytes = bytes;
    if (stripped) { collect(doc); shownBytes = await doc.save({ useObjectStreams: true, updateFieldAppearances: false, addDefaultPage: false }); }
    return {
      bytes: shownBytes, log, extra,
      markups: made && (async (pages) => made.map(({ page, m }, i) => Object.assign({}, m, { page: pages[page].id, z: m.z || i * 1e-4 }))),
    };
  };

  /* ---------- Save, Save as ---------- */
  const baseName = () => String((SP.doc && SP.doc.name) || 'drawing').replace(/\.pdf$/i, '').replace(/-(marked|flattened)$/i, '');
  IO.outName = (flat) => baseName() + (flat ? '-flattened.pdf' : '-marked.pdf');
  IO.download = (bytes, filename) => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const write = async (handle, bytes) => { const w = await handle.createWritable(); await w.write(bytes); await w.close(); };
  // Asks where to save. Null: the person cancelled. undefined: this browser cannot ask, so download.
  async function choose(suggested) {
    if (!window.showSaveFilePicker) return undefined;
    try {
      const handle = await window.showSaveFilePicker({ suggestedName: suggested, types: [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }] });
      if (handle.name === SP.doc.name && !window.confirm(`"${handle.name}" has the same name as the file you opened. Replace it?`)) return null;
      return handle;
    } catch (e) {
      if (e.name === 'AbortError') return null;
      if (e.name === 'SecurityError' || e.name === 'NotAllowedError') return undefined;
      throw e;
    }
  }
  let busy = false;
  IO.save = async (opts) => {
    opts = opts || {};
    if (!SP.doc) { SP.ui.toast('Open a PDF first.'); return null; }
    if (busy) return null;
    busy = true;
    try {
      const flat = !!opts.flatten, filename = IO.outName(flat);
      let handle = opts.as ? await choose(filename) : (flat ? undefined : SP.doc.handle);
      if (handle === null) return null;
      SP.ui.status('Saving…');
      const bytes = await IO.build({ flatten: flat });
      if (handle) {
        try { await write(handle, bytes); if (!flat) SP.doc.handle = handle; SP.ui.status(`Saved ${handle.name}`); SP.ui.toast(`Saved ${handle.name}`); return bytes; }
        catch (e) { SP.err(`Could not write ${handle.name} (${e.message}). A download was made instead.`); SP.doc.handle = null; }
      }
      IO.download(bytes, filename);
      SP.ui.status(`Downloaded ${filename}`); SP.ui.toast(`Downloaded ${filename}`);
      return bytes;
    } catch (e) { SP.err('Save failed: ' + e.message); SP.ui.status('Not saved'); return null; }
    finally { busy = false; }
  };
  const need = (fn) => () => (SP.doc ? fn() : SP.ui.toast('Open a PDF first.'));
  const saveAs = () => SP.ui.dialog('Save as', (body, close) => {
    const h = SP.ui.h;
    const pick = (value, label, note, checked) => h('label', { class: 'io-choice' }, h('input', { type: 'radio', name: 'saveKind', value, checked }), h('span', null, h('strong', null, label), h('br'), note));
    body.append(pick('editable', 'Editable', 'Markups stay editable here and in other PDF programs. Undo history travels inside the file. Cut or snipped content stays hidden inside: it is not redacted.', true),
      pick('flat', 'Flattened', 'Markups drawn into the page. No history. Cut pages and snips become images, so hidden content is not in the file.'),
      h('div', { class: 'io-row' }, h('button', { type: 'button', id: 'saveGo', onclick: () => { const flat = body.querySelector('input[value=flat]').checked; close(); IO.save({ as: true, flatten: flat }); } }, 'Save'), h('button', { type: 'button', onclick: close }, 'Cancel')));
  });

  /* ---------- Print ---------- */
  IO.parseRange = (s, count) => {
    const out = [];
    String(s).split(/[,;]/).forEach((part) => {
      if (!part.trim()) return;
      const m = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
      if (!m) throw new Error(`"${part.trim()}" is not a page number or range`);
      const a = +m[1], b = m[2] ? +m[2] : a;
      if (a < 1 || b > count || b < a) throw new Error(`Pages go from 1 to ${count}`);
      for (let i = a; i <= b; i++) if (!out.includes(i - 1)) out.push(i - 1);
    });
    if (!out.length) throw new Error('No pages chosen');
    return out;
  };
  const toCanvas = async (ctx, prims) => {
    for (const p of shownOnly(prims)) {
      ctx.save();
      ctx.globalAlpha = p.opacity === undefined ? 1 : p.opacity;
      if (p.k === 'path') {
        const d = new Path2D(p.d);
        if (color(p.fill)) { ctx.fillStyle = p.fill; ctx.fill(d); }
        if (color(p.stroke) && p.width !== 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.width === undefined ? 1 : p.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash(p.dash || []); ctx.stroke(d); }
      } else if (p.k === 'text') {
        ctx.fillStyle = p.color; ctx.font = `${p.bold ? '700 ' : ''}${p.size}px Helvetica, Arial, sans-serif`;
        ctx.textAlign = p.anchor === 'middle' ? 'center' : p.anchor === 'end' ? 'right' : 'left';
        ctx.translate(p.x, p.y); ctx.rotate((p.rotate || 0) * Math.PI / 180); ctx.fillText(p.text, 0, 0);
      } else if (p.k === 'image') ctx.drawImage(await image(p.href), p.x, p.y, p.w, p.h);
      ctx.restore();
    }
  };
  const clearPrint = () => {
    const area = document.getElementById('printArea');
    if (area) { area.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src)); area.remove(); }
  };
  IO.print = async (opts) => {
    opts = Object.assign({ pages: null, markups: true, dpi: 150 }, opts);
    const all = SP.store.pages(), list = opts.pages ? opts.pages.map((i) => all[i]) : all;
    clearPrint();
    const area = SP.ui.h('div', { id: 'printArea' });
    document.body.append(area);
    const sizes = new Map();
    let css = '';
    // Sharp enough, and no more than the memory of a tablet allows across the whole set.
    const budget = Math.min(16e6, 3e8 / list.length);
    for (let i = 0; i < list.length; i++) {
      const page = list[i];
      SP.ui.status(`Preparing page ${i + 1} of ${list.length} to print…`);
      const marks = opts.markups ? SP.store.markups(page.id).filter((m) => !V.filter || V.filter(m) || m.type === 'mask') : SP.store.markups(page.id).filter((m) => m.type === 'mask');
      const scale = Math.min(opts.dpi / 72, Math.sqrt(budget / (page.w * page.h)));
      await IO.ready(marks);
      const canvas = await V.renderCanvas(page, scale), ctx = canvas.getContext('2d');
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      for (const m of marks) await toCanvas(ctx, SP.types.prims(m));
      const size = `${Math.round(page.w)}x${Math.round(page.h)}`;
      if (!sizes.has(size)) { sizes.set(size, 'sp' + sizes.size); css += `@page sp${sizes.size - 1} { size: ${page.w}pt ${page.h}pt; margin: 0; } .sp${sizes.size - 1} { page: sp${sizes.size - 1}; width: ${page.w}pt; height: ${page.h - 1}pt; }\n`; }
      const blob = await new Promise((yes) => canvas.toBlob(yes, 'image/png'));
      const img = SP.ui.h('img', { class: sizes.get(size), alt: 'Page ' + (all.indexOf(page) + 1), src: URL.createObjectURL(blob) });
      await img.decode();
      area.append(img);
      canvas.width = 0; canvas.height = 0;
    }
    area.prepend(SP.ui.h('style', null, css));
    SP.ui.status(`Printing ${list.length} page(s)`);
    window.addEventListener('afterprint', clearPrint, { once: true });
    window.print();
  };
  const printDialog = () => SP.ui.dialog('Print', (body, close) => {
    const h = SP.ui.h, count = SP.store.pages().length, now = SP.store.pages().findIndex((p) => p.id === V.current());
    const which = h('select', { id: 'printWhich' }, h('option', { value: 'all' }, `All pages (${count})`), h('option', { value: 'current' }, `Current page (${now + 1})`), h('option', { value: 'range' }, 'Page range'));
    const range = h('input', { id: 'printRange', placeholder: 'e.g. 1-3, 7', size: 14 });
    range.addEventListener('input', () => { which.value = 'range'; });
    const marks = h('input', { type: 'checkbox', id: 'printMarks', checked: true });
    const problem = h('p', { class: 'io-problem', role: 'alert' });
    body.append(h('div', { class: 'io-row' }, h('label', null, 'Pages ', which), range), h('div', { class: 'io-row' }, h('label', null, marks, ' With markups')),
      ...(V.filter ? [h('p', null, 'Markups hidden by the list filter are not printed.')] : []), problem,
      h('div', { class: 'io-row' }, h('button', { type: 'button', id: 'printGo', onclick: () => {
        let pages = null;
        try { pages = which.value === 'all' ? null : which.value === 'current' ? [now] : IO.parseRange(range.value, count); }
        catch (e) { problem.textContent = e.message; return; }
        close(); IO.print({ pages, markups: marks.checked }).catch((e) => SP.err('Print failed: ' + e.message));
      } }, 'Print'), h('button', { type: 'button', onclick: close }, 'Cancel')));
  });

  document.head.append(SP.ui.h('style', null, `
    #printArea { display: none; }
    .io-choice { display: flex; gap: 8px; margin-bottom: 10px; align-items: flex-start; }
    .io-choice input { min-height: 0; margin-top: 3px; }
    .io-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
    .io-problem { color: #8c1c13; margin: 6px 0 0; min-height: 1em; }
    @media print {
      html, body { height: auto !important; overflow: visible !important; display: block !important; background: #fff !important; }
      #printArea img { display: block; break-after: page; object-fit: contain; }
      #printArea img:last-child { break-after: auto; }
    }`));
  SP.ui.command({ id: 'file.save', label: 'Save', menu: 'File', key: 'mod+s', run: () => IO.save() });
  SP.ui.command({ id: 'file.saveas', label: 'Save as…', menu: 'File', key: 'mod+shift+s', run: need(saveAs) });
  SP.ui.command({ id: 'file.print', label: 'Print…', menu: 'File', key: 'mod+p', run: need(printDialog) });
})();
