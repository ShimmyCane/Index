/* Felix Monopoly: the 3-D board scene (owner: scene agent).
   window.FelixScene3D.create(containerEl, opts) -> api, or null when WebGL is missing.
   Classic script, no build step. Needs three.js (global THREE) and optionally window.FelixModels
   (js/models3d.js): house(group, level), hotel(group), token(kind, colour), table({size, chairs}).
   When FelixModels is missing, simple boxes and cylinders are used instead.

   Units: the board plane is BOARD (10) world units square, lying on y = 0 (the table top when on).
   cellPositions come from the 2-D ring (side 1101 px): world = px / 1101 * BOARD - BOARD / 2 on x and z.
   2-D top (y = 0) is -z (far side), so the paper art is mapped with its top edge at -z.

   api: { scene, camera, renderer, canvas, boardSize, onFrame,
          setSpaces(spaces, cellPositions), cellPosition(spaceId) -> {x,y,z},
          setHouses(map), setTokens(list) -> Promise, moveToken(i, spaceId, ms) -> Promise,
          setTable(on), setFreeCamera(bool), zoom(delta), rotate(radians),
          render(), start(), stop(), resize(), dispose(), modelsLoaded() }
   zoom(delta): positive = closer (in), negative = further (out). Ignored while the camera is locked.
   Camera: drag (one pointer) rotates, pinch (two pointers) and the wheel zoom. Never below the table top. */
