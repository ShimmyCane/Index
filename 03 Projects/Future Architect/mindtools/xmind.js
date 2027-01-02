/* Copied from ShimmyCane/Mind-Palace js/xmind.js (0.8.0), the same owner's repo, on 2027-01-02. */
/* Mind Palace: XMind files. Reads a .xmind (the current content.json kind and the older content.xml kind), writes one,
   and draws a palace as the same tree, so the two mirror each other. No library, no DOM (the old XML kind needs the
   browser's DOMParser). A sheet is { title, root: topic, links: [{ from, to, title }] };
   a topic is { id, title, href, children: [topic] }. */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var MP = root.MP = root.MP || {};
  var MAX_BYTES = 20 * 1024 * 1024, MAX_TOPICS = 5000;

  function safeHref(h) { return typeof h === 'string' && /^https?:\/\//i.test(h) ? h : ''; }

  /* ---------- zip ---------- */
  function entries(buf) {
    var v = new DataView(buf), n = buf.byteLength, end = -1;
    for (var i = n - 22; i >= 0 && i > n - 70000; i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('This is not an XMind file.');
    var out = {}, at = v.getUint32(end + 16, true), count = v.getUint16(end + 10, true);
    for (var k = 0; k < count; k++) {
      var method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nameLen = v.getUint16(at + 28, true),
        skip = v.getUint16(at + 30, true) + v.getUint16(at + 32, true), local = v.getUint32(at + 42, true);
      var name = new TextDecoder().decode(new Uint8Array(buf, at + 46, nameLen));
      var start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      out[name] = { method: method, bytes: new Uint8Array(buf, start, size) };
      at += 46 + nameLen + skip;
    }
    return out;
  }
  function text(entry) {
    if (entry.method === 0) return Promise.resolve(new TextDecoder().decode(entry.bytes));
    if (entry.method !== 8 || typeof DecompressionStream === 'undefined') return Promise.reject(new Error('This browser cannot open that file. Update the browser and try again.'));
    var reader = new Blob([entry.bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [], total = 0;
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) return new Blob(parts).text();
        total += r.value.length; if (total > MAX_BYTES) throw new Error('That file is too big.');
        parts.push(r.value); return pump();
      });
    }
    return pump();
  }

  /* ---------- reading ---------- */
  function fromJson(sheets) {
    var seen = 0;
    function topic(t) {
      seen++;
      var kids = [], ch = (t && t.children) || {};
      Object.keys(ch).forEach(function (k) { (ch[k] || []).forEach(function (c) { if (seen < MAX_TOPICS) kids.push(topic(c)); }); });
      return { id: String((t && t.id) || ''), title: String((t && t.title) || ''), href: safeHref(t && t.href), children: kids };
    }
    return (Array.isArray(sheets) ? sheets : []).filter(function (s) { return s && s.rootTopic; }).map(function (s) {
      return { title: String(s.title || 'Sheet'), root: topic(s.rootTopic),
        links: (s.relationships || []).map(function (r) { return { from: r.end1Id, to: r.end2Id, title: String(r.title || '') }; }) };
    });
  }
  function fromXml(xml) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml'), seen = 0;
    function kids(el, name) { return Array.prototype.filter.call(el.children, function (c) { return c.localName === name; }); }
    function one(el, name) { return kids(el, name)[0]; }
    function topic(el) {
      seen++;
      var list = [], ch = one(el, 'children');
      if (ch) kids(ch, 'topics').forEach(function (g) { kids(g, 'topic').forEach(function (c) { if (seen < MAX_TOPICS) list.push(topic(c)); }); });
      var t = one(el, 'title');
      return { id: el.getAttribute('id') || '', title: t ? t.textContent : '', href: safeHref(el.getAttribute('xlink:href')), children: list };
    }
    return kids(doc.documentElement, 'sheet').map(function (s) {
      var t = one(s, 'title'), rels = one(s, 'relationships');
      return { title: t ? t.textContent : 'Sheet', root: topic(one(s, 'topic')),
        links: rels ? kids(rels, 'relationship').map(function (r) { var n = one(r, 'title'); return { from: r.getAttribute('end1'), to: r.getAttribute('end2'), title: n ? n.textContent : '' }; }) : [] };
    });
  }
  function read(buf) {
    return new Promise(function (done) { done(buf); }).then(function (b) {
      if (b.byteLength > MAX_BYTES) throw new Error('That file is too big.');
      var z = entries(b);
      if (z['content.json']) return text(z['content.json']).then(function (s) { return fromJson(JSON.parse(s)); });
      if (z['content.xml']) return text(z['content.xml']).then(fromXml);
      throw new Error('This is not an XMind file.');
    });
  }

  /* ---------- the palace as a mind map: worlds, rooms, memories, and the connections ---------- */
  function fromPalace(d, name) {
    var worlds = d.worlds.map(function (w) {
      return { id: w.id, title: w.name, href: '', children: d.places.filter(function (p) { return p.parent_id === w.id; }).map(function (p) {
        return { id: p.id, title: p.name, href: '', children: d.nodes.filter(function (n) { return n.place_id === p.id; }).map(function (n) {
          var t = n.topic && MP.Mansion && MP.Mansion.topic(n.topic);
          var href = safeHref(n.link);
          if (!href && t && t.link) href = 'https://shimmycane.github.io/' + t.link.replace(/^(\.\.\/)+/, '').replace(/index\.html$/, '');
          return { id: n.id, title: n.title, href: href, children: [] };
        }) };
      }) };
    });
    return [{ title: name || 'Mind Palace', root: { id: 'root', title: name || 'Mind Palace', href: '', children: worlds },
      links: d.relationships.map(function (r) { return { from: r.source, to: r.target, title: MP.Model.relLabel(r.type) }; }) }];
  }

  /* ---------- writing (stored, not compressed: the file is small) ---------- */
  var table = null;
  function crc(bytes) {
    if (!table) { table = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
    var x = 0xffffffff; for (var i = 0; i < bytes.length; i++) x = table[(x ^ bytes[i]) & 255] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], dir = [], offset = 0, dirSize = 0;
    function head(size) { var b = new Uint8Array(size); return { b: b, v: new DataView(b.buffer) }; }
    Object.keys(files).forEach(function (name) {
      var nm = enc.encode(name), data = enc.encode(files[name]), sum = crc(data), h = head(30), c = head(46);
      h.v.setUint32(0, 0x04034b50, true); h.v.setUint16(4, 20, true); h.v.setUint16(6, 0x800, true); h.v.setUint16(12, 33, true);
      h.v.setUint32(14, sum, true); h.v.setUint32(18, data.length, true); h.v.setUint32(22, data.length, true); h.v.setUint16(26, nm.length, true);
      c.v.setUint32(0, 0x02014b50, true); c.v.setUint16(4, 20, true); c.v.setUint16(6, 20, true); c.v.setUint16(8, 0x800, true); c.v.setUint16(14, 33, true);
      c.v.setUint32(16, sum, true); c.v.setUint32(20, data.length, true); c.v.setUint32(24, data.length, true); c.v.setUint16(28, nm.length, true); c.v.setUint32(42, offset, true);
      parts.push(h.b, nm, data); dir.push(c.b, nm); offset += 30 + nm.length + data.length; dirSize += 46 + nm.length;
    });
    var e = head(22), n = Object.keys(files).length;
    e.v.setUint32(0, 0x06054b50, true); e.v.setUint16(8, n, true); e.v.setUint16(10, n, true); e.v.setUint32(12, dirSize, true); e.v.setUint32(16, offset, true);
    return new Blob(parts.concat(dir, [e.b]), { type: 'application/vnd.xmind.workbook' });
  }
  function write(sheets) {
    function topic(t) {
      var o = { id: t.id, class: 'topic', title: t.title };
      if (t.href) o.href = t.href;
      if (t.children.length) o.children = { attached: t.children.map(topic) };
      return o;
    }
    var content = sheets.map(function (s, i) {
      return { id: 'sheet' + i, class: 'sheet', title: s.title, rootTopic: topic(s.root),
        relationships: s.links.map(function (l, k) { return { id: 'rel' + i + '_' + k, end1Id: l.from, end2Id: l.to, title: l.title }; }) };
    });
    return zip({ 'content.json': JSON.stringify(content), 'metadata.json': '{"creator":{"name":"Mind Palace"},"dataStructureVersion":"2"}',
      'manifest.json': '{"file-entries":{"content.json":{},"metadata.json":{}}}' });
  }

  /* One branch of a map as a world to add: its branches are rooms, everything under them memories. */
  function asWorld(branch) {
    var rooms = [], loose = [];
    function leaves(t, out) { if (!t.children.length) out.push({ title: t.title, link: t.href }); else t.children.forEach(function (c) { leaves(c, out); }); return out; }
    branch.children.forEach(function (c) { if (c.children.length) rooms.push({ name: c.title, items: leaves(c, []) }); else loose.push({ title: c.title, link: c.href }); });
    if (loose.length) rooms.push({ name: branch.title, items: loose });
    return { name: branch.title, rooms: rooms };
  }

  MP.XMind = { read: read, write: write, fromPalace: fromPalace, asWorld: asWorld };
})();
