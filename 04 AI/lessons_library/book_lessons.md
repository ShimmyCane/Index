# Lessons book: source lessons

This is the source the lessons book is built from. Edit here, then run `node "04 AI/lessons_library/build.js"`. The book in `02 Refs/lessons_volume.html` and the index files in `04 AI/lessons_index/` are generated; do not edit them.

Each lesson is a block: a heading with the id and title, then key lines (chapter, status, date, tags, source, and optionally note, example, graphic), a blank line, then the lesson text. Chapters are defined in `build.js`. Status is current, superseded or archived. A graphic is an SVG file in `graphics/`, used only where it helps the reader (see the README).

### F1 Keep frequent actions in fixed spots
chapter: fam
status: current
tags: kids, layout, ipad
source: Primes 01

A steady place for common actions gives a child a map they can rely on. The escape option stays in the same corner.

### F2 Undo is a core mechanic
chapter: fam
status: current
tags: kids, undo, games
source: Felix Checkers, Row Boat

A prominent Undo built on full state snapshots lets a child experiment with no penalty.

### F3 Explain in plain words, with the real numbers
chapter: fam
status: current
tags: kids, explain, charts
source: Coins, Primes 01

A “how to read this” note with worked arithmetic beats a clever chart or a terse label.

### F4 Show the whole solution space
chapter: fam
status: current
tags: kids, charts
source: Coins

Pick two axes and solve the rest, so every solution shows as a point.

### F5 Animate to explain change, then leave the result up
chapter: fam
status: current
tags: kids, animation
source: Coins, Primes 01, Row Boat

Sorting or growing makes the rule visible. The result stays on screen after the animation.

### F6 Fewer, distinct options; cut what was dropped
chapter: fam
status: current
tags: kids, scope
source: Coins, Allowances

When choices are pruned, cut them literally and do not bring them back.

### F7 Do not spoil the answer in the prompt
chapter: fam
status: current
tags: kids, learning
source: Primes 01

Keep prompts neutral until the child has done the reasoning.

### F8 Show the answer after a game, with a clear Try again
chapter: fam
status: current
tags: kids, games
source: Row Boat, Felix Checkers

The answer stays visible when the game ends.

### F9 Short labels; pair an emoji with a short tag
chapter: fam
status: current
tags: kids, labels
source: Row Boat

Long names clutter small chips.

### F10 Balance special pieces symmetrically
chapter: fam
status: current
tags: games, balance
source: Felix Checkers

When one side gets a special piece, give the other side a matching piece in a rotated position.

### F11 Reuse the Family Habits look for family apps
chapter: fam
status: current
tags: family, style
source: Preferences §5

Quicksand, Orbitron and Patrick Hand; ink, paper and sun palette; offset shadows; polka dots.

### F12 Light pastels, bold 2.5 to 3.5 px borders, tactile depth
chapter: fam
status: current
tags: kids, style
source: Preferences §1

Avoid harsh black and white. Make it graphic and cute, with a simple shadow under each button.

### F13 Tabs that replace each other
chapter: fam
status: superseded
tags: kids, panels
source: Coins
note: Replaced by P20: panels toggle, they do not replace each other.

Use stacked, multi-open panels with +/− instead.

### G1 Keep the rules free of the DOM
chapter: game
status: current
date: 2026-11
tags: games, testing, balance
source: Felix Gear Wars

A Node bot can then play every level and a matrix can test every counter. Balance problems show in minutes.

### G2 Space test units out
chapter: game
status: current
date: 2026-11
tags: games, balance
source: Felix Gear Wars

Splash damage on a clump makes every unit look broken.

### G3 Make the ending impossible where it must be
chapter: game
status: current
date: 2026-11
tags: games, design
source: Felix Gear Wars

A mode that must not end needs an unbreakable target and no win state.

### G4 Draw bigger than the logic
chapter: game
status: current
date: 2026-11
tags: games, art
source: Felix Gear Wars

A battlefield of small figures and lots of sky reads as empty. Scale the art, not the rules.

### G5 Log every swallowed error to the opt-in panel
chapter: game
status: current
date: 2026-11
tags: games, errors
source: Felix Gear Wars

Include sound. Then call every effect in a test.

### G6 A test cheat and a balance test that runs without playing
chapter: game
status: current
date: 2026-11-16
tags: games, testing
source: Preferences §8

Give the owner a +25 coins test cheat in ⚙️ and a balance run that plays no moves by hand.

### G7 “Full game” means the whole first version
chapter: game
status: current
date: 2026-11-16
tags: games, scope
source: Preferences §8

Everything asked in the first build, graphics first, not a first slice.

### G8 Counters are the point
chapter: game
status: current
date: 2026-11
tags: games, design
source: Felix Gear Wars

Ranged units are strong when stacked; assassins and fighters counter them.

### G9 Enemies have a plan
chapter: game
status: current
date: 2026-11-18
tags: games, ai
source: Preferences §9

Attack runs and breaks, not endless circling.

### G10 Sprites are drawn at their own size
chapter: game
status: current
date: 2026-11-18
tags: games, art, sprites
source: Preferences §9

Do not stretch a small sprite up. Draw the detail in crisp steps.

### G11 The clock is the real clock
chapter: game
status: current
date: 2026-11
tags: games, design
source: Paper Airplanes x A-10

Each mission starts at its own time of day. A “still or fast” setting was removed, because nothing should be static.

### G12 Tint by caching a copy per light level
chapter: game
status: current
date: 2026-11-25
tags: games, rendering
source: Paper Airplanes x A-10

Multiply each sprite by the light and keep one copy per quantised level.

### G13 Fade a field edge, never draw a line
chapter: game
status: current
date: 2026-11-25
tags: games, rendering
source: Paper Airplanes x A-10

