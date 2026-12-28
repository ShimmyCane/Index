# English Class

Tagline: Reading and Writing with AI

Track: A (family play), decided in convo v0.2

Database: Family project (`twvqvutrcobedvuhnzxq`), tables `ec_*`, see `database.json`. One shared family login is an admin for all family members; each person has their own profile and record. Generic lessons, worksheets and research live in the repo.

Purpose: A local-first apprenticeship engine that builds reading comprehension, written craft, logical rigor and literary voice, as a diagnostic editor rather than a ghostwriter.

Status: MVP (build 2026-12-11-1; family device test not yet done)

---

# System Schematic: Personal Literary & Rhetoric Studio (`schematic.md`)

**Version:** 1.0  
**Purpose:** Architecture, pedagogical framework, database schema, and LLM-readable memory layer for a long-term, adaptive system that develops reading comprehension, written craft, logical rigor, and literary sensibility.

---

## 1. Core Philosophy & System Boundaries

This system is a **cognitive and literary apprenticeship engine**, not a ghostwriter and not a therapist.

### Design Principles
1. **Diagnostic First, Rewriting Last:** The LLM acts as a demanding editor, Socratic tutor, and curriculum architect. By default, it diagnoses structural flaws, logical gaps, and missed opportunities *without* handing over pre-written prose.
2. **Deterministic, Local-First Memory:** All learner profiles, drafts, critiques, error taxonomies, and reading logs live in a structured relational database (SQLite / PostgreSQL) paired with human-readable Markdown state files so any LLM session can read, audit, and update state without vendor lock-in.
3. **Pedagogical Pluralism:** Effective instruction borrows deliberately from developmental stages, combining foundational sentence mechanics often taught to younger learners (syntax imitation, micro-constraints) with adult metacognitive strategies (rhetorical analysis, argument stress-testing, voice excavation).
4. **Strict Anti-Therapy Guardrail:** Emotional or autobiographical material in drafts is analyzed strictly through the lens of **rhetorical effect, narrative stakes, subtext, and reader impact**, never psychological counseling or life advice.

---

## 2. High-Level System Architecture

```
+-----------------------------------------------------------------------+
|                        CLIENT LAYER (UI)                              |
|  - Lightweight Web App / Local Applet (Writing Studio + Reader View)  |
|  - Modes: Diagnostic Intake | Daily Drill | Draft Critique | Review   |
+-----------------------------------+-----------------------------------+
| REST / Local API / MCP
+-----------------------------------v-----------------------------------+
|                     ORCHESTRATION & PROMPT ENGINE                     |
|  - Context Assembler (injects Learner Profile + Error Ledger + Plan)  |
|  - Mode-Specific System Prompts (Strict Guardrails & Rubrics)         |
|  - Post-Session State Extractor (updates DB & Markdown snapshots)     |
+-----------------------------------+-----------------------------------+
| SQL / File I/O
+-----------------------------------v-----------------------------------+
|               PERSISTENT KNOWLEDGE & MEMORY LAYER                     |
|  1. Relational DB (SQLite/Postgres): Users, Texts, Submissions,       |
|     Critiques, Logic Audits, Curriculum Modules, Mastery Metrics      |
|  2. LLM-Readable Markdown Exports (/state/):                          |
|     - learner_profile.md   (Current baseline, voice traits, goals)    |
|     - active_curriculum.md (Current phase, weekly drills, targets)    |
|     - error_ledger.md      (Recurring prose & logic patterns)         |
+-----------------------------------------------------------------------+
```

---

## 3. Pedagogical Research & Multi-Age Methodology Matrix

To build a wide, durable toolbox, the curriculum engine draws from four distinct traditions of literacy and rhetoric instruction across developmental stages:

