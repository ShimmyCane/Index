/* Drawing on Vellum: bring a PDF in from Dropbox (and, later, Box). Reads the public ids from js/storage_keys.js, and
   on a local server also from the git-ignored js/storage_keys.local.js. With no Dropbox App key the buttons stay hidden
   and nothing is loaded. The Dropbox Chooser opens Dropbox's own window; the picked file comes back as a direct link
   that lasts four hours, is read once, and goes to the same import as 📑 Import PDF. No secret is ever used here:
   Box needs its Client Secret on a server (a Supabase Edge Function), so Box is not wired yet.
   The rules at the top are pure (tests/test_sources.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const DROPINS = 'https://www.dropbox.com/static/api/2/dropins.js';
  const NAMES = ['dropboxAppKey', 'boxClientId'];

  // Later sources win; only non-empty strings count, trimmed. Anything else in a keys file is ignored.
  function merge(...all) {
    const out = {};
    for (const name of NAMES) out[name] = '';
    for (const src of all) {
      if (!src || typeof src !== 'object') continue;
      for (const name of NAMES) if (typeof src[name] === 'string' && src[name].trim()) out[name] = src[name].trim();
    }
    return out;
  }
  // An App key is short letters and digits; a pasted secret, URL or note is refused rather than sent to Dropbox.
  const looksLikeKey = (k) => typeof k === 'string' && /^[a-z0-9]{8,40}$/i.test(k);
  const ready = (keys) => ({ dropbox: looksLikeKey(keys.dropboxAppKey), box: false });
  // The local keys file is only tried on a local server (python3 -m http.server and the like), where it can exist.
  // Not from a file: a missing script there is a console error, and the browser tests open the page that way.
  const isLocal = (loc) => !!loc && /^https?:$/.test(loc.protocol || '') && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname || '');
  const chooserOptions = () => ({ linkType: 'direct', multiselect: false, extensions: ['.pdf'] });
  const pdfName = (name) => { const n = String(name || '').trim() || 'Dropbox file.pdf'; return /\.pdf$/i.test(n) ? n : `${n}.pdf`; };

  V.sources = { merge, looksLikeKey, ready, isLocal, chooserOptions, pdfName };

  // ---------- the page ----------------------------------------------------------------
  // opts: { importPdf(file), toast(text), fail(error), buttons: [elements] }
  V.createSources = function (opts) {
    const doc = root.document;
    let keys = merge(V.storageKeys);
    let can = ready(keys);

    const script = (src, attrs) => new Promise((ok, no) => {
      const el = doc.createElement('script');
      el.src = src;
      for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
      el.onload = ok;
      el.onerror = () => { el.remove(); no(new Error(`Could not load ${src}`)); };
      doc.head.append(el);
    });

    async function start() {
      if (isLocal(root.location)) await script('js/storage_keys.local.js').catch(() => null);   // absent is normal
      keys = merge(V.storageKeys);
      can = ready(keys);
      if (keys.dropboxAppKey && !can.dropbox) opts.toast('The Dropbox App key in storage_keys.js does not look like an App key, so Dropbox is off.');
      for (const b of opts.buttons) b.hidden = !can.dropbox;
      // Loaded now, not on the tap: the Chooser opens a window, and Safari only allows that straight from a tap.
      if (can.dropbox && !root.Dropbox) await script(DROPINS, { id: 'dropboxjs', 'data-app-key': keys.dropboxAppKey }).catch(() => null);
    }

    function pickDropbox() {
      const menu = doc.getElementById('insertMenu'); if (menu) menu.hidden = true;
      if (!can.dropbox) { opts.toast('Dropbox is not set up yet: add the App key to js/storage_keys.js.'); return; }
      const D = root.Dropbox;
      if (!D) { opts.toast('Dropbox could not be reached. Are you online?'); return; }
      if (D.isBrowserSupported && !D.isBrowserSupported()) { opts.toast('This browser cannot open the Dropbox chooser.'); return; }
      D.choose(Object.assign(chooserOptions(), {
        success: (files) => { if (files && files[0]) bring(files[0]).catch(opts.fail); },
        cancel: () => {},
      }));
    }

    async function bring(picked) {
      opts.toast(`Bringing ${picked.name || 'the PDF'} in from Dropbox…`);
      const res = await root.fetch(picked.link);
      if (!res.ok) throw new Error(`Dropbox sent the file back with an error (${res.status}).`);
      const blob = await res.blob();
      const file = new root.File([blob], pdfName(picked.name), { type: 'application/pdf' });
      return opts.importPdf(file);
    }

    for (const b of opts.buttons) b.addEventListener('click', pickDropbox);
    start().catch(opts.fail);
    return { pickDropbox, keys: () => Object.assign({}, keys), ready: () => Object.assign({}, can) };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