Fade the field out over its last few hundred metres so the edge does not show.

### G14 A soft mode changes how a true thing is told, never the thing
chapter: game
status: current
date: 2026-11-25
tags: learning, honesty
source: Cheetah Simulator

Keep a panel that always shows the real facts.

### G15 Model the simulation alone, then add damping
chapter: game
status: current
date: 2026-11-03
tags: simulation
source: Growth

A boom-and-bust model collapses to zero without reserves, refuges or other food. Tune it before writing the story.

### G16 Adaptive for a child
chapter: game
status: current
date: 2026-11-16
tags: games, kids
source: Preferences §8

Reading level rises with the level; stars adapt; lives grow as foes get harder.

### D1 Ask for the target look before building
chapter: model
status: current
date: 2026-11-03
tags: 3d, realism
source: Preferences §6; Paper Again

Realism means physical, not cartoon. Ask in a short round of questions first; the target is the fix, not more detail.

### D2 Show the limits with the result
chapter: model
status: current
date: 2026-11-03
tags: 3d, honesty
source: Preferences §6; Growth

Say what a result is not, next to the result.

### D3 Plan and elevations first, in 2-D
chapter: model
status: current
date: 2026-11-02
tags: 3d, plan
source: Make 3D living room

Generate them from the model data so the drawings and the 3-D scene cannot drift.

### D4 Largest objects first; check against the plan after each tier
chapter: model
status: current
date: 2026-11-02
tags: 3d, plan
source: Make 3D living room

Room shell, openings, big furniture, then small items. Check alignment after each tier.

### D5 Check scale against real sizes before building
chapter: model
status: current
date: 2026-11-18
tags: 3d, scale
source: Make-3D x Construct

A wrong scale makes every object read wrong.

### D6 Mirror-check the first render
chapter: model
status: current
date: 2026-11-02
tags: 3d
source: Make 3D

With Z up, seen from the front, +x points left. Mirror once at the end if the first render is reversed.

### D7 Rotation about one axis means one facing
chapter: model
status: current
date: 2026-11-02
tags: 3d
source: Make 3D

A piece can only face along that axis, so lay the room out to suit.

### D8 Show several views, and two times if it moves
chapter: model
status: current
date: 2026-11-02
tags: 3d, review
source: Make 3D

Front, behind, side, inside. Each view catches something the others hide.

### D9 Test a rig by sampling every vertex over the loop
chapter: model
status: current
date: 2026-11-02
tags: 3d, animation, testing
source: Make 3D hawk and robot

Check ground clearance, reach and fold across the whole loop, not one frame.

### D10 Loops close, and the first frame is the rest pose
chapter: model
status: current
date: 2026-11-02
tags: animation
source: Make 3D robot

Make every motion a whole number of repeats and test that the loop has no jump.

### D11 Fix the container before the contents
chapter: model
status: current
date: 2026-11-02
tags: 3d, design
source: Coastal Habitat Aquarium

Define the shape once as a function and derive walls, rock and bounds from it.

### D12 Sweep a profile along the path for curves
chapter: model
status: current
date: 2026-11-03
tags: 3d, moulding
source: Preferences §7; Cornice

Stepped slices look wrong on a moulding.

### D13 Walls meet the floor and the ceiling line
chapter: model
status: current
date: 2026-11-03
tags: 3d, architecture
source: Preferences §7

Nothing floats under a cornice. If it looks off, check for a gap first.

### D14 Rotate the view to see the layout
chapter: model
status: current
date: 2026-11-03
tags: 3d, review
source: Preferences §7

The default camera can hide it.

### D15 See-through surfaces must not block taps
chapter: model
status: current
date: 2026-11-02
tags: 3d, touch
source: Grand Ocean Aquarium

Make glass and water ignore picks (opacity under 0.4), so the object behind can be selected.

### D16 Budget the parts before the detail
chapter: model
status: current
date: 2026-11-02
tags: 3d, budget
source: Grand Ocean Aquarium

Count parts per item, then choose detail per increment so the totals land near the targets.

### D17 Seed random layout by key
chapter: model
status: current
date: 2026-11-02
tags: 3d, reproducible
source: Grand Ocean Aquarium

Earlier increments stay identical when later ones add objects.

### D18 Hash the old increments before changing a generator
chapter: model
status: current
date: 2026-11-02
tags: 3d, versions
source: Make 3D V05 to V07

Compare after, to prove the old versions did not change.

### D19 Bake the frames once
chapter: model
status: current
date: 2026-11-03
tags: 3d, performance
source: Paper Again

A 40-second replay cannot load on a page. A script-tag cache works from file://.

### D20 Physics needs plastic bends and self-contact
chapter: model
status: current
date: 2026-11-03
tags: 3d, physics
source: Paper Again

Self-contact alone let a ball spread flat within a second.

### D21 Count pieces by faces, not loose particles
chapter: model
status: current
date: 2026-11-03
tags: 3d, physics
source: Paper Again

Otherwise every cut looks like many pieces.

### D22 Closed skeleton meshes for anything that bends
chapter: model
status: current
date: 2026-11-02
tags: 3d, mesh
source: Make 3D hawk

Build a smooth, capped, watertight tube. Prove closure: every edge in exactly two triangles, positive volume.

### D23 Stack extruded boxes for bends
chapter: model
status: superseded
date: 2026-11-02
tags: 3d, mesh
source: Make 3D hawk
note: Replaced by D22: closed skeleton meshes.

Boxes look stepped on anything that bends.

### D24 Extruding a plan is still a box
chapter: model
status: current
date: 2026-11-02
tags: 3d, design
source: Make 3D V05 to V07

Add vertical variation: a lean, several floor levels, bridges and tunnels.

### D25 Test a group’s spread, not only its centre path
chapter: model
status: current
date: 2026-11-02
tags: 3d, testing
source: Coastal Habitat Aquarium

