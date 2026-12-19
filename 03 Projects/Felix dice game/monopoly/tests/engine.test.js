'use strict';
// Plain Node test for js/engine.js. Run: node tests/engine.test.js
var assert = require('assert');
var path = require('path');
var E = require(path.join(__dirname, '..', 'js', 'engine.js'));

// ---- fixture board (self-contained, follows CONTRACT.md schema) ----
var SPACES = [
  { id: 0, type: 'start', name: 'Start' },
  { id: 1, type: 'property', name: 'A1', group: 'A', price: 60, rent: [2, 10, 30, 90, 160, 250], mortgage: 30, houseCost: 50 },
  { id: 2, type: 'chest', name: 'Chest 1' },
  { id: 3, type: 'property', name: 'A2', group: 'A', price: 60, rent: [4, 20, 60, 180, 320, 450], mortgage: 30, houseCost: 50 },
  { id: 4, type: 'tax', name: 'Tax', amount: 100 },
  { id: 5, type: 'rail', name: 'R1', price: 200, mortgage: 100 },
  { id: 6, type: 'jail', name: 'Jail (just visiting)' },
  { id: 7, type: 'property', name: 'B1', group: 'B', price: 100, rent: [6, 30, 90, 270, 400, 550], mortgage: 50, houseCost: 100 },
  { id: 8, type: 'chance', name: 'Chance 1' },
  { id: 9, type: 'property', name: 'B2', group: 'B', price: 100, rent: [6, 30, 90, 270, 400, 550], mortgage: 50, houseCost: 100 },
  { id: 10, type: 'free', name: 'Free' },
  { id: 11, type: 'property', name: 'C1', group: 'C', price: 140, rent: [10, 50, 150, 450, 625, 750], mortgage: 70, houseCost: 100 },
  { id: 12, type: 'utility', name: 'U1', price: 150, mortgage: 75 },
  { id: 13, type: 'property', name: 'C2', group: 'C', price: 140, rent: [10, 50, 150, 450, 625, 750], mortgage: 70, houseCost: 100 },
  { id: 14, type: 'free', name: 'Free' },
  { id: 15, type: 'rail', name: 'R2', price: 200, mortgage: 100 },
  { id: 16, type: 'property', name: 'D1', group: 'D', price: 180, rent: [14, 70, 200, 550, 750, 950], mortgage: 90, houseCost: 100 },
  { id: 17, type: 'chest', name: 'Chest 2' },
  { id: 18, type: 'gotojail', name: 'Go to jail' },
  { id: 19, type: 'property', name: 'D2', group: 'D', price: 180, rent: [14, 70, 200, 550, 750, 950], mortgage: 90, houseCost: 100 },
  { id: 20, type: 'utility', name: 'U2', price: 150, mortgage: 75 },
  { id: 21, type: 'chance', name: 'Chance 2' },
  { id: 22, type: 'property', name: 'E1', group: 'E', price: 220, rent: [18, 90, 250, 700, 875, 1050], mortgage: 110, houseCost: 150 },
  { id: 23, type: 'property', name: 'E2', group: 'E', price: 220, rent: [18, 90, 250, 700, 875, 1050], mortgage: 110, houseCost: 150 }
];

var BOARD = {
  name: 'fixture', version: 1, currency: '币', startMoney: 1500, passStart: 200, jailFine: 50,
  maxJailTurns: 3, mortgageRate: 0.5, unmortgageRate: 0.6, houseCost: 100, maxHouses: 4, spaces: SPACES
};

var FULL_CARDS = {
  chance: [
    { id: 'c1', text: 'to start', action: { type: 'moveTo', space: 0, collectStart: true } },
    { id: 'c2', text: 'to C1', action: { type: 'moveTo', space: 13, collectStart: false } },
    { id: 'c3', text: 'back 3', action: { type: 'moveBy', steps: -3 } },
    { id: 'c4', text: 'receive 50', action: { type: 'pay', amount: -50 } },
    { id: 'c5', text: 'pay 75', action: { type: 'pay', amount: 75 } },
    { id: 'c6', text: 'each pays you 20', action: { type: 'payEach', amount: -20 } },
    { id: 'c7', text: 'you pay each 20', action: { type: 'payEach', amount: 20 } },
    { id: 'c8', text: 'to jail', action: { type: 'goToJail' } },
    { id: 'c9', text: 'get out card', action: { type: 'getOutOfJail' } },
    { id: 'c10', text: 'repairs', action: { type: 'repairs', house: 25, hotel: 100 } }
  ],
  chest: [
    { id: 'k1', text: 'to start', action: { type: 'moveTo', space: 0, collectStart: true } },
    { id: 'k2', text: 'receive 100', action: { type: 'pay', amount: -100 } },
    { id: 'k3', text: 'pay 50', action: { type: 'pay', amount: 50 } }
  ]
};

