/* FP.gestures: swipe cards and drag-reorder lists. Plain ES5, pointer events.
   Both are enhancements only: the buttons in the app do the same actions. */
(function () {
  var FP = window.FP = window.FP || {};
  var COMMIT = 56;       // px of horizontal movement that commits a swipe
  var SLOP = 8;          // px before intent is decided
  var busyCount = 0;

  function closest(el, sel) {
    while (el && el.nodeType === 1) {
      if (el.matches && el.matches(sel)) { return el; }
      el = el.parentNode;
    }
    return null;
  }

  function ensureReveal(item) {
    if (!item || item.querySelector('.swipe-reveal')) { return; }
    var rv = document.createElement('div');
    rv.className = 'swipe-reveal';
    rv.setAttribute('aria-hidden', 'true');
    var a = document.createElement('span'); a.className = 'rv rv-right'; a.textContent = '\u22EF Options';
    var b = document.createElement('span'); b.className = 'rv rv-left'; b.textContent = '\u21C4 Hand over';
    rv.appendChild(a); rv.appendChild(b);
    item.insertBefore(rv, item.firstChild);
  }

  function attach(card, opts) {
    opts = opts || {};
    var item = card.parentNode;
    ensureReveal(item);
    card.style.touchAction = 'pan-y';
    var pid = null, sx = 0, sy = 0, dx = 0, mode = null;

    function x() {
      var a = Math.abs(dx), s = dx < 0 ? -1 : 1;
      var ok = dx < 0 ? !!opts.onLeft : !!opts.onRight;
      var v = a > 120 ? 120 + (a - 120) * 0.3 : a;
      return s * v * (ok ? 1 : 0.2);
    }
    function reset() {
      card.classList.remove('swiping');
      card.style.transform = '';
      if (item) { item.removeAttribute('data-dir'); item.classList.remove('committed'); }
    }
    function finish(commit) {
      var was = mode, d = dx;
      if (was === 'h') { busyCount = Math.max(0, busyCount - 1); }
      pid = null; mode = null;
      reset();
      if (was === 'h' && commit && Math.abs(d) >= COMMIT) {
        var fn = d < 0 ? opts.onLeft : opts.onRight;
        if (fn) { setTimeout(fn, 0); }
      } else if (was === null && commit && opts.onTap && Math.abs(d) < SLOP) {
        opts.onTap();
      }
    }

    card.addEventListener('pointerdown', function (e) {
      if (pid !== null) { return; }
      if (e.pointerType === 'mouse' && e.button !== 0) { return; }
      if (closest(e.target, 'button, a, input, select, textarea, [data-nogesture]')) { return; }
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; mode = null;
    });
    card.addEventListener('pointermove', function (e) {
      if (e.pointerId !== pid) { return; }
      dx = e.clientX - sx;
      var dy = e.clientY - sy;
      if (mode === null) {
        if (Math.abs(dx) > SLOP && Math.abs(dx) > Math.abs(dy)) {
          mode = 'h'; busyCount++;
          try { card.setPointerCapture(pid); } catch (err) { /* ignore */ }
          card.classList.add('swiping');
        } else if (Math.abs(dy) > SLOP) {
          mode = 'v';
        }
      }
      if (mode === 'h') {
        var v = x();
        card.style.transform = 'translateX(' + v + 'px)';
        if (item) {
          item.setAttribute('data-dir', v < 0 ? 'left' : 'right');
          item.style.setProperty('--dx', Math.abs(v) + 'px');
          var ok = dx < 0 ? opts.onLeft : opts.onRight;
          item.classList.toggle('committed', !!ok && Math.abs(dx) >= COMMIT);
        }
      }
    });
    card.addEventListener('pointerup', function (e) {
      if (e.pointerId !== pid) { return; }
      dx = e.clientX - sx;
      if (mode === 'v') { pid = null; mode = null; return; }
      finish(true);
    });
    function cancel(e) {
      if (e.pointerId !== pid) { return; }
      if (mode === 'v') { pid = null; mode = null; return; }
      finish(false);
    }
    card.addEventListener('pointercancel', cancel);
    card.addEventListener('lostpointercapture', function (e) { if (e.target === card && mode === 'h') { cancel(e); } }); // a child losing its implicit touch capture bubbles here: ignore it
  }

  function scrollerOf(el) {
    var p = el.parentNode;
    while (p && p !== document.body && p.nodeType === 1) {
      var oy = window.getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) { return p; }
      p = p.parentNode;
    }
    return null; // window
  }

  function sortable(container, opts) {
    opts = opts || {};
    var sel = opts.handleSelector || '.handle';
    var d = null;

    function pos() { return d.scroller ? d.scroller.scrollTop : (window.pageYOffset || 0); }

    function update() {
      var dy = d.lastY - d.startY + (pos() - d.startScroll);
      d.el.style.transform = 'translateY(' + dy + 'px)';
      var center = d.tops[d.idx] + d.hs[d.idx] / 2 + dy, n = 0, j;
      for (j = 0; j < d.items.length; j++) {
        if (j !== d.idx && d.tops[j] + d.hs[j] / 2 < center) { n++; }
      }
      d.newIdx = n;
      var shift = d.hs[d.idx] + d.gap;
      for (j = 0; j < d.items.length; j++) {
        if (j === d.idx) { continue; }
        var t = 0;
        if (d.newIdx > d.idx && j > d.idx && j <= d.newIdx) { t = -shift; }
        if (d.newIdx < d.idx && j >= d.newIdx && j < d.idx) { t = shift; }
        d.items[j].style.transform = t ? 'translateY(' + t + 'px)' : '';
      }
    }

    function tick() {
      if (!d) { return; }
      var top = 0, bottom = window.innerHeight;
      if (d.scroller) {
        var r = d.scroller.getBoundingClientRect();
        top = Math.max(0, r.top); bottom = Math.min(bottom, r.bottom);
      }
      var zone = 64, speed = 0;
      if (d.lastY < top + zone) { speed = -Math.min(1, (top + zone - d.lastY) / zone) * 16; }
      else if (d.lastY > bottom - zone) { speed = Math.min(1, (d.lastY - (bottom - zone)) / zone) * 16; }
      if (speed) {
        if (d.scroller) { d.scroller.scrollTop += speed; } else { window.scrollBy(0, speed); }
        update();
      }
      d.raf = window.requestAnimationFrame(tick);
    }

    function end(commit) {
      if (!d) { return; }
      var s = d; d = null;
      if (s.raf) { window.cancelAnimationFrame(s.raf); }
      busyCount = Math.max(0, busyCount - 1);
      container.classList.remove('sorting');
      var j;
      for (j = 0; j < s.items.length; j++) { s.items[j].style.transform = ''; s.items[j].style.transition = 'none'; }
      s.el.classList.remove('dragging');
      try { s.handle.releasePointerCapture(s.pid); } catch (err) { /* ignore */ }
      var ids = [];
      for (j = 0; j < s.items.length; j++) { if (j !== s.idx) { ids.push(s.items[j].getAttribute('data-id')); } }
      ids.splice(s.newIdx, 0, s.el.getAttribute('data-id'));
      if (commit && s.newIdx !== s.idx) {
        var ref = s.items[s.newIdx > s.idx ? s.newIdx : s.newIdx];
        // move the node to its new place so nothing flickers while the app re-renders
        if (s.newIdx > s.idx) { container.insertBefore(s.el, ref.nextSibling); } else { container.insertBefore(s.el, ref); }
      }
      window.setTimeout(function () { for (var k = 0; k < s.items.length; k++) { s.items[k].style.transition = ''; } }, 0);
      if (commit && s.newIdx !== s.idx && opts.onReorder) { opts.onReorder(ids); }
    }

    container.addEventListener('pointerdown', function (e) {
      if (d) { return; }
      if (e.pointerType === 'mouse' && e.button !== 0) { return; }
      var h = closest(e.target, sel);
      if (!h || !container.contains(h)) { return; }
      var el = h;
      while (el && el.parentNode !== container) { el = el.parentNode; }
      if (!el || !el.getAttribute('data-id')) { return; }
      e.preventDefault();
      var items = [], k;
      for (k = 0; k < container.children.length; k++) {
        if (container.children[k].getAttribute('data-id')) { items.push(container.children[k]); }
      }
      var scroller = scrollerOf(container);
      var base = scroller ? scroller.scrollTop : (window.pageYOffset || 0);
      var tops = [], hs = [];
      for (k = 0; k < items.length; k++) {
        var r = items[k].getBoundingClientRect();
        tops.push(r.top + base); hs.push(r.height);
      }
      var idx = items.indexOf(el);
      var gap = items.length > 1 ? Math.max(0, tops[1] - (tops[0] + hs[0])) : 0;
      d = { el: el, handle: h, pid: e.pointerId, items: items, tops: tops, hs: hs, idx: idx, newIdx: idx, gap: gap,
            scroller: scroller, startY: e.clientY, lastY: e.clientY, startScroll: base, raf: 0 };
      busyCount++;
      try { h.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      container.classList.add('sorting');
      el.classList.add('dragging');
      d.raf = window.requestAnimationFrame(tick);
    });
    container.addEventListener('pointermove', function (e) {
      if (!d || e.pointerId !== d.pid) { return; }
      e.preventDefault();
      d.lastY = e.clientY;
      update();
    });
    container.addEventListener('pointerup', function (e) { if (d && e.pointerId === d.pid) { end(true); } });
    container.addEventListener('pointercancel', function (e) { if (d && e.pointerId === d.pid) { end(false); } });
  }

  FP.gestures = { attach: attach, sortable: sortable, busy: function () { return busyCount > 0; } };
}());
