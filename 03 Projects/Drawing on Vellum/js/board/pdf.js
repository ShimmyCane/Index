/* Drawing on Vellum: reading a PDF a page at a time, and keeping a page as its three pictures. pdf.js is loaded only when
   a PDF is brought in. The file is read in pieces, as they are asked for, not all into memory. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const DPI = 200,
    PIECE = 1 << 20;
  const SHARP = V.tiers.TIERS[V.tiers.TIERS.length - 1][1];
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const script = (src) =>
    new Promise((ok, no) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = ok;
      el.onerror = () => {
        el.remove();
        no(new Error('The PDF reader could not be loaded. Are you online?'));
      };
      document.head.append(el);
    });
  async function reader() {
    if (!root.pdfjsLib) await script('vendor/pdfjs/pdf.min.js');
    root.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
    if (root.location.protocol === 'file:' && !root.pdfjsWorker) await script('vendor/pdfjs/pdf.worker.min.js'); // a page opened from a file may start no worker
    return root.pdfjsLib;
  }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const jpeg = (c, q) =>
    new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('This page is too big for this device.'))), 'image/jpeg', q));
  const free = (c) => {
    c.width = c.height = 1;
  }; // gives the memory back now

  // What went wrong, in plain words.
  function said(err) {
    if (err && err.name === 'PasswordException') return new Error('This PDF needs a password. Save a copy without one, and import that.');
    if (err && /InvalidPDF|MissingPDF|FormatError/.test(err.name)) return new Error('This file could not be read as a PDF.');
    return err;
  }
  // open(file) gives { count, page(n) -> { canvas, w, h } in inches of paper, tidy(), close() }.
  async function open(file, failed) {
    const lib = await reader(),
      range = new lib.PDFDataRangeTransport(file.size, null);
    range.requestDataRange = (a, b) => {
      file
        .slice(a, b)
        .arrayBuffer()
        .then((q) => range.onDataRange(a, new Uint8Array(q)), failed);
    };
    // isEvalSupported off: this version of pdf.js can run script hidden in a font otherwise (CVE-2024-4367).
    const job = lib.getDocument({ range, rangeChunkSize: PIECE, disableAutoFetch: true, disableStream: true, isEvalSupported: false });
    let doc;
    try {
      doc = await job.promise;
    } catch (err) {
      job.destroy();
      throw said(err);
    }
    async function page(n) {
      const p = await doc.getPage(n),
        one = p.getViewport({ scale: 1 }),
        long = Math.max(one.width, one.height);
      const view = p.getViewport({ scale: Math.min(SHARP, (long / 72) * DPI) / long }),
        big = canvas(view.width, view.height),
        ctx = big.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, big.width, big.height);
      await p.render({ canvasContext: ctx, viewport: view }).promise;
      p.cleanup();
      return { canvas: big, w: r3(one.width / 72), h: r3(one.height / 72) };
    }
    return { count: doc.numPages, page, tidy: () => doc.cleanup(), close: () => job.destroy() };
  }
  // A drawn canvas as its three pictures [[suffix, Blob], ...]; the canvas is then let go.
  async function three(big) {
    const out = [];
    try {
      for (const [end, side, q] of V.tiers.TIERS) {
        const k = Math.min(1, side / Math.max(big.width, big.height));
        if (k === 1) {
          out.push([end, await jpeg(big, q)]);
          continue;
        }
        const c = canvas(big.width * k, big.height * k),
          x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(big, 0, 0, c.width, c.height);
        out.push([end, await jpeg(c, q)]);
        free(c);
      }
    } finally {
      free(big);
    }
    return out;
  }
  // A part [x, y, w, h] in 0..1 of a kept picture, as a canvas.
  async function cut(blob, [x, y, w, h]) {
    const src = await createImageBitmap(blob),
      out = canvas(w * src.width, h * src.height);
    out.getContext('2d').drawImage(src, x * src.width, y * src.height, w * src.width, h * src.height, 0, 0, out.width, out.height);
    src.close();
    return out;
  }
  V.pdf = { open, three, cut };
})(window);
