/* Drawing on Vellum: the 3-D view (three.js r160). Reads boxes; never changes the model. One renderer serves the
   live view and the stills. Drag to turn; two fingers, Shift, the middle or the right button slide the view; pinch,
   the wheel or Ctrl zoom (the handling and the slide follow Make 3D's viewer). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COLOR = { wood: 0xdcbd86, darkwood: 0xb0855a, metal: 0xb9c3cb, black: 0x4a4641, red: 0xd9695a, green: 0x8abb8a, blue: 0x8cb8de, yellow: 0xeec95c, white: 0xf4efe4, glass: 0x8fc3e6, proposed: 0xd9552b, ink: 0x2d2a26, paper: 0xfbf6ea };

  V.COLOR = COLOR;
  // One part's shape, placed in model coordinates (z up). rough: fewer faces, for files.
  V.partMesh = function (part, rough) {
    const n = (fine, few) => (rough ? few : fine);
    if (part.shape === 'rod') {
      const a = new THREE.Vector3(...part.from), b = new THREE.Vector3(...part.to), dir = b.clone().sub(a);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(part.d / 2, part.d / 2, dir.length(), n(24, 16)));
      mesh.position.copy(a).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); // cylinders are made along y
      return mesh;
    }
    let mesh;
    if (part.shape === 'box') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(...part.size));
      mesh.rotation.set(...(part.turn || [0, 0, 0]).map((d) => d * Math.PI / 180));
    } else if (part.shape === 'disc') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(part.d / 2, part.d / 2, part.t, n(40, 32)));
      if (part.axis === 'x') mesh.rotation.z = Math.PI / 2;
      if (part.axis === 'z') mesh.rotation.x = Math.PI / 2;
    } else if (part.shape === 'ring') {
      mesh = new THREE.Mesh(new THREE.TorusGeometry(part.d / 2 - part.t / 2, part.t / 2, n(12, 8), n(48, 24))); // lies square to z
      if (part.axis === 'x') mesh.rotation.y = Math.PI / 2;
      if (part.axis === 'y') mesh.rotation.x = Math.PI / 2;
    } else if (part.shape === 'cone') {
      mesh = new THREE.Mesh(new THREE.ConeGeometry(part.d / 2, part.h, part.sides || 24));
      mesh.rotation.x = Math.PI / 2;
    } else mesh = new THREE.Mesh(new THREE.SphereGeometry(part.d / 2, n(24, 14), n(16, 9)));
    mesh.position.set(part.center[0], part.center[1], part.center[2] + (part.shape === 'cone' ? part.h / 2 : 0));
    return mesh;
  };

  V.createView3d = function (canvas, onChange) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); }
    catch (e) { return null; }
    renderer.localClippingEnabled = true;
    const scene = new THREE.Scene();
    const sheet = new THREE.Color(COLOR.paper);
    scene.background = sheet;
    const camera = new THREE.PerspectiveCamera(35, 640 / 460, 0.5, 20000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9b8f7a, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-200, 400, 250);
    scene.add(sun);
    const floor = new THREE.GridHelper(120, 20, 0xd5ccb6, 0xe4ddca); // 6 in squares on the ground
    scene.add(floor);
    const holder = new THREE.Group();
    holder.rotation.x = -Math.PI / 2; // model Z up -> scene Y up
    scene.add(holder);
    const target = new THREE.Vector3(0, 12, 0);
    const cam = { theta: -0.75, phi: 1.12, radius: 90, span: 0, pan: [0, 0, 0] };   // span: the size the distance was set for; pan: slid off the middle
    const focus = new THREE.Vector3();

    function place() {
      cam.phi = Math.min(Math.max(cam.phi, 0.08), 1.5);
      cam.radius = Math.min(Math.max(cam.radius, 8), 1500);
      focus.set(target.x + cam.pan[0], target.y + cam.pan[1], target.z + cam.pan[2]);
      camera.position.set(focus.x + cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta), focus.y + cam.radius * Math.cos(cam.phi), focus.z + cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta));
      camera.lookAt(focus);
    }
    function draw() { place(); renderer.render(scene, camera); }

    // Slide the point looked at across the screen, by pixels of a canvas so many pixels high.
    function pan(dx, dy) {
      const k = 2 * cam.radius * Math.tan(35 * Math.PI / 360) / (canvas.clientHeight || 1);
      place();
      camera.updateMatrixWorld();
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const by = right.multiplyScalar(-dx * k).addScaledVector(up, dy * k);
      cam.pan = [cam.pan[0] + by.x, cam.pan[1] + by.y, cam.pan[2] + by.z];
    }

    const build = V.partMesh;

    // proposed: the ids that are only proposals. look: { red: draw them in red, cut: hide all above this height }.
    // key: the same key means the same parts, so nothing is built again.
    let made = null;
    function set(parts, proposed, key, look) {
      if (key && key === made) { aim(parts); return; }
      made = key || null;
      for (const m of holder.children.slice()) { holder.remove(m); m.geometry.dispose(); m.material.dispose(); }
      // The height is model z, which is up (y) in the scene.
      const cut = look && Number.isFinite(look.cut) ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), look.cut)] : null;
      for (const part of parts) {
        const only = !!(proposed && proposed.has(part.id)), red = only && !!(look && look.red);
        const glass = part.color === 'glass';
        const mesh = build(part);
        mesh.material = new THREE.MeshLambertMaterial({ color: red ? COLOR.proposed : COLOR[part.color], transparent: glass || red, opacity: glass ? 0.45 : red ? 0.75 : 1, depthWrite: !glass, clippingPlanes: cut });
        mesh.userData = { of: part.id, proposed: only, red };
        holder.add(mesh);
        if (cut && !glass) {      // the inside faces, seen through the cut, painted flat and dark: the solid looks filled
          const fill = new THREE.Mesh(mesh.geometry.clone(), new THREE.MeshBasicMaterial({ color: new THREE.Color(red ? COLOR.proposed : COLOR[part.color]).multiplyScalar(0.45), side: THREE.BackSide, clippingPlanes: cut }));
          fill.position.copy(mesh.position);
          fill.quaternion.copy(mesh.quaternion);
          fill.userData = { fill: true };
          holder.add(fill);
        }
        if (part.shape === 'ball' || part.shape === 'ring') continue;
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 35), new THREE.LineBasicMaterial({ color: red ? COLOR.proposed : COLOR.ink, transparent: true, opacity: 0.5, clippingPlanes: cut }));
        edges.position.copy(mesh.position);
        edges.quaternion.copy(mesh.quaternion);
        holder.add(edges);
      }
      aim(parts);
    }
    // Look at the middle of the invention. The distance changes only when its size does, so zooming is kept.
    function aim(parts) {
      const b = V.bounds(parts);
      const size3 = b ? Math.max(...b.max.map((n, i) => n - b.min[i])) : 30;
      if (b) target.set((b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, -(b.min[1] + b.max[1]) / 2);
      else target.set(0, 8, 0);
      if (!cam.span || size3 > cam.span * 1.2 || size3 < cam.span / 1.2) { cam.span = size3; cam.radius = size3 * 2.25; }
    }
    function size(w, h) {
      renderer.setPixelRatio(1);
      renderer.setSize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    // See-through: no paper and no ground, so what lies under the view shows.
    function clear(on) { scene.background = on ? null : sheet; floor.visible = !on; }
    // The parts as plain triangles in model inches, for a file (js/export3d.js).
    function triangles(parts) {
      const at = new THREE.Vector3();
      return parts.map((part) => {
        const mesh = build(part, true), flat = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, p = flat.attributes.position;
        mesh.updateMatrix();
        const tris = [];
        for (let i = 0; i + 2 < p.count; i += 3) {
          const three = [0, 1, 2].map((k) => at.fromBufferAttribute(p, i + k).applyMatrix4(mesh.matrix).toArray());
          const same = (a, b) => a.every((q, k) => Math.abs(q - b[k]) < 1e-6);
          if (!same(three[0], three[1]) && !same(three[1], three[2]) && !same(three[2], three[0])) tris.push(...three.flat());   // a ball's poles
        }
        const hex = COLOR[part.color] || COLOR.wood;
        if (flat !== mesh.geometry) flat.dispose();
        mesh.geometry.dispose();
        return { id: part.id, name: part.name, color: part.color, rgb: [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((c) => c / 255), opacity: part.color === 'glass' ? 0.45 : 1, tris };
      });
    }
    // A still picture of the view at w x h pixels.
    function snapshot(w, h, through) {
      const keep = [canvas.width, canvas.height], was = !scene.background;
      clear(!!through);
      size(w, h); draw();
      const out = document.createElement('canvas');
      out.width = Math.round(w); out.height = Math.round(h);
      out.getContext('2d').drawImage(canvas, 0, 0);
      clear(was);
      if (keep[0] && keep[1]) { size(keep[0], keep[1]); draw(); }
      return out;
    }

    const touches = new Map();
    let how = 'turn';
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); how = e.shiftKey || e.button === 1 || e.button === 2 ? 'pan' : e.ctrlKey || e.metaKey ? 'zoom' : 'turn'; canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); });
    canvas.addEventListener('pointermove', (e) => {
      const was = touches.get(e.pointerId);
      if (!was) return;
      const before = [...touches.values()];
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 1 && how === 'pan') pan(e.clientX - was[0], e.clientY - was[1]);
      else if (touches.size === 1 && how === 'zoom') cam.radius *= Math.exp((e.clientY - was[1]) * 0.008);
      else if (touches.size === 1) { cam.theta -= (e.clientX - was[0]) * 0.008; cam.phi -= (e.clientY - was[1]) * 0.008; }
      else {
        const after = [...touches.values()];
        const gap = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
        const mid = (p, k) => (p[0][k] + p[1][k]) / 2;
        cam.radius *= gap(before) / gap(after);
        pan(mid(after, 0) - mid(before, 0), mid(after, 1) - mid(before, 1));
      }
      draw();
    });
    const up = (e) => { if (touches.delete(e.pointerId) && !touches.size && onChange) onChange(); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); cam.radius *= Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)); draw(); if (onChange) onChange(); }, { passive: false });

    // locked: the picture does not turn, zoom or take a press. The capture listeners run first and stop the rest.
    const api = { locked: false };
    for (const type of ['pointerdown', 'pointermove', 'wheel']) {
      canvas.addEventListener(type, (e) => { if (api.locked) { e.stopImmediatePropagation(); if (type === 'wheel') e.preventDefault(); } }, { capture: true, passive: type !== 'wheel' });
    }
    return Object.assign(api, { set, size, draw, snapshot, clear, triangles, forget: () => { cam.span = 0; }, camera: cam, meshes: () => holder.children.filter((c) => c.isMesh && !c.userData.fill) });
  };
})(window);
