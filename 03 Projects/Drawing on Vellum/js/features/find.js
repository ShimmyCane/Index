/* Drawing on Vellum: Find. Type part of a number, a name, a note, or words that are on a sheet or were said about it;
   the sheets that have it are listed, folded and archived ones too. Tools and commands are found as well. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 40;

  // ---------- the rules; pure (tests/test_keys.js) ----------
  const plain = (t) =>
    String(t || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  // How well a text answers what was typed: 0 not at all; higher is better. Every word must be in it.
  function score(text, words) {
    const t = plain(text);
    if (!t || !words.length || !words.every((w) => t.includes(w))) return 0;
    const all = words.join(' ');
    return t === all ? 100 : t.startsWith(all) ? 80 : words.every((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[^a-z0-9]/g, '\\$&')}`).test(t)) ? 60 : 30;
  }
  // The few words round the first one found.
  function piece(text, words) {
    const t = String(text).replace(/\s+/g, ' ').trim(),
      at = Math.max(0, t.toLowerCase().indexOf(words[0]));
    if (t.length <= 70) return t;
    const from = Math.max(0, at - 24);
    return `${from ? '…' : ''}${t.slice(from, from + 64).trim()}${from + 64 < t.length ? '…' : ''}`;
  }
  // sheets: [{ sheet, texts: [{ text, as }] }]; as: 'number', 'name', 'kind', 'note', 'on it', 'said'. Best first.
  const WORTH = { number: 1000, name: 600, note: 300, 'on it': 200, said: 150, kind: 100 };
  function search(sheets, typed) {
    const words = plain(typed).split(' ').filter(Boolean),
      out = [];
    if (!words.length) return [];
    for (const s of sheets) {
      let best = null;
      for (const t of s.texts) {
        const k = score(t.text, words),
          n = k && WORTH[t.as] + k;
        if (n && (!best || n > best.n)) best = { n, as: t.as, text: piece(t.text, words) };
      }
      const whole =
        !best &&
        score(
          s.texts
            .filter((t) => ['number', 'name'].includes(t.as))
            .map((t) => t.text)
            .join(' '),
          words
        ); // "A front"
      if (whole) best = { n: WORTH.name + whole, as: 'name', text: '' };
      if (best) out.push(Object.assign({ sheet: s.sheet }, best));
    }
    return out.sort((a, b) => b.n - a.n);
  }
  V.finding = { search, score, piece };

  // ---------- the page ----------
  function collect(app) {
    const said = new Map();
    for (const w of app.doc.all('words')) said.set(w.sheet, (said.get(w.sheet) || []).concat({ text: w.text, as: 'said' }));
    return app.doc
      .sheets()
      .slice()
      .sort(V.sheetWork.byNumber)
      .map((s) => ({
        sheet: s,
        texts: [
          { text: s.number, as: 'number' },
          { text: s.name, as: 'name' },
          { text: V.sheets.kindOf(s).name, as: 'kind' },
          { text: s.note, as: 'note' },
          { text: s.set && s.set.name, as: 'name' },
          ...app.doc
            .items(s.id)
            .filter((i) => i.text || (i.kind === 'picture' && i.name))
            .map((i) => ({ text: i.text || i.name, as: 'on it' })),
          ...(said.get(s.id) || []),
        ],
      }));
  }
  const SAID = { note: 'Note', 'on it': 'Written on it', said: 'Said' };
  function sheetRow(app, r) {
    const { ui } = app,
      h = ui.el,
      s = r.sheet,
      pic = h('span', { class: 'pic', style: { aspectRatio: `${s.w} / ${s.h}` } });
    const c = !s.archived && app.board.picture(s, 176);
    if (c) {
      c.setAttribute('aria-hidden', 'true');
      pic.append(c);
    }
    const more = [SAID[r.as] ? `${SAID[r.as]}: ${r.text}` : V.sheets.kindOf(s).name, s.archived ? 'archived' : s.folded ? 'folded' : null].filter(Boolean).join(' · ');
    return { el: [pic, h('span', null, h('b', null, V.sheets.title(s)), h('small', null, more))], run: () => V.sheetWork.go(app, s.id), help: 'Goes to this sheet.' };
  }
  function toolRow(app, t) {
    const h = app.ui.el;
    return {
      el: [app.ui.icon(t.icon), h('span', null, h('b', null, t.name), h('small', null, t.help))],
      off: !t.can(),
      run: () => {
        if (t.can()) app.run(t.id);
        else app.ui.toast(`${t.name} cannot be used just now. ${t.o.needs || 'Choose what it is for first.'}`);
      },
    };
  }
  function results(app, typed, sheets) {
    const words = plain(typed).split(' ').filter(Boolean),
      here = app.session.get().sheet;
    if (!words.length) {
      const all = V.sheetWork.inOrder(app).map((s) => sheetRow(app, { sheet: s, as: 'name' }));
      return [{ name: all.length ? 'All sheets' : 'No sheets yet', rows: all.slice(0, MOST) }];
    }
    const found = search(sheets, typed)
      .filter((r) => r.sheet.id !== here || r.n > 0)
      .slice(0, MOST)
      .map((r) => sheetRow(app, r));
    const tools = V.things
      .all(app)
      .filter((t) => !ownPhone(app, t))
      .map((t) => ({ t, n: score(t.name, words) * 2 || (words.join('').length > 2 ? score(t.help, words) / 3 : 0) }))
      .filter((q) => q.n)
      .sort((a, b) => b.n - a.n)
      .slice(0, 8);
    return [
      { name: 'Sheets', rows: found },
      { name: 'Tools', rows: tools.map((q) => toolRow(app, q.t)) },
    ].filter((g) => g.rows.length);
  }
  const ownPhone = (app, t) => app.ui.phone() && !t.phone;

  const BOX = {
    class: 'field',
    type: 'search',
    placeholder: 'A number, a name, or words on a sheet',
    'aria-label': 'Find',
    role: 'combobox',
    'aria-controls': 'found',
    'aria-expanded': 'true',
    autocomplete: 'off',
    enterkeyhint: 'go',
  };
  function fillFind(app, el, close) {
    const h = app.ui.el,
      sheets = collect(app),
      list = h('div', { class: 'found', role: 'listbox', id: 'found', 'aria-label': 'What was found' }),
      box = h('input', BOX);
    let rows = [],
      at = 0;
    const take = (r) => {
      close();
      r.run();
    };
    function mark(n) {
      at = Math.max(0, Math.min(n, rows.length - 1));
      rows.forEach((r, i) => r.at.setAttribute('aria-selected', String(i === at)));
      if (!rows[at]) return;
      box.setAttribute('aria-activedescendant', rows[at].at.id);
      rows[at].at.scrollIntoView({ block: 'nearest' });
    }
    function fill() {
      const groups = results(app, box.value, sheets);
      rows = groups.flatMap((g) => g.rows);
      rows.forEach((r, i) => {
        r.at = h('button', { class: 'row', role: 'option', id: `found${i}`, tabIndex: -1, 'aria-disabled': !!r.off, click: () => take(r) }, r.el);
      });
      list.replaceChildren(...groups.flatMap((g) => [h('h3', null, g.name), ...g.rows.map((r) => r.at)]));
      if (!rows.length) list.append(h('p', { class: 'soft' }, `Nothing has “${box.value.trim()}”. Try part of a word.`));
      mark(0);
      list.scrollTop = 0;
    }
    box.addEventListener('input', fill);
    box.addEventListener('keydown', (e) => {
      const by = { ArrowDown: 1, ArrowUp: -1 }[e.key],
        enter = e.key === 'Enter' && rows[at];
      if (by || enter) e.preventDefault();
      if (by) mark(at + by);
      if (enter) take(rows[at]);
    });
    el.classList.add('full');
    el.append(h('div', { class: 'look' }, box), list);
    fill();
  }
  const open = (app) => app.ui.dialog({ title: 'Find', make: (el, close) => fillFind(app, el, close) });

  V.command({
    id: 'app.find',
    name: 'Find',
    icon: 'find',
    group: 'look',
    keys: ['Ctrl+F', '/'],
    phone: true,
    run: (app) => {
      open(app);
    },
    help: 'Finds a sheet by part of its number, its name, its note, or words on it. It finds tools too.',
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