(function () {
  "use strict";

  var BOARD = 10;
  var RING_PX = 1101;
  var BOARD_Y = 0.01;            // board sits just above the table top (y = 0)
  var FLOOR_Y_FLAT = -0.03;      // with the flat board the ground is just under the paper
  var FLOOR_Y_TABLE = -1.2;      // with the 3-D table the room floor is below the table legs
  var TABLE_SIZE = 12;
  var TABLE_TOP_Y = 0;
  var MIN_CAM_Y = 0.4;           // the camera never drops below this height (table top is y = 0)
  var TOKEN_Y = 0.12;
  var TOKEN_RING = 0.22;         // tokens on one space sit on a small ring around the centre
  var DEFAULT_FLAT = { theta: 0, phi: 0.38, radius: 13.5 };
  var DEFAULT_TABLE = { theta: 0, phi: 0.8, radius: 17 };

  function hasModels() {
    var m = window.FelixModels;
    return !!(m && typeof m.house === "function" && typeof m.hotel === "function" &&
      typeof m.token === "function" && typeof m.table === "function");
  }

  function col(c, fallback) {
    try { return new THREE.Color(c === undefined || c === null ? fallback : c); }
    catch (e) { return new THREE.Color(fallback); }
  }

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function slotOffset(k, n) {
    if (n <= 1) return { x: 0, z: 0 };
    var a = k * Math.PI * 2 / n + 0.3;
    return { x: Math.cos(a) * TOKEN_RING, z: Math.sin(a) * TOKEN_RING };
  }

  function box(w, h, d, colour) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: col(colour, "#cccccc") }));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  // ---- fallbacks, used when FelixModels is missing ----
  function fallbackHouse() {
    var g = new THREE.Group();
    g.add(box(0.2, 0.14, 0.2, "#8fd3a8").translateY(0.07));
    var roof = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 4),
      new THREE.MeshLambertMaterial({ color: col("#e0785f") }));
    roof.position.y = 0.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
    g.add(roof);
    return g;
  }
  function fallbackHotel() {
    var g = new THREE.Group();
    g.add(box(0.3, 0.26, 0.26, "#f08a7a").translateY(0.13));
    var roof = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 4),
      new THREE.MeshLambertMaterial({ color: col("#b9e3d0") }));
    roof.position.y = 0.34; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
    g.add(roof);
    return g;
  }
  function fallbackToken(colour) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.2, 20),
      new THREE.MeshLambertMaterial({ color: col(colour, "#e9a3b4") }));
    body.position.y = 0.1; body.castShadow = true;
    var top = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12),
      new THREE.MeshLambertMaterial({ color: col(colour, "#e9a3b4") }));
    top.position.y = 0.24; top.castShadow = true;
    g.add(body); g.add(top);
    return g;
  }
  function fallbackTable() {
    var g = new THREE.Group();
    var top = box(TABLE_SIZE, 0.2, TABLE_SIZE, "#c9a27a");
    top.position.y = -0.1; g.add(top);
    var inset = 0.7, h = TABLE_TOP_Y - FLOOR_Y_TABLE - 0.2;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {
      var leg = box(0.35, h, 0.35, "#b08660");
      leg.position.set(s[0] * (TABLE_SIZE / 2 - inset), FLOOR_Y_TABLE + h / 2, s[1] * (TABLE_SIZE / 2 - inset));
      g.add(leg);
    });
    return g;
  }
  function fallbackChair(seatY) {
    var g = new THREE.Group();
    g.add(box(0.8, 0.1, 0.8, "#e9c9a6").translateY(seatY));
    g.add(box(0.8, 0.9, 0.1, "#e9c9a6").translateY(seatY + 0.5).translateZ(-0.36));
    return g;
  }

  // Call FelixModels.name(...). The model either fills the group it is given, or returns an Object3D.
  function modelInto(parent, name, args, fallback) {
    var m = window.FelixModels;
    var built = false;
    if (hasModels()) {
      try {
        var out = m[name].apply(m, args.concat([])); // args already contain the group where needed
        if (out && out.isObject3D) { parent.add(out); built = true; }
        else if (parent.children.length) built = true;
      } catch (e) {
        if (window.console) console.error("FelixModels." + name + " failed, using a box:", e);
      }
    }
    if (!built) parent.add(fallback());
    return parent;
  }

  function create(containerEl, opts) {
    opts = opts || {};
    if (!window.THREE || !containerEl) return null;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch (e) {
      if (window.console) console.error("WebGL is not available for the 3-D board:", e);
      return null;
    }
    var canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.touchAction = "none";      // iPad: pointer events only, no page scroll or zoom
    canvas.style.cursor = "grab";
    containerEl.appendChild(canvas);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    scene.background = col(opts.background || "#f7efe0", "#f7efe0");
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

    // ---- lights ----
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    var sun = new THREE.DirectionalLight(0xfff4e0, 0.75);
    sun.position.set(6, 14, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    var sc = sun.shadow.camera;
    sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 40;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // ---- ground (room floor with the 3-D table, or the cream surface under the flat board) ----
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80),
      new THREE.MeshLambertMaterial({ color: col("#efe3cc", "#efe3cc") }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = FLOOR_Y_FLAT;
    ground.receiveShadow = true;
    scene.add(ground);

    // ---- board plane (paper art, or a cream plane if the image cannot load) ----
    var boardMat = new THREE.MeshLambertMaterial({ color: col("#fff8e7", "#fff8e7") });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(BOARD, BOARD), boardMat);
    board.rotation.x = -Math.PI / 2;
    board.position.y = BOARD_Y;
    board.receiveShadow = true;
    scene.add(board);
    loadBoardTexture(opts.boardImage || "../art/felix_paper_board.svg", renderer, function (tex) {
      if (!tex) return;
      boardMat.map = tex;
      boardMat.color = col("#ffffff", "#ffffff");
      boardMat.needsUpdate = true;
    });

    // ---- state ----
    var cellPositions = [];
    var spaces = [];
    var houseMap = {};
    var houseGroup = new THREE.Group();
    scene.add(houseGroup);
    var tokens = [];          // { kind, colour, spaceId, mesh, anim }
    var tableObj = null;
    var tableOn = false;
    var freeCamera = true;
    var camState = { theta: DEFAULT_FLAT.theta, phi: DEFAULT_FLAT.phi, radius: DEFAULT_FLAT.radius };
    var camGoal = null;       // eased back to a default view when the camera is locked
    var running = false, rafId = 0, lastNow = 0;

    function cellPosition(spaceId) {
      var c = cellPositions[spaceId];
      return c ? { x: c.x, y: BOARD_Y, z: c.z } : { x: 0, y: BOARD_Y, z: 0 };
    }

    // ---- camera: orbit around the board centre ----
    function updateCamera() {
      camState.radius = clamp(camState.radius, 5, 30);
      camState.phi = clamp(camState.phi, 0.05, 1.5);
      // never below the table: keep the camera height above MIN_CAM_Y
      var minPhi = Math.acos(clamp(MIN_CAM_Y / camState.radius, -1, 1));
      if (camState.phi > minPhi) camState.phi = minPhi;
      var r = camState.radius, p = camState.phi, t = camState.theta;
      camera.position.set(r * Math.sin(p) * Math.sin(t), r * Math.cos(p), r * Math.sin(p) * Math.cos(t));
      camera.lookAt(0, 0, 0);
    }
    function setGoal(view) { camGoal = view; }
    function defaultView() { return tableOn ? DEFAULT_TABLE : DEFAULT_FLAT; }

    function zoomBy(factor) {
      camGoal = null;
      camState.radius *= factor;
      updateCamera();
    }
    function zoom(delta) { if (!freeCamera) return; zoomBy(Math.pow(0.85, Number(delta) || 0)); }
    function rotate(delta) {
      if (!freeCamera) return;
      camGoal = null;
      camState.theta += Number(delta) || 0;
      updateCamera();
    }

    // pointers: one finger or mouse drags to rotate, two pinch to zoom
    var pointers = {};        // id -> { x, y }
    var pinchDist = 0;
    function pointerDistance() {
      var ids = Object.keys(pointers);
      if (ids.length < 2) return 0;
      var a = pointers[ids[0]], b = pointers[ids[1]];
      return Math.hypot(a.x - b.x, a.y - b.y);
    }
    canvas.addEventListener("pointerdown", function (e) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      pinchDist = pointerDistance();
      canvas.style.cursor = "grabbing";
      camGoal = null;
    });
    canvas.addEventListener("pointermove", function (e) {
      var prev = pointers[e.pointerId];
      if (!prev) return;
      var ids = Object.keys(pointers);
      if (freeCamera) {
        if (ids.length >= 2) {
          var d = pointerDistance();
          if (pinchDist > 0 && d > 0) zoomBy(pinchDist / d);
          pinchDist = d;
        } else {
          camState.theta -= (e.clientX - prev.x) * 0.008;
          camState.phi -= (e.clientY - prev.y) * 0.006;
          updateCamera();
        }
      }
      prev.x = e.clientX; prev.y = e.clientY;
    });
    function pointerEnd(e) {
      delete pointers[e.pointerId];
      pinchDist = pointerDistance();
      if (Object.keys(pointers).length === 0) canvas.style.cursor = "grab";
    }
    canvas.addEventListener("pointerup", pointerEnd);
    canvas.addEventListener("pointercancel", pointerEnd);
    canvas.addEventListener("wheel", function (e) {
      e.preventDefault();
      if (!freeCamera) return;
      zoomBy(Math.exp(clamp(e.deltaY, -200, 200) * 0.001));
    }, { passive: false });

    // ---- size ----
    function resize() {
      var w = containerEl.clientWidth || 300, h = containerEl.clientHeight || 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    window.addEventListener("resize", resize);
    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(containerEl); }

    // ---- spaces and houses ----
    function setSpaces(newSpaces, newCells) {
      spaces = newSpaces || [];
      cellPositions = newCells || [];
      layoutTokens(0);
      setHouses(houseMap);
    }

    function setHouses(map) {
      houseMap = map || {};
      while (houseGroup.children.length) houseGroup.remove(houseGroup.children[0]);
      Object.keys(houseMap).forEach(function (key) {
        var sid = Number(key);
        var entry = houseMap[key] || {};
        var c = cellPositions[sid];
        if (!c) return;
        var rx = c.x, rz = c.z, len = Math.hypot(rx, rz) || 1;
        var tx = -rz / len, tz = rx / len;   // tangent: a row along the edge of the board
        var inX = -rx / len * 0.25, inZ = -rz / len * 0.25; // sit just inside the cell
        if (entry.hotel) {
          var hg = new THREE.Group();
          modelInto(hg, "hotel", [hg], fallbackHotel);
          hg.position.set(c.x + inX, BOARD_Y, c.z + inZ);
          houseGroup.add(hg);
          return;
        }
        var n = Math.max(0, Math.min(4, entry.houses | 0));
        for (var k = 0; k < n; k++) {
          var off = (k - (n - 1) / 2) * 0.2;
          var g = new THREE.Group();
          modelInto(g, "house", [g, 1], fallbackHouse);
          g.position.set(c.x + inX + tx * off, BOARD_Y, c.z + inZ + tz * off);
          houseGroup.add(g);
        }
      });
    }

    // ---- tokens ----
    function tokenTarget(sid, index) {
      // index: position among the tokens on the same space
      var same = tokens.filter(function (t) { return t.spaceId === sid; });
      var n = same.length;
      var c = cellPositions[sid] || { x: 0, z: 0 };
      var off = slotOffset(index, n);
      return { x: c.x + off.x, y: TOKEN_Y, z: c.z + off.z };
    }
    function layoutTokens(ms) {
      // every token: where it should be now; animate when it moved
      var promises = [];
      tokens.forEach(function (t) {
        var idx = tokens.filter(function (u) { return u.spaceId === t.spaceId; }).indexOf(t);
        var to = tokenTarget(t.spaceId, idx);
        if (!t.mesh) return;
        var cur = t.mesh.position;
        if (ms > 0 && (Math.abs(cur.x - to.x) > 1e-4 || Math.abs(cur.z - to.z) > 1e-4)) {
          promises.push(animateTo(t, to, ms));
        } else {
          cur.set(to.x, to.y, to.z);
        }
      });
      return Promise.all(promises);
    }
    function animateTo(t, to, ms) {
      ensureRunning();
      return new Promise(function (resolve) {
        var from = { x: t.mesh.position.x, y: t.mesh.position.y, z: t.mesh.position.z };
        t.anim = { from: from, to: to, start: performance.now(), dur: Math.max(1, ms), resolve: resolve };
      });
    }
    function makeTokenMesh(kind, colour) {
      var g = new THREE.Group();
      modelInto(g, "token", [kind, colour], function () { return fallbackToken(colour); });
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; } });
      scene.add(g);
      return g;
    }
    function setTokens(list) {
      list = list || [];
      var old = tokens;
      var fresh = [];
      list.forEach(function (item, i) {
        var prev = old[i];
        if (prev && prev.kind === item.kind && prev.colour === item.colour && prev.mesh) {
          prev.spaceId = item.spaceId;
          fresh.push(prev);
        } else {
          if (prev && prev.mesh) scene.remove(prev.mesh);
          var t = { kind: item.kind, colour: item.colour, spaceId: item.spaceId, mesh: null, anim: null };
          t.mesh = makeTokenMesh(item.kind, item.colour);
          var c = cellPositions[item.spaceId] || { x: 0, z: 0 };
          t.mesh.position.set(c.x, TOKEN_Y, c.z);
          fresh.push(t);
        }
      });
      old.slice(list.length).forEach(function (t) { if (t.mesh) scene.remove(t.mesh); });
      tokens = fresh;
      return layoutTokens(400);
    }
    function moveToken(i, spaceId, durationMs) {
      var t = tokens[i];
      if (!t || !t.mesh) return Promise.resolve();
      t.spaceId = spaceId;
      var ms = durationMs === undefined ? 600 : durationMs;
      var promises = [];
      tokens.forEach(function (u, j) {
        if (!u.mesh) return;
        var idx = tokens.filter(function (v) { return v.spaceId === u.spaceId; }).indexOf(u);
        var to = tokenTarget(u.spaceId, idx);
        if (j === i || Math.abs(u.mesh.position.x - to.x) > 1e-4 || Math.abs(u.mesh.position.z - to.z) > 1e-4) {
          if (ms <= 0) { u.mesh.position.set(to.x, to.y, to.z); return; }
          promises.push(animateTo(u, to, ms).then(function () { /* settled */ }));
        }
      });
      return Promise.all(promises).then(function () { return undefined; });
    }

    // ---- table ----
    function setTable(on) {
      tableOn = !!on;
      if (tableOn && !tableObj) {
        var tOpts = { size: TABLE_SIZE, chairs: opts.chairs || 4 };
        tableObj = new THREE.Group();
        var built = false;
        if (hasModels()) {
          try {
            var out = window.FelixModels.table(tOpts);
            if (out && out.isObject3D) { tableObj.add(out); built = true; }
          } catch (e) {
            if (window.console) console.error("FelixModels.table failed, using boxes:", e);
          }
        }
        if (!built) {
          tableObj.add(fallbackTable());
          var n = tOpts.chairs, R = TABLE_SIZE / 2 + 0.9;
          for (var k = 0; k < n; k++) {
            var a = k * Math.PI * 2 / n;   // axis-aligned, so chairs sit outside the table top
            var chair = fallbackChair(-0.6);
            chair.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
            chair.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
            tableObj.add(chair);
          }
        }
        tableObj.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(tableObj);
      }
      if (tableObj) tableObj.visible = tableOn;
      ground.position.y = tableOn ? FLOOR_Y_TABLE : FLOOR_Y_FLAT;
      ground.material.color = col(tableOn ? "#e8d8bd" : "#efe3cc", "#efe3cc");
      setGoal(defaultView());
      renderer.render(scene, camera);
    }

    function setFreeCamera(on) {
      freeCamera = !!on;
      if (!freeCamera) {
        pointers = {};
        setGoal(defaultView());
      } else {
        camGoal = null;
      }
    }

    // ---- loop ----
    function tickTokens(now) {
      tokens.forEach(function (t) {
        var a = t.anim;
        if (!a || !t.mesh) return;
        var p = clamp((now - a.start) / a.dur, 0, 1);
        var e = ease(p);
        var pos = t.mesh.position;
        pos.x = a.from.x + (a.to.x - a.from.x) * e;
        pos.z = a.from.z + (a.to.z - a.from.z) * e;
        pos.y = a.to.y + Math.sin(p * Math.PI) * 0.45; // a small hop while sliding
        if (p >= 1) {
          pos.set(a.to.x, a.to.y, a.to.z);
          t.anim = null;
          a.resolve();
        }
      });
    }
    function tickCamera(dt) {
      if (!camGoal) return;
      var k = clamp(dt * 5, 0, 1);
      camState.theta += (camGoal.theta - camState.theta) * k;
      camState.phi += (camGoal.phi - camState.phi) * k;
      camState.radius += (camGoal.radius - camState.radius) * k;
      updateCamera();
      if (Math.abs(camGoal.radius - camState.radius) < 0.01 && Math.abs(camGoal.phi - camState.phi) < 0.002) {
        camGoal = null;
      }
    }

    function render() { renderer.render(scene, camera); }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      tickTokens(now);
      tickCamera(dt);
      if (typeof api.onFrame === "function") {
        try { api.onFrame(dt); } catch (e) { if (window.console) console.error(e); }
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(frame);
    }
    function start() {
      if (running) return;
      running = true;
      lastNow = performance.now();
      rafId = requestAnimationFrame(frame);
    }
    function ensureRunning() { if (!running) start(); }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    function dispose() {
      stop();
      window.removeEventListener("resize", resize);
      if (ro) ro.disconnect();
      renderer.dispose();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    // ---- initial view ----
    camState.theta = DEFAULT_FLAT.theta; camState.phi = DEFAULT_FLAT.phi; camState.radius = DEFAULT_FLAT.radius;
    updateCamera();
    resize();

    var api = {
      scene: scene,
      camera: camera,
      renderer: renderer,
      canvas: canvas,
      boardSize: BOARD,
      onFrame: null,
      setSpaces: setSpaces,
      cellPosition: cellPosition,
      setHouses: setHouses,
      setTokens: setTokens,
      moveToken: moveToken,
      setTable: setTable,
      setFreeCamera: setFreeCamera,
      zoom: zoom,
      rotate: rotate,
      render: render,
      start: start,
      stop: stop,
      resize: resize,
      dispose: dispose,
      modelsLoaded: hasModels
    };
    return api;
  }

  // Paper art: draw the SVG stretched into a 1024x1024 canvas, then a texture.
  // The canvas top is the far side of the board (-z). If the browser taints the canvas (file://
  // without CORS) or the image fails, callback(null) and the plane stays cream.
  function loadBoardTexture(url, renderer, callback) {
    var img = new Image();
    img.onload = function () {
      try {
        var cv = document.createElement("canvas");
        cv.width = 1024; cv.height = 1024;
        var ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff8e7";
        ctx.fillRect(0, 0, 1024, 1024);
        // stretched to the square, so the 2-D ring lines up with the 3-D cells
        ctx.drawImage(img, 0, 0, 1024, 1024);
        ctx.getImageData(0, 0, 1, 1); // throws if the canvas is tainted
        var tex = new THREE.CanvasTexture(cv);
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
        callback(tex);
      } catch (e) {
        if (window.console) console.warn("Paper board texture not used, cream plane instead:", e && e.message);
        callback(null);
      }
    };
    img.onerror = function () { callback(null); };
    img.src = url;
  }

  window.FelixScene3D = { create: create, BOARD: BOARD, RING_PX: RING_PX };
})();
