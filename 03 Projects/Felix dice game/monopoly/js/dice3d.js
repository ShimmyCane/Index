/* Felix Monopoly: the wooden 3-D die. The three.js code is copied from ../index.html (the routine game)
   and turned into a module: window.FelixDice3D = { init(containerEl), roll(face) -> Promise, rest(), setSound(on) }.
   Same look: wood faces, pips, bounces and wooden knocks made with Web Audio. If three.js or WebGL is missing,
   a CSS cube is used instead. Classic script, no build step. */
(function () {
  "use strict";

  // The die is 72 px on a side in CSS units. three.js units: 1 unit = 100 px.
  var CUBE = { W: 72, H: 72, D: 72 };
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 3, 6, 2, 5, 8] };
  // Rotation that brings each number's face to the front (opposite faces add to 7).
  var FACE_ROT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };

  var dice = [], soundFlag = true;          // one entry per die: { roll(face), rest() }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clampFace(n) { n = Math.round(Number(n)); return (n >= 1 && n <= 6) ? n : 1; }

  // ---- CSS cube (fallback) ----
  function faceEl(n, transform, w, h) {
    var f = document.createElement("div");
    f.className = "face";
    f.style.width = w + "px";
    f.style.height = h + "px";
    f.style.left = ((CUBE.W - w) / 2) + "px";
    f.style.top = ((CUBE.H - h) / 2) + "px";
    f.style.transform = transform;
    (PIPS[n] || []).forEach(function (cell) {
      var p = document.createElement("span");
      p.className = "pip";
      var col = cell % 3, row = Math.floor(cell / 3);
      p.style.left = (w / 2 + (col - 1) * w / 4) + "px";
      p.style.top = (h / 2 + (row - 1) * h / 4) + "px";
      f.appendChild(p);
    });
    return f;
  }

  function buildCssCube(host) {
    var W = CUBE.W, H = CUBE.H, D = CUBE.D;
    var cubeEl = document.createElement("div");
    cubeEl.className = "cube";
    cubeEl.style.width = W + "px";
    cubeEl.style.height = H + "px";
    cubeEl.appendChild(faceEl(1, "translateZ(" + (D / 2) + "px)", W, H));
    cubeEl.appendChild(faceEl(6, "rotateY(180deg) translateZ(" + (D / 2) + "px)", W, H));
    cubeEl.appendChild(faceEl(3, "rotateY(90deg) translateZ(" + (W / 2) + "px)", D, H));
    cubeEl.appendChild(faceEl(4, "rotateY(-90deg) translateZ(" + (W / 2) + "px)", D, H));
    cubeEl.appendChild(faceEl(2, "rotateX(90deg) translateZ(" + (H / 2) + "px)", W, D));
    cubeEl.appendChild(faceEl(5, "rotateX(-90deg) translateZ(" + (H / 2) + "px)", W, D));
    host.appendChild(cubeEl);
    cubeEl.style.transform = "rotateZ(-4deg) rotateX(-18deg) rotateY(24deg)";
    return {
      roll: function (n) { return cssRoll(cubeEl, n); },
      rest: function () {}
    };
  }

  function cssRoll(cubeEl, n) {
    var base = FACE_ROT[n] || [0, 0];
    var spinX = 360 * (2 + Math.floor(Math.random() * 2));
    var spinY = 360 * (2 + Math.floor(Math.random() * 2));
    cubeEl.style.transform = "rotateZ(-4deg) rotateX(" + (base[0] + spinX) + "deg) rotateY(" + (base[1] + spinY) + "deg)";
    return wait(1150);
  }

  // ---- three.js die (copied from the routine game; returns null if WebGL is not available) ----
  function startThreeDice(host) {
    if (!window.THREE) return null;
    try {
      var T = window.THREE;
      var SCALE = 100;                          // CUBE is in px; three.js units are 1 = 100 px
      var w = CUBE.W / SCALE, h = CUBE.H / SCALE, d = CUBE.D / SCALE;
      var size = 120;
      var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size);
      renderer.domElement.style.width = size + "px";
      renderer.domElement.style.height = size + "px";
      host.appendChild(renderer.domElement);

      var scene = new T.Scene();
      var camera = new T.PerspectiveCamera(30, 1, 0.1, 10);
      camera.position.set(0, 0.1, 3.4);
      scene.add(new T.AmbientLight(0xffffff, 0.8));
      var sun = new T.DirectionalLight(0xffffff, 0.9);
      sun.position.set(1.5, 2.5, 3);
      scene.add(sun);

      // One canvas texture per face, with the pips for that number.
      // Box face order is +x, -x, +y, -y, +z, -z.
      function faceTexture(n) {
        var c = document.createElement("canvas");
        c.width = 256; c.height = 256;
        var g = c.getContext("2d");
        g.fillStyle = "#a06d3e";                      // wood, sampled from the photographed die
        g.fillRect(0, 0, 256, 256);
        // short, random grain streaks (not stripes)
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
        g.strokeStyle = "rgba(60,32,12,0.6)";         // soft edge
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
      var ORDER = [3, 4, 2, 5, 1, 6];
      var mats = ORDER.map(function (n) { return new T.MeshLambertMaterial({ map: faceTexture(n) }); });
      var mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mats);
      var group = new T.Group();
      group.add(mesh);
      scene.add(group);

      // Outward normal of each face, in the box's own axes.
      var NORMAL = { 3: [1, 0, 0], 4: [-1, 0, 0], 2: [0, 1, 0], 5: [0, -1, 0], 1: [0, 0, 1], 6: [0, 0, -1] };
      var lastFace = 1;
      function targetQuat(n) {
        var v = NORMAL[n];
        var q = new T.Quaternion().setFromUnitVectors(new T.Vector3(v[0], v[1], v[2]), new T.Vector3(0, 0, 1));
        var yaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), (Math.random() - 0.5) * 0.5);
        return yaw.multiply(q);
      }
      function draw() { renderer.render(scene, camera); }

      // ---- Wooden knocks: made in the page with Web Audio (no sound files). ----
      var audioCtx = null, noiseBuf = null;
      function audioReady() {
        if (!soundFlag) return null;
        try {
          if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            noiseBuf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * 0.03), audioCtx.sampleRate);
            var nd = noiseBuf.getChannelData(0);
            for (var i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 3);
          }
          if (audioCtx.state === "suspended") audioCtx.resume();
          return audioCtx;
        } catch (err) { return null; }
      }
      // One knock on wood. strength 0..1 follows the impact speed: a hard landing is loud and bright.
      function woodKnock(strength) {
        var ctx = audioReady();
        if (!ctx) return;
        var t0 = ctx.currentTime;
        var amp = 0.12 + 0.6 * strength;
        var pitch = 0.92 + Math.random() * 0.16;            // no two knocks sound the same
        // the click of the two surfaces meeting
        var src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        var bp = ctx.createBiquadFilter();
        bp.type = "bandpass"; bp.frequency.value = 2400 * pitch; bp.Q.value = 1.1;
        var g1 = ctx.createGain();
        g1.gain.value = amp;
        src.connect(bp); bp.connect(g1); g1.connect(ctx.destination);
        src.start(t0);
        // the hollow body of the wood, a short falling tone
        var osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(820 * pitch, t0);
        osc.frequency.exponentialRampToValueAtTime(540 * pitch, t0 + 0.09);
        var g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, t0);
        g2.gain.exponentialRampToValueAtTime(amp * 0.7, t0 + 0.003);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
        osc.connect(g2); g2.connect(ctx.destination);
        osc.start(t0); osc.stop(t0 + 0.13);
      }

      // ---- Roll: a toss, then bounces that die down, rocking onto the face. Each landing is a knock. ----
      // D = seconds in the air, H = height in scene units. Each segment ends on a landing.
      var SEGS = [ { D: 0.50, H: 0.35 }, { D: 0.42, H: 0.30 }, { D: 0.28, H: 0.10 }, { D: 0.18, H: 0.035 } ];
      // How far the die has turned toward its face after each landing (1 = on the face).
      var SETTLE = [0.55, 0.85, 0.97, 1];
      function strengthOf(s) { return Math.min(1, (4 * SEGS[s].H / SEGS[s].D) / 4); }   // impact speed, 0..1

      function roll(n) {
        return new Promise(function (resolve) {
          var axis = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
          var target = targetQuat(n);
          var start0 = group.quaternion.clone();
          var L = [start0];                       // orientation after each landing
          var starts = [], acc = 0;
          for (var i = 0; i < SEGS.length; i++) {
            starts.push(acc);
            acc += SEGS[i].D;
            var q = new T.Quaternion().slerpQuaternions(start0, target, SETTLE[i]);
            if (i < SEGS.length - 1) {
              // a small rock off the exact line, less at each landing
              var rockAxis = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, 0).normalize();
              var rock = new T.Quaternion().setFromAxisAngle(rockAxis, (1 - SETTLE[i]) * (Math.random() - 0.5) * 0.8);
              q = rock.multiply(q);
            } else {
              q.copy(target);
            }
            L.push(q);
          }
          var total = acc;
          var knocked = 0, t0 = null;
          function frame(now) {
            if (t0 === null) t0 = now;
            var el = (now - t0) / 1000;
            if (el >= total) {
              while (knocked < SEGS.length) { woodKnock(strengthOf(knocked)); knocked++; }
              group.quaternion.copy(target);
              group.position.y = 0;
              lastFace = n;
              draw();
              resolve();
              return;
            }
            var s = SEGS.length - 1;
            for (var j = 0; j < SEGS.length; j++) { if (el < starts[j] + SEGS[j].D) { s = j; break; } }
            while (knocked < s) { woodKnock(strengthOf(knocked)); knocked++; }   // every landing so far
            var t = Math.min(1, (el - starts[s]) / SEGS[s].D);
            var ease = t * t * (3 - 2 * t);       // smooth in and out of each landing
            var pose = new T.Quaternion().slerpQuaternions(L[s], L[s + 1], ease);
            // the toss spins hard and slows; the bounces turn a little in the air
            var spin = s === 0 ? 6 * Math.PI * (1 - t) * (1 - t) : 0.5 * Math.PI * Math.sin(Math.PI * t);
            group.quaternion.copy(new T.Quaternion().setFromAxisAngle(axis, spin).multiply(pose));
            group.position.y = SEGS[s].H * 4 * t * (1 - t);     // a parabola: up and back down to the wood
            draw();
            requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        });
      }
      function rest() {
        group.quaternion.copy(targetQuat(lastFace));
        group.position.y = 0;
        draw();
      }
      rest();
      return { roll: roll, rest: rest };
    } catch (err) {
      // No WebGL on this device: use the CSS cube. Not an error.
      return null;
    }
  }

  // ---- public API ----
  // init(containerEl, count): one die per host, side by side (1 or 2; default 1).
  // Each die uses three.js when WebGL is there, otherwise the CSS cube.
  function init(containerEl, count) {
    var n = Math.max(1, Math.min(2, Math.round(Number(count)) || 1));
    dice = [];
    for (var i = 0; i < n; i++) {
      var host = document.createElement("div");
      host.className = "die-host";
      containerEl.appendChild(host);
      dice.push(startThreeDice(host) || buildCssCube(host));
    }
  }

  // Tumble die 1 to show face (1..6). Resolves when the die is at rest on that face.
  function roll(face) {
    if (!dice.length) return Promise.resolve();
    return dice[0].roll(clampFace(face));
  }

  // Tumble every die at once: faces[i] is the face of die i. Resolves when all are at rest.
  function rollMany(faces) {
    return Promise.all(dice.map(function (d, i) { return d.roll(clampFace(faces[i])); }));
  }

  function rest() { dice.forEach(function (d) { d.rest(); }); }
  function setSound(on) { soundFlag = !!on; }

  window.FelixDice3D = { init: init, roll: roll, rollMany: rollMany, rest: rest, setSound: setSound };
})();
