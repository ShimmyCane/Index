/* Critical Chinese Reader: a pasted text becomes an article on this device. Also the dictionary, loaded in small pieces.
   A first draft only: word breaks come from the browser, pinyin from pinyin-pro. Nobody has checked it. */
(function () {
  'use strict';
  var MAX = 20000, HAN = /[\u3400-\u9fff]/, scripts = {};
  function script(src) {
    return scripts[src] || (scripts[src] = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src + '?v=' + CCR.version; s.onload = ok;
      s.onerror = function () { delete scripts[src]; no(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    }));
  }

  /* PDFs break lines in the middle of a sentence. Join those, keep real paragraphs. */
  function paragraphs(text) {
    var lines = text.replace(/\r/g, '').replace(/[\u200b\ufeff]/g, '').split('\n').map(function (l) { return l.trim(); });
    var full = lines.filter(Boolean).map(function (l) { return l.length; }).sort(function (a, b) { return b - a; });
    var width = full[Math.floor(full.length / 4)] || 0;                                   // the usual length of a full line
    var out = [], open = false;
    lines.forEach(function (l) {
      if (!l) { open = false; return; }
      var h = /^(#{1,3})\s+(.*)$/.exec(l);
      if (h) { out.push({ h: h[1].length, t: h[2] }); open = false; return; }
      if (open) out[out.length - 1].t += (/[A-Za-z0-9]$/.test(out[out.length - 1].t) && /^[A-Za-z0-9]/.test(l) ? ' ' : '') + l;
      else out.push({ t: l });
      open = !/[。！？…”』」）]$/.test(l) && full.length > 3 && l.length >= width * 0.8 && l.length >= 12;
    });
    out.forEach(function (p) { if (!p.h && out.length > 1 && p.t.length <= 20 && !/[。！？…，；：”]$/.test(p.t) && HAN.test(p.t)) p.h = 2; });
    return out;
  }
  function words(s) {
    if (window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter('zh', { granularity: 'word' }).segment(s), function (x) { return x.segment; });
    return Array.from(s);
  }

  CCR.draft = {
    paragraphs: paragraphs,
    make: function (text, title) {
      if (!HAN.test(text)) return Promise.reject(new Error('There is no Chinese in this text.'));
      if (text.length > MAX) return Promise.reject(new Error('This is ' + text.length.toLocaleString() + ' characters. Paste up to ' + MAX.toLocaleString() + ' at a time, for example one chapter.'));
      return script('vendor/pinyin-pro-3.29.5.js').then(function () {
        var paras = paragraphs(text).map(function (p, i) {
          var id = 'p' + String(i + 1).padStart(2, '0');
          var ss = p.h ? [p.t] : p.t.match(/[^。！？]+[。！？…]*[”』」）]*|[。！？…”』」）]+/g);
          var out = { id: id, sentences: ss.map(function (zh, j) {
            var ws = words(zh);
            var sy = pinyinPro.pinyin(zh, { type: 'all' }), at = 0, map = [];
            sy.forEach(function (x) { map[at] = x.isZh ? x.pinyin : ''; at += x.origin.length; });
            at = 0;
            return { id: id + 's' + (j + 1), zh: zh, tokens: ws.map(function (w) {
              var t = { t: w };
              if (HAN.test(w)) t.py = Array.from({ length: w.length }, function (_, k) { return map[at + k] || ''; });
              at += w.length; return t;
            }) };
          }) };
          if (p.h) out.h = p.h;
          return out;
        });
        var first = paragraphs(text)[0].t;
        var body = { format: 1, id: 'paste-' + Date.now().toString(36), title: title || first.slice(0, 24), draft: 1, paragraphs: paras, words: {} };
        if (!CCR.store.valid(body)) throw new Error('This text could not be cut into words safely.');
        return body;
      });
    },

    /* The English comes from any AI chat the reader chooses: copy a request out, paste the reply back. */
    request: function (body) {
      var lines = [];
      body.paragraphs.forEach(function (p) { p.sentences.forEach(function (s) { if (!s.en) lines.push(s.id + ' | ' + s.zh); }); });
      return 'Translate each line of this Chinese text into natural English that keeps the writer\'s voice and nuance.\n' +
        'Reply with one line per sentence, in the same order, in this exact form and nothing else:\np01s1 | English translation\n\n' + lines.join('\n');
    },
    apply: function (body, reply) {
      var found = {}, n = 0, missing = 0;
      reply.split('\n').forEach(function (l) { var m = /^\W*(p\d{2,4}s\d{1,3})\W*\|\s*(.+?)\s*$/.exec(l); if (m) found[m[1]] = m[2].slice(0, 4000); });
      body.paragraphs.forEach(function (p) { p.sentences.forEach(function (s) { if (found[s.id]) { s.en = found[s.id]; n++; } else if (!s.en) missing++; }); });
      return { added: n, missing: missing };
    }
  };

  /* Definitions: [[pinyin, meaning], …]. A chapter prepared ahead carries its own, so it works offline. */
  function shard(w) {
    var simp = Array.from(w, function (c) { return window.CCR_TS && CCR_TS[c] || c; }).join('');
    var n = simp.charCodeAt(0) % 64;
    return script('data/dict/' + String(n).padStart(2, '0') + '.js').then(function () { var d = window.CCR_DICT[n]; return Object.prototype.hasOwnProperty.call(d, simp) ? d[simp].map(function (e) { return [e[1], e[2]]; }) : null; });
  }
  function lookup(w, own) {
    if (own && Object.prototype.hasOwnProperty.call(own, w)) return Promise.resolve(own[w]);
    return script('data/dict/ts.js').then(function () { return shard(w); });
  }
  CCR.define = function (w, own) {                 // the whole word, or its longest known parts
    return lookup(w, own).then(function (d) {
      if (d) return [{ w: w, d: d }];
      var out = [], i = 0;
      function next(len) {
        if (i >= w.length) return out;
        if (!len) { i++; return next(w.length - i); }
        return lookup(w.substr(i, len), own).then(function (x) {
          if (!x) return next(len - 1);
          out.push({ w: w.substr(i, len), d: x }); i += len; return next(w.length - i);
        });
      }
      return next(w.length - 1);
    });
  };
})();
