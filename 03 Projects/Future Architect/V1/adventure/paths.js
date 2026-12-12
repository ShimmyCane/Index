// Choose your adventure, Future Architect. Rewritten 2026-12-02 on the method of Felix Gear Wars Book 4
// (node map, knots, gates, endings by kind, checked by check.js). Words first, fictional, generic.
// Node kinds: start, page, knot (roads meet again), end:life, end:early, end:trap, end:small.
// A choice: { label, to, needs (stats it takes), fx (stat changes) }. Stats: trust, safety, fairness (0 to 5), weeks (time spent).
// Endings have no choices. Numbers are never reused; add new nodes at the end of a stage.
window.FA_ADVENTURE = {
  S0: { start: "s0-start", nodes: {
    "s0-start": { kind: "start", title: "The flag on the detail", text: "You are the architect of a small civic building. The assistant has checked your detail against the local notes. It flags one rule and says it is 'probably' met. Your seal goes on the set.",
      choices: [
        { label: "Check the rule yourself", to: "s0-check", fx: { safety: 1, weeks: 1 } },
        { label: "Accept the flag as checked", to: "s0-accept", fx: { safety: -1, trust: -1 } }
      ] },
    "s0-check": { kind: "page", title: "The amendment", text: "The rule is real, but a local amendment from last spring changes the number. The developer asks why the set is late.",
      choices: [
        { label: "Show the amendment and explain the delay", to: "s0-pre", fx: { trust: 1, fairness: 1, weeks: 1 } },
        { label: "Fix it quietly and move on", to: "s0-pre", fx: { trust: -1 } }
      ] },
    "s0-accept": { kind: "end:early", title: "No owner for the check", text: "Two weeks later the permit reviewer asks for the basis of the check. The assistant kept no record of the amendment, and nobody wrote down who checked.", lesson: "A check needs a name and a date. You were the seal, so you answer for it." },
    "s0-pre": { kind: "knot", title: "The pre-screen", text: "The regulator's pre-screen passes most of the set in a day. One grey case, a shared wall with a neighbour's easement, is flagged for a person. That person has a queue of forty.",
      choices: [
        { label: "Wait your turn in the queue", to: "s0-wait", fx: { weeks: 6 } },
        { label: "Phone the reviewer as a favour", to: "s0-favour", fx: { trust: -2, fairness: -2 } },
        { label: "Take the amendment to the officer in person", to: "s0-meet", needs: { trust: 3 }, fx: { trust: 1, weeks: 2 } }
      ] },
    "s0-wait": { kind: "page", title: "The long wait", text: "Six weeks later the grey case comes back approved, with a list of conditions and an apology for the delay.",
      choices: [
        { label: "Accept the conditions as they are", to: "s0-next" },
        { label: "Appeal the conditions", to: "s0-appeal", needs: { fairness: 3 }, fx: { weeks: 8 } }
      ] },
    "s0-meet": { kind: "page", title: "The officer's desk", text: "The officer reads the amendment at the desk, and says the file was right all along. The conditions are shorter than you feared.",
      choices: [
        { label: "Agree the conditions on the spot", to: "s0-next", fx: { fairness: 1 } },
        { label: "Ask for the agreement in writing first", to: "s0-next", fx: { trust: 1, weeks: 1 } }
      ] },
    "s0-appeal": { kind: "page", title: "The appeal", text: "The appeal panel is fair but slow. It upholds the conditions, with one line you can use in every future file.",
      choices: [
        { label: "Take the line and go back to work", to: "s0-next", fx: { fairness: 1 } },
        { label: "Withdraw the appeal and keep the peace", to: "s0-next", fx: { trust: 1 } }
      ] },
    "s0-favour": { kind: "end:trap", title: "A favour", text: "The queue moves for you. The next applicant notices, and asks why. Your name is now on a favour, not on a decision.", lesson: "A favour is a gift, and the next applicant notices." },
    "s0-next": { kind: "knot", title: "The next set", text: "New sets arrive every week, and the assistant is faster each time. The question is who checks it, and how.",
      choices: [
        { label: "Name a checker on every sheet from now on", to: "s0-end-check", needs: { trust: 3 } },
        { label: "Let the office run on the tool", to: "s0-end-tool", fx: { safety: -1 } },
        { label: "Take fewer jobs and read each one in full", to: "s0-end-small", fx: { weeks: 4 } },
        { label: "Lend your seal to a friend's office", to: "s0-end-lend", fx: { trust: -2, fairness: -1 } }
      ] },
    "s0-end-check": { kind: "end:life", title: "The named check", text: "Thirty years of sets, each with its check named and dated. When the next assistant is wrong, the file says who caught it.", lesson: "The tool is not the seal. The check with a name on it is." },
    "s0-end-tool": { kind: "end:life", title: "The fast office", text: "The office runs on the tool, quickly. Once a year a building is found wrong and rebuilt, and the office learns the same lesson again.", lesson: "Speed is kept by the people who notice the faults." },
    "s0-end-small": { kind: "end:small", title: "A small practice", text: "Four buildings a year, each read in full by you. Nobody writes a book about it, and every one of them stands.", lesson: "Reading in full is slower, and it is still the job." },
    "s0-end-lend": { kind: "end:trap", title: "A seal rented", text: "The friend's office signs under your name for three years. When one of its buildings fails, the name on the file is yours.", lesson: "A seal lent is a seal lost." }
  } },
  S1: { start: "s1-start", nodes: {
    "s1-start": { kind: "start", title: "The overnight set", text: "A tool drew the full set from your brief overnight. You hold the seal and four hours to review 180 sheets.",
      choices: [
        { label: "Review every sheet", to: "s1-review", fx: { trust: 1, weeks: 2 } },
        { label: "Read the summary and sign", to: "s1-sign", fx: { safety: -1, trust: -1 } },
        { label: "Ask the tool for a reason behind each detail", to: "s1-reasons", fx: { safety: 1, weeks: 1 } }
      ] },
    "s1-review": { kind: "page", title: "Sheet 97", text: "Sheet 97 shows a load path that does not match the engineer's model. The tool updated overnight, and the model you checked is from last week.",
      choices: [
        { label: "Stop and ask the engineer", to: "s1-knot", fx: { safety: 1, weeks: 2 } },
        { label: "Fix the sheet yourself", to: "s1-quiet", fx: { safety: -1, trust: -1 } }
      ] },
    "s1-reasons": { kind: "page", title: "The reasons", text: "The tool gives a reason for most details. For the rest it says only 'standard practice', which is not a reason.",
      choices: [
        { label: "Check the reasons against the code", to: "s1-knot", fx: { safety: 1 } },
        { label: "Skip the reasons and check the sheets instead", to: "s1-knot", fx: { weeks: 2 } }
      ] },
    "s1-sign": { kind: "end:trap", title: "Drift", text: "The built wall differs from the sealed sheet. The seal said you controlled the work; the record says the system did.", lesson: "A check that drops away one step at a time is still a check you signed." },
    "s1-quiet": { kind: "end:early", title: "A quiet fix", text: "The sheet is fixed, but the engineer's model is still a week old, and the seal sits on a set checked against two versions.", lesson: "Fix in the open, with the other party in the room." },
    "s1-knot": { kind: "knot", title: "The version rule", text: "The engineer and you agree the tool must be locked to one version. The client asks why the set is late.",
      choices: [
        { label: "Explain the version rule to the client", to: "s1-explain", fx: { trust: 2, fairness: 1 } },
        { label: "Let the client assume it was a fault", to: "s1-blame", fx: { trust: -2 } },
        { label: "Write the version rule into the contract", to: "s1-contract", needs: { trust: 2 }, fx: { fairness: 1, weeks: 1 } }
      ] },
    "s1-explain": { kind: "page", title: "The client's answer", text: "The client accepts the delay because the reason is written down, with the date of each version.",
      choices: [
        { label: "Sign the locked set", to: "s1-end-lock" },
        { label: "Offer to teach other offices the process", to: "s1-end-teach", needs: { fairness: 3 } }
      ] },
    "s1-contract": { kind: "page", title: "The contract clause", text: "The clause holds. Every change to the model now needs a new seal, and a named reviewer for it.",
      choices: [
        { label: "Sign and go home", to: "s1-end-contract", fx: { fairness: 1 } },
        { label: "Leave the clause to the lawyer and go back to the sheets", to: "s1-end-contract", fx: { weeks: 1 } }
      ] },
    "s1-blame": { kind: "end:trap", title: "Blame", text: "The client's trust is gone at the first fault. The record shows you knew the version had moved.", lesson: "What you hide becomes the record." },
    "s1-end-lock": { kind: "end:life", title: "The locked set", text: "Every set you sign for the rest of your career names its version, and no one has been surprised since.", lesson: "A version written on the sheet is a promise you can keep." },
    "s1-end-teach": { kind: "end:life", title: "The teaching office", text: "Other offices come to learn the process. Some of them are better at it than you, and you say so in public.", lesson: "Teaching spreads the check further than any one seal can." },
    "s1-end-contract": { kind: "end:life", title: "The contract that held", text: "The clause outlasts the job. Years later a new tool arrives, and the first thing it is asked to do is to name its version.", lesson: "Write the rule down before the tool needs it." }
  } },
  S2: { start: "s2-start", nodes: {
    "s2-start": { kind: "start", title: "The self-service portal", text: "A developer offers a portal: design the power connection and the fire plan, and it is approved in a day. The utility inspection normally takes eight weeks.",
      choices: [
        { label: "Use the portal", to: "s2-portal", fx: { safety: -1 } },
        { label: "Ask for the inspection", to: "s2-inspect", fx: { safety: 1, weeks: 8 } },
        { label: "Ask the authority for a named reviewer on the portal's form", to: "s2-hybrid", needs: { trust: 2 }, fx: { trust: 1, weeks: 2 } }
      ] },
    "s2-portal": { kind: "page", title: "Six months on", text: "The fire authority finds the sprinkler flow was sized on a self-certified number. The building is already occupied.",
      choices: [
        { label: "Recall the building for inspection", to: "s2-knot", fx: { trust: 1, safety: 1, weeks: 4 } },
        { label: "Say the portal approved it", to: "s2-deny", fx: { trust: -3, fairness: -1 } }
      ] },
    "s2-inspect": { kind: "end:small", title: "Slow was the cheap option", text: "The inspection finds a load mismatch the form would have missed. The building opens eight weeks late, and it works.", lesson: "The inspection was the public duty. The form could not carry it." },
    "s2-hybrid": { kind: "page", title: "A named reviewer", text: "A reviewer from the authority reads the portal's numbers and signs them with a name and a licence number.",
      choices: [
        { label: "Accept the named sign-off", to: "s2-knot", fx: { fairness: 1 } },
        { label: "Ask for the full inspection after all", to: "s2-inspect", fx: { safety: 1, weeks: 8 } }
      ] },
    "s2-deny": { kind: "end:trap", title: "The form said yes", text: "The fire authority asks who approved the sprinkler flow. The answer is a portal. The question moves to a court.", lesson: "If nobody answers for the form, the public does." },
    "s2-knot": { kind: "knot", title: "The public duty", text: "Other developers copy the portal. The authority asks who answers for its numbers, and what the public gets for the saving.",
      choices: [
        { label: "Propose a paid, named inspector for every portal file", to: "s2-end-named", needs: { fairness: 2 }, fx: { fairness: 1 } },
        { label: "Sample the portal's files with the authority", to: "s2-end-audit", needs: { trust: 2 }, fx: { safety: 1 } },
        { label: "Keep the portal as it is", to: "s2-end-next", fx: { safety: -2, trust: -1 } },
        { label: "Take a job in the authority's inspection team", to: "s2-end-inspector", fx: { safety: 1, weeks: 2 } }
      ] },
    "s2-end-named": { kind: "end:life", title: "The named inspector", text: "Every portal file has a named person behind it now. The saving is smaller than promised, and nobody has been hurt by a form since.", lesson: "A saving that is paid for by a name is worth keeping." },
    "s2-end-audit": { kind: "end:life", title: "The sample audit", text: "Each quarter the authority checks a sample of portal files on site. Two in ten need changes, and the changes are made.", lesson: "A sample on site finds what a form cannot." },
    "s2-end-next": { kind: "end:trap", title: "The next fire", text: "The portal is copied across three districts. One winter a block of flats loses its fire cover, and the forms are all in order.", lesson: "Order on the form is not safety in the building." },
    "s2-end-inspector": { kind: "end:life", title: "Inspector again", text: "You spend your career on the other side of the form, walking buildings that were approved by a portal and finding what it missed.", lesson: "The person who walks the building is the last check that cannot be copied." }
  } },
  S3: { start: "s3-start", nodes: {
    "s3-start": { kind: "start", title: "The ground has moved", text: "Robots are building a shell at night. The survey was done in a dry month. A rain event has changed the ground.",
      choices: [
        { label: "Stop the crew until a person signs", to: "s3-stop", fx: { safety: 2, weeks: 2 } },
        { label: "Let the crew continue to the plan", to: "s3-silent", fx: { safety: -2 } },
        { label: "Ask the owner for one named person on every night shift", to: "s3-night", needs: { trust: 2 }, fx: { trust: 1, fairness: 1 } }
      ] },
    "s3-silent": { kind: "end:early", title: "A silent failure", text: "A wall moves 40 millimetres overnight. Nobody is on site, and the sensor log was never read.", lesson: "The failure was silent because nobody owned the sensor." },
    "s3-stop": { kind: "page", title: "The steward at the gate", text: "The union steward arrives: the night shift was not in the contract. The lender wants the draw released.",
      choices: [
        { label: "Agree a human-review hour", to: "s3-knot", fx: { fairness: 2, trust: 1 } },
        { label: "Argue that a robot is not a shift", to: "s3-argue", fx: { trust: -2, fairness: -2, weeks: 4 } }
      ] },
    "s3-night": { kind: "page", title: "One named person", text: "The owner agrees to name one person awake for every night shift. The person has authority to stop the crew.",
      choices: [
        { label: "Take the rota to the crew", to: "s3-knot" },
        { label: "Ask the crew to vote on the rota", to: "s3-knot", fx: { fairness: 1 } }
      ] },
    "s3-argue": { kind: "end:trap", title: "The argument", text: "The union files a stop. The argument goes on for four weeks while the ground does what the survey did not show.", lesson: "A contract that cannot say what a robot is leaves nobody in charge." },
    "s3-knot": { kind: "knot", title: "The night and the contract", text: "The lender, the union and the robots each want the decision. Each of them thinks the others will carry the risk.",
      choices: [
        { label: "Write a human-review hour into every contract", to: "s3-end-human", fx: { fairness: 1 } },
        { label: "Keep the fast lane and trust the sensors", to: "s3-end-lane", fx: { safety: -2 } },
        { label: "Build in daylight only, slower", to: "s3-end-day", fx: { weeks: 6 } },
        { label: "Invite the regulator to review the robots' plans", to: "s3-end-ally", needs: { trust: 3 }, fx: { trust: 1 } }
      ] },
    "s3-end-human": { kind: "end:life", title: "The human hour", text: "Every site you build on has one named person awake in the night. The robots build faster, and nobody sleeps through a silent failure.", lesson: "One named person in the night turns a silent system into one that can be answered for." },
    "s3-end-lane": { kind: "end:trap", title: "The dark lane", text: "The fast lane runs for two years. One night the sensors fail together, and the building keeps going to the last instruction.", lesson: "A lane with no owner is the dark system, however fast it is." },
    "s3-end-day": { kind: "end:small", title: "A daylight building", text: "Slower, quieter, and checked by eye each morning. The neighbours sleep, and the building is one of the few that people visit to see how it was done.", lesson: "Slow can be the better design, if it is chosen." },
    "s3-end-ally": { kind: "end:life", title: "The regulator's ally", text: "The regulator's reviewers learn the robots' plans from you. Your sites are the ones they send other builders to see.", lesson: "A regulator who understands the machine is safer than one who fears it." }
  } }
};
