/* Drawing on Vellum: sheet numbers and the stacks they make. A number is one or two capital letters, then optional
   figures with dots: A, A1, A1.2, B12. A stack is every sheet under a number: "A" takes all the A sheets, "A1" takes
   A1 (that is, A1.0), A1.1 and A1.2, but not A10. Sheets sharing the first figure are one elevation, drawn close
   together. Pure (tests/test_numbers.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const SHAPE = /^([A-Z]{1,2})(\d{1,3}(?:\.\d{1,3}){0,3})?$/;
  function parse(no) {
    const m = SHAPE.exec(String(no || ''));
    return m ? { l: m[1], n: m[2] ? m[2].split('.').map(Number) : [] } : null;
  }
  // What was typed, as a number: "a 1.1" is "A1.1". Null if it is not one.
  function clean(text) {
    const t = String(text || '').toUpperCase().replace(/[\s\-_]+/g, '').replace(/\.+$/, '');
    return parse(t) ? t : null;
  }
  // Letters first, then each figure; a missing figure counts as 0, so A1 and A1.0 are the same place (0).
  function compare(a, b) {
    const x = parse(a), y = parse(b);
    if (!x || !y) return x ? -1 : y ? 1 : String(a || '').localeCompare(String(b || ''));
    if (x.l !== y.l) return x.l.length - y.l.length || (x.l < y.l ? -1 : 1);
    for (let i = 0; i < Math.max(x.n.length, y.n.length); i++) { const d = (x.n[i] || 0) - (y.n[i] || 0); if (d) return d; }
    return 0;
  }
  function inStack(key, no) {
    const k = parse(key), x = parse(no);
    return !!k && !!x && k.l === x.l && k.n.every((v, i) => (x.n[i] || 0) === v);
  }
  // The elevation a sheet belongs to: its letters and first figure. A1, A1.0 and A1.2 are one; A2 is another.
  const level = (no) => { const x = parse(no); return x ? `${x.l}${x.n[0] || 0}` : String(no || ''); };
  // The stacks worth offering: each number with two or more sheets under it, unless it is the same set as its parent.
  function stacks(numbers) {
    const count = new Map();
    for (const no of numbers) {
      const x = parse(no);
      if (!x) continue;
      count.set(x.l, (count.get(x.l) || 0) + 1);
      for (let i = 1; i <= x.n.length; i++) if (i === 1 || x.n[i - 1]) { const key = x.l + x.n.slice(0, i).join('.'); count.set(key, (count.get(key) || 0) + 1); }
    }
    const keys = [...count.keys()].sort((a, b) => compare(a, b) || a.length - b.length);
    const parent = (key) => { const x = parse(key); return !x.n.length ? null : x.l + x.n.slice(0, -1).join('.'); };
    return keys.filter((k) => count.get(k) > 1 && count.get(k) !== count.get(parent(k))).map((key) => ({ key, count: count.get(key) }));
  }
  // The number for a new sheet: the next letter after the last one used, so it starts a set of its own.
  function next(numbers) {
    const used = new Set(numbers.map((n) => (parse(n) || {}).l).filter(Boolean));
    const at = (i) => String.fromCharCode(65 + i);
    const last = [...used].filter((l) => l.length === 1).reduce((m, l) => Math.max(m, l.charCodeAt(0) - 65), -1);
    for (let i = last + 1; i < 26; i++) if (!used.has(at(i))) return at(i);
    for (let i = 0; i < 26; i++) if (!used.has(at(i))) return at(i);
    for (let i = 0; i < 676; i++) { const two = at(Math.floor(i / 26)) + at(i % 26); if (!used.has(two)) return two; }
    return 'Z999';
  }
  // Sheets in the order of a stack, bottom first: by number, then as they were dragged (rect.tier).
  function order(sheets) {
    const list = sheets.slice().sort((a, b) => compare(a.letter, b.letter));
    const has = (s) => Number.isFinite(s.rect && s.rect.tier);
    const moved = list.filter(has).sort((a, b) => a.rect.tier - b.rect.tier);
    return list.map((s) => (has(s) ? moved.shift() : s));
  }
  // The Sheets list as things stack: each under what it lies on, else under the nearest number above it (A1.2 under A1,
  // A1 under A), else under the sheet its bubble is on. Given in the order wanted; returns [{ item, depth }].
  function tree(items, over, bubbled) {
    const stem = (no) => { const x = parse(no), n = x ? x.n.slice() : null; if (!x) return null; while (n.length && !n[n.length - 1]) n.pop(); return { l: x.l, n }; };
    const byNo = new Map();
    for (const s of items) { const x = stem(s.letter); if (x && !byNo.has(x.l + x.n.join('.'))) byNo.set(x.l + x.n.join('.'), s); }
    const above = (s) => {
      const x = stem(s.letter);
      while (x && x.n.length) { x.n.pop(); const p = byNo.get(x.l + x.n.join('.')); if (p && p !== s) return p; }
      return null;
    };
    const kids = new Map(), roots = [], out = [], seen = new Set();
    for (const s of items) { const p = over(s) || above(s) || bubbled(s); if (p && p !== s && items.includes(p)) kids.set(p, (kids.get(p) || []).concat(s)); else roots.push(s); }
    const walk = (s, depth) => { if (seen.has(s)) return; seen.add(s); out.push({ item: s, depth }); (kids.get(s) || []).forEach((k) => walk(k, depth + 1)); };
    roots.concat(items).forEach((s) => walk(s, 0));      // anything that goes round in a ring still shows
    return out;
  }
  // "Show me the A stack", "I want to see the A1 stack", "A one stack". The number asked for, or null.
  function ask(text) {
    const digits = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
    const heard = String(text || '').toLowerCase().replace(/\s+/g, ' ').replace(/\b(bee|sea|dee)\b(?= (?:\S+ )?stack)/g, (m) => ({ bee: 'b', sea: 'c', dee: 'd' }[m]))
      .replace(/\b([a-z]) (one|two|three|four|five|six|seven|eight|nine)\b(?= stack)/g, (m, l, d) => l + digits[d]);
    const no = '([a-z](?: ?\\d{1,3}(?:\\.\\d{1,3}){0,3})?)';
    const m = new RegExp(`(?:\\b(?:see|show|open|view|pull up|bring up)\\b[^.?!]*?|^ ?(?:the )?)\\b${no} stack\\b`).exec(heard);
    return m ? clean(m[1]) : null;
  }

  V.numbers = { parse, clean, compare, inStack, level, stacks, next, order, tree, ask };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
