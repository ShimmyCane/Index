/* Felix Monopoly engine. Pure logic: no DOM, no network.
 * Browser: window.FelixMonopoly. Node: module.exports (used by tests).
 * Actions change `state` in place and return an array of log events.
 * Illegal actions throw an Error with a short plain message.
 * State is plain JSON (no functions, no class instances). */
(function () {
  'use strict';

  var BANK_START = 20000;        // placeholder bank pool; players' start money is taken from it
  var BOT_KEEP = 150;            // a bot buys only if it keeps at least this much cash
  var RAIL_RENT = [25, 50, 100, 200];
  var DEFAULT_MORTGAGE_RATE = 0.5;
  var DEFAULT_UNMORTGAGE_RATE = 0.6;
  var DEFAULT_MAX_HOUSES = 4;    // 4 houses, then a hotel (5th level)

  function fail(msg) { throw new Error(msg); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }

  // ---- seeded random (mulberry32); the 32-bit state lives in state.rng ----
  function rand(state) {
    state.rng = (state.rng + 0x6D2B79F5) | 0;
    var t = state.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function rollDie(state) { return 1 + Math.floor(rand(state) * 6); }
  function rollDice(state) { return [rollDie(state), rollDie(state)]; }

  function shuffle(state, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand(state) * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---- board facts ----
  function nSpaces(state) { return state.board.spaces.length; }
  function space(state, i) { return state.board.spaces[i]; }
  function isOwnable(s) { return s.type === 'property' || s.type === 'rail' || s.type === 'utility'; }
  function moneyText(state, n) { return n + ' ' + (state.board.currency || ''); }
  function maxLevel(state) { return (state.board.maxHouses || DEFAULT_MAX_HOUSES) + 1; } // last level = hotel
  function houseCost(state, i) { return space(state, i).houseCost || state.board.houseCost || 0; }
  function refund(hc) { return Math.floor(hc / 2); }

  function mortgageValue(state, i) {
    var s = space(state, i);
    if (isInt(s.mortgage)) return s.mortgage;
    return Math.round(s.price * (state.board.mortgageRate || DEFAULT_MORTGAGE_RATE));
  }

  function unmortgageCost(state, i) {
    var rateM = state.board.mortgageRate || DEFAULT_MORTGAGE_RATE;
    var rateU = state.board.unmortgageRate || DEFAULT_UNMORTGAGE_RATE;
    return Math.round(mortgageValue(state, i) * rateU / rateM);
  }

  function jailIndex(state) {
    for (var i = 0; i < nSpaces(state); i++) if (space(state, i).type === 'jail') return i;
    return 0;
  }

  function groupMembers(state, i) {
    var s = space(state, i), out = [];
    if (s.type !== 'property') return out;
    for (var k = 0; k < nSpaces(state); k++) {
      var t = space(state, k);
      if (t.type === 'property' && t.group === s.group) out.push(k);
    }
    return out;
  }

  function ownsAll(state, pid, members) {
    return members.every(function (k) { return state.props[k].owner === pid; });
  }

  function countOwned(state, pid, type) {
    var n = 0;
    for (var i = 0; i < nSpaces(state); i++) {
      if (space(state, i).type === type && state.props[i].owner === pid) n++;
    }
    return n;
  }

  // ---- rent ----
  function computeRent(state, i) {
    var s = space(state, i), o = state.props[i];
    if (!o || o.owner === null || o.mortgaged) return 0;
    if (s.type === 'rail') {
      var k = countOwned(state, o.owner, 'rail');
      return k > 0 ? RAIL_RENT[Math.min(k, RAIL_RENT.length) - 1] : 0;
    }
    if (s.type === 'utility') {
      var mult = countOwned(state, o.owner, 'utility') >= 2 ? 10 : 4;
      return mult * (state.lastRoll || 0);
    }
    if (s.type === 'property') {
      var rent = s.rent || [];
      if (o.houses === 0) {
        var base = rent[0] || 0;
        return ownsAll(state, o.owner, groupMembers(state, i)) ? base * 2 : base;
      }
      return rent[Math.min(o.houses, rent.length - 1)] || 0;
    }
    return 0;
  }

  // ---- money ----
  function credit(state, to, amt) {
    if (to === null) state.bank.cash += amt; else state.players[to].cash += amt;
  }
  function debit(state, from, amt) {
    if (from === null) state.bank.cash -= amt; else state.players[from].cash -= amt;
  }
  function transfer(state, from, to, amt) {
    debit(state, from, amt);
    credit(state, to, amt);
  }
  // Family rules, Free time pot: money paid to the bank in tax, fines and card penalties fills the pot.
  // The pot is a count of money already held by the bank, so money stays conserved.
  function potOn(state) {
    return !!(state.rules && state.rules.familyRules && state.rules.freeParking === 'pot');
  }
  function toPot(state, amt) {
    if (potOn(state) && amt > 0) state.rules.freeParkingPot += amt;
  }
  // Bank pays a player, never more than the bank holds (the bank ledger never goes negative).
  function fromBank(state, to, amt, events) {
    var paid = Math.max(0, Math.min(amt, state.bank.cash));
    state.bank.cash -= paid;
    state.players[to].cash += paid;
    if (paid < amt) {
      events.push({ kind: 'bank_short', playerId: to, amount: amt - paid,
        text: '银行钱不够，只付 ' + moneyText(state, paid) });
    }
    return paid;
  }

  // Liquid worth: cash, plus house sales at half price, plus mortgage value of unmortgaged properties.
  function liquidValue(state, pid) {
    var total = state.players[pid].cash;
    for (var i = 0; i < nSpaces(state); i++) {
      var o = state.props[i];
      if (o.owner !== pid) continue;
      total += o.houses * refund(houseCost(state, i));
      if (!o.mortgaged) total += mortgageValue(state, i);
    }
    return total;
  }

  function bankrupt(state, pid, creditor, events) {
    var p = state.players[pid];
    var cash = p.cash;
    p.cash = 0;
    p.bankrupt = true;
    state.pending = null;
    state.hasRolled = true; // so the turn can end
    if (cash > 0) credit(state, creditor, cash);
    for (var i = 0; i < nSpaces(state); i++) {
      if (state.props[i].owner === pid) state.props[i] = { owner: null, houses: 0, mortgaged: false };
    }
    events.push({ kind: 'bankrupt', playerId: pid, creditor: creditor,
      text: p.name + ' 破产了' });
    var active = [];
    state.players.forEach(function (q, k) { if (!q.bankrupt) active.push(k); });
    if (active.length === 1) {
      state.over = true;
      state.winner = active[0];
      events.push({ kind: 'winner', playerId: active[0], text: state.players[active[0]].name + ' 赢了' });
    }
  }

  // If the debt cannot be covered even by selling and mortgaging everything, bankrupt at once.
  function checkInsolvency(state, events) {
    var pd = state.pending, pid = state.current;
    if (!pd || pd.type !== 'debt' || state.players[pid].bankrupt) return;
    if (liquidValue(state, pid) < pd.amount) bankrupt(state, pid, pd.to, events);
  }

  function setDebt(state, to, amount, events) {
    state.pending = { type: 'debt', to: to, amount: amount };
    checkInsolvency(state, events);
  }

  // ---- movement and landing ----
  function sendToJail(state, pid, events) {
    var p = state.players[pid];
    p.pos = jailIndex(state);
    p.inJail = true;
    p.jailTurns = 0;
    p.doublesCount = 0;
    state.hasRolled = true; // going to jail ends the turn: no extra roll
    events.push({ kind: 'jail', playerId: pid, text: p.name + ' 去监狱' });
  }

  function collectSalary(state, pid, events) {
    var paid = fromBank(state, pid, state.board.passStart || 0, events);
    events.push({ kind: 'pass_start', playerId: pid, amount: paid,
      text: state.players[pid].name + ' 经过起点，领取 ' + moneyText(state, paid) });
  }

  function drawToPending(state, deck, pid, events) {
    var order = state.decks[deck], cards = state.cards[deck];
    if (!order || !order.length) return;
    var ci = order.shift();
    order.push(ci); // drawn card goes to the bottom: the deck is endless
    var card = clone(cards[ci]);
    state.pending = { type: 'card', deck: deck, card: card };
    events.push({ kind: 'card', playerId: pid, deck: deck, text: card.text });
  }

  function landOnOwnable(state, pid, i, events) {
    var s = space(state, i), o = state.props[i];
    if (o.owner === null) {
      state.pending = { type: 'buy', spaceId: i, price: s.price };
      return;
    }
    if (o.owner === pid) return;
    var amount = computeRent(state, i);
    if (amount <= 0) return;
    if (state.players[pid].cash >= amount) {
      transfer(state, pid, o.owner, amount);
      state.pending = { type: 'rent', spaceId: i, owner: o.owner, amount: amount };
      events.push({ kind: 'rent', playerId: pid, to: o.owner, spaceId: i, amount: amount,
        text: state.players[pid].name + ' 付租金 ' + moneyText(state, amount) + ' 给 ' + state.players[o.owner].name });
    } else {
      setDebt(state, o.owner, amount, events);
    }
  }

  // Family rules only. Fixed: the bank pays a set amount. Pot: the player takes the whole pot.
  function landOnFree(state, pid, events) {
    var r = state.rules, p = state.players[pid];
    if (!r || !r.familyRules) return;
    if (r.freeParking === 'pot') {
      var pot = r.freeParkingPot;
      r.freeParkingPot = 0;
      var got = fromBank(state, pid, pot, events);
      events.push({ kind: 'free_parking', playerId: pid, amount: got, mode: 'pot',
        text: p.name + ' 在免费停车拿走奖池 ' + moneyText(state, got) });
    } else {
      var paid = fromBank(state, pid, r.freeParkingFixed, events);
      events.push({ kind: 'free_parking', playerId: pid, amount: paid, mode: 'fixed',
        text: p.name + ' 在免费停车领取 ' + moneyText(state, paid) });
    }
  }

  function landOn(state, pid, i, events, fromCard) {
    var s = space(state, i), p = state.players[pid];
    events.push({ kind: 'land', playerId: pid, spaceId: i, text: p.name + ' 走到 ' + s.name });
    switch (s.type) {
      case 'gotojail':
        sendToJail(state, pid, events);
        break;
      case 'tax':
        if (p.cash >= (s.amount || 0)) {
          transfer(state, pid, null, s.amount || 0);
          toPot(state, s.amount || 0);
          events.push({ kind: 'pay', playerId: pid, to: null, amount: s.amount || 0, text: p.name + ' 付 ' + moneyText(state, s.amount || 0) });
        } else setDebt(state, null, s.amount || 0, events);
        break;
      case 'free':
        landOnFree(state, pid, events);
        break;
      case 'chance':
      case 'chest':
        if (!fromCard) drawToPending(state, s.type, pid, events);
        break;
      case 'property':
      case 'rail':
      case 'utility':
        landOnOwnable(state, pid, i, events);
        break;
      default:
        break; // start, jail (just visiting)
    }
  }

  function stepTo(state, pid, to, events, fromCard) {
    var p = state.players[pid];
    events.push({ kind: 'move', playerId: pid, from: p.pos, to: to });
    p.pos = to;
    landOn(state, pid, to, events, fromCard);
  }

  // Dice move: forward by value, salary when the move passes or lands on Start.
  function moveDice(state, pid, value, events) {
    var N = nSpaces(state), p = state.players[pid];
    var raw = p.pos + value;
    if (raw >= N) collectSalary(state, pid, events);
    stepTo(state, pid, raw % N, events, false);
  }

  // Card moveTo: salary only when collectStart is set and the move wraps past Start.
  function moveToSpace(state, pid, target, collect, events) {
    var p = state.players[pid];
    if (collect && target < p.pos) collectSalary(state, pid, events);
    stepTo(state, pid, target, events, true);
  }

  function moveBySteps(state, pid, steps, events) {
    var N = nSpaces(state), p = state.players[pid];
    var raw = p.pos + steps;
    var target = ((raw % N) + N) % N;
    if (steps > 0 && raw >= N) collectSalary(state, pid, events);
    stepTo(state, pid, target, events, true);
  }

  // Current player pays now, or a debt is set. Used for card pays and repairs.
  function payOrDebt(state, to, amt, events) {
    if (amt <= 0) return;
    var pid = state.current;
    if (state.players[pid].cash >= amt) {
      transfer(state, pid, to, amt);
      if (to === null) toPot(state, amt);
      events.push({ kind: 'pay', playerId: pid, to: to, amount: amt,
        text: state.players[pid].name + ' 付 ' + moneyText(state, amt) });
    } else {
      setDebt(state, to, amt, events);
    }
  }

  // ---- cards ----
  // Sign convention: positive = the current player pays; negative = the player receives.
  function applyPayEach(state, a, events) {
    var pid = state.current, p = state.players[pid], others = [];
    state.players.forEach(function (q, k) { if (k !== pid && !q.bankrupt) others.push(k); });
    if (a.amount > 0) {
      var total = a.amount * others.length;
      if (p.cash >= total) {
        others.forEach(function (k) { transfer(state, pid, k, a.amount); });
        events.push({ kind: 'pay_each', playerId: pid, amount: a.amount,
          text: p.name + ' 付给每人 ' + moneyText(state, a.amount) });
      } else {
        setDebt(state, null, total, events); // shortfall is owed to the bank (decision, see report)
      }
    } else if (a.amount < 0) {
      others.forEach(function (k) {
        var take = Math.min(state.players[k].cash, -a.amount);
        if (take > 0) transfer(state, k, pid, take);
      });
      events.push({ kind: 'pay_each', playerId: pid, amount: a.amount,
        text: '每人付给 ' + p.name + ' ' + moneyText(state, -a.amount) });
    }
  }

  function applyRepairs(state, a, events) {
    var pid = state.current, houses = 0, hotels = 0, top = maxLevel(state);
    for (var i = 0; i < nSpaces(state); i++) {
      var o = state.props[i];
      if (o.owner !== pid) continue;
      if (o.houses === top) hotels++; else houses += o.houses;
    }
    var cost = houses * (a.house || 0) + hotels * (a.hotel || 0);
    payOrDebt(state, null, cost, events);
  }

  // Family-rule cards: they act only when state.rules.familyRules is on.
  function familyCardOff(events, card) {
    events.push({ kind: 'family_card', card: card, text: '家庭规则关着，这张卡不生效' });
  }

  // The richest non-bankrupt player pays half of their cash to the bank (card penalty: goes to the pot).
  function takeHalfRichest(state, events) {
    if (!state.rules || !state.rules.familyRules || state.rules.halfRichest !== true) return familyCardOff(events, 'takeHalfRichest');
    var max = -1;
    state.players.forEach(function (q) { if (!q.bankrupt && q.cash > max) max = q.cash; });
    var cur = state.players[state.current];
    if (cur.cash >= max) {
      events.push({ kind: 'family_card', card: 'takeHalfRichest', playerId: state.current,
        text: cur.name + ' 是最富的人，这张卡不扣钱' });
      return;
    }
    var k = 0;
    while (state.players[k].bankrupt || state.players[k].cash !== max) k++;
    var rich = state.players[k], amt = Math.floor(rich.cash / 2);
    transfer(state, k, null, amt);
    toPot(state, amt);
    events.push({ kind: 'family_card', card: 'takeHalfRichest', playerId: k, amount: amt,
      text: rich.name + ' 是最富的人，交一半 ' + moneyText(state, amt) + ' 给银行' });
  }

  // The current player gives half of their cash to the poorest other non-bankrupt player, if that player is poorer.
  function giveHalfPoorest(state, events) {
    if (!state.rules || !state.rules.familyRules || state.rules.halfPoorest !== true) return familyCardOff(events, 'giveHalfPoorest');
    var cur = state.current, p = state.players[cur], min = Infinity, k = -1;
    state.players.forEach(function (q, j) {
      if (j === cur || q.bankrupt) return;
      if (q.cash < min) { min = q.cash; k = j; }
    });
    if (k < 0 || min >= p.cash) {
      events.push({ kind: 'family_card', card: 'giveHalfPoorest', playerId: cur,
        text: '没有人比 ' + p.name + ' 穷，这张卡不生效' });
      return;
    }
    var amt = Math.floor(p.cash / 2);
    transfer(state, cur, k, amt);
    events.push({ kind: 'family_card', card: 'giveHalfPoorest', playerId: cur, to: k, amount: amt,
      text: p.name + ' 把一半 ' + moneyText(state, amt) + ' 给 ' + state.players[k].name });
  }

  function applyAction(state, a, events) {
    var pid = state.current, p = state.players[pid];
    switch (a.type) {
      case 'takeHalfRichest': takeHalfRichest(state, events); break;
      case 'giveHalfPoorest': giveHalfPoorest(state, events); break;
      case 'moveTo': moveToSpace(state, pid, a.space, !!a.collectStart, events); break;
      case 'moveBy': moveBySteps(state, pid, a.steps, events); break;
      case 'pay':
        if (a.amount > 0) payOrDebt(state, null, a.amount, events);
        else if (a.amount < 0) fromBank(state, pid, -a.amount, events);
        break;
      case 'payEach': applyPayEach(state, a, events); break;
      case 'goToJail': sendToJail(state, pid, events); break;
      case 'getOutOfJail':
        p.jailCards += 1;
        events.push({ kind: 'card_keep', playerId: pid, text: p.name + ' 留着一张出狱卡' });
        break;
      case 'repairs': applyRepairs(state, a, events); break;
      default: fail('unknown card action: ' + a.type);
    }
  }

  // ---- turn guards ----
  function requireCurrent(state) {
    if (state.over) fail('the game is over');
    if (state.players[state.current].bankrupt) fail('this player is bankrupt');
    return state.current;
  }

  // ---- public: game setup ----
  function newGame(board, cards, opts) {
    opts = opts || {};
    if (!board || !board.spaces || board.spaces.length < 2) fail('board has no spaces');
    var list = opts.players || [{ name: 'Player 1', human: true }, { name: 'Player 2', human: false }];
    if (list.length < 2) fail('need at least 2 players');
    var seed = opts.seed;
    if (seed === undefined || seed === null) seed = Math.floor(Math.random() * 4294967296);
    var b = clone(board);
    var c = clone(cards || { chance: [], chest: [] });
    var start = b.startMoney || 0;
    var r = opts.rules || {};
    var state = {
      board: b,
      cards: { chance: c.chance || [], chest: c.chest || [] },
      decks: { chance: [], chest: [] },
      rng: (seed >>> 0) | 0,
      bank: { cash: b.bankStart || BANK_START },
      players: [],
      props: [],
      current: 0,
      turn: 1,
      hasRolled: false,
      lastRoll: 0,
      pending: null,
      over: false,
      winner: null,
      rules: {
        familyRules: !!r.familyRules,
        halfRichest: r.halfRichest === true,
        halfPoorest: r.halfPoorest === true,
        freeParking: r.freeParking === 'pot' ? 'pot' : 'fixed',
        freeParkingFixed: isInt(r.freeParkingFixed) ? r.freeParkingFixed : 75,
        freeParkingPot: 0
      }
    };
    list.forEach(function (p, k) {
      state.players.push({ name: p.name || ('Player ' + (k + 1)), human: !!p.human, cash: start,
        pos: 0, inJail: false, jailTurns: 0, jailCards: 0, doublesCount: 0, bankrupt: false });
      state.bank.cash -= start;
    });
    b.spaces.forEach(function () { state.props.push({ owner: null, houses: 0, mortgaged: false }); });
    ['chance', 'chest'].forEach(function (d) {
      var order = [];
      for (var k = 0; k < state.cards[d].length; k++) order.push(k);
      state.decks[d] = shuffle(state, order);
    });
    return state;
  }

  // ---- public: dice and turn ----
  // Dice: a pair [a, b] of faces 1..6 (two dice), or one number 1..12 (a total, never doubles).
  function readDice(value) {
    if (Array.isArray(value)) {
      var a = value[0], b = value[1];
      if (value.length !== 2 || !isInt(a) || !isInt(b) || a < 1 || a > 6 || b < 1 || b > 6) {
        fail('each die must be a whole number 1 to 6');
      }
      return { total: a + b, a: a, b: b, doubles: a === b };
    }
    if (!isInt(value) || value < 1 || value > 12) fail('dice total must be 1 to 12');
    return { total: value, a: null, b: null, doubles: false };
  }

  // Rolling two equal dice gives one more roll in the same turn, except a jail release by doubles
  // (that roll only frees and moves). Three doubles in a row send the player to jail.
  function roll(state, value) {
    var pid = requireCurrent(state), p = state.players[pid];
    if (state.hasRolled) fail('already rolled this turn');
    if (state.pending && state.pending.type !== 'rent') fail('finish the pending step first');
    var d = readDice(value);
    state.pending = null; // an unpaid rent note from the last landing does not block the next roll
    var events = [];
    state.hasRolled = true;
    state.lastRoll = d.total;
    var shown = d.a === null ? String(d.total) : d.a + ' 和 ' + d.b + (d.doubles ? '（双数）' : '，共 ' + d.total);
    events.push({ kind: 'roll', playerId: pid, value: d.total, dice: d.a === null ? null : [d.a, d.b],
      doubles: d.doubles, text: p.name + ' 掷出 ' + shown });

    p.doublesCount = d.doubles ? p.doublesCount + 1 : 0;
    if (p.doublesCount >= 3) {
      events.push({ kind: 'triple_doubles', playerId: pid, text: p.name + ' 连续三次双数，去监狱' });
      sendToJail(state, pid, events); // resets doublesCount and ends the turn
      return events;
    }

    var wasJailed = p.inJail;
    if (p.inJail) {
      if (p.jailCards > 0) {
        p.jailCards -= 1; p.inJail = false; p.jailTurns = 0;
        events.push({ kind: 'jail_out', playerId: pid, how: 'card', text: p.name + ' 用出狱卡' });
      } else if (d.doubles) {
        p.inJail = false; p.jailTurns = 0;
        events.push({ kind: 'jail_out', playerId: pid, how: 'doubles', text: p.name + ' 掷出双数，出狱' });
      } else if (p.jailTurns + 1 < (state.board.maxJailTurns || 3)) {
        p.jailTurns += 1;
        events.push({ kind: 'jail_wait', playerId: pid, text: p.name + ' 在监狱里等' });
        return events;
      } else {
        var fine = state.board.jailFine || 0;
        if (p.cash < fine) {
          setDebt(state, null, fine, events); // still in jail; the next roll tries the fine again
          return events;
        }
        transfer(state, pid, null, fine);
        toPot(state, fine);
        p.inJail = false; p.jailTurns = 0;
        events.push({ kind: 'jail_out', playerId: pid, how: 'fine', amount: fine, text: p.name + ' 交了罚款，出狱' });
      }
    }
    moveDice(state, pid, d.total, events);
    if (d.doubles && !wasJailed && !p.inJail && !p.bankrupt && !state.over) {
      state.hasRolled = false; // one more roll this turn
      events.push({ kind: 'roll_again', playerId: pid, text: p.name + ' 双数，再掷一次' });
    }
    return events;
  }

  // Works for a bankrupt current player too, so the turn can always be closed.
  function endTurn(state) {
    if (state.over) fail('the game is over');
    if (!state.hasRolled) fail('roll first');
    if (state.pending && state.pending.type !== 'rent') fail('finish the ' + state.pending.type + ' step first');
    var pid = state.current, N = state.players.length, next = pid;
    for (var k = 1; k <= N; k++) {
      var c = (pid + k) % N;
      if (!state.players[c].bankrupt) { next = c; break; }
    }
    state.players[pid].doublesCount = 0;
    state.pending = null;
    state.hasRolled = false;
    state.current = next;
    state.turn += 1;
    return [{ kind: 'turn', playerId: next, turn: state.turn, text: state.players[next].name + ' 轮到' }];
  }

  // ---- public: buying and paying ----
  function buy(state) {
    var pid = requireCurrent(state), pd = state.pending;
    if (!pd || pd.type !== 'buy') fail('nothing to buy here');
    var p = state.players[pid];
    if (p.cash < pd.price) fail('not enough cash to buy');
    transfer(state, pid, null, pd.price);
    state.props[pd.spaceId].owner = pid;
    state.pending = null;
    return [{ kind: 'buy', playerId: pid, spaceId: pd.spaceId, price: pd.price,
      text: p.name + ' 买下 ' + space(state, pd.spaceId).name + '，价格 ' + moneyText(state, pd.price) }];
  }

  function decline(state) {
    var pid = requireCurrent(state), pd = state.pending;
    if (!pd || pd.type !== 'buy') fail('nothing to decline here');
    state.pending = null;
    return [{ kind: 'decline', playerId: pid, spaceId: pd.spaceId, text: state.players[pid].name + ' 不买' }];
  }

  // Pays a pending tax or debt. Sign convention is positive = pays.
  function pay(state) {
    var pid = requireCurrent(state), pd = state.pending;
    if (!pd || (pd.type !== 'debt' && pd.type !== 'tax')) fail('nothing to pay');
    var p = state.players[pid];
    if (p.cash < pd.amount) fail('not enough cash: sell or mortgage first');
    var to = pd.type === 'debt' ? pd.to : null;
    transfer(state, pid, to, pd.amount);
    if (to === null) toPot(state, pd.amount);
    state.pending = null;
    return [{ kind: 'pay', playerId: pid, to: to, amount: pd.amount,
      text: p.name + ' 付 ' + moneyText(state, pd.amount) }];
  }

  function drawCard(state) {
    requireCurrent(state);
    var pd = state.pending;
    if (!pd || pd.type !== 'card') fail('no card to draw');
    state.pending = null;
    var events = [];
    if (pd.card && pd.card.action) applyAction(state, pd.card.action, events);
    return events;
  }

  // Player gives up. Their cash goes to the creditor (or bank); properties return to the bank.
  function declareBankrupt(state) {
    var pid = requireCurrent(state);
    var to = state.pending && state.pending.type === 'debt' ? state.pending.to : null;
    var events = [];
    bankrupt(state, pid, to, events);
    return events;
  }

  // ---- public: mortgages, houses ----
  function mortgageProblem(state, i) {
    var pid = state.current, s = space(state, i), o = state.props[i];
    if (!isOwnable(s)) return 'this space cannot be mortgaged';
    if (o.owner !== pid) return 'you do not own this';
    if (o.mortgaged) return 'already mortgaged';
    if (s.type === 'property' && groupMembers(state, i).some(function (k) { return state.props[k].houses > 0; })) {
      return 'sell the houses in this group first';
    }
    return null;
  }

  function mortgage(state, i) {
    var pid = requireCurrent(state);
    var msg = mortgageProblem(state, i);
    if (msg) fail(msg);
    state.props[i].mortgaged = true;
    var events = [];
    var paid = fromBank(state, pid, mortgageValue(state, i), events);
    events.push({ kind: 'mortgage', playerId: pid, spaceId: i, amount: paid,
      text: state.players[pid].name + ' 抵押 ' + space(state, i).name + '，得到 ' + moneyText(state, paid) });
    return events;
  }

  function unmortgageProblem(state, i) {
    var pid = state.current, o = state.props[i];
    if (state.pending && state.pending.type !== 'rent') return 'finish the pending step first';
    if (o.owner !== pid) return 'you do not own this';
    if (!o.mortgaged) return 'not mortgaged';
    if (state.players[pid].cash < unmortgageCost(state, i)) return 'not enough cash';
    return null;
  }

  function unmortgage(state, i) {
    var pid = requireCurrent(state);
    var msg = unmortgageProblem(state, i);
    if (msg) fail(msg);
    var cost = unmortgageCost(state, i);
    transfer(state, pid, null, cost);
    state.props[i].mortgaged = false;
    return [{ kind: 'unmortgage', playerId: pid, spaceId: i, amount: cost,
      text: state.players[pid].name + ' 付 ' + moneyText(state, cost) + ' 赎回 ' + space(state, i).name }];
  }

  function buildProblem(state, i) {
    var pid = state.current, s = space(state, i), o = state.props[i];
    if (state.pending && state.pending.type !== 'rent') return 'finish the pending step first';
    if (s.type !== 'property') return 'only colour properties get houses';
    if (o.owner !== pid) return 'you do not own this';
    var members = groupMembers(state, i);
    if (!ownsAll(state, pid, members)) return 'you need the whole colour group';
    if (members.some(function (k) { return state.props[k].mortgaged; })) return 'a property in this group is mortgaged';
    if (o.houses >= maxLevel(state)) return '已经有旅馆了';
    var least = Math.min.apply(null, members.map(function (k) { return state.props[k].houses; }));
    if (o.houses > least) return 'build evenly across the group';
    if (state.players[pid].cash < houseCost(state, i)) return 'not enough cash';
    return null;
  }

  function buildHouse(state, i) {
    var pid = requireCurrent(state);
    var msg = buildProblem(state, i);
    if (msg) fail(msg);
    var cost = houseCost(state, i);
    transfer(state, pid, null, cost);
    state.props[i].houses += 1;
    var level = state.props[i].houses;
    var what = level === maxLevel(state) ? '一座旅馆' : '第 ' + level + ' 栋房子';
    return [{ kind: 'build', playerId: pid, spaceId: i, level: level, cost: cost,
      text: state.players[pid].name + ' 在 ' + space(state, i).name + ' 盖 ' + what }];
  }

  function sellProblem(state, i) {
    var pid = state.current, o = state.props[i];
    if (o.owner !== pid) return 'you do not own this';
    if (o.houses <= 0) return 'no houses to sell';
    var most = Math.max.apply(null, groupMembers(state, i).map(function (k) { return state.props[k].houses; }));
    if (o.houses < most) return 'sell evenly across the group';
    return null;
  }

  function sellHouse(state, i) {
    var pid = requireCurrent(state);
    var msg = sellProblem(state, i);
    if (msg) fail(msg);
    state.props[i].houses -= 1;
    var events = [];
    var paid = fromBank(state, pid, refund(houseCost(state, i)), events);
    events.push({ kind: 'sell', playerId: pid, spaceId: i, amount: paid,
      text: state.players[pid].name + ' 卖掉 ' + space(state, i).name + ' 上的房子，得到 ' + moneyText(state, paid) });
    return events;
  }

  // ---- bot ----
  function raiseCash(state, need) {
    var pid = state.current, out = [], guard = 0;
    while (state.players[pid].cash < need && guard++ < 500) {
      var done = false;
      for (var i = 0; i < nSpaces(state) && !done; i++) {
        if (sellProblem(state, i) === null) { out = out.concat(sellHouse(state, i)); done = true; }
      }
      for (var k = 0; k < nSpaces(state) && !done; k++) {
        if (mortgageProblem(state, k) === null) { out = out.concat(mortgage(state, k)); done = true; }
      }
      if (!done) break;
    }
    return out;
  }

  function buildWhatCan(state) {
    var pid = state.current, out = [], changed = true, passes = 0;
    while (changed && passes++ < 10) {
      changed = false;
      for (var i = 0; i < nSpaces(state); i++) {
        if (space(state, i).type !== 'property') continue;
        if (state.players[pid].cash < 2 * houseCost(state, i)) continue;
        if (buildProblem(state, i) === null) {
          out = out.concat(buildHouse(state, i));
          changed = true;
        }
      }
    }
    return out;
  }

  function botTurn(state) {
    if (state.over) fail('the game is over');
    var p = state.players[state.current];
    if (p.bankrupt) return endTurn(state);
    if (p.human) fail('the current player is a person, not a bot');
    var events = [], rolls = 0;
    while (!state.over && rolls++ < 5) {
      if (!state.hasRolled) events = events.concat(roll(state, rollDice(state)));
      var guard = 0;
      while (!state.over && state.pending && state.pending.type !== 'rent' && guard++ < 50) {
        var pd = state.pending;
        if (pd.type === 'buy') {
          events = events.concat(p.cash - pd.price >= BOT_KEEP ? buy(state) : decline(state));
        } else if (pd.type === 'card') {
          events = events.concat(drawCard(state));
        } else if (pd.type === 'tax' || pd.type === 'debt') {
          events = events.concat(raiseCash(state, pd.amount));
          if (p.cash >= pd.amount) events = events.concat(pay(state));
          else events = events.concat(declareBankrupt(state));
        } else {
          break;
        }
      }
      // A doubles roll leaves hasRolled false: roll again. Stop when the turn is done or blocked.
      if (state.over || state.hasRolled || (state.pending && state.pending.type !== 'rent')) break;
    }
    if (state.over) return events;
    events = events.concat(buildWhatCan(state));
    events = events.concat(endTurn(state));
    return events;
  }

  var api = {
    newGame: newGame,
    roll: roll,
    buy: buy,
    decline: decline,
    endTurn: endTurn,
    mortgage: mortgage,
    unmortgage: unmortgage,
    buildHouse: buildHouse,
    sellHouse: sellHouse,
    pay: pay,
    drawCard: drawCard,
    declareBankrupt: declareBankrupt,
    computeRent: computeRent,
    botTurn: botTurn,
    rollDie: rollDie,
    rollDice: rollDice,
    mortgageValue: mortgageValue,
    unmortgageCost: unmortgageCost,
    liquidValue: liquidValue,
    BANK_START: BANK_START
  };

  if (typeof window !== 'undefined') window.FelixMonopoly = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
