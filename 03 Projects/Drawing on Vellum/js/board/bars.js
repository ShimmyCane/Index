/* Drawing on Vellum: the frame round a sheet: its name bar, its edge, and the thickness of a stack or a print set. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const INK = '#2d2a26',
    SOFT = '#6a645b',
    SUN = '#ffe3a3',
    CARD = '#fbf8ef',
    HAIR = 'rgba(74, 66, 50, .5)';
  const cut = new Map(); // words already shortened: they are asked for at every painting
  function shorten(c, text, font, room) {
    const key = `${font}|${Math.round(room)}|${text}`,
      had = cut.get(key);
    if (had !== undefined) return had;
    let out = text;
    if (c.measureText(text).width > room) {
      let lo = 0,
        hi = text.length;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (c.measureText(`${text.slice(0, m)}…`).width <= room) lo = m;
        else hi = m - 1;
      }
      out = lo ? `${text.slice(0, lo).trimEnd()}…` : '';
    }
    if (cut.size > 3000) cut.clear();
    cut.set(key, out);
    return out;
  }
  // The sheets under the top one, seen at the right and below. many: how many are drawn.
  function pile(c, f, z, many) {
    for (let i = Math.min(many, 3); i > 0; i--) {
      const o = i * Math.min(Math.max(1.6, 4 * z), 5);
      c.fillStyle = i % 2 ? '#e9e4d6' : '#f5f1e6';
      c.strokeStyle = 'rgba(74, 66, 50, .4)';
      c.lineWidth = 0.8;
      c.fillRect(f.x + o, f.y + o, f.w, f.h);
      c.strokeRect(f.x + o, f.y + o, f.w, f.h);
    }
  }
  // What the sheet throws on the table: hardly anything, unless it is being carried.
  function shadow(c, f, z, lifted) {
    c.save();
    if (lifted) {
      c.shadowColor = 'rgba(35, 45, 36, .35)';
      c.shadowBlur = 22;
      c.shadowOffsetY = 9;
      c.fillStyle = CARD;
      c.fillRect(f.x, f.y, f.w, f.h);
    } else {
      const o = Math.min(Math.max(1, 3 * z), 3);
      c.fillStyle = 'rgba(45, 60, 48, .12)';
      c.fillRect(f.x, f.y + o, f.w + o * 0.6, f.h);
    }
    c.restore();
  }
  function arrow(c, f, folded, wide) {
    const x = f.x + f.w - wide / 2,
      y = f.y + f.bar / 2,
      r = Math.min(Math.max(f.bar * 0.17, 3), 7);
    c.strokeStyle = INK;
    c.lineWidth = Math.max(1.5, r * 0.32);
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    if (folded) {
      c.moveTo(x - r * 0.5, y - r);
      c.lineTo(x + r * 0.5, y);
      c.lineTo(x - r * 0.5, y + r);
    } else {
      c.moveTo(x - r, y - r * 0.5);
      c.lineTo(x, y + r * 0.5);
      c.lineTo(x + r, y - r * 0.5);
    }
    c.stroke();
  }
  // how: { on: in use, name, note, z }
  function bar(c, s, f, how) {
    const { on, z } = how,
      wide = V.camera.foldWide(f),
      size = Math.min(Math.max(15 * z, 9.5), 18),
      mid = f.y + f.bar / 2 + size * 0.04;
    c.fillStyle = on ? SUN : CARD;
    c.fillRect(f.x, f.y, f.w, f.bar);
    c.strokeStyle = HAIR;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(f.x, f.y + f.bar);
    c.lineTo(f.x + f.w, f.y + f.bar);
    c.stroke();
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    let left = f.x + Math.min(Math.max(10 * z, 5), 12),
      room = f.x + f.w - wide - left - 4;
    if (s.number) {
      const font = `700 ${size * 1.12}px Georgia, "Times New Roman", serif`;
      c.font = font;
      c.fillStyle = INK;
      const text = shorten(c, s.number, font, room),
        w = c.measureText(text).width + size * 0.7;
      c.fillText(text, left, mid);
      left += w;
      room -= w;
    }
    const font = `${on ? 600 : 500} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    if (how.note && room > size * 14) {
      c.font = `400 ${size * 0.85}px system-ui, sans-serif`;
      c.fillStyle = SOFT;
      c.textAlign = 'right';
      const w = c.measureText(how.note).width;
      c.fillText(how.note, f.x + f.w - wide - 4, mid);
      c.textAlign = 'left';
      room -= w + size;
    }
    if (how.name && room > size * 1.5) {
      c.font = font;
      c.fillStyle = on || !s.number ? INK : SOFT;
      c.fillText(shorten(c, how.name, font, room), left, mid);
    }
    if (wide) arrow(c, f, f.folded, wide);
    c.textBaseline = 'alphabetic';
  }
  function edge(c, f, on) {
    c.strokeStyle = on ? INK : HAIR;
    c.lineWidth = on ? 2 : 1;
    c.strokeRect(f.x, f.y, f.w, f.h);
  }
  // Two small marks outside the lower corners: pull one to stretch the sheet.
  function corners(c, f) {
    if (f.folded || f.w < 160) return;
    c.save();
    c.strokeStyle = INK;
    c.lineWidth = 2.5;
    c.lineCap = c.lineJoin = 'round';
    c.globalAlpha = 0.7;
    const y = f.y + f.h + 7,
      a = 13;
    c.beginPath();
    c.moveTo(f.x - 7, y - a);
    c.lineTo(f.x - 7, y);
    c.lineTo(f.x - 7 + a, y);
    c.moveTo(f.x + f.w + 7, y - a);
    c.lineTo(f.x + f.w + 7, y);
    c.lineTo(f.x + f.w + 7 - a, y);
    c.stroke();
    c.restore();
  }
  V.bars = { pile, shadow, bar, edge, corners };
})(window);