A school passed the centre check, but its members crossed an obstacle.

### D26 Three.js r128 vendored for one world
chapter: model
status: archived
tags: 3d, vendor
source: Athena’s world V2
note: Tied to one Three.js version in one project. Check the current version before reuse; the outline idea still holds.

Vendor the file when the CDN may be blocked. Cartoon look with MeshToonMaterial and a back-face outline shell.

### L1 Keep content separate from the engine
chapter: learn
status: current
tags: content, architecture
source: Test Bank; Moment; Row Boat

Questions and scenarios live in JSON beside a generic engine, so new content needs no new code.

### L2 Content QA is its own discipline
chapter: learn
status: current
tags: content, qa
source: Test Bank; Reader Level Test

Validate JSON, unique IDs, answer keys and sources. A polished app can hold weak content.

### L3 Every answer key traces to its passage
chapter: learn
status: current
tags: content
source: Reader Level Test

The reasoning behind each key should be written down with it.

### L4 Short, separate passages for early readers
chapter: learn
status: current
tags: content, kids
source: Reader Level Test

Several short passages beat one long one with many questions.

### L5 Keep questions apart from the knowledge map
chapter: learn
status: current
tags: content, ids
source: Test Bank

Link them by stable IDs in both directions. Topic names change; IDs should not.

### L6 Pick the chart for the question
chapter: learn
status: current
tags: charts
source: Family Accounting

A pie answers “what made up the year?”; bars or lines answer “how did it change?”

### L7 Say what a total counts and what it leaves out
chapter: learn
status: current
tags: charts, data
source: Family Accounting

State sign and coverage, and show partial data as partial.

### L8 Answer pages beat inline answers for decision rounds
chapter: learn
status: current
date: 2026-12-01
tags: process, convo
source: Future Architect round 5

Turn a round into a page with suggested options (recommended one marked), an “Other, in my own words” choice and saved answers. Copy them into the convo file.

### L9 Feedback is marked done, not deleted
chapter: learn
status: current
tags: feedback, data
source: What to Cook

Keep the rows and set them done. Delete only on written confirmation.

### L10 Feedback notes belong on the item
chapter: learn
status: current
date: 2026-11-04
tags: feedback
source: Expansion Wars; Fishes; Felix Maze

Save the map, level or screen, the page and the time with each note.

### L11 Save the source of a finished decision at import time
chapter: learn
status: current
tags: data
source: Family Accounting

Store the statement or observation when it arrives, rather than rebuilding it later.

### L12 Enumerate a small search space once, then sample
chapter: learn
status: archived
tags: generation, puzzles
source: Chinese Character Sudoku
note: Specific to one puzzle. Keep the idea, not the code.

Random search kept finding the same dozen boards.

### L13 Validate generated output against what is drawn
chapter: learn
status: current
tags: generation, testing
source: Felix Maze; Athena's world V3

Reject or regrow failures automatically, and measure the failure rate over hundreds of seeds. For a puzzle set in words, solve it with separate code that reads the sentences the player sees.

### L14 Calibrate levels from samples, anchored to a named reference
chapter: learn
status: current
tags: generation, levels
source: Felix Maze

Boundaries sit halfway between the typical effort of each level.

### L15 Scores that all read the same are useless
chapter: learn
status: current
tags: generation
source: Felix Maze

Add measures that vary, and check the spread over real samples.

### L16 Only link a video that a search returned
chapter: learn
status: current
date: 2026-11-16
tags: content, links
source: Better Parenting

The sandbox cannot open YouTube, so an id from memory cannot be checked.

### L17 Family details are a device setting, never content
chapter: learn
status: current
date: 2026-11-16
tags: privacy, content
source: Better Parenting

A child’s detail drives a filter in ⚙️. The public repo holds nothing about the family.

### S1 Read the live schema, not the repo’s schema file
chapter: data
status: current
date: 2026-11-22
tags: supabase, schema
source: Nursery review 2026-11-22

Repo files drift. On 2026-11-22 four status lines said “not applied” for tables that were live.

### S2 No rows and no error usually means row-level security
chapter: data
status: current
tags: supabase, rls
source: Allowances

Check that the user’s row in the access table exists.

### S3 Enable RLS in the same step as the table
chapter: data
status: current
tags: supabase, rls
source: Supabase Registry

If a later step fails, the table stays locked.

### S4 Revoke default anon grants explicitly
chapter: data
status: current
tags: supabase, rls
source: Supabase Registry

New tables are granted to anon and authenticated by default. RLS is the only guard until you revoke.

### S5 Never a sign-in email in a public migration
chapter: data
status: current
date: 2026-11-04
tags: privacy, supabase, owner
source: Growth; Make 3D; 2026-11-04

Identify the owner by auth user id in an owner table, and check with public.platform_is_owner().

### S6 Check the live policies, not only the repo copy
chapter: data
status: current
date: 2026-11-04
tags: privacy, supabase
source: Architecture

The Architecture project had email-based policies live on eleven tables that the repo files did not cover.

### S7 Run the security advisors, and read each flagged function
chapter: data
status: current
date: 2026-11-22
tags: supabase, security
source: Nursery review 2026-11-22

A check for auth.uid() is not null is not a role check. It lets every signed-in user do what should need an owner.

### S8 Only the publishable key goes in browser code
chapter: data
status: current
tags: supabase, keys
source: Moment; Allowances

Never put a service-role key in a static app.

### S9 Test security inside a rolled-back transaction
chapter: data
status: current
tags: supabase, testing
source: Supabase Registry

Fake the role and the user id, and return the results in an error message so nothing persists.

### S10 Log every change with one generic trigger
chapter: data
status: current
tags: supabase, history
source: Adventure