| Tradition / Age Cohort | Core Mechanism | Why It Works | Adult Application in This System |
| :--- | :--- | :--- | :--- |
| **Classical Progymnasmata & Early Mechanics** *(Ages 8–14)* | Sentence combining, *copia* (saying one idea ten ways), imitation of model passages, fable/narrative retelling. | Isolates syntax, rhythm, and structural control without the cognitive overload of inventing an original thesis simultaneously. | **Micro-Drills:** Rewrite a dense 40-word paragraph in 5 distinct syntactic structures; imitate a master's cadence using your own subject matter. |
| **Secondary Rhetoric & Close Reading** *(Ages 14–18)* | Rhetorical triangle (ethos/pathos/logos), claim-evidence-warrant mapping, identifying fallacies, tone/diction shifts. | Builds conscious awareness of *how* a text persuades or moves a reader rather than passively consuming content. | **Close-Reading & Logic Audits:** Annotate essays/fiction for unstated premises, buried leads, and structural pivots. |
| **Adult Andragogy & Deliberate Practice** *(Knowles / Ericsson)* | Self-directed goal setting, immediate targeted feedback on specific weak points, relevance to lived domain expertise. | Adults learn fastest when feedback connects directly to problems they care about and respects their existing analytical maturity. | **Domain-Grounded Prompts:** Use your real architectural, technical, or personal observations as raw material for literary essays. |
| **MFA Workshop & Editorial Revision** *(Advanced Craft)* | Macro-to-micro revision passes (structure -> scene/argument -> line rhythm -> word economy), "what was left out" analysis. | Separates generative drafting from ruthless selection, developing an authentic voice through deliberate omission. | **Multi-Pass Critique:** Pass 1 checks thesis/arc; Pass 2 checks logic/transitions; Pass 3 checks verb strength and compression. |

---

## 4. Functional Modules

### Module A: Baseline Survey & Diagnostic Intake
Runs upon onboarding and repeats every 90 days as a benchmark re-test.
1. **Reading Comprehension & Subtext Probe:** User reads two contrasting short passages (one analytical essay, one literary narrative) and answers prompts testing literal grasp, structural awareness, tone detection, and inference of what the author intentionally omitted.
2. **Cold Writing Sample (300–500 words):** Unassisted response to a concrete prompt (e.g., explaining a complex failure or describing a physical place that shaped a belief).
3. **Casual Logic & Argument Stress-Test:** User evaluates a short, flawed argument (containing hidden assumptions, false dichotomies, or category errors) and writes a brief rebuttal.
4. **Voice & Reading Taste Inventory:** Captures authors admired, prose styles disliked, and personal blind spots (e.g., over-explaining, hedging, passive constructions, abstract jargon).

### Module B: Multi-Modal Critique Engine
Evaluates three distinct input types using specialized rubrics:
* **1. Creative & Essay Drafts:**
  * *Output Structure:* (a) Single-sentence summary of what the piece actually says vs. what the author intended; (b) Three high-leverage structural/prose observations; (c) Socratic questions about omitted context; (d) Zero unsolicited rewrites unless explicitly requested in "Compare Options" mode.
* **2. Reading Responses & Marginalia:**
  * Evaluates depth of engagement: Did the reader merely summarize, or did they interrogate the author's framing, notice tension, and connect it to broader ideas?
* **3. Casual Logic & Everyday Reasoning:**
  * Parses informal arguments, journal notes, or debate responses into **Premise -> Warrant -> Conclusion**, flagging leaps in logic, equivocation, or strawmanning gently and concretely.

### Module C: Adaptive Lesson Plan & Curriculum Strategy
Operates in **4-Week Sprints** governed by a master **6-Month Horizon**:
* **Sprint Architecture:**
  * **Week 1 — Isolation Drill:** Focus on one targeted bottleneck (e.g., eliminating throat-clearing openings, mastering periodic vs. cumulative sentences).
  * **Week 2 — Guided Reading + Imitation:** Read a curated 800–1,500 word model text exhibiting that exact strength; dissect how it works; write a short piece applying the technique.
  * **Week 3 — Applied Synthesis:** Write a 500–800 word original piece combining the new skill with a real-world topic.
  * **Week 4 — Ruthless Revision & Audit:** Cut 25% of Week 3's draft without losing meaning; run comparative self-assessment + LLM rubric score.

### Module D: Longitudinal Review & Recalibration Loop
* **Bi-Weekly Pulse:** Reviews completed drills and updates error frequency counts.
* **Quarterly Benchmark:** Re-administers a blind diagnostic prompt and compares side-by-side against Day 1 baseline metrics across 5 axes: *Clarity, Syntactic Variety, Logical Tightness, Concrete Detail, and Economy*.

