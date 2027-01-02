/* Shows the page behind a box on the code map: a crop of the archive.org scan with the line marked. */
window.EV = (function () {
'use strict';
const E = window.EVIDENCE, NS = 'http://www.w3.org/2000/svg';
const KINDS = { def: 'The definition', table: 'Table 601', head: 'Chapter heading only', mention: 'A mention only: weaker' };
const make = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids); return e; };
/* "E-1, E-2" and "H-1 to H-7" become single codes */
const codes = label => label.split(', ').flatMap(p => { const m = p.match(/^([A-Z])-(\d) to [A-Z]-(\d)$/); return m ? Array.from({ length: m[3] - m[2] + 1 }, (_, i) => m[1] + '-' + (+m[2] + i)) : [p]; });
function status(year, label) {
  const found = codes(label).map(c => E.pages[year + '|' + c]);
  if (found.every(v => v && (v.kind === 'def' || v.kind === 'table'))) return 'full';
  return found.some(Boolean) ? 'part' : 'none';
}
const why = (year, code) => !E.items[year] ? `Placeholder. No free scan of the ${year} edition was used, so nothing here is checked.`
  : year === 2019 && /^IV-/.test(code) ? 'Not in the scanned 2019 volume. A later supplement added this type.' : 'Placeholder. No page found for this one.';
function crop(year, v, name) {
  const id = E.items[year], [x, y, w, h] = v.box, px = Math.max(0, x - 0.02) * v.w, py = Math.max(0, y - 0.02) * v.h;
  const vw = Math.min(v.w - px, (w + 0.04) * v.w), vh = Math.min(v.h - py, (h + 0.04) * v.h);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `${px} ${py} ${vw} ${vh}`);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${year} page for ${name}: ${v.quote}`);
  const img = document.createElementNS(NS, 'image'); img.setAttribute('width', v.w); img.setAttribute('height', v.h);
  const mark = document.createElementNS(NS, 'rect');
  Object.entries({ x: x * v.w, y: y * v.h, width: w * v.w, height: h * v.h }).forEach(a => mark.setAttribute(a[0], a[1]));
  const box = make('div', { className: 'crop' }); box.append(svg); svg.append(img, mark);
  img.addEventListener('error', () => box.replaceChildren(make('p', { textContent: 'The page image did not load. Use the link below.' })));
  img.setAttribute('href', `https://archive.org/download/${id}/page/n${v.leaf}_w800.jpg`);
  return box;
}
const link = (year, v) => make('a', { href: `https://archive.org/details/${E.items[year]}/page/n${v.leaf}/mode/1up`, target: '_blank', rel: 'noopener', textContent: 'Open the whole page ↗' });
function block(year, code) {
  const v = E.pages[year + '|' + code], d = make('section', { className: 'ev' }, make('strong', { textContent: year + ' · ' + code }));
  if (!v) { d.append(make('p', { textContent: why(year, code) })); return d; }
  d.append(make('span', { className: 'kind ' + v.kind, textContent: KINDS[v.kind] }), crop(year, v, code));
  if (v.kind === 'table') d.append(make('p', { textContent: 'Find the column for ' + code + '. The marked area is the rating table.' }));
  else d.append(make('q', { textContent: v.quote + ' …' }));
  d.append(link(year, v));
  if (v.text) d.append(make('p', { textContent: 'Where the type is defined:' }), crop(year, v.text, code), link(year, v.text));
  return d;
}
const view = (year, label) => { const d = make('div', {}); codes(label).forEach(c => d.append(block(year, c))); return d; };
return { codes, status, block, view, make };
})();