A trigger copies old and new rows into a history table. Restore with one function.

### S11 Shared project, prefixed tables, a registered owner
chapter: data
status: current
tags: supabase, registry
source: Supabase Registry

Register which app owns which table.

### S12 The registry drifts after graduating
chapter: data
status: current
date: 2026-11-10
tags: registry, graduation
source: Index clean-up 2026-11-10

Check that no row still points at this repo except nursery apps.

### S13 Keep the log of record in a table, not files
chapter: data
status: current
date: 2026-11-02
tags: logs, supabase
source: Make 3D scene log

Notes and labels change without a merge or a rebuild.

### S14 Check the registry convention first
chapter: data
status: current
tags: supabase, registry
source: Architecture project

The same workspace can use table_index in one project and app_table_registry in another.

### S15 Choose a manual SQL paste for the database change
chapter: data
status: superseded
date: 2026-11-04
tags: supabase, paste
source: Adventure; 2026-11-04
note: Replaced by /supabase-setup, which applies the migration directly. The pool still names /supabase-project, which is no longer in the skill list.

Write short numbered files (owner check, rolled-back test, change, read-only verify) and run them in the editor in order.

### S16 A migration call can time out without applying anything
chapter: data
status: current
tags: supabase
source: Supabase Registry; Speech Therapy

Check what was created before retrying, and keep the full SQL in the repo.

### S17 Let the database refuse everything except named functions
chapter: data
status: current
tags: supabase, auth
source: Shimmy Specs

RLS on with no policies, plus security-definer functions with a fixed search_path. Test the refusals.

### H1 GitHub Pages for anything that needs a device, a database or downloads
chapter: host
status: current
tags: hosting, artifacts
source: Speech Therapy

Artifact previews cannot use a microphone or a database.

### H2 Offline-first when data is remote
chapter: host
status: current
tags: offline, data
source: Moment; Preferences §1

Live (with a timeout), then a local cache with a TTL, then bundled JSON.

### H3 Offline is not an error
chapter: host
status: current
tags: offline, errors
source: Felix Maze

Say “this device only”, not an error on each load.

### H4 Keep AI keys out of the browser
chapter: host
status: current
tags: keys, ai
source: Adventure

Run model calls as a background job between sessions.

### H5 Bundled data copy for double-click use
chapter: host
status: current
tags: offline, file
source: Shimmy Specs; Make 3D

fetch fails from file://. A validator should fail when the copy goes stale.

### H6 Classic scripts, not ES modules, for file:// pages
chapter: host
status: current
tags: file
source: Make 3D

ES modules do not load from file://.

### H7 Confirm a merged change on the live URL
chapter: host
status: current
date: 2026-11-22
tags: pages, merge
source: Index 2026-11-22

The local file is not the live page. GitHub Pages serves main.

### H8 Prefix storage keys per app
chapter: host
status: current
tags: storage, graduation
source: graduate_project

Nursery and graduated pages share one origin, so localStorage carries over.

### H9 Web Audio, built at page start
chapter: host
status: current
tags: audio
source: Rhythm Sticks 0.2.0

Resume the engine inside the first touch. Cache sound buffers that can be computed once.

### H10 Music input: switch off echo cancelling, noise suppression and auto gain
chapter: host
status: current
date: 2026-11-22
tags: audio, mic
source: Athena’s Piano Companion

They distort piano notes.

### H11 One microphone request per visit
chapter: host
status: current
tags: mic, permissions
source: Rhythm Sticks

Never retry after a refusal. Offer a button to try again. iOS needs a touch first.

### H12 Test audio seeking with a Range server
chapter: host
status: current
date: 2026-11-10
tags: audio, testing
source: Adventure

Use npx http-server, not python3 -m http.server, which does not answer Range requests.

### P1 One gear everywhere, lower right
chapter: ui
status: current
tags: settings, gear
source: Adventure; Felix Maze; settings_gear

The same drawer in every app: options, page links, database check, Show errors last.

### P2 Errors are opt-in, at the bottom, behind ⚙️
chapter: ui
status: current
tags: errors, settings
source: Felix Maze; Adventure

Log them always, so turning the toggle on shows the earlier ones too.

### P3 Hidden is not removed
chapter: ui
status: current
tags: settings, layout
source: Chinese Character Sudoku

Anything taken off the screen stays reachable in ⚙️.

### P4 Build every option from one settings object
chapter: ui
status: current
tags: settings, code
source: Chinese Character Sudoku

Render each segmented control from it, and save it in a try/catch.

### P5 Page links in ⚙️ look like the option buttons
chapter: ui
status: current
date: 2026-11-22
tags: settings, pages
source: Index 2026-11-22

Put them under their own heading and test that the link opens with the drawer open.

### P6 Grid columns need minmax(0, 1fr)
chapter: ui
status: current
date: 2026-11-22
tags: css, phone
source: Planning review 2026-11-22; Quick Detail

A wide table makes the column grow, and the phone page scrolls sideways.

### P7 Let button rows wrap at phone width
chapter: ui
status: current
tags: css, phone
source: What to Cook

A five-button row pushed the page sideways at 390 px until wrapping was allowed.

### P8 Check every page at phone width in a headless run
chapter: ui
status: current
tags: phone, testing
source: Growth; What to Cook

Measure which element overflows.

### P9 Use viewBox only; size SVG with CSS on a wrapper
chapter: ui
status: current
tags: svg
source: Primes 01; Moment

Never also scale coordinates in JS, which double-scales.

### P10 CSS beats SVG presentation attributes
chapter: ui
status: current
tags: svg, css
source: Primes 01

Set colour through classes or style, or the CSS rule silently wins.

### P11 CSS transform for animated movement
chapter: ui
status: current
tags: css, animation
source: Coins

It can transition; the SVG transform attribute cannot.

