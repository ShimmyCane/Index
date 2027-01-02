/* Copied from ShimmyCane/Mind-Palace js/mindedit.js (0.8.0), the same owner's repo, on 2027-01-02. */
/* Mind Palace: the mind map drawn as a map, the way mind map apps do: the middle topic on the left, branches to the
   right. With edit on: drag a topic onto another to move it there, or tap it and use the buttons. It changes only the
   map object it is given (a draft); the palace changes only through "Add to my palace" (js/mindview.js). */
(function () {
  'use strict';
  var MP = window.MP;
  var H = 64, ROW = 72;   // changed here: taller, for sentences
  var COLORS = ['#ffcf4a', '#8fd6bd', '#d9c8f5', '#ff9e8a', '#a9d3f0', '#c9e58c', '#ffc2d9', '#f5d3a1'];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function find(t, id, parent) {
    if (t.id === id) return { t: t, parent: parent || null };
    for (var i = 0; i < t.children.length; i++) { var f = find(t.children[i], id, t); if (f) return f; }
    return null;
  }
  /* The first look: branches open down to their rooms, leaves folded away. */
  function foldDeep(t, depth) { if (t.closed === undefined) t.closed = depth >= 2 && t.children.length > 0; t.children.forEach(function (c) { foldDeep(c, depth + 1); }); }

  /* view(host, sheet, { edit, changed(), actions(topic, depth) }) */
  function view(host, sheet, opt) {
    var narrow = window.innerWidth < 600, GAP = narrow ? 18 : 36, WIDE = narrow ? 126 : 190;     // three columns on a phone
    var root = sheet.root, picked = null, moving = false, undo = [], scroll = [0, 0];
    foldDeep(root, 0);

    function change(fn) {
      var before = JSON.stringify(root);
      if (fn() === false) return;
      undo.push(before); if (undo.length > 50) undo.shift();
      opt.changed(); draw();
    }
    /* Put topic `id` under `toId`. Never under itself. */
    function move(id, toId) {
      var a = find(root, id), b = find(root, toId);
      if (!a || !b || !a.parent || id === toId || a.parent === b.t || find(a.t, toId)) return false;
      a.parent.children.splice(a.parent.children.indexOf(a.t), 1);
      b.t.children.push(a.t); b.t.closed = false;
    }
    function shift(step) {
      change(function () {
        var f = find(root, picked), list = f.parent && f.parent.children; if (!list) return false;
        var i = list.indexOf(f.t), j = i + step; if (j < 0 || j >= list.length) return false;
        list.splice(i, 1); list.splice(j, 0, f.t);
      });
    }
    function tool(label, fn, cls) { var b = el('button', 'btn small ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; }

    function bar(depth, t) {
      var box = el('div', 'mmEdit');
      if (!t) {
        box.appendChild(el('p', 'info', opt.edit ? 'Drag a topic onto another to move it there, or tap it to change it.' : 'Tap a topic to open or close its branch.'));
      } else {
        var row = el('div', 'rowBtns');
        if (opt.edit) {
          var name = el('input'); name.value = t.title; name.setAttribute('aria-label', 'Name of the topic');
          name.addEventListener('change', function () { change(function () { var v = name.value.trim(); if (!v || v === t.title) return false; t.title = v; }); });
          box.appendChild(name);
          if (depth) {
            row.appendChild(tool(moving ? 'Now tap where…' : '↪ Move', function () { moving = !moving; draw(); }, moving ? 'sun' : ''));
            row.appendChild(tool('▲', function () { shift(-1); }));
            row.appendChild(tool('▼', function () { shift(1); }));
          }
          row.appendChild(tool('＋ Topic', function () {
            change(function () { var n = { id: MP.Model.uid('topic'), title: 'New topic', href: '', children: [] }; t.children.push(n); t.closed = false; picked = n.id; });
          }));
          if (depth) row.appendChild(tool('🗑 Remove', function () { change(function () { var f = find(root, t.id); f.parent.children.splice(f.parent.children.indexOf(t), 1); picked = null; }); }));
        } else box.appendChild(el('strong', '', t.title));
        if (t.href) { var a = el('a', 'btn small', 'Open ↗'); a.href = t.href; a.target = '_blank'; a.rel = 'noopener'; row.appendChild(a); }
        (opt.actions ? opt.actions(t, depth) : []).forEach(function (x) { row.appendChild(tool(x[0], x[1], 'mint')); });
        box.appendChild(row);
      }
      if (undo.length) box.appendChild(tool('↶ Undo', function () { root = JSON.parse(undo.pop()); sheet.root = root; picked = null; moving = false; opt.changed(); draw(); }));
      return box;
    }

    function tap(t) {
      if (moving && picked && picked !== t.id) { moving = false; change(function () { return move(picked, t.id); }); draw(); return; }
      if (picked === t.id || !opt.edit) { if (t.children.length) t.closed = !t.closed; }
      picked = t.id; moving = false; draw();
    }
    /* Drag: the topic follows the finger; dropped on another topic it goes under it. */
    function drag(node, t) {
      var from = null, ghost = null, over = null;
      function target(e) {
        var hit = document.elementFromPoint(e.clientX, e.clientY);
        hit = hit && hit.closest('.mmNode');
        return hit && hit !== node && host.contains(hit) ? hit : null;
      }
      function stop() { if (ghost) ghost.remove(); if (over) over.classList.remove('drop'); ghost = over = from = null; }
      node.addEventListener('pointerdown', function (e) { from = [e.clientX, e.clientY]; node.setPointerCapture(e.pointerId); });
      node.addEventListener('pointermove', function (e) {
        if (!from || !opt.edit) return;
        if (!ghost) {
          if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 12) return;
          ghost = node.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost);
        }
        ghost.style.left = (e.clientX - 40) + 'px'; ghost.style.top = (e.clientY - 46) + 'px';
        var next = target(e);
        if (next !== over) { if (over) over.classList.remove('drop'); over = next; if (over) over.classList.add('drop'); }
        var pane = node.closest('.mmPane'), r = pane.getBoundingClientRect();      // near an edge: scroll the map along
        if (e.clientY > r.bottom - 40) pane.scrollTop += 12; else if (e.clientY < r.top + 40) pane.scrollTop -= 12;
        if (e.clientX > r.right - 40) pane.scrollLeft += 12; else if (e.clientX < r.left + 40) pane.scrollLeft -= 12;
      });
      node.addEventListener('pointerup', function (e) {
        if (!from) return;
        if (!ghost) { stop(); tap(t); return; }
        var to = target(e); stop();
        if (to) change(function () { return move(t.id, to.dataset.id); });
      });
      node.addEventListener('pointercancel', stop);
      node.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(t); } });
    }

    function draw() {
      var old = host.querySelector('.mmPane'); if (old) scroll = [old.scrollLeft, old.scrollTop];
      host.textContent = '';
      var placed = [], y = 0, depthOfPicked = 0, sel = null;
      (function place(t, depth, color) {
        var item = { t: t, depth: depth, color: color, x: depth * (WIDE + GAP), y: 0, kids: [] };
        placed.push(item);
        if (t.id === picked) { sel = t; depthOfPicked = depth; }
        if (t.closed || !t.children.length) { item.y = y; y += ROW; return item; }
        item.kids = t.children.map(function (c, i) { return place(c, depth + 1, depth ? color : COLORS[i % COLORS.length]); });
        item.y = (item.kids[0].y + item.kids[item.kids.length - 1].y) / 2;
        return item;
      })(root, 0, '#fffdf7');
      var pane = el('div', 'mmPane'), canvas = el('div', 'mmCanvas');
      var wide = Math.max.apply(null, placed.map(function (p) { return p.x; })) + WIDE + 20, high = y + 10;
      canvas.style.width = wide + 'px'; canvas.style.height = high + 'px';
      var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', wide); svg.setAttribute('height', high);
      placed.forEach(function (p) {
        p.kids.forEach(function (k) {
          var line = document.createElementNS(NS, 'path'), x1 = p.x + WIDE, y1 = p.y + H / 2, x2 = k.x, y2 = k.y + H / 2, mid = (x1 + x2) / 2;
          line.setAttribute('d', 'M' + x1 + ' ' + y1 + 'C' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2);
          line.setAttribute('stroke', k.color); svg.appendChild(line);
        });
      });
      canvas.appendChild(svg);
      placed.forEach(function (p) {
        var n = el('div', 'mmNode' + (p.t.id === picked ? ' on' : '') + (opt.edit ? ' edit' : ''));
        n.dataset.id = p.t.id; n.tabIndex = 0; n.setAttribute('role', 'button');
        n.style.left = p.x + 'px'; n.style.top = p.y + 'px'; n.style.width = WIDE + 'px'; n.style.height = H + 'px'; n.style.background = p.color;
        n.title = p.t.title;
        n.appendChild(el('span', 'mmText', p.t.title || '(no name)'));
        if (p.t.closed && p.t.children.length) n.appendChild(el('span', 'mmCount', '▸ ' + p.t.children.length));
        drag(n, p.t); canvas.appendChild(n);
      });
      pane.appendChild(canvas);
      host.appendChild(bar(depthOfPicked, sel)); host.appendChild(pane);
      pane.scrollLeft = scroll[0]; pane.scrollTop = scroll[1];
    }
    draw();
    return { openAll: function (open) { (function walk(t, d) { t.closed = !open && d > 0 && t.children.length > 0; t.children.forEach(function (c) { walk(c, d + 1); }); })(root, 0); draw(); } };
  }

  MP.MindEdit = { view: view };
})();
