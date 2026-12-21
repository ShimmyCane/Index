/* Felix Monopoly: the two physical wooden dice (js/dice_physics.js).
   Exposes window.FelixDicePhysics = { create(scene, opts) }. Needs three.js (r150) as the global THREE.
   Own small integrator, no physics library, no build step. Classic script.

   ---- API ----
   var dice = FelixDicePhysics.create(scene, opts)
     scene  THREE.Scene. The two dice and their contact shadows are added to it.
     opts   {
       bounds:    { minX, maxX, minZ, maxZ }  playing area on the table, world units (default -3..3, -2..2)
       obstacles: [ { x, z, r } ]             circles the dice bounce off (hotels, houses, tokens)
       camera:    THREE.Camera                optional, used by tablePoint()
       shadow:    false hides the contact shadows
       onSettle:  function({ faces: [a, b] }) called once per roll, when both dice have settled
     }

   dice.roll()          -> Promise<[a, b]>  starts a random toss (unless a roll is running) and returns the
                                            promise of the current roll. If the dice are held, lets go first.
   dice.tap()           -> Promise<[a, b]>  a shake, then a roll from where the dice are.
   dice.grab(point)     point = THREE.Vector3 or {x, z} on the table. Picks up both dice, keeping their offsets.
   dice.move(point)     the held dice follow the point. Ignored when nothing is held (returns false).
   dice.shake(delta)    while held: jitter and spin, stronger for a bigger delta ({x, z} or {x, y}, world units).
                        Returns false when nothing is held.
   dice.release(vel?)   lets go. vel = {x, z} in units/s; without it the tracked hand velocity is used. Starts a
                        roll and returns its promise.
   dice.update(dt)      call every frame with seconds. Everything runs from here (no requestAnimationFrame).
   dice.setVisible(b)   shows or hides the dice and their shadows.
   dice.reset()         both dice back to the middle of the bounds, face 1 up. A running roll is cancelled and
                        resolved with the faces the dice are nearest to.
   dice.setObstacles(list)   dice.setBounds(b)   replace the obstacle circles or the playing area.
   dice.tablePoint(ndcX, ndcY)  THREE.Vector3 on the table (y = 0) under a pointer, needs opts.camera; else null.
   dice.isRolling()     true while a roll is running.
   dice.state()         [{ x, z, y, status, face }, ...] for tests and debugging.
   dice.onSettle        same as opts.onSettle; may be set later. A window event 'felix-dice-settled' is also
                        dispatched with detail { faces }.

   ---- Units and faces ----
   1 unit = 1 world unit. Die side 0.6 (half 0.3). The table is the plane y = 0.
   Box faces (BoxGeometry order +x,-x,+y,-y,+z,-z) carry 3,4,1,6,2,5, so opposite faces add to 7.
   Identity orientation = face 1 up.

   ---- Physics rules ----
   - A die is a circle of radius 0.36 for every collision.
   - Friction: 2.0 units/s^2 constant plus 0.2/s of the speed (a throw stops in about 2 s).
   - Walls, obstacle circles and the other die: restitution 0.5. Velocity is reflected about the contact normal.
     Dice push each other apart and share the impulse.
   - Sliding turns the die like a wheel: spin target = (up x v) / half-side, spin damps at 2.2/s.
   - Still = speed < 0.05 units/s and spin < 0.4 rad/s. A die still for 0.4 s turns (0.3 s) onto the face nearest
     to up. The roll ends when both dice have settled. Cap: 4 s of rolling; at the cap every die still moving
     snaps at once.
   - Height: the centre sits at 0.3 x (sum of |y| of the three local axes), so a tumbling die lifts only as much as
     it must to keep every corner out of the table. Lying flat, y = 0.3. A held die hangs 0.9 above that and falls
     back at 6 units/s after release.
   - Rolling dice never leave the bounds: the centre is kept inside bounds shrunk by 0.36.
*/
(function () {
  "use strict";

  var SIDE = 0.6, HALF = SIDE / 2;
  var RAD = 0.36;                 // collision radius of a die
  var BOUNCE = 0.5;               // restitution
  var COULOMB = 2.0;              // constant sliding friction, units/s^2
  var VISCOUS = 0.2;              // extra friction per unit of speed, 1/s
  var SPIN_DAMP = 2.2;            // angular damping, 1/s
  var ROLL_TURN = 0.8;            // how much sliding turns the die (1 = rolling without slipping)
  var ROLL_RATE = 4;              // how fast horizontal spin catches up with that
  var STILL_SPEED = 0.05;         // units/s
  var STILL_SPIN = 0.4;           // rad/s
  var STILL_TIME = 0.4;           // s
  var SNAP_TIME = 0.3;            // s, the turn onto the face
  var CAP_TIME = 4.0;             // s of rolling before the dice are forced to settle
  var MAX_SPEED = 7;              // units/s
  var SUB = 1 / 120;              // physics substep, s
  var FALL_RATE = 6;              // visual drop speed after a release, units/s
  var HOLD_LIFT = 0.9;            // how high a held die hangs above the table
  var SHADOW_R = 0.42;
  var HALF_PI = Math.PI / 2;

  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 3, 6, 2, 5, 8] };
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z. Opposite faces add to 7.
  var NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  var VALUES = [3, 4, 1, 6, 2, 5];
  var BOUNDS0 = { minX: -3, maxX: 3, minZ: -2, maxZ: 2 };

  // Wood face, same look as js/dice3d.js: grain streaks, soft edge, dark pips.
  function makeFaceTexture(T, n) {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    var g = c.getContext("2d");
    g.fillStyle = "#a06d3e";
    g.fillRect(0, 0, 256, 256);
    g.lineCap = "round";
    for (var i = 0; i < 22; i++) {
      var x = Math.random() * 256, y = Math.random() * 256, len = 30 + Math.random() * 60;
      g.strokeStyle = Math.random() < 0.5 ? "rgba(90,50,20,0.16)" : "rgba(255,225,180,0.12)";
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y + (Math.random() - 0.5) * 8, x + len, y + (Math.random() - 0.5) * 6);
      g.stroke();
    }
    g.strokeStyle = "rgba(60,32,12,0.6)";
    g.lineWidth = 10;
    g.strokeRect(5, 5, 246, 246);
    g.fillStyle = "#2b1a0c";
    (PIPS[n] || []).forEach(function (cell) {
      g.beginPath();
      g.arc(64 + (cell % 3) * 64, 64 + Math.floor(cell / 3) * 64, 20, 0, Math.PI * 2);
      g.fill();
    });
    return new T.CanvasTexture(c);
  }

  function num(v) { return (typeof v === "number" && isFinite(v)) ? v : 0; }
  function deferred() {
    var res;
    var promise = new Promise(function (r) { res = r; });
    return { promise: promise, resolve: res };
  }

  function create(scene, opts) {
    var T = window.THREE;
    if (!T) throw new Error("dice_physics: THREE is not loaded");
    opts = opts || {};

    var bounds = normBounds(opts.bounds);
    var obstacles = normObstacles(opts.obstacles);
    var camera = opts.camera || null;
    var showShadow = opts.shadow !== false;
    var UP = new T.Vector3(0, 1, 0);
    var NV = NORMALS.map(function (n) { return new T.Vector3(n[0], n[1], n[2]); });
    var tmp = new T.Vector3(), tmpAxis = new T.Vector3(), spinQ = new T.Quaternion();

    var geom = new T.BoxGeometry(SIDE, SIDE, SIDE);
    var mats = VALUES.map(function (v) { return new T.MeshLambertMaterial({ map: makeFaceTexture(T, v) }); });
    var shadowGeom = new T.CircleGeometry(SHADOW_R, 28);

    function makeBody() {
      var mesh = new T.Mesh(geom, mats);
      scene.add(mesh);
      var shadow = new T.Mesh(shadowGeom, new T.MeshBasicMaterial({
        color: 0x2b1a0c, transparent: true, opacity: 0.25, depthWrite: false
      }));
      shadow.rotation.x = -HALF_PI;
      shadow.visible = showShadow;
      scene.add(shadow);
      return {
        mesh: mesh, shadow: shadow,
        x: 0, z: 0, y: HALF, vx: 0, vz: 0, w: new T.Vector3(),
        status: "settled",          // free | held | snapping | settled
        still: 0, snapT: 0, face: 1,
        hvx: 0, hvz: 0,             // tracked hand velocity while held
        off: { x: 0, z: 0 },        // offset from the pointer while held
        from: new T.Quaternion(), to: new T.Quaternion()
      };
    }

    var dice = [makeBody(), makeBody()];
    var pending = null;             // deferred for the running roll
    var rolling = false, rollT = 0, capped = false;
    var ptr = { x: 0, z: 0 };
    var shakeE = 0;
    var visible = true;

    // ---- orientation helpers ----
    function upIndex(q) {
      var best = 0, by = -2;
      for (var i = 0; i < 6; i++) {
        tmp.copy(NV[i]).applyQuaternion(q);
        if (tmp.y > by) { by = tmp.y; best = i; }
      }
      return best;
    }
    function faceOf(q) { return VALUES[upIndex(q)]; }
    // Height of the centre so that the lowest corner just touches the table.
    function liftOf(q) {
      var s = 0;
      for (var a = 0; a < 3; a++) {
        tmp.set(a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0).applyQuaternion(q);
        s += Math.abs(tmp.y);
      }
      return HALF * s;
    }
    // Nearest face-up orientation: the face closest to +Y goes to +Y, then yaw snaps to a quarter turn.
    function settleQuat(q) {
      var i = upIndex(q);
      var w = NV[i].clone().applyQuaternion(q);
      var out = new T.Quaternion().setFromUnitVectors(w, UP).multiply(q);
      var ax = new T.Vector3(1, 0, 0).applyQuaternion(out);
      var a = Math.atan2(ax.z, ax.x);
      var k = Math.round(a / HALF_PI) * HALF_PI;
      var yaw = new T.Quaternion().setFromAxisAngle(UP, a - k);
      return yaw.multiply(out).normalize();
    }

    // ---- bounds and obstacles ----
    function normBounds(b) {
      b = b || BOUNDS0;
      return { minX: num(b.minX), maxX: num(b.maxX), minZ: num(b.minZ), maxZ: num(b.maxZ) };
    }
    function normObstacles(list) {
      return (list || []).map(function (o) { return { x: num(o.x), z: num(o.z), r: Math.max(0, num(o.r)) }; });
    }
    function clampBody(d) {
      var lo = bounds.minX + RAD, hi = bounds.maxX - RAD;
      if (lo > hi) d.x = (bounds.minX + bounds.maxX) / 2;
      else if (d.x < lo) { d.x = lo; if (d.vx < 0) d.vx = -d.vx * BOUNCE; }
      else if (d.x > hi) { d.x = hi; if (d.vx > 0) d.vx = -d.vx * BOUNCE; }
      lo = bounds.minZ + RAD; hi = bounds.maxZ - RAD;
      if (lo > hi) d.z = (bounds.minZ + bounds.maxZ) / 2;
      else if (d.z < lo) { d.z = lo; if (d.vz < 0) d.vz = -d.vz * BOUNCE; }
      else if (d.z > hi) { d.z = hi; if (d.vz > 0) d.vz = -d.vz * BOUNCE; }
    }

    // ---- physics of one free die, one substep ----
    function stepFree(d, h) {
      d.x += d.vx * h;
      d.z += d.vz * h;
      var sp = Math.hypot(d.vx, d.vz);
      if (sp > 0) {
        var ns = Math.max(0, sp - (COULOMB + VISCOUS * sp) * h);
        var f = ns / sp;
        d.vx *= f; d.vz *= f;
      }
      // sliding turns the die like a wheel: spin = (up x v) / half-side
      var k = Math.min(1, ROLL_RATE * h);
      d.w.x += ((d.vz / HALF * ROLL_TURN) - d.w.x) * k;
      d.w.z += ((-d.vx / HALF * ROLL_TURN) - d.w.z) * k;
      d.w.multiplyScalar(Math.exp(-SPIN_DAMP * h));
      var wl = d.w.length();
      if (wl > 1e-9) {
        spinQ.setFromAxisAngle(tmpAxis.copy(d.w).divideScalar(wl), wl * h);
        d.mesh.quaternion.premultiply(spinQ).normalize();
      }
      // obstacle circles
      for (var o = 0; o < obstacles.length; o++) {
        var ob = obstacles[o];
        var dx = d.x - ob.x, dz = d.z - ob.z;
        var dist = Math.hypot(dx, dz);
        var minD = ob.r + RAD;
        if (dist < minD) {
          var nx, nz;
          if (dist > 1e-6) { nx = dx / dist; nz = dz / dist; }
          else { var an = Math.random() * Math.PI * 2; nx = Math.cos(an); nz = Math.sin(an); }
          d.x = ob.x + nx * minD;
          d.z = ob.z + nz * minD;
          var vn = d.vx * nx + d.vz * nz;
          if (vn < 0) {
            d.vx -= (1 + BOUNCE) * vn * nx;
            d.vz -= (1 + BOUNCE) * vn * nz;
          }
        }
      }
    }

    function wake(d) {
      if (d.status === "snapping" || d.status === "settled") {
        d.status = "free"; d.still = 0; d.snapT = 0;
      }
    }

    // Two dice: equal masses, held die counts as infinitely heavy.
    function collideDice(a, b) {
      var ima = a.status === "held" ? 0 : 1, imb = b.status === "held" ? 0 : 1;
      if (ima + imb === 0) return;
      var dx = b.x - a.x, dz = b.z - a.z;
      var dist = Math.hypot(dx, dz);
      var minD = 2 * RAD;
      if (dist >= minD) return;
      var nx, nz;
      if (dist > 1e-6) { nx = dx / dist; nz = dz / dist; } else { nx = 1; nz = 0; }
      var ov = minD - dist;
      var sa = ov * ima / (ima + imb), sb = ov * imb / (ima + imb);
      a.x -= nx * sa; a.z -= nz * sa;
      b.x += nx * sb; b.z += nz * sb;
      wake(a); wake(b);
      var vrel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (vrel < 0) {
        var J = (1 + BOUNCE) * vrel / (ima + imb);
        a.vx += J * ima * nx; a.vz += J * ima * nz;
        b.vx -= J * imb * nx; b.vz -= J * imb * nz;
      }
    }

    // ---- hand ----
    function updateHeld(d, dt) {
      var jit = shakeE > 0.02 ? 0.04 + 0.3 * shakeE : 0;
      var tx = ptr.x + d.off.x + (Math.random() * 2 - 1) * jit;
      var tz = ptr.z + d.off.z + (Math.random() * 2 - 1) * jit;
      var k = 1 - Math.exp(-25 * dt);
      var nx = d.x + (tx - d.x) * k, nz = d.z + (tz - d.z) * k;
      var ivx = (nx - d.x) / dt, ivz = (nz - d.z) / dt;
      d.hvx += (ivx - d.hvx) * 0.5;
      d.hvz += (ivz - d.hvz) * 0.5;
      d.vx = d.hvx; d.vz = d.hvz;
      d.x = nx; d.z = nz;
      if (shakeE > 0.02) {
        d.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
          .multiplyScalar(3 + 12 * shakeE);
      } else {
        d.w.multiplyScalar(Math.exp(-SPIN_DAMP * dt));
      }
      var wl = d.w.length();
      if (wl > 1e-9) {
        spinQ.setFromAxisAngle(tmpAxis.copy(d.w).divideScalar(wl), wl * dt);
        d.mesh.quaternion.premultiply(spinQ).normalize();
      }
    }

    // ---- settle ----
    function startSnap(d) {
      d.status = "snapping";
      d.snapT = 0; d.still = 0;
      d.vx = 0; d.vz = 0;
      d.w.set(0, 0, 0);
      d.from.copy(d.mesh.quaternion);
      d.to.copy(settleQuat(d.from));
      d.face = faceOf(d.to);
    }

    function finish() {
      var faces = [dice[0].face, dice[1].face];
      rolling = false; capped = false;
      var p = pending; pending = null;
      if (typeof api.onSettle === "function") api.onSettle({ faces: faces.slice() });
      try {
        window.dispatchEvent(new CustomEvent("felix-dice-settled", { detail: { faces: faces.slice() } }));
      } catch (e) { /* no window events: not an error */ }
      if (p) p.resolve(faces.slice());
    }

    function anyHeld() { return dice[0].status === "held" || dice[1].status === "held"; }

    function syncBody(d, dt) {
      var L = liftOf(d.mesh.quaternion);
      if (d.status === "held") d.y = L + HOLD_LIFT;
      else d.y = Math.max(L, d.y - FALL_RATE * dt);
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.visible = visible;
      d.shadow.position.set(d.x, 0.004, d.z);
      d.shadow.material.opacity = 0.28 * Math.max(0.25, 1 - Math.max(0, d.y - HALF) * 1.2);
      d.shadow.visible = visible && showShadow;
    }

    // ---- public ----
    function release(velocity) {
      var base = null;
      if (velocity && isFinite(velocity.x) && isFinite(velocity.z)) base = { x: velocity.x, z: velocity.z };
      dice.forEach(function (d) {
        var vx, vz;
        if (base) { vx = base.x; vz = base.z; }
        else if (d.status === "held") { vx = d.hvx; vz = d.hvz; }
        else { vx = 0; vz = 0; }
        vx += (Math.random() - 0.5) * 0.6;
        vz += (Math.random() - 0.5) * 0.6;
        var sp = Math.hypot(vx, vz);
        if (sp < 0.8) {                       // a let-go with no movement still rolls
          var a = Math.random() * Math.PI * 2, s = 2.5 + Math.random() * 1.0;
          vx = Math.cos(a) * s; vz = Math.sin(a) * s; sp = s;
        }
        if (sp > MAX_SPEED) { vx *= MAX_SPEED / sp; vz *= MAX_SPEED / sp; sp = MAX_SPEED; }
        d.vx = vx; d.vz = vz;
        d.hvx = 0; d.hvz = 0;
        d.status = "free"; d.still = 0; d.snapT = 0;
        d.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
          .multiplyScalar(6 + 1.5 * sp);
      });
      shakeE = 0;
      rolling = true; rollT = 0; capped = false;
      if (!pending) pending = deferred();
      return pending.promise;
    }

    function roll() {
      if (!anyHeld() && pending) return pending.promise;
      return release();
    }

    function tap() {
      shakeE = 1;
      return roll();
    }

    function grab(p) {
      if (!p || !isFinite(p.x) || !isFinite(p.z)) return false;
      ptr.x = p.x; ptr.z = p.z;
      dice.forEach(function (d) {
        d.off.x = d.x - ptr.x; d.off.z = d.z - ptr.z;
        d.status = "held"; d.still = 0; d.snapT = 0;
        d.hvx = 0; d.hvz = 0;
      });
      shakeE = 0;
      return true;
    }

    function move(p) {
      if (!anyHeld() || !p || !isFinite(p.x) || !isFinite(p.z)) return false;
      ptr.x = p.x; ptr.z = p.z;
      return true;
    }

    function shake(delta) {
      if (!anyHeld()) return false;
      var len = 0;
      if (delta) len = Math.hypot(num(delta.x), num(delta.z !== undefined ? delta.z : delta.y));
      shakeE = Math.min(1, shakeE + 0.15 + len * 3);
      return true;
    }

    function update(dt) {
      if (!(dt > 0)) return;
      dt = Math.min(dt, 0.05);
      shakeE *= Math.exp(-2.5 * dt);
      var held = anyHeld();
      dice.forEach(function (d) { if (d.status === "held") updateHeld(d, dt); });

      var n = Math.max(1, Math.ceil(dt / SUB)), h = dt / n;
      for (var s = 0; s < n; s++) {
        for (var i = 0; i < 2; i++) if (dice[i].status === "free") stepFree(dice[i], h);
        collideDice(dice[0], dice[1]);
        for (var j = 0; j < 2; j++) clampBody(dice[j]);
      }

      if (rolling && !held) rollT += dt;
      dice.forEach(function (d) {
        if (d.status === "free") {
          var still = Math.hypot(d.vx, d.vz) < STILL_SPEED && d.w.length() < STILL_SPIN;
          d.still = still ? d.still + dt : 0;
          if (d.still >= STILL_TIME || capped) startSnap(d);
        } else if (d.status === "snapping") {
          d.snapT += dt;
          var t = Math.min(1, d.snapT / SNAP_TIME);
          var e = t * t * (3 - 2 * t);
          d.mesh.quaternion.slerpQuaternions(d.from, d.to, e);
          if (t >= 1) { d.mesh.quaternion.copy(d.to); d.status = "settled"; }
        }
      });

      if (rolling && !held && !capped && rollT >= CAP_TIME) {
        capped = true;
        dice.forEach(function (d) { if (d.status === "free") startSnap(d); });
      }
      if (rolling && !anyHeld() && dice[0].status === "settled" && dice[1].status === "settled") finish();

      dice.forEach(function (d) { syncBody(d, dt); });
    }

    function setVisible(b) {
      visible = !!b;
      dice.forEach(function (d) {
        d.mesh.visible = visible;
        d.shadow.visible = visible && showShadow;
      });
    }

    function layRest() {
      var cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
      var xs = [cx - 0.45, cx + 0.45];
      dice.forEach(function (d, i) {
        d.x = xs[i]; d.z = cz; d.y = HALF;
        d.vx = 0; d.vz = 0; d.hvx = 0; d.hvz = 0;
        d.w.set(0, 0, 0);
        d.status = "settled"; d.still = 0; d.snapT = 0;
        d.mesh.quaternion.identity();
        d.face = 1;
        syncBody(d, 0);
      });
    }

    function reset() {
      if (pending) {
        dice.forEach(function (d) {
          if (d.status !== "held") {
            d.mesh.quaternion.copy(settleQuat(d.mesh.quaternion));
            d.face = faceOf(d.mesh.quaternion);
          }
        });
        finish();
      }
      shakeE = 0;
      rolling = false; capped = false; rollT = 0;
      layRest();
    }

    function tablePoint(ndcX, ndcY) {
      if (!camera || !T.Raycaster) return null;
      var rc = new T.Raycaster();
      rc.setFromCamera(new T.Vector2(ndcX, ndcY), camera);
      var out = new T.Vector3();
      return rc.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), out) ? out : null;
    }

    function state() {
      return dice.map(function (d) {
        return { x: d.x, z: d.z, y: d.y, status: d.status, face: d.face };
      });
    }

    var api = {
      roll: roll,
      tap: tap,
      grab: grab,
      move: move,
      shake: shake,
      release: release,
      update: update,
      setVisible: setVisible,
      reset: reset,
      setObstacles: function (list) { obstacles = normObstacles(list); },
      setBounds: function (b) { bounds = normBounds(b); },
      tablePoint: tablePoint,
      isRolling: function () { return rolling || pending !== null; },
      state: state,
      onSettle: typeof opts.onSettle === "function" ? opts.onSettle : null
    };

    layRest();
    return api;
  }

  window.FelixDicePhysics = { create: create };
})();
