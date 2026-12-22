/* Drawing on Vellum: the 3-D view (three.js r160). Reads boxes; never changes the model. One renderer serves the
   live view and the stills. Orbit with one pointer, pinch or wheel to zoom (handling follows Make 3D's viewer). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COLOR = { wood: 0xdcbd86, darkwood: 0xb0855a, metal: 0xb9c3cb, black: 0x4a4641, red: 0xd9695a, green: 0x8abb8a, blue: 0x8cb8de, yellow: 0xeec95c, white: 0xf4efe4, glass: 0x8fc3e6, proposed: 0xd9552b, ink: 0x2d2a26, paper: 0xfbf6ea };

  V.createView3d = function (canvas, onChange) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); }
    catch (e) { return null; }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLOR.paper);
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
    const cam = { theta: -0.75, phi: 1.12, radius: 90, span: 0 };   // span: the size the distance was set for

    function place() {
      cam.phi = Math.min(Math.max(cam.phi, 0.08), 1.5);
      cam.radius = Math.min(Math.max(cam.radius, 8), 1500);
      camera.position.set(target.x + cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta), target.y + cam.radius * Math.cos(cam.phi), target.z + cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta));
      camera.lookAt(target);
    }
    function draw() { place(); renderer.render(scene, camera); }

    // One part's shape, placed in model coordinates (z up).
    function build(part) {
      if (part.shape === 'rod') {
        const a = new THREE.Vector3(...part.from), b = new THREE.Vector3(...part.to), dir = b.clone().sub(a);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(part.d / 2, part.d / 2, dir.length(), 24));
        mesh.position.copy(a).addScaledVector(dir, 0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); // cylinders are made along y
        return mesh;
      }
      let mesh;
      if (part.shape === 'box') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(...part.size));
        mesh.rotation.set(...(part.turn || [0, 0, 0]).map((d) => d * Math.PI / 180));
      } else if (part.shape === 'disc') {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(part.d / 2, part.d / 2, part.t, 40));
        if (part.axis === 'x') mesh.rotation.z = Math.PI / 2;
        if (part.axis === 'z') mesh.rotation.x = Math.PI / 2;
      } else if (part.shape === 'ring') {
        mesh = new THREE.Mesh(new THREE.TorusGeometry(part.d / 2 - part.t / 2, part.t / 2, 12, 48)); // lies square to z
        if (part.axis === 'x') mesh.rotation.y = Math.PI / 2;
        if (part.axis === 'y') mesh.rotation.x = Math.PI / 2;
      } else if (part.shape === 'cone') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(part.d / 2, part.h, part.sides || 24));
        mesh.rotation.x = Math.PI / 2;
      } else mesh = new THREE.Mesh(new THREE.SphereGeometry(part.d / 2, 24, 16));
      mesh.position.set(part.center[0], part.center[1], part.center[2] + (part.shape === 'cone' ? part.h / 2 : 0));
      return mesh;
    }
    // proposed: the ids that are only proposals, drawn in red.
    function set(parts, proposed) {
      for (const m of holder.children.slice()) { holder.remove(m); m.geometry.dispose(); m.material.dispose(); }
      for (const part of parts) {
        const red = proposed && proposed.has(part.id);
        const glass = part.color === 'glass';
        const mesh = build(part);
        mesh.material = new THREE.MeshLambertMaterial({ color: red ? COLOR.proposed : COLOR[part.color], transparent: glass || red, opacity: glass ? 0.45 : red ? 0.75 : 1, depthWrite: !glass });
        mesh.userData = { of: part.id, proposed: red };
        holder.add(mesh);
        if (part.shape === 'ball' || part.shape === 'ring') continue;
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 35), new THREE.LineBasicMaterial({ color: red ? COLOR.proposed : COLOR.ink, transparent: true, opacity: 0.5 }));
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
    // A still picture of the view at w x h pixels.
    function snapshot(w, h) {
      const keep = [canvas.width, canvas.height];
      size(w, h); draw();
      const out = document.createElement('canvas');
      out.width = Math.round(w); out.height = Math.round(h);
      out.getContext('2d').drawImage(canvas, 0, 0);
      if (keep[0] && keep[1]) { size(keep[0], keep[1]); draw(); }
      return out;
    }

    const touches = new Map();
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); });
    canvas.addEventListener('pointermove', (e) => {
      const was = touches.get(e.pointerId);
      if (!was) return;
      const before = [...touches.values()];
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 1) { cam.theta -= (e.clientX - was[0]) * 0.008; cam.phi -= (e.clientY - was[1]) * 0.008; }
      else {
        const after = [...touches.values()];
        const gap = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
        cam.radius *= gap(before) / gap(after);
      }
      draw();
    });
    const up = (e) => { if (touches.delete(e.pointerId) && !touches.size && onChange) onChange(); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); cam.radius *= Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)); draw(); }, { passive: false });

    return { set, size, draw, snapshot, forget: () => { cam.span = 0; }, camera: cam, meshes: () => holder.children.filter((c) => c.isMesh) };
  };
})(window);
