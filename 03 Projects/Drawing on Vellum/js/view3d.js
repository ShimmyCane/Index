/* Drawing on Vellum: the 3-D view (three.js r160). Reads boxes; never changes the model. One renderer serves the
   live view and the stills. Orbit with one pointer, pinch or wheel to zoom (handling follows Make 3D's viewer). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COLOR = { wall: 0xf1e9d6, floor: 0xd8c19a, solid: 0xc9b28c, glass: 0x8fbfe0, proposed: 0xd9552b, ink: 0x2d2a26, paper: 0xfbf6ea };

  V.createView3d = function (canvas, onChange) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); }
    catch (e) { return null; }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLOR.paper);
    const camera = new THREE.PerspectiveCamera(35, 640 / 460, 1, 20000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9b8f7a, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-200, 400, 250);
    scene.add(sun);
    const holder = new THREE.Group();
    holder.rotation.x = -Math.PI / 2; // model Z up -> scene Y up
    scene.add(holder);
    const target = new THREE.Vector3(96, 36, -72);
    const cam = { theta: -0.6, phi: 0.85, radius: 500 };

    function place() {
      cam.phi = Math.min(Math.max(cam.phi, 0.08), 1.5);
      cam.radius = Math.min(Math.max(cam.radius, 80), 3000);
      camera.position.set(target.x + cam.radius * Math.sin(cam.phi) * Math.sin(cam.theta), target.y + cam.radius * Math.cos(cam.phi), target.z + cam.radius * Math.sin(cam.phi) * Math.cos(cam.theta));
      camera.lookAt(target);
    }
    function draw() { place(); renderer.render(scene, camera); }

    // proposed: the ids that are only proposals, drawn in red.
    function set(boxes, proposed) {
      for (const m of holder.children.slice()) { holder.remove(m); m.geometry.dispose(); m.material.dispose(); }
      for (const b of boxes) {
        const red = proposed && proposed.has(b.of);
        const glass = b.kind === 'glass';
        const mat = new THREE.MeshLambertMaterial({ color: red ? COLOR.proposed : COLOR[b.kind], transparent: glass || red, opacity: glass ? 0.45 : red ? 0.7 : 1, depthWrite: !glass });
        const geo = new THREE.BoxGeometry(...b.dimensions);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(...b.position);
        mesh.rotation.z = b.rotation_z * Math.PI / 180;
        mesh.userData = { of: b.of, proposed: red };
        holder.add(mesh);
        if (b.edges && !b.edges.length) continue;
        const outline = b.edges ? new THREE.BufferGeometry().setFromPoints(b.edges.flat().map((p) => new THREE.Vector3(...p))) : new THREE.EdgesGeometry(geo);
        const edges = new THREE.LineSegments(outline, new THREE.LineBasicMaterial({ color: red ? COLOR.proposed : COLOR.ink, transparent: true, opacity: 0.55 }));
        if (!b.edges) { edges.position.copy(mesh.position); edges.rotation.copy(mesh.rotation); } // a wall's outline is already in place
        holder.add(edges);
      }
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

    return { set, size, draw, snapshot, camera: cam, meshes: () => holder.children.filter((c) => c.isMesh) };
  };
})(window);
