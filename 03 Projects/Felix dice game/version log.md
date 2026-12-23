# Felix dice game: version log

| Version | Build | Tint | What changed |
|---|---|---|---|
| 0.2.2 | 2026-12-15 | table tint #e5cb9f | Arrows draw in 20 frames of 0.125 s, then the arrowhead; dice tosses and bounces down with a wooden knock on each landing; sound on/off in ⚙️ (on by default). |
| 0.2.1 | 2026-12-15 | table tint one step warmer (#e4c89b) | 4 is play and 5 is piano (highlights and boxes follow); 0 follows its arrow to 15; arrowhead appears when the line reaches it. |
| 0.2.0 | 2026-12-15 | table tint #e3c496 | Arrows follow the drawn routes from tail to arrowhead; dice starts in the middle; Chinese text; version section in settings. |
| 0.1.0 | 2026-12-12 | (first build) | Board, artificial and real dice, activity sheet, log on this device. |

## 0.3.0 (2026-12-19)
- Build: monopoly/ folder added (placeholder Monopoly-style game for Felix). Board of 24 spaces, 3 colour groups, rails, utilities, chance, chest, tax, jail. Engine tested (22 tests). Page loads with the real engine and data; a short play-through shows no errors.
- Routine game: a 游戏 section in settings links to the Monopoly page.
- Tint: unchanged. Version set on the script and stylesheet links.
- Not checked: a real iPad or phone, the mortgage and bankruptcy screens in play, the real Monopoly-style property names (placeholders only).

## 0.4.1 (2026-12-23)
- Monopoly dice: both dice now tumble on the flat board (the page showed only the first die but moved the piece by the sum, which looked like doubling). Odd totals now show: both faces are on screen, and the hint gives the sum.
- Bot turns on the flat board show each roll with its two real faces (they showed the total before).
- Houses and hotels: headless render of all eight colour-group houses and hotels, plus 1 to 4 houses and a hotel on one property: `monopoly/review/houses_and_hotels.png` (source `monopoly/review/houses_sheet.html`).
- Tint: table background one step warmer (#e5c99b). Shared by the routine game and the Monopoly page.
- Tests: 41 engine tests pass. Headless check: two dice tumble, sums match the hint, bots play turns, no page errors.
- Not checked: a real iPad, the sound of the two dice together.

## 0.4.0 (2026-12-21)
- Monopoly fixes from the full-game test: a tax is paid on landing when the player can pay (no stuck turn after doubles); rolling is no longer blocked by a rent or tax that is already settled; 认输（破产） now marks the player out (it no longer tries to pay); the two family cards each follow their own switch in family rules; the switches reach the engine; the ⚙️ button sits above the error panel.
- Cash tray tooltip now reads "100 币 × 15（一共 1500 币）".
- Tests: 41 engine tests pass. Headless check at phone, tablet and laptop sizes: no errors, no horizontal scroll.
- Tint: table background one step warmer (#e6cca0). Shared by the routine game and the Monopoly page.
- Not done yet: the round cap (keep playing) is not in the engine; houses are hard to see on the 3-D table; bankrupt pieces stay on the 3-D table; bots use simple rules when doubles leave steps open.
