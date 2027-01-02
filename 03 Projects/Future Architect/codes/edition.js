/* One page per California edition: its links, then every row of the map with the page behind it. */
(function () {
'use strict';
const D = window.CODES, make = window.EV.make, year = +document.body.dataset.year, i = D.editions.findIndex(e => e.year === year), ed = D.editions[i];
const label = r => { if (r[5] && i < r[5]) return ''; if (r[6] && r[6][year]) return r[6][year]; return year < 1995 ? r[2] : year < 2007 ? r[3] : r[4]; };
const main = document.querySelector('main'), nav = (k, t) => D.editions[k] ? make('a', { className: 'btn', href: D.editions[k].year + '.html', textContent: t + D.editions[k].year }) : '';
main.append(make('div', { className: 'row' }, make('h1', { textContent: year + ' California edition' }), make('a', { className: 'btn', href: '../index.html', textContent: 'Code map' }), nav(i - 1, '‹ '), nav(i + 1, '› ')),
  make('p', { textContent: `In effect ${ed.effective}. Model code: ${ed.base}.` }),
  make('p', {}, ...(ed.links.length ? ed.links.map(l => make('a', { className: 'btn', href: l[1], target: '_blank', rel: 'noopener', textContent: l[0] + ' ↗' })) : ['No free link found for this edition.'])),
  make('p', { textContent: window.EVIDENCE.items[year] ? 'Tap a row to see the page behind it. Green: every group in it has its definition marked. Yellow: only part of it is shown. Dashed: not checked.' : 'Placeholder page: no free scan was used for this edition, so the names below come from AI memory.' }));
D.notes.filter(n => n.year === year).forEach(n => main.append(make('details', {}, make('summary', { textContent: '★ ' + n.title }), make('p', { textContent: n.text }), n.ev ? window.EV.block(...[year, n.ev.split('|')[1]]) : '')));
[['Occupancy', D.occupancy], ['Construction type', D.construction]].forEach(([title, rows]) => {
  main.append(make('h2', { textContent: title }));
  rows.forEach(r => {
    const t = label(r); if (!t) return;
    const d = make('details', { className: window.EV.status(year, t) }, make('summary', { textContent: r[1] + ': ' + t }));
    d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.append(window.EV.view(year, t)); });
    main.append(d);
  });
});
})();
