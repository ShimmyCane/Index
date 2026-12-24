/* Drawn crackers: to try the page with no candy, to test the reader, and to redraw a saved tune. */
(function () {
  'use strict';
  var F = window.FSK, W = 900, H = 600, D = 68 / W;

  function at(colour, col, row) { return { colour: colour, x: (149 + col * 86) / W, y: (row ? 365 : 235) / W }; }
  var LIST = [
    { name: 'A little walk', items: ['red', 'orange', 'yellow', 'green', 'purple', 'green', 'yellow', 'red'].map(function (c, i) { return at(c, i, 0); }),
      want: ['C4', 'D4', 'E4', 'G4', 'A4', 'G4', 'E4', 'C4'] },
    { name: 'Low and high', items: [at('red', 0, 0), at('yellow', 1, 0), at('green', 2, 1), at('purple', 3, 1), at('green', 4, 0), at('yellow', 5, 0), at('orange', 6, 1), at('red', 7, 0)],
      want: ['C4', 'E4', 'G3', 'A3', 'G4', 'E4', 'D3', 'C4'] },
    { name: 'Together', items: [at('red', 0, 0), at('yellow', 0, 1), at('orange', 2, 0), at('yellow', 3, 0), at('green', 3, 1), at('green', 5, 0), at('red', 6, 0), at('green', 6, 1)],
      want: ['E3+C4', 'D4', 'G3+E4', 'G4', 'G3+C4'] }
  ];

  // Draw a cracker on a cloth with these candies (x, y in units of the width).
  function draw(canvas, candies, d, aspect) {
    var w = canvas.width = W, h = canvas.height = Math.round(W * (aspect || H / W)), g = canvas.getContext('2d');
    g.fillStyle = '#dfe8ea'; g.fillRect(0, 0, w, h);
    var cx = 30, cy = h * 0.16, cw = w - 60, ch = h * 0.68, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function box(x, y, bw, bh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + bw, y, x + bw, y + bh, r); g.arcTo(x + bw, y + bh, x, y + bh, r); g.arcTo(x, y + bh, x, y, r); g.arcTo(x, y, x + bw, y, r); g.closePath(); }
    g.fillStyle = '#cc985c'; box(cx, cy, cw, ch, 26); g.fill();
    g.fillStyle = 'rgba(140,95,50,.5)';
    for (var i = 0; i < 500; i++) { g.fillRect(cx + 8 + rnd() * (cw - 16), cy + 8 + rnd() * (ch - 16), 3, 3); }
    g.strokeStyle = 'rgba(140,95,50,.6)'; g.lineWidth = 4; g.setLineDash([3, 12]);
    g.beginPath(); g.moveTo(w / 2, cy + 8); g.lineTo(w / 2, cy + ch - 8); g.stroke(); g.setLineDash([]);
    var r = d * w / 2;
    candies.forEach(function (c) {
      var x = c.x * w, y = c.y * w;
      g.fillStyle = 'rgba(90,55,25,.35)'; g.beginPath(); g.arc(x + 4, y + 6, r, 0, 7); g.fill();
      g.fillStyle = F.BY_ID[c.colour].candy; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.17, -0.6, 0, 7); g.fill();
    });
    return canvas;
  }
  window.FSKSamples = { list: LIST, d: D, aspect: H / W, draw: draw };
})();