### P12 Hide controls with [hidden]{display:none}
chapter: ui
status: current
tags: css
source: Coins

display:flex overrides the hidden attribute otherwise.

### P13 Lock the size of content that swaps
chapter: ui
status: current
tags: layout
source: Coins; Primes 01; Moment

Layouts must not jump when a card or panel changes.

### P14 Pointer events, not HTML5 drag-and-drop, on iPad
chapter: ui
status: current
tags: touch, drag
source: Chinese Character Sudoku

Use a small threshold to separate a tap from a drag.

### P15 Targets at least 48 px; touch-action: manipulation
chapter: ui
status: current
tags: touch
source: Felix Checkers; Family Habits

No pinch-zoom on the game surface.

### P16 Check dark mode and contrast before shipping
chapter: ui
status: current
tags: css, contrast
source: What to Cook

White surfaces need their own dark text colour.

### P17 Collapsible panels keep the header visible
chapter: ui
status: current
date: 2026-11-04
tags: panels, layout
source: project_track snippet

Remember the state per device, and test the toggle and the reload.

### P18 Keep the controls sticky in a two-column layout
chapter: ui
status: current
tags: layout
source: Adventure

Auto-scrolling a column pushed the buttons out of view.

### P19 Use the layout that suits the device
chapter: ui
status: current
tags: layout, ipad
source: Row Boat

A vertical river flow gave a boat more horizontal room on iPad.

### P20 Panels toggle, they do not replace each other
chapter: ui
status: current
tags: kids, panels
source: Coins

Stacked, multi-open panels with +/− beat tabs that overwrite each other.

### W1 Clarify before building
chapter: proc
status: current
tags: process, convo
source: Pool §1

Numbered questions in a convo file, answered in one or two rounds. Projects built without one needed the most rework.

### W2 Verify on the real thing before calling it done
chapter: proc
status: current
tags: testing, process
source: Allowances; Moment

Check the live schema, the real browser and the device. Say what was not verified.

### W3 Ask “What should never happen in this tool?”
chapter: proc
status: current
tags: process, privacy
source: Shimmy Specs

It surfaces privacy and IP limits early.

### W4 Small changes merge straight away; larger drafts stay drafts
chapter: proc
status: current
date: 2026-11-22
tags: merge, pr
source: Jimmy 2026-11-22

Offline work in VS Code does not need a merge per step.

### W5 Check mergeability before every merge
chapter: proc
status: current
date: 2026-11-02
tags: merge, pr
source: Make 3D

A PR can show dirty or unknown right after a push. Read it again.

### W6 Branch from main for each separate change
chapter: proc
status: current
date: 2026-12-08
tags: merge, git
source: Listen to Dad

Stacking on an open draft puts unrelated work in it.

### W7 Set the track first: family play or studio
chapter: proc
status: current
tags: process, tracks
source: project_track

They need different density, words, palettes and database owners.

### W8 Ask which unit the user means before building a bias
chapter: proc
status: current
tags: process, ask
source: Chinese Character Sudoku

“Recently learned” meant the last 60 characters, not words.

### W9 When a request sounds like it reverses a decision, ask first
chapter: proc
status: current
date: 2026-12-08
tags: process, ask
source: Listen to Dad

Name both readings in one line. Reversing without asking cost two rounds.

### W10 A short objection can hide a bigger point
chapter: proc
status: current
date: 2026-12-08
tags: process, ask
source: Listen to Dad

“Three dots, so tiles once” meant the layers should not look like tiles. Ask for the screen it describes before rebuilding.

### W11 One status line per project, tied to the version file
chapter: proc
status: current
tags: process, status
source: Planning reviews

Drift between schematic, brief and index happened within days on three projects.

### W12 Keep the seed small
chapter: proc
status: current
tags: process, scope
source: Pool §10

Projects leave the nursery when mature. Do not grow a seed into a second product.

### W13 Lessons from past work, never the past work
chapter: proc
status: current
tags: privacy, process
source: Shimmy Specs

Commit only the general lesson. Nothing that identifies the project goes in a repo.

### W14 Hand-off lists for a smaller model
chapter: proc
status: current
tags: process, ai
source: Shimmy Specs

A design file, an ordered task list with a check per task, and a place to park questions.

### W15 Check the date from the session, not from habit
chapter: proc
status: current
tags: process, dates
source: Chinese Character Sudoku

A change-log entry once carried tomorrow’s date.

### W16 Walk every reachable state before writing a choose-your-adventure
chapter: proc
status: current
date: 2026-12-02
tags: story, testing
source: Felix Gear Wars Book 4; Future Architect

A checker finds dead choices and unreachable pages; a page-by-page read misses them.

### W17 Refuse, do not half-apply
chapter: proc
status: current
tags: process, ai
source: Make-3D x Construct

Replay an edit before saving it. A refused edit shows its fix and changes nothing.

### W18 Graduate by checking the home page and the registry
chapter: proc
status: current
date: 2026-11-10
tags: graduation
source: Index clean-up 2026-11-10

Remove the nursery copy once the new site is live. History stays in git.

### W19 Trust the home page when deciding a project is out
chapter: proc
status: current
date: 2026-11-24
tags: graduation
source: Graduated projects linger

A project whose tile is an external link and has no nursery link is out. Confirm each site returns 200 first.

### W20 Feedback as numbered wishes and bugs, one convo file per round
chapter: proc
status: current
tags: feedback, convo
source: Moment

Works best for testers.

### W21 Versioned convo files, never compacted
chapter: proc
status: current
tags: convo, process
source: Family Accounting

When a decision is superseded, mark it in the brief rather than rewriting history.

### W22 Consolidate with /update-lessons-learned
chapter: proc
status: superseded
date: 2026-11-25
tags: skills
source: Preferences §4
note: Replaced by /ai-consolidate (2026-11-25).

