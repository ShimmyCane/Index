/* ShimmyPDF review/view3d: a 3-D view placed on the sheet as a detail. The markup keeps a picture of the view, so it
   prints and saves like any other markup. three.js is loaded only when a view is opened.
   The model is kept once in meta:model3d-<key>; the markup holds the key, the camera and the picture. */
(function () {
  'use strict';
  const UI = SP.ui, h = UI.h, V = SP.viewer, G = SP.geom;
  const R = SP.review = SP.review || {};
  const MAX_TRIANGLES = 100000;
  const style = document.createElement('style');
  style.textContent = `
    .rv-3d { display: block; width: 100%; max-height: 56vh; border: 1px solid var(--rule); background: #fff; touch-action: none; cursor: grab; }
    .rv-3dbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
  `;
  document.head.append(style);

  /* ---------- models: { name, pos: flat list of triangle corners, x y z, y up } ---------- */
  function parseObj(text) {
    const v = [], pos = [];
    text.split(/\r?\n/).forEach((line) => {
      const p = line.trim().split(/\s+/);
      if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]);
      else if (p[0] === 'f') {
        const face = p.slice(1).map((s) => { const i = parseInt(s, 10); return v[i < 0 ? v.length + i : i - 1]; });
        for (let i = 1; i + 1 < face.length; i++) {
          const tri = [face[0], face[i], face[i + 1]];
          if (tri.every(Boolean)) tri.forEach((q) => pos.push(q[0], q[1], q[2]));
        }
      }
    });
    return pos;
  }
  function parseStl(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), pos = [];
    const count = bytes.length >= 84 ? view.getUint32(80, true) : 0;
    if (count && bytes.length === 84 + 50 * count) {
      if (count > MAX_TRIANGLES) throw new Error(`The model has ${count} triangles; the limit is ${MAX_TRIANGLES}.`);
      for (let t = 0; t < count; t++) for (let k = 0; k < 9; k++) pos.push(view.getFloat32(84 + 50 * t + 12 + 4 * k, true));
    } else {
      const text = new TextDecoder().decode(bytes), re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
      let m;
      while ((m = re.exec(text))) pos.push(+m[1], +m[2], +m[3]);
      pos.length -= pos.length % 9;
    }
    return pos;
  }
  function parse(name, bytes) {
    const kind = /\.stl$/i.test(name) ? 'stl' : /\.obj$/i.test(name) ? 'obj' : null;
    if (!kind) throw new Error('3-D view opens .obj and .stl files only.');
    let pos = kind === 'obj' ? parseObj(new TextDecoder().decode(bytes)) : parseStl(bytes);
    if (!pos.length || pos.some((n) => !isFinite(n))) throw new Error('No triangles could be read from ' + name + '.');
    if (pos.length / 9 > MAX_TRIANGLES) throw new Error(`The model has ${pos.length / 9} triangles; the limit is ${MAX_TRIANGLES}.`);
    // STL files usually have z up; turn them so up is up.
    if (kind === 'stl') { const out = pos.slice(); for (let i = 0; i < pos.length; i += 3) { out[i + 1] = pos[i + 2]; out[i + 2] = -pos[i + 1]; } pos = out; }
    return { name: name.replace(/\.(obj|stl)$/i, ''), pos };
  }
  // The built-in sample: a small gabled house block.
  function sample() {
    const p = { a: [-3, 0, 2], b: [3, 0, 2], c: [3, 0, -2], d: [-3, 0, -2], e: [-3, 2.4, 2], f: [3, 2.4, 2], g: [3, 2.4, -2], k: [-3, 2.4, -2], r: [-3, 3.8, 0], s: [3, 3.8, 0] };
    const quads = ['abfe', 'bcgf', 'cdkg', 'daek', 'adcb', 'efsr', 'gkrs'], tris = ['fgs', 'ker'], pos = [];
    quads.forEach((q) => [q[0], q[1], q[2], q[0], q[2], q[3]].forEach((n) => pos.push(...p[n])));
    tris.forEach((t) => [...t].forEach((n) => pos.push(...p[n])));
    return { name: 'sample box', pos };
  }
  const pack = (pos) => { const b = new Uint8Array(Float32Array.from(pos).buffer); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const unpack = (s) => Array.from(new Float32Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer));

  /* ---------- three.js, when first needed ---------- */
  let loading = null;
  const load = () => loading || (loading = new Promise((yes, no) => {
    if (window.THREE) { yes(window.THREE); return; }
    const s = document.createElement('script');
    s.src = 'vendor/three/three.min.js'; s.onload = () => yes(window.THREE); s.onerror = () => { loading = null; s.remove(); no(new Error('The 3-D library could not be loaded.')); };
    document.head.append(s);
  }));

  const START = { theta: 0.7, phi: 1.1, zoom: 1, tx: 0, ty: 0 };
  function makeView(THREE, canvas, width, height) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.setClearColor(0xffffff, 1);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, width / height, 0.01, 1e7);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a857a, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(2, 3, 1.5); scene.add(sun);
    let group = null, radius = 1;
    const centre = new THREE.Vector3();
    const drop = () => { if (!group) return; scene.remove(group); group.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); }); group = null; };
    return {
      set(pos) {
        drop();
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.computeVertexNormals(); geo.computeBoundingSphere();
        centre.copy(geo.boundingSphere.center); radius = geo.boundingSphere.radius || 1;
        group = new THREE.Group();
        group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xe6dfcc, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
        group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color: 0x1d1d1d })));
        scene.add(group);
      },
      draw(cam) {
        const fov = camera.fov * Math.PI / 360, fit = radius / Math.sin(Math.min(fov, Math.atan(Math.tan(fov) * camera.aspect))), dist = fit / cam.zoom;
        const target = centre.clone();
        const right = new THREE.Vector3(Math.cos(cam.theta), 0, -Math.sin(cam.theta)), up = new THREE.Vector3(-Math.cos(cam.phi) * Math.sin(cam.theta), Math.sin(cam.phi), -Math.cos(cam.phi) * Math.cos(cam.theta));
        target.addScaledVector(right, cam.tx * radius).addScaledVector(up, cam.ty * radius);
        camera.position.set(target.x + dist * Math.sin(cam.phi) * Math.sin(cam.theta), target.y + dist * Math.cos(cam.phi), target.z + dist * Math.sin(cam.phi) * Math.cos(cam.theta));
        camera.near = Math.max(dist / 1000, 0.001); camera.far = dist + radius * 20; camera.updateProjectionMatrix();
        camera.lookAt(target);
        renderer.render(scene, camera);
      },
      dispose() { drop(); renderer.dispose(); renderer.forceContextLoss(); },
    };
  }
  function pictureSize(m) {
    const b = G.bbox(m.pts), aspect = Math.max(0.2, Math.min(5, b.w / b.h || 1.5));
    return aspect >= 1 ? [700, Math.round(700 / aspect)] : [Math.round(700 * aspect), 700];
  }
  const modelOf = (m) => SP.store.get('meta:model3d-' + (m.data || {}).model);

  SP.types.register('view3d', {
    label: '3-D view',
    style: { stroke: '#1d1d1d', width: 1 },
    prims(m, s) {
      const b = G.bbox(m.pts), data = m.data || {}, out = [{ k: 'path', d: G.line(G.rectPts([b.x, b.y], [b.x + b.w, b.y + b.h]), true), stroke: s.stroke, width: s.width, dash: s.dash, fill: '#ffffff' }];
      // The picture keeps its shape when the frame is resized.
      if (data.picture && b.w > 2 && b.h > 2) {
        const aspect = data.aspect || b.w / b.h, w = Math.min(b.w - 2, (b.h - 2) * aspect), ht = w / aspect;
        out.push({ k: 'image', x: b.x + (b.w - w) / 2, y: b.y + (b.h - ht) / 2, w, h: ht, href: data.picture, opacity: s.opacity });
      }
      out.push({ k: 'text', x: b.x, y: b.y + b.h + 11, text: m.text || '3-D view', size: 9, color: s.stroke, anchor: 'start', bold: true });
      return out;
    },
  });

  // A new or changed view, saved in one step: the model (once), the camera and the picture.
  function commit(m, model, key, cam, picture, size) {
    const next = Object.assign({}, m, { text: m.data && m.data.model === key && m.text ? m.text : '3-D: ' + model.name, data: { model: key, cam: Object.assign({}, cam), picture, aspect: size[0] / size[1] } });
    SP.store.tx((t) => {
      if (!t.get('meta:model3d-' + key)) t.put('meta:model3d-' + key, { name: model.name, data: pack(model.pos) });
      t.put('mk:' + next.id, next);
    });
    return next;
  }
  // Draws a picture without opening the editor.
  async function snapshot(m, model, key, cam) {
    const THREE = await load(), canvas = document.createElement('canvas'), size = pictureSize(m);
    const view = makeView(THREE, canvas, size[0], size[1]);
    try { view.set(model.pos); view.draw(cam); return commit(m, model, key, cam, canvas.toDataURL('image/png'), size); }
    finally { view.dispose(); }
  }

  async function edit(id) {
    let m = SP.store.get('mk:' + id);
    if (!m || m.type !== 'view3d') return;
    let THREE;
    try { THREE = await load(); } catch (e) { SP.err(e); return; }
    UI.dialog('3-D view', (body, close) => {
      body.parentNode.classList.add('rv-wide');
      const size = pictureSize(m), canvas = h('canvas', { class: 'rv-3d', 'aria-label': '3-D model: drag to turn, pinch or wheel to zoom', tabindex: 0 });
      let view;
      try { view = makeView(THREE, canvas, size[0], size[1]); }
      catch (e) { SP.err('3-D cannot run in this browser: ' + e.message); close(); return; }
      canvas.style.aspectRatio = `${size[0]} / ${size[1]}`; canvas.style.width = `min(100%, ${56 * size[0] / size[1]}vh)`; canvas.style.margin = '0 auto';
      const stored = modelOf(m);
      let model = stored ? { name: stored.name, pos: unpack(stored.data) } : sample(), key = stored ? m.data.model : 'sample';
      const cam = Object.assign({}, START, (m.data || {}).cam);
      const name = h('span', { id: 'rv-3dname' });
      const draw = () => view.draw(cam);
      const use = () => { view.set(model.pos); name.textContent = `${model.name}, ${model.pos.length / 9} triangles`; draw(); };
      const points = new Map();
      let spread = 0;
      const zoomBy = (k) => { cam.zoom = Math.max(0.2, Math.min(20, cam.zoom * k)); };
      canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); points.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...points.values()]; spread = b ? G.dist(a, b) : 0; });
      canvas.addEventListener('pointermove', (e) => {
        const was = points.get(e.pointerId);
        if (!was) return;
        const dx = e.clientX - was[0], dy = e.clientY - was[1], tall = canvas.clientHeight || 300;
        points.set(e.pointerId, [e.clientX, e.clientY]);
        if (points.size >= 2) {
          const [a, b] = [...points.values()], d = G.dist(a, b);
          if (spread) zoomBy(d / spread);
          spread = d; cam.tx -= dx / tall / cam.zoom; cam.ty += dy / tall / cam.zoom;
        } else if (e.shiftKey || e.buttons === 2 || e.buttons === 4) { cam.tx -= 2 * dx / tall / cam.zoom; cam.ty += 2 * dy / tall / cam.zoom; }
        else { cam.theta -= dx * 0.01; cam.phi = Math.max(0.02, Math.min(Math.PI - 0.02, cam.phi - dy * 0.01)); }
        draw();
      });
      const lift = (e) => { points.delete(e.pointerId); spread = 0; };
      canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY / 500)); draw(); }, { passive: false });
      canvas.addEventListener('keydown', (e) => {
        const turn = { ArrowLeft: ['theta', -0.15], ArrowRight: ['theta', 0.15], ArrowUp: ['phi', -0.15], ArrowDown: ['phi', 0.15] }[e.key];
        if (turn) cam[turn[0]] += turn[1]; else if (e.key === '+' || e.key === '=') zoomBy(1.2); else if (e.key === '-') zoomBy(1 / 1.2); else return;
        cam.phi = Math.max(0.02, Math.min(Math.PI - 0.02, cam.phi));
        e.preventDefault(); draw();
      });
      const file = h('input', { type: 'file', id: 'rv-model', accept: '.obj,.stl', hidden: true, onchange: async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        try {
          if (f.size > 25e6) throw new Error('That model file is over 25 MB.');
          model = parse(f.name, new Uint8Array(await f.arrayBuffer())); key = SP.uid('k'); Object.assign(cam, START); use();
        } catch (err) { SP.err(err); UI.toast(err.message); }
      } });
      const look = (label, theta, phi) => h('button', { type: 'button', onclick: () => { Object.assign(cam, START, { theta, phi }); draw(); } }, label);
      body.append(
        h('div', { class: 'rv-3dbar' }, h('button', { type: 'button', onclick: () => file.click() }, 'Open .obj or .stl…'), h('button', { type: 'button', onclick: () => { model = sample(); key = 'sample'; Object.assign(cam, START); use(); } }, 'Sample box'), file, name),
        h('div', { class: 'rv-3dbar' }, look('Corner', START.theta, START.phi), look('Front', 0, Math.PI / 2), look('Side', Math.PI / 2, Math.PI / 2), look('Top', 0, 0.02),
          h('button', { type: 'button', 'aria-label': 'Zoom in', onclick: () => { zoomBy(1.25); draw(); } }, 'Zoom +'), h('button', { type: 'button', 'aria-label': 'Zoom out', onclick: () => { zoomBy(0.8); draw(); } }, 'Zoom −'), h('span', null, 'Drag turns · two fingers or wheel zoom · shift-drag moves')),
        canvas,
        h('div', { class: 'rv-3dbar', style: 'margin:8px 0 0' }, h('button', { type: 'button', id: 'rv-place', onclick: () => {
          const now = SP.store.get('mk:' + id);
          if (now) { draw(); commit(now, model, key, cam, canvas.toDataURL('image/png'), size); }
          close();
        } }, 'Use this view on the sheet'), h('button', { type: 'button', onclick: () => close() }, 'Cancel')));
      // Free the graphics memory however the dialog is closed.
      const gone = new MutationObserver(() => { if (!canvas.isConnected) { gone.disconnect(); view.dispose(); } });
      gone.observe(document.body, { childList: true });
      try { use(); } catch (e) { SP.err(e); }
    });
  }

  /* ---------- placing ---------- */
  let start = null, ghost = null;
  const clear = () => { if (ghost) ghost.remove(); ghost = null; start = null; };
  async function place(page, a, b) {
    let w = Math.abs(b[0] - a[0]), ht = Math.abs(b[1] - a[1]);
    let x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
    // A tap places a standard size.
    if (w < 20 || ht < 20) { w = 216; ht = 162; x = a[0] - w / 2; y = a[1] - ht / 2; }
    const m = SP.store.newMarkup('view3d', page, G.rectPts([x, y], [x + w, y + ht]));
    await snapshot(m, sample(), 'sample', START);
    UI.use('select'); SP.selection.set([m.id]);
    return m.id;
  }
  UI.tool({
    id: 'view3d', icon: '3D', label: '3-D view (drag a frame)', cursor: 'crosshair',
    down(e) { clear(); start = { page: e.page, pt: e.pt }; },
    move(e) {
      if (!start || e.page !== start.page) return;
      const hud = V.hud(start.page);
      if (!ghost) ghost = V.svgEl('path', { fill: 'none', stroke: '#1f5f8b', 'stroke-width': 1, 'stroke-dasharray': '4 3' }, hud);
      ghost.setAttribute('d', G.line(G.rectPts(start.pt, e.pt), true));
    },
    up(e) { const s = start; clear(); if (s) place(s.page, s.pt, e.pt).catch(SP.err); },
    cancel: clear, stop: clear,
  });
  const chosen = () => { const ids = SP.selection.ids(), m = ids.length === 1 && SP.store.get('mk:' + ids[0]); return m && m.type === 'view3d' ? m : null; };
  UI.command({ id: 'view.3dplace', label: 'Place a 3-D view', menu: 'View', run: () => { if (!SP.doc) UI.toast('Open a PDF first.'); else UI.use('view3d'); } });
  UI.command({ id: 'view.3dopen', label: 'Open the selected 3-D view…', menu: 'View', run: () => edit(chosen().id), enabled: () => !!chosen() });
  // The panel shows only while a 3-D view is selected.
  UI.panel({ id: 'view3d', side: 'right', title: '3-D view', icon: '◳', mount(body) {
    body.append(h('button', { type: 'button', id: 'rv-open3d', onclick: () => { const m = chosen(); if (m) edit(m.id); } }, 'Turn the model…'), h('p', null, 'Or double-click the view.'));
    const show = () => { body.parentNode.hidden = !chosen(); };
    SP.on('select', show); SP.on('change', show); SP.on('ready', show);
    setTimeout(show, 0);
  } });
  SP.on('ready', () => {
    // The pages hold the pointer while drawing, so the event names them, not the markup: look under the pointer.
    document.getElementById('pages').addEventListener('dblclick', (e) => { const under = document.elementFromPoint(e.clientX, e.clientY); const g = under && under.closest('g.mk'); const m = g && SP.store.get('mk:' + g.dataset.id); if (m && m.type === 'view3d') edit(m.id); });
  });
  R.view3d = { parse, sample, place, edit, snapshot, load };
})();
