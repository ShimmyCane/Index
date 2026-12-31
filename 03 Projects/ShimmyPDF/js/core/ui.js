/* The frame: top bar with menus and tools, side and bottom panels, status line, dialogs, errors, settings, keys.
   Modules register; nothing else touches the frame. */
(function () {
  'use strict';
  const tools = [], commands = [], panels = [], settings = [];
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : String(c)); });
    return e;
  };
  const UI = SP.ui = { h };
  UI.tool = (t) => { tools.push(t); };            // { id, icon, label, key, group, pan, cursor, down, move, up, ... }
  UI.command = (c) => { commands.push(c); };      // { id, label, menu, key ('mod+s'), run, enabled }
  UI.panel = (p) => { panels.push(p); };          // { id, side:'left'|'right'|'bottom', title, icon, mount(body) }
  UI.setting = (s) => { settings.push(s); };      // { title, mount(body) } in the gear drawer
  UI.tools = () => tools.slice();
  UI.use = (id) => { const t = tools.find((x) => x.id === id); if (t) SP.viewer.setTool(t); };
  UI.run = (id, arg) => {
    const c = commands.find((x) => x.id === id);
    if (!c) return undefined;
    try { const r = c.run(arg); if (r && r.catch) r.catch(SP.err); return r; } catch (e) { SP.err(e); return undefined; }
  };
  UI.status = (text) => { const s = document.getElementById('statusText'); if (s) s.textContent = text; };
  UI.toast = (text) => { const t = h('div', { class: 'toast', role: 'status' }, text); document.body.append(t); setTimeout(() => t.remove(), 4000); };
  // dialog(title, build(body, close)) -> close
  UI.dialog = (title, build) => {
    const body = h('div', { class: 'dbody' });
    const close = () => { shade.remove(); };
    const shade = h('div', { class: 'shade', onpointerdown: (e) => { if (e.target === shade) close(); } },
      h('div', { class: 'dialog', role: 'dialog', 'aria-label': title }, h('div', { class: 'dhead' }, h('strong', null, title), h('button', { type: 'button', onclick: close, 'aria-label': 'Close' }, '✕')), body));
    shade.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); e.stopPropagation(); });
    document.body.append(shade);
    build(body, close);
    const first = body.querySelector('input,textarea,select,button'); if (first) first.focus();
    return close;
  };
  function panel(p) {
    const open = (SP.pref('panel.' + p.id) !== null) ? SP.pref('panel.' + p.id) : window.innerWidth > 1100;
    const body = h('div', { class: 'panelBody', id: p.id + '-body' });
    const head = h('button', { class: 'panelHead', type: 'button', 'aria-expanded': String(open), 'aria-controls': p.id + '-body' }, h('span', null, p.icon || ''), h('span', { class: 'panelTitle' }, p.title), h('span', { class: 'panelMark' }, '▾'));
    const sec = h('section', { class: 'panel', 'data-panel': p.id, 'data-collapsed': String(!open) }, head, body);
    head.addEventListener('click', () => {
      const now = sec.dataset.collapsed === 'true';
      sec.dataset.collapsed = String(!now); head.setAttribute('aria-expanded', String(now)); SP.pref('panel.' + p.id, now);
    });
    document.getElementById(p.side).append(sec);
    try { p.mount(body); } catch (e) { SP.err(e); }
  }
  function menus(top) {
    const names = ['File', 'Edit', 'View', 'Sheet', 'Measure', 'Review', 'Share'];
    commands.forEach((c) => { if (c.menu && !names.includes(c.menu)) names.push(c.menu); });
    names.forEach((name) => {
      const items = commands.filter((c) => c.menu === name).sort((a, b) => (a.order || 0) - (b.order || 0));
      if (!items.length) return;
      const list = h('div', { class: 'menuList', hidden: true });
      const btn = h('button', { type: 'button', class: 'menuBtn', 'data-menu': name, onclick: (e) => {
        e.stopPropagation();
        const was = list.hidden;
        document.querySelectorAll('.menuList').forEach((m) => { m.hidden = true; });
        list.hidden = !was;
        if (!list.hidden) {
          const box = btn.getBoundingClientRect();
          list.style.top = box.bottom + 'px'; list.style.left = Math.min(box.left, window.innerWidth - 270) + 'px';
          list.textContent = '';
          items.forEach((c) => list.append(h('button', { type: 'button', 'data-cmd': c.id, disabled: c.enabled ? !c.enabled() : false, onclick: () => { list.hidden = true; UI.run(c.id); } }, h('span', null, c.label), h('kbd', null, (c.key || '').replace('mod', 'Ctrl')))));
        }
      } }, name);
      top.append(btn, list);
    });
    const shut = () => document.querySelectorAll('.menuList').forEach((m) => { m.hidden = true; });
    document.addEventListener('click', shut);
    // Escape closes an open menu, else the top dialog, wherever the focus is.
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.menuList:not([hidden])')) { shut(); e.stopPropagation(); return; }
      const shade = [...document.querySelectorAll('.shade')].pop();
      if (shade && !shade.contains(e.target)) { shade.remove(); e.stopPropagation(); }
    }, true);
  }
  function gear() {
    UI.dialog('⚙️ Settings', (body) => {
      const nick = h('input', { id: 'nick', value: SP.pref('nick') || '', maxlength: 30, placeholder: 'your name or nickname' });
      nick.addEventListener('change', () => { SP.pref('nick', nick.value.trim()); SP.emit('nick'); });
      body.append(h('h3', null, 'Your name on markups'), h('label', null, nick));
      settings.forEach((s) => { const part = h('div', null, h('h3', null, s.title)); body.append(part); try { s.mount(part); } catch (e) { SP.err(e); } });
      body.append(h('p', null, h('a', { id: 'seeMore', href: SP.MORE, target: '_blank', rel: 'noopener' }, 'See more projects')));
      body.append(h('h3', null, 'About'), h('p', null, 'ShimmyPDF ' + SP.BUILD));
    });
  }
  UI.settings = gear;
  UI.build = () => {
    const top = document.getElementById('top');
    top.append(h('strong', { class: 'brand' }, 'ShimmyPDF'));
    menus(top);
    const bar = h('div', { class: 'tools', role: 'toolbar' });
    // Undo, redo, pan and select first, then the tools in groups.
    const history = (id, icon, label) => h('button', { type: 'button', 'data-run': id, title: label, 'aria-label': label, disabled: true, onclick: () => UI.run(id) }, icon);
    bar.append(history('edit.undo', '↶', 'Undo (Ctrl+Z)'), history('edit.redo', '↷', 'Redo (Ctrl+Shift+Z)'));
    const rank = (t) => (t.id === 'select' ? -2 : t.id === 'pan' ? -1 : 0), starts = ['select', 'text', 'rect', 'line', 'stamp', 'dimension', 'snip'];
    tools.slice().sort((a, b) => rank(a) - rank(b)).forEach((t) => bar.append(h('button', { type: 'button', class: starts.includes(t.id) ? 'gap' : null, 'data-tool': t.id, title: t.label + (t.key ? ` (${t.key})` : ''), 'aria-label': t.label, onclick: () => UI.use(t.id) }, t.icon)));
    top.append(bar);
    SP.on('tool', (t) => {
      bar.querySelectorAll('button[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(!!t && b.dataset.tool === t.id)));
      const found = t && tools.find((x) => x.id === t.id);
      document.getElementById('toolName').textContent = found ? found.label.split(/[(:,]/)[0].trim() : '';
    });
    const historyState = () => { bar.querySelector('[data-run="edit.undo"]').disabled = !SP.store.canUndo(); bar.querySelector('[data-run="edit.redo"]').disabled = !SP.store.canRedo(); };
    SP.on('change', historyState); SP.on('nick', historyState);
    panels.forEach(panel);
    const status = document.getElementById('status');
    status.append(h('span', { id: 'statusText' }, 'Open a PDF to start.'), h('span', { id: 'zoomText' }, '100%'), h('span', null, SP.BUILD));
    SP.on('zoom', (z) => { document.getElementById('zoomText').textContent = Math.round(z * 100) + '%'; });
    document.body.append(h('button', { id: 'gear', type: 'button', 'aria-label': 'Settings', onclick: gear }, '⚙️'));
    const errors = document.getElementById('errors');
    SP.on('error', (text) => { errors.hidden = false; errors.append(h('div', null, text, ' ', h('button', { type: 'button', onclick: (e) => { e.target.parentNode.remove(); errors.hidden = !errors.children.length; } }, 'Dismiss'))); });
    document.addEventListener('keydown', (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || document.querySelector('.shade')) return;
      const combo = (e.ctrlKey || e.metaKey ? 'mod+' : '') + (e.shiftKey ? 'shift+' : '') + e.key.toLowerCase();
      const c = commands.find((x) => x.key === combo);
      if (c) { e.preventDefault(); UI.run(c.id); return; }
      const tool = SP.viewer.tool();
      if (tool && tool.key_ && tool.key_(e)) { e.preventDefault(); return; }
      if (e.key === 'Escape') { UI.use('select'); SP.selection.set([]); return; }
      const t = !e.ctrlKey && !e.metaKey && tools.find((x) => x.key && x.key.toLowerCase() === e.key.toLowerCase());
      if (t) { e.preventDefault(); UI.use(t.id); }
    });
    window.addEventListener('error', (e) => SP.err(e.message));
    window.addEventListener('unhandledrejection', (e) => SP.err(e.reason));
  };
})();