function cardsOnly(action) {
  return { chance: [{ id: 'x', text: 'test card', action: action }], chest: [] };
}

var PLAYERS3 = [{ name: 'Ann', human: true }, { name: 'Bob', human: false }, { name: 'Cy', human: false }];

function game(opts) {
  opts = opts || {};
  return E.newGame(BOARD, opts.cards || FULL_CARDS, {
    players: opts.players || [{ name: 'Ann', human: true }, { name: 'Bob', human: false }],
    seed: opts.seed === undefined ? 7 : opts.seed
  });
}

// Test helpers: set up positions and ownership directly (state is plain data).
function own(state, idx, pid) { state.props[idx].owner = pid; }
function at(state, pid, pos) { state.players[pid].pos = pos; }
function turnOf(state, pid) { state.current = pid; state.hasRolled = false; state.pending = null; }
function finish(state) {
  if (state.pending && state.pending.type === 'buy') E.decline(state);
  E.endTurn(state);
}

var passed = 0, failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL ' + name + ' :: ' + e.message);
  }
}

// ---- tests ----

test('passing Start pays the salary', function () {
  var s = game();
  at(s, 0, 22);
  var before = s.players[0].cash;
  var ev = E.roll(s, 3); // 22 -> 1, passes Start
  assert.strictEqual(s.players[0].pos, 1);
  assert.strictEqual(s.players[0].cash, before + 200);
  assert.ok(ev.some(function (e) { return e.kind === 'pass_start'; }), 'pass_start event');
});

test('landing exactly on Start (0) also pays the salary', function () {
  var s = game();
  at(s, 0, 23);
  var before = s.players[0].cash;
  E.roll(s, 1);
  assert.strictEqual(s.players[0].pos, 0);
  assert.strictEqual(s.players[0].cash, before + 200);
});

test('landing on an unowned property gives pending buy; buy() moves the price', function () {
  var s = game();
  E.roll(s, 1); // 0 -> 1 (A1, price 60)
  assert.deepStrictEqual(s.pending, { type: 'buy', spaceId: 1, price: 60 });
  var before = s.players[0].cash;
  E.buy(s);
  assert.strictEqual(s.players[0].cash, before - 60);
  assert.strictEqual(s.bank.cash, E.BANK_START - 2 * 1500 + 60 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0 + 0 - 0);
  assert.strictEqual(s.props[1].owner, 0);
  assert.strictEqual(s.pending, null);
});

test('rent is paid to the owner', function () {
  var s = game();
  own(s, 1, 0);           // Ann owns A1
  turnOf(s, 1); at(s, 1, 0);
  E.roll(s, 1);           // Bob lands on A1
  assert.strictEqual(s.pending.type, 'rent');
  assert.strictEqual(s.players[1].cash, 1500 - 2);
  assert.strictEqual(s.players[0].cash, 1500 + 2);
  E.endTurn(s);           // rent pending does not block endTurn
  assert.strictEqual(s.pending, null);
});

test('a full colour group doubles base rent (0 houses)', function () {
  var s = game();
  own(s, 1, 0); own(s, 3, 0);
  assert.strictEqual(E.computeRent(s, 1), 4);
  turnOf(s, 1); at(s, 1, 0);
  E.roll(s, 1);
  assert.strictEqual(s.players[1].cash, 1500 - 4);
  assert.strictEqual(s.players[0].cash, 1500 + 4);
});

test('mortgage pays half the price and blocks rent', function () {
  var s = game();
  own(s, 1, 0);
  var before = s.players[0].cash;
  E.mortgage(s, 1);
  assert.strictEqual(s.players[0].cash, before + 30);
  assert.strictEqual(s.props[1].mortgaged, true);
  turnOf(s, 1); at(s, 1, 0);
  E.roll(s, 1);
  assert.strictEqual(s.pending, null, 'no rent pending on a mortgaged property');
  assert.strictEqual(s.players[1].cash, 1500);
});