Use /ai-consolidate instead. The pool intro still names the old command.

### T1 Windows and PowerShell can corrupt text
chapter: tool
status: current
tags: windows, text
source: Coins; Allowances

Here-strings break JS template literals and Get-Content can mojibake UTF-8. Write edit scripts to a file and run them with Node.

### T2 Validate edits: node --check after JS changes
chapter: tool
status: current
tags: testing
source: Coins

Run it each time a script changes.

### T3 Playwright: zero JS errors after each change; assert the numbers
chapter: tool
status: current
tags: testing, playwright
source: Coins

For example: the dot count must equal the solution count.

### T4 Headless WebGL needs flags
chapter: tool
status: current
tags: webgl, testing
source: Make 3D

--no-sandbox --use-gl=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist

### T5 Browser tests find what unit tests miss
chapter: tool
status: current
tags: testing
source: Make-3D x Construct

A viewer that renders once, or a number input that blocks a value, passes a unit test.

### T6 Try the package registry before calling a package unreachable
chapter: tool
status: current
tags: network
source: Chinese Character Sudoku; Felix Maze

One allowlist blocked the CDN but allowed the npm registry.

### T7 Sandbox proxy errors are not app errors
chapter: tool
status: current
date: 2026-11-04
tags: network, testing
source: Expansion Wars 2026-11-04

A tunnel failure to an outside host means the sandbox blocked it. Check the page still works without it.

### T8 Check the test order before blaming the page
chapter: tool
status: current
tags: testing
source: What to Cook

A “0 cards” result came from switching tabs in the wrong order.

### T9 Check git status after running tests
chapter: tool
status: current
date: 2026-11-25
tags: git, testing
source: Salmon Leap 2026-11-25

A version test may rewrite tracked files.

### T10 Pen input is intent, not a trace
chapter: tool
status: current
date: 2026-12-08
tags: drawing
source: Drafting 2026-12-08

Read each stroke for what it is meant to be and redraw it. Count duplicates first.

### T11 Check the file after a rename
chapter: tool
status: current
date: 2026-12-08
tags: files
source: Drafting 2026-12-08

A renamed output can leave the old file in place, and a check reads the stale one.

### T12 Test touch with real touch events
chapter: tool
status: current
tags: touch, testing
source: Chinese Character Sudoku

Use CDP Input.dispatchTouchEvent, and check the page does not scroll while drawing.

### T13 Subset an offline font, and keep its licence
chapter: tool
status: current
tags: fonts, licence
source: Chinese Character Sudoku

359 glyphs came to 78 KB as woff2. SIL OFL means keeping the licence.

### T14 Local Postgres 16 tests a Supabase chain
chapter: tool
status: current
tags: supabase, testing
source: Adventure

Use stub anon and authenticated roles and an auth.uid() function, in a throwaway folder.

### A1 Measure balance with a bot before you tune
chapter: game
status: current
date: 2026-11-21
tags: balance, testing, bot
source: Fishes balance lab; Paper Airplanes round 26

Play whole games headless with novice, average and expert bots. Count run length, seconds per level and what took the lives. Try a change with one override first.

### A2 Trace one fight, then thin the defence
chapter: game
status: current
date: 2026-12-04
tags: balance, layout
source: Paper Airplanes round 26

Sample unit positions over time before changing numbers. Removing two bunkers and a searchlight moved a level from no wins to most wins; adding units did less.

### A3 Clamp a meal rule both ways
chapter: game
status: current
date: 2026-11-21
tags: balance, rules
source: Fishes balance lab

A minimum with no maximum let one big fish give two levels. Clamp the gain at both ends.

### A4 A size rescale must cover every table
chapter: game
status: current
date: 2026-11-21
tags: balance, sizes
source: Fishes balance lab

Tripling the start size without the species sizes left nothing in the sea big enough to eat or fear from level 13. Probe a late level after any size change.

### A5 A narrow band needs the spawner to aim for it
chapter: game
status: current
date: 2026-11-21
tags: spawner, balance
source: Fishes balance lab

"Eat only fish 80 to 87% of your size" left the spawner with nothing to spawn. Pick with tolerance, then size the fish into its band.

### A6 Keep the old rule when the new one loses structure
chapter: game
status: current
date: 2026-11-25
tags: physics, measurement, lessons
source: Generate Clouds research notes

A physically better cloud light flattened every cloud. Keep the old rule and write down why: tried, kept, here is the result.

### A7 Put a new material in the version’s own header
chapter: model
status: current
date: 2026-11-02
tags: versions, 3d
source: Make 3D Earth dot map V21

Adding a sea material to the shared list changed the history of 25 older scenes, though their geometry was the same.

### A8 Pick the camera where the room is open
chapter: model
status: current
date: 2026-11-02
tags: 3d, review
source: Make 3D second look

Put the camera at the open end of a room, not outside the far wall, so the layout reads at once.

### A9 Measure a coverage share before you judge by eye
chapter: model
status: current
date: 2026-11-02
tags: 3d, maps, measurement
source: Make 3D shaders round
example: Land covers about 29% of Earth. Boxes of latitude and longitude covered 55%, so the first map looked like slabs.
graphic: graphics/A9.svg

Boxes of latitude and longitude covered 55% of the sphere; real land is about 29%. Count the share first.

### A10 Put the build number on every script link
chapter: tool
status: current
date: 2026-11-05
tags: builds, cache, device
source: Fishes working process; Athena-s-Piano-Companion sing/ai/lessons.md
example: A device kept the old game.js. Adding ?b=0.11 to the script link made the new file load.
graphic: graphics/A10.svg

A bug the tests could not reproduce was an old file on the device. Add ?b=<build> to each script and style link and show the build on screen.

