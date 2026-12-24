/* Drawing on Vellum: what can be done to what is picked: copy, paste, turn, mirror, group, change its look, take it away. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), kit = V.kit, I = V.items;
  let clip = null, times = 0;                        // { items, sheet }, and how often it was pasted
  const picked = (app) => app.picked().items, any = (app) => picked(app).length > 0, drafted = (app) => picked(app).some((it) => it.kind !== 'picture');
  const middle = (list) => { const b = I.bounds(list); return b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : [0, 0]; };

  function add(app, name, list) {                    // new things, on top, and picked
    const made = kit.put(app, app.sheet(), name, list.map((it) => Object.assign({}, it, { z: undefined })));
    if (!['select', 'move'].includes(app.session.get().tool)) app.session.set({ tool: 'select' });
    app.session.set({ items: made.map((it) => it.id) });
  }
  const copy = (app) => { clip = { items: V.select.copy(picked(app)), sheet: app.sheet().id }; times = 0; };
  function paste(app) {
    const s = app.sheet(), step = s.window.w / 40 * ++times;
    const [du, dv] = clip.sheet === s.id ? [step, step] : V.select.intoView(I.bounds(clip.items), s.window);
    add(app, 'Paste', V.select.paste(clip.items, du, dv, V.uid));
  }
  function remove(app, name) {
    const list = picked(app);
    app.doc.change(name || 'Delete', (tx) => {
      for (const it of list) {
        tx.remove('items', it.id);
        if (it.kind === 'picture' && it.media && !(clip && clip.items.some((q) => q.media === it.media))) app.data.media.remove(tx, it.media);
      }
    });
    app.session.set({ items: [] });
  }
  function change(app, name, o) {
    const list = picked(app), about = middle(list);
    app.doc.change(name, (tx) => { for (const it of list) tx.put('items', I.transform(it, Object.assign({ about }, o))); });
  }
  function order(app, front) {
    const list = picked(app), rest = app.items().filter((it) => !list.includes(it));
    if (!rest.length) return;
    const z = front ? rest[rest.length - 1].z || 0 : (rest[0].z || 0) - list.length - 1;
    app.doc.change(front ? 'Bring to the front' : 'Send to the back', (tx) => list.forEach((it, i) => tx.patch('items', it.id, { z: z + 1 + i })));
  }
  async function words(app) {
    const it = picked(app)[0];
    if (it.kind === 'text') { V.words.edit(app, app.sheet(), it); return; }
    const said = await app.ui.prompt({ text: 'What the dimension says', value: it.text || '<>',
      hint: 'The sign <> stands for the measured length. Add words round it, such as “<> min.”.' });
    if (said !== null) kit.change(app, 'Change the words', [it], { text: said.trim() && said.trim() !== '<>' ? said.trim() : null });
  }

  // ---------- the look of what is picked ------------------------------------------------------------------------------
  kit.aligns = [{ id: 'start', name: 'Left' }, { id: 'middle', name: 'Middle' }, { id: 'end', name: 'Right' }];
  // What they all have, or null when they differ.
  function common(list, f, none) {
    const v = list.map((it) => { const q = typeof f === 'function' ? f(it) : it[f]; return q === undefined ? none : q; });
    return v.every((q) => q === v[0]) ? v[0] : null;
  }
  kit.common = common;
  function look(app) {
    const s = app.sheet(), list = picked(app), has = (...kinds) => list.filter((it) => kinds.includes(it.kind)), out = [];
    const to = (some, name, f) => (v) => { kit.change(app, name, some, f(v)); };
    const lines = list.filter((it) => it.kind !== 'picture' && (it.kind !== 'ink' || it.pen === 'cpen')), dashed = has('line', 'poly', 'rect', 'circle', 'arc');
    const lettered = has('text', 'dim', 'measure', 'cutline'), text = has('text'), hatch = has('hatch');
    if (lines.length) {
      out.push({ kind: 'colour', id: 'color', name: 'Colour', value: common(lines, 'color', 'black'), choices: kit.colours,
        set: to(lines, 'Change the colour', (color) => ({ color })) });
      out.push({ kind: 'choice', id: 'weight', name: 'Weight', value: common(lines, 'weight', 'w2'), choices: kit.weights,
        set: to(lines, 'Change the weight', (weight) => ({ weight })) });
    }
    if (dashed.length) out.push({ kind: 'choice', id: 'line', name: 'Line', value: common(dashed, kit.lineOf), choices: kit.lines,
      set: to(dashed, 'Change the line', (v) => ({ dash: kit.dash(s, v) || null })) });
    if (lettered.length) {
      const set = (h) => { if (h > 0) { kit.setHeight(s, h); kit.change(app, 'Change the letters', lettered, { h }); } };
      out.push({ kind: 'length', id: 'height', name: 'Letters', value: common(lettered, 'h'), set });
    }
    if (text.length) {
      out.push({ kind: 'choice', id: 'align', name: 'Set', value: common(text, V.annotate.alignOf), choices: kit.aligns,
        set: to(text, 'Change the setting', (align) => ({ align })) });
      out.push({ kind: 'toggle', id: 'bold', name: 'Bold', value: !!common(text, 'bold', false), set: to(text, 'Change the letters', (bold) => ({ bold })) },
        { kind: 'toggle', id: 'caps', name: 'Capitals', value: !!common(text, 'caps', false), set: to(text, 'Change the letters', (caps) => ({ caps })) });
    }
    return hatch.length && V.hatching ? out.concat(V.hatching.look(app, hatch)) : out;
  }

  function C(id, name, icon, help, run, more) { V.command(Object.assign({ id: `item.${id}`, name, icon, help, run, group: 'item', on: ['items'], when: any }, more)); }
  C('words', 'Change the words', 'text', 'Opens the words of a text, or what a dimension says. A second touch on it does the same.', words,
    { short: 'Words', rank: 5, when: (app) => { const p = picked(app); return p.length === 1 && ['text', 'dim'].includes(p[0].kind); } });
  C('look', 'Colour and line', 'style', 'The colour, weight and kind of line, the size of letters, and the pattern of a hatch.', undefined,
    { short: 'Look', rank: 10, when: (app) => look(app).length > 0, options: look });
  C('duplicate', 'Duplicate', 'duplicate', 'Makes another, a little beside it.',
    (app) => { const n = app.sheet().window.w / 40; add(app, 'Duplicate', V.select.paste(V.select.copy(picked(app)), n, n, V.uid)); },
      { short: 'Double', rank: 20, keys: ['Ctrl+D'] });
  C('delete', 'Delete', 'delete', 'Takes away what is picked. Undo brings it back.', (app) => remove(app), { rank: 21, keys: ['Delete', 'Backspace'] });
  C('copy', 'Copy', 'copy', 'Copies what is picked, to paste on this sheet or another.', (app) => { copy(app); app.toast('Copied. Paste it on this sheet or another.'); },
    { rank: 22, keys: ['Ctrl+C'] });
  C('cut', 'Cut', 'cut', 'Copies what is picked and takes it away.', (app) => { copy(app); remove(app, 'Cut'); }, { rank: 23, keys: ['Ctrl+X'] });
  C('paste', 'Paste', 'paste', 'Puts what was copied on the sheet in use.', paste,
    { on: undefined, rank: 24, keys: ['Ctrl+V'], when: (app) => { const s = app.sheet(); return !!clip && !!s && V.sheets.isDrawing(s) && !!s.window; } });
  C('mirror', 'Mirror', 'mirror', 'Turns it over, left to right. Words stay readable.', (app) => change(app, 'Mirror', { flip: 'u' }), { rank: 30, when: drafted });
  C('mirrorup', 'Mirror up and down', 'flip', 'Turns it over, top to bottom. Words stay readable.', (app) => change(app, 'Mirror', { flip: 'v' }),
    { short: 'Top to foot', rank: 31, when: drafted });
  C('turn', 'Turn a quarter', 'rotate', 'Turns it a quarter to the right. The round handle turns it to any angle.', (app) => change(app, 'Turn', { turn: Math.PI / 2 }),
    { short: 'Turn', rank: 32, when: drafted });
  C('group', 'Group', 'group', 'Holds these together, so that one touch picks them all.', (app) => kit.change(app, 'Group', picked(app), { group: V.uid('g') }),
    { rank: 40, keys: ['Ctrl+G'], when: (app) => picked(app).length > 1 && !V.select.oneGroup(picked(app)) });
  C('ungroup', 'Ungroup', 'ungroup', 'Lets go of a group, so that each can be picked alone.', (app) => kit.change(app, 'Ungroup', picked(app), { group: null }),
    { rank: 41, keys: ['Ctrl+Shift+G'], when: (app) => picked(app).some((it) => it.group) });
  C('front', 'Bring to the front', 'to-front', 'Puts it over the other things on the sheet.', (app) => order(app, true), { short: 'Front', rank: 50, keys: [']'] });
  C('back', 'Send to the back', 'to-back', 'Puts it under the other things on the sheet.', (app) => order(app, false), { short: 'Back', rank: 51, keys: ['['] });
  C('all', 'Pick everything', 'select', 'Picks everything on the sheet in use.', (app) => {
    app.session.set({ tool: 'select' });
    app.session.set({ items: app.items().filter((it) => !it.back && it.kind !== 'picture').map((it) => it.id) });
  }, { on: undefined, keys: ['Ctrl+A'], when: (app) => app.items().length > 0 });
})(window);
