/*
 * models3d.js: 3-D models for the Felix Monopoly-style game.
 * Houses (one per colour group), hotel, piece tokens and a table with chairs.
 *
 * Classic script. Needs three.js (r150) loaded first as the global THREE.
 * Exposes window.FelixModels. The caller adds the lights.
 *
 * Conventions: every model returns a THREE.Group, base at y = 0, centred on x = 0, z = 0.
 * Houses are about 1 unit tall and about 0.25 wide. Hotel = three houses stacked plus a flag.
 * Tokens are about 0.6 units tall, with dark outlines (an inverted-hull shell per part).
 * Lambert materials only; colours come from the game palette in js/ui.js.
 */
(function () {
  'use strict';

  var T = window.THREE;
  if (!T) { throw new Error('models3d.js needs THREE (three.js r150) loaded first'); }

  // Palette copied from js/ui.js (GROUP_COLOURS, PLAYER_COLOURS). Keep in step with that file.
  var GROUP_COLOURS = { A: "#f7a8a0", B: "#cfe5d2", C: "#cfe3f5", D: "#f5d5a8", E: "#f9e7a0", F: "#d6eec8", G: "#c8e6f5", H: "#d6cdef" };
  var PLAYER_COLOURS = ["#e0703f", "#4a9e8a", "#6b8fd6", "#c9a03a"];
  // Extra tones for details
  var INK = "#2d3a2e", PAPER = "#fffdf7", WHITE = "#ffffff", WOOD = "#c99a6b";
  var BROWN = "#b98a5e", PINK = "#f7a8a0", METAL = "#c9ced6", YELLOW = "#f9d64a";
  var WATER = "#8fd0ea", RED = "#e0703f", SKY = "#cfe3f5";

  // ---------- materials and parts ----------
  var matCache = {};
  function colourKey(c) { return (c && c.isColor) ? c.getHexString() : String(c); }
  function mat(c, side) {
    var key = colourKey(c) + "|" + (side || 0);
    if (!matCache[key]) {
      matCache[key] = new T.MeshLambertMaterial({ color: new T.Color(c), side: side || T.FrontSide });
    }
    return matCache[key];
  }
  // a colour a bit darker (f < 1) or lighter (f > 1) than c
  function shade(c, f) { return "#" + new T.Color(c).multiplyScalar(f).getHexString(); }

  function piece(geom, c, x, y, z, side) {
    var m = new T.Mesh(geom, mat(c, side));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  // B, C: the part's bottom sits at y0, so each part can stand on the one below it. S: centre at y.
  function B(w, h, d, c, x, y0, z) { return piece(new T.BoxGeometry(w, h, d), c, x, y0 + h / 2, z); }
  function C(rt, rb, h, c, x, y0, z, seg) { return piece(new T.CylinderGeometry(rt, rb, h, seg || 14), c, x, y0 + h / 2, z); }
  function S(r, c, x, y, z) { return piece(new T.SphereGeometry(r, 14, 10), c, x, y, z); }
  function lathe(pts, c) {
    var v = pts.map(function (p) { return new T.Vector2(p[0], p[1]); });
    return piece(new T.LatheGeometry(v, 20), c, 0, 0, 0, T.DoubleSide);
  }
  // a flat polygon in the XY plane, extruded along Z and centred on z = 0
  function prism(pts, depth, c, side) {
    var s = new T.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    var geo = new T.ExtrudeGeometry(s, { depth: depth, bevelEnabled: false, curveSegments: 1 });
    geo.translate(0, 0, -depth / 2);
    return piece(geo, c, 0, 0, 0, side);
  }

  // Dark outline: a slightly larger back-faced copy of every part (inverted hull).
  var outlineMat = new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.BackSide });
  function outline(group, scale) {
    group.children.slice().forEach(function (m) {
      if (!m.isMesh) return;
      var shell = new T.Mesh(m.geometry, outlineMat);
      shell.position.copy(m.position);
      shell.quaternion.copy(m.quaternion);
      shell.scale.copy(m.scale).multiplyScalar(scale || 1.09);
      group.add(shell);
    });
    return group;
  }

  // Lettered cube faces (canvas texture), cached per letter and colour.
  var texCache = {};
  function letterTex(ch, bg) {
    var key = ch + "|" + bg;
    if (texCache[key]) return texCache[key];
    var cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
    var ctx = cv.getContext("2d");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.strokeRect(10, 10, 108, 108);
    ctx.fillStyle = INK; ctx.font = "bold 84px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(ch, 64, 70);
    texCache[key] = new T.CanvasTexture(cv);
    return texCache[key];
  }
  function letterBlock(ch, c, w, h, d) {
    var plain = mat(c);
    var face = new T.MeshLambertMaterial({ map: letterTex(ch, c) });
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), [plain, plain, plain, plain, face, plain]);
    m.position.y = h / 2;
    var g = new T.Group();
    g.add(m);
    return g;
  }

  // A pencil standing on its eraser, tip up. Base at y = 0.
  function pencil(len) {
    var p = new T.Group();
    var eraserH = 0.03, ferruleH = 0.02, tipH = 0.07;
    var bodyH = len - eraserH - ferruleH - tipH;
    p.add(C(0.02, 0.02, eraserH, PINK, 0, 0, 0, 6));
    p.add(C(0.021, 0.021, ferruleH, METAL, 0, eraserH, 0, 6));
    p.add(C(0.02, 0.02, bodyH, YELLOW, 0, eraserH + ferruleH, 0, 6));
    p.add(C(0.002, 0.02, tipH, "#f2d2a9", 0, eraserH + ferruleH + bodyH, 0, 6));
    p.add(C(0.0005, 0.002, 0.02, INK, 0, len - 0.02, 0, 6));
    return p;
  }

  // Toy train parts (base at y = 0, about 0.26 long). Used by the F house and the train token.
  function trainParts(g, c) {
    g.add(B(0.26, 0.04, 0.14, INK, 0, 0.03, 0));                 // chassis
    var boiler = piece(new T.CylinderGeometry(0.055, 0.055, 0.18, 16), c, 0.02, 0.13, 0);
    boiler.rotation.z = Math.PI / 2;
    g.add(boiler);
    g.add(B(0.1, 0.14, 0.14, c, -0.1, 0.07, 0));                 // cab
    g.add(B(0.11, 0.02, 0.15, shade(c, 0.85), -0.1, 0.21, 0));   // cab roof
    g.add(C(0.02, 0.028, 0.07, INK, 0.07, 0.17, 0));             // chimney
    [-0.12, 0.06].forEach(function (x) {
      [-0.075, 0.075].forEach(function (z) {
        var w = piece(new T.CylinderGeometry(0.04, 0.04, 0.03, 14), INK, x, 0.04, z);
        w.rotation.x = Math.PI / 2;
        g.add(w);
      });
    });
  }

  // ---------- houses: one object per colour group (the board theme) ----------
  function makePaper(g, acc) {                                    // A homework: paper stack, pencil on top
    var cols = [PAPER, "#f3efe2", PAPER];
    for (var i = 0; i < 9; i++) {
      var s = B(0.2, 0.03, 0.15, cols[i % 3], ((i * 3) % 5 - 2) * 0.004, i * 0.03, ((i * 7) % 5 - 2) * 0.004);
      s.rotation.y = ((i * 5) % 7 - 3) * 0.025;
      g.add(s);
    }
    var top = 9 * 0.03;
    g.add(B(0.2, 0.004, 0.04, acc, 0, top, -0.05));              // coloured header strip on the top sheet
    var pen = pencil(0.72);
    pen.position.set(0.02, top, 0);
    pen.rotation.z = -0.08;
    g.add(pen);
  }

  function makeBooks(g, acc) {                                    // B reading: stack of books, spines out
    var cols = [PLAYER_COLOURS[0], PLAYER_COLOURS[1], acc, PLAYER_COLOURS[2], PLAYER_COLOURS[3], PLAYER_COLOURS[1]];
    var th = 0.14, y = 0;
    for (var i = 0; i < 6; i++) {
      var bk = new T.Group();
      bk.position.set(((i * 3) % 3 - 1) * 0.01, y + th / 2, ((i * 2) % 3 - 1) * 0.008);
      bk.rotation.y = ((i * 5) % 3 - 1) * 0.04;
      bk.add(piece(new T.BoxGeometry(0.2, th, 0.15), cols[i], 0, 0, 0));
      bk.add(piece(new T.BoxGeometry(0.12, th * 0.5, 0.01), PAPER, 0, 0, 0.08));  // spine label, facing out
      bk.add(piece(new T.BoxGeometry(0.008, th * 0.86, 0.14), PAPER, 0.1, 0, 0)); // page edge
      g.add(bk);
      y += th;
    }
  }

  function makeNotebook(g, acc) {                                 // C writing: notebooks and a leaning pencil
    var cols = [acc, PLAYER_COLOURS[2], PLAYER_COLOURS[1], acc, PLAYER_COLOURS[0]];
    var h = 0.055, y = 0;
    for (var i = 0; i < 5; i++) {
      var nb = new T.Group();
      nb.position.set(((i * 2) % 3 - 1) * 0.008, y, ((i * 3) % 3 - 1) * 0.01);
      nb.rotation.y = ((i * 4) % 3 - 1) * 0.05;
      nb.add(B(0.2, h, 0.26, cols[i], 0, 0, 0));
      nb.add(B(0.012, h * 0.82, 0.25, PAPER, 0.1, h * 0.09, 0));
      for (var k = 0; k < 5; k++) nb.add(S(0.009, METAL, -0.1, h / 2, -0.1 + k * 0.05));
      g.add(nb);
      y += h;
    }
    var pen = pencil(0.72);
    pen.position.set(-0.03, y, 0.02);
    pen.rotation.z = -0.22;
    g.add(pen);
  }

  function block(w, h, d, c) {                                    // one building block with four studs
    var b = new T.Group();
    b.add(B(w, h, d, c, 0, 0, 0));
    var studC = shade(c, 1.15);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
      b.add(C(0.03, 0.03, 0.025, studC, p[0] * w / 4, h, p[1] * d / 4, 14));
    });
    return b;
  }
  function makeBlocks(g, acc) {                                   // D piano: three coloured blocks
    var cols = [PLAYER_COLOURS[0], acc, PLAYER_COLOURS[2]];
    var nudge = [[0, 0, 0], [0.015, -0.01, 0.2], [-0.012, 0.008, -0.12]];
    var y = 0;
    for (var i = 0; i < 3; i++) {
      var b = block(0.22, 0.3, 0.22, cols[i]);
      b.position.set(nudge[i][0], y, nudge[i][1]);
      b.rotation.y = nudge[i][2];
      g.add(b);
      y += 0.3;
    }
  }

  function makeBrush(g, acc) {                                    // E teeth: toothbrush standing in a cup
    g.add(lathe([[0, 0], [0.085, 0], [0.1, 0.3], [0.1, 0.32], [0.088, 0.32], [0.075, 0.04], [0, 0.04]], acc));
    var br = new T.Group();
    br.position.set(0.01, 0, 0);
    br.rotation.z = -0.1;
    br.add(B(0.035, 0.4, 0.03, PLAYER_COLOURS[1], 0, 0.1, 0));    // handle
    br.add(B(0.05, 0.08, 0.03, PLAYER_COLOURS[1], 0, 0.5, 0));    // neck
    br.add(B(0.075, 0.1, 0.035, WHITE, 0, 0.58, 0));              // head
    br.add(B(0.07, 0.04, 0.03, SKY, 0, 0.68, 0));                 // bristles
    g.add(br);
  }

  function makeLetters(g, acc) {                                  // F play: lettered blocks and a toy train
    var letters = ["F", "U", "N"];
    var cols = [PLAYER_COLOURS[0], PLAYER_COLOURS[2], PLAYER_COLOURS[1]];
    var turn = [0.05, -0.08, 0.03];
    var y = 0;
    letters.forEach(function (ch, i) {
      var b = letterBlock(ch, cols[i], 0.22, 0.24, 0.22);
      b.position.set(0, y, 0);
      b.rotation.y = turn[i];
      g.add(b);
      y += 0.24;
    });
    var train = new T.Group();
    train.position.set(0, y, 0);
    train.scale.setScalar(0.8);
    trainParts(train, acc);
    g.add(train);
  }

  function makeBath(g, acc) {                                     // G bath: little tub on legs, with tap and duck
    [[-0.09, -0.05], [0.09, -0.05], [-0.09, 0.05], [0.09, 0.05]].forEach(function (p) {
      g.add(C(0.015, 0.015, 0.3, acc, p[0], 0, p[1], 10));
    });
    var tubPts = [[-0.12, 0.26], [-0.12, 0.08], [-0.115, 0.03], [-0.09, 0.005], [-0.06, 0], [0.06, 0],
                  [0.09, 0.005], [0.115, 0.03], [0.12, 0.08], [0.12, 0.26], [0.1, 0.26], [0.1, 0.1],
                  [0.095, 0.06], [0.09, 0.045], [0.06, 0.04], [-0.06, 0.04], [-0.09, 0.045],
                  [-0.095, 0.06], [-0.1, 0.1], [-0.1, 0.26]];
    var tub = prism(tubPts, 0.16, WHITE);
    tub.position.y = 0.3;
    g.add(tub);
    g.add(B(0.19, 0.01, 0.14, WATER, 0, 0.44, 0));                // water surface
    g.add(S(0.018, WHITE, 0.03, 0.5, 0.02));                      // bubbles
    g.add(S(0.012, WHITE, -0.02, 0.52, -0.03));
    g.add(S(0.015, WHITE, 0.06, 0.49, -0.02));
    g.add(S(0.04, YELLOW, -0.03, 0.46, 0));                       // rubber duck
    g.add(S(0.022, YELLOW, -0.035, 0.52, 0));
    g.add(S(0.008, RED, -0.012, 0.52, 0));
    g.add(C(0.012, 0.012, 0.1, METAL, -0.1, 0.56, -0.085, 10));   // tap
    var spout = C(0.009, 0.009, 0.07, METAL, -0.065, 0.565, -0.085, 10);
    spout.rotation.z = Math.PI / 2;
    g.add(spout);
    g.add(S(0.02, acc, -0.1, 0.67, -0.085));
  }

  function makeStory(g, acc) {                                    // H story: book with a bear bookmark
    g.add(B(0.2, 0.8, 0.05, acc, 0, 0, 0));                       // cover
    g.add(B(0.012, 0.76, 0.04, PAPER, 0.098, 0.02, 0));           // page edge
    g.add(B(0.1, 0.14, 0.006, PAPER, -0.02, 0.5, 0.026));         // title label
    g.add(B(0.02, 0.3, 0.008, RED, 0.05, 0.62, 0));               // ribbon bookmark
    g.add(S(0.05, BROWN, 0.05, 0.97, 0));                         // bear head
    g.add(S(0.02, BROWN, 0.03, 1.01, 0));                         // ears
    g.add(S(0.02, BROWN, 0.07, 1.01, 0));
    g.add(S(0.022, "#f7e3c6", 0.05, 0.955, 0.04));                // muzzle
    g.add(S(0.008, INK, 0.04, 0.975, 0.045));                     // eyes and nose
    g.add(S(0.008, INK, 0.06, 0.975, 0.045));
  }

  var HOUSE_MAKERS = { A: makePaper, B: makeBooks, C: makeNotebook, D: makeBlocks,
                       E: makeBrush, F: makeLetters, G: makeBath, H: makeStory };

  // FelixModels.house(group, level): one house object for colour group "A".."H".
  // level (1..4) only turns the object a little, so houses on one property do not look copied.
  function house(group, level) {
    var letter = HOUSE_MAKERS[group] ? group : "A";
    var acc = shade(GROUP_COLOURS[letter], 0.8);
    var g = new T.Group();
    HOUSE_MAKERS[letter](g, acc);
    g.rotation.y = ((level || 1) - 1) * 0.45;
    g.name = "house-" + letter + "-" + (level || 1);
    return g;
  }

  // FelixModels.hotel(group): the house object stacked three times, with a flag on top.
  function hotel(group) {
    var letter = HOUSE_MAKERS[group] ? group : "A";
    var acc = shade(GROUP_COLOURS[letter], 0.8);
    var g = new T.Group();
    var y = 0;
    for (var i = 0; i < 3; i++) {
      var h = house(letter, 1);
      var box = new T.Box3().setFromObject(h);
      h.position.y = y;
      h.rotation.y = i * 0.4;
      g.add(h);
      y += box.max.y - box.min.y;
    }
    g.add(C(0.008, 0.008, 0.32, INK, 0, y, 0, 8));                // flag pole
    var flag = prism([[0, 0], [0.14, 0.05], [0, 0.1]], 0.008, acc, T.DoubleSide);
    flag.position.set(0, y + 0.22, 0);
    g.add(flag);
    g.name = "hotel-" + letter;
    return g;
  }

  // ---------- tokens (about 0.6 tall, outlined) ----------
  function tokBear(g, c) {
    g.add(lathe([[0, 0], [0.14, 0], [0.17, 0.1], [0.15, 0.25], [0.1, 0.36], [0, 0.38]], c));
    g.add(S(0.12, c, 0, 0.46, 0));                                // head
    g.add(S(0.05, c, -0.09, 0.56, 0));                            // ears
    g.add(S(0.05, c, 0.09, 0.56, 0));
    g.add(S(0.025, PINK, -0.09, 0.56, 0.02));
    g.add(S(0.025, PINK, 0.09, 0.56, 0.02));
    g.add(S(0.06, "#fff4e4", 0, 0.43, 0.1));                      // muzzle
    g.add(S(0.02, INK, 0, 0.45, 0.16));                           // nose
    g.add(S(0.014, INK, -0.045, 0.52, 0.1));                      // eyes
    g.add(S(0.014, INK, 0.045, 0.52, 0.1));
    g.add(S(0.05, c, -0.15, 0.26, 0.02));                         // arms
    g.add(S(0.05, c, 0.15, 0.26, 0.02));
    g.add(S(0.06, c, -0.07, 0.04, 0.09));                         // feet
    g.add(S(0.06, c, 0.07, 0.04, 0.09));
  }

  function tokBunny(g, c) {
    g.add(lathe([[0, 0], [0.13, 0], [0.15, 0.12], [0.12, 0.26], [0, 0.3]], c));
    g.add(S(0.1, c, 0, 0.36, 0.02));                              // head
    [-0.045, 0.045].forEach(function (x) {
      var ear = S(0.035, c, x, 0.5, 0);
      ear.scale.set(0.8, 3.2, 0.5);
      g.add(ear);
      var inner = S(0.02, PINK, x, 0.5, 0.012);
      inner.scale.set(0.8, 2.6, 0.4);
      g.add(inner);
    });
    g.add(S(0.04, WHITE, 0, 0.1, -0.14));                         // tail
    [-0.08, 0.08].forEach(function (x) {
      var foot = S(0.05, c, x, 0.03, 0.1);
      foot.scale.set(1, 0.6, 1.3);
      g.add(foot);
    });
    g.add(S(0.012, INK, -0.035, 0.38, 0.09));                     // eyes
    g.add(S(0.012, INK, 0.035, 0.38, 0.09));
    g.add(S(0.015, PINK, 0, 0.34, 0.1));                          // nose
  }

  function tokTrain(g, c) {
    trainParts(g, c);
    g.scale.setScalar(2.3);
  }

  function tokBoat(g, c) {
    g.add(prism([[-0.17, 0.14], [0.17, 0.14], [0.13, 0.03], [0.11, 0.005], [0.07, 0], [-0.1, 0],
                 [-0.13, 0.01], [-0.16, 0.06]], 0.2, c));         // hull
    g.add(C(0.012, 0.012, 0.45, INK, 0, 0.14, 0, 8));             // mast
    var sail = prism([[0, 0], [0.2, 0], [0, 0.3]], 0.01, WHITE, T.DoubleSide);
    sail.position.set(0.005, 0.2, 0);
    g.add(sail);
    var flag = prism([[0, 0], [0.1, 0.03], [0, 0.06]], 0.01, c, T.DoubleSide);
    flag.position.set(0, 0.52, 0);
    g.add(flag);
  }

  function tokPlane(g, c) {
    var body = piece(new T.CylinderGeometry(0.06, 0.05, 0.5, 16), c, 0, 0.27, 0);
    body.rotation.x = Math.PI / 2;                                // long axis along Z, nose at +Z
    g.add(body);
    g.add(S(0.06, c, 0, 0.27, 0.25));                             // nose
    g.add(B(0.46, 0.02, 0.12, shade(c, 0.9), 0, 0.29, 0.02));     // wings
    g.add(B(0.2, 0.02, 0.07, shade(c, 0.9), 0, 0.31, -0.22));     // tail plane
    g.add(B(0.02, 0.26, 0.1, c, 0, 0.33, -0.2));                  // tail fin
    g.add(B(0.02, 0.14, 0.01, INK, 0, 0.2, 0.33));                // propeller blade
    g.add(S(0.02, INK, 0, 0.27, 0.33));                           // propeller hub
    [-0.08, 0.08].forEach(function (x) {
      g.add(C(0.01, 0.01, 0.2, INK, x, 0, 0));                    // landing gear
      var wheel = piece(new T.CylinderGeometry(0.03, 0.03, 0.02, 12), INK, x, 0.03, 0.0);
      wheel.rotation.z = Math.PI / 2;
      g.add(wheel);
    });
  }

  function tokBrush(g, c) {
    g.add(C(0.1, 0.1, 0.04, shade(c, 0.9), 0, 0, 0, 16));        // foot
    g.add(B(0.05, 0.36, 0.035, c, 0, 0.04, 0));                   // handle
    g.add(B(0.04, 0.08, 0.03, c, 0, 0.4, 0));                     // neck
    g.add(B(0.08, 0.1, 0.035, WHITE, 0, 0.48, 0));               // head
    g.add(B(0.07, 0.04, 0.03, SKY, 0, 0.58, 0));                  // bristles
  }

  var TOKEN_MAKERS = { bear: tokBear, bunny: tokBunny, train: tokTrain, boat: tokBoat, plane: tokPlane, brush: tokBrush };

  // FelixModels.token(kind, colourHex): kind = bear | bunny | train | boat | plane | brush.
  function token(kind, colourHex) {
    var g = new T.Group();
    var maker = TOKEN_MAKERS[kind] || tokBear;
    maker(g, colourHex || PLAYER_COLOURS[0]);
    outline(g);
    g.name = "token-" + (TOKEN_MAKERS[kind] ? kind : "bear");
    return g;
  }

  // ---------- table with chairs ----------
  function chair(w, h, wood) {
    var ch = new T.Group();
    var seatT = w * 0.08, leg = w * 0.07, s = w / 2 - leg / 2;
    var legC = shade(wood, 0.9);
    ch.add(B(w, seatT, w, shade(wood, 1.08), 0, h - seatT, 0));  // seat
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
      ch.add(B(leg, h - seatT, leg, legC, p[0] * s, 0, p[1] * s));
    });
    var backH = w;                                                // back: two posts and a top rail
    ch.add(B(leg, backH, leg, legC, -s, h, s));
    ch.add(B(leg, backH, leg, legC, s, h, s));
    ch.add(B(w - 2 * leg, w * 0.12, leg * 0.6, legC, 0, h + backH - w * 0.12, s));
    return ch;
  }

  // FelixModels.table(opts): square wooden table top (opts.size, default 4), legs, optional 4 chairs (opts.chairs).
  function table(opts) {
    opts = opts || {};
    var size = opts.size || 4;
    var H = opts.height || size * 0.75;
    var topT = size * 0.04, legW = size * 0.06;
    var wood = opts.wood || WOOD;
    var g = new T.Group();
    g.add(B(size, topT, size, wood, 0, H - topT, 0));
    var inset = size / 2 - legW / 2 - size * 0.04;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
      g.add(B(legW, H - topT, legW, shade(wood, 0.85), p[0] * inset, 0, p[1] * inset));
    });
    if (opts.chairs) {
      var seatW = size * 0.45, seatH = H * 0.6;
      var D = size / 2 + seatW / 2 + size * 0.12;
      // [x, z, rotation.y]: each chair's back points outwards
      [[0, D, 0], [0, -D, Math.PI], [D, 0, Math.PI / 2], [-D, 0, -Math.PI / 2]].forEach(function (p) {
        var ch = chair(seatW, seatH, wood);
        ch.position.set(p[0], 0, p[1]);
        ch.rotation.y = p[2];
        g.add(ch);
      });
    }
    g.name = "table";
    return g;
  }

  // Frees the geometry of a model (materials are shared and cached, so they are not disposed).
  function dispose(obj) {
    obj.traverse(function (m) { if (m.geometry) m.geometry.dispose(); });
  }

  window.FelixModels = {
    house: house,
    hotel: hotel,
    token: token,
    table: table,
    houseGroups: Object.keys(HOUSE_MAKERS),
    tokenKinds: Object.keys(TOKEN_MAKERS),
    dispose: dispose,
    version: 1
  };
})();
