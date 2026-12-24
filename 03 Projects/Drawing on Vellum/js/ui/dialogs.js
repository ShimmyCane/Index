/* Drawing on Vellum: what comes up over the page: a short message, a question, a menu, a dialog, and choosing a file.
   One is in charge at a time: Escape and a touch outside close the top one, and the keyboard stays inside it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const FOCUS = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, a[href], [tabindex="0"]';
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));

  // Beside what was pressed: under it if there is room, else over it, and always wholly on the page.
  function place(box, where) {
    const r = Array.isArray(where) ? { left: where[0], right: where[0], top: where[1], bottom: where[1], width: 0 } : where.getBoundingClientRect();
    const W = root.innerWidth,
      H = root.innerHeight,
      w = box.offsetWidth,
      tall = box.scrollHeight + 4,
      under = H - r.bottom - 16,
      above = r.top - 16;
    let x = r.left,
      y;
    if (r.width && r.width < 90 && r.top > 80 && (r.left < 90 || r.right > W - 90) && W > 600) {
      // a bar at the edge of the page
      const room = Math.min(tall, H - 16);
      x = r.left < 90 ? r.right + 8 : r.left - w - 8;
      y = clamp(r.top, 8, H - room - 8);
      box.style.maxHeight = `${H - 16}px`;
    } else {
      const down = under >= Math.min(tall, 260) || under >= above,
        room = Math.max(120, down ? under : above);
      box.style.maxHeight = `${room}px`;
      y = down ? r.bottom + 8 : r.top - 8 - Math.min(tall, room);
    }
    box.style.left = `${clamp(x, 8, Math.max(8, W - w - 8))}px`;
    box.style.top = `${y}px`;
  }

  V.createDialogs = function (app, ui) {
    const h = V.el,
      doc = root.document,
      over = doc.querySelector('#over'),
      open = [];
    const says = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite', hidden: true });
    let timer = 0;
    over.append(says);
    function toast(text) {
      if (!text) return;
      says.textContent = text;
      says.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          says.hidden = true;
        },
        Math.min(9000, 2600 + String(text).length * 45)
      );
    }
    says.addEventListener('click', () => {
      says.hidden = true;
    });

    // Puts a box over the page. closed(why) is called once, however it is closed. Gives { el, close }.
    function show(box, o) {
      const from = doc.activeElement,
        shade = h('div', { class: `shade ${o.clear ? 'clear' : ''}` }, box),
        at = { el: box, close };
      let done = false;
      function close(why) {
        if (done) return;
        done = true;
        open.splice(open.indexOf(at), 1);
        shade.remove();
        if (from && from.isConnected && from.focus) from.focus({ preventScroll: true });
        if (o.closed) o.closed(why);
      }
      shade.addEventListener('pointerdown', (e) => {
        if (e.target === shade) {
          e.preventDefault();
          close();
        }
      });
      shade.addEventListener('keydown', (e) => {
        e.stopPropagation(); // nothing behind it hears a key
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
          return;
        }
        if (o.arrows && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          step(box, e.key);
          return;
        }
        if (e.key === 'Tab') hold(box, e);
      });
      open.push(at);
      over.insertBefore(shade, says);
      const first = box.querySelector('[data-first]') || box.querySelector('input, textarea, select') || box.querySelector(FOCUS);
      if (first) first.focus({ preventScroll: true });
      return at;
    }
    function step(box, key) {
      const list = [...box.querySelectorAll('button:not([disabled])')],
        i = list.indexOf(doc.activeElement);
      const n = key === 'Home' ? 0 : key === 'End' ? list.length - 1 : (i + (key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      if (list[n]) list[n].focus();
    }
    function hold(box, e) {
      const list = [...box.querySelectorAll(FOCUS)].filter((q) => q.offsetParent),
        a = list[0],
        b = list[list.length - 1];
      if (!a) return;
      if (e.shiftKey && doc.activeElement === a) {
        e.preventDefault();
        b.focus();
      } else if (!e.shiftKey && doc.activeElement === b) {
        e.preventDefault();
        a.focus();
      }
    }

    // dialog({ title, make(el, close), wide, closed }). make fills el.
    function dialog(o) {
      const id = V.uid('d'),
        body = h('div', { class: 'body' }),
        at = { el: body, close: () => {} };
      const x = h('button', { class: 'plain', 'aria-label': 'Close', click: () => at.close() }, ui.icon('close'));
      const box = h(
        'section',
        { class: `dialog ${o.wide ? 'broad' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
        h('header', null, h('h2', { id }, o.title || ''), x),
        body
      );
      o.make(body, () => at.close());
      at.close = show(box, o).close;
      return at;
    }
    // ask({ text, yes, no, more, danger }) gives true, false, or the id of one in more: [{ id, name }]. Closing it is no.
    function ask(o) {
      return new Promise((answer) => {
        const q = typeof o === 'string' ? { text: o } : o,
          id = V.uid('q');
        const b = (name, value, cls, first) => h('button', { class: cls, 'data-first': first, click: () => at.close({ value }) }, name);
        const more = (q.more ? [].concat(q.more) : []).map((m) => b(m.name || m, m.id || m, 'btn'));
        const box = h(
          'section',
          { class: 'dialog ask', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': id },
          h('p', { id }, q.text),
          h('div', { class: 'answers' }, b(q.no || 'Cancel', false, 'btn', !!q.danger), more, b(q.yes || 'Yes', true, `btn ${q.danger ? 'danger' : 'main'}`, !q.danger))
        );
        const at = show(box, { closed: (why) => answer(why ? why.value : false) });
      });
    }
    // prompt({ text, value, hint, long, yes }) gives what was typed, or null.
    function prompt(o) {
      return new Promise((answer) => {
        const q = typeof o === 'string' ? { text: o } : o,
          id = V.uid('p'),
          value = q.value === undefined || q.value === null ? '' : q.value;
        const box = q.long
          ? h('textarea', { id, rows: 4, class: 'field', value })
          : h('input', { id, class: 'field', value, type: q.type || 'text', autocomplete: 'off', enterkeyhint: 'done' });
        const form = h(
          'form',
          {
            class: 'dialog ask',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': `${id}t`,
            submit: (e) => {
              e.preventDefault();
              at.close({ value: box.value });
            },
          },
          h('label', { for: id, id: `${id}t` }, q.text),
          box,
          q.hint ? h('p', { class: 'soft' }, q.hint) : null,
          h(
            'div',
            { class: 'answers' },
            h('button', { class: 'btn', click: () => at.close() }, 'Cancel'),
            h('button', { class: 'btn main', type: 'submit' }, q.yes || 'Done')
          )
        );
        const at = show(form, { closed: (why) => answer(why ? why.value : null) });
        if (box.select) box.select();
      });
    }

    // menu(at, items): at is an element, or [x, y] on the page. items: { name, icon, on, off (cannot now), run, head, say }.
    function menu(where, items) {
      const mark = (i) => (i.swatch ? h('span', { class: 'swatch', style: { '--c': i.swatch } }) : i.icon ? ui.icon(i.icon) : null);
      const rows = items.filter(Boolean).map((i) =>
        i.head
          ? h('h3', null, i.head)
          : h(
              'button',
              {
                role: 'menuitem',
                class: 'row',
                disabled: !!i.off,
                'aria-current': i.on ? 'true' : null,
                click: () => {
                  at.close();
                  i.run();
                },
              },
              mark(i),
              h('span', null, i.name, i.say ? h('small', null, i.say) : null),
              i.on ? h('span', { class: 'tick' }, ui.icon('check')) : null
            )
      );
      const box = h('div', { class: 'menu', role: 'menu' }, rows),
        at = show(box, { clear: true, arrows: true });
      place(box, where);
      const now = box.querySelector('[aria-current]');
      if (now) now.focus();
      return at;
    }

    // pop(at, { head, make, closed }): a small box beside what was pressed. make() gives its elements, again after each change.
    function pop(where, o) {
      const box = h('div', { class: 'menu pop' }),
        typing = () => box.contains(doc.activeElement) && /input|textarea/i.test(doc.activeElement.tagName);
      const fill = () => {
        const list = [...box.querySelectorAll('button, input')],
          i = list.indexOf(doc.activeElement),
          top = box.scrollTop;
        box.replaceChildren(...(o.head ? [h('h3', null, o.head)] : []), ...o.make().filter(Boolean));
        box.scrollTop = top;
        const same = [...box.querySelectorAll('button, input')][i];
        if (same) same.focus();
      };
      fill();
      const at = show(box, { clear: true, closed: o.closed });
      place(box, where);
      return Object.assign(at, {
        refresh: () => {
          if (!typing()) fill();
        },
      });
    }

    // pickFile({ accept, many, camera }) gives the files, or [] when nothing was chosen.
    function pickFile(o) {
      return new Promise((answer) => {
        const q = o || {},
          input = h('input', {
            type: 'file',
            accept: q.accept || null,
            multiple: !!q.many,
            capture: q.camera ? 'environment' : null,
            class: 'away',
            'aria-label': 'Choose a file',
          });
        const end = (files) => {
          input.remove();
          answer(files);
        };
        input.addEventListener('change', () => end([...input.files]));
        input.addEventListener('cancel', () => end([]));
        over.append(input);
        input.click();
      });
    }
    const closeTop = () => {
      const t = open[open.length - 1];
      if (t) t.close();
      return !!t;
    };
    return { toast, ask, prompt, menu, pop, dialog, pickFile, place, busy: () => open.length > 0, closeTop };
  };
})(typeof window !== 'undefined' ? window : globalThis);