---

## 5. Relational Database Schema (SQL)

Designed for SQLite (local applet) or PostgreSQL (web deployment).

```sql
-- 1. Core Learner Profile & Voice Baseline
CREATE TABLE learner_profile (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    display_name TEXT NOT NULL,
    background_context TEXT,          -- Professional/life context for relevant prompts
    stated_goals TEXT,                -- JSON array of long-term literary/writing goals
    voice_descriptors TEXT,           -- JSON: observed strengths, habits, stylistic tendencies
    guardrail_preferences TEXT,       -- e.g., "no_rewrites_by_default", "strict_logic_audit"
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Longitudinal Skill Assessments (Diagnostic & Quarterly Benchmarks)
CREATE TABLE skill_assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER REFERENCES learner_profile(id),
    assessment_type TEXT CHECK(assessment_type IN ('baseline', 'quarterly', 'sprint_exit')),
    score_clarity REAL,               -- 1.0 to 10.0 scale with rubric anchors
    score_syntax_variety REAL,
    score_logical_rigor REAL,
    score_concrete_detail REAL,
    score_economy REAL,
    score_close_reading REAL,
    qualitative_summary TEXT,
    assessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Recurring Error & Habit Ledger (Tracked Across Submissions)
CREATE TABLE error_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER REFERENCES learner_profile(id),
    category TEXT CHECK(category IN ('prose', 'structure', 'logic', 'reading')),
    pattern_name TEXT NOT NULL,       -- e.g., "Buried Thesis", "Nominalization Overuse", "Unstated Premise"
    description TEXT,
    occurrence_count INTEGER DEFAULT 1,
    status TEXT CHECK(status IN ('active', 'improving', 'resolved')) DEFAULT 'active',
    first_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Curated Reading Library & Reader Logs
CREATE TABLE reading_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER REFERENCES learner_profile(id),
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    genre TEXT,
    pedagogical_focus TEXT,           -- Why this text was assigned (e.g., "pacing", "irony", "compression")
    user_response TEXT,               -- Learner's reflection or close-reading notes
    ai_reading_critique TEXT,         -- Feedback on the quality of the user's reading/inference
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Writing Submissions, Drills & Casual Logic Inputs
CREATE TABLE submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER REFERENCES learner_profile(id),
    sprint_id INTEGER REFERENCES curriculum_sprints(id),
    submission_type TEXT CHECK(submission_type IN ('drill', 'essay', 'fiction', 'logic_check', 'revision')),
    prompt_text TEXT,
    content_text TEXT NOT NULL,
    word_count INTEGER,
    parent_submission_id INTEGER REFERENCES submissions(id), -- Links revisions to original drafts
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Structured Critiques & Logic Audits
CREATE TABLE critiques (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER REFERENCES submissions(id),
    core_claim_extracted TEXT,        -- What the LLM understood the piece to argue/show
    strengths_noted TEXT,             -- JSON list
    diagnostic_findings TEXT,         -- JSON list of prose/structural issues
    logic_audit_notes TEXT,           -- Premise/warrant/fallacy breakdown
    socratic_questions TEXT,          -- 2-3 targeted questions about omissions/assumptions
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Adaptive Curriculum Sprints & Lesson Plans
CREATE TABLE curriculum_sprints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER REFERENCES learner_profile(id),
    sprint_number INTEGER NOT NULL,
    theme_title TEXT NOT NULL,        -- e.g., "Sentence Economy & Active Architecture"
    target_error_ids TEXT,            -- JSON array linking to error_ledger
    pedagogical_method TEXT,          -- e.g., "Progymnasmata_Copia + MFA_Pruning"
    weekly_plan_json TEXT NOT NULL,   -- Structured 4-week breakdown of readings, drills, milestones
    status TEXT CHECK(status IN ('planned', 'active', 'completed')) DEFAULT 'planned',
    review_notes TEXT,
    start_date DATE,
    end_date DATE
);
```

---

## 6. LLM-Readable Context Injection Protocol (`/state/` Files)

To ensure any LLM session immediately understands the learner without re-reading thousands of database rows, the backend compiles three lightweight Markdown files on every write operation and injects them into the system prompt:

