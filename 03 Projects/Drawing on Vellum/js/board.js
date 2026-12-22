/* Drawing on Vellum: the roll of sheets. Where a sheet sits, which is on top, folded to its name or see-through,
   and the list of sheets. All of it lives in sheet.rect ({ x, y, z, folded, see, cam }), which is saved and synced
   as it is. Pure except list(), so Node can test it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const W = 640, H = 460, BAR = 34;     // a sheet on the board, in board units
  const TAB = 320;                      // how wide a folded sheet is: only its name
  const PICTURES = 10;                  // full-size stored pictures kept at once (about 4 MB each)

  const size = (s) => (s.rect.folded ? { w: TAB, h: BAR } : { w: W, h: H + BAR });
  const z = (s) => s.rect.z || 0;
  const ordered = (sheets) => sheets.slice().sort((a, b) => z(a) - z(b));     // bottom first; ties keep their order
  const nextZ = (sheets) => sheets.reduce((m, s) => Math.max(m, z(s)), 0) + 1;
  function overlaps(a, b) {
    const A = size(a), B = size(b);
    return a.rect.x < b.rect.x + B.w && b.rect.x < a.rect.x + A.w && a.rect.y < b.rect.y + B.h && b.rect.y < a.rect.y + A.h;
  }
  // Is any sheet lying over this one?
  function covered(sheets, s) {
    const list = ordered(sheets);
    return list.slice(list.indexOf(s) + 1).some((t) => overlaps(s, t));
  }
  // Bring a sheet to the top. Nothing changes (and nothing needs saving) if no sheet lies over it.
  function front(sheets, s) {
    if (!covered(sheets, s)) return false;
    s.rect = Object.assign({}, s.rect, { z: nextZ(sheets) });
    return true;
  }
  // The first empty place on the roll, filling rows of two.
  function freeSpot(sheets) {
    for (let row = 0; ; row++) for (let col = 0; col < 2; col++) {
      const spot = { rect: { x: col * 680, y: row * 540 } };
      if (!sheets.some((s) => overlaps(spot, s))) return [spot.rect.x, spot.rect.y];
    }
  }
  function bounds(list) {
    return {
      x0: Math.min(...list.map((s) => s.rect.x)), y0: Math.min(...list.map((s) => s.rect.y)),
      x1: Math.max(...list.map((s) => s.rect.x + size(s).w)), y1: Math.max(...list.map((s) => s.rect.y + size(s).h)),
    };
  }
  // Lettered sheets in letter order, then the views.
  const byName = (sheets) => sheets.slice().sort((a, b) => (a.letter ? 0 : 1) - (b.letter ? 0 : 1) || (a.letter && b.letter ? V.letterIndex(a.letter) - V.letterIndex(b.letter) : 0));
  function move(s, to) {
    const rect = Object.assign({}, s.rect, to);
    if (['x', 'y', 'z'].every((k) => (rect[k] || 0) === (s.rect[k] || 0))) return false;
    s.rect = rect;
    return true;
  }
  // Cascade, so every name shows. A new column every twelve sheets. Returns the sheets that moved.
  function stagger(sheets) {
    return byName(sheets).filter((s, i) => {
      const col = Math.floor(i / 12), k = i % 12;
      return move(s, { x: col * (W + 420) + k * 34, y: k * (BAR + 14), z: i + 1 });
    });
  }
  // Side by side in a grid, nothing overlapping.
  function spread(sheets) {
    const cols = Math.max(2, Math.ceil(Math.sqrt(sheets.length)));
    return byName(sheets).filter((s, i) => move(s, { x: (i % cols) * (W + 40), y: Math.floor(i / cols) * (H + BAR + 46), z: 0 }));
  }
  // Forget stored pictures that are not needed: all of a folded sheet's, and the big ones of sheets off screen
  // once there are too many.
  function trim(cache, sheets, seen) {
    for (const s of sheets) if (s.rect.folded) cache.delete(s.id);
    let big = [...cache.values()].filter((h) => h.preview).length;
    for (const [id, held] of cache) {
      if (big <= PICTURES) break;
      if (held.preview && !seen.has(id)) { delete held.preview; big--; }
    }
  }
  // The Sheets panel. act: { go, fold, see }.
  function list(ul, sheets, activeId, name, act) {
    const el = (tag, props, ...kids) => { const e = root.document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
    const button = (text, label, pressed, run) => {
      const b = el('button', { type: 'button', textContent: text, title: label });
      b.setAttribute('aria-label', label);
      if (pressed !== null) b.setAttribute('aria-pressed', String(pressed));
      b.addEventListener('click', run);
      return b;
    };
    ul.replaceChildren(...byName(sheets).map((s) => {
      const li = el('li', { className: s.id === activeId ? 'on' : '' });
      li.dataset.id = s.id;
      li.append(
        button(name(s), `Go to ${name(s)}`, null, () => act.go(s)),
        button(s.rect.folded ? '▸' : '▾', `${s.rect.folded ? 'Unfold' : 'Fold'} ${name(s)}`, !!s.rect.folded, () => act.fold(s)),
        button('◑', `See through ${name(s)}`, !!s.rect.see, () => act.see(s)));
      return li;
    }));
  }

  V.board = { W, H, BAR, TAB, PICTURES, size, ordered, nextZ, overlaps, covered, front, freeSpot, bounds, byName, stagger, spread, trim, list };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
