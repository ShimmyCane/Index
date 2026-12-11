# Smoke Test (headless browser check)

Purpose
Check that a nursery web app actually runs in a real browser before anyone calls it done: every page loads, no JavaScript errors, the layout fits the screen, the main controls work (including touch), and the numbers on screen are right. Screenshots go to the scratchpad so they never reach the repo.

When to use
- After any change to a page, before a commit, and before saying "it works".
- For every new app, as its first check after the MVP.
- Anything that renders (3-D, SVG, canvas, printable sheets).

Input
- Project folder (under `03 Projects/`), and the pages to test (from its `CLAUDE.md` or `schematic.md`). If none is given, ask.
- Optional: the test hooks the page exposes (for example `window.__m3dViewer.viewState()` or `window.FishGame.debugSetSize`). Read them from the code; do not guess.

Setup
- Use the pre-installed Chromium and Playwright. `require('playwright')` works from any folder. Do not run `playwright install`.
- Launch with `chromium.launch({ args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })`. Without the GL flags, WebGL scenes render blank. Only if a project pins another Playwright version, add `executablePath: '/opt/pw-browsers/chromium'`.
- Write the test script in the scratchpad (not in the project). Run it from there.
- Screenshots go to the scratchpad, e.g. `<scratchpad>/shots/<project>/`. Never into the repo.

Steps
1. **Load every page from `file://` first.** A double-click is how Jimmy uses most of these. ES module imports fail there; use classic scripts (see the pool, "File-based pages").
2. **Three screen sizes per page:** 1180 × 820 (iPad landscape), 768 × 1024 (iPad portrait), 390 × 844 (phone). For each one:
   - collect `pageerror` and `console` errors; the page must have zero;
   - check no horizontal scroll: `document.documentElement.scrollWidth <= window.innerWidth`;
   - find the element that overflows if it fails (Growth: a long select widened a 390 px header to 478 px);
   - take a screenshot and look at it.
3. **Touch.** Make a context with `hasTouch: true`. Taps and drags use `page.touchscreen` or `Input.dispatchTouchEvent` over a CDP session (`context.newCDPSession(page)`). Two-finger pinch uses two `touchPoints` that move apart or together. Check the page does not scroll while drawing or dragging.
4. **Controls.** Click or drag each main control, then read the result from a value the page exposes, and assert the number (for example, dot count equals solution count). Visual checks alone are not enough.
5. **Settings and errors.** Open the ⚙️ drawer. Turn Show errors on and off. Check the error panel is at the bottom and that the gear does not cover a control.
6. **Reload.** Reload the page and check the saved state comes back (settings, the last item, drafts).
7. **Print**, if the app prints: `page.emulateMedia({ media: 'print' })`; the gear and answers must not appear.
8. **Cache-bust** when a change is not showing: add `?v=<timestamp>` to the page URL.
9. **Contrast (added 2026-11-22, from tastemaker's WCAG check).** For each text element, read its computed colour and the background behind it (walk up to the first non-transparent background). Compute the WCAG contrast ratio. Required: 4.5:1 for text under 24 px, 3:1 for large text (24 px, or 18.66 px bold) and for icons and control borders. Run it in light and in dark mode (`prefers-color-scheme` and `data-theme`). Report every pair that fails, with the element selector. This is a calculation, not taste: a palette that passes can still look poor, so say that.
10. **Control states (added 2026-11-22, from dembrandt's six-state list).** For each main button, check six states: rest, hover, active, focus (keyboard or `:focus-visible`), disabled, and loading if the control triggers work. Each state must look different, and disabled must not be clickable. Check the focus ring is visible on the pastel background. Touch devices have no hover, so judge hover only on desktop.

11. **Lessons to apply (added 2026-12-11, with the lessons index).** If the project's `schematic.md` has a "Lessons to apply" section, check each id listed there:
   - Read the one-line rule for the id from `04 AI/<Project>/brief.md`, then its full text with `grep -A4 "^### <ID> " "04 AI/lessons_index/details.md"`.
   - Turn the rule into one assertion or one visual check, and run it in the steps above. Examples: a phone-width check for a layout lesson, a zero-error check for a logging lesson, a rolled-back test for a database rule.
   - Record each id in the report as one of: **passed**, **failed** (with the element or output), or **not applicable** (with the reason). A lesson with no reason to skip is not "not applicable".
   - An id with no check is a gap to report, not a pass.
   The lessons section of the report is a table: id, check, result.

Gotchas (from the Playwright note and past runs)
- `selectOption` and `click` wait for visibility. A control inside a closed drawer times out: open the drawer first, or set the value with `page.evaluate`.
- Some emoji do not render headless (⏸ shows as a box). Use inline SVG for any icon that must read on every device.
- The Make 3D viewer orbits on pointer drag (about 0.008 rad per pixel): move in steps while the button is down, then screenshot.
- Software GL is slow: give 3-D pages a longer timeout, and do not time them against the 2-D pages.
- `net::ERR_TUNNEL_CONNECTION_FAILED` for a Supabase or other outside host is the sandbox proxy, not the app. Name the host in the report and classify it as environment. A real app error still blocks; an outside request the sandbox can't reach does not, provided the page works without it (Fishes: the proxy may block `supabase.co` from the browser).

First real run (Expansion Wars, latest `origin/main`): three sizes, no overflow, title screen rendered at phone width, only the proxy message above. The check ran in about a minute.

Report
- Pages tested and sizes; errors (with the message and file); overflows (with the element); screenshot paths in the scratchpad; the assertions and their results.
- What was not tested: real iPad, real finger or Apple Pencil, sound on device, real sign-in, print on paper. Say so every time.
- If a check failed, reproduce it first, fix only what it needs, and show the same check passing.

Rules
- Zero console errors is the bar. A try/catch that hides an error is a bug to report, not a pass (Fishes: an NPC draw error was hidden for a while).
- Never call a visual change done without looking at the screenshot.
- Keep test scripts out of the project unless the project keeps a `tests/` folder for them; then add the script there and say so.

## Added 2026-11-23 (from the planning review page)
- **Wide tables in a grid column.** A table inside a grid column makes the column grow, so the whole page scrolls sideways at phone width even though the table's own wrapper scrolls. Check step 2 catches it: if `scrollWidth` is larger than `innerWidth`, look for a grid column without `minmax(0, 1fr)`.
- **After a merge, repeat the phone check on the live Pages address once**, not only on the local file. The live page is what Jimmy reviews.
- **Links in the ⚙️ drawer:** open the drawer, read the link's `href`, and confirm the target file exists. A link to a page can pass the file check and still fail to open from the drawer if the path has spaces (encode them as `%20`).