1. **`/state/learner_profile.md` (~400 tokens):**
   * Summarizes background, aesthetic tastes, current skill ratings, and hard interaction rules (e.g., *Never rewrite my sentences unless I trigger `/rewrite`; focus on structure, rhythm, and logical precision*).
2. **`/state/error_ledger.md` (~300 tokens):**
   * Lists the top 3–5 active habits currently being trained out (with concrete examples from the user's own past drafts) so the LLM spots regressions immediately.
3. **`/state/active_curriculum.md` (~500 tokens):**
   * Displays the current 4-week sprint objective, the assigned reading passage, today's exercise, and exit criteria.

---

## 7. Implementation Roadmap (Applet -> Full Web App)

### Phase 1: Local-First Applet MVP (Weeks 1–2)
* **Stack:** Local Python/FastAPI or Node.js backend + SQLite database (`studio.db`) + clean single-page Markdown editor UI.
* **Core Loop:** Run Module A (Diagnostic Intake) -> auto-generate `learner_profile.md` and Sprint 1 -> practice daily drills with structured JSON-backed critiques.

### Phase 2: Reader & Logic Workbench (Weeks 3–4)
* **Features:** Side-by-side split view (model text on left, close-reading annotation & logic decomposition on right); version diffing between Draft 1 and Draft 2 (`parent_submission_id`) so the LLM can score *how effectively you revised*.

### Phase 3: Longitudinal Analytics & Web Deployment (Month 2+)
* **Features:** Hosted database (Postgres/Supabase) with Markdown export sync; longitudinal trend dashboard tracking error frequency decay, vocabulary/syntactic diversity metrics, and quarterly benchmark comparisons.

---

## 8. MVP as built (2026-12-11)

- **Modules:** A (intake: two passages, cold sample, logic check, taste inventory), B (critique by paste loop, no AI key in the page), C (sprint 1, four weeks, local throat-clearing detector), D (rubric check-in), record (submissions, habits, reading log).
- **Where things live:** the applet and content in the repo (`index.html`, `css/`, `js/`, `content/lessons.json`, `tools/build_content.py`); the learner's record in the Family database (`ec_*`).
- **Lessons to apply:** see `04 AI/English Class/brief.md`.
- **People:** one record and profile per family member. The shared family login can work on any of them.
- **Feedback notes:** built in the ⚙️ drawer, each with a learner (or framework scope), an author and a lesson reference (convo v0.4); saved on the device, and sent to the family `gen_notes` table when signed in.

## 9. Open Questions (from planning)
* Track: decided A (convo v0.2).
* Database: decided Family project from the start (convo v0.2). The local SQLite applet in Phase 1 is not built; the page uses the family database when signed in.
* Feedback notes box: wanted (convo v0.2), not yet built. See convo v0.2 open questions.

## 9. Quick practice (2026-12-11)
- `practice/index.html` and `practice/practice.js`: three five-minute exercises for capturing and recalling ideas (catch it, name it, recall it). Saved on the device under `ec.v1.practice`. The research behind them is in `research/capture-and-recall.md`.

## 10. Story steps, K-5 (2026-12-22)
- `kids/`: a separate page for children. Six grades, four lessons each. Research, the level ladder and the lesson flow are in `research/k5-reading-writing.md`; every lesson plan is in `lessons/k5_lesson_plans.md`.
- Content: `content/k5.json` → `python3 -I tools/build_k5.py` → `js/k5.js` and the lesson plans.
- Learners: the children in the family list (role `kid`, cached on sign-in) or a first name added on the device.
- Saves: stars in `ec.v1.k5`; writing as `drill` rows with `prompt_ref` `K5-<lesson>` in `ec.v1.submissions`, sent by the home page's sync. No new tables.
- No AI on the child's side.

## Books read together (2026-12-28)
- One file per book: `content/books/<id>.json`. `tools/build_books.py` writes the lesson page, the sheets and the shelf (`books/index.html`); `tools/print_sheets.js` makes the PDFs. Steps: `books/README.md`.
- On paper only level 0 (words and names) and level 1 (what happened). Levels 2 to 5 are talk.
- "Check her work" on the lesson page suggests whether to try level 2. It is our own rough check, not a reading assessment.
- Photos of a child's work never go into this repo.
