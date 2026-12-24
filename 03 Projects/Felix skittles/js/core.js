/* Felix skittles: the rules, with no page code. Browser: window.FSK. Node: require(). */
(function (root) {
  'use strict';

  var COLOURS = [
    { id: 'red',    note: 'C', solfa: 'Do',  step: 0, ui: '#f57b71', candy: '#c8192d' },
    { id: 'orange', note: 'D', solfa: 'Re',  step: 2, ui: '#f9a04a', candy: '#f07314' },
    { id: 'yellow', note: 'E', solfa: 'Mi',  step: 4, ui: '#f7d74a', candy: '#fad019' },
    { id: 'green',  note: 'G', solfa: 'Sol', step: 7, ui: '#7cc766', candy: '#3ca532' },
    { id: 'purple', note: 'A', solfa: 'La',  step: 9, ui: '#bd97e0', candy: '#5f2869' }
  ];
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
  function colourOf(r, g, b, warm) {
    var c = hsv(r, g, b), h = c.h, s = c.s, v = c.v;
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

  // RGBA pixels in; candies out. x, y and d (diameter) are all in units of the picture's width.
  // pick: a learned colour chooser (js/model.js). Where it answers undefined, the fixed rules decide.
  function findCandies(data, w, h, pick) {
    data = smooth(data, w, h);
    var warm = warmLimit(data), size = w * h, lab = new Uint8Array(size), i, p;
    for (i = 0, p = 0; i < size; i++, p += 4) {
      var id = pick ? pick(data[p], data[p + 1], data[p + 2]) : undefined;
      if (id === undefined) id = colourOf(data[p], data[p + 1], data[p + 2], warm);
      if (id) lab[i] = INDEX[id] + 1;
    }
    var seen = new Uint8Array(size), stack = new Int32Array(size), blobs = [];
    var minArea = Math.max(40, Math.round(size * 0.0006)), maxArea = size * 0.09;
    function visit(q, k) { if (!seen[q] && lab[q] === k) { seen[q] = 1; stack[top++] = q; } }
    var top = 0;
    for (i = 0; i < size; i++) {
      if (!lab[i] || seen[i]) continue;
      var k = lab[i], n = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      var pix = [];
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
      if (n >= minArea && n <= maxArea && n / (bw * bh) >= 0.45) blobs.push({ k: k, n: n, pix: pix, x: sx / n, y: sy / n, x0: x0, y0: y0, bw: bw, bh: bh });
    }
    if (!blobs.length) return { candies: [], d: 0, warm: warm };
    // Candies are all one size: take the usual size of the round blobs, ignoring crumbs.
    var round = blobs.filter(function (b) { return Math.max(b.bw, b.bh) <= 1.35 * Math.min(b.bw, b.bh); });
    var areas = (round.length ? round : blobs).map(function (b) { return b.n; }).sort(function (a, b) { return a - b; });
    var big = areas[Math.floor(areas.length * 0.8)];
    var typical = median(areas.filter(function (a) { return a >= 0.35 * big; }));
    var out = [];
    blobs.forEach(function (b) {
      if (b.n < 0.45 * typical || b.n > 6 * typical) return;
      var colour = COLOURS[b.k - 1].id, parts = b.n > 1.55 * typical ? Math.max(2, Math.round(b.n / typical)) : 1;
      if (parts > 1) split(b.pix, w, parts).forEach(function (c) { out.push({ x: c[0] / w, y: c[1] / w, colour: colour }); });
      else out.push({ x: b.x / w, y: b.y / w, colour: colour });
    });
    return { candies: out, d: 2 * Math.sqrt(typical / Math.PI) / w, warm: warm };
  }

  // Where middle C sits: the height of the red candy, or of the other candy when there is no red.
  function middleLine(candies) {
    var reds = candies.filter(function (c) { return c.colour === 'red'; });
    return median((reds.length ? reds : candies).map(function (c) { return c.y; }));
  }

  // Left to right is the order; candy one above another plays together.
  // Red is always middle C. Another colour plays just above it, or just below when it sits clearly under the line.
  function arrange(candies, d, opts) {
    opts = opts || {};
    var low = opts.low !== false, lineY = opts.lineY != null ? opts.lineY : middleLine(candies), cols = [], col = null;
    candies.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; }).forEach(function (c) {
      if (!col || c.x - col.x > 0.6 * d) { col = { x: c.x, n: 0, notes: [] }; cols.push(col); }
      col.n++; col.x += (c.x - col.x) / col.n;
      var k = BY_ID[c.colour], isLow = low && c.colour !== 'red' && c.y - lineY > 0.85 * d;
      col.notes.push({ candy: c, colour: c.colour, low: isLow, midi: (isLow ? 48 : 60) + k.step, name: k.note + (isLow ? '3' : '4') });
    });
    return { lineY: lineY, beats: cols.map(function (c) { return c.notes.sort(function (a, b) { return a.midi - b.midi; }); }) };
  }

  var api = { COLOURS: COLOURS, BY_ID: BY_ID, hsv: hsv, colourOf: colourOf, warmLimit: warmLimit, findCandies: findCandies, middleLine: middleLine, arrange: arrange };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FSK = api;
})(this);
