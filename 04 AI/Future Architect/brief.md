# Future Architect — brief (AI working notes)

Updated 2026-11-29.

## Where it stands

- **Status:** MVP 0.2 plus offshoots (1,200) and the architecture database log (`fa_notes`, 8 backfilled notes). Earlier: MVP 0.1, planning framework. Page at `03 Projects/Future Architect/index.html`, linked from the home page Nursery list.
- **Track:** B (studio design), confirmed.
- **Table:** a web page the AI runs (card view), per convo v0.1 Q3.
- **Tone:** serious and reflective. V2 choose-your-adventure can be more fantastical.
- **Research:** 101 notes in `03 Projects/Future Architect/01 Research Library/round 1 research/`; round 2 (RSI world) in `01 Research Library/round 2 rsi world/`.
- **Wrenches:** draft 1 (ten) in `wrenches.md`; the page embeds the same ten.
- **Open:** round 2 in `convo/convo v0.2.md`. Stage split (Q5) not settled. Only one scenario card per stage so far.

## What the MVP does

- Stage picker (S0 to S3), role picker (ten roles), one scenario card per stage, a wrench draw (random or pick), a blind-spot log saved on the device and copyable for the convo.
- Plain HTML, CSS and JS. No build step, no database, no server. Storage is wrapped in try/catch.

## Test status

- Smoke test (headless Chromium, 390, 1024 and 1280 wide): zero JavaScript errors, no horizontal scroll, stage, draw and save controls work.

## Decisions to keep

- Words first. Numbers only where a scenario needs them.
- Fictional, generic cases. No real client, firm or site in the repo.
- The blind-spot log is per-viewer (localStorage). It is copied into the convo to keep it. Not a shared database.

## Round 4 (2026-11-29)

- Offshoots: `03 Projects/Future Architect/offshoots/`, 12 files, 50 architect and 5 per other role per scenario.
- Database: `fa_notes` in the architecture project, owner-only, RLS on. Test: owner sees rows, signed-in non-owner sees none (rolled back).
- Backfill: 8 notes from convo v0.2, v0.3 and Jimmy's round-3 notes, context marked reconstructed.
- Page: email and password sign-in with the publishable key; save captures a click trail and a state snapshot.
- Open: owner sign-in on the live page not yet confirmed (password not in repo); architect offshoots not yet reviewed by an architect.

## Timeline and paths (2026-12-12)

- Look-back (1926, 1976, 2006) and look-forward (10 and 20 years, branched by RSI speed), with added and augmented exploration paths: `timeline_and_paths.md` in this folder. Tags [S], [H], [A] apply. Nothing in the framework has changed yet.

## Framework (merged from Future Work Simulator, 2026-11-30)

- Framework lives in `03 Projects/Future Architect/00 Project Framework/`, with the six components in `01`–`07`. Visual map: `framework.html`.
- Three evidence tags on every claim: [S] sourced, [H] hypothesis (Jimmy), [A] AI speculation.
- No predictions until the library can support them. Architect offshoots remain [A] seeds.
- Option C was read from Jimmy's note (research underneath, visual map on top). To confirm in convo v0.5.
- Open: convo v0.5, round-5 questions Q1 to Q6.

## Convo v0.5 answers applied (2026-12-01)

- Q1 architecture first. Q2 any public, dated, named source is [S]. Q3 both modes as a pair. Q4 journal written once, not closed. Q5 offshoots imported as [A] seed material. Q6 structure map until the library has content.

## Choose your adventure rewritten (2026-12-02)

- `adventure/paths.js`: 45 pages in four stages, method from Felix Gear Wars Book 4. `adventure/check.js` passes with no failures; 6 endings per stage.
- Page tested at three widths: no errors, no sideways scroll; all four stages play to an ending; back one step works.
- Not tested: a gated button by hand at low stats (the checker covers the gate logic).

## Architectural predictions (2026-12-02)

- Thirteen predictions in `04 Future Worlds/architectural predictions.md`, all [A] except F3 [H]. No prior prediction document existed; these are built from the scenarios, wrenches and research notes.

## V2 (2026-12-12)

- `schematic.md` is now V2 (draft for Jimmy's review). The whole project as first built is kept in `03 Projects/Future Architect/V1/`, linked from the game page's Settings (⚙️) drawer.
- Convo v0.6 answered: 2, 5 and 10-year horizons; upstream value as a Table role (Claude's choice); sign-off as a full scenario (`06 Scenario Laboratory/sign-off scenario.md`); diagramming as a separate tool; personal remarks kept out.
- Not yet built into the page: W31 to W40, the verifier and upstream roles, the speed branch, the sign-off scenario card. See `todo.md`.

## Round 3 developments and architect scenarios (2026-12-19)

- Research: `03 Projects/Future Architect/01 Research Library/round 3 developments (2026-12)/` (index plus eight source entries, tagged [S], [H], [A]).
- Scenarios: `03 Projects/Future Architect/06 Scenario Laboratory/architect scenarios (2026-12).md` (eight, architect's seat, steady and fast branches).
- Linked from `schematic.md` section 5. Not yet on the game page.
- Main open items: confirm EU Omnibus adoption; check the Mississippi rule text; read a sample E&O renewal endorsement; confirm the Sakana RSI Lab date.

## Round 4 robotics and biology (2026-12-21)

- Research: `03 Projects/Future Architect/01 Research Library/round 4 robotics and biology (2026-12)/` (index plus five entries; the badminton results are 2025 and early-2026 preprints).
- Scenario bank: B1 to B5 appended to `06 Scenario Laboratory/architect scenarios (2026-12).md` (Part 2).
- Open: no 2026 badminton news item confirmed; no dated field result for self-healing concrete; no construction-site dexterity pilot found.

## Round 5 robots and jobs (2026-12-21)

- Research: `03 Projects/Future Architect/01 Research Library/round 5 robots and jobs (2026-12)/` (index plus three entries). Company claims marked; no independent measurement found.
- Scenario bank: C1 to C3 appended as Part 3 of `06 Scenario Laboratory/architect scenarios (2026-12).md`.
- Open: productivity series (BLS or Census) for robotised trades; adoption data for hazardous-site robots.

## Workflow mind map (2027-01-02)

- `03 Projects/Future Architect/workflow-map.html`: four workflows (feasibility, full design, repeat wave, renovation) against five AI levels, all [A]. Data in `workflow-map-data.js`; `AI workflows.xmind` is a copy.
- Open: Jimmy to correct the levels; confirm "C2" and "50% DD". Lessons in `lessons.md`.

- `workflow-flow.html` (2027-01-02): stages, required steps, AI forks, loops; editable, `.xmind` in and out. Full design and feasibility only; repeat wave and renovation are still mind map only. Steps are a draft for Jimmy to correct.
- Tracks v3 (2027-01-02): multifamily and entitlement, private residential, commercial TI, data center stub. Open: check steps against a real city; where the covenant step falls.
- v4 (2027-01-02): core and shell track. Jimmy has worked on all these types; their corrections outrank the drafted steps. Wants each type easy to zoom into with the others out of the way.
- Code map (2027-01-02): `codes/`. Open: the occupancy and type names are from AI memory and need Jimmy's check (pre-1994 groups most of all); no free links found for CBC 1989, 1992, 1995, 1998, 2001 (Jimmy has most); dgs.ca.gov is blocked from the container. Jimmy may want this as its own project.

**Code map evidence (2027-01-02):** boxes for 1992 and 2007–2025 show their archive.org page on hover or tap; 1989, 1995, 1998, 2001 are placeholders. One page per edition in `codes/editions/`. Rebuild steps in `code_evidence/`.
