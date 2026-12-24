/* Drawing on Vellum: what went wrong. A short message says it once; the list is at the foot of the page, and only when
   asked for in settings ("Show errors"). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 50;
  // A failure in words a person can act on. What the browser says about itself stays in the list.
  function said(err) {
    const t = String((err && err.message) || err || 'Something went wrong');
    if (/failed to fetch|networkerror|load failed/i.test(t)) return 'No connection just now. Your work is on this device and is sent later.';
    if (/quota/i.test(t)) return 'This device is full. Take out some pictures or an old project, then try again.';
    if (/is not defined|undefined|null|not a function|unexpected token/i.test(t))
      return 'That did not work. Your drawing is safe. Turn on “Show errors” in settings to see why.';
    return t;
  }
  V.createErrors = function (app, ui) {
    const h = V.el,
      list = [],
      box = h('section', { id: 'errors', 'aria-label': 'Errors', hidden: true });
    let on = false;
    root.document.body.append(box);
    // Everything else on the page stands on the list, so it covers nothing (--low in css/ui.css).
    const stand = () => root.document.documentElement.style.setProperty('--low', `${box.offsetHeight}px`);
    root.addEventListener('resize', stand);
    function paint() {
      box.hidden = !on;
      if (on) fill();
      stand();
    }
    function fill() {
      const time = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const rows = list
        .slice()
        .reverse()
        .map((e) => h('li', null, h('time', null, time(e.at)), h('span', null, e.text, e.times > 1 ? ` (${e.times} times)` : '')));
      const copy = () => ui.copy(list.map((e) => `${e.at.toISOString()} ${e.text}\n${e.stack}`).join('\n'), 'The errors are copied.');
      box.replaceChildren(
        h(
          'header',
          null,
          h('h2', null, `Errors (${list.length})`),
          h('button', { class: 'btn', disabled: !list.length, click: copy }, 'Copy'),
          h(
            'button',
            {
              class: 'btn',
              disabled: !list.length,
              click: () => {
                list.length = 0;
                paint();
              },
            },
            'Clear'
          ),
          h('button', { class: 'btn', click: () => show(false) }, 'Hide')
        ),
        rows.length ? h('ul', null, rows) : h('p', { class: 'soft' }, 'Nothing has gone wrong since the page opened.')
      );
    }
    function show(want) {
      on = want;
      ui.keep('errors', on);
      paint();
    }
    function fail(err) {
      const text = String((err && err.message) || err || 'Something went wrong'),
        last = list[list.length - 1];
      if (last && last.text === text) {
        last.times++;
        last.at = new Date();
      } else list.push({ text, at: new Date(), times: 1, stack: String((err && err.stack) || '') });
      if (list.length > MOST) list.shift();
      if (!/ResizeObserver/.test(text)) ui.toast(said(err)); // the browser's own remark, of no use to anyone
      paint();
    }
    return {
      fail,
      errors: {
        show,
        shown: () => on,
        list: () => list.slice(),
        start: () => {
          on = !!ui.pref('errors', false);
          paint();
        },
      },
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
