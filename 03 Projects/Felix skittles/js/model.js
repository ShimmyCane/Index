/* A colour model learned from photos (tools/learn.js). Browser: window.FSKModel. Node: require(). */
(function (root) {
  'use strict';

  // A pixel as a point: hue around a circle, further out the more vivid it is, and brightness.
  function features(r, g, b) {
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, h = 0;
    if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    var s = max ? d / max : 0, a = h * Math.PI / 3;
    return [s * Math.cos(a), s * Math.sin(a), max / 255];
  }

  // The cracker is in every picture, so use it to cancel the colour of the light: scale each
  // picture until its cracker looks like this one. No tan found (another background): leave it.
  var CRACKER = [204, 152, 92];
  function gains(data) {
    var tan = [[], [], []], n = 0;
    for (var p = 0; p < data.length; p += 28) {
      n++;
      var r = data[p], g = data[p + 1], b = data[p + 2], f = features(r, g, b);
      var s = Math.hypot(f[0], f[1]), h = (Math.atan2(f[1], f[0]) * 180 / Math.PI + 360) % 360;
      if (h >= 12 && h < 50 && s > 0.25 && s < 0.82 && f[2] > 0.3) { tan[0].push(r); tan[1].push(g); tan[2].push(b); }
    }
    if (tan[0].length < n * 0.1) return [1, 1, 1];
    return tan.map(function (list, k) {
      list.sort(function (x, y) { return x - y; });
      return Math.min(1.8, Math.max(0.7, CRACKER[k] / list[list.length >> 1]));
    });
  }

  // model = { classes: [{ id: 'red' | ... | 'other', clusters: [{ w, mean: [3], vary: [3] }] }] }
  // Returns pick(r, g, b) for one picture: a colour id, null (background), or undefined (never seen
  // anything like it). Read from a table of 32 x 32 x 32 colours. k = gains(picture).
  function picker(model, k) {
    k = k || [1, 1, 1];
    var table = new Uint8Array(32768);
    for (var i = 0; i < 32768; i++) {
      var f = features((i >> 10) * 8 + 4, ((i >> 5) & 31) * 8 + 4, (i & 31) * 8 + 4), best = -Infinity, who = 0, far = 0;
      model.classes.forEach(function (cls, n) {
        cls.clusters.forEach(function (c) {
          var dist = 0, spread = 0;
          for (var j = 0; j < 3; j++) { var z = f[j] - c.mean[j]; dist += z * z / c.vary[j]; spread += Math.log(c.vary[j]); }
          var score = Math.log(c.w) - (dist + spread) / 2;
          if (score > best) { best = score; who = n + 1; far = dist; }
        });
      });
      table[i] = far > 25 ? 0 : who;   // 0: unlike anything seen
    }
    return function (r, g, b) {
      r = Math.min(255, r * k[0]) | 0; g = Math.min(255, g * k[1]) | 0; b = Math.min(255, b * k[2]) | 0;
      var n = table[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)];
      if (!n) return undefined;
      return model.classes[n - 1].id === 'other' ? null : model.classes[n - 1].id;
    };
  }

  var api = { features: features, gains: gains, picker: picker };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FSKModel = api;
})(this);
