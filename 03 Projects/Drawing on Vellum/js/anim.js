/* Drawing on Vellum: the animation. It plays inside a 3-D view, in the view's own frame on the board; with that view
   maximized it fills the screen and shows every control. A skate model goes round a track on the ice, one copy per
   foot (feeders and bikes: js/anim_modes.js) (three.js r160). The model is any version of the invention; the track is
   the figure 8, or a track sheet (rect.track). Each foot pushes, lifts its blade off the ice, swings it and sets it
   down. Nothing here writes the model. js/app.js says where it goes on every paint (place). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  const LAP_SECONDS = 18;     // one lap of the figure 8; a longer track takes longer, at the same speed
  const PUSHES = 8;           // pushes in a lap of the figure 8, for each foot: long, strong strokes
  const EIGHT = 917;          // the length of the figure 8, in inches
  const ROOM = 300;           // a track drawn smaller than this across is enlarged, so a skater fits on it
  const STANCE = 3.2;         // the two skates side by side, this far either side of the skater's centre line
  const PUSH_OUT = 6;         // how far a pushing skate runs out to the side on the ice
  const TIGHT = 70;           // on a curve tighter than this radius the push is shorter, so a small loop stays round
  const LIFT = 14;            // how high the free skate lifts off the ice in its swing (inches; the boot is 12)
  const KICK = 10;            // how far back it sweeps at the top of the swing
  const LEAN = 8;             // the skater leans into a curve: lean = curvature * LEAN, up to LEAN_MAX radians
  const LEAN_MAX = 0.32;
  const VERSION_GAP = 0.04;   // each version after the first is this far behind, so they can be told apart
  const ON_ICE = 0.55;        // the part of a push on the ice; the rest is the swing, with the blade off the ice
  const LAP_POINTS = 720;
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const frac = (x) => x - Math.floor(x);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // The figure 8, shaped as it is drawn on sheet G: two round lobes, joined by two straight diagonals that cross in
  // the middle. Each line runs tangent into its circle, so there is no corner anywhere. It starts at the crossing.
  const LOBE = 70;            // radius of a lobe: the eight is some 27 feet long, big beside a skate
  const APARTNESS = 92;       // from the crossing to the centre of each lobe (more than LOBE, or nothing crosses)
  function sampleFigure8() {
    const R = LOBE, c = APARTNESS, t = Math.sqrt(c * c - R * R);
    const cos = t / c, sin = R / c, beta = Math.acos(R / c);
    const line = (a, b) => ({ len: dist(a, b), at: (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] });
    const arc = (cx, from, to) => ({ len: R * Math.abs(to - from), at: (u) => { const q = from + (to - from) * u; return [cx + R * Math.cos(q), R * Math.sin(q)]; } });
    const x = t * cos, z = t * sin;
    const legs = [
      line([0, 0], [x, z]), arc(c, Math.PI - beta, beta - Math.PI),
      line([x, -z], [-x, z]), arc(-c, beta, 2 * Math.PI - beta),
      line([-x, -z], [0, 0]),
    ];
    const total = legs.reduce((n, l) => n + l.len, 0), raw = [];
    let k = 0, before = 0;
    for (let i = 0; i < LAP_POINTS; i++) {
      const d = total * i / LAP_POINTS;
      while (d > before + legs[k].len) before += legs[k++].len;
      raw.push(legs[k].at((d - before) / legs[k].len));
    }
    return raw;
  }

  // A sheet's strokes, joined into one path: each next stroke is the one whose end is nearest the last point.
  function joinStrokes(strokes) {
    const runs = (strokes || []).filter((s) => s && s.pts && s.pts.length > 1 && !['scale', 'note', 'dim', 'hatch'].includes(s.tool)).map((s) => s.pts.map((p) => [p[0], p[1]]));
    if (!runs.length) return null;
    const used = runs.map(() => false);
    used[0] = true;
    let cur = runs[0].slice();
    for (let k = 1; k < runs.length; k++) {
      const end = cur[cur.length - 1];
      let best = -1, rev = false, bd = Infinity;
      runs.forEach((r, i) => {
        if (used[i]) return;
        const d1 = dist(end, r[0]), d2 = dist(end, r[r.length - 1]);
        if (d1 < bd) { bd = d1; best = i; rev = false; }
        if (d2 < bd) { bd = d2; best = i; rev = true; }
      });
      used[best] = true;
      cur = cur.concat(rev ? runs[best].slice().reverse() : runs[best]);
    }
    return cur;
  }

  // A small drawing, made big enough to skate on. A large one keeps its size.
  function roomy(raw) {
    const span = (i) => Math.max(...raw.map((p) => p[i])) - Math.min(...raw.map((p) => p[i])), k = Math.max(1, ROOM / (Math.max(span(0), span(1)) || ROOM));
    return raw.map((p) => [p[0] * k, p[1] * k]);
  }
  // On a track sheet: where the lap starts, and which way it goes.
  function trackMark(c, sheet, box) {
    const path = joinStrokes(sheet.strokes), k = box.w / sheet.win.w;
    if (!path || path.length < 3) return;
    const at = (p) => [box.x + (p[0] - sheet.win.u0) * k, box.y + (p[1] - sheet.win.v0) * k], a = at(path[0]), size = Math.max(1.5, box.w * 0.02);
    const b = at(path.find((p) => { const q = at(p); return Math.hypot(q[0] - a[0], q[1] - a[1]) > size * 2; }) || path[path.length - 1]), turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    c.save();
    c.translate(a[0], a[1]);
    c.rotate(turn);
    c.fillStyle = '#ffe3a8'; c.strokeStyle = '#2d2a26'; c.lineWidth = Math.max(1, size * 0.14); c.lineJoin = 'round';
    c.beginPath(); c.arc(0, 0, size * 0.62, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(size * 2.7, 0); c.lineTo(size * 1.2, -size * 0.75); c.lineTo(size * 1.2, size * 0.75); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // Smoothing (pencil jitter and joins between strokes) over about 1/80 of the path, then the path at equal
  // distances, closed, so a skate keeps its speed. Also the heading and the signed curvature at each point.
  function makeTrack(id, name, raw) {
    const win = Math.max(2, Math.round(raw.length / 80));
    const sm = raw.map((_, i) => {
      let x = 0, z = 0, c = 0;
      for (let d = -win; d <= win; d++) { const p = raw[(i + d + raw.length) % raw.length]; x += p[0]; z += p[1]; c++; }
      return [x / c, z / c];
    });
    const P = sm.concat([sm[0]]), cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + dist(P[i], P[i - 1]));
    const total = cum[cum.length - 1] || 1, pts = [];
    let j = 0;
    for (let k = 0; k < LAP_POINTS; k++) {
      const target = total * k / LAP_POINTS;
      while (j < P.length - 2 && cum[j + 1] < target) j++;
      const u = (target - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
      pts.push([P[j][0] + (P[j + 1][0] - P[j][0]) * u, P[j][1] + (P[j + 1][1] - P[j][1]) * u]);
    }
    const n = LAP_POINTS, step = total / n;
    const head = pts.map((p, i) => { const q = pts[(i + 1) % n]; return Math.atan2(q[0] - p[0], q[1] - p[1]); });
    const bend = head.map((h, i) => wrap(h - head[(i - 1 + n) % n]) / step);
    // eased over a stretch of the path, so a skater leans in and out of a curve and does not snap over
    const ease = Math.round(n / 30);
    const curv = bend.map((_, i) => { let sum = 0; for (let d = -ease; d <= ease; d++) sum += bend[(i + d + n) % n]; return sum / (2 * ease + 1); });
    const laps = clamp(total / EIGHT, 0.5, 3);
    return { id, name, pts, n, curv, step, total, seconds: LAP_SECONDS * laps, pushes: Math.max(4, Math.round(PUSHES * laps)) };
  }

  // Where a skate is at lap fraction f: its [x, z] on the track, the heading it faces, and the curvature there.
  function spot(track, f) {
    const n = track.n, x = frac(f) * n, i = Math.floor(x) % n, u = x - Math.floor(x);
    const a = track.pts[i], b = track.pts[(i + 1) % n];
    return {
      x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u,
      heading: Math.atan2(b[0] - a[0], b[1] - a[1]), curv: track.curv[i],
    };
  }

  // One push of a skate, p from 0 to 1. On the ice the skate runs out to the side and back (the push), still flat.
  // Then the blade lifts off the ice, the leg swings through and the skate comes down again, with the toe pointed.
  function push(p) {
    if (p < ON_ICE) return { up: 0, tilt: 0, back: 0, out: PUSH_OUT * Math.sin(Math.PI * p / ON_ICE) };
    const s = Math.sin(Math.PI * (p - ON_ICE) / (1 - ON_ICE));
    return { up: LIFT * s, tilt: -0.7 * s, back: KICK * s, out: 0 };
  }

  // Where skate k (0 right, 1 left) is at lap fraction f, with its push at `cycle`: beside the centre line.
  function skate(track, f, cycle, k) {
    const s = spot(track, f), p = push(frac(cycle * track.pushes + (k ? 0.5 : 0)));
    const across = (k ? -1 : 1) * (STANCE + p.out * Math.min(1, 1 / (Math.abs(s.curv) * TIGHT || 1)));
    return { s, p, x: s.x + Math.cos(s.heading) * across - Math.sin(s.heading) * p.back, z: s.z - Math.sin(s.heading) * across - Math.cos(s.heading) * p.back };
  }

  // The marks the two blades leave in one lap: only where a blade is on the ice, so each lift is a gap.
  function traces(track) {
    const out = [], steps = 180 * track.pushes;
    for (let k = 0; k < 2; k++) {
      let last = null;
      for (let i = 0; i <= steps; i++) {
        const a = skate(track, i / steps, i / steps, k), here = a.p.up > 0 ? null : [a.x, a.z];
        if (here && last) out.push([last, here]);
        last = here;
      }
    }
    return out;
  }

  function roundRect(THREE, w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  // The sample skate, for when no version has a model yet. Forward is +z, up is +y, the blade touches y = 0.
  function sampleSkate(THREE, mats) {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    const sole = new THREE.ExtrudeGeometry(roundRect(THREE, 6.4, 16.4, 2.6), { depth: 0.8, bevelEnabled: false, curveSegments: 10 });
    sole.rotateX(-Math.PI / 2);
    add(sole, mats.wood, 0, 2.2, 0);
    const boot = new THREE.Shape();
    boot.moveTo(-7.8, 2.6); boot.lineTo(-7.8, 8.6); boot.quadraticCurveTo(-7.4, 11.4, -5.2, 11.8);
    boot.lineTo(-1.5, 12.0); boot.quadraticCurveTo(0.4, 10.4, 2.4, 9.6); boot.lineTo(5.6, 7.2);
    boot.quadraticCurveTo(8.2, 5.6, 8.0, 3.4); boot.lineTo(7.4, 2.6); boot.closePath();
    const upper = new THREE.ExtrudeGeometry(boot, { depth: 4.6, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 3, curveSegments: 8 });
    upper.rotateY(-Math.PI / 2);
    add(upper, mats.boot, 2.3, 0, 0);
    for (const z of [-5.2, 5.2]) add(new THREE.BoxGeometry(0.45, 2.0, 0.45), mats.metal, 0, 1.6, z);
    const runner = new THREE.Shape();
    runner.moveTo(-7.8, 0); runner.lineTo(6.9, 0); runner.quadraticCurveTo(8.7, 0.2, 8.9, 1.2);
    runner.lineTo(8.1, 1.0); runner.quadraticCurveTo(7.5, 0.5, 6.4, 0.6); runner.lineTo(-7.8, 0.6); runner.closePath();
    const blade = new THREE.ExtrudeGeometry(runner, { depth: 0.4, bevelEnabled: false });
    blade.rotateY(-Math.PI / 2);
    add(blade, mats.metal, 0.2, 0, 0);
    return g;
  }

  // A model version, on the ice. The model is z up and forward is +y; the outer turn makes forward +z, as the sample has it.
  function modelRig(THREE, parts) {
    const inner = new THREE.Group();
    inner.rotation.x = -Math.PI / 2;
    for (const part of parts) {
      const mesh = V.partMesh(part);
      mesh.material = new THREE.MeshStandardMaterial({ color: (V.COLOR && V.COLOR[part.color]) || 0xdcbd86, roughness: 0.55, metalness: part.color === 'metal' ? 0.4 : 0 });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      inner.add(mesh);
    }
    const outer = new THREE.Group();
    outer.rotation.y = Math.PI;
    outer.add(inner);
    return outer;
  }

  // A pale ice with faint scratches, drawn once.
  function iceTexture(THREE, doc) {
    const c = doc.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#eaf4f8';
    g.fillRect(0, 0, 512, 512);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = 'rgba(120,150,170,0.22)';
    g.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      let x = rnd() * 512, y = rnd() * 512;
      const a = rnd() * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += Math.cos(a + (rnd() - 0.5) * 0.6) * 40; y += Math.sin(a + (rnd() - 0.5) * 0.6) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(30, 20);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const NOTE = 'One skater per version ticked: the two skates push in turn, and the free one sweeps back and lifts high before it comes down. ◎ Follow stays close to the skater. Drag to turn the view; pinch or scroll to zoom. For a path of your own, set a drawing to “Skating track” in its Sheet panel.';

  V.joinStrokes = joinStrokes;
  V.makeTrack = makeTrack;
  V.trackMark = trackMark;
  // tell: { redraw() the board must paint again, track(view, id) a track was chosen, fresh() a new track sheet is wanted, closed() }
  V.createAnim = function (THREE, tell, doc) {
    doc = doc || document;
    tell = Object.assign({ redraw() {}, track() {}, fresh() {}, closed() {} }, tell);
    let viewId = null, spotNow = null, turned = false, sizeTimer = 0;       // spotNow: where it is on the page, null while out of sight
    let built = null, open = false, loops = 0, playing = false, autoStop = null, raf = null, lastT = 0;
    let tracks = [], versions = [], track = null, feetCount = 0;
    let mode = 'skate', act = null, follow = false;   // act: the scene of a model that is not a skate
    const cam = { theta: 0.6, phi: 0.95, radius: 150, target: [0, 0, 0] };
    const rigCache = new Map();   // version and its parts -> [foot 0, foot 1], each { root, foot }, built once
    const actCache = new Map();   // version id -> its bird or pedal scene, built once

    const make = (tag, props, kids) => {
      const el = doc.createElement(tag);
      Object.assign(el, props || {});
      for (const k of kids || []) el.append(k);
      return el;
    };
    const button = (text, label, cls) => make('button', { type: 'button', textContent: text, className: cls || '', title: label, ['aria-label']: label });

    function build() {
      const canvas = doc.createElement('canvas');
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); }      // kept, for the board to paint when a sheet lies over it
      catch (e) { return null; }
      renderer.shadowMap.enabled = true;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xeef5f5);
      const camera = new THREE.PerspectiveCamera(35, 1, 1, 4000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x9bb0b8, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.8);
      sun.position.set(-120, 260, 160);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 240, bottom: -240, near: 10, far: 1200 });
      scene.add(sun);

      const ice = new THREE.Mesh(new THREE.PlaneGeometry(2250, 1750), new THREE.MeshStandardMaterial({ color: 0xffffff, map: iceTexture(THREE, doc), roughness: 0.2 }));
      ice.rotation.x = -Math.PI / 2;
      ice.receiveShadow = true;
      scene.add(ice);
      const trackLine = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x3f6f86, transparent: true, opacity: 0.8 }));
      scene.add(trackLine);
      const guide = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x6f96a6, transparent: true, opacity: 0.3 }));
      scene.add(guide);   // the whole path, faint, so the eight reads where the blades are lifted
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), new THREE.MeshStandardMaterial({ color: 0xe9e2d3, roughness: 0.9 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.02;
      floor.receiveShadow = true;
      floor.visible = false;
      scene.add(floor);
      const mats = {
        wood: new THREE.MeshStandardMaterial({ color: 0xb0855a, roughness: 0.65 }),
        boot: new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.5 }),
        metal: new THREE.MeshStandardMaterial({ color: 0xe4ebf0, roughness: 0.25, metalness: 0.35 }),
      };

      const panel = make('div', { className: 'animPanel', hidden: true });      // several may be open at once: classes, not ids
      const trackSel = make('select', { className: 'animTrack' });
      trackSel.setAttribute('aria-label', 'Track');
      const worded = (id, sign, word, label, cls) => { const b = button('', label, cls); b.classList.add(id); b.append(sign, make('span', { className: 'word', textContent: ` ${word}` })); return b; };      // the word goes in a small frame
      const playB = worded('animPlay', '▶', 'Play', 'Play');
      const pauseB = worded('animPause', '⏸', 'Pause', 'Pause');
      const stopB = worded('animStop', '■', 'Stop', 'Back to the start and stop');
      const closeB = worded('animClose', '✕', 'End', 'End the animation and show the 3-D view', 'go');
      const zoomIn = button('＋', 'Zoom in on the ice', 'zoom');
      const zoomOut = button('−', 'Zoom out from the ice', 'zoom');
      const followB = worded('animFollow', '◎', 'Follow', 'Keep the view on the skater, close up');
      const versionBox = make('div', { className: 'row animVersions' });
      versionBox.setAttribute('role', 'group');
      versionBox.setAttribute('aria-label', 'Which versions to show');
      const stage = make('div', { className: 'animStage' });
      stage.append(canvas);
      const slider = make('input', { className: 'animSlider', type: 'range', min: 0, max: 1000, value: 0 });
      slider.setAttribute('aria-label', 'Where in the lap');
      const lap = make('p', { className: 'quiet small animLap' });
      const note = make('p', { className: 'small animNote', textContent: NOTE });
      panel.append(make('div', { className: 'animTop' }, [trackSel, playB, pauseB, stopB, zoomOut, zoomIn, followB, closeB]), versionBox, stage, slider, lap, note);
      doc.body.append(panel);

      const ui = { panel, canvas, stage, slider, lap, playB, pauseB, trackSel, followB, note, versionBox, scene, camera, renderer, trackLine, mats };

      function view() {
        cam.phi = clamp(cam.phi, 0.15, 1.45);
        cam.radius = clamp(cam.radius, 20, 1500);
        const [tx, ty, tz] = cam.target;
        camera.position.set(tx + cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta), ty + cam.radius * Math.cos(cam.phi), tz + cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta));
        camera.lookAt(tx, ty, tz);
      }
      // The picture takes the size of its frame. While the board is being zoomed only its size on the page changes, so the
      // old picture is stretched and a sharp one follows; a new shape is drawn at once. Returns true if the shape changed.
      let now = { w: 0, h: 0 }, next = 0;          // next: the width a sharp picture is on its way for
      function size(w, h) {
        const shape = Math.abs(w / h - camera.aspect) > 0.01 || !now.w;
        const set = () => {
          now = { w, h };
          next = 0;
          renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
          renderer.setSize(w, h, false);
        };
        if (!shape && next && Math.abs(next - w) < 1) return false;      // asked for already: painting again does not put it off
        clearTimeout(sizeTimer);
        next = 0;
        if (shape) { set(); camera.aspect = w / h; camera.updateProjectionMatrix(); }
        else if (Math.abs(now.w - w) > 1) { next = w; sizeTimer = setTimeout(() => { set(); show(); }, 120); }
        return shape;
      }
      // A skate faces along the track, rolled into the curve; the push and the lift move it on its own.
      function place(rig, f) {
        const a = skate(track, f, loops, rig.k);
        rig.root.position.set(a.x, 0, a.z);
        rig.root.rotation.y = a.s.heading;
        rig.foot.position.y = a.p.up;
        rig.foot.rotation.set(a.p.tilt, 0, clamp(-a.s.curv * LEAN, -LEAN_MAX, LEAN_MAX));
      }
      // The feet of the versions that are on are built once, then shown or hidden.
      function feetOn() {
        const out = [];
        versions.forEach((v, vi) => {
          if (rigCache.has(v.key)) rigCache.get(v.key).forEach((r) => { r.root.visible = !!v.on; });
          if (!v.on) return;
          if (!rigCache.has(v.key)) {
            const pair = [0, 1].map((k) => {
              const root = new THREE.Group(), foot = new THREE.Group();
              foot.add(v.parts ? modelRig(THREE, v.parts) : sampleSkate(THREE, mats));
              root.add(foot);
              scene.add(root);
              return { root, foot, k, vi };
            });
            rigCache.set(v.key, pair);
          }
          for (const r of rigCache.get(v.key)) { r.vi = vi; out.push(r); }
        });
        return out;
      }
      // Draw the scene at the current lap.
      function show() {
        if (!spotNow) return;
        panel.dataset.playing = String(playing);
        if (spotNow.under) tell.redraw();
        if (mode !== 'skate') {
          const u = frac(loops);
          if (act) { act.update(u); lap.textContent = `${act.label(u)}${playing ? '' : ' · paused'}`; }
          else lap.textContent = 'Tick a version above to see it move.';
          slider.value = String(Math.round(u * 1000));
          view();
          renderer.render(scene, camera);
          return;
        }
        if (!track) return;
        const feet = feetOn();
        feetCount = feet.length;
        // Both skates of a skater are on the same lap position, and the two pushes alternate: while one skate
        // pushes out, the other is in its swing.
        for (const rig of feet) {
          place(rig, loops + rig.vi * VERSION_GAP);
        }
        slider.value = String(Math.round(frac(loops) * 1000));
        const shown = feetCount;
        lap.textContent = shown ? `Lap ${Math.floor(loops) + 1}${playing ? '' : ' · paused'}` : 'Tick a version above to see it on the track.';
        if (follow) { const s = spot(track, loops); cam.target = [s.x, 6, s.z]; }
        view();
        renderer.render(scene, camera);
      }
      function tick(now) {
        raf = null;
        const dt = lastT ? Math.min((now - lastT) / 1000, 0.1) : 0;
        lastT = now;
        if (playing) {
          loops += dt / (act ? act.period : track.seconds);
          if (autoStop !== null && loops >= autoStop) { loops = autoStop; autoStop = null; playing = false; }
        }
        show();
        if (playing && spotNow) raf = requestAnimationFrame(tick);        // out of sight, it waits
      }
      ui.kick = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } };
      ui.show = show;
      ui.size = size;
      ui.setTrack = (t) => {
        track = t;
        guide.geometry.dispose();
        guide.geometry = new THREE.BufferGeometry().setFromPoints(t.pts.map((p) => new THREE.Vector3(p[0], 0.05, p[1])));
        trackLine.geometry.dispose();
        trackLine.geometry = new THREE.BufferGeometry().setFromPoints(traces(t).flat().map((p) => new THREE.Vector3(p[0], 0.08, p[1])));
        follow = false;
        followB.setAttribute('aria-pressed', 'false');
        turned = false;
        ui.look();
      };
      // Look from the near side, not too low, and far enough back that the whole path is in the picture.
      ui.look = () => {
        if (mode !== 'skate') { ui.frame(); return; }
        const t = track;
        const xs = t.pts.map((p) => p[0]), zs = t.pts.map((p) => p[1]);
        const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        ui.setTarget = () => { cam.target = [(x0 + x1) / 2, 0, (z0 + z1) / 2]; };
        ui.setTarget();
        cam.theta = 0;
        cam.phi = 0.7;
        const tan = Math.tan(camera.fov * Math.PI / 360), edge = 14;
        cam.radius = Math.max(60, ((x1 - x0) / 2 + edge) / (tan * camera.aspect), ((z1 - z0) / 2 + edge) / tan);
      };

      // A feeder or a bike: show the latest ticked version, frame it, and hide the ice.
      ui.setScene = () => {
        const skating = mode === 'skate';
        ice.visible = trackLine.visible = guide.visible = skating;
        floor.visible = !skating;
        trackSel.hidden = followB.hidden = !skating;
        panel.dataset.mode = mode;
        note.textContent = skating ? NOTE : '';
        actCache.forEach((a) => { a.group.visible = false; });
        act = null;
        const v = !skating && versions.find((x) => x.on);
        if (!v) return;
        const key = `${mode}:${v.id}:${JSON.stringify(v.parts).length}`;
        if (!actCache.has(key)) { const a = V.animScene(THREE, mode, v.parts); actCache.set(key, a); scene.add(a.group); }
        act = actCache.get(key);
        act.group.visible = true;
        note.textContent = act.note;
      };
      ui.frame = () => {
        if (!act) return;
        const w = act.view, tan = Math.tan(camera.fov * Math.PI / 360);
        let { halfW, halfH, mid } = w;
        cam.target = [0, mid, 0];
        if (halfW === undefined) {
          act.update(0);
          const box = new THREE.Box3().setFromObject(act.group), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
          cam.target = [c.x, c.y, c.z];
          halfW = (Math.abs(Math.cos(w.theta)) * size.x + Math.abs(Math.sin(w.theta)) * size.z) / 2 + w.pad;
          halfH = size.y / 2 + w.pad;
        }
        cam.theta = w.theta;
        cam.phi = w.phi;
        cam.radius = Math.max(halfW / (tan * camera.aspect), halfH / tan) * 1.1;
      };

      // Turn with one pointer, zoom with a pinch or the wheel.
      const pts = new Map();
      canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
      canvas.addEventListener('pointermove', (e) => {
        const was = pts.get(e.pointerId);
        if (!was) return;
        const before = [...pts.values()];
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        turned = true;
        if (pts.size === 1) { cam.theta -= (e.clientX - was[0]) * 0.008; cam.phi -= (e.clientY - was[1]) * 0.008; }
        else {
          const after = [...pts.values()];
          const gap = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
          cam.radius *= gap(before) / gap(after);
        }
        show();
      });
      const up = (e) => pts.delete(e.pointerId);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('wheel', (e) => { e.preventDefault(); turned = true; cam.radius *= Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)); show(); }, { passive: false });

      // Zoom from inside the panel as well as the wheel and pinch: the buttons move the camera in and out.
      zoomIn.addEventListener('click', () => { turned = true; cam.radius *= 0.8; show(); });
      zoomOut.addEventListener('click', () => { turned = true; cam.radius *= 1.25; show(); });
      followB.addEventListener('click', () => {
        follow = !follow;
        followB.setAttribute('aria-pressed', String(follow));
        if (follow) { cam.radius = 120; cam.phi = 1.25; }
        else { turned = false; ui.look(); }
        show();
      });
      playB.addEventListener('click', () => { playing = true; autoStop = null; ui.kick(); });
      pauseB.addEventListener('click', () => { playing = false; show(); ui.kick(); });
      stopB.addEventListener('click', () => { playing = false; autoStop = null; loops = 0; show(); ui.kick(); });
      closeB.addEventListener('click', () => api.close());
      slider.addEventListener('input', () => { loops = Math.floor(loops) + Number(slider.value) / 1000; show(); });
      trackSel.addEventListener('change', () => {
        const t = tracks[trackSel.selectedIndex];
        if (!t) { trackSel.selectedIndex = tracks.indexOf(track); tell.fresh(); return; }       // “New track…”
        ui.setTrack(t);
        tell.track(viewId, t.id);
        show();
      });
      // Where it goes: over its view on the board (quick), or the whole screen under the bar at the top (full).
      ui.place = (at) => {
        const slept = !spotNow;
        spotNow = at;
        panel.hidden = !at || !!at.under;
        if (!at) return;
        panel.className = 'animPanel ' + (at.full ? 'full' : `quick${at.use ? '' : ' idle'}${at.w / at.scale < 330 ? ' slim' : ''}${at.w / at.scale < 640 ? ' narrow' : ''}`);
        const css = at.full ? { left: '0px', top: `${at.top}px`, width: '', height: '', opacity: '' } : { left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px`, opacity: String(at.opacity) };
        Object.assign(panel.style, css);
        panel.style.setProperty('--k', String(at.full ? 1 : at.scale));
        canvas.style.pointerEvents = at.full || (at.use && !at.locked) ? '' : 'none';      // a view not in use is moved with the board
        const up = at.full ? 0 : Math.min(44 * at.scale, at.h * 0.14);          // the picture sits a little higher, clear of the controls
        const shape = at.full ? size(Math.max(stage.clientWidth, 1), Math.max(stage.clientHeight, 1)) : size(at.w, at.h);
        if (up) camera.setViewOffset(at.w, at.h, 0, up, at.w, at.h); else camera.clearViewOffset();
        if (shape && !turned && !follow) ui.look();
        if (slept || shape) show();
        if (slept) ui.kick();
      };
      return ui;
    }

    // The track list and the version boxes, from what the open call gives.
    function fill(trackId) {
      built.trackSel.replaceChildren(...tracks.map((t, i) => make('option', { value: String(i), textContent: t.name })), make('option', { value: 'new', textContent: '＋ New track…' }));
      built.trackSel.selectedIndex = Math.max(0, tracks.findIndex((t) => t.id === trackId));
      built.versionBox.replaceChildren(...versions.map((v) => {
        const box = make('input', { type: 'checkbox', checked: !!v.on });
        box.addEventListener('change', () => {
          v.on = box.checked;
          if (mode !== 'skate') {   // one feeder or bike at a time
            if (v.on) { versions.forEach((o) => { if (o !== v) o.on = false; }); fill(trackId); }
            built.setScene();
          }
          built.show();
          built.kick();
        });
        return make('label', { className: 'tick' }, [box, doc.createTextNode(` ${v.label}`)]);
      }));
    }

    // tracks: [{ id, name, strokes }]; versions: [{ id, label, parts }] (parts null: the sample skate). The figure 8 is
    // always first in the list. on: the version ticked to start with, else the latest.
    function take(o, on) {
      const drawn = (o.tracks || []).map((t) => { const raw = joinStrokes(t.strokes); return raw && raw.length > 2 ? { id: t.id, name: t.name, raw: roomy(raw) } : null; }).filter(Boolean);
      tracks = [{ id: 'figure8', name: 'Figure 8', raw: sampleFigure8() }, ...drawn].map((t) => makeTrack(t.id, t.name, t.raw));
      versions = (o.versions && o.versions.length ? o.versions : [{ id: 'sample', label: 'Sample skate', parts: null }]).map((v) => Object.assign({}, v, { key: `${v.id}:${JSON.stringify(v.parts)}` }));
      versions.forEach((v, i) => { v.on = on ? on(v) : i === versions.length - 1; });
      if (!versions.some((v) => v.on)) versions[versions.length - 1].on = true;
      mode = V.animMode ? V.animMode(versions[versions.length - 1].parts) : 'skate';
    }

    const api = {
      // Starts it in a 3-D view: opts { view, tracks, versions, track, version }. It is seen once it has been placed.
      open(opts) {
        const o = opts || {};
        if (!built) built = build();
        if (!built) return false;
        take(o, o.version ? (v) => v.id === o.version : null);
        rigCache.forEach((pair) => pair.forEach((r) => { r.root.visible = false; }));   // only the versions asked for show
        const want = tracks.find((t) => t.id === o.track) || tracks[0];
        fill(want.id);
        viewId = o.view;
        open = true;
        loops = 0;
        built.setScene();
        built.setTrack(want);
        autoStop = 2;            // it plays two laps, then waits for Play
        playing = true;
        if (spotNow) built.kick();
        return true;
      },
      // The sheets or the model changed while it is open: the same track and versions stay chosen.
      renew(o) {
        if (!open) return;
        const was = track.id, ticked = new Set(versions.filter((v) => v.on).map((v) => v.id)), same = JSON.stringify(track.pts);
        take(o, (v) => ticked.has(v.id));
        rigCache.forEach((pair) => pair.forEach((r) => { r.root.visible = false; }));
        const want = tracks.find((t) => t.id === was) || tracks[0];
        fill(want.id);
        built.setScene();
        if (want.id === was && JSON.stringify(want.pts) === same) track = want; else built.setTrack(want);
        built.show();
      },
      // Where to show it on this paint: { x, y, w, h, scale, use, locked, opacity, under } on the board, { full, top }, or null.
      place(at) { if (open) built.place(at); },
      close() {
        if (!open) return;
        built.place(null);
        open = playing = false;
        viewId = autoStop = null;
        tell.closed();
      },
      isOpen: () => open,
      // Frees the picture and its memory. The page calls it once the animation has been closed.
      dispose() {
        open = playing = false;
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        if (built) { built.panel.remove(); built.renderer.dispose(); built.renderer.forceContextLoss(); built = null; }
      },
      view: () => viewId,
      track: () => (open && mode === 'skate' ? track : null),
      canvas: () => (built ? built.canvas : null),
    };
    return api;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