test('unmortgage costs the contract amount (30 * 0.6 / 0.5 = 36)', function () {
  var s = game();
  own(s, 1, 0);
  E.mortgage(s, 1);
  var before = s.players[0].cash;
  E.unmortgage(s, 1);
  assert.strictEqual(s.players[0].cash, before - 36);
  assert.strictEqual(s.props[1].mortgaged, false);
});

test('a card moveTo with collectStart pays the salary', function () {
  var s = E.newGame(BOARD, cardsOnly({ type: 'moveTo', space: 0, collectStart: true }),
    { players: [{ name: 'Ann', human: true }, { name: 'Bob', human: false }], seed: 3 });
  at(s, 0, 7);
  var before = s.players[0].cash;
  E.roll(s, 1);                 // 7 -> 8, chance
  assert.strictEqual(s.pending.type, 'card');
  E.drawCard(s);                // moves back to Start, wraps, collects
  assert.strictEqual(s.players[0].pos, 0);
  assert.strictEqual(s.players[0].cash, before + 200);
});

test('a debt covered by mortgaging is paid after mortgage', function () {
  var s = game();
  own(s, 1, 0);           // Ann owns A1 (rent 2)
  own(s, 3, 1);           // Bob owns A2 (mortgage 30)
  s.players[1].cash = 1;
  turnOf(s, 1); at(s, 1, 0);
  E.roll(s, 1);           // Bob lands on A1 with 1 cash
  assert.strictEqual(s.pending.type, 'debt');
  assert.strictEqual(s.over, false);
  E.mortgage(s, 3);       // cash 31
  E.pay(s);
  assert.strictEqual(s.players[1].cash, 29);
  assert.strictEqual(s.players[0].cash, 1500 + 2);
  assert.strictEqual(s.players[1].bankrupt, false);
});

test('a debt that cannot be paid leads to bankruptcy', function () {
  var s = game({ players: PLAYERS3 });
  own(s, 1, 0);
  s.players[1].cash = 1;  // Bob owns nothing, rent 2 is due
  turnOf(s, 1); at(s, 1, 0);
  E.roll(s, 1);
  assert.strictEqual(s.players[1].bankrupt, true);
  assert.strictEqual(s.players[1].cash, 0);
  assert.strictEqual(s.players[0].cash, 1500 + 1, 'creditor gets the 1 remaining');
  assert.strictEqual(s.pending, null);
  E.endTurn(s);           // the bankrupt player's turn is closed
  assert.strictEqual(s.current, 2);
  assert.strictEqual(s.over, false);
});

test('bankruptcy returns properties to the bank', function () {
  var s = game({ players: PLAYERS3 });
  own(s, 3, 1);           // Bob owns A2 (mortgage 30)
  s.players[1].cash = 50;
  turnOf(s, 1); at(s, 1, 3);
  E.roll(s, 1);           // 3 -> 4, Tax 100: liquid 50 + 30 = 80 < 100, so bankrupt
  assert.strictEqual(s.players[1].bankrupt, true);
  assert.strictEqual(s.props[3].owner, null, 'A2 returns to the bank');
  assert.strictEqual(s.props[3].mortgaged, false);
});

test('a player with a full group and no houses can build; rules enforced', function () {
  var s = game();
  own(s, 1, 0); own(s, 3, 0);
  E.buildHouse(s, 1);     // 1 house on A1
  assert.strictEqual(s.props[1].houses, 1);
  assert.strictEqual(E.computeRent(s, 1), 10);
  assert.throws(function () { E.buildHouse(s, 1); }, /evenly/, 'uneven build refused');
  E.buildHouse(s, 3);
  for (var k = 0; k < 3; k++) { E.buildHouse(s, 1); E.buildHouse(s, 3); } // both groups to 4 houses
  assert.strictEqual(s.props[3].houses, 4);
  assert.strictEqual(s.props[1].houses, 4);
  E.buildHouse(s, 1);     // hotel (level 5)
  assert.strictEqual(s.props[1].houses, 5);
  assert.strictEqual(E.computeRent(s, 1), 250);
  assert.strictEqual(s.players[0].cash, 1500 - 50 * 9);
});

test('building refused without the whole group or with a mortgaged group member', function () {
  var s = game();
  own(s, 7, 0);           // only B1 of group B
  assert.throws(function () { E.buildHouse(s, 7); }, /whole colour group/);
  own(s, 9, 0);
  E.mortgage(s, 9);
  assert.throws(function () { E.buildHouse(s, 7); }, /mortgaged/);
});

