/* Family Priorities: shopping page.
   window.FP.shopping = { render(containerEl) } */
(function () {
  'use strict';
  window.FP = window.FP || {};

  var seq = 0;

  function store() { return window.FP.store; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined && text !== null) { e.textContent = text; }
    return e;
  }

  function injectStyle() {
    if (document.getElementById('fps-style')) { return; }
    var s = document.createElement('style');
    s.id = 'fps-style';
    s.textContent =
      '.fps-add{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}' +
      '.fps-add input{min-height:48px;box-sizing:border-box;width:100%}' +
      
      '.fps-add .btn{min-height:48px}' +
      '.fps-list{list-style:none;margin:0;padding:0}' +
      '.fps-item{display:flex;align-items:center;gap:6px;min-height:52px}' +
      '.fps-tick{flex:1;display:flex;align-items:center;gap:12px;min-height:48px;padding:0 4px;' +
      'background:none;border:0;font:inherit;color:inherit;text-align:left;cursor:pointer}' +
      '.fps-box{width:28px;height:28px;flex:0 0 28px;border:1.5px solid currentColor;border-radius:8px;' +
      'display:inline-flex;align-items:center;justify-content:center;line-height:1}' +
      '.fps-item.done .fps-name{text-decoration:line-through;opacity:.55}' +
      '.fps-qtytext{opacity:.7;margin-left:6px}' +
      '.fps-remove{min-width:48px;min-height:48px;background:none;border:0;font-size:1.4em;' +
      'color:inherit;opacity:.6;cursor:pointer}' +
      '.fps-foot{margin-top:16px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}';
    document.head.appendChild(s);
  }

  function render(container) {
    if (!container) { return; }
    injectStyle();
    // drop any earlier listener for this container
    if (container._fpsHandler) { store().off('change', container._fpsHandler); container._fpsHandler = null; }

    while (container.firstChild) { container.removeChild(container.firstChild); }
    var uid = 'fps-' + (++seq);

    var wrap = el('div', 'fps');

    var addRow = el('form', 'fps-add');
    addRow.setAttribute('aria-label', 'Add an item');
    addRow.noValidate = true;
    var nameWrap = el('div', 'field'); nameWrap.style.flex = '1 1 140px';
    var nl = el('label', '', 'Item'); nl.setAttribute('for', uid + '-name');
    var name = el('input'); name.type = 'text'; name.id = uid + '-name'; name.maxLength = 200;
    name.autocomplete = 'off';
    nameWrap.appendChild(nl); nameWrap.appendChild(name);
    var qtyWrap = el('div', 'field'); qtyWrap.style.flex = '0 1 100px';
    var ql = el('label', '', 'Quantity'); ql.setAttribute('for', uid + '-qty');
    var qty = el('input', 'fps-qty'); qty.type = 'text'; qty.id = uid + '-qty'; qty.maxLength = 40;
    qty.autocomplete = 'off';
    qtyWrap.appendChild(ql); qtyWrap.appendChild(qty);
    var addBtn = el('button', 'btn', 'Add'); addBtn.type = 'submit';
    addBtn.style.alignSelf = 'flex-end';
    addRow.appendChild(nameWrap); addRow.appendChild(qtyWrap); addRow.appendChild(addBtn);
    addRow.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = name.value.replace(/^\s+|\s+$/g, '');
      if (!n) { name.focus(); return; }
      var q = qty.value.replace(/^\s+|\s+$/g, '');
      name.value = ''; qty.value = '';
      name.focus();
      var p = store().addItem(n, q || null);
      if (p && p.then) { p.then(null, function () { /* store reports via 'error' */ }); }
    });

    var listWrap = el('div', 'fps-listwrap');
    var foot = el('div', 'fps-foot');
    var clear = el('button', 'btn btn-quiet', 'Clear ticked'); clear.type = 'button';
    clear.addEventListener('click', function () {
      var p = store().clearTicked();
      if (p && p.then) { p.then(null, function () {}); }
    });
    foot.appendChild(clear);
    foot.appendChild(el('p', 'muted', 'Linked to What to Cook later.'));

    wrap.appendChild(addRow); wrap.appendChild(listWrap); wrap.appendChild(foot);
    container.appendChild(wrap);

    function newestFirst(a, b) {
      var x = a.createdAt || '', y = b.createdAt || '';
      return x < y ? 1 : (x > y ? -1 : 0);
    }

    function paint() {
      var items = (store().shopping() || []).slice();
      var open = [], ticked = [], i;
      for (i = 0; i < items.length; i++) { (items[i].ticked ? ticked : open).push(items[i]); }
      open.sort(newestFirst); ticked.sort(newestFirst);
      var all = open.concat(ticked);

      var focusId = null, ae = document.activeElement;
      if (ae && listWrap.contains(ae) && ae.getAttribute) { focusId = ae.getAttribute('data-focus'); }

      while (listWrap.firstChild) { listWrap.removeChild(listWrap.firstChild); }
      clear.hidden = ticked.length === 0;
      if (!all.length) {
        listWrap.appendChild(el('p', 'muted', 'Nothing to buy'));
        return;
      }
      var ul = el('ul', 'fps-list');
      for (i = 0; i < all.length; i++) { ul.appendChild(buildItem(all[i])); }
      listWrap.appendChild(ul);
      if (focusId) {
        var again = listWrap.querySelector('[data-focus="' + focusId.replace(/"/g, '') + '"]');
        if (again) { again.focus(); }
      }
    }

    function buildItem(it) {
      var li = el('li', 'row fps-item' + (it.ticked ? ' done' : ''));
      var tick = el('button', 'fps-tick'); tick.type = 'button';
      tick.setAttribute('role', 'checkbox');
      tick.setAttribute('aria-checked', it.ticked ? 'true' : 'false');
      tick.setAttribute('data-focus', 't' + it.id);
      var box = el('span', 'fps-box', it.ticked ? '\u2713' : '');
      box.setAttribute('aria-hidden', 'true');
      var label = el('span', 'fps-name', it.name);
      tick.appendChild(box); tick.appendChild(label);
      if (it.quantity) { tick.appendChild(el('span', 'fps-qtytext muted', it.quantity)); }
      tick.addEventListener('click', function () {
        var p = store().tickItem(it.id, !it.ticked);
        if (p && p.then) { p.then(null, function () {}); }
      });
      var rm = el('button', 'fps-remove', '\u00d7'); rm.type = 'button';
      rm.setAttribute('aria-label', 'Remove ' + it.name);
      rm.setAttribute('data-focus', 'r' + it.id);
      rm.addEventListener('click', function () {
        var p = store().removeItem(it.id);
        if (p && p.then) { p.then(null, function () {}); }
      });
      li.appendChild(tick); li.appendChild(rm);
      return li;
    }

    var handler = function () {
      if (!document.body.contains(container) || wrap.parentNode !== container) {
        store().off('change', handler);
        if (container._fpsHandler === handler) { container._fpsHandler = null; }
        return;
      }
      paint();
    };
    container._fpsHandler = handler;
    store().on('change', handler);
    paint();
  }

  window.FP.shopping = { render: render };
})();
