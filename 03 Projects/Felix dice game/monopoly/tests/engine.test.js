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

var EMPTY_CARDS = { chance: [], chest: [] };

function game(opts) {
  opts = opts || {};
  return E.newGame(BOARD, opts.cards || FULL_CARDS, {
    players: opts.players || [{ name: 'Ann', human: true }, { name: 'Bob', human: false }],
    seed: opts.seed === undefined ? 7 : opts.seed,
    rules: opts.rules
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
  assert.strictEqual(s.bank.cash, E.BANK_START - 2 * 1500 + 60);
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

test('gotojail sends the player to jail; doubles free them and move them', function () {
  var s = game();
  at(s, 0, 14);
  E.roll(s, [1, 3]);      // 14 -> 18 gotojail
  assert.strictEqual(s.players[0].inJail, true);
  assert.strictEqual(s.players[0].pos, 6);
  finish(s); turnOf(s, 1); at(s, 1, 10); E.roll(s, 1); finish(s); // Bob's turn in between (lands on C1, declined)
  turnOf(s, 0);
  E.roll(s, [3, 3]);      // doubles: out of jail, 6 -> 12
  assert.strictEqual(s.players[0].inJail, false);
  assert.strictEqual(s.players[0].pos, 12);
  assert.strictEqual(s.hasRolled, true, 'a jail release by doubles gives no extra roll');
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

test('an illegal roll (bad faces, bad total, or rolling twice) throws', function () {
  var s = game();
  assert.throws(function () { E.roll(s, [7, 1]); }, /1 to 6/);
  assert.throws(function () { E.roll(s, [1]); }, /1 to 6/);
  assert.throws(function () { E.roll(s, 13); }, /1 to 12/);
  assert.strictEqual(s.hasRolled, false, 'refused rolls change nothing');
  E.roll(s, [1, 2]);
  assert.throws(function () { E.roll(s, [1, 2]); }, /already rolled/);
});

// ---- two dice, doubles ----
test('two dice: the roll is the sum of the faces', function () {
  var s = game();
  var ev = E.roll(s, [2, 3]);
  assert.strictEqual(s.players[0].pos, 5);
  assert.strictEqual(s.lastRoll, 5);
  assert.strictEqual(s.players[0].doublesCount, 0);
  var roll = ev.filter(function (e) { return e.kind === 'roll'; })[0];
  assert.strictEqual(roll.value, 5);
  assert.deepStrictEqual(roll.dice, [2, 3]);
  assert.strictEqual(roll.doubles, false);
});

test('two dice: rollDice gives two faces 1..6 from the seeded rng, same seed same faces', function () {
  var a = game({ seed: 11 }), b = game({ seed: 11 });
  for (var k = 0; k < 50; k++) {
    var d = E.rollDice(a);
    assert.ok(Array.isArray(d) && d.length === 2, 'two faces');
    d.forEach(function (f) { assert.ok(f >= 1 && f <= 6 && Math.floor(f) === f, 'face 1..6'); });
    assert.deepStrictEqual(d, E.rollDice(b));
  }
});

test('two dice: doubles give one more roll in the same turn', function () {
  var s = game({ cards: EMPTY_CARDS });
  var ev = E.roll(s, [1, 1]);     // 0 -> 2, doubles
  assert.strictEqual(s.players[0].pos, 2);
  assert.strictEqual(s.players[0].doublesCount, 1);
  assert.strictEqual(s.hasRolled, false, 'may roll again');
  assert.ok(ev.some(function (e) { return e.kind === 'roll_again'; }));
  assert.throws(function () { E.endTurn(s); }, /roll first/, 'the turn cannot end before the extra roll');
  E.roll(s, [1, 2]);              // 2 -> 5, not doubles: count resets
  assert.strictEqual(s.players[0].pos, 5);
  assert.strictEqual(s.players[0].doublesCount, 0);
  finish(s);                      // declines the rail (buy pending), ends turn
  assert.strictEqual(s.current, 1);
});

test('two dice: three doubles in a row send the player to jail (no move on the third)', function () {
  var s = game({ cards: EMPTY_CARDS });
  E.roll(s, [1, 1]);              // 0 -> 2
  E.roll(s, [2, 2]);              // 2 -> 6 (Jail, just visiting)
  var ev = E.roll(s, [3, 3]);     // third double: straight to jail
  assert.strictEqual(s.players[0].inJail, true);
  assert.strictEqual(s.players[0].pos, 6, 'jail square, not 6 + 6');
  assert.strictEqual(s.players[0].doublesCount, 0, 'reset after jail');
  assert.strictEqual(s.hasRolled, true, 'jail ends the turn');
  assert.ok(ev.some(function (e) { return e.kind === 'triple_doubles'; }));
  finish(s);
  assert.strictEqual(s.current, 1);
});

test('two dice: doubles release from jail and move, without an extra roll', function () {
  var s = game({ cards: EMPTY_CARDS });
  s.players[0].inJail = true; s.players[0].pos = 6;
  E.roll(s, [2, 2]);
  assert.strictEqual(s.players[0].inJail, false);
  assert.strictEqual(s.players[0].pos, 10);
  assert.strictEqual(s.hasRolled, true);
});

test('two dice: a non-double in jail still waits', function () {
  var s = game({ cards: EMPTY_CARDS });
  s.players[0].inJail = true; s.players[0].pos = 6;
  E.roll(s, [1, 2]);
  assert.strictEqual(s.players[0].inJail, true);
  assert.strictEqual(s.players[0].pos, 6);
});

// ---- family rules: Free time and pot ----
test('family rules off: Free time pays nothing and the pot stays at 0', function () {
  var s = game({ cards: EMPTY_CARDS });
  assert.strictEqual(s.rules.familyRules, false);
  at(s, 0, 7);
  var before = s.players[0].cash;
  E.roll(s, 3);                   // 7 -> 10 Free
  assert.strictEqual(s.players[0].cash, before);
  E.endTurn(s);
  turnOf(s, 0); at(s, 0, 1);
  E.roll(s, 3);                   // 1 -> 4 Tax 100, paid on landing
  assert.strictEqual(s.rules.freeParkingPot, 0, 'no pot without family rules');
});

test('family rules, fixed: landing on Free time takes 75 from the bank', function () {
  var s = game({ cards: EMPTY_CARDS, rules: { familyRules: true, freeParking: 'fixed', freeParkingFixed: 75 } });
  at(s, 0, 7);
  var before = s.players[0].cash, bank = s.bank.cash;
  var ev = E.roll(s, 3);          // 7 -> 10 Free
  assert.strictEqual(s.players[0].cash, before + 75);
  assert.strictEqual(s.bank.cash, bank - 75);
  assert.ok(ev.some(function (e) { return e.kind === 'free_parking' && e.amount === 75; }));
});

test('family rules, fixed: default amount is 75', function () {
  var s = game({ cards: EMPTY_CARDS, rules: { familyRules: true } });
  assert.strictEqual(s.rules.freeParking, 'fixed');
  assert.strictEqual(s.rules.freeParkingFixed, 75);
});

test('family rules, pot: tax fills the pot; Free time takes the whole pot and resets it', function () {
  var s = game({ cards: EMPTY_CARDS, rules: { familyRules: true, freeParking: 'pot' } });
  at(s, 0, 1);
  E.roll(s, 3);                   // 1 -> 4 Tax 100, paid on landing
  assert.strictEqual(s.pending, null);
  assert.strictEqual(s.rules.freeParkingPot, 100);
  E.endTurn(s);
  turnOf(s, 1); at(s, 1, 7);
  var bob = s.players[1].cash;
  var ev = E.roll(s, 3);          // 7 -> 10 Free
  assert.strictEqual(s.players[1].cash, bob + 100);
  assert.strictEqual(s.rules.freeParkingPot, 0);
  assert.ok(ev.some(function (e) { return e.kind === 'free_parking' && e.amount === 100; }));
});

test('family rules, pot: a jail fine goes into the pot', function () {
  var s = game({ cards: EMPTY_CARDS, rules: { familyRules: true, freeParking: 'pot' } });
  s.players[0].inJail = true; s.players[0].pos = 6; s.players[0].jailTurns = 2;
  E.roll(s, [1, 2]);              // third turn: fine 50, then move 3
  assert.strictEqual(s.players[0].inJail, false);
  assert.strictEqual(s.rules.freeParkingPot, 50);
});

// ---- family rules: the two new card actions ----
function cardGame(action, familyRules) {
  return E.newGame(BOARD, cardsOnly(action), {
    players: PLAYERS3, seed: 5,
    rules: familyRules === undefined ? undefined : { familyRules: familyRules, halfRichest: true, halfPoorest: true }
  });
}
// Ann (player 0) lands on Chance and draws the one test card.
function drawTestCard(s) {
  at(s, 0, 7);
  E.roll(s, 1);                   // 7 -> 8 Chance
  return E.drawCard(s);
}

test('takeHalfRichest, rules on: the richest pays half their cash to the bank', function () {
  var s = cardGame({ type: 'takeHalfRichest' }, true);
  s.players[1].cash = 3000;       // Bob is the richest
  var bank = s.bank.cash;
  drawTestCard(s);
  assert.strictEqual(s.players[1].cash, 1500);
  assert.strictEqual(s.players[0].cash, 1500, 'the current player is not charged');
  assert.strictEqual(s.bank.cash, bank + 1500);
});

test('takeHalfRichest, rules on: nothing happens when the current player is the richest', function () {
  var s = cardGame({ type: 'takeHalfRichest' }, true);
  s.players[0].cash = 5000;
  var ev = drawTestCard(s);
  assert.strictEqual(s.players[0].cash, 5000);
  assert.strictEqual(s.players[1].cash, 1500);
  assert.ok(ev.some(function (e) { return e.kind === 'family_card' && /最富/.test(e.text); }));
});

test('takeHalfRichest, rules on: bankrupt players are skipped', function () {
  var s = cardGame({ type: 'takeHalfRichest' }, true);
  s.players[1].bankrupt = true; s.players[1].cash = 9000;
  s.players[2].cash = 3000;       // Cy is the richest left
  drawTestCard(s);
  assert.strictEqual(s.players[2].cash, 1500);
  assert.strictEqual(s.players[1].cash, 9000, 'bankrupt player untouched');
});

test('takeHalfRichest, rules off: does nothing and says the family rule is off', function () {
  var s = cardGame({ type: 'takeHalfRichest' }, false);
  s.players[1].cash = 3000;
  var ev = drawTestCard(s);
  assert.strictEqual(s.players[1].cash, 3000);
  assert.ok(ev.some(function (e) { return e.kind === 'family_card' && /家庭规则关着/.test(e.text); }));
});

test('giveHalfPoorest, rules on: the current player gives half their cash to the poorest', function () {
  var s = cardGame({ type: 'giveHalfPoorest' }, true);
  s.players[0].cash = 1000; s.players[1].cash = 1500; s.players[2].cash = 400;
  drawTestCard(s);
  assert.strictEqual(s.players[0].cash, 500);
  assert.strictEqual(s.players[2].cash, 900);
  assert.strictEqual(s.players[1].cash, 1500);
});

test('giveHalfPoorest, rules on: nothing happens when nobody is poorer', function () {
  var s = cardGame({ type: 'giveHalfPoorest' }, true);
  s.players[0].cash = 300; s.players[1].cash = 1500; s.players[2].cash = 400;
  var ev = drawTestCard(s);
  assert.strictEqual(s.players[0].cash, 300);
  assert.strictEqual(s.players[2].cash, 400);
  assert.ok(ev.some(function (e) { return e.kind === 'family_card' && /不生效/.test(e.text); }));
});

test('giveHalfPoorest, rules on: bankrupt players are skipped', function () {
  var s = cardGame({ type: 'giveHalfPoorest' }, true);
  s.players[0].cash = 1000; s.players[1].cash = 1500; s.players[2].cash = 0; s.players[2].bankrupt = true;
  drawTestCard(s);
  assert.strictEqual(s.players[0].cash, 1000, 'no poorer live player, so nothing');
});

test('giveHalfPoorest, rules off: does nothing and says the family rule is off', function () {
  var s = cardGame({ type: 'giveHalfPoorest' }, false);
  s.players[0].cash = 1000; s.players[2].cash = 400;
  var ev = drawTestCard(s);
  assert.strictEqual(s.players[0].cash, 1000);
  assert.strictEqual(s.players[2].cash, 400);
  assert.ok(ev.some(function (e) { return e.kind === 'family_card' && /家庭规则关着/.test(e.text); }));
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
