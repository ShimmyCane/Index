/* Felix skittles: the rules, with no page code. Browser: window.FSK. Node: require(). */
(function (root) {
  'use strict';

  var COLOURS = [
    { id: 'red',    note: 'C', solfa: 'Do',  step: 0, ui: '#f57b71', candy: '#c8192d' },
    { id: 'orange', note: 'D', solfa: 'Re',  step: 2, ui: '#f9a04a', candy: '#f07314' },
    { id: 'yellow', note: 'E', solfa: 'Mi',  step: 4, ui: '#f7d74a', candy: '#fad019' },
    { id: 'green',  note: 'G', solfa: 'Sol', step: 7, ui: '#7cc766', candy: '#3ca532' },
    { id: 'purple', note: 'A', solfa: 'La',  step: 9, ui: '#bd97e0', candy: '#5f2869' },
    { id: 'blue',   note: 'A', solfa: 'La',  step: 9,  ui: '#7fb2ee', candy: '#1f6fd0' },
    { id: 'brown',  note: 'C', solfa: 'high Do', step: 12, ui: '#c79a78', candy: '#4a2a1a' },
    { id: 'lime',   note: 'F', solfa: 'Fa',  step: 5,  ui: '#c5e063', candy: '#8fd414' },
    { id: 'teal',   note: 'A', solfa: 'La',  step: 9,  ui: '#6fd6cf', candy: '#10a9a0' },
    { id: 'pink',   note: 'D', solfa: 'high Re', step: 14, ui: '#f7a6cd', candy: '#ef4f9c' },
    { id: 'any',    note: '?', solfa: '',    step: 0,  ui: '#a9c4e0', candy: '#3a6ea5' }
  ];
  // What is being read. 'shapes' ignores colour: the height of each thing is its note.
  var MODES = {
    skittles: { name: 'Skittles', colours: ['red', 'orange', 'yellow', 'green', 'blue', 'purple'] },
    mms: { name: "M&M's", colours: ['red', 'orange', 'yellow', 'green', 'blue', 'brown'] },
    colour: { name: 'Surprise me: colours', colours: ['red', 'orange', 'yellow', 'lime', 'green', 'teal', 'blue', 'purple', 'pink'],
      // with this many colours, the rainbow climbs the whole scale: blue is B and purple the high C
      steps: { teal: 9, blue: 11, purple: 12 } },
    shapes: { name: 'Surprise me: shapes', colours: ['any'] }
  };
  var PENTA = [0, 2, 4, 7, 9], LETTER = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
  // Steps above middle C for a colour in this mode.
  function stepOf(id, mode) {
    var over = mode && MODES[mode].steps;
    return over && id in over ? over[id] : BY_ID[id].step;
  }
  var BY_ID = {}, INDEX = {};
  COLOURS.forEach(function (c, i) { BY_ID[c.id] = c; INDEX[c.id] = i; });

  function hsv(r, g, b) {
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d + 6) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: max ? d / max : 0, v: max / 255 };
  }
  function median(list) {
    if (!list.length) return 0;
    var a = list.slice().sort(function (x, y) { return x - y; }), m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  // The colour of one pixel, or null. warm = how vivid orange and yellow must be to stand out from the background.
  // The hue limits come from real photos: orange reads quite red on a phone, and purple candy can look maroon.
  function colourOf(r, g, b, warm, mode) {
    var c = hsv(r, g, b), h = c.h, s = c.s, v = c.v;
    if (mode === 'colour') {   // the in-between colours, each its own note
      if (h >= 62 && h < 90) return s > 0.45 && v > 0.35 ? 'lime' : null;
      if (h >= 160 && h < 195) return s > 0.45 && v > 0.25 ? 'teal' : null;
      if (h >= 250 && h < 305) return s > 0.3 && v > 0.12 ? 'purple' : null;
      if (h >= 305 && h < 345 && v >= 0.6) return s > 0.35 ? 'pink' : null;
    }
    if (h >= 170 && h < 250) return s > 0.45 && v > 0.2 ? 'blue' : null;
    if (mode === 'mms') {   // no purple M&M: what is dark and warm is brown
      if ((h < 40 || h >= 345) && v < 0.42) return s > 0.3 && v > 0.08 ? 'brown' : null;
      if (h >= 250 && h < 335) return null;
    }
    if (h >= 70 && h < 170) return s > 0.45 && v > 0.16 ? 'green' : null;
    if (h >= 250 && h < 345) {
      if (v < 0.6) return s > 0.3 && v > 0.12 ? 'purple' : null;
      return h >= 335 && s > 0.6 ? 'red' : null;
    }
    if (h >= 345 || h < 22) {
      if (v < 0.32) return s > 0.3 && v > 0.08 ? 'purple' : null;
      if (h >= 345 || h < 7) return s > 0.6 ? 'red' : null;
    }
    if (h < 35) return s > warm && v > 0.5 ? 'orange' : null;
    if (h < 70) return s > warm && v > 0.5 ? 'yellow' : null;
    return null;
  }
  // A graham cracker or a wooden table is tan. Measure how vivid the tan is, and ask candy to be more vivid.
  function warmLimit(data) {
    var tan = [], n = 0;
    for (var i = 0; i < data.length; i += 16) {
      n++;
      var c = hsv(data[i], data[i + 1], data[i + 2]);
      if (c.h >= 15 && c.h < 48 && c.s > 0.3 && c.s < 0.75 && c.v > 0.35) tan.push(c.s);
    }
    return tan.length < n * 0.1 ? 0.6 : Math.min(0.78, Math.max(0.62, median(tan) + 0.14));
  }
  // Average each pixel with its neighbours: takes out screen stripes, grain and sharp glints.
  function smooth(data, w, h) {
    var tmp = new Uint8ClampedArray(data.length), out = new Uint8ClampedArray(data.length);
    function pass(src, dst, step, len, lines, lineStep) {
      for (var j = 0; j < lines; j++) for (var c = 0; c < 3; c++) {
        var at = j * lineStep + c, sum = 0, n = 0, i;
        for (i = 0; i <= 2 && i < len; i++) { sum += src[at + i * step]; n++; }
        for (i = 0; i < len; i++) {
          dst[at + i * step] = sum / n;
          if (i + 3 < len) { sum += src[at + (i + 3) * step]; n++; }
          if (i - 2 >= 0) { sum -= src[at + (i - 2) * step]; n--; }
        }
      }
    }
    pass(data, tmp, 4, w, h, w * 4);
    pass(tmp, out, w * 4, h, w, 4);
    return out;
  }

  // Several candies of one colour touching: share the patch's pixels out between that many centres.
  function split(pix, w, parts) {
    var sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, n = pix.length, i;
    for (i = 0; i < n; i++) { sx += pix[i] % w; sy += (pix[i] / w) | 0; }
    sx /= n; sy /= n;
    for (i = 0; i < n; i++) { var dx = pix[i] % w - sx, dy = ((pix[i] / w) | 0) - sy; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
    var a = 0.5 * Math.atan2(2 * xy, xx - yy), len = 2 * Math.sqrt(Math.max(xx, yy) / n), c = [];
    for (i = 0; i < parts; i++) { var f = (i + 0.5) / parts * 2 - 1; c.push([sx + Math.cos(a) * f * len, sy + Math.sin(a) * f * len]); }
    for (var round = 0; round < 8; round++) {
      var sum = c.map(function () { return [0, 0, 0]; });
      for (i = 0; i < n; i++) {
        var x = pix[i] % w, y = (pix[i] / w) | 0, best = 0, near = Infinity;
        for (var j = 0; j < c.length; j++) { var d = (x - c[j][0]) * (x - c[j][0]) + (y - c[j][1]) * (y - c[j][1]); if (d < near) { near = d; best = j; } }
        sum[best][0] += x; sum[best][1] += y; sum[best][2]++;
      }
      c = sum.map(function (s, j) { return s[2] ? [s[0] / s[2], s[1] / s[2]] : c[j]; });
    }
    return c;
  }

  // Patches of touching pixels with the same label (1, 2, ...), leaving out specks and very big areas.
  function patches(lab, w, h) {
    var size = w * h, seen = new Uint8Array(size), stack = new Int32Array(size), blobs = [], top = 0, i;
    var minArea = Math.max(40, Math.round(size * 0.0006)), maxArea = size * 0.09;
    function visit(q, k) { if (!seen[q] && lab[q] === k) { seen[q] = 1; stack[top++] = q; } }
    for (i = 0; i < size; i++) {
      if (!lab[i] || seen[i]) continue;
      var k = lab[i], n = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, pix = [];
      seen[i] = 1; stack[top++] = i;
      while (top) {
        var q = stack[--top], x = q % w, y = (q - x) / w;
        pix.push(q); n++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0) visit(q - 1, k);
        if (x < w - 1) visit(q + 1, k);
        if (y > 0) visit(q - w, k);
        if (y < h - 1) visit(q + w, k);
      }
      var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (n >= minArea && n <= maxArea && n / (bw * bh) >= 0.45) blobs.push({ k: k, n: n, pix: pix, x: sx / n, y: sy / n, bw: bw, bh: bh });
    }
    return blobs;
  }
  // The things are all about one size: take the usual size of the round ones, ignoring crumbs.
  function usualSize(blobs) {
    var round = blobs.filter(function (b) { return Math.max(b.bw, b.bh) <= 1.35 * Math.min(b.bw, b.bh); });
    var areas = (round.length ? round : blobs).map(function (b) { return b.n; }).sort(function (a, b) { return a - b; });
    var big = areas[Math.floor(areas.length * 0.8)];
    return median(areas.filter(function (a) { return a >= 0.35 * big; }));
  }

  // RGBA pixels in; candies out. x, y and d (diameter) are all in units of the picture's width.
  // pick: a learned colour chooser (js/model.js). Where it answers undefined, the fixed rules decide.
  function findCandies(data, w, h, pick, mode) {
    data = smooth(data, w, h);
    var warm = warmLimit(data), size = w * h, lab = new Uint8Array(size), i, p;
    var want = MODES[mode || 'skittles'].colours;
    for (i = 0, p = 0; i < size; i++, p += 4) {
      var id = pick ? pick(data[p], data[p + 1], data[p + 2]) : undefined;
      if (id === undefined) id = colourOf(data[p], data[p + 1], data[p + 2], warm, mode);
      if (id && want.indexOf(id) >= 0) lab[i] = INDEX[id] + 1;
    }
    var blobs = patches(lab, w, h);
    if (!blobs.length) return { candies: [], d: 0, warm: warm };
    var typical = usualSize(blobs), out = [];
    blobs.forEach(function (b) {
      if (b.n < 0.45 * typical || b.n > 6 * typical) return;
      var colour = COLOURS[b.k - 1].id, parts = b.n > 1.55 * typical ? Math.max(2, Math.round(b.n / typical)) : 1;
      if (parts > 1) split(b.pix, w, parts).forEach(function (c) { out.push({ x: c[0] / w, y: c[1] / w, colour: colour }); });
      else out.push({ x: b.x / w, y: b.y / w, colour: colour });
    });
    return { candies: out, d: 2 * Math.sqrt(typical / Math.PI) / w, warm: warm };
  }

  // Average blocks of f x f pixels: screen stripes and grain disappear, shapes stay.
  function shrink(data, w, h, f) {
    var sw = Math.floor(w / f), sh = Math.floor(h / f), out = new Uint8ClampedArray(sw * sh * 4);
    for (var y = 0; y < sh; y++) for (var x = 0; x < sw; x++) for (var c = 0; c < 4; c++) {
      var sum = 0;
      for (var j = 0; j < f; j++) for (var i = 0; i < f; i++) sum += data[((y * f + j) * w + x * f + i) * 4 + c];
      out[(y * sw + x) * 4 + c] = sum / (f * f);
    }
    return { data: out, w: sw, h: sh };
  }

  // Anything small that stands out from what is around it, whatever its colour.
  function findShapes(data, w, h) {
    var small = shrink(data, w, h, Math.max(1, Math.round(Math.max(w, h) / 320)));
    data = smooth(small.data, small.w, small.h); w = small.w; h = small.h;
    var size = w * h, R = Math.round(Math.max(w, h) * 0.09), W = w + 1, i, x, y, c;
    var sums = [0, 1, 2].map(function () { return new Float64Array(W * (h + 1)); });
    for (y = 0; y < h; y++) for (c = 0; c < 3; c++) {
      var row = 0;
      for (x = 0; x < w; x++) { row += data[(y * w + x) * 4 + c]; sums[c][(y + 1) * W + x + 1] = sums[c][y * W + x + 1] + row; }
    }
    var diff = new Uint8Array(size), hist = new Uint32Array(256);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var xa = Math.max(0, x - R), xb = Math.min(w, x + R + 1), ya = Math.max(0, y - R), yb = Math.min(h, y + R + 1), d2 = 0;
      for (c = 0; c < 3; c++) {
        var s = sums[c], mean = (s[yb * W + xb] - s[ya * W + xb] - s[yb * W + xa] + s[ya * W + xa]) / ((xb - xa) * (yb - ya));
        var d = data[(y * w + x) * 4 + c] - mean; d2 += d * d;
      }
      hist[diff[y * w + x] = Math.min(255, Math.sqrt(d2))]++;
    }
    // Split "same as around it" from "stands out" where the two groups differ most (Otsu).
    var total = 0, below = 0, sumBelow = 0, best = 0, cut = 45;
    for (i = 0; i < 256; i++) total += i * hist[i];
    for (i = 0; i < 256; i++) {
      below += hist[i]; sumBelow += i * hist[i];
      if (!below || below === size) continue;
      var gap = sumBelow / below - (total - sumBelow) / (size - below), score = below * (size - below) * gap * gap;
      if (score > best) { best = score; cut = i; }
    }
    cut = Math.min(90, Math.max(70, cut));   // 70: screen stripes and grain stay below it
    // A small patch of "same as around it" wholly inside a thing is part of the thing (a flat face, a glint).
    // Big ones are not: the edge of a cracker stands out all the way round, and its middle is still background.
    var lab = new Uint8Array(size), seen = new Uint8Array(size), stack = new Int32Array(size), holeMax = size * 0.006, top = 0;
    function visit(q) { if (!seen[q] && diff[q] <= cut) { seen[q] = 1; stack[top++] = q; } }
    for (i = 0; i < size; i++) lab[i] = diff[i] > cut ? 1 : 0;
    for (i = 0; i < size; i++) {
      if (lab[i] || seen[i]) continue;
      var hole = [], edge = false;
      visit(i);
      while (top) {
        var q = stack[--top], qx = q % w;
        if (hole.length <= holeMax) hole.push(q);
        if (qx === 0 || qx === w - 1 || q < w || q >= size - w) edge = true;
        if (qx > 0) visit(q - 1); if (qx < w - 1) visit(q + 1); if (q >= w) visit(q - w); if (q < size - w) visit(q + w);
      }
      if (!edge && hole.length <= holeMax) hole.forEach(function (q) { lab[q] = 1; });
    }
    var blobs = patches(lab, w, h).filter(function (b) { return Math.max(b.bw, b.bh) <= 3 * Math.min(b.bw, b.bh); });
    if (!blobs.length) return { candies: [], d: 0 };
    var typical = usualSize(blobs);
    var out = blobs.filter(function (b) { return b.n >= 0.4 * typical && b.n <= 4 * typical; })
      .map(function (b) { return { x: b.x / w, y: b.y / w, colour: 'any' }; });
    return { candies: out, d: 2 * Math.sqrt(typical / Math.PI) / w };
  }

  // ---- a tune as short text, for a link. Beats are lists of midi numbers; an empty list is a rest.
  // "110-o.sv._.o": speed, then one group per beat. Each character is a note (midi 36 upward), _ is a rest.
  var CODE = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  var MAX_BEATS = 600;
  function encodeTune(beats, tempo) {
    var end = beats.length;
    while (end && !beats[end - 1].length) end--;   // rests at the end say nothing
    return tempo + '-' + beats.slice(0, Math.min(end, MAX_BEATS)).map(function (notes) {
      return notes.length ? notes.map(function (m) { return CODE.charAt(m - 36); }).join('') : '_';
    }).join('.');
  }
  // Anyone can type a link, so anything odd gives null.
  function decodeTune(text) {
    var m = /^(\d{2,3})-([0-9A-Za-z_.]+)$/.exec(text || '');
    if (!m || +m[1] < 40 || +m[1] > 240) return null;
    var groups = m[2].split('.');
    if (groups.length > MAX_BEATS || !groups.every(function (g) { return /^(_|[0-9A-Za-z]{1,8})$/.test(g); })) return null;
    var beats = groups.map(function (g) { return g === '_' ? [] : g.split('').map(function (c) { return 36 + CODE.indexOf(c); }); });
    if (!beats.every(function (b) { return b.every(function (n) { return n <= 84; }); })) return null;
    return { tempo: +m[1], beats: beats };
  }
  // How to show a note that did not come from a candy: the mode's colour for it, if it has one.
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function noteOf(midi, mode) {
    var colour = mode === 'shapes' ? 'any' : MODES[mode || 'skittles'].colours.filter(function (id) { return stepOf(id, mode || 'skittles') % 12 === midi % 12; })[0];
    var letter = NAMES[midi % 12];
    return { midi: midi, colour: colour || 'any', letter: letter, mark: midi < 60 ? '▾' : midi >= 72 ? '▴' : '', name: letter + (Math.floor(midi / 12) - 1) };
  }

  function read(data, w, h, mode) { return mode === 'shapes' ? findShapes(data, w, h) : findCandies(data, w, h, null, mode); }

  // Where middle C sits: the height of the red candy, or of the other candy when there is no red.
  function middleLine(candies) {   // with no red (or no colours), the middle height of everything
    var reds = candies.filter(function (c) { return c.colour === 'red'; });
    return median((reds.length ? reds : candies).map(function (c) { return c.y; }));
  }

  // Left to right is the order; candy one above another plays together.
  // Red is always middle C. Another colour plays just above it, or just below when it sits clearly under the line.
  function arrange(candies, d, opts) {
    opts = opts || {};
    var low = opts.low !== false, lineY = opts.lineY != null ? opts.lineY : middleLine(candies), cols = [], col = null;
    // Shapes: one step up the scale for each 0.7 of a thing's size above the line, squeezed to fit two octaves.
    var reach = 0;
    candies.forEach(function (c) { if (c.colour === 'any') reach = Math.max(reach, Math.abs(lineY - c.y) / (0.7 * d)); });
    var squeeze = reach > 5 ? 5 / reach : 1;
    candies.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; }).forEach(function (c) {
      if (!col || c.x - col.x > 0.6 * d) { col = { x: c.x, n: 0, notes: [] }; cols.push(col); }
      col.n++; col.x += (c.x - col.x) / col.n;
      var k = BY_ID[c.colour], isLow, midi;
      if (c.colour === 'any') {
        var n = Math.max(-5, Math.min(5, Math.round((lineY - c.y) / (0.7 * d) * squeeze)));
        midi = 60 + 12 * Math.floor(n / 5) + PENTA[((n % 5) + 5) % 5]; isLow = midi < 60;
      } else {
        isLow = low && c.colour !== 'red' && c.y - lineY > 0.85 * d;
        midi = 60 + stepOf(c.colour, opts.mode) - (isLow ? 12 : 0);
      }
      var letter = LETTER[midi % 12];
      col.notes.push({ candy: c, colour: c.colour, low: isLow, midi: midi, letter: letter, mark: isLow ? '▾' : midi >= 72 ? '▴' : '', name: letter + (Math.floor(midi / 12) - 1) });
    });
    return { lineY: lineY, beats: cols.map(function (c) { return c.notes.sort(function (a, b) { return a.midi - b.midi; }); }) };
  }

  var api = { COLOURS: COLOURS, BY_ID: BY_ID, hsv: hsv, colourOf: colourOf, warmLimit: warmLimit, findCandies: findCandies, findShapes: findShapes, read: read, encodeTune: encodeTune, decodeTune: decodeTune, noteOf: noteOf, MODES: MODES, stepOf: stepOf, LETTER: LETTER, middleLine: middleLine, arrange: arrange };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FSK = api;
})(this);
