# Future Architect

Track: **B. Studio design** (confirmed 2026-11-29, convo v0.1 Q2). Dense, orderly panels, paper and ink palette. Table format: **a web page the AI (GM) runs, with a card view** (convo v0.1 Q3, option b). Tone: **serious and reflective**; V2 may be more fantastical (Q10).

Answers so far: `convo/convo v0.1.md` (Answers section). Research (101): `01 Research Library/round 1 research/00 index.md`. First wrench deck: `wrenches.md`.

Purpose: a philosophical, tabletop-style framework, run like a game master's book, for thinking through what architecture and its wider ecosystem look like as AI capability grows, using pre-set scenarios and "wrenches" that test the plan.

Status: MVP 0.2 (2026-11-29). One page, `index.html`, in two modes. Table: stage and role pickers, twelve scenarios (three per stage) each with who wants what, considerations, failure modes and a delay clock; a motives panel per role; thirty wrenches with a failure filter; a blind-spot log. Adventure: a choose-your-adventure per stage, four measures (trust, safety, fairness, time). Smoke-tested at three widths. Linked from the home page Nursery list. Not yet tested with players.

---

## 1. What it is

A game-master framework, not a technical project. The GM (the AI, with Jimmy at the table) runs a sequence of pre-populated scenarios across stages of AI capability. Each scenario puts the ecosystem under pressure. Wrenches are events that break the plan, so the team sees where the assumptions are blind.

The ecosystem is the whole house, not only the architect's desk:

- **Client and finance:** the owner, the lender, the developer's programme and requirements
- **Design team:** architects, engineers, the people who turn the vision into drawings
- **Build side:** contractors, vendors, trades, builders who realise it
- **Government and law:** codes, legislation, permits, the wider politics of land and society
- **Labour:** negotiation, skills, who is paid for what
- **Natural resources:** land, materials, ecosystems

## 2. Stages (the time axis)

Taken from the first brief, to be confirmed in convo round 1:

| Stage | Picture | Question at the table |
|---|---|---|
| S0. Now | AI as a drafting and research aid | What is already happening, and who is quietly carrying it? |
| S1. Tool | A powerful tool others use. The architect still leads. | What does the architect's role become? |
| S2. Sector | AI absorbs parts of whole sectors. Contractors do design. Developers envision everything. | Which roles dissolve, which gain power, and where does liability sit? |
| S3. Execution | Developers have robots at their leisure to build the idea. | What is left for people? Who decides, and who answers for a building? |

## 3. Role lens

Each scenario is read through a role. The question each role asks: what is my job now, what do I still own, and what do I answer for?

Roles to start with: architect, engineer, developer, contractor or builder, client, lender, regulator, labour representative, land and ecosystem steward, and a legal technician.

## 4. Wrenches

Events that test the plan. Each wrench names the group it strikes, the assumption it breaks, a question for the table, and its research note. First deck of ten, one or more per group: `wrenches.md` (draft 1, 2026-11-29).

## 5. Session format (draft)

1. Set the stage: pick a stage (S0 to S3) and a role.
2. Read the scenario card: the situation, the numbers, the pressure.
3. Play the round: the GM asks what each role does. The table answers in words.
4. Throw a wrench, or a few. Note which assumption breaks.
5. Reflect: what did we not see? Log it in `04 AI/Future Architect/`.

Keep it words-first and short on numbers, but always work the numbers out when a scenario uses them.

## 6. Blind spots log

The reason for the exercise. Each session can add a line: the thing nobody had thought of. Kept in the convo, not in the schematic.

## 7. Later (V2, not in scope now)

**Choose-your-adventure.** The reader enters the future world through a time period or a role, and the AI runs the scenarios and reveals the world through their choices. Recorded as an idea only.

## 8. Open questions

Round 2 in `convo/convo v0.2.md`. Stages S0 to S3 are kept as the working split (Q5: not sure; revisit after research). Ecosystem groups (Q6) and roles (Q7) are set by Claude from the research: see `01 Research Library/round 1 research/`.

## 9. Privacy

Public nursery repo. Keep the framework generic. No real client, firm, person or site details. Anything personal stays out of the convo and out of commits.

## Framework (merged from the Future Work Simulator, 2026-11-30)

The Future Work Simulator was never a separate project. Its framework lives here, in this folder.

- **Purpose:** a research and scenario environment. It explores the present, the transition, and the experience of the future, in two modes: the journey (A) and the arrival (B). It is not a prediction engine.
- **Foundation documents:** `00 Project Framework/` (charter, war gaming framework, research methodology, definitions and assumptions, templates).
- **Six components and the journal:** `01 Research Library` (the round-1 101 notes are in `01 Research Library/round 1 research/`), `02 Industry Systems Map`, `03 Transition and Evolution`, `04 Future Worlds`, `05 Human Perspectives`, `06 Scenario Laboratory`, and the cross-cutting `07 Personal Journal`.
- **Pages:** `index.html` is the game page (the MVP above). `framework.html` is the visual map of the framework.
- **Evidence tags:** every claim is tagged [S] sourced, [H] hypothesis or [A] AI speculation. The tags never change into each other silently.
- **Status:** framework stage (2026-11-30). The framework components are empty by design. Round-5 questions are in `convo/convo v0.5.md`.
- **Decisions applied (2026-12-01, convo v0.5):** Q1 architecture first with the economy as frame; Q2 any public, dated, named source is [S]; Q3 both modes as a pair; Q4 journal entries written once, not closed; Q5 offshoots imported as [A] seed material; Q6 the visual map stays a structure map until the library has content.

## Choose your adventure (rewritten 2026-12-02)

- Four stories, one per stage, in `adventure/paths.js` (45 pages, knots, gates, endings by kind). Engine in `index.html`: gated choices, back one step, road record.
- Checked by `adventure/check.js`: walks every reachable (page, stats) state, fails on dead choices, unreachable pages and knots with no way on. Method taken from Felix Gear Wars Book 4 (read from the repo; no changes made there).

## Architectural predictions (2026-12-02)

- `04 Future Worlds/architectural predictions.md`: thirteen predictions, each [A] or [H], with dependencies, signposts for and against, and the tests in the scenarios and wrenches. No probabilities or dates. Revise by adding signposts from sources; a contradicted line is marked challenged, not deleted.
