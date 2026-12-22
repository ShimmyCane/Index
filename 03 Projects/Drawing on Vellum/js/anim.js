/* Drawing on Vellum: the animation panel. Two skates, without a body, go round a track on the ice (three.js r160, the
   same library as the 3-D view). Each skate pushes, lifts its blade off the ice, swings it and sets it down again.
   Nothing here reads or writes the model. Opened from the 🎬 button on a 3-D view. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});

  // A track. f from 0 to 1 is one full lap; the function gives [x, z] on the ice in inches. Add a track here and it
  // appears in the list.
  const TRACKS = {
    figure8: { name: 'Figure 8', point: (f) => { const t = f * 2 * Math.PI; return [64 * Math.sin(t), 30 * Math.sin(t) * Math.cos(t)]; } },
  };
  const LAP_SECONDS = 10;     // one lap at normal speed
  const PUSHES = 6;           // pushes per lap, for each skate
  const APART = 0.25;         // the second skate is a quarter lap behind (on a figure 8, half a lap is the same point)
  const ON_ICE = 0.55;        // the part of a push on the ice; the rest is the swing, with the blade off the ice
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const frac = (x) => x - Math.floor(x);

  // The track at equal distances, so a skate keeps the same speed all the way round.
  function sample(track, n) {
    const raw = [];
    for (let i = 0; i <= n; i++) raw.push(track.point(i / n));
    const cum = [0];
    for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const pts = [];
    let j = 0;
    for (let k = 0; k < n; k++) {
      const target = cum[n] * k / n;
      while (j < n - 1 && cum[j + 1] < target) j++;
      const u = (target - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
      pts.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u]);
    }
    return { pts, n };
  }

  // Where a skate is at lap fraction f: its [x, z] on the ice, and the heading it faces.
  function spot(track, f) {
    const n = track.n, x = frac(f) * n, i = Math.floor(x) % n, u = x - Math.floor(x);
    const a = track.pts[i], b = track.pts[(i + 1) % n];
    return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }

  // The push, with p from 0 to 1. On the ice the blade glides; then it lifts, swings back and comes down again.
  function push(p) {
    if (p < ON_ICE) return { up: 0, tilt: 0 };
    const s = Math.sin(Math.PI * (p - ON_ICE) / (1 - ON_ICE));
    return { up: 2.6 * s, tilt: -0.28 * s };
  }

  function roundRect(THREE, w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  // One skate, in its own frame: forward is +z, up is +y, the blade touches the ice at y = 0.
  function skate(THREE, mats) {
    const root = new THREE.Group(), foot = new THREE.Group();
    root.add(foot);
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      foot.add(m);
    };
    const sole = new THREE.ExtrudeGeometry(roundRect(THREE, 6.4, 16.4, 2.6), { depth: 0.8, bevelEnabled: false, curveSegments: 10 });
    sole.rotateX(-Math.PI / 2);                                      // lies flat, its thickness up
    add(sole, mats.wood, 0, 2.2, 0);
    // the boot, drawn in profile (heel to toe, along z) and cut to a width of 4.6 across x
    const boot = new THREE.Shape();
    boot.moveTo(-7.8, 2.6); boot.lineTo(-7.8, 8.6); boot.quadraticCurveTo(-7.4, 11.4, -5.2, 11.8);
    boot.lineTo(-1.5, 12.0); boot.quadraticCurveTo(0.4, 10.4, 2.4, 9.6); boot.lineTo(5.6, 7.2);
    boot.quadraticCurveTo(8.2, 5.6, 8.0, 3.4); boot.lineTo(7.4, 2.6); boot.closePath();
    const upper = new THREE.ExtrudeGeometry(boot, { depth: 4.6, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 3, curveSegments: 8 });
    upper.rotateY(-Math.PI / 2);                                     // the profile runs along z, the width along x
    add(upper, mats.boot, 2.3, 0, 0);
    for (const z of [-5.2, 5.2]) add(new THREE.BoxGeometry(0.45, 2.0, 0.45), mats.metal, 0, 1.6, z);  // the stanchions
    const runner = new THREE.Shape();                                // the blade, its toe turned up
    runner.moveTo(-7.8, 0); runner.lineTo(6.9, 0); runner.quadraticCurveTo(8.7, 0.2, 8.9, 1.2);
    runner.lineTo(8.1, 1.0); runner.quadraticCurveTo(7.5, 0.5, 6.4, 0.6); runner.lineTo(-7.8, 0.6); runner.closePath();
    const blade = new THREE.ExtrudeGeometry(runner, { depth: 0.4, bevelEnabled: false });
    blade.rotateY(-Math.PI / 2);                                     // the length runs along z
    add(blade, mats.metal, 0.2, 0, 0);
    return { root, foot };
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
    tex.repeat.set(3, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  V.TRACKS = TRACKS;
  V.createAnim = function (THREE, doc) {
    doc = doc || document;
    let built = null, open = false, loops = 0, playing = false, autoStop = null, raf = null, lastT = 0;
    const track = sample(TRACKS.figure8, 720);
    const cam = { theta: 0.6, phi: 0.95, radius: 150 };

    const make = (tag, props, kids) => {
      const el = doc.createElement(tag);
      Object.assign(el, props || {});
      for (const k of kids || []) el.append(k);
      return el;
    };
    const button = (text, label, cls) => make('button', { type: 'button', textContent: text, className: cls || '', title: label, ['aria-label']: label });

    function build() {
      const canvas = doc.createElement('canvas');   // the one canvas: the renderer draws into it and the stage shows it
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
      catch (e) { return null; }
      renderer.shadowMap.enabled = true;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf0f5f4);
      const camera = new THREE.PerspectiveCamera(35, 1, 1, 2000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x9bb0b8, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.8);
      sun.position.set(-120, 260, 160);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 120, bottom: -120, near: 10, far: 800 });
      scene.add(sun);

      const iceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: iceTexture(THREE, doc), roughness: 0.2 });
      const ice = new THREE.Mesh(new THREE.PlaneGeometry(340, 220), iceMat);
      ice.rotation.x = -Math.PI / 2;
      ice.receiveShadow = true;
      scene.add(ice);
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(track.pts.map((p) => new THREE.Vector3(p[0], 0.08, p[1]))),
        new THREE.LineBasicMaterial({ color: 0x6f96a6, transparent: true, opacity: 0.7 }));
      scene.add(line);

      const mats = {
        wood: new THREE.MeshStandardMaterial({ color: 0xb0855a, roughness: 0.65 }),
        boot: new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.5 }),
        metal: new THREE.MeshStandardMaterial({ color: 0xe4ebf0, roughness: 0.25, metalness: 0.35 }),
      };
      const a = skate(THREE, mats), b = skate(THREE, mats);
      scene.add(a.root, b.root);

      // The panel itself
      const panel = make('div', { id: 'animPanel', hidden: true });
      const trackSel = make('select', { id: 'animTrack' });
      trackSel.setAttribute('aria-label', 'Track');
      for (const [key, t] of Object.entries(TRACKS)) trackSel.append(make('option', { value: key, textContent: t.name }));
      const playB = button('▶ Play', 'Play');
      const pauseB = button('⏸ Pause', 'Pause');
      const stopB = button('■ Stop', 'Back to the start and stop');
      const closeB = button('✕ Close', 'Close the animation', 'go');
      const stage = make('div', { id: 'animStage' });
      canvas.setAttribute('aria-label', 'Animation: drag to turn, pinch or scroll to zoom');
      stage.append(canvas);
      const slider = make('input', { id: 'animSlider', type: 'range', min: 0, max: 1000, value: 0 });
      slider.setAttribute('aria-label', 'Where in the lap');
      const lap = make('p', { id: 'animLap', className: 'quiet small' });
      const note = make('p', { id: 'animNote', className: 'small', textContent: 'Two skates go round the loop, one a quarter lap behind the other. On each push the blade leaves the ice, swings, and comes down again. Drag to turn the view; pinch or scroll to zoom.' });
      panel.append(make('div', { className: 'animTop' }, [trackSel, playB, pauseB, stopB, closeB]), stage, slider, lap, note);
      doc.body.append(panel);

      const ui = { panel, canvas, stage, slider, lap, playB, pauseB, scene, camera, renderer, a, b };

      function view() {
        cam.phi = clamp(cam.phi, 0.15, 1.45);
        cam.radius = clamp(cam.radius, 40, 600);
        camera.position.set(cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta), cam.radius * Math.cos(cam.phi), cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta));
        camera.lookAt(0, 0, 0);
      }
      function size() {
        const w = Math.max(stage.clientWidth, 1), h = Math.max(stage.clientHeight, 1);
        renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      function place(sk, s, p) {
        sk.root.position.set(s.x, 0, s.z);
        sk.root.rotation.y = s.heading;
        sk.foot.position.y = p.up;
        sk.foot.rotation.x = p.tilt;
      }
      // Draw the scene at the current lap.
      function show() {
        place(a, spot(track, loops), push(frac(loops * PUSHES)));
        place(b, spot(track, loops + APART), push(frac(loops * PUSHES + 0.5)));
        slider.value = String(Math.round(frac(loops) * 1000));
        lap.textContent = `Lap ${Math.floor(loops) + 1}${playing ? '' : ' · paused'}`;
        playB.textContent = playing ? '▶ Playing' : '▶ Play';
        view();
        renderer.render(scene, camera);
      }
      function tick(now) {
        raf = null;
        const dt = lastT ? Math.min((now - lastT) / 1000, 0.1) : 0;
        lastT = now;
        if (playing) {
          loops += dt / LAP_SECONDS;
          if (autoStop !== null && loops >= autoStop) { loops = autoStop; autoStop = null; playing = false; }
        }
        show();
        if (playing) raf = requestAnimationFrame(tick);
      }
      ui.kick = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } };
      ui.show = show;
      ui.size = size;

      // Turn with one pointer, zoom with a pinch or the wheel.
      const pts = new Map();
      canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
      canvas.addEventListener('pointermove', (e) => {
        const was = pts.get(e.pointerId);
        if (!was) return;
        const before = [...pts.values()];
        pts.set(e.pointerId, [e.clientX, e.clientY]);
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
      canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.radius *= Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)); show(); }, { passive: false });

      playB.addEventListener('click', () => { playing = true; autoStop = null; ui.kick(); });
      pauseB.addEventListener('click', () => { playing = false; show(); ui.kick(); });
      stopB.addEventListener('click', () => { playing = false; autoStop = null; loops = 0; show(); ui.kick(); });
      closeB.addEventListener('click', () => api.close());
      slider.addEventListener('input', () => { loops = Math.floor(loops) + Number(slider.value) / 1000; show(); });
      root.addEventListener('resize', () => { if (open) { size(); show(); } });
      return ui;
    }

    const api = {
      open() {
        if (!built) built = build();
        if (!built) return false;
        built.panel.hidden = false;
        open = true;
        built.size();
        loops = 0;
        autoStop = 2;            // it plays two laps, then waits for Play
        playing = true;
        built.kick();
        return true;
      },
      close() {
        if (!built) return;
        built.panel.hidden = true;
        open = false;
        playing = false;
        autoStop = null;
      },
      isOpen: () => open,
    };
    return api;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
