# Plan for 2.1.0

Written for the suggested answers in `review.html`. It is adjusted once the owner's answers are in.

## Rules
1. **Same saved work.** Only add fields. V0.12 and V1.7.0 must still open every project (`smoke_v012.js`, `smoke_v170.js`).
2. **Every `@1.7.0` scenario still works,** unless the owner drops it. No test is deleted to make a step pass; a test that only knew the old buttons is moved to the new ones, and that is said.
3. **No build step,** and it opens from a file (if question 2 is answered as suggested).
4. **Sizes:** a file up to 400 lines, a function up to 60, a line up to 140. `tools/check_architecture.js` fails on a larger one, on a layer calling upward, and on a command without help words. Exceptions are listed in the script with a reason (`detail.js` comes from Quick Detail).
5. **As quick as now or quicker:** time to paint 123 prints and 70 sheets, and time for a line of 40 points at 2x, measured against `v1.7.0/` on the same machine.

## Steps

| # | Step | Done when |
|---|---|---|
| 0 | **Safety.** Save a project as one file, and read it back | A round trip is exact, pictures included |
| 1 | **Foundation.** `next/` starts as a copy. Folders, the command list, the document with one `change()`, the sheet codec, the checker. The contracts are written here | Tests pass; nothing looks different |
| 2 | **Take `app.js` apart,** one area at a time: saving and syncing, camera and painting, touch and tools, panels | `app.js` is gone; `start.js` only joins the parts |
| | **Owner looks:** same behaviour, new inside | |
| 3 | **Features** move to the one feature shape: prints, pictures, lenses, cuts, stacks, animation, tests | Each feature's scenarios pass |
| 4 | **New screen:** rail, one context bar, icons, phone | The layout checks pass at phone, iPad and PC |
| 5 | **New features** picked in the review | Their `@2.1.0` scenarios pass |
| | **Owner looks:** the whole thing at `next/` | |
| 6 | **Switch.** `next/` becomes the main page as 2.1.0. Schematic, brief, lessons, version log | The owner says yes first |

## Agents
Started only after the owner's review.

| Who | Does | May touch |
|---|---|---|
| Lead (this session) | Steps 0, 1 and 6; the contracts; joins and reads everything | All |
| A | Saving, syncing, files, backup | `data/` |
| B | Board, painting, 3-D, picture sizes | `board/` |
| C | Tools, CAD, then the new drawing tools | `tools/`, `core/cad*` |
| D | Panels, bars, icons, help, keys, phone | `ui/`, `css/` |
| Checker | Runs both versions side by side against the scenarios. Reports, does not fix | Nothing |

One worktree each. The document in `state/` and its contract belong to the lead: an agent that needs a change there asks. Steps 1 and 2 overlap in `app.js`, so the lead removes one area at a time and hands it over; agents do not edit `app.js` together.

## Risks

| Risk | Guard |
|---|---|
| Harm to saved work | Step 0 first; unknown fields kept; tests with all three versions on one project |
| "Same as before" is not | The archive runs beside the new page; screenshots compared |
| Long rewrite, nothing to see | It is usable at `next/` after step 2 |
| Slower on the iPad | Headless timing cannot prove it: the owner tries a heavy project at each look |

## Not in 2.1.0 unless picked
See the unticked features in `review.html`. Changing the database is not needed for the suggested set.