### A11 Compare pixels with and without the answer
chapter: tool
status: current
date: 2026-10-28
tags: testing, pixels
source: Felix Maze rounds 4 and 5

Geometry missed a layering bug that pixels caught: an answer drawn over a bridge it passes under.

### A12 Run a positive control on every detector
chapter: tool
status: current
tags: testing, detectors
source: Voice lessons 18

A detector that reported nothing also reported nothing on slowed speech. Test it on a known-bad input first.

### A13 A big response can break a test route
chapter: tool
status: current
tags: testing, hosting
source: Voice lessons 7 and 8

A 92 MB body cannot go through a test route. Answer with a redirect to a local server, and mark any rebuilt file unverified.

### A14 “Merged” does not mean “on main”
chapter: proc
status: current
date: 2026-11
tags: merge, git
source: Felix Gear Wars planning, lesson 1
example: Three PRs marked merged; main was missing their work. The fix is a check against origin/main before saying "landed".
graphic: graphics/A14.svg

Three PRs reported as merged were not on main; a later merge brought in 57 files. Compare the branch with origin/main before you say it landed.

### A15 After a rename, search for the old word
chapter: proc
status: current
date: 2026-11
tags: rename, search
source: Felix Gear Wars planning, lesson 4

“Book 2” still showed in game messages after the books became campaigns. Grep for the old word and fix the strings the player sees.

### A16 Run a publish alone, then regenerate
chapter: proc
status: current
date: 2026-12-02
tags: publish, process
source: Felix Gear Wars Book 4, lesson 11

A chained command stopped after the publish, and the rest never ran. Publish, check, then regenerate.

### A17 Re-run a check on the current main before you report a bug
chapter: proc
status: current
date: 2026-11-05
tags: merge, testing
source: Fishes working process

Two false alarms came from a build that was out of date. Fetch, then reproduce on the current main.

### A18 Every mechanic needs a story reason
chapter: learn
status: current
date: 2026-11
tags: story, mechanics
source: Felix Gear Wars Book 1, lesson 5

Test: remove the game mechanic. If the scene still makes sense, it was story; if not, the mechanic was leaking into the book.

### A19 Work backwards from a funnel
chapter: learn
status: current
date: 2026-12-02
tags: story, branching, funnel
source: Felix Gear Wars Book 4, lesson 7
example: Readers reaching the ending = entries x pass rate at each step. Four steps at 40% each is 2.6% of entries; a 50% chance at each of two steps is 25%.
graphic: graphics/A19.svg

Set the share of readers you want at the rare ending, then each step’s pass rate. Multiplied exits made a rare ending fall below 1%.

### A20 A choice should change what happens
chapter: learn
status: current
date: 2026-12-02
tags: story, choices
source: Felix Gear Wars Book 4, lesson 13

Two buttons leading to the same page with different words are one choice. Give each a consequence page, or merge them.

### A21 Grow, cut hard, grow again
chapter: learn
status: current
date: 2026-11
tags: story, cutting, draft
source: Felix Gear Wars Book 2, what worked 4
example: Full scenes 11,382 words; after a 29% cut 8,125; after the precise regrowth 9,248.
graphic: graphics/A21.svg

Full scenes, then a cut of about 30%, then only what the cut showed was missing. The cut found 15 seams.

### A22 Read the constraints before you write a script
chapter: data
status: current
date: 2026-11-21
tags: supabase, constraints
source: Paper Airplanes round 13

A registry column accepted only two values; reading the constraint first saved a failed script.

### A23 A shared page must be self-contained
chapter: host
status: current
date: 2026-12-02
tags: hosting, pages, data
source: Felix Gear Wars Book 4, lesson 12

A page that fetched its own data file worked on a local server and failed for readers on the published link. Inline the data, or test the published link.

### A24 Count the requests a page makes
chapter: host
status: current
date: 2026-11-05
tags: performance, pages
source: Make 3D split the front page

The screen looked ready in 0.2 s while a 37 MB script loaded behind it. Count the requests, not the look.

### A25 Test a hosted model with local copies
chapter: host
status: current
tags: audio, testing
source: Voice lessons 8

Redirect the model’s files to local copies, and mark any rebuilt file as unverified in the report.

### W23 "Open a ticket" means a database ticket
chapter: proc
status: current
date: 2026-12-31
tags: process, skills
source: My Curiosities

File a row in the ticket table. Make a GitHub issue only when asked for one.

### A26 Look at a screenshot even when the test passes
chapter: tool
status: current
date: 2026-12-31
tags: testing, playwright
source: Chinese Check

A null passed to replaceChildren printed on screen with zero errors. A helper button also showed the answer.

### L18 A placement check steps down as well as up
chapter: learn
status: current
date: 2026-12-31
tags: kids, levels, learning
source: Chinese Check

Starting above the lowest stage, a miss must try the stage below, or the result reads as knowing nothing.

### W24 Test sync with two devices and try to lose data
chapter: data
status: current
date: 2026-12-31
tags: sync, testing, data
source: Proposal Drafter

A sync that reads well can still overwrite newer work, undo deletions or remove another device's entries. Run two browser contexts against a fake database, check the second sync sends nothing, and let a re-scan drop only what this device itself added.

### S18 A move to a private repo takes the web page with it
chapter: host
status: current
date: 2026-12-31
tags: pages, privacy, links
source: Proposal Drafter

A private repo with no Pages site has no address. Before moving an app, settle where it will run, and check that every home page tile answers 200.

### A27 A synced cloud folder needs no API
chapter: data
status: current
date: 2026-12-31
tags: documents, files, privacy
source: Proposal Drafter

A Box or similar folder is an ordinary folder on the computer. A folder picker lets the page read and search it in the browser with no account setup and no upload.

