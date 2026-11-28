# Data Checks Workflow

How to keep corrupt or poisoned data out of a project: values from the browser, from an imported file, from the database and from a reviewed file. Use it with `database workflow.md`, which covers setting up the tables. Run it whenever a page takes data from people, from files or from another device.

The rule: check at every place data comes in, and drop what fails, never draw it. A check that only runs in one place is not a check.

## The five places

| Place | What it does | Massage Map example |
|---|---|---|
| 1. Browser, on every read | Keeps only values that pass the rules. Stored values from this device are checked when the page loads. | `js/validate.js`: `MM.cleanAdjust`, `MM.validSpotId` |
| 2. Browser, on import | Checks each entry of an imported file. Lists what was applied and what was refused. Never applies a whole file blindly. | Settings → Import positions (JSON) |
| 3. Build | A script refuses to build a reviewed file with an unknown name or an out-of-range value. | `make_positions.py` (data/positions.json → js/positions.js) |
| 4. Database | Constraints on the table itself: ranges, types, and foreign keys to the names table. Holds even if the browser is bypassed. | Migration 005: nudges within ±200; foreign keys from `mm_adjust` and `mm_choices` to `mm_parts` |
| 5. Test and CI | Feeds poisoned input to the rules and fails the build if any is accepted. Runs the rolled-back SQL tests in order. | `tests/validate.js`; the family SQL rehearsal in `massage-map-check.yml` |

## The rules, in one place

Write the rules once, in the browser validator, and mirror them in the build script and in the database. When one changes, change all of them, and the test in step 5 will fail if they drift.

For each field, decide:

- **Type:** a finite number, a short text, or a name from a known list. Refuse `NaN`, `Infinity`, booleans, arrays and objects where a number is expected.
- **Range:** a minimum and a maximum. Refuse anything outside, do not clamp it silently.
- **Name:** a plain pattern (letters, digits, dots, underscores) and, where it points at another table, a check that the name exists.
- **Object keys:** from an imported file, refuse keys such as `__proto__`. Check the keys against the known names; never copy them blindly into an object.
- **Text:** plain text only. Never render stored text as HTML (`innerHTML`); use `textContent`.

Massage Map's current values:

| Field | Rule |
|---|---|
| `dx`, `dy` (plate units) | finite number, between −200 and 200 |
| `s` (dot scale) | finite number, between 0.4 and 3 |
| spot name | `^[a-z0-9_.]{1,80}$`, and present in `mm_parts` |

## Adding a new field

1. Add its rule to `js/validate.js` and a case to `tests/validate.js` (one good value, several poisoned ones).
2. If it is in a reviewed file, add it to `make_positions.py` with the same rule.
3. If it is stored in the database, add a check constraint, and a foreign key where it points at another table. Write the rolled-back test first; it must show the bad values refused (`check_violation`, `foreign_key_violation`) and the good ones accepted.
4. Add the migration's test, migration, verify and re-run steps to the CI rehearsal, in order.
5. Record it in `database.json` (the table's `files` and `notes`) and in the schematic.

## Testing

- `node tests/validate.js` runs the browser rules on poisoned input and checks the reviewed file builds. It runs in CI.
- The rolled-back SQL test must show every bad value refused before the migration is applied.
- The smoke test (`node tests/smoke.js`) confirms the page still loads with an empty baseline.

## Do not

- Do not trust a value because it came from the family, the database, or a file someone else made.
- Do not clamp a bad value into range. Refuse it, and say so.
- Do not store personal details, emails or keys in data files, to pass a check. A check is not a reason to add them.
- Do not write a check that only runs in the browser and call the data safe.

## Linked from

- `02 Refs/Workflow/database workflow.md`, step 4: design the tables with these checks.
- `02 Refs/Skills/start_project.md`, step 7: when a project takes data, read this guide with the database guide.
