/* Drawing on Vellum: files read as pictures, for the pages of a print set and for pictures on a sheet. Two are read at a
   time, the one asked for last first; what is decoded is kept to a budget, and the longest unused goes first. The rules
   are pure (tests/test_prints.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MB = 1024 * 1024,
    BUDGET = 200 * MB,
    TINY = 500,
    AT_ONCE = 2,
    AGAIN = 15000;
  // A print page is kept in three sizes: [suffix, long side in pixels, JPEG quality], the smallest first.
  const TIERS = [
    ['-t', 320, 0.7],
    ['-s', 1200, 0.78],
    ['', 4500, 0.82],
  ];
  // The smallest that is sharp at this many screen pixels on its long side.
  const tierFor = (px) => (px <= 420 ? 0 : px <= 1500 ? 1 : 2);
  // Which to forget, the longest unused first: [{ key, bytes, seen, tiny }] -> keys. Nothing in use now (seen >= now) goes.
  function evict(list, now, budget, tinyMost) {
    let held = list.reduce((n, e) => n + (e.tiny ? 0 : e.bytes), 0),
      tiny = list.filter((e) => e.tiny).length;
    const out = [];
    for (const e of list.slice().sort((a, b) => a.seen - b.seen)) {
      if (e.seen >= now || (e.tiny ? tiny <= tinyMost : held <= budget)) continue;
      if (e.tiny) tiny--;
      else held -= e.bytes;
      out.push(e.key);
    }
    return out;
  }
  V.tiers = { TIERS, BUDGET, tierFor, evict };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = V;
    return;
  }

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  async function decode(blob, most) {
    let src;
    if (root.createImageBitmap) src = await root.createImageBitmap(blob);
    else {
      const url = URL.createObjectURL(blob);
      try {
        src = new Image();
        src.src = url;
        await src.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const k = most / Math.max(src.width, src.height);
    if (!(k < 0.8)) return src;
    const small = canvas(src.width * k, src.height * k),
      c = small.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(src, 0, 0, small.width, small.height);
    if (src.close) src.close();
    return small;
  }

  // get(id): a Blob, or a Promise of one. changed(): something has been read, so paint again.
  V.createImages = function (o) {
    const all = new Map(),
      waiting = [];
    let reading = 0,
      clock = 1;
    function ask(key, id, most, tiny) {
      let e = all.get(key);
      if (!e || (e.state === 'missing' && Date.now() - e.at > AGAIN)) {
        all.set(key, (e = { key, id, most, tiny, state: 'waiting', bytes: 0 }));
        waiting.push(e);
        Promise.resolve().then(pump);
      }
      e.seen = clock;
      return e;
    }
    function pump() {
      while (reading < AT_ONCE && waiting.length) {
        waiting.sort((a, b) => a.seen - b.seen);
        const e = waiting.pop();
        if (all.get(e.key) !== e) continue;
        if (e.seen < clock - 40) {
          all.delete(e.key);
          continue;
        } // it has left the screen
        reading++;
        Promise.resolve(e.id)
          .then(o.get)
          .then((blob) => {
            if (!blob) throw new Error('not here');
            return decode(blob, e.most);
          })
          .then(
            (src) => {
              if (all.get(e.key) !== e) {
                if (src.close) src.close();
                return;
              }
              Object.assign(e, { src, state: 'ready', bytes: src.width * src.height * 4 });
              trim();
            },
            () => Object.assign(e, { state: 'missing', at: Date.now() }),
          )
          .finally(() => {
            reading--;
            pump();
            o.changed();
          });
      }
    }
    function forget(key) {
      const e = all.get(key);
      all.delete(key);
      if (e && e.src && e.src.close) e.src.close();
    }
    const trim = () =>
      evict(
        [...all.values()].filter((e) => e.src),
        clock,
        BUDGET,
        TINY,
      ).forEach(forget);
    const ready = (key) => {
      const e = all.get(key);
      return !!e && e.state === 'ready';
    };
    return {
      tick() {
        clock++;
      }, // once for each painting of the board
      ready,
      // A page at `px` screen pixels: the size that is sharp there, or what is already here until it is read.
      page(id, px) {
        const want = tierFor(px),
          e = ask(id + TIERS[want][0], id + TIERS[want][0], TIERS[want][1], !want);
        if (e.src) return { src: e.src, best: true, key: e.key, state: e.state };
        const stand = [2, 1, 0].find((t) => ready(id + TIERS[t][0]));
        if (stand !== undefined) {
          const s = all.get(id + TIERS[stand][0]);
          s.seen = clock;
          return { src: s.src, best: false, key: e.key, state: e.state };
        }
        if (want) ask(`${id}-t`, `${id}-t`, TIERS[0][1], true);
        return { src: null, best: false, key: e.key, state: e.state };
      },
      // A picture on a sheet: read small, and whole only when it is shown large.
      picture(id, px) {
        const small = ask(`${id}@s`, id, 1100, false);
        if (px <= 1300 || !small.src) return { src: small.src, best: !!small.src, key: small.key, state: small.state };
        const big = ask(`${id}@l`, id, 4096, false);
        return big.src ? { src: big.src, best: true, key: big.key, state: big.state } : { src: small.src, best: big.state === 'missing', key: big.key, state: big.state };
      },
      forget(id) {
        for (const key of [...all.keys()]) if (key === id || key.startsWith(`${id}@`) || key.startsWith(`${id}-`)) forget(key);
      },
      clear() {
        waiting.length = 0;
        for (const key of [...all.keys()]) forget(key);
      },
      held: () => [...all.values()].reduce((n, e) => n + e.bytes, 0),
      count: () => all.size,
      waiting: () => waiting.length + reading,
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
