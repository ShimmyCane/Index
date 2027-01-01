# My Curiosities: lessons

## 2026-12-22, the tutor's first round

- **Absence of evidence is a finding.** Almost nothing in the repos records what a child said or wanted. Interests had been read out of project names, which a parent chose. Say "not recorded, ask" instead of filling the gap.
- **Mark every statement about a person: said, seen or guessed.** With a source and a date. It made the thin profiles honest, and showed which one was nearly empty.
- **One shared sign-in means the database cannot tell a parent from a child.** Put working notes in tables with no browser access, not behind a policy the shared login can pass.
- **A role check beats `authenticated using (true)`.** If anyone can create an account, "signed in" means nothing.
- **Rehearse a migration with its seed on a local Postgres, twice.** The second run finds what is not re-runnable. Weaken one rule on purpose to prove that the test can fail.
- **A tool that asks the owner to confirm needs the owner there.** It timed out with nobody watching. Say so before calling, and check afterwards that nothing was half done.
- **One source for a list that appears in three places.** `topics.json` builds the index, the palace and the SQL, so they cannot drift.
- **Check a public ticket for what it points at,** not only for names. A ticket saying "remove the private file at..." is a map to it. Tell the owner directly.
- **Long-running helpers should save as they go.** Seven stopped at once on a usage limit; the ones that wrote their report in pieces lost little.
- **Check links on the live site.** Two links in a graduated repo looked wrong in the code and were 404 on the page.
- **A queue that sends to a database needs one sender at a time.** Two quick taps would have sent one answer twice and dropped another. Test fast taps against a slow pretend server.

## 2026-12-22, second round: live database, 20 Questions, notes to repos
- **Prove a bulk load with fingerprints.** Counts can match while text differs. Compare a hash of the sorted rows on both sides.
- **Ask a new tool early whether it works here.** Saving a plugin to the account does not work from a cloud session; it goes as a file with a Save button.
- **Verify a stale-record claim against the code before a ticket.** Count the sheets or scenarios, open the folder.
- **Per-person wording stays in the database.** The public page carries only a general set; tailored questions never enter the repo.

## 2026-12-25, privacy clean-up
- **Ask where the owner wants to keep a thing before removing it.** Copy it to its private home and compare the copies, then clear the public one.
- **Deleting a file does not remove it from git history.** Rename the old repo, make it private, and publish a clean copy with fresh history under the old name. The owner keeps everything.
- **Recheck the live state before repeating an old finding.** Another session may have changed it.
- **Explain git in plain words, one step at a time,** and say first that the owner keeps access.
- **Sort tickets by who can read them.** A note that locates something personal goes to the private tutor notes; a public issue holds only work that is safe to read.

## 2026-12-25, becoming the caretaker
- **A ticket nobody can see is not a request.** Tickets were filed in 14 learning repos and none of those repos had a skill that reads them. Check the reading end before writing more.
- **A checkup that only lists grows.** Items rolled over whole between two runs. Close the old list first and ask for five decisions at most.
- **Let a script collect and a model judge.** Scanning 14 repos took 21 seconds and no tokens.
- **Commits show where we worked, not what the family opens.** Do not call a repo "often used" from its history.

## 2026-12-28, the first sessions in other repos
- **Say "do not push to main" in the prompt.** A session was started with a branch name set, and its record still showed `main` as the target. Check the branch after it starts.
- **Read the diff, and also what the session chose to leave.** One left something the ticket was meant to remove, in a code comment, and reported it as code. The report was honest; the ticket was not finished.
- **Pair each deletion with the habit that caused it.** Old recordings piled up because a written lesson said to keep every set. Change the rule in the same pull request.
- **Check that a research session can reach its sources before starting it.** The network settings blocked every research site and the session stood still for an hour at a permission prompt. Open two or three of the sites first, then start.
- **Tell a session which tools it does not need.** Two prompts nobody was there to answer (reading the environment, scheduling a check) stopped it. Name them in the first message.
- **Check a research note against the paper, not the abstract.** The sampled numbers were right; one group in a study was mislabelled, and one comparison the paper made was left out.

## 2027-01-01, scrubbing five app repos
- **Keep the daily-use apps apart from the ones still settling.** The first got a deeper review of code and data; ask which is which before judging them.
- **Archive a working copy with the database disconnected.** A V1 folder that still holds the address and key can write to live data.
- **Review what the cheaper agents hand back against the live data.** Their fixes held up; one count that differed from mine turned out to be right.
- **A database approval prompt can time out.** Read the state afterwards and say what was not applied.