test('rail rent is 25, 50, 100, 200 by rails owned', function () {
  var s = game();
  own(s, 5, 0);
  assert.strictEqual(E.computeRent(s, 5), 25);
  own(s, 15, 0);
  assert.strictEqual(E.computeRent(s, 5), 50);
});

test('utility rent is 4x, then 10x the last die roll', function () {
  var s = game();
  own(s, 12, 0);
  s.lastRoll = 5;
  assert.strictEqual(E.computeRent(s, 12), 20);
  own(s, 20, 0);
  assert.strictEqual(E.computeRent(s, 12), 50);
});

test('gotojail sends the player to jail; a 6 frees them', function () {
  var s = game();
  at(s, 0, 14);
  E.roll(s, 4);           // 14 -> 18 gotojail
  assert.strictEqual(s.players[0].inJail, true);
  assert.strictEqual(s.players[0].pos, 6);
  finish(s); turnOf(s, 1); at(s, 1, 10); E.roll(s, 1); finish(s); // Bob's turn in between (lands on C1, declined)
  turnOf(s, 0);
  E.roll(s, 6);
  assert.strictEqual(s.players[0].inJail, false);
  assert.strictEqual(s.players[0].pos, 12);
});

test('jail: waits two turns, then pays the fine on the third', function () {
  var s = game();
  s.players[0].inJail = true; s.players[0].pos = 6;
  var before = s.players[0].cash;
  E.roll(s, 2); E.endTurn(s); turnOf(s, 1); at(s, 1, 10); E.roll(s, 1); finish(s);
  turnOf(s, 0);
  E.roll(s, 2); E.endTurn(s); turnOf(s, 1); at(s, 1, 10); E.roll(s, 1); finish(s);
  turnOf(s, 0);
  E.roll(s, 3);           // third turn: fine 50, then move 3 from jail (6 -> 9)
  assert.strictEqual(s.players[0].inJail, false);
  assert.strictEqual(s.players[0].cash, before - 50);
  assert.strictEqual(s.players[0].pos, 9);
});

test('endTurn is refused while a buy is still pending', function () {
  var s = game();
  E.roll(s, 1);
  assert.throws(function () { E.endTurn(s); }, /finish the buy/);
});

test('an illegal roll (value 7, or rolling twice) throws', function () {
  var s = game();
  assert.throws(function () { E.roll(s, 7); }, /1 to 6/);
  E.roll(s, 2);
  assert.throws(function () { E.roll(s, 2); }, /already rolled/);
});

test('state is plain JSON and survives a round trip', function () {
  var s = game();
  E.roll(s, 3);
  var copy = JSON.parse(JSON.stringify(s));
  assert.deepStrictEqual(copy, s);
});

test('same seed gives the same game', function () {
  var BOTS3 = [{ name: 'A', human: false }, { name: 'B', human: false }, { name: 'C', human: false }];
  function run() {
    var s = game({ players: BOTS3, seed: 99 });
    for (var t = 0; t < 60 && !s.over; t++) E.botTurn(s);
    return JSON.stringify(s);
  }
  assert.strictEqual(run(), run());
});

test('seeded game of 500 bot turns: no exceptions, bank and players never negative, money conserved', function () {
  var PLAYERS4 = [
    { name: 'A', human: false }, { name: 'B', human: false },
    { name: 'C', human: false }, { name: 'D', human: false }
  ];
  var total = E.BANK_START;
  var turns = 0, games = 0;
  // Games end when one player is left, so play several seeded games until 500 bot turns are done.
  for (var seed = 2026; turns < 500; seed++) {
    var s = game({ players: PLAYERS4, seed: seed });
    games++;
    for (var t = 0; t < 500 - turns && !s.over; t++) {
      E.botTurn(s);
      turns++;
      assert.ok(s.bank.cash >= 0, 'bank never negative (seed ' + seed + ', turn ' + t + ')');
      s.players.forEach(function (p) {
        assert.ok(p.cash >= 0, p.name + ' cash never negative (seed ' + seed + ', turn ' + t + ')');
      });
      var sum = s.bank.cash;
      s.players.forEach(function (p) { sum += p.cash; });
      assert.strictEqual(sum, total, 'money conserved (seed ' + seed + ', turn ' + t + ')');
    }
  }
  console.log('     (' + turns + ' bot turns over ' + games + ' seeded games)');
  assert.strictEqual(turns, 500);
});

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