### T15 A command’s enable check tests what it will act on
chapter: tool
status: current
date: 2026-12-31
tags: commands, testing
source: Drawing-on-Vellum ai/lessons.md

Test the thing the command was asked to act on, not something else, before offering it.

### T16 Render each printed sheet to check layout
chapter: tool
status: current
date: 2026-12-31
tags: print, layout, testing
source: Learning-to-Draw 04 AI/lessons.md

A text-width checker cannot measure layout. Render every sheet and look at it.

### W25 Compare an old pull request’s files before closing it
chapter: proc
status: current
date: 2026-12-31
tags: pr, merge, git
source: Index 2026-12-31

When the work has moved elsewhere, compare the pull request’s files with the new home, so nothing is left behind.

### A28 Page every read of a table that grows
chapter: data
status: current
date: 2027-01-01
tags: database, paging, data-loss
source: five family apps clean-up

A database can cap rows per request and say nothing about the rest. Read in pages, and write nothing permanent from a read that did not finish. One family app was silently scoring from the first 1,000 of about 1,200 ticks.

### A29 Change a week or period with a cutover date
chapter: data
status: current
date: 2027-01-01
tags: dates, migration, history
source: five family apps clean-up

When the start of a week changes, keep old weeks as they were and name the date the new rule starts. Ask what this week becomes (it may be short, and targets must shrink with it). Stored period keys, past awards and parent overrides all depend on the old boundary. Regrouping history was tried first and had to be undone.

### A30 Set the rule before you lock records
chapter: data
status: current
date: 2027-01-01
tags: database, migration, cache
source: five family apps clean-up

Settle how a period is defined before creating a table whose rows can never change. Add a constraint that refuses the old shape, because a browser can still be running the old page after the new one is published.

### A31 Clearing in a synced app needs a marker
chapter: data
status: current
date: 2027-01-01
tags: sync, delete, devices
source: five family apps clean-up

Deleting on one device is undone by the next sync from another. Record when it was cleared and drop older rows everywhere. A delete with no delete policy reports success and removes nothing, so check the policy.

### W26 Say who acts in each question
chapter: proc
status: current
date: 2027-01-01
tags: questions, merge, forms
source: five family apps clean-up

In an answer form, write "Shall I merge now?" rather than "Which will you merge?", so an answer is a clear instruction. Continue the existing convo numbering; do not start a new series at v0.1.

### W27 After fixing a scheduled job, check if it already ran
chapter: proc
status: current
date: 2027-01-01
tags: cron, verification
source: five family apps clean-up

A job that runs on the 1st may have run hours before the fix on the 1st. Read its run history and the rows it should have written before saying it is safe.

### A32 An old version that shares a save keeps what it does not know
chapter: data
status: current
date: 2027-01-01
tags: save, versions, archive
source: Athena's world V3
example: Test old, then new, then old again: open with the new version, open with the archive, open with the new one, and check the new items are still there.

An archived version that shares a save with the new one keeps the fields and items it does not know. Patch it before freezing it. V2 dropped unknown bag things and placed things, so opening it would have removed V3 rewards.

### W28 Give parallel agents one short contract
chapter: proc
status: current
date: 2027-01-01
tags: agents, parallel, handoff
source: Athena's world V3
example: A `CONTRACT.md` names what each part gives and takes; each stub already runs, so a builder replaces only its own files.

For parallel agents, write one short contract file, a working stub for each part and a separate file set for each agent, then use an integrator and a separate reviewer. Four builders worked at once with no clashes.

### A33 Send play-count totals, not steps
chapter: data
status: current
date: 2027-01-01
tags: play-time, sync, privacy
source: Athena's world V3
example: The row is keyed by device, day and area; sending it again overwrites it with the same number.

Each device sends its running total per day and area as an upsert, not steps. Stop the clock after two minutes without a touch, keep counts only (never typed words), and show the off switch. A repeated send of a total never counts twice; a repeated step does.

### A34 Long play time can mean fun or stuck
chapter: learn
status: current
date: 2027-01-01
tags: play-time, children, reading-data
source: Athena's world V3
example: A long visit to one area is a reason to ask "was that fun, or hard?", not a score.

Read play time one person at a time, set no streaks or targets, and ask before concluding. The number alone cannot tell enjoyment from being stuck.

### A35 Keep a child’s drawing as strokes in a save
chapter: data
status: current
date: 2027-01-01
tags: drawing, save, storage
source: Athena's world V3
example: Store each stroke as a short list of rounded points, and repaint from the list.

When a drawing lives in a save, keep it as thinned strokes, not as an image. Thinned whole-number points fit in the save and repaint at any size; an image does not belong there.

### A36 Test saved data over http
chapter: tool
status: current
date: 2027-01-01
tags: testing, storage, headless
source: Athena's world V3
example: Serve the folder, save, reload, and read the value back.

Test saved data through a local http server, not from `file://`. Headless Chromium on `file://` sometimes returned empty storage after a reload: 3 of 16 tries, against 0 of 16 over http. The cause is unknown.

### A37 Look at the cloud copy before the first upload
chapter: data
status: current
date: 2027-01-01
tags: sync, saves
source: Athena's world V3
example: An old phone saved once while the first read was still on its way. Its newer time won, and a full game was replaced by an old one.

Send nothing for a player until their cloud copy has been read once in this visit, and compare it with the local time from before the visit. If the two games never met, ask. Test with a slow read, a failed read, an empty device and a first sign-in.

### W29 Put a standing permission in the always-loaded preferences
chapter: proc
status: current
date: 2027-01-01
tags: permissions, preferences, sessions
source: Athena's world V3
example: Standing SQL access is recorded as preferences section 13, with what still needs asking.

When the owner gives a standing permission, record it in the always-loaded preferences file. Otherwise each new session asks again.
