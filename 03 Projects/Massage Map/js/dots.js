/* Massage Map, dot map. Names come from the database table mm_parts (or this device's copy of it).
   A dot stores the id of what it sits on, so renaming a part in the database renames every dot. */
(function () {
  'use strict';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DOTS_KEY = 'mm2.dots', SET_KEY = 'mm2.settings', PARTS_KEY = 'mm2.parts';
  var PEOPLE = ['Ying', 'Jimmy'];
  var PLATE_ORDER = ['sole', 'top', 'side', 'ankle', 'head', 'back', 'hand', 'leg'];

  var S = { lang: 'en', plate: 'sole', person: 'Ying', verdict: 'like', hints: false, refs: true, videos: false, tab: 'map', open: null };
  var parts = {};              // id -> { id, plate, kind, name_en, name_cn, video_query }
  var namesSource = 'not loaded yet';
  var traced = window.MM_TRACED378 ? window.MM_TRACED378.paths : null;
  var traced444 = window.MM_TRACED444 ? window.MM_TRACED444.paths : null;

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function svgEl(tag, attrs) {
    var n = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function report(msg) { var l = $('errorList'); if (!l) return; l.appendChild(el('li', null, msg)); $('errors').hidden = false; }
  function readJSON(key, fb) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fb : v; } catch (e) { report('read ' + key + ': ' + e.message); return fb; } }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { report('write ' + key + ': ' + e.message); } }

  function loadSettings() {
    var s = readJSON(SET_KEY, {}) || {};
    ['lang', 'plate', 'person', 'verdict'].forEach(function (k) { if (s[k]) S[k] = s[k]; });
    ['hints', 'refs', 'videos'].forEach(function (k) { if (s[k] != null) S[k] = !!s[k]; });
  }
  function saveSettings() { writeJSON(SET_KEY, { lang: S.lang, plate: S.plate, person: S.person, verdict: S.verdict, hints: S.hints, refs: S.refs, videos: S.videos }); }
  function dots() { var v = readJSON(DOTS_KEY, []); return Array.isArray(v) ? v : []; }

  /* Names: from the database, or this device's copy of it. Nothing is named in the code. */
  function setParts(rows, source) {
    parts = {};
    rows.forEach(function (r) { parts[r.id] = r; });
    namesSource = source;
  }
  function nameOf(id) {
    var p = parts[id];
    if (!p) return id;
    return S.lang === 'cn' && p.name_cn ? p.name_cn : p.name_en;
  }
  function plateName(plate) { return parts[plate] ? nameOf(plate) : plate; }
  function loadParts() {
    var cached = readJSON(PARTS_KEY, null);
    if (cached && Array.isArray(cached.rows)) setParts(cached.rows, 'this device’s copy');
    return fetch(window.MM_CONFIG.url + '/rest/v1/mm_parts?select=id,plate,kind,name_en,name_cn,video_query&order=sort.asc', {
      headers: { apikey: window.MM_CONFIG.key, Accept: 'application/json' }
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (rows) {
      setParts(rows, 'the database');
      writeJSON(PARTS_KEY, { rows: rows, at: new Date().toISOString() });
    }).catch(function (e) {
      report('names: ' + e.message);
      if (!cached) namesSource = 'not loaded (database unreachable)';
      else namesSource = 'this device’s copy (database unreachable)';
    }).then(renderAll);
  }

  /* Naming: 1) a traced muscle under the spot, 2) the nearest point or area on the plate, 3) the plate itself. */
  /* Point in a traced outline: even-odd crossings over every loop of the path (M and L points, Z closes).
     Plain arithmetic, so it gives the same answer in every browser. */
  function inside(d, vbW, vbH, x, y) {
    var loops = [], cur = null, re = /([MLZ])\s*(-?[0-9.]+)?,?(-?[0-9.]+)?/g, m;
    while ((m = re.exec(d))) {
      if (m[1] === 'M') { cur = []; loops.push(cur); cur.push([parseFloat(m[2]), parseFloat(m[3])]); }
      else if (m[1] === 'L' && cur) cur.push([parseFloat(m[2]), parseFloat(m[3])]);
    }
    var crossings = 0;
    loops.forEach(function (pts) {
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) crossings++;
      }
    });
    return crossings % 2 === 1;
  }
  function inverse(p, X, Y) {
    var det = p.a * p.e - p.b * p.d, u = X - p.c, v = Y - p.f;
    return [(p.e * u - p.b * v) / det, (-p.d * u + p.a * v) / det];
  }
  function nameAt(plate, x, y) {
    if (plate === 'head' && traced) {
      var keys = Object.keys(traced).filter(function (k) { return k.charAt(0) !== '_' && traced[k]; });
      for (var i = 0; i < keys.length; i++) if (inside(traced[keys[i]], 620, 700, x, y)) return 'head.' + keys[i];
    }
    if (plate === 'sole' && traced444) {
      var a = inverse(MM.plates.sole, x, y);
      if (inside(traced444['Plantar muscles (traced together)'], 200, 420, a[0], a[1])) return 'sole.plantar_muscles';
    }
    var best = null, bd = 1e9;
    Object.keys(MM.points).forEach(function (id) {
      if (id.split('.')[0] !== plate || !MM.plates[plate]) return;
      var c = MM.plateMap(plate, MM.points[id][0], MM.points[id][1]);
      var d = Math.hypot(c[0] - x, c[1] - y);
      if (d < bd) { bd = d; best = id; }
    });
    if (best && bd < 26 * MM.plateScale(plate)) return best;
    return plate;
  }

  /* Plate and dots */
  function drawPlate() {
    var svg = $('plateSvg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var geo = MM.plates[S.plate] || MM.pictures[S.plate];
    if (!geo) return;
    svg.setAttribute('viewBox', '0 0 ' + geo.w + ' ' + geo.h);
    svg.appendChild(svgEl('image', { href: geo.href, x: 0, y: 0, width: geo.w, height: geo.h, preserveAspectRatio: 'none' }));
    var r = Math.max(8, geo.w / 36);
    if (S.hints && MM.plates[S.plate]) {
      Object.keys(MM.points).forEach(function (id) {
        if (id.split('.')[0] !== S.plate) return;
        var c = MM.plateMap(S.plate, MM.points[id][0], MM.points[id][1]);
        svg.appendChild(svgEl('circle', { cx: c[0], cy: c[1], r: r * 0.5, fill: 'none', stroke: '#2f2a3a', 'stroke-width': r * 0.12, 'stroke-dasharray': r * 0.3 + ' ' + r * 0.3, opacity: 0.8 }));
      });
    }
    dots().forEach(function (d, i) {
      if (d.plate !== S.plate) return;
      var g = svgEl('g', { 'data-i': i, style: 'cursor:pointer' });
      var good = d.verdict === 'like';
      g.appendChild(svgEl('circle', { cx: d.x, cy: d.y, r: r, fill: good ? '#7fd0a8' : '#f08a7a', stroke: '#2f2a3a', 'stroke-width': r * 0.22 }));
      var t = svgEl('text', { x: d.x, y: d.y + r * 0.35, 'text-anchor': 'middle', 'font-size': r * 1.1, 'font-weight': 700, fill: '#2f2a3a' });
      t.textContent = (good ? '♥' : '✕') + (d.person === 'Ying' ? 'Y' : 'J');
      g.appendChild(t);
      g.addEventListener('click', function (e) { e.stopPropagation(); S.open = i; renderAll(); });
      svg.appendChild(g);
    });
  }
  function onPlateTap(evt) {
    var svg = $('plateSvg');
    var pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
    var p = pt.matrixTransform(svg.getScreenCTM().inverse());
    var list = dots();
    list.push({ id: 'd-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(),
      person: S.person, verdict: S.verdict, plate: S.plate, x: Math.round(p.x), y: Math.round(p.y), part: nameAt(S.plate, p.x, p.y) });
    writeJSON(DOTS_KEY, list);
    S.open = list.length - 1;
    renderAll();
  }
  function dotLabel(d) { return d.part ? nameOf(d.part) : (d.name || '—'); }

  function renderDotCard() {
    var box = $('dotCard'); box.textContent = '';
    var d = dots()[S.open];
    if (!d) { box.appendChild(el('p', { 'class': 'note' }, S.lang === 'cn' ? '点图上的位置，记下谁喜欢或不喜欢。' : 'Tap the plate to mark a spot. Choose who and like or dislike first.')); return; }
    box.appendChild(el('strong', null, dotLabel(d) + '  ·  ' + (d.verdict === 'like' ? '♥ ' : '✕ ') + d.person));
    box.appendChild(el('p', { 'class': 'note' }, plateName(d.plate) + ' · ' + d.at.slice(0, 10)));
    if (S.refs || S.videos) {
      var part = parts[d.part] || {};
      var L = window.MM_REFS.links(dotLabel(d), part.video_query);
      var p = el('p', { 'class': 'note' });
      if (S.refs) { p.appendChild(el('a', { href: L.wiki, target: '_blank', rel: 'noopener' }, S.lang === 'cn' ? '参考资料' : 'Reference')); p.appendChild(document.createTextNode('  ')); p.appendChild(el('a', { href: L.gray, target: '_blank', rel: 'noopener' }, "Gray's plates")); }
      if (S.videos) { p.appendChild(document.createTextNode('  ')); p.appendChild(el('a', { href: L.video, target: '_blank', rel: 'noopener' }, S.lang === 'cn' ? '视频' : 'Videos')); }
      box.appendChild(p);
    }
    var del = el('button', { type: 'button', 'class': 'btn small' }, S.lang === 'cn' ? '删除这个点' : 'Remove this dot');
    del.addEventListener('click', function () { var l = dots(); l.splice(S.open, 1); writeJSON(DOTS_KEY, l); S.open = null; renderAll(); });
    box.appendChild(del);
  }
  function renderPlateChips() {
    var box = $('plateChips'); box.textContent = '';
    PLATE_ORDER.forEach(function (k) {
      var b = el('button', { type: 'button', 'class': 'chip', 'aria-pressed': String(S.plate === k) }, plateName(k));
      b.addEventListener('click', function () { S.plate = k; S.open = null; saveSettings(); renderAll(); });
      box.appendChild(b);
    });
  }
  function renderSegs() {
    document.querySelectorAll('.seg[data-key]').forEach(function (seg) {
      var key = seg.getAttribute('data-key');
      seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(String(S[key]) === b.getAttribute('data-v'))); });
    });
  }
  function renderSummary() {
    var box = $('summary'); box.textContent = '';
    var all = dots();
    PEOPLE.forEach(function (person) {
      var card = el('article', { 'class': 'card' });
      card.appendChild(el('h2', null, person));
      ['like', 'dislike'].forEach(function (v) {
        var counts = {}, label = {};
        all.forEach(function (d) { if (d.person === person && d.verdict === v) { var n = dotLabel(d); counts[n] = (counts[n] || 0) + 1; label[n] = d.part || n; } });
        var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        card.appendChild(el('p', { 'class': 'note' }, (v === 'like' ? '♥ ' : '✕ ') + (v === 'like' ? (S.lang === 'cn' ? '喜欢' : 'Likes') : (S.lang === 'cn' ? '不喜欢' : 'Dislikes')) + ':'));
        if (!names.length) card.appendChild(el('p', { 'class': 'note' }, '—'));
        names.forEach(function (n) {
          var part = parts[label[n]] || {};
          var row = el('p', { 'class': 'note' }, n + ' (' + counts[n] + ') ');
          if (S.refs) { var L = window.MM_REFS.links(n, part.video_query); row.appendChild(el('a', { href: L.wiki, target: '_blank', rel: 'noopener' }, 'ref')); row.appendChild(document.createTextNode(' ')); }
          if (S.videos) { var L2 = window.MM_REFS.links(n, part.video_query); row.appendChild(el('a', { href: L2.video, target: '_blank', rel: 'noopener' }, 'video')); }
          card.appendChild(row);
        });
      });
      box.appendChild(card);
    });
  }
  function renderLabels() {
    document.documentElement.lang = S.lang === 'cn' ? 'zh' : 'en';
    $('tabMap').textContent = S.lang === 'cn' ? '身体图' : 'Body map';
    $('tabSum').textContent = S.lang === 'cn' ? '谁喜欢什么' : 'Who likes what';
    document.querySelectorAll('.tab').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === S.tab)); });
    $('pageMap').hidden = S.tab !== 'map'; $('pageSum').hidden = S.tab !== 'sum';
    $('namesStatus').textContent = (S.lang === 'cn' ? '名称来源：' : 'Names from: ') + namesSource + '.';
  }
  function renderAll() {
    renderLabels(); renderPlateChips(); drawPlate(); renderDotCard(); renderSegs(); renderSummary();
    $('hintsToggle').checked = !!S.hints; $('refsToggle').checked = !!S.refs; $('videosToggle').checked = !!S.videos;
  }

  function wire() {
    $('plateSvg').addEventListener('click', onPlateTap);
    document.querySelectorAll('.tab').forEach(function (b) { b.addEventListener('click', function () { S.tab = b.getAttribute('data-tab'); renderAll(); }); });
    document.querySelectorAll('.seg[data-key]').forEach(function (seg) {
      var key = seg.getAttribute('data-key');
      seg.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { S[key] = b.getAttribute('data-v'); saveSettings(); renderAll(); }); });
    });
    $('hintsToggle').addEventListener('change', function (e) { S.hints = e.target.checked; saveSettings(); renderAll(); });
    $('refsToggle').addEventListener('change', function (e) { S.refs = e.target.checked; saveSettings(); renderAll(); });
    $('videosToggle').addEventListener('change', function (e) { S.videos = e.target.checked; saveSettings(); renderAll(); });
    $('gearBtn').addEventListener('click', function () { var d = $('drawer'); d.hidden = !d.hidden; });
    $('drawerClose').addEventListener('click', function () { $('drawer').hidden = true; });
    $('clearDots').addEventListener('click', function () { if (confirm('Remove all dots on this device?')) { writeJSON(DOTS_KEY, []); S.open = null; renderAll(); } });
    window.addEventListener('error', function (e) { report(e.message || 'error'); });
  }

  function init() { loadSettings(); wire(); renderAll(); loadParts(); }
  try { init(); } catch (e) { report('init: ' + e.message); }
})();
