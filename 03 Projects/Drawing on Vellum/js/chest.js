/* Drawing on Vellum: the toolchest (a drawer for each kind of tool, one for paper and one for tests), your own five
   buttons beside the usual ones, and the tool in your hand, which follows the mouse. The tools themselves are in
   js/tools.js. This file reads the page through `geo`, the few functions app.js hands over. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const { TOOLS, GROUPS, OWN, SHOWN } = V.tools;
  const $ = (s) => document.querySelector(s);
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === 'click') e.addEventListener('click', v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.filter((k) => k != null && k !== false));
    return e;
  }
  const picture = (id, w, h) => { const c = el('canvas', { 'aria-hidden': 'true' }); V.tools.icon(c, id, w, h); return c; };

  // geo: { own(): ids, roomy(): a drawing fills the screen, keep(ids), held(): id, pick(id), sheet(): the drawing in use, paper(type), test(kind), flip(), lift(), canLift(), toast }
  V.createChest = function (geo) {
    const box = $('#chest'), bar = $('#myTools'), hand = $('#inHand');
    let open = 'Leads', shown = '';
    // ---------- my own buttons: five, or ten in full screen -----------------------
    function buttons() {
      const mine = geo.own(), held = geo.held(), count = geo.roomy() ? Math.min(OWN, Math.max(SHOWN, mine.length + 1)) : SHOWN, key = JSON.stringify([mine, held, !box.hidden, count]);      // full screen: all of them, and one empty
      if (key === shown) return;
      const at = bar.contains(document.activeElement) ? document.activeElement.dataset.own || document.activeElement.id : '';
      shown = key;
      const slots = Array.from({ length: count }, (_, i) => {
        const id = mine[i], t = TOOLS[id];
        if (!t) return el('button', { type: 'button', class: 'slot empty', title: 'Choose a tool for this button', 'aria-label': 'Empty button. Choose a tool', click: () => show(true) }, '＋');
        return el('button', { type: 'button', class: 'slot', 'data-own': id, 'aria-pressed': String(held === id), title: `${t.name}: ${t.say} (${(i + 1) % 10})`, click: () => geo.pick(id) }, picture(id, 44, 24), el('small', null, t.short));
      });
      bar.replaceChildren(...slots, el('button', { type: 'button', id: 'chestOpen', 'aria-expanded': String(!box.hidden), 'aria-controls': 'chest', title: 'The toolchest', click: () => show(box.hidden) }, '🧰', el('small', null, 'Tools')));
      if (at) { const b = bar.querySelector(`[data-own="${at}"], #${CSS.escape(at)}`); if (b) b.focus(); }
    }
    function keep(id) {
      const mine = geo.own();
      if (mine.includes(id)) geo.keep(mine.filter((q) => q !== id));
      else if (mine.length >= OWN) { geo.toast(`Your ${OWN} buttons are full. Take one off first.`); return; } else geo.keep(mine.concat(id));
      fill();
    }
    // ---------- the drawers -----------------------------------------------------
    const card = (id) => {
      const t = TOOLS[id], at = geo.own().indexOf(id), on = at >= 0, fixed = t.does === 'pencil' || t.does === 'erase';
      return el('div', { class: 'card' },
        el('button', { type: 'button', 'data-pick': id, 'aria-pressed': String(geo.held() === id), click: () => { geo.pick(id); show(false); } }, picture(id, 118, 38), el('b', null, t.name), el('small', null, t.say)),
        fixed ? el('span', { class: 'fixed' }, 'Always there') : el('button', { type: 'button', class: 'keep', 'data-keep': id, 'aria-pressed': String(on), click: () => keep(id) }, on ? (at < SHOWN ? '✓ My button' : '✓ In full screen') : '＋ My button'));
    };
    const act = (name, say, attrs, run) => el('div', { class: 'card' }, el('button', Object.assign({ type: 'button', click: run }, attrs), el('b', null, name), el('small', null, say)));
    function sheets() {
      const s = geo.sheet(), now = s && V.look.paperOf(s);
      return Object.entries(V.look.PAPERS).map(([id, p]) => act(p.name, p.say, { 'data-paper': id, 'aria-pressed': String(now === id), disabled: !s, style: `--sheet: rgb(${p.fill})`, class: 'sheetCard' }, () => { geo.paper(id); fill(); }))
        .concat(act('Flip it over', 'Shade the back', { 'data-act': 'flip', disabled: !s }, () => { show(false); geo.flip(); }), act('Lift the layers', 'See the stack in depth', { 'data-act': 'lift', disabled: !geo.canLift() }, () => { show(false); geo.lift(); }));
    }
    const tests = () => [act('🌧 Rain', 'Where does water get in?', { 'data-test': 'rain', disabled: !geo.sheet() }, () => { show(false); geo.test('rain'); }), act('⚖️ Sag', 'How far does a model strip bend?', { 'data-test': 'sag', disabled: !geo.sheet() }, () => { show(false); geo.test('sag'); })];
    function fill() {
      buttons();
      if (!hand.hidden) { if (geo.held()) dress(geo.held()); else hand.hidden = true; }
      if (box.hidden) return;
      const inside = { Sheets: sheets, Tests: tests };
      const drawer = (name) => el('section', { class: 'drawerBox' },
        el('button', { type: 'button', class: 'front', 'data-drawer': name, 'aria-expanded': String(open === name), click: () => { open = open === name ? '' : name; fill(); const b = box.querySelector(`[data-drawer="${name}"]`); if (b) b.focus(); } }, el('span', null, name), el('i', { 'aria-hidden': 'true' })),
        open === name && el('div', { class: 'tray' }, ...(inside[name] ? inside[name]() : Object.keys(TOOLS).filter((id) => TOOLS[id].group === name).map(card))));
      const top = box.scrollTop;
      box.replaceChildren(el('div', { class: 'lid' }, el('strong', null, 'Toolchest'), el('button', { type: 'button', id: 'chestClose', click: () => show(false) }, 'Close')), ...GROUPS.concat('Sheets', 'Tests').map(drawer));
      box.scrollTop = top;
    }
    function show(on) { box.hidden = !on; shown = ''; fill(); }
    document.addEventListener('pointerdown', (e) => { if (!box.hidden && !e.target.closest('#chest, #myTools')) show(false); }, true);
    // ---------- in the hand: it follows a mouse, tip first. A Pencil or a finger needs no picture ---------------
    let drawn = '';
    function follow(e, over) {
      const id = geo.held(), on = !!(over && id && e.pointerType === 'mouse');
      hand.hidden = !on;
      if (!on) return;
      hand.dataset.down = String(!!e.buttons);
      dress(id);
      hand.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(-38deg)`;
    }
    function dress(id) {
      if (drawn !== id) { drawn = id; const a = V.tools.art(id); hand.width = a.width; hand.height = a.height; hand.getContext('2d').drawImage(a, 0, 0); }
    }
    return { refresh: fill, show, open: (name) => { open = name; show(true); }, isOpen: () => !box.hidden, follow, drop: () => { hand.hidden = true; } };
  };
})(window);
