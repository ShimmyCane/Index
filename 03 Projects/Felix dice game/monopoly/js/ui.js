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

  // ---------- ENGINE ADAPTER: the only place that knows the state field names ----------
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
    settings: { mode: "vs", players: 2, seats: ["human", "computer", "computer", "computer"], sound: true, showErrors: false },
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
    cellEls: {}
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
  }

  // Token i sits in its own slot of the cell, so up to four pieces can share one space.
  function drawTokens() {
    if (!G.state) return;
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
      if (G.shown[i] !== ps[i].pos) await animatePiece(i, ps[i].pos);
    }
    drawTokens();
  }

  // ---------- dice ----------
  function fitDice() {
    var w = $("board-wrap").clientWidth;
    $("dice").style.transform = "translate(-50%,-50%) scale(" + Math.min(1, w / 520).toFixed(3) + ")";
  }

  // ---------- turn flow ----------
  function canRoll() {
    return !!G.state && !G.busy && !G.gameOver && curHuman() && !pendingOf() && !G.rolled;
  }
  function canEnd() {
    return !!G.state && !G.busy && !G.gameOver && curHuman() && G.rolled && !blockingPending();
  }

  async function humanRoll() {
    if (!canRoll()) return;
    G.busy = true;
    renderAll();
    var faces = E.rollDice(G.state);            // two dice, from the game's own seeded random
    try { await Dice.roll(faces[0]); } catch (err) { reportError(err); }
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

  // Bots: play whole turns one after another, with a pause between them.
  async function runBotsIfNeeded() {
    if (G.busy || G.gameOver || G.paused) return;
    while (!G.gameOver && !curHuman() && !G.paused) {
      G.busy = true;
      showBanner();
      renderAll();
      await wait(BOT_DELAY);
      var before = curIdx();
      var events = run("botTurn", function () { return E.botTurn(G.state); });
      if (events) {
        var rollEv = events.find(function (e) { return e && e.kind === "roll"; });
        if (rollEv) {
          var shown = Array.isArray(rollEv.value) ? rollEv.value[0] : rollEv.value;
          try { await Dice.roll(shown); } catch (err) { reportError(err); }
        }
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
      pile.title = n + " × " + d + " 币";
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
  function tryRollFromDice() { humanRoll(); }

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
    dice.addEventListener("click", tryRollFromDice);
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
    $("roll-btn").addEventListener("click", tryRollFromDice);
    $("end-btn").addEventListener("click", humanEnd);
    $("buy-btn").addEventListener("click", doBuy);
    $("decline-btn").addEventListener("click", doDecline);
    $("card-ok").addEventListener("click", doDrawCard);
    $("debt-pay").addEventListener("click", doPayDebt);
    $("debt-bankrupt").addEventListener("click", doPayDebt);   // the engine's pay() settles a debt that cannot be met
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
      Dice.init($("dice"));
    }
    buildBoard();
    fitDice();
    wireButtons();
    setupDiceInput();
    setupSettings();
    renderSettings();
    // The log is open on a wide screen and folded on a phone.
    $("log-panel").open = window.innerWidth >= 900;
    newGame();
  }

  start();
})();
