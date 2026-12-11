# Front matter: the text of chapters 1 and 2

The build turns the two sections below into the first two chapters of the lessons book. Edit here, then run `node "04 AI/lessons_library/build.js"`.

## Start here

This book holds what we have learned while making projects: what worked, what broke, and the rules that came out of it. It is for two readers: Jimmy, who reviews it, and Claude, who uses it when starting a new project.

Read the book in this order:

- **Part 1** (this chapter, the profile and how we work) explains the book and the way projects are made.
- **Part 2** holds the standards that apply to every project: screens, hosting, data and tools.
- **Parts 3 and 4** are the two tracks. Pick one for each new project, then read its chapters.
- **Part 5** holds the advanced volumes, which have the longer rules and their reasons.
- The end of the book has the update history, the bibliography and credits, and the index.

**Creating a project, in order.** Use this as the checklist. Each step points to the chapter that holds the rules.

1. **Pick the track** (below). Then read the standards in Part 2 that apply to every project.
2. **Read your track's chapters** (Part 3 or Part 4). Skim the titles; open only the lessons that match the project.
3. **Plan from the rules.** Clarify the questions first (How we work), and name the target look before building.
4. **Build in small merged steps** (How we work, then Graphic and screen standards, Hosting, Data).
5. **Check before saying done** (Tools and checks): zero errors, no sideways scroll, the real numbers on screen, and say what was not tested.
6. **Record what you learned** in the project's lessons, and let `/ai-consolidate` decide what goes into the book.

**Choosing a track.** Every project starts on one of two tracks:

- **Track one: family play.** Apps and games for children on an iPad. Simple and graphic, short on words, with everything secondary behind the ⚙️ panel.
- **Track two: studio design.** Denser and more formal work such as 3-D models, architecture and specifications. More options and words, still in orderly panels.

Decide the track at the start. It changes the density, the words and who owns the database, and changing it later means rebuilding the screens.

**How Claude uses this book.** Before a new project, Claude reads the index, then the chapters for its track, plus How we work and Tools and checks, which always apply. Claude follows the Current lessons as rules, treats Superseded ones as history, and uses Archived ones only when the same tool comes back. Each lesson names its source, so a rule can be checked against the project it came from.

**Keeping it up to date.** The monthly checkup reads the graduated repos for new lessons, merges repeats, rebuilds this book and adds an entry to the update history. Any lesson added during a project is added here as well.

## Profile

This chapter is about the person the book is written for, and how he likes to work. It is written from the notes so far. Correct anything that is wrong.

**How Jimmy works.**

- **He decides by seeing.** Show the result, then decide. Merge when he asks, not before. Small reviewed changes merge the same day.
- **Answer pages work.** Decision rounds with a recommended option and an "Other, in my own words" choice got a clear "I love this approach". The convo file stays the record.
- **Plain words and real numbers.** A note that says how to read a chart, with the arithmetic, beats a clever label. Say what a result is not, next to it.
- **A full first version.** "Full-fledged" means everything asked in the first build, not a slice. Graphics come first.
- **Name the target look first.** When realism is asked, he means physical, not cartoon. Pastel stays for kids' games.
- **Notes get marked done after a build,** not answered one by one. Questions and unbuilt ideas stay in the convo file.
- **He will reverse a decision, so ask first.** When a request sounds like it cancels something confirmed, name both readings in one line and ask before acting.

**Things to consider.**

- The open questions in the pool: should convo files stay public? When a project graduates, what goes with it? Which family data belongs in a private repo?
- Choose the track at the start of each project. Changing it later means a rebuild.
- Everything on the GitHub Pages site is public, and so is this book. Keep lessons generic: no names, schools, places or family details.
- When a request is open-ended, one multiple-choice question with the options named usually saves a round.
- Check the registry for graduated projects that still point at this repo. The monthly checkup catches this if asked.
