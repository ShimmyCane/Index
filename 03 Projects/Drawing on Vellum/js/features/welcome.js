/* Drawing on Vellum: the first visit. Four short steps on the birdfeeder, in a card that leaves the table free to use.
   It can be left at any step and does not come again; settings can show it once more. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  let card = null,
    at = 0,
    stop = [];
  const kind = (app, k) => app.doc.shown().find((s) => s.kind === k);
  const go = (app, k) => {
    const s = kind(app, k);
    if (s) V.sheetWork.go(app, s.id);
  };

  // done: moves on by itself when the visitor has done it. point: what to show with a ring.
  const STEPS = [
    {
      title: 'A drawing table',
      text: 'Three drawings of a birdfeeder, and one 3‑D view made from them. Everything here is yours to try. It stays on this device.',
      next: 'Show me',
    },
    {
      title: 'Draw on a sheet',
      text: 'Take the red pencil and draw on sheet A: a perch, a roof, anything. Two fingers move the table and bring it closer.',
      phone: 'On a phone you can look, turn pages, talk and leave notes. Two fingers move the table and bring it closer.',
      point: '[data-command="tool:pencil"]',
      show: (app) => {
        go(app, 'front');
        if (!app.ui.phone() && V.commands.tool('pencil')) app.session.set({ tool: 'pencil' });
      },
      done: (app, e) => e.changes.some((c) => c.table === 'items' && c.after && c.after.kind === 'ink'),
    },
    { title: 'Say what you mean', text: 'Press Talk and speak as you draw. Each sentence is kept with the lines you drew as you said it.', point: '[data-command="talk"]' },
    {
      title: 'Have it built in 3‑D',
      text: 'Open “AI” and copy your sheets into any AI chat. Paste its reply: the parts it proposes show with a red edge until you accept them.',
      phone: 'On an iPad or a computer, an AI chat can turn your lines and words into parts of this model.',
      point: '[data-panel="ai"]',
      show: (app) => go(app, 'view'),
      next: 'Start',
    },
  ];
  function ring(q) {
    for (const el of root.document.querySelectorAll('.pointed')) el.classList.remove('pointed');
    const el = q && root.document.querySelector(q);
    if (el) el.classList.add('pointed');
  }
  function finish(app) {
    ring(null);
    stop.forEach((fn) => fn());
    stop = [];
    if (card) card.remove();
    card = null;
    app.ui.keep('welcomed', true);
  }
  function step(app, n) {
    const h = app.ui.el,
      s = STEPS[n];
    if (!s) {
      finish(app);
      return;
    }
    at = n;
    if (s.show) s.show(app);
    ring(s.point);
    card.replaceChildren(
      h('p', { class: 'soft' }, `${n + 1} of ${STEPS.length}`),
      h('h2', null, s.title),
      h('p', null, (app.ui.phone() && s.phone) || s.text),
      h(
        'div',
        { class: 'answers' },
        n < STEPS.length - 1 ? h('button', { class: 'btn', click: () => finish(app) }, 'Skip') : null,
        h('button', { class: 'btn main', click: () => step(app, n + 1) }, s.next || 'Next')
      )
    );
  }
  function show(app) {
    if (card) finish(app);
    card = app.ui.el('section', { class: 'welcome', 'aria-label': 'Welcome' });
    root.document.body.append(card);
    stop.push(
      app.doc.on('change', (e) => {
        const s = STEPS[at];
        if (card && e.source === 'local' && s.done && s.done(app, e))
          root.setTimeout(() => {
            if (card && STEPS[at] === s) step(app, at + 1);
          }, 900);
      })
    );
    step(app, 0);
  }
  // Someone new: nothing of their own here, not signed in, on the example. A test's browser is not, unless it asks (?welcome).
  async function isNew(app) {
    const p = app.doc.project(),
      asked = /[?&]welcome\b/.test(root.location.search);
    const fresh = !app.ui.pref('welcomed', false) && !app.data.signedIn() && !!p && !!p.example && (asked || !root.navigator.webdriver);
    if (!fresh || !app.data.from17) return fresh;
    return !(await app.data.from17.list().catch(() => [])).length; // someone with projects in 1.7.0 is not new
  }
  V.command({
    id: 'app.welcome',
    name: 'First steps',
    icon: 'play',
    group: 'app',
    phone: true,
    help: 'The four steps a new visitor sees, on the sheets that are open now.',
    run: (app) => {
      app.ui.open(null);
      show(app);
    },
  });
  V.feature({
    id: 'welcome',
    start(app) {
      app.data.on('ready', async () => {
        const fresh = await isNew(app);
        if (fresh && !card) show(app);
      });
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
