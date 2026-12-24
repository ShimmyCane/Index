# Plan for 2.1.0

2026-12-24. Follows the owner's answers in `../convo/convo v1.2.md`: from a blank page, new tables, nothing live until it is finished.

## Rules
1. **1.7.0 is never touched:** not its folder, not its tables, not its data on a device. 2.1.0 reads them once, to bring the projects over.
2. **Every `@1.7.0` scenario still works,** except what the owner left behind (rain, sag, animation, splats).
3. **No build step,** and it opens from a file.
4. **The code rules** are in `contract.md`. `node tools/check_architecture.js` checks what a script can.
5. **As quick as 1.7.0 or quicker,** measured beside it on the same machine.

## Steps

| # | Step | Done when |
|---|---|---|
| 1 | Foundation: the rules, the document, the command list, the tables, the contract | Tests pass; the security test of the tables passes |
| 2 | Four builders at once: saving, board, drafting, screen | Each one's tests pass, on the real page |
| 3 | The lead joins the parts and reads all of it | Every test passes; the architecture check passes |
| 4 | The checker runs both versions against the scenarios | Every finding is fixed or listed |
| 5 | The owner looks at the finished thing, then it is merged | The owner says yes |

## Agents

| Who | Does |
|---|---|
| Lead | Foundation, talk, AI, documents; joins the parts |
| A | Saving, files, projects, bringing 1.7.0 over |
| B | Board, painting, prints, 3-D |
| C | Tools, drafting, CAD file, sections, bubbles, stacks |
| D | Bars, panels, icons, help, keys, phone, the tracker |
| Checker | Compares with the archive. Reports, does not fix |

They share one folder; each has its own files (the table in `contract.md`). Only the lead commits.

## Risks

| Risk | Guard |
|---|---|
| Harm to saved work | Old tables are read only; new tables refuse an older copy; no row can be deleted; "Save a copy" |
| Work done in 1.7.0 after the move is missed | Said on the page: the two do not share new work |
| "Same as before" is not | The archive runs beside the new page |
| Slower on the iPad | A headless test cannot prove it. The owner's iPad decides |
