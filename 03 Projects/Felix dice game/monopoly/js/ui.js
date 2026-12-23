/* Felix Monopoly page: wires the engine (window.FelixMonopoly) to the screen.
   Turn order, dice, moves step by step, buy / rent / card / tax / debt, houses, bots, settings.
   Classic script. Reads data from window.FELIX_BOARD and window.FELIX_CARDS.

   State fields this page reads (see the ENGINE ADAPTER below; change them there only):
     state.players[i] = { name, human, cash, pos, inJail, bankrupt }
     state.current    = index of the player whose turn it is
     state.props[id]  = { owner (index or null), houses, mortgaged }
     state.pending    = null | { type: 'buy'|'rent'|'card'|'tax'|'debt', ... } (CONTRACT.md)
   Bot turns: E.botTurn(state) returns events; a { kind: 'roll', value } event shows the die. */
(function () {
  "use strict";

  var E = window.FelixMonopoly;
  var BOARD = window.FELIX_BOARD;
  var CARDS = window.FELIX_CARDS;
  var Dice = window.FelixDice3D;

  var SVGNS = "http://www.w3.org/2000/svg";
  var STEP_MS = 180;          // one space
  var BOT_DELAY = 800;        // before a bot starts its turn
  var SETTINGS_KEY = "felix_monopoly_settings";
  var LOG_MAX = 120;
  // Classic proportions: corner squares are CORNER wide and deep; side spaces are SIDE wide and CORNER deep.
  // The board is square: SIZE = 2 x CORNER + 9 x SIDE (40 spaces: 4 corners and 9 per side).
  var CORNER = 150, SIDE = 89, SPACES = 40, SIZE = 2 * CORNER + 9 * SIDE;

  var PLAYER_COLOURS = ["#e0703f", "#4a9e8a", "#6b8fd6", "#c9a03a"];
  var GROUP_COLOURS = { A: "#f7a8a0", B: "#cfe5d2", C: "#cfe3f5", D: "#f5d5a8", E: "#f9e7a0", F: "#d6eec8", G: "#c8e6f5", H: "#d6cdef", rail: "#d9d4c7", utility: "#e6e6d9" };
  var TYPE_FILL = { start: "#d6f2ea", chance: "#ffd9bf", chest: "#ffe9a8", tax: "#e4dcf5", free: "#e6f0d9", jail: "#f3c9e0", gotojail: "#f7a8a0" };
  var TYPE_LABEL = { start: "起点", chance: "机会", chest: "宝箱", tax: "税", free: "休息", jail: "监狱", gotojail: "去监狱" };
  var BLOCKING = { buy: true, card: true, debt: true };
  var TOKEN_KINDS = ["bear", "bunny", "train", "boat"];   // 3-D piece per seat (same order as PLAYER_COLOURS)
  var DICE_BOUNDS = { minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 };   // the 3-D table is 12 units wide
  var HOUSE_OBSTACLE_R = 0.6;                              // dice bounce off a cell that has houses or a hotel

  // ---------- ENGINE ADAPTER: the only place that knows the state field names ----------
  function use3D() { return !!(G.settings.view3d && G.scene3d && G.dice3d && !G.scene3dFailed); }
  function curIdx() { return G.state ? G.state.current : 0; }
  function curP() { return G.state.players[curIdx()]; }
  function isHuman(i) { return !!G.state.players[i].human; }
  function curHuman() { return isHuman(curIdx()); }
  function propOf(id) {
    var p = G.state.props && G.state.props[id];
    return p || { owner: null, houses: 0, mortgaged: false };
  }
  function spaceOf(id) { return BOARD.spaces[id]; }
  function isProperty(s) { return s.type === "property" || s.type === "rail" || s.type === "utility"; }
  function groupMates(s) {
    if (!s.group) return [s];
    return BOARD.spaces.filter(function (x) { return x.group === s.group; });
  }
  function ownedBy(i) {
    return BOARD.spaces.filter(function (s) { return isProperty(s) && propOf(s.id).owner === i; });
  }
  function mortgageValue(s) { return s.mortgage; }
  // Unmortgage costs price x unmortgageRate (data: 60 x 0.6 = 36 for A1; the mortgage is 30).
  function unmortgageCost(s) { return Math.ceil(s.price * BOARD.unmortgageRate); }
  function houseCost(s) { return s.houseCost || BOARD.houseCost; }
  function groupHouses(s) { return groupMates(s).reduce(function (n, x) { return n + propOf(x.id).houses; }, 0); }
  function groupHasMortgage(s) { return groupMates(s).some(function (x) { return propOf(x.id).mortgaged; }); }
  function canMortgage(s) {
    var p = propOf(s.id);
    return !p.mortgaged && groupHouses(s) === 0;
  }
  function canBuildHere(i, s) {
    if (s.type !== "property") return false;
    var p = propOf(s.id);
    if (p.owner !== i || p.mortgaged) return false;
    if (p.houses >= BOARD.maxHouses) return false;
    var mates = groupMates(s);
    if (!mates.every(function (x) { return propOf(x.id).owner === i; })) return false;
    if (groupHasMortgage(s)) return false;
    return G.state.players[i].cash >= houseCost(s);
  }
  function playerName(i) {
    var p = G.state.players[i];
    return p ? p.name : "银行";
  }
  function money(n) { return n + " " + BOARD.currency; }
  function pendingOf() { return G.state ? G.state.pending : null; }
  function blockingPending() { var p = pendingOf(); return !!(p && BLOCKING[p.type]); }

  // ---------- state and settings ----------
  var G = {
    state: null,
    settings: { mode: "vs", players: 2, seats: ["human", "computer", "computer", "computer"], sound: true, showErrors: false, view3d: false },
    paused: false,
    busy: false,
    rolled: false,
    gameOver: false,
    shown: [],            // the space each piece is drawn on (moves step one space at a time)
    logLines: [],
    errors: [],
    armedNew: false,
    armedTimer: null,
    tokens: [],
    cellEls: {},
    scene3d: null,        // FelixScene3D api, built on the first switch to 3-D (kept, so no WebGL context is leaked)
    dice3d: null,         // FelixDicePhysics api on that scene
    scene3dFailed: false, // no WebGL or no 3-D files: the toggle says 3D 不可用
    cells3d: [],          // space id -> { x, z } world position
    houseKey: "",         // last house map sent to the scene (rebuilt only when it changes)
    dragDice: null        // a pointer press on the 3-D dice: { x0, y0, pt, last, grabbed }
  };

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function $(id) { return document.getElementById(id); }

  // Each mode sets the seats for the chosen player count. "custom" keeps the seats as they are.
  function applyMode(mode) {
    G.settings.mode = mode;
    var n = G.settings.players;
    var seats = ["human", "computer", "computer", "computer"];
    if (mode === "auto") seats = ["computer", "computer", "computer", "computer"];
    if (mode === "friends") seats = ["human", "human", "human", "human"];
    if (mode !== "custom") G.settings.seats = seats;
    G.settings.players = n;
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        G.settings.players = [2, 3, 4].indexOf(s.players) >= 0 ? s.players : 2;
        G.settings.mode = ["auto", "vs", "friends", "custom"].indexOf(s.mode) >= 0 ? s.mode : (s.hotseat ? "friends" : "vs");
        if (Array.isArray(s.seats) && s.seats.length === 4) G.settings.seats = s.seats.map(function (x) { return x === "computer" ? "computer" : "human"; });
        G.settings.sound = s.sound !== false;
        G.settings.showErrors = !!s.showErrors;
        G.settings.view3d = !!s.view3d;
      }
    } catch (err) { /* private mode or no storage: use the defaults */ }
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(G.settings)); } catch (err) { /* ignore */ }
  }

  // ---------- errors (shown at the bottom only when opted in) ----------
  function reportError(err) {
    var text = (err && err.message) ? err.message : String(err);
    G.errors.push(text);
    if (G.errors.length > 20) G.errors.shift();
    renderErrors();
  }
  function renderErrors() {
    var list = $("error-list");
    list.textContent = "";
    G.errors.forEach(function (line) {
      var p = document.createElement("p");
      p.textContent = line;
      list.appendChild(p);
    });
    $("errors").hidden = !(G.settings.showErrors && G.errors.length);
  }
  window.addEventListener("error", function (e) { reportError(e.error || e.message); });
  window.addEventListener("unhandledrejection", function (e) { reportError(e.reason || "unhandled promise"); });

  // Run one engine call. Returns its events, or null if the engine threw (the error is shown, the game goes on).
  function run(label, fn) {
    try {
      var out = fn();
      return Array.isArray(out) ? out : [];
    } catch (err) {
      reportError(label + ": " + (err && err.message ? err.message : err));
      logLine("这一步没有成功，请再试一次。");
      return null;
    }
  }

  // ---------- log ----------
  function logLine(text) {
    if (!text) return;
    G.logLines.unshift(text);
    if (G.logLines.length > LOG_MAX) G.logLines.length = LOG_MAX;
    renderLog();
  }
  function logEvents(events) {
    (events || []).forEach(function (ev) {
      if (ev && ev.text) logLine(ev.text);
    });
  }
  function renderLog() {
    var list = $("log-list");
    list.textContent = "";
    G.logLines.forEach(function (t) {
      var li = document.createElement("li");
      li.textContent = t;
      list.appendChild(li);
    });
  }

  // ---------- board (SVG, built once; refreshed on each change) ----------
  // Space id -> its box on the ring, in board units (classic layout). 0 is bottom-right;
  // ids run left along the bottom, up the left side, right along the top, and down the right side (clockwise).
  function cellBox(id) {
    var E = SIZE - CORNER;      // where the bottom and right edges start
    if (id === 0) return { x: E, y: E, w: CORNER, h: CORNER };
    if (id === 10) return { x: 0, y: E, w: CORNER, h: CORNER };
    if (id === 20) return { x: 0, y: 0, w: CORNER, h: CORNER };
    if (id === 30) return { x: E, y: 0, w: CORNER, h: CORNER };
    if (id >= 1 && id <= 9) return { x: E - SIDE * id, y: E, w: SIDE, h: CORNER };
    if (id >= 11 && id <= 19) return { x: 0, y: E - SIDE * (id - 10), w: CORNER, h: SIDE };
    if (id >= 21 && id <= 29) return { x: CORNER + SIDE * (id - 21), y: 0, w: SIDE, h: CORNER };
    return { x: E, y: CORNER + SIDE * (id - 31), w: CORNER, h: SIDE };
  }
  function svgEl(name, attrs) {
    var e = document.createElementNS(SVGNS, name);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function shortName(name, max) {
    var n = String(name);
    max = max || 8;
    return n.length > max ? n.slice(0, max - 1) + "…" : n;
  }

  function buildBoard() {
    var svg = $("board");
    svg.textContent = "";
    // centre
    svg.appendChild(svgEl("rect", { x: CORNER, y: CORNER, width: SIZE - 2 * CORNER, height: SIZE - 2 * CORNER, rx: 24, class: "centre" }));
    var title = svgEl("text", { x: SIZE / 2, y: SIZE / 2 - 110, class: "centre-title" });
    title.textContent = BOARD.name || "大富翁";
    svg.appendChild(title);
    var sub = svgEl("text", { x: SIZE / 2, y: SIZE / 2 - 66, class: "centre-sub" });
    sub.textContent = "掷骰子走格子";
    svg.appendChild(sub);

    BOARD.spaces.forEach(function (s) {
      var bx = cellBox(s.id);
      var narrow = bx.w < 120;
      var g = svgEl("g", { class: "cell" + (isProperty(s) ? "" : " corner"), transform: "translate(" + bx.x + "," + bx.y + ")" });
      var bg = svgEl("rect", { x: 0, y: 0, width: bx.w, height: bx.h, rx: 6, class: "cell-bg", fill: TYPE_FILL[s.type] || "#fffdf7" });
      g.appendChild(bg);
      if (isProperty(s)) {
        var band = svgEl("rect", { x: 0, y: 0, width: bx.w, height: 16, class: "band", fill: GROUP_COLOURS[s.group] || "#eee" });
        g.appendChild(band);
      }
      var titleEl = svgEl("title", {});
      titleEl.textContent = s.name + (s.en ? " (" + s.en + ")" : "");
      g.appendChild(titleEl);
      var name = svgEl("text", { x: bx.w / 2, y: 38, class: "name" });
      name.textContent = isProperty(s) ? shortName(s.name, narrow ? 5 : 8) : (s.name || TYPE_LABEL[s.type] || "");
      g.appendChild(name);
      var price = svgEl("text", { x: bx.w / 2, y: 56, class: "price" });
      if (isProperty(s)) price.textContent = s.price + " 币";
      else if (s.type === "tax") price.textContent = "付 " + s.amount + " 币";
      else price.textContent = TYPE_LABEL[s.type] || "";
      g.appendChild(price);
      var mort = svgEl("text", { x: bx.w / 2, y: 56, class: "mort" });
      mort.style.display = "none";
      mort.textContent = "抵押中";
      g.appendChild(mort);
      var owner = svgEl("circle", { cx: bx.w - 12, cy: 9, r: 0, class: "owner-dot" });
      g.appendChild(owner);
      var houses = svgEl("g", { class: "houses" });
      g.appendChild(houses);
      svg.appendChild(g);
      G.cellEls[s.id] = { g: g, bg: bg, mort: mort, price: price, owner: owner, houses: houses };
    });

    // tokens, on top of the cells
    var tokenLayer = svgEl("g", { id: "tokens" });
    svg.appendChild(tokenLayer);
    G.tokenLayer = tokenLayer;
  }

  // Themed little objects, drawn in SVG. Each group has its own object (see the notes for names and looks).
  var THEME_OBJECT = { A: "paper", B: "books", C: "notebook", D: "blocks", E: "toothbrush", F: "blocks", G: "bath", H: "book" };
  function themedStack(parent, group, x, y, levels) {
    var kind = THEME_OBJECT[group] || "blocks";
    var col = GROUP_COLOURS[group] || "#c9b79c";
    for (var l = 0; l < levels; l++) {
      var yy = y - l * 9;
      var g = svgEl("g", { class: "obj obj-" + kind });
      if (kind === "toothbrush") {
        g.appendChild(svgEl("rect", { x: x + 4, y: yy - 3, width: 4, height: 16, rx: 2, fill: "#ffffff", stroke: "#2d3a2e", "stroke-width": 1.2 }));
        g.appendChild(svgEl("rect", { x: x, y: yy - 6, width: 12, height: 6, rx: 2, fill: col, stroke: "#2d3a2e", "stroke-width": 1.2 }));
      } else if (kind === "bath") {
        g.appendChild(svgEl("rect", { x: x - 2, y: yy - 4, width: 18, height: 10, rx: 4, fill: "#ffffff", stroke: "#2d3a2e", "stroke-width": 1.2 }));
        g.appendChild(svgEl("rect", { x: x, y: yy - 2, width: 14, height: 3, rx: 1.5, fill: col }));
      } else if (kind === "books" || kind === "book") {
        g.appendChild(svgEl("rect", { x: x, y: yy - 8, width: 16, height: 8, rx: 1.5, fill: col, stroke: "#2d3a2e", "stroke-width": 1.2 }));
        g.appendChild(svgEl("rect", { x: x, y: yy - 8, width: 3, height: 8, fill: "#2d3a2e" }));
      } else if (kind === "paper" || kind === "notebook") {
        g.appendChild(svgEl("rect", { x: x, y: yy - 8, width: 14, height: 9, rx: 1, fill: "#fffdf7", stroke: "#2d3a2e", "stroke-width": 1.2 }));
        g.appendChild(svgEl("line", { x1: x + 3, y1: yy - 4, x2: x + 11, y2: yy - 4, stroke: col, "stroke-width": 1.6 }));
      } else {
        g.appendChild(svgEl("rect", { x: x, y: yy - 8, width: 12, height: 8, rx: 2, fill: col, stroke: "#2d3a2e", "stroke-width": 1.2 }));
      }
      parent.appendChild(g);
    }
  }

  function refreshBoard() {
    BOARD.spaces.forEach(function (s) {
      var el = G.cellEls[s.id];
      if (!el) return;
      var p = isProperty(s) ? propOf(s.id) : null;
      el.g.classList.toggle("mortgaged", !!(p && p.mortgaged));
      el.mort.style.display = (p && p.mortgaged) ? "" : "none";
      el.price.style.display = (p && p.mortgaged) ? "none" : "";
      // owner dot
      var ownerIdx = p ? p.owner : null;
      if (ownerIdx !== null && ownerIdx !== undefined) {
        el.owner.setAttribute("r", 8);
        el.owner.setAttribute("fill", PLAYER_COLOURS[ownerIdx % PLAYER_COLOURS.length]);
      } else {
        el.owner.setAttribute("r", 0);
      }
      // houses: themed little objects for each colour group (books, bathtubs, toothbrushes ...); a hotel is a tall stack
      while (el.houses.firstChild) el.houses.removeChild(el.houses.firstChild);
      var n = p ? p.houses : 0;
      if (n >= BOARD.maxHouses && n > 0) {
        themedStack(el.houses, s.group, 14, 40, 3);
      } else {
        for (var k = 0; k < n; k++) themedStack(el.houses, s.group, 12 + k * 18, 62, 1);
      }
    });
    sync3DBoard();
  }

  // Token i sits in its own slot of the cell, so up to four pieces can share one space.
  function drawTokens() {
    if (!G.state) return;
    if (use3D()) { sync3DTokens(); return; }
    drawFlatTokens();
  }
  function drawFlatTokens() {
    var layer = G.tokenLayer;
    G.state.players.forEach(function (p, i) {
      var t = G.tokens[i];
      if (!t) {
        t = svgEl("g", { class: "token" });
        var c = svgEl("circle", { r: 9, fill: PLAYER_COLOURS[i % PLAYER_COLOURS.length] });
        var label = svgEl("text", { x: 0, y: 0 });
        label.textContent = String(i + 1);
        t.appendChild(c);
        t.appendChild(label);
        layer.appendChild(t);
        G.tokens[i] = t;
      }
      var pos = G.shown[i] !== undefined ? G.shown[i] : p.pos;
      var xy = cellBox(pos);
      var slotX = 20 + i * 20;     // up to four pieces side by side along the bottom of a space
      var slotY = 86;
      t.style.transform = "translate(" + (xy.x + slotX) + "px," + (xy.y + slotY) + "px)";
      t.classList.toggle("now", i === curIdx() && !G.gameOver);
      t.style.display = p.bankrupt ? "none" : "";
    });
  }

  // Walk a piece forward one space at a time from where it is drawn to the engine's position.
  async function animatePiece(i, to) {
    var from = G.shown[i];
    if (from === undefined || from === null) { G.shown[i] = to; drawTokens(); return; }
    var steps = (to - from + SPACES) % SPACES;
    for (var k = 0; k < steps; k++) {
      G.shown[i] = (G.shown[i] + 1) % SPACES;
      drawTokens();
      await wait(STEP_MS);
    }
  }
  async function syncPositions() {
    var ps = G.state.players;
    for (var i = 0; i < ps.length; i++) {
      if (G.shown[i] !== ps[i].pos) {
        if (use3D()) await walk3D(i, ps[i].pos);
        else await animatePiece(i, ps[i].pos);
      }
    }
    drawTokens();
  }

  // ---------- 3-D pieces and board (scene3d.js) ----------
  // Same walk as the flat board: one space at a time, STEP_MS per space.
  async function walk3D(i, to) {
    var from = G.shown[i];
    if (from === undefined || from === null) { G.shown[i] = to; sync3DTokens(); return; }
    var steps = (to - from + SPACES) % SPACES;
    for (var k = 0; k < steps; k++) {
      G.shown[i] = (G.shown[i] + 1) % SPACES;
      await G.scene3d.moveToken(i, G.shown[i], STEP_MS);
    }
  }
  function tokenList() {
    return G.state.players.map(function (p, i) {
      return {
        kind: TOKEN_KINDS[i % TOKEN_KINDS.length],
        colour: PLAYER_COLOURS[i % PLAYER_COLOURS.length],
        spaceId: G.shown[i] !== undefined ? G.shown[i] : p.pos
      };
    });
  }
  function sync3DTokens() {
    if (!G.scene3d || !G.state) return;
    G.scene3d.setTokens(tokenList());
  }
  // Houses and hotels, and the dice's bounce obstacles, from the same owner and house data as the flat board.
  // The house map is sent only when it changes (each send rebuilds the house models).
  function sync3DBoard() {
    if (!G.scene3d || !G.dice3d || !G.state) return;
    var map = {}, obstacles = [];
    BOARD.spaces.forEach(function (s) {
      if (!isProperty(s)) return;
      var p = propOf(s.id);
      if (!p.houses) return;
      var c = G.cells3d[s.id];
      if (!c) return;
      map[s.id] = p.houses >= BOARD.maxHouses ? { hotel: true } : { houses: p.houses };
      obstacles.push({ x: c.x, z: c.z, r: HOUSE_OBSTACLE_R });
    });
    var key = JSON.stringify(map);
    if (key !== G.houseKey) { G.houseKey = key; G.scene3d.setHouses(map); }
    G.dice3d.setObstacles(obstacles);
  }

  // Built on the first switch to 3-D. Returns false when WebGL or the 3-D files are missing.
  function ensure3D() {
    if (G.scene3d) return true;
    if (G.scene3dFailed) return false;
    try {
      if (!window.FelixScene3D || !window.FelixDicePhysics) throw new Error("3D 文件没有加载（scene3d.js, dice_physics.js）。");
      var sc = window.FelixScene3D.create($("board3d"), { chairs: 4 });
      if (!sc) { G.scene3dFailed = true; return false; }
      // ring cell centres in world units (x and z, -5..5 for a 10-unit board; top of the board is -z)
      var W = sc.boardSize || 10;
      G.cells3d = BOARD.spaces.map(function (s) {
        var b = cellBox(s.id);
        return { x: (b.x + b.w / 2) / SIZE * W - W / 2, z: (b.y + b.h / 2) / SIZE * W - W / 2 };
      });
      sc.setSpaces(BOARD.spaces, G.cells3d);
      sc.onFrame = function (dt) { if (G.dice3d) G.dice3d.update(dt); };
      G.dice3d = window.FelixDicePhysics.create(sc.scene, { bounds: DICE_BOUNDS, obstacles: [], camera: sc.camera });
      G.scene3d = sc;
      G.houseKey = "";
      setupDice3DInput();
      sync3DBoard();
      sync3DTokens();
      return true;
    } catch (err) {
      reportError(err);
      G.scene3dFailed = true;
      G.scene3d = null;
      G.dice3d = null;
      return false;
    }
  }

  // The scene expects the table top at y = 0 (the board lies on it), but FelixModels.table builds its top at
  // y = 0.75 x size. Workaround in this page: lower the table group once so its top is at y = 0, and put the
  // room floor under the chair bases (scene3d.setTable resets the floor on each call, so this runs after it).
  function fitTable3D() {
    var T = window.THREE, sc = G.scene3d;
    if (!T || !sc) return;
    var tbl = null, ground = null;
    sc.scene.traverse(function (o) {
      if (!tbl && o.name === "table") tbl = o;
      if (!ground && o.isMesh && o.geometry && o.geometry.parameters &&
          o.geometry.parameters.width === 80 && o.geometry.parameters.height === 80) ground = o;
    });
    if (tbl && tbl.children[0] && !tbl.userData.fitted) {
      var top = new T.Box3().setFromObject(tbl.children[0]).max.y;   // the top slab
      tbl.position.y -= top;
      tbl.userData.fitted = true;
    }
    if (ground && tbl) ground.position.y = tbl.position.y;
  }

  // The toggle. Off = the flat SVG board and flat dice (the default). On = the 3-D table with chairs.
  function setView3D(on) {
    if (on) {
      $("board3d").hidden = false;
      if (!ensure3D()) {
        $("board3d").hidden = true;
        G.settings.view3d = false;
      } else {
        G.settings.view3d = true;
        $("board").hidden = true;
        $("dice").hidden = true;
        G.scene3d.setTable(true);
        fitTable3D();
        G.scene3d.setFreeCamera(true);
        G.scene3d.resize();
        G.scene3d.start();
        G.dice3d.setVisible(true);
        sync3DTokens();
      }
    } else {
      G.settings.view3d = false;
      if (G.scene3d) G.scene3d.stop();
      if (G.dice3d) G.dice3d.setVisible(false);
      $("board3d").hidden = true;
      $("board").hidden = false;
      $("dice").hidden = false;
    }
    saveSettings();
    renderAll();
    renderSettings();
  }

  // Pointer on the 3-D table: a press on the dice picks them up (drag) or taps them (click); elsewhere the camera orbits.
  function pointOnTable(e) {
    if (!G.scene3d || !G.dice3d) return null;
    var r = G.scene3d.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var nx = (e.clientX - r.left) / r.width * 2 - 1;
    var ny = -((e.clientY - r.top) / r.height * 2 - 1);
    return G.dice3d.tablePoint(nx, ny);
  }
  function nearDice(pt) {
    return G.dice3d.state().some(function (d) { return Math.hypot(d.x - pt.x, d.z - pt.z) < 0.9; });
  }
  function setupDice3DInput() {
    var box = $("board3d");
    // capture phase on the container: a press on the dice never reaches the canvas, so the camera does not orbit
    box.addEventListener("pointerdown", function (e) {
      if (!use3D() || e.button > 0 || !canRoll() || G.dice3d.isRolling()) return;
      var pt = pointOnTable(e);
      if (!pt || !nearDice(pt)) return;
      e.stopPropagation();
      G.dragDice = { x0: e.clientX, y0: e.clientY, pt: pt, last: pt, grabbed: false };
    }, true);
    window.addEventListener("pointermove", function (e) {
      var d = G.dragDice;
      if (!d || !use3D()) return;
      if (!d.grabbed) {
        if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) <= 10) return;   // a small wobble is still a tap
        if (!G.dice3d.grab(d.pt)) { G.dragDice = null; return; }
        d.grabbed = true;
      }
      var p = pointOnTable(e);
      if (!p) return;
      G.dice3d.move(p);
      G.dice3d.shake({ x: p.x - d.last.x, z: p.z - d.last.z });
      d.last = p;
    });
    function up() {
      var d = G.dragDice;
      if (!d) return;
      G.dragDice = null;
      if (!use3D()) return;
      if (d.grabbed) {
        if (canRoll()) tryRollFromDice(function () { return G.dice3d.release(); });
        else G.dice3d.release();           // not allowed now: let the dice fall without counting
      } else {
        tryRollFromDice(tapThrow);
      }
    }
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  function tapThrow() { return G.dice3d.tap(); }

  // ---------- dice ----------
  function fitDice() {
    var w = $("board-wrap").clientWidth;
    $("dice").style.transform = "translate(-50%,-50%) scale(" + Math.min(1, w / 520).toFixed(3) + ")";
  }

  // ---------- turn flow ----------
  function canRoll() {
    return !!G.state && !G.busy && !G.gameOver && curHuman() && !blockingPending() && !G.rolled;
  }
  function canEnd() {
    return !!G.state && !G.busy && !G.gameOver && curHuman() && G.rolled && !blockingPending();
  }

  // throwFn (3-D only): returns Promise<[a, b]> from the physics dice. Without it, the flat dice roll.
  async function humanRoll(throwFn) {
    if (!canRoll()) return;
    G.busy = true;
    renderAll();
    var faces = null;
    if (use3D() && throwFn) {
      try { faces = await throwFn(); } catch (err) { reportError(err); }
    }
    if (!faces) {
      faces = E.rollDice(G.state);            // two dice, from the game's own seeded random
      try { await Dice.rollMany(faces); } catch (err) { reportError(err); }   // both dice tumble
    }
    $("hint").textContent = "掷出 " + faces[0] + " 和 " + faces[1] + "，合计 " + (faces[0] + faces[1]) + "。";
    var events = run("roll", function () { return E.roll(G.state, faces); });
    if (events) {
      G.rolled = !!G.state.hasRolled;           // a double gives one more roll in the same turn
      await syncPositions();
      logEvents(events);
    }
    G.busy = false;
    renderAll();
  }

  function humanEnd() {
    if (!canEnd()) return;
    var events = run("endTurn", function () { return E.endTurn(G.state); });
    G.rolled = false;
    logEvents(events);
    renderAll();
    runBotsIfNeeded();
  }

  function doBuy() {
    var events = run("buy", function () { return E.buy(G.state); });
    logEvents(events);
    renderAll();
  }
  function doDecline() {
    var events = run("decline", function () { return E.decline(G.state); });
    logEvents(events);
    renderAll();
  }

  async function doDrawCard() {
    G.busy = true;
    renderAll();
    var events = run("drawCard", function () { return E.drawCard(G.state); });
    if (events) {
      await syncPositions();
      logEvents(events);
    }
    G.busy = false;
    renderAll();
  }

  function doBankrupt() {
    var events = run("bankrupt", function () { return E.declareBankrupt(G.state); });
    logEvents(events);
    renderAll();
    checkEnd();
  }

  function doPayDebt() {
    var events = run("pay", function () { return E.pay(G.state); });
    logEvents(events);
    renderAll();
    checkEnd();
  }

  function doMortgage(id) {
    var events = run("mortgage", function () { return E.mortgage(G.state, id); });
    if (events) logLine("抵押：" + spaceOf(id).name + "，得到 " + mortgageValue(spaceOf(id)) + " 币。");
    logEvents(events);
    renderAll();
  }
  function doUnmortgage(id) {
    var events = run("unmortgage", function () { return E.unmortgage(G.state, id); });
    if (events) logLine("赎回：" + spaceOf(id).name + "，付 " + unmortgageCost(spaceOf(id)) + " 币。");
    logEvents(events);
    renderAll();
  }
  function doBuild(id) {
    var events = run("buildHouse", function () { return E.buildHouse(G.state, id); });
    if (events) logLine("盖房子：" + spaceOf(id).name + "。");
    logEvents(events);
    renderAll();
  }

  // 3-D bot: each roll comes from the physics dice; E.roll applies it, the piece walks, the log gets the line.
  // A double rolls again (up to four rolls in a turn, the engine's own limit is three doubles = jail).
  // A double can land on a buy or card step with the turn still open. E.botTurn would roll before it
  // resolves a step, so the bot settles that step here, with the same rules as the engine's bot.
  function resolveBotPending() {
    var st = G.state, pd = st.pending, p = st.players[st.current];
    if (!pd || pd.type === "rent") return [];
    if (pd.type === "buy") return run("buy", function () { return p.cash - pd.price >= 150 ? E.buy(st) : E.decline(st); }) || [];
    if (pd.type === "card") return run("drawCard", function () { return E.drawCard(st); }) || [];
    // tax or debt: mortgage just enough (the engine's own mortgage rules), then pay or go bankrupt
    var evs = [];
    BOARD.spaces.forEach(function (s) {
      if (p.cash >= pd.amount || !isProperty(s) || propOf(s.id).owner !== st.current || propOf(s.id).mortgaged) return;
      try { evs = evs.concat(E.mortgage(st, s.id) || []); } catch (err) { /* this one cannot be mortgaged now */ }
    });
    return run("pay", function () { return p.cash >= pd.amount ? E.pay(st) : E.declareBankrupt(st); }) || evs;
  }

  async function botRollsPhysics() {
    for (var k = 0; k < 8; k++) {
      var st = G.state;
      if (!st || st.over || st.hasRolled) break;
      if (st.pending && st.pending.type !== "rent") {
        logEvents(resolveBotPending());
        renderAll();
        continue;
      }
      var faces = null;
      try { faces = await G.dice3d.roll(); } catch (err) { reportError(err); }
      if (!faces) faces = E.rollDice(st);
      var ev = run("roll", function () { return E.roll(st, faces); });
      if (!ev) break;
      await syncPositions();
      logEvents(ev);
      renderAll();
    }
  }

  // Bots: play whole turns one after another, with a pause between them.
  async function runBotsIfNeeded() {
    if (G.busy || G.gameOver || G.paused) return;
    while (!G.gameOver && !curHuman() && !G.paused) {
      G.busy = true;
      showBanner();
      renderAll();
      await wait(BOT_DELAY);
      var before = curIdx();
      var events;
      if (use3D()) {
        await botRollsPhysics();
        // the rolls are done; the engine resolves buying, cards and ending the turn (it rolls only if a double is still open)
        events = G.state.over ? [] : run("botTurn", function () { return E.botTurn(G.state); });
      } else {
        events = run("botTurn", function () { return E.botTurn(G.state); });
        if (events) {
          // show every roll the bot made this turn, with both real faces each time
          for (var r = 0; r < events.length; r++) {
            var rollEv = events[r];
            if (!rollEv || rollEv.kind !== "roll" || !Array.isArray(rollEv.dice)) continue;
            try { await Dice.rollMany(rollEv.dice); } catch (err) { reportError(err); }
          }
        }
      }
      if (!events) {
        // the engine refused the bot's move: after three in a row, stop the bots so the page does not spin
        G.botFails = (G.botFails || 0) + 1;
        if (G.botFails >= 3) {
          G.botFails = 0;
          G.paused = true;
          logLine("电脑这一步卡住了，已暂停。按“继续”再试。");
          renderSettings();
        }
      } else {
        G.botFails = 0;
      }
      if (events) {
        await syncPositions();
        logEvents(events);
      }
      // safety: if a bot left its turn open with nothing pending, end it so the game goes on
      if (curIdx() === before && !pendingOf()) {
        logEvents(run("endTurn", function () { return E.endTurn(G.state); }));
      }
      // a bankrupt player's turn is skipped
      var guard = 0;
      while (G.state.players[curIdx()].bankrupt && guard++ < 8 && !checkEnd()) {
        logEvents(run("endTurn", function () { return E.endTurn(G.state); }));
      }
      G.busy = false;
      checkEnd();
      renderAll();
      await wait(350);
    }
    G.busy = false;
    renderAll();
  }

  function checkEnd() {
    if (G.gameOver || !G.state) return G.gameOver;
    var active = G.state.players.filter(function (p) { return !p.bankrupt; });
    if (G.state.players.length > 1 && active.length <= 1) {
      G.gameOver = true;
      var winner = active[0] ? active[0].name : "没有人";
      $("end-text").textContent = "赢的人：" + winner + "。";
      logLine("游戏结束。赢的人：" + winner + "。");
      renderAll();
    }
    return G.gameOver;
  }

  // ---------- new game ----------
  // Family rules (saved on this device) -> the engine's rules object.
  function familyRulesForEngine() {
    var fr = window.FelixFamilyRules ? window.FelixFamilyRules.load() : null;
    if (!fr || !fr.enabled) return { familyRules: false };
    var r = fr.rules || {};
    return {
      familyRules: true,
      halfRichest: !!r.halfRichest,
      halfPoorest: !!r.halfPoorest,
      freeParking: r.freeParkingPot ? "pot" : "fixed",
      freeParkingFixed: 75,
      freeParkingPot: 0
    };
  }

  function newGame() {
    var names = ["费利克斯", "玩家二", "玩家三", "玩家四"];
    var count = G.settings.players;
    var players = [];
    for (var i = 0; i < count; i++) {
      var human = G.settings.seats[i] === "human";
      players.push({ name: names[i], human: human });
    }
    var state;
    try {
      state = E.newGame(BOARD, CARDS, { players: players, seed: Date.now(), rules: familyRulesForEngine() });
    } catch (err) {
      reportError("newGame: " + (err && err.message ? err.message : err));
      return;
    }
    G.state = state;
    G.gameOver = false;
    G.busy = false;
    G.rolled = false;
    G.shown = state.players.map(function (p) { return p.pos || 0; });
    G.tokens.forEach(function (t) { if (t && t.parentNode) t.parentNode.removeChild(t); });
    G.tokens = [];
    G.logLines = [];
    logLine("新游戏开始。");
    $("modal-end").hidden = true;
    renderAll();
    drawTokens();
    runBotsIfNeeded();
  }

  // ---------- rendering ----------
  function showBanner() {
    var p = curP();
    var idx = curIdx();
    var banner = $("banner");
    banner.textContent = "轮到 " + p.name;
    var sub = document.createElement("span");
    sub.className = "sub";
    sub.textContent = G.gameOver ? "游戏结束" : (p.human ? "轮到你了" : "电脑在走");
    banner.appendChild(sub);
    banner.style.background = PLAYER_COLOURS[idx % PLAYER_COLOURS.length] + "33";
  }

  function renderBanner() { showBanner(); }

  function renderPlayers() {
    var box = $("players");
    box.textContent = "";
    G.state.players.forEach(function (p, i) {
      var row = document.createElement("div");
      row.className = "pl" + (i === curIdx() && !G.gameOver ? " now" : "");
      var dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = PLAYER_COLOURS[i % PLAYER_COLOURS.length];
      row.appendChild(dot);
      var nm = document.createElement("span");
      nm.className = "pname";
      nm.textContent = p.name;
      row.appendChild(nm);
      if (!p.human) row.appendChild(tag("电脑"));
      if (p.inJail) row.appendChild(tag("监狱"));
      if (p.bankrupt) row.appendChild(tag("破产"));
      var cash = document.createElement("span");
      cash.className = "cash";
      cash.textContent = money(p.cash);
      row.appendChild(cash);
      var mine = ownedBy(i);
      var props = document.createElement("div");
      props.className = "props";
      props.textContent = mine.length
        ? "地产 " + mine.length + "：" + mine.map(function (s) { return s.name + (propOf(s.id).mortgaged ? "（抵押）" : "") + (propOf(s.id).houses ? "（房" + propOf(s.id).houses + "）" : ""); }).join("、")
        : "还没有地产";
      row.appendChild(props);
      box.appendChild(row);
    });
  }

  function tag(text) {
    var t = document.createElement("span");
    t.className = "tag";
    t.textContent = text;
    return t;
  }

  // A row for each property: mortgage or redeem (own properties only).
  function propRows(container, i, interactive) {
    container.textContent = "";
    var mine = ownedBy(i);
    if (!mine.length) {
      var none = document.createElement("p");
      none.className = "muted";
      none.textContent = "还没有地产。";
      container.appendChild(none);
      return;
    }
    mine.forEach(function (s) {
      var p = propOf(s.id);
      var row = document.createElement("div");
      row.className = "prow";
      var sw = document.createElement("span");
      sw.className = "grp";
      sw.style.background = GROUP_COLOURS[s.group] || "#eee";
      row.appendChild(sw);
      var nm = document.createElement("span");
      nm.className = "pn";
      nm.textContent = s.name;
      row.appendChild(nm);
      var st = document.createElement("span");
      st.className = "st";
      st.textContent = p.mortgaged ? "抵押中" : (p.houses ? (p.houses >= BOARD.maxHouses ? "旅馆" : "房子 " + p.houses) : "");
      row.appendChild(st);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-small";
      if (p.mortgaged) {
        var cost = unmortgageCost(s);
        btn.textContent = "赎回 " + cost;
        btn.disabled = !interactive || G.state.players[i].cash < cost;
        btn.addEventListener("click", function () { doUnmortgage(s.id); });
      } else {
        btn.textContent = "抵押 +" + mortgageValue(s);
        btn.disabled = !interactive || !canMortgage(s);
        btn.addEventListener("click", function () { doMortgage(s.id); });
      }
      row.appendChild(btn);
      container.appendChild(row);
    });
  }

  function renderMine() {
    var i = curIdx();
    var interactive = curHuman() && !G.busy && !G.gameOver && !blockingPending();
    propRows($("mine-list"), i, interactive);
  }

  function renderDock() {
    var pend = pendingOf();
    var human = curHuman() && !G.gameOver;
    $("roll-btn").disabled = !canRoll();
    $("end-btn").disabled = !canEnd();

    // buy
    var buyBox = $("buy-box");
    var showBuy = human && pend && pend.type === "buy" && !G.busy;
    buyBox.hidden = !showBuy;
    if (showBuy) {
      var s = spaceOf(pend.spaceId);
      var cash = curP().cash;
      var price = pend.price;
      $("buy-text").textContent = s.name + "，价格 " + money(price) + "。你有 " + money(cash) + "。";
      var buyBtn = $("buy-btn");
      buyBtn.textContent = "买下 " + price + " 币";
      buyBtn.disabled = cash < price;
    }

    // build houses
    var buildBox = $("build-box");
    var list = $("build-list");
    list.textContent = "";
    var canBuild = human && !G.busy && !blockingPending();
    var buildable = canBuild ? ownedBy(curIdx()).filter(function (s) { return canBuildHere(curIdx(), s); }) : [];
    buildBox.hidden = !buildable.length;
    buildable.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn-small";
      b.textContent = s.name + " 盖房 " + houseCost(s) + " 币";
      b.addEventListener("click", function () { doBuild(s.id); });
      list.appendChild(b);
    });

    // hint in plain words
    var hint = "";
    if (G.gameOver) hint = "游戏结束了。";
    else if (G.busy) hint = "走一走……";
    else if (!curHuman()) hint = "电脑在走。";
    else if (pend && pend.type === "buy") hint = "要买这块地吗？";
    else if (pend && (pend.type === "card" || pend.type === "debt")) hint = "请先看完提示。";
    else if (!G.rolled) hint = "轮到你：点骰子或按“掷骰子”。";
    else hint = "做完了？按“结束回合”。";
    $("hint").textContent = hint;
  }

  function renderModals() {
    var pend = pendingOf();
    var human = curHuman() && !G.gameOver && !G.busy;

    // card popup
    var showCard = human && pend && pend.type === "card";
    $("modal-card").hidden = !showCard;
    if (showCard) {
      var deckName = pend.deck === "chest" ? "宝箱" : "机会";
      $("card-deck").textContent = deckName;
      $("card-title").textContent = deckName + "：";
      $("card-text").textContent = pend.card ? pend.card.text : "";
    }

    // debt
    var showDebt = human && pend && pend.type === "debt";
    $("modal-debt").hidden = !showDebt;
    if (showDebt) {
      var i = curIdx();
      var amount = pend.amount;
      var cash = curP().cash;
      var toText = (pend.to === null || pend.to === undefined) ? "银行" : playerName(pend.to);
      $("debt-text").textContent = "要付 " + money(amount) + " 给 " + toText + "。";
      $("debt-cash").textContent = "现金 " + money(cash) + "。可以先抵押地产凑钱。";
      propRows($("debt-props"), i, true);
      $("debt-pay").disabled = cash < amount;
      var raisable = ownedBy(i).some(canMortgage);
      var stuck = cash < amount && !raisable;
      $("debt-bankrupt").hidden = !stuck;
      $("debt-cash").textContent += stuck ? " 没有可以抵押的地产了。" : "";
    }

    // end of game
    $("modal-end").hidden = !G.gameOver;
  }

  // Cash tray: the current player's money as stacks of bills and coins (greedy, biggest first).
  var TRAY_DENOM = [100, 50, 20, 10, 5, 1];
  var TRAY_CLASS = { 100: "b100", 50: "b50", 20: "b20", 10: "b10", 5: "b5", 1: "coin" };
  function renderTray() {
    var box = $("cash-tray");
    if (!box || !G.state) return;
    box.textContent = "";
    var p = curP();
    var left = Math.max(0, Math.floor(p.cash));
    TRAY_DENOM.forEach(function (d) {
      var n = Math.floor(left / d);
      left -= n * d;
      if (n <= 0) return;
      var pile = document.createElement("div");
      pile.className = "pile " + TRAY_CLASS[d];
      pile.title = d + " 币 × " + n + "（一共 " + (d * n) + " 币）";
      var layers = Math.min(n, 8);
      for (var i = 0; i < layers; i++) {
        var l = document.createElement("i");
        l.style.transform = "translate(" + (i % 2 ? 2 : -1) + "px," + (-i * 3) + "px)";
        pile.appendChild(l);
      }
      var tag = document.createElement("span");
      tag.className = "pile-tag";
      tag.textContent = d + "×" + n;
      pile.appendChild(tag);
      box.appendChild(pile);
    });
    if (!box.firstChild) {
      var none = document.createElement("p");
      none.className = "muted";
      none.textContent = "没有现金了。";
      box.appendChild(none);
    }
  }

  function renderAll() {
    renderTray();
    if (!G.state) return;
    renderBanner();
    renderPlayers();
    refreshBoard();
    drawTokens();
    renderDock();
    renderMine();
    renderModals();
    renderErrors();
  }

  // ---------- board and dice input ----------
  function tryRollFromDice(throwFn) { humanRoll(throwFn); }

  // The flat dice (2-D view). The 3-D dice have their own input (setupDice3DInput).
  function setupDiceInput() {
    var dice = $("dice");
    var startX = null, startY = null;
    dice.addEventListener("pointerdown", function (e) { startX = e.clientX; startY = e.clientY; });
    dice.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      var moved = Math.hypot(e.clientX - startX, e.clientY - startY);
      startX = null;
      if (moved > 14) tryRollFromDice();         // dragged and let go: throw
    });
    dice.addEventListener("pointercancel", function () { startX = null; });
    dice.addEventListener("click", function () { tryRollFromDice(); });
    dice.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tryRollFromDice(); }
    });
  }

  // ---------- settings ----------
  function setPressed(btn, on) { btn.setAttribute("aria-pressed", on ? "true" : "false"); }
  function renderSettings() {
    document.querySelectorAll("#players-count button").forEach(function (b) {
      setPressed(b, Number(b.getAttribute("data-count")) === G.settings.players);
    });
    document.querySelectorAll("#mode-row button").forEach(function (b) {
      setPressed(b, b.getAttribute("data-mode") === G.settings.mode);
    });
    var seatsEl = $("seats");
    seatsEl.textContent = "";
    var names = ["费利克斯", "玩家二", "玩家三", "玩家四"];
    for (var i = 0; i < G.settings.players; i++) {
      var sb = document.createElement("button");
      sb.type = "button";
      sb.setAttribute("data-seat", String(i));
      sb.setAttribute("aria-pressed", G.settings.seats[i] === "human" ? "true" : "false");
      sb.textContent = names[i] + "：" + (G.settings.seats[i] === "human" ? "人" : "电脑");
      sb.disabled = G.settings.mode !== "custom";
      seatsEl.appendChild(sb);
    }
    if (window.FelixFamilyRules && $("family-link")) $("family-link").textContent = window.FelixFamilyRules.summary() + "（点开设置）";
    var pb = $("pause-btn");
    var anyBot = G.settings.seats.slice(0, G.settings.players).indexOf("computer") >= 0;
    pb.hidden = !anyBot;
    pb.textContent = G.paused ? "继续" : "暂停";
    var v3 = $("view3d-btn");
    if (v3) {
      v3.textContent = G.scene3dFailed ? "3D 不可用（保留平面桌面）" : "3D 桌面：" + (G.settings.view3d ? "开" : "关");
      v3.disabled = !!G.scene3dFailed;
      setPressed(v3, !!G.settings.view3d && !G.scene3dFailed);
    }
    $("sound-toggle").textContent = "骰子声音：" + (G.settings.sound ? "开" : "关");
    setPressed($("sound-toggle"), G.settings.sound);
    $("show-errors").checked = G.settings.showErrors;
    renderErrors();
  }

  function setupSettings() {
    var gear = $("gear"), drawer = $("drawer");
    gear.addEventListener("click", function () {
      var open = drawer.hidden;
      drawer.hidden = !open;
      gear.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.querySelectorAll("#players-count button").forEach(function (b) {
      b.addEventListener("click", function () {
        G.settings.players = Number(b.getAttribute("data-count"));
        applyMode(G.settings.mode);
        saveSettings();
        renderSettings();
      });
    });
    document.querySelectorAll("#mode-row button").forEach(function (b) {
      b.addEventListener("click", function () {
        applyMode(b.getAttribute("data-mode"));
        saveSettings();
        renderSettings();
      });
    });
    $("seats").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-seat]");
      if (!b || G.settings.mode !== "custom") return;
      var i = Number(b.getAttribute("data-seat"));
      G.settings.seats[i] = G.settings.seats[i] === "human" ? "computer" : "human";
      saveSettings();
      renderSettings();
    });
    $("pause-btn").addEventListener("click", function () {
      G.paused = !G.paused;
      renderSettings();
      if (!G.paused) runBotsIfNeeded();
    });
    $("sound-toggle").addEventListener("click", function () {
      G.settings.sound = !G.settings.sound;
      if (Dice && Dice.setSound) Dice.setSound(G.settings.sound);
      saveSettings();
      renderSettings();
    });
    $("show-errors").addEventListener("change", function (e) {
      G.settings.showErrors = !!e.target.checked;
      saveSettings();
      renderErrors();
    });
    $("new-game").addEventListener("click", function () {
      askNewGame($("new-game"));
    });
    $("view3d-btn").addEventListener("click", function () {
      setView3D(!G.settings.view3d);
    });
    $("end-new").addEventListener("click", function () { newGame(); });
  }

  // Two taps: the first arms it, the second starts a new game (no pop-up dialog).
  function askNewGame(btn) {
    if (!G.armedNew) {
      G.armedNew = true;
      btn.textContent = "再按一次：开始新游戏";
      clearTimeout(G.armedTimer);
      G.armedTimer = setTimeout(function () { G.armedNew = false; btn.textContent = "新游戏"; }, 3000);
      return;
    }
    G.armedNew = false;
    clearTimeout(G.armedTimer);
    btn.textContent = "新游戏";
    $("drawer").hidden = true;
    $("gear").setAttribute("aria-expanded", "false");
    newGame();
  }

  // ---------- wire up the buttons ----------
  function wireButtons() {
    $("roll-btn").addEventListener("click", function () { tryRollFromDice(use3D() ? tapThrow : null); });
    $("end-btn").addEventListener("click", humanEnd);
    $("buy-btn").addEventListener("click", doBuy);
    $("decline-btn").addEventListener("click", doDecline);
    $("card-ok").addEventListener("click", doDrawCard);
    $("debt-pay").addEventListener("click", doPayDebt);
    $("debt-bankrupt").addEventListener("click", doBankrupt);   // giving up: the player is marked out
    window.addEventListener("resize", function () { fitDice(); });
  }

  // ---------- start ----------
  function start() {
    if (!E || !BOARD || !CARDS) {
      reportError("引擎或数据没有加载（engine.js, board.js, cards.js）。");
      return;
    }
    loadSettings();
    if (Dice) {
      Dice.setSound(G.settings.sound);
      Dice.init($("dice"), 2);                // two dice side by side
    }
    buildBoard();
    fitDice();
    wireButtons();
    setupDiceInput();
    setupSettings();
    // The log is open on a wide screen and folded on a phone.
    $("log-panel").open = window.innerWidth >= 900;
    newGame();
    if (G.settings.view3d) setView3D(true);     // remembered choice: 3-D on start (falls back to flat if unavailable)
    renderSettings();
  }

  start();
})();
