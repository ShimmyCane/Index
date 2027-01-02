/* The code map on an endless board. Pan, pinch and wheel follow Drawing on Vellum's camera (x, y, zoom);
   colours and curved links follow the Mind Palace map. */
(function () {
'use strict';
const D = window.CODES, $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const COLORS = ['#ffcf4a','#8fd6bd','#d9c8f5','#ff9e8a','#a9d3f0','#c9e58c','#ffc2d9','#f5d3a1'];
const LEFT = 230, COL = 150, W = 126, ROW = 46, H = 38, HEAD = 48, NOTE = 74, KEY = 'fa.codes.notes';
const board = $('board'), world = $('world'), pop = $('pop');
const SURE = { full: 'Definition marked on the page', part: 'Partly shown on the page', none: 'Placeholder, not checked' };
let timer = 0, over = null;
const hide = () => { clearTimeout(timer); over = null; pop.hidden = true; };
const later = () => { clearTimeout(timer); timer = setTimeout(hide, 350); };
/* the evidence pop-up: waits a moment, stays while the pointer is on the box or on itself */
function peek(b, r, year, t) {
  clearTimeout(timer); if (over === b) return;
  timer = setTimeout(() => {
    over = b; pop.textContent = ''; pop.append(window.EV.make('h2', { textContent: t + ': ' + r[1] }), window.EV.view(year, t)); pop.hidden = false; pop.scrollTop = 0;
    const at = b.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, right = at.right + 8 + w <= innerWidth;
    pop.style.left = (right ? at.right + 8 : Math.max(8, at.left - w - 8)) + 'px';
    pop.style.top = Math.max(8, Math.min(at.top - 40, innerHeight - h - 8)) + 'px';
  }, 220);
}
pop.addEventListener('pointerenter', () => clearTimeout(timer));
pop.addEventListener('pointerleave', later);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
let cam = { x: 0, y: 0, zoom: 1 }, show = 'all', focus = '', mine = {}, size = { w: 0, h: 0 }, heads = [], labels = [];
try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) { $('msg').textContent = 'This device could not keep the note. Save your notes to a file.'; } };
const label = (r, i) => { const y = D.editions[i].year; if (r[5] && i < r[5]) return ''; if (r[6] && r[6][y]) return r[6][y]; return y < 1995 ? r[2] : y < 2007 ? r[3] : r[4]; };
function el(tag, cls, x, y, w, h, text, parent) {
  const e = document.createElement(tag); e.className = cls; if (tag === 'button') e.type = 'button';
  Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  if (text) e.textContent = text; (parent || world).append(e); return e;
}
function draw() {
  hide(); world.textContent = ''; heads = []; labels = [];
  const svg = document.createElementNS(NS, 'svg'); world.append(svg);
  const x = i => LEFT + i * COL;
  D.editions.forEach((ed, i) => { const h = el('button', 'h', x(i), 0, W, HEAD, String(ed.year)); h.append(Object.assign(document.createElement('small'), { textContent: ed.base })); h.onclick = () => openEdition(ed); heads.push(h); });
  /* milestones, stacked when a year has two */
  const used = {}; let deep = 0;
  D.notes.forEach(n => {
    const i = D.editions.findIndex(e => e.year === n.year), k = used[i] = (used[i] || 0); used[i]++; deep = Math.max(deep, k + 1);
    el('button', 'n' + (n.src === 'a' ? ' a' : ''), x(i), HEAD + 12 + k * (NOTE + 6), W, NOTE, n.title).onclick = () => openNote(n);
  });
  let y = HEAD + 12 + deep * (NOTE + 6) + 10, group = '', c = -1;
  [['occupancy', 'Occupancy', D.occupancy], ['construction', 'Construction type', D.construction]].forEach(([id, title, rows]) => {
    if (show !== 'all' && show !== id) return;
    labels.push(el('div', 'g', 0, y, LEFT - 12, 34, title)); y += 40;
    rows.forEach(r => {
      if (r[0] !== group) { group = r[0]; c++; }
      const color = COLORS[c % COLORS.length], key = id + '|' + r[1], dim = focus && focus !== key ? ' dim' : '';
      const name = el('button', 'l' + dim, 0, y, LEFT - 22, H, r[1]); name.style.borderLeft = '10px solid ' + color; labels.push(name);
      name.onclick = () => { focus = focus === key ? '' : key; draw(); if (focus) look({ zoom: Math.max(cam.zoom, 0.9), x: cam.x, y: parseFloat(name.style.top) - board.clientHeight / 2 / Math.max(cam.zoom, 0.9) }); };
      let last = null;
      D.editions.forEach((ed, i) => {
        const t = label(r, i); if (!t) return;
        const b = el('button', 'c' + (last !== null && last !== t || last === null && i ? ' new' : '') + (mine[key + '|' + ed.year] ? ' mine' : '') + dim, x(i), y, W, H, t);
        b.style.background = color; b.onclick = () => { hide(); openCell(r, key, i); };
        const sure = window.EV.status(ed.year, t); b.classList.add(sure); b.setAttribute('aria-label', `${r[1]}, ${ed.year}: ${t}. ${SURE[sure]}`);
        b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !fingers.size) peek(b, r, ed.year, t); });
        b.addEventListener('pointerleave', later);
        if (last !== null) { const p = document.createElementNS(NS, 'path'), x1 = x(i - 1) + W, x2 = x(i), m = y + H / 2;
          p.setAttribute('d', `M${x1} ${m}C${x1 + 12} ${m + (last !== t ? 10 : 0)} ${x2 - 12} ${m - (last !== t ? 10 : 0)} ${x2} ${m}`); p.setAttribute('stroke', color); if (dim) p.setAttribute('opacity', '.18'); svg.append(p); }
        last = t;
      });
      y += ROW;
    });
    y += 14;
  });
  size = { w: x(D.editions.length), h: y };
  svg.setAttribute('width', size.w); svg.setAttribute('height', size.h);
  document.querySelectorAll('[data-show]').forEach(b => b.setAttribute('aria-pressed', b.dataset.show === show));
  paint();
}
/* years and row names stay in view while the board moves */
function paint() {
  world.style.transform = `translate(${-cam.x * cam.zoom}px,${-cam.y * cam.zoom}px) scale(${cam.zoom})`;
  world.classList.toggle('far', cam.zoom < 0.5);
  heads.forEach(h => h.style.top = Math.max(0, cam.y) + 'px');
  labels.forEach(l => l.style.left = Math.max(0, cam.x) + 'px');
  board.style.backgroundPosition = `${-cam.x * cam.zoom}px ${-cam.y * cam.zoom}px`;
}
const look = c => { cam = c; paint(); };
const zoomBy = (k, at) => { const z = Math.min(Math.max(cam.zoom * k, 0.15), 3), px = cam.x + at[0] / cam.zoom, py = cam.y + at[1] / cam.zoom; look({ zoom: z, x: px - at[0] / z, y: py - at[1] / z }); };
const fit = () => { const z = Math.max(0.15, Math.min(1.2, (board.clientWidth - 20) / size.w, (board.clientHeight - 20) / size.h)); look({ zoom: z, x: -10 / z, y: -10 / z }); };
const at = e => { const r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
/* one finger drags, two pinch; a press that does not move is a tap on a box */
const fingers = new Map(); let moved = 0;
const two = () => { const [a, b] = [...fingers.values()]; return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
board.addEventListener('pointerdown', e => { hide(); if (!fingers.size) moved = 0; fingers.set(e.pointerId, at(e)); });
board.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return;
  const p = at(e), was = fingers.get(e.pointerId), from = fingers.size === 2 ? two() : null;
  moved += Math.abs(p[0] - was[0]) + Math.abs(p[1] - was[1]);
  if (moved < 6) return;
  if (!board.hasPointerCapture(e.pointerId)) board.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, p);
  if (from) { const to = two(); zoomBy(to.d / from.d, from.c); look({ zoom: cam.zoom, x: cam.x - (to.c[0] - from.c[0]) / cam.zoom, y: cam.y - (to.c[1] - from.c[1]) / cam.zoom }); }
  else if (fingers.size === 1) look({ zoom: cam.zoom, x: cam.x - (p[0] - was[0]) / cam.zoom, y: cam.y - (p[1] - was[1]) / cam.zoom });
});
['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, e => fingers.delete(e.pointerId)));
board.addEventListener('click', e => { if (moved >= 6) { e.stopPropagation(); e.preventDefault(); } }, true);
board.addEventListener('wheel', e => {
  e.preventDefault(); hide();
  const unit = e.deltaMode === 1 ? 24 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
  const steps = e.deltaMode !== 0 || (!dx && Number.isInteger(dy) && Math.abs(dy) >= 80);
  if (e.ctrlKey || e.metaKey || steps) zoomBy(Math.exp(-dy * (e.ctrlKey || e.metaKey ? 0.01 : 0.0015)), at(e));
  else look({ zoom: cam.zoom, x: cam.x + dx / cam.zoom, y: cam.y + dy / cam.zoom });
}, { passive: false });
/* the side panel */
function panel(title) {
  const p = $('panel'); p.textContent = ''; p.hidden = false;
  const close = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: '✖ Close' }); close.onclick = () => p.hidden = true;
  p.append(close, Object.assign(document.createElement('h2'), { textContent: title }));
  return { say: t => p.append(Object.assign(document.createElement('p'), { textContent: t })), link: (t, u) => { const q = document.createElement('p'); q.append(Object.assign(document.createElement('a'), { href: u, textContent: t }, u.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})); p.append(q); }, add: n => p.append(n) };
}
const editionInto = (p, ed) => { p.say(`${ed.year} edition, in effect ${ed.effective}. Model code: ${ed.base}.`); p.link(`Everything for ${ed.year}, with pages ›`, `editions/${ed.year}.html`); ed.links.forEach(l => p.link(l[0] + ' ↗', l[1])); if (!ed.links.length) p.say('No free link found for this edition. Add your own copy to the dossier list.'); };
const openEdition = ed => editionInto(panel(ed.year + ' California edition'), ed);
const openNote = n => { const p = panel(n.title); p.say(n.text); p.say(n.ev ? 'Read on the page below.' : n.src === 's' ? 'Sourced from a search summary; not read in full.' : 'From AI memory. Check it.'); if (n.ev) p.add(window.EV.block(n.year, n.ev.split('|')[1])); if (n.url) p.link('Source ↗', n.url); editionInto(p, D.editions.find(e => e.year === n.year)); };
function openCell(r, key, i) {
  const ed = D.editions[i], id = key + '|' + ed.year, p = panel(label(r, i) + ': ' + r[1]);
  p.say('Through time: ' + D.editions.map((e, k) => [e.year, label(r, k)]).filter((v, k, a) => v[1] && (!k || a[k - 1][1] !== v[1])).map(v => v[0] + ' ' + v[1]).join('  →  '));
  p.add(window.EV.view(ed.year, label(r, i)));
  const t = document.createElement('textarea'); t.value = mine[id] || ''; t.placeholder = 'How I read this in ' + ed.year; t.setAttribute('aria-label', 'My reading');
  t.oninput = () => { if (t.value.trim()) mine[id] = t.value; else delete mine[id]; keep(); };
  t.onchange = draw; p.add(t); editionInto(p, ed);
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); }
$('save').onclick = () => download(new Blob([JSON.stringify(mine, null, 1)], { type: 'application/json' }), 'my code notes.json');
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const o = JSON.parse(await f.text()); Object.entries(o).forEach(([k, v]) => { if (typeof v === 'string') mine[k] = v; }); keep(); draw(); $('msg').textContent = 'Notes opened.'; } catch (x) { $('msg').textContent = 'That is not a notes file.'; } };
$('xmind').onclick = () => { let n = 0; const T = (title, children = []) => ({ id: 'k' + (++n), title, href: '', children });
  const rows = (id, list) => list.map(r => T(r[1], D.editions.map((e, i) => label(r, i) ? T(e.year + ': ' + label(r, i), mine[id + '|' + r[1] + '|' + e.year] ? [T(mine[id + '|' + r[1] + '|' + e.year])] : []) : null).filter(Boolean)));
  download(window.MP.XMind.write([{ title: 'California code map', links: [], root: T('California code map', [T('Occupancy', rows('occupancy', D.occupancy)), T('Construction type', rows('construction', D.construction)), T('Milestones', D.notes.map(m => T(m.year + ': ' + m.title, [T(m.text)])))]) }]), 'code map.xmind'); };
document.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { show = b.dataset.show; focus = ''; draw(); fit(); });
$('fit').onclick = () => { focus = ''; draw(); fit(); };
$('in').onclick = () => zoomBy(1.3, [board.clientWidth / 2, board.clientHeight / 2]);
$('out').onclick = () => zoomBy(1 / 1.3, [board.clientWidth / 2, board.clientHeight / 2]);
draw();
look({ zoom: board.clientWidth < 600 ? 0.7 : 0.85, x: -8, y: -8 });
})();
