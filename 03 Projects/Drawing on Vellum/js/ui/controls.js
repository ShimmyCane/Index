/* Drawing on Vellum: one choice of a tool or a command, as something to press. The picked bar, "More" and the panels
   all show options with this, so a tool only says what can be chosen.

   { kind: 'choice' | 'colour' | 'number' | 'length' | 'text' | 'toggle' | 'button' | 'slider', id, name, value, choices, set, run,
     min, max, step, marks, unit, icon, say, off }      choices: [{ id, name, icon, color }], or plain words. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const FEW = 3; // this many choices are shown side by side; more open a list

  V.createControls = function (app, ui) {
    const h = V.el,
      U = () => V.units;
    const listOf = (o) => (o.choices || []).map((c) => (typeof c === 'object' ? Object.assign({ name: String(c.id) }, c) : { id: c, name: String(c) }));
    const same = (a, b) => a === b || String(a) === String(b);
    function give(o, v) {
      try {
        const out = o.set ? o.set(v) : o.run && o.run(v);
        if (out && out.catch) out.catch(app.fail);
      } catch (err) {
        app.fail(err);
      }
      ui.refresh();
    }
    const colorOf = (c) => c.color || c.swatch || (V.items && V.items.COLORS[c.id]) || (/^#/.test(c.id) ? c.id : null);
    const label = (o, el) => h('span', { class: 'opt', 'data-option': o.id }, h('span', { class: 'say' }, o.name), el);

    function choice(o) {
      const list = listOf(o),
        now = list.find((c) => same(c.id, o.value));
      if (list.length <= FEW) {
        return label(
          o,
          h(
            'span',
            { class: 'seg', role: 'group', 'aria-label': o.name },
            list.map((c) =>
              h(
                'button',
                { 'aria-pressed': same(c.id, o.value), disabled: !!o.off, 'aria-label': c.name, click: () => give(o, c.id) },
                c.icon ? ui.icon(c.icon) : null,
                c.icon && o.iconsOnly ? null : c.name
              )
            )
          )
        );
      }
      const open = (e) =>
        ui.menu(
          e.currentTarget,
          list.map((c) => ({ name: c.name, icon: c.icon, say: c.say, on: same(c.id, o.value), run: () => give(o, c.id) }))
        );
      return label(
        o,
        h(
          'button',
          { class: 'pick', 'aria-haspopup': 'menu', 'aria-label': `${o.name}: ${now ? now.name : 'choose'}`, disabled: !!o.off, click: open },
          now && now.icon ? ui.icon(now.icon) : null,
          now ? now.name : 'Choose',
          h('i', { class: 'down' })
        )
      );
    }
    function colour(o) {
      const list = listOf(o),
        now = list.find((c) => same(c.id, o.value));
      const open = (e) =>
        ui.menu(
          e.currentTarget,
          list.map((c) => ({ name: c.name, swatch: colorOf(c), on: same(c.id, o.value), run: () => give(o, c.id) }))
        );
      const c = now && colorOf(now);
      return label(
        o,
        h(
          'button',
          { class: 'pick', 'aria-haspopup': 'menu', 'aria-label': `${o.name}: ${now ? now.name : 'choose'}`, disabled: !!o.off, click: open },
          c ? h('span', { class: 'swatch', style: { '--c': c } }) : null,
          now ? now.name : 'Choose',
          h('i', { class: 'down' })
        )
      );
    }
    // A box to type in. It is taken when you leave it or press Enter; what is not a length or a number is put back.
    function typed(o, read, show, wide) {
      const box = h('input', {
        class: `type ${wide ? 'long' : ''}`,
        value: show(o.value),
        'aria-label': o.name,
        inputmode: o.kind === 'number' ? 'decimal' : 'text',
        autocomplete: 'off',
        disabled: !!o.off,
        placeholder: o.hint || null,
        change: () => {
          const v = read(box.value);
          if (v === undefined) {
            box.value = show(o.value);
            ui.toast(o.kind === 'length' ? `“${o.name}” needs a length, such as 4'-6" or 30".` : `“${o.name}” needs a number.`);
          } else give(o, v);
        },
        keydown: (e) => {
          if (e.key === 'Enter') box.blur();
        },
        focus: () => box.select(),
      });
      return label(o, box);
    }
    const within = (o, n) => (Number.isFinite(n) ? Math.max(o.min === undefined ? -Infinity : o.min, Math.min(n, o.max === undefined ? Infinity : o.max)) : undefined);
    const KIND = {
      choice,
      colour,
      color: colour,
      number: (o) =>
        typed(
          o,
          (t) => within(o, parseFloat(t)),
          (v) => (v === undefined || v === null ? '' : `${v}${o.unit || ''}`)
        ),
      length: (o) =>
        typed(
          o,
          (t) => {
            if (!t.trim() && o.none) return null;
            const n = U().parse(t, 'in');
            return n === null ? undefined : n;
          },
          (v) => (Number.isFinite(v) ? U().format(v) : '')
        ),
      text: (o) =>
        typed(
          o,
          (t) => t,
          (v) => v || '',
          true
        ),
      toggle: (o) =>
        h(
          'button',
          { class: 'btn toggle', 'data-option': o.id, 'aria-pressed': !!o.value, disabled: !!o.off, title: o.say || null, click: () => give(o, !o.value) },
          o.icon ? ui.icon(o.icon) : null,
          o.name
        ),
      button: (o) =>
        h(
          'button',
          {
            class: 'btn',
            'data-option': o.id,
            'aria-pressed': o.value === undefined ? null : !!o.value,
            disabled: !!o.off,
            title: o.say || null,
            click: () => give(o, o.value),
          },
          o.icon ? ui.icon(o.icon) : null,
          o.name
        ),
      slider: (o) => {
        const say = (v) => (o.show ? o.show(v) : `${v}${o.unit || ''}`),
          out = h('output', null, say(o.value));
        const box = h('input', {
          type: 'range',
          min: o.min === undefined ? 0 : o.min,
          max: o.max === undefined ? 100 : o.max,
          step: o.step || 1,
          value: o.value,
          'aria-label': o.name,
          disabled: !!o.off,
          input: () => {
            out.textContent = say(Number(box.value));
            give(o, Number(box.value));
          },
        });
        const lo = Number(box.min),
          part = (v) => (v - lo) / (Number(box.max) - lo || 1); // marks: values to point out along the track
        const ticks = (o.marks || []).map((v) => h('i', { style: { '--at': part(v) } }));
        return label(o, h('span', { class: 'range' }, h('span', { class: 'track' }, box, ...ticks), out));
      },
    };
    return (o) => (KIND[o.kind] || KIND.button)(o);
  };
})(typeof window !== 'undefined' ? window : globalThis);
