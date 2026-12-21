# Felix Monopoly-style game: shared contract

Everything here is placeholder content. Real property names, prices and card text come later, from Felix and Jimmy. No trademarked names are used.

## Files and owners
| File | Owner (agent) | Notes |
|---|---|---|
| `data/board.js` | data | `window.FELIX_BOARD = {...};` 24 spaces, placeholder names, custom amounts (classic script, works on file://) |
| `data/cards.js` | data | `window.FELIX_CARDS = {...};` chance and chest decks, placeholder text (classic script) |
| `js/engine.js` | engine | pure logic, no DOM. Exposes `window.FelixMonopoly` |
| `tests/engine.test.js` | engine | Node test, no network, run with `node` |
| `index.html`, `css/monopoly.css`, `js/ui.js`, `js/dice3d.js` | ui | the page; dice code copied from `../index.html` |

Nobody edits another owner's file. Agents do not commit; the lead integrates and commits.

## Currency and tone
- Currency is shown as `币` (placeholder). Amounts are integers.
- Chinese labels first, short English in brackets where useful. Plain words, big buttons (48px+), pastel palette matching the existing game (`--plank-a` etc. live in `../css/table.css`).

## Board schema (`data/board.js`, the object assigned to `window.FELIX_BOARD`)
```json
{
  "name": "占位棋盘",
  "version": 1,
  "currency": "币",
  "startMoney": 1500,
  "passStart": 200,
  "jailFine": 50,
  "maxJailTurns": 3,
  "mortgageRate": 0.5,
  "unmortgageRate": 0.6,
  "houseCost": 100,
  "maxHouses": 4,
  "spaces": [
    { "id": 0, "type": "start", "name": "起点", "en": "Start" },
    { "id": 1, "type": "property", "name": "地产 A1", "group": "A", "price": 60, "rent": [2,10,30,90,160,250], "mortgage": 30, "houseCost": 50 },
    { "id": 2, "type": "chest", "name": "宝箱", "en": "Chest" },
    { "id": 3, "type": "tax", "name": "税", "en": "Tax", "amount": 100 },
    { "id": 4, "type": "rail", "name": "车站 1", "price": 200, "mortgage": 100 },
    { "id": 5, "type": "utility", "name": "公用 1", "price": 150, "mortgage": 75 },
    { "id": 6, "type": "chance", "name": "机会", "en": "Chance" },
    { "id": 7, "type": "property", "name": "地产 A2", "group": "A", "price": 60, "rent": [4,20,60,180,320,450], "mortgage": 30, "houseCost": 50 }
  ]
}
```
- Space types: `start`, `property`, `rail`, `utility`, `chance`, `chest`, `tax`, `free` (rest), `jail` (just visiting), `gotojail`.
- `rent` has 6 entries: base, 1-4 houses, hotel. Rail and utility rent rules are in the engine.
- Exactly 24 spaces, ids 0..23, the board goes round clockwise and wraps at 24.
- Colour groups: `A`..`H`, at least 2 properties each. Groups `rail` and `utility` are separate.

## Card schema (`data/cards.js`, the object assigned to `window.FELIX_CARDS`)
```json
{ "chance": [ { "id": "c1", "text": "占位：前进到起点，领取 200 币。", "action": { "type": "moveTo", "space": 0, "collectStart": true } } ],
  "chest":  [ { "id": "k1", "text": "占位：收到 50 币。", "action": { "type": "pay", "amount": -50 } } ] }
```
Action types: `moveTo {space, collectStart?}`, `moveBy {steps}`, `pay {amount}` (negative = receive), `payEach {amount}` (from/to every player), `goToJail`, `getOutOfJail`, `repairs {house, hotel}`.
Decks are shuffled by the engine and are endless (drawn card goes to the bottom).

## Engine API (`window.FelixMonopoly`)
```
newGame(board, cards, { players: [{ name, human: true|false }], seed? }) -> state
roll(state, value)                  // value 1..6, the dice face. Moves, handles landing, returns events[]
buy(state)                          // the current player buys the property they landed on (if pending.type=='buy')
decline(state)                      // skip buying (property goes to auction later; for now it is just skipped)
endTurn(state)                      // next player; doubles are not used (one die)
mortgage(state, spaceId)            // current player mortgages own, unmortgaged property -> cash
unmortgage(state, spaceId)          // pays the unmortgage amount
buildHouse(state, spaceId)          // only if owns the whole group and no mortgage in group
pay(state)                          // pays pending.amount when pending.type=='debt'
drawCard(state)                     // resolves a pending card ('card') and returns its events
bankrupt check: state.players[i].bankrupt
computeRent(state, spaceId)         // used by UI to show the rent before landing
```
`state` is plain JSON-serialisable data. `state.pending` is `null` or one of:
- `{ type: 'buy', spaceId, price }`
- `{ type: 'rent', spaceId, owner, amount }` (paid automatically when landing, so this is for the log)
- `{ type: 'card', deck: 'chance'|'chest', card }`
- `{ type: 'tax', amount }`
- `{ type: 'debt', to, amount }` (player must sell, mortgage, or go bankrupt)

`events` is an array of `{ kind, text, ... }` lines for the log, for example `{ kind: 'move', playerId, from, to }`, `{ kind: 'pass_start', playerId }`, `{ kind: 'rent', ... }`.

## Bot
`engine.botTurn(state)` plays a whole turn for a non-human player with simple rules: buy if cash after purchase >= 150, mortgage only when in debt, build when the group is complete and cash >= 2x house cost. Returns events. The UI calls it with a short delay per move.

## Dice
One die, 1..6, the same as the routine game (artificial dice rolls from 0..6 there; here the 0 is not used). The 3D dice from `../index.html` is copied into `js/dice3d.js` and exposes `window.FelixDice3D.init(el)` and `roll(face) -> Promise`.

## Loading
The page loads `../vendor/three.min.js`, `data/board.js`, `data/cards.js`, `js/engine.js`, `js/dice3d.js`, `js/ui.js` as classic `<script>` tags, so it works from `file://` and from GitHub Pages. No `fetch` of JSON.

## Round 2 decisions (2026-12-21)
- Dice: TWO dice. Roll value = sum 2..12. Doubles = both dice equal. Engine: `roll(state, [a, b])` (array of two 1..6 faces). Three doubles in a row sends the player to jail (classic). Jail release: doubles, or a Get-out card, or after maxJailTurns pay the fine.
- Family rules: `state.rules = { familyRules: bool, freeParking: 'fixed' | 'pot', freeParkingFixed: 75, freeParkingPot: 0 }`. With `freeParking: 'fixed'` landing on Free time (space 20) pays 75 from the bank (placeholder number, Felix chooses). With `'pot'` every fine and tax goes into the pot; landing on space 20 takes the whole pot; the pot then refills from fines and taxes.
- New card actions (engine must handle both): `takeHalfRichest` (the richest player gives half of their cash to the bank) and `giveHalfPoorest` (the bank or the current player gives half of their cash to the poorest player). Both are optional per card and only applied when `state.rules.familyRules` is true; otherwise the card does nothing and says so in the log.
- Cash denominations stay on the tray (100, 50, 20, 10, 5, 1): this is part of the tactile feel.
- Board: 40 spaces. 3D board, toggle in settings: flat table (current) or 3D table with chairs; user can rotate and zoom in 3D.
- Houses and hotels and piece tokens: 3D models (see models3d.js).
