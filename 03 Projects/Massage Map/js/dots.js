/* Massage Map, dot map. Tap a plate to mark a spot: who (Ying or Jimmy), like or dislike.
   The spot is named from the nearest traced muscle or pressure point. Saved on this device until family sign-in. */
(function () {
  'use strict';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DOTS_KEY = 'mm2.dots', SET_KEY = 'mm2.settings';
  var PEOPLE = ['Ying', 'Jimmy'];

  var PLATES = {
    sole:  { en: 'Sole of foot', cn: '足底', href: MM.plates.sole.href, w: 330, h: 800, view: 'sole', map: true },
    top:   { en: 'Top of foot', cn: '足背', href: MM.plates.top.href, w: 291, h: 550, view: 'top', map: true },
    side:  { en: 'Outer side of foot', cn: '足外侧', href: MM.plates.side.href, w: 700, h: 436, view: 'side', map: true },
    ankle: { en: 'Ankle and shin', cn: '踝与小腿', href: MM.plates.ankle.href, w: 260, h: 1000, view: 'ankle', map: true },
    head:  { en: 'Head and neck (side)', cn: '头颈（侧）', href: MM.picturePlates['head-side'].href, w: 620, h: 700, view: null, map: false },
    back:  { en: 'Back', cn: '背部', href: MM.picturePlates.back.href, w: 733, h: 1156, view: null, map: false },
    hand:  { en: 'Hand (palm side)', cn: '手掌', href: MM.picturePlates.hand.href, w: 337, h: 1000, view: null, map: false },
    leg:   { en: 'Leg (front)', cn: '小腿（前）', href: MM.picturePlates.legs.href, w: 260, h: 1000, view: null, map: false }
  };
  var PLATE_ORDER = ['sole', 'top', 'side', 'ankle', 'head', 'back', 'hand', 'leg'];

  var S = { lang: 'en', plate: 'sole', person: 'Ying', verdict: 'like', hints: false, refs: true, videos: false, tab: 'map', open: null };
  var traced = window.MM_TRACED378 ? window.MM_TRACED378.paths : null;
  var traced444 = window.MM_TRACED444 ? window.MM_TRACED444.paths : null;
  var hit = null;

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
  function readJSON(key, fb) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fb : v; } catch (e) { report('read ' + key + ': ' + e.message); return fb; } }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { report('write ' + key + ': ' + e.message); } }
  function report(msg) { var l = $('errorList'); if (!l) return; var li = el('li', null, msg); l.appendChild(li); $('errors').hidden = false; }

  function loadSettings() {
    var s = readJSON(SET_KEY, {}) || {};
    ['lang', 'plate', 'person', 'verdict'].forEach(function (k) { if (s[k]) S[k] = s[k]; });
    ['hints', 'refs', 'videos'].forEach(function (k) { if (s[k] != null) S[k] = !!s[k]; });
  }
  function saveSettings() { writeJSON(SET_KEY, { lang: S.lang, plate: S.plate, person: S.person, verdict: S.verdict, hints: S.hints, refs: S.refs, videos: S.videos }); }
  function dots() { var v = readJSON(DOTS_KEY, []); return Array.isArray(v) ? v : []; }
  function ln(obj) { return S.lang === 'cn' && obj.cn ? obj.cn : obj.en; }

  /* Naming: 1) a traced muscle under the spot, 2) the nearest pressure point, 3) the plate's name. */
  function inside(d, vbW, vbH, x, y) {
    var s = svgEl('svg', { viewBox: '0 0 ' + vbW + ' ' + vbH, width: 0, height: 0, style: 'position:absolute' });
    var p = svgEl('path', { d: d, 'fill-rule': 'evenodd' });
    s.appendChild(p); document.body.appendChild(s);
    var ok = false;
    try { ok = p.isPointInFill(new DOMPoint(x, y)); } catch (e) { ok = false; }
    document.body.removeChild(s);
    return ok;
  }
  function nameAt(key, x, y) {
    var P = PLATES[key];
    if (key === 'head' && traced) {
      var keys = Object.keys(traced).filter(function (k) { return k.charAt(0) !== '_' && traced[k]; });
      for (var i = 0; i < keys.length; i++) if (inside(traced[keys[i]], 620, 700, x, y)) return { name: keys[i].replace(/_/g, ' '), kind: 'muscle' };
    }
    if (key === 'sole' && traced444) {
      var a = inverse(MM.plates.sole, x, y);
      if (inside(traced444['Plantar muscles (traced together)'], 200, 420, a[0], a[1])) return { name: 'Plantar muscles (traced together)', kind: 'muscle' };
    }
    if (P.map) {
      var best = null, bd = 1e9, ms = MM.markers[S.lang === 'cn' ? 'cn' : 'en'][P.view] || {};
      Object.keys(ms).forEach(function (id) {
        var c = MM.plateMap(P.view, ms[id].x, ms[id].y);
        var d = Math.hypot(c[0] - x, c[1] - y);
        if (d < bd) { bd = d; best = { id: id, label: ms[id].en || id }; }
      });
      if (best && bd < 26 * MM.plateScale(P.view)) return { name: best.label, kind: 'point' };
    }
    return { name: ln(P), kind: 'area' };
  }
  function inverse(p, X, Y) {
    // plate pixels back to drawing coordinates (inverse of MM.plateMap for an affine map a,b,c,d,e,f)
    var det = p.a * p.e - p.b * p.d;
    var u = X - p.c, v = Y - p.f;
    return [(p.e * u - p.b * v) / det, (-p.d * u + p.a * v) / det];
  }

  /* Plate and dots */
  function drawPlate() {
    var P = PLATES[S.plate];
    var svg = $('plateSvg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + P.w + ' ' + P.h);
    svg.appendChild(svgEl('image', { href: P.href, x: 0, y: 0, width: P.w, height: P.h, preserveAspectRatio: 'none' }));
    var r = Math.max(8, P.w / 36);
    if (S.hints && P.map) {
      var ms = MM.markers[S.lang === 'cn' ? 'cn' : 'en'][P.view] || {};
      Object.keys(ms).forEach(function (id) {
        var c = MM.plateMap(P.view, ms[id].x, ms[id].y);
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
      g.addEventListener('click', function (e) { e.stopPropagation(); showDot(i); });
      svg.appendChild(g);
    });
  }
  function toPlate(evt) {
    var svg = $('plateSvg');
    var pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }
  function onPlateTap(evt) {
    var p = toPlate(evt);
    var n = nameAt(S.plate, p.x, p.y);
    var list = dots();
    list.push({ id: 'd-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(),
      person: S.person, verdict: S.verdict, plate: S.plate, x: Math.round(p.x), y: Math.round(p.y), name: n.name, kind: n.kind });
    writeJSON(DOTS_KEY, list);
    S.open = list.length - 1;
    renderAll();
  }
  function showDot(i) { S.open = i; renderAll(); }

  function renderDotCard() {
    var box = $('dotCard');
    box.textContent = '';
    var d = dots()[S.open];
    if (!d) { box.appendChild(el('p', { 'class': 'note' }, S.lang === 'cn' ? '点图上的位置，记下谁喜欢或不喜欢。' : 'Tap the plate to mark a spot. Choose who and like or dislike first.')); return; }
    box.appendChild(el('strong', null, d.name + '  ·  ' + (d.verdict === 'like' ? '♥ ' : '✕ ') + d.person));
    box.appendChild(el('p', { 'class': 'note' }, (PLATES[d.plate] ? ln(PLATES[d.plate]) : d.plate) + ' · ' + d.at.slice(0, 10) + (d.kind === 'area' ? ' · (named by plate area)' : '')));
    if (S.refs || S.videos) {
      var L = window.MM_REFS.links(d.name);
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
      var b = el('button', { type: 'button', 'class': 'chip', 'aria-pressed': String(S.plate === k) }, ln(PLATES[k]));
      b.addEventListener('click', function () { S.plate = k; S.open = null; saveSettings(); renderAll(); });
      box.appendChild(b);
    });
  }
  function renderSegs() {
    document.querySelectorAll('.seg[data-key]').forEach(function (seg) {
      var key = seg.getAttribute('data-key');
      seg.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(String(S[key]) === b.getAttribute('data-v')));
      });
    });
  }
  function renderSummary() {
    var box = $('summary'); box.textContent = '';
    var all = dots();
    PEOPLE.forEach(function (person) {
      var card = el('article', { 'class': 'card' }, null);
      card.appendChild(el('h2', null, person));
      ['like', 'dislike'].forEach(function (v) {
        var counts = {};
        all.forEach(function (d) { if (d.person === person && d.verdict === v) counts[d.name] = (counts[d.name] || 0) + 1; });
        var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        card.appendChild(el('p', { 'class': 'note' }, (v === 'like' ? '♥ Likes' : '✕ Dislikes') + ':'));
        if (!names.length) card.appendChild(el('p', { 'class': 'note' }, '—'));
        names.forEach(function (n) {
          var row = el('p', { 'class': 'note' }, n + ' (' + counts[n] + ') ');
          if (S.refs) { var L = window.MM_REFS.links(n); row.appendChild(el('a', { href: L.wiki, target: '_blank', rel: 'noopener' }, 'ref')); row.appendChild(document.createTextNode(' ')); }
          if (S.videos) { var L2 = window.MM_REFS.links(n); row.appendChild(el('a', { href: L2.video, target: '_blank', rel: 'noopener' }, 'video')); }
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
      seg.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () { S[key] = b.getAttribute('data-v'); saveSettings(); renderAll(); });
      });
    });
    $('hintsToggle').addEventListener('change', function (e) { S.hints = e.target.checked; saveSettings(); renderAll(); });
    $('refsToggle').addEventListener('change', function (e) { S.refs = e.target.checked; saveSettings(); renderAll(); });
    $('videosToggle').addEventListener('change', function (e) { S.videos = e.target.checked; saveSettings(); renderAll(); });
    $('gearBtn').addEventListener('click', function () { var d = $('drawer'); d.hidden = !d.hidden; });
    $('drawerClose').addEventListener('click', function () { $('drawer').hidden = true; });
    $('clearDots').addEventListener('click', function () { if (confirm('Remove all dots on this device?')) { writeJSON(DOTS_KEY, []); S.open = null; renderAll(); } });
    window.addEventListener('error', function (e) { report(e.message || 'error'); });
  }

  function init() { loadSettings(); wire(); renderAll(); }
  try { init(); } catch (e) { report('init: ' + e.message); }
})();
