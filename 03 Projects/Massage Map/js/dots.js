/* Massage Map. A dot sits on each known spot of a plate (pressure point, area, or traced muscle).
   Tap a dot: its name, reference and video links, a choice (dislike, like, favourite) for the person
   selected, and notes. Names come from the database (mm_parts), so nothing is named in the code.
   Choices and notes stay on this device until family sign-in is built. */
(function () {
  'use strict';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var RATINGS_KEY = 'mm2.ratings', SET_KEY = 'mm2.settings', PARTS_KEY = 'mm2.parts', TECH_KEY = 'mm2.techniques';
  var PEOPLE = ['Ying', 'Jimmy'];
  var PLATE_ORDER = ['sole', 'top', 'side', 'ankle', 'head', 'back', 'hand', 'leg'];
  var SYMBOL = { favourite: '★', like: '♥', dislike: '✕' };
  var FILL = { favourite: '#f2c94c', like: '#7fd0a8', dislike: '#f08a7a' };

  var S = { lang: 'en', plate: 'sole', person: 'Ying', refs: true, videos: true, tab: 'map', part: null };
  var parts = {}, techniques = [], namesSource = 'not loaded yet', techSource = 'not loaded yet';
  var ADJ_KEY = 'mm2.adjust';
  var adjust = {};   /* per spot: { dx, dy } in plate units, { s } scale of the dot. This device only. */
  var baseline = { spots: {} };   /* the reviewed positions (js/positions.js, from data/positions.json) */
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
    ['lang', 'plate', 'person'].forEach(function (k) { if (s[k]) S[k] = s[k]; });
    ['refs', 'videos'].forEach(function (k) { if (s[k] != null) S[k] = !!s[k]; });
    if (PEOPLE.indexOf(S.person) < 0) S.person = 'Ying';
  }
  function saveSettings() { writeJSON(SET_KEY, { lang: S.lang, plate: S.plate, person: S.person, refs: S.refs, videos: S.videos }); }

  /* Choices and notes, per person per spot */
  function rating(person, part) { return window.MM_FAMILY.choiceOf(person, part); }
  function setRating(person, part, patch) { return window.MM_FAMILY.saveChoice(person, part, patch).then(renderAll); }

  /* Names and techniques: the database, or this device's copy of it */
  function setParts(rows, source) { parts = {}; rows.forEach(function (r) { parts[r.id] = r; }); namesSource = source; }
  function nameOf(id) { var p = parts[id]; if (!p) return id; return S.lang === 'cn' && p.name_cn ? p.name_cn : p.name_en; }
  function plateName(plate) { return parts[plate] ? nameOf(plate) : plate; }
  function fetchTable(table, select) {
    return fetch(window.MM_CONFIG.url + '/rest/v1/' + table + '?select=' + select + '&order=sort.asc', {
      headers: { apikey: window.MM_CONFIG.key, Accept: 'application/json' }
    }).then(function (r) { if (!r.ok) throw new Error(table + ' HTTP ' + r.status); return r.json(); });
  }
  function loadData() {
    var cachedParts = readJSON(PARTS_KEY, null), cachedTech = readJSON(TECH_KEY, null);
    if (cachedParts && Array.isArray(cachedParts.rows)) setParts(cachedParts.rows, 'this device’s copy');
    if (cachedTech && Array.isArray(cachedTech.rows)) { techniques = cachedTech.rows; techSource = 'this device’s copy'; }
    return Promise.all([
      fetchTable('mm_parts', 'id,plate,kind,name_en,name_cn,video_query').then(function (rows) {
        setParts(rows, 'the database'); writeJSON(PARTS_KEY, { rows: rows, at: new Date().toISOString() });
      }).catch(function (e) { report('names: ' + e.message); namesSource = cachedParts ? 'this device’s copy (database unreachable)' : 'not loaded (database unreachable)'; }),
      fetchTable('mm_techniques', 'id,tradition,name_en,name_cn,summary_en,summary_cn,video_query').then(function (rows) {
        techniques = rows; techSource = 'the database'; writeJSON(TECH_KEY, { rows: rows, at: new Date().toISOString() });
      }).catch(function (e) { report('techniques: ' + e.message); if (!cachedTech) techSource = 'not loaded (database unreachable)'; })
    ]).then(renderAll);
  }

  /* Spots: where each dot goes, in plate pixels. Positions are geometry; names come from the database. */
  function loopsOf(d) {
    var loops = [], cur = null, re = /([MLZ])\s*(-?[0-9.]+)?,?(-?[0-9.]+)?/g, m;
    while ((m = re.exec(d))) {
      if (m[1] === 'M') { cur = []; loops.push(cur); cur.push([parseFloat(m[2]), parseFloat(m[3])]); }
      else if (m[1] === 'L' && cur) cur.push([parseFloat(m[2]), parseFloat(m[3])]);
    }
    return loops;
  }
  function inside(d, x, y) {
    var c = 0;
    loopsOf(d).forEach(function (pts) {
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c++;
      }
    });
    return c % 2 === 1;
  }
  function interiorPoint(d) {
    var pts = [], minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    loopsOf(d).forEach(function (l) { l.forEach(function (p) { pts.push(p); minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }); });
    if (!pts.length) return [0, 0];
    var cx = pts.reduce(function (s, p) { return s + p[0]; }, 0) / pts.length;
    var cy = pts.reduce(function (s, p) { return s + p[1]; }, 0) / pts.length;
    if (inside(d, cx, cy)) return [cx, cy];
    var best = null, bd = 1e9;
    for (var y = miny; y <= maxy; y += 3) for (var x = minx; x <= maxx; x += 3) {
      if (!inside(d, x, y)) continue;
      var dd = Math.hypot(x - cx, y - cy);
      if (dd < bd) { bd = dd; best = [x, y]; }
    }
    return best || [cx, cy];
  }
  function spotsOf(plate) {
    var out = [];
    if (MM.plates[plate]) {
      Object.keys(MM.points).forEach(function (id) {
        if (id.split('.')[0] !== plate) return;
        var c = MM.plateMap(plate, MM.points[id][0], MM.points[id][1]);
        out.push({ id: id, x: c[0], y: c[1] });
      });
    }
    if (MM.pointsPx && MM.pointsPx[plate]) Object.keys(MM.pointsPx[plate]).forEach(function (id) {
      out.push({ id: id, x: MM.pointsPx[plate][id][0], y: MM.pointsPx[plate][id][1] });
    });
    if (plate === 'head' && traced) Object.keys(traced).forEach(function (k) {
      if (k.charAt(0) === '_' || !traced[k]) return;
      var p = interiorPoint(traced[k]); out.push({ id: 'head.' + k, x: p[0], y: p[1] });
    });
    if (plate === 'sole' && traced444) {
      var a = interiorPoint(traced444['Plantar muscles (traced together)']);
      var c = MM.plateMap('sole', a[0], a[1]);
      out.push({ id: 'sole.plantar_muscles', x: c[0], y: c[1] });
    }
    out.forEach(function (s) { var a = adjOf(s.id); s.x += a.dx; s.y += a.dy; s.s = a.s; });
    return out;
  }
  /* Priority: the family database (this person), then this device, then the reviewed baseline. Each value is checked. */
  function adjOf(id) {
    var shared = window.MM_FAMILY && window.MM_FAMILY.adjustOf ? window.MM_FAMILY.adjustOf(S.person, id) : null;
    var a = MM.cleanAdjust(shared) || MM.cleanAdjust(adjust[id]) || MM.cleanAdjust(baseline.spots[id]) || {};
    return { dx: a.dx || 0, dy: a.dy || 0, s: a.s || 1 };
  }
  /* Keep only the entries of a stored map that pass the checks. */
  function cleanLocal(m) {
    var out = {};
    if (!m || typeof m !== 'object' || Array.isArray(m)) return out;
    Object.keys(m).forEach(function (id) {
      var c = MM.validSpotId(id) ? MM.cleanAdjust(m[id]) : null;
      if (c) out[id] = c;
    });
    return out;
  }
  function showPosMsg(text) { $('posMsg').textContent = text; }
  /* Export: the positions on screen for the selected person, as a JSON file for review. */
  function exportPositions() {
    var spots = {};
    Object.keys(parts).forEach(function (id) {
      var a = adjOf(id);
      if (a.dx || a.dy || a.s !== 1) spots[id] = { dx: a.dx, dy: a.dy, s: a.s };
    });
    var body = JSON.stringify({ version: 1, person: S.person, updated: new Date().toISOString().slice(0, 10), spots: spots }, null, 2);
    var url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    var a = el('a', { href: url, download: 'positions.json' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showPosMsg((S.lang === 'cn' ? '已导出 ' : 'Exported ') + Object.keys(spots).length + (S.lang === 'cn' ? ' 个位置。' : ' positions.'));
  }
  /* Import: every value is checked against the same rules and the names; refused entries are listed, not applied. */
  function importPositions(file) {
    if (!file) return;
    if (!Object.keys(parts).length) { showPosMsg(S.lang === 'cn' ? '名称未加载，无法导入。' : 'Names are not loaded, so positions cannot be checked. Import later.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var obj = null;
      try { obj = JSON.parse(reader.result); } catch (e) { showPosMsg(S.lang === 'cn' ? '不是有效的 JSON 文件。' : 'Not a valid JSON file.'); return; }
      var res = MM.cleanPositionFile(obj, parts);
      var ids = Object.keys(res.spots);
      ids.forEach(function (id) { adjust[id] = res.spots[id]; });
      writeJSON(ADJ_KEY, adjust);
      Promise.all(ids.map(function (id) { return window.MM_FAMILY.saveAdjust(S.person, id, res.spots[id]); })).then(function () {
        var bad = res.refused.slice(0, 5).join('; ');
        showPosMsg((S.lang === 'cn' ? '已导入 ' : 'Applied ') + ids.length + (S.lang === 'cn' ? ' 个；拒绝 ' : '; refused ') + res.refused.length + (bad ? ': ' + bad : '.'));
        renderAll();
      });
    };
    reader.readAsText(file);
  }
  function geometry(plate) { return MM.plates[plate] || MM.pictures[plate]; }

  /* Plate and dots */
  function drawPlate() {
    var svg = $('plateSvg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var geo = geometry(S.plate);
    if (!geo) return;
    svg.setAttribute('viewBox', '0 0 ' + geo.w + ' ' + geo.h);
    svg.appendChild(svgEl('image', { href: geo.href, x: 0, y: 0, width: geo.w, height: geo.h, preserveAspectRatio: 'none' }));
    var r = Math.max(10, geo.w / 28);
    spotsOf(S.plate).forEach(function (s) {
      var v = rating(S.person, s.id).verdict;
      var g = svgEl('g', { 'data-part': s.id, style: 'cursor:pointer' });
      var rr = r * s.s;
      g.appendChild(svgEl('circle', { cx: s.x, cy: s.y, r: rr, fill: FILL[v] || '#ffffff', stroke: '#2f2a3a', 'stroke-width': rr * 0.2 }));
      var t = svgEl('text', { x: s.x, y: s.y + rr * 0.38, 'text-anchor': 'middle', 'font-size': rr * 1.05, 'font-weight': 700, fill: '#2f2a3a' });
      t.textContent = SYMBOL[v] || '•';
      g.appendChild(t);
      g.addEventListener('click', function (e) { e.stopPropagation(); S.part = s.id; renderAll(); });
      svg.appendChild(g);
    });
    // Landscape plates get the panel beside them; portrait plates get it below.
    $('stage').className = 'stage';
  }

  function renderPanel() {
    var panel = $('partPanel');
    var has = !!S.part;
    $('partBody').hidden = !has;
    $('partHint').hidden = has;
    if (!has) return;
    var p = parts[S.part] || {};
    var rt = rating(S.person, S.part);
    $('partTitle').textContent = nameOf(S.part);
    $('partKind').textContent = (p.kind || '') + ' · ' + plateName(S.part.split('.')[0]);
    var links = $('partLinks'); links.textContent = '';
    var q = encodeURIComponent(nameOf(S.part));
    var vq = encodeURIComponent(p.video_query || nameOf(S.part));
    links.appendChild(el('a', { href: 'https://en.wikipedia.org/w/index.php?search=' + q + '+anatomy', target: '_blank', rel: 'noopener' }, S.lang === 'cn' ? '参考资料' : 'Reference'));
    links.appendChild(document.createTextNode('  '));
    links.appendChild(el('a', { href: 'https://commons.wikimedia.org/wiki/Category:Gray%27s_Anatomy', target: '_blank', rel: 'noopener' }, "Gray's plates"));
    links.appendChild(document.createTextNode('  '));
    links.appendChild(el('a', { href: 'https://www.youtube.com/results?search_query=' + vq, target: '_blank', rel: 'noopener' }, S.lang === 'cn' ? '视频' : 'Videos'));
    document.querySelectorAll('#partVerdict button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(rt.verdict === b.getAttribute('data-v')));
    });
    $('partNotes').value = rt.notes || '';
    var a = adjOf(S.part), moved = a.dx || a.dy || a.s !== 1;
    $('adjTitle').textContent = S.lang === 'cn' ? '位置与大小（只在这台设备上）' : 'Position and size (this device only)';
    $('adjReset').textContent = S.lang === 'cn' ? '还原' : 'Reset';
    $('adjReset').disabled = !moved;
    $('adjNote').textContent = S.lang === 'cn'
      ? '按箭头微调位置，+ / − 改变圆点大小。'
      : 'Nudge with the arrows to match what you see on the plate; + and − change the dot size.';
    $('partWho').textContent = (S.lang === 'cn' ? '当前：' : 'For: ') + S.person;
    $('partPanelNote').textContent = S.lang === 'cn' ? '选择与笔记只保存在这台设备上，直到家庭登录完成。' : 'Choices and notes stay on this device until family sign-in is built.';
  }

  function renderTechniques() {
    var box = $('techList'); box.textContent = '';
    if (!techniques.length) { box.appendChild(el('p', { 'class': 'note' }, S.lang === 'cn' ? '技法尚未加载。' : 'Techniques not loaded yet.')); return; }
    var lastTradition = null, card = null;
    techniques.forEach(function (t) {
      if (t.tradition !== lastTradition) { lastTradition = t.tradition; box.appendChild(el('h2', { 'class': 'sectionHead' }, t.tradition)); }
      card = el('article', { 'class': 'card' });
      card.appendChild(el('h2', null, S.lang === 'cn' && t.name_cn ? t.name_cn : t.name_en));
      card.appendChild(el('p', null, S.lang === 'cn' && t.summary_cn ? t.summary_cn : t.summary_en));
      var q = encodeURIComponent(t.video_query || t.name_en);
      var p = el('p', { 'class': 'note' });
      p.appendChild(el('a', { href: 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(t.name_en) + '+massage', target: '_blank', rel: 'noopener' }, S.lang === 'cn' ? '参考资料' : 'Reference'));
      p.appendChild(document.createTextNode('  '));
      p.appendChild(el('a', { href: 'https://www.youtube.com/results?search_query=' + q, target: '_blank', rel: 'noopener' }, S.lang === 'cn' ? '视频' : 'Videos'));
      card.appendChild(p);
      box.appendChild(card);
    });
  }

  function renderSummary() {
    var box = $('summary'); box.textContent = '';
    var all = window.MM_FAMILY.choicesAll();
    PEOPLE.forEach(function (person) {
      var card = el('article', { 'class': 'card' });
      card.appendChild(el('h2', null, person));
      var mine = all[person] || {};
      [['favourite', S.lang === 'cn' ? '★ 最喜欢' : '★ Favourite'], ['like', S.lang === 'cn' ? '♥ 喜欢' : '♥ Likes'], ['dislike', S.lang === 'cn' ? '✕ 不喜欢' : '✕ Dislikes']].forEach(function (pair) {
        card.appendChild(el('p', { 'class': 'note' }, pair[1] + ':'));
        var names = Object.keys(mine).filter(function (id) { return mine[id].verdict === pair[0]; });
        if (!names.length) card.appendChild(el('p', { 'class': 'note' }, '—'));
        names.forEach(function (id) {
          var row = el('p', { 'class': 'note' });
          row.appendChild(el('a', { href: '#', 'data-part': id }, nameOf(id)));
          row.addEventListener('click', function (e) { e.preventDefault(); S.part = id; S.tab = 'map'; S.plate = id.split('.')[0]; saveSettings(); renderAll(); });
          if (mine[id].notes) row.appendChild(el('span', { 'class': 'note' }, ' — ' + mine[id].notes.slice(0, 60)));
          card.appendChild(row);
        });
      });
      box.appendChild(card);
    });
  }

  function renderPlateChips() {
    var box = $('plateChips'); box.textContent = '';
    PLATE_ORDER.forEach(function (k) {
      var b = el('button', { type: 'button', 'class': 'chip', 'aria-pressed': String(S.plate === k) }, plateName(k));
      b.addEventListener('click', function () { S.plate = k; S.part = null; saveSettings(); renderAll(); });
      box.appendChild(b);
    });
  }
  function renderSegs() {
    document.querySelectorAll('.seg[data-key]').forEach(function (seg) {
      var key = seg.getAttribute('data-key');
      seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(String(S[key]) === b.getAttribute('data-v'))); });
    });
  }
  function renderLabels() {
    document.documentElement.lang = S.lang === 'cn' ? 'zh' : 'en';
    $('tabMap').textContent = S.lang === 'cn' ? '身体图' : 'Body map';
    $('tabSum').textContent = S.lang === 'cn' ? '谁喜欢什么' : 'Who likes what';
    $('tabTech').textContent = S.lang === 'cn' ? '基础手法' : 'Techniques';
    document.querySelectorAll('.tab').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === S.tab)); });
    $('pageMap').hidden = S.tab !== 'map'; $('pageSum').hidden = S.tab !== 'sum'; $('pageTech').hidden = S.tab !== 'tech';
    $('namesStatus').textContent = (S.lang === 'cn' ? '名称来源：' : 'Names from: ') + namesSource + '. ' + (S.lang === 'cn' ? '手法来源：' : 'Techniques from: ') + techSource + '.';
    $('refsToggle').checked = !!S.refs; $('videosToggle').checked = !!S.videos;
  }
  function renderAll() {
    renderLabels(); renderPlateChips(); drawPlate(); renderPanel(); renderSegs(); renderTechniques(); renderSummary();
    if (window.MM_FAMILY) { renderFamily(); renderFeedback(); }
  }

  function wire() {
    $('plateSvg').addEventListener('click', function () { S.part = null; renderAll(); });
    document.querySelectorAll('.tab').forEach(function (b) { b.addEventListener('click', function () { S.tab = b.getAttribute('data-tab'); renderAll(); }); });
    document.querySelectorAll('.seg[data-key]').forEach(function (seg) {
      var key = seg.getAttribute('data-key');
      seg.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { S[key] = b.getAttribute('data-v'); saveSettings(); renderAll(); }); });
    });
    document.querySelectorAll('#partVerdict button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!S.part) return;
        var v = b.getAttribute('data-v');
        var cur = rating(S.person, S.part).verdict;
        setRating(S.person, S.part, { verdict: cur === v ? null : v });
        renderAll();
      });
    });
    $('partNotes').addEventListener('input', function (e) {
      if (S.part) setRating(S.person, S.part, { notes: e.target.value });
    });
    document.querySelectorAll('#adjBox [data-adj]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!S.part) return;
        var geo = geometry(S.plate) || { w: 200 };
        var step = geo.w / 100, k = b.getAttribute('data-adj');
        var a = adjOf(S.part);
        if (k === 'reset') { delete adjust[S.part]; }
        else {
          var n = { dx: a.dx, dy: a.dy, s: a.s };
          if (k === 'left') n.dx -= step;
          if (k === 'right') n.dx += step;
          if (k === 'up') n.dy -= step;
          if (k === 'down') n.dy += step;
          if (k === 'bigger') n.s = Math.min(3, Math.round((n.s + 0.15) * 100) / 100);
          if (k === 'smaller') n.s = Math.max(0.4, Math.round((n.s - 0.15) * 100) / 100);
          var c = MM.cleanAdjust(n);
          if (!c) return;
          adjust[S.part] = c;
        }
        writeJSON(ADJ_KEY, adjust);
        var fam = window.MM_FAMILY && window.MM_FAMILY.saveAdjust
          ? window.MM_FAMILY.saveAdjust(S.person, S.part, adjust[S.part] ? { dx: adjust[S.part].dx || 0, dy: adjust[S.part].dy || 0, s: adjust[S.part].s || 1 } : null)
          : Promise.resolve();
        fam.then(renderAll);
        renderAll();
      });
    });
    $('refsToggle').addEventListener('change', function (e) { S.refs = e.target.checked; saveSettings(); renderAll(); });
    $('videosToggle').addEventListener('change', function (e) { S.videos = e.target.checked; saveSettings(); renderAll(); });
    $('gearBtn').addEventListener('click', function () { var d = $('drawer'); d.hidden = !d.hidden; });
    $('drawerClose').addEventListener('click', function () { $('drawer').hidden = true; });
    $('exportPos').addEventListener('click', exportPositions);
    $('importPosBtn').addEventListener('click', function () { $('importPos').click(); });
    $('importPos').addEventListener('change', function (e) { importPositions(e.target.files[0]); e.target.value = ''; });
    $('clearRatings').addEventListener('click', function () { if (confirm('Clear all choices and notes on this device?')) { writeJSON(RATINGS_KEY, {}); renderAll(); } });
    window.addEventListener('error', function (e) { report(e.message || 'error'); });
  }

  function renderFamily() {
    var st = window.MM_FAMILY.status(), who = window.MM_FAMILY.person();
    var msg = st === 'member' ? (S.lang === 'cn' ? '已登录：' + who + '。选择与笔记已同步。' : 'Signed in as ' + who + '. Choices and notes sync to the family database.')
      : st === 'not-member' ? (S.lang === 'cn' ? '已登录，但这个账号还没有关联到人。' : 'Signed in, but this account is not linked to a person yet.')
      : st === 'error' ? (S.lang === 'cn' ? '无法连接家庭数据库：' : 'Could not reach the family database: ') + window.MM_FAMILY.error()
      : (S.lang === 'cn' ? '访客：选择与笔记只保存在这台设备上。' : 'Guest: choices and notes stay on this device.');
    $('famStatus').textContent = msg;
    $('famOut').disabled = st === 'guest';
  }
  function renderFeedback() {
    var box = $('fbList'); box.textContent = '';
    var list = window.MM_FAMILY.feedbackList().filter(function (n) { return $('fbFilter').value === 'all' || n.status === 'open'; });
    if (!list.length) { box.appendChild(el('li', null, '—')); return; }
    list.slice(0, 40).forEach(function (n) {
      box.appendChild(el('li', null, (n.person || '') + ' · ' + String(n.noted_at || '').slice(0, 10) + ' · ' + (n.page || '') + ' ' + (n.part || '') + ' — ' + n.text));
    });
  }
  function wireFamily() {
    $('famIn').addEventListener('click', function () {
      var email = $('famEmail').value.trim(), pass = $('famPass').value;
      if (!email || !pass) { report('Enter an email and a password.'); return; }
      window.MM_FAMILY.signIn(email, pass).then(function () { $('famPass').value = ''; renderAll(); })
        .catch(function () { renderAll(); });
    });
    $('famOut').addEventListener('click', function () { window.MM_FAMILY.signOut(); renderAll(); });
    $('famCheck').addEventListener('click', function () {
      window.MM_FAMILY.dbCheck().then(function (rows) {
        var box = $('famCheckList'); box.textContent = '';
        rows.forEach(function (r) { box.appendChild(el('li', null, (r.ok ? '✅ ' : '❌ ') + r.table + ' — ' + r.message)); });
      });
    });
    $('fbSave').addEventListener('click', function () {
      var text = $('fbText').value.trim();
      if (!text) return;
      var person = window.MM_FAMILY.person() || S.person;
      window.MM_FAMILY.addFeedback(person, text, S.tab, S.part || '', '0.2').then(function () { $('fbText').value = ''; renderAll(); });
    });
    $('fbFilter').addEventListener('change', renderFeedback);
  }

  function init() {
    window.MM_logError = report;
    adjust = cleanLocal(readJSON(ADJ_KEY, {}));
    baseline = MM.cleanPositionFile(window.MM_POSITIONS, null);
    loadSettings(); wire(); wireFamily(); renderAll();
    loadData();
    window.MM_FAMILY.init().then(renderAll);
  }
  try { init(); } catch (e) { report('init: ' + e.message); }
})();
