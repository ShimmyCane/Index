# Before every merge (all nursery pages)

Jimmy's rule (2026-12-14): every change to a nursery page gets these steps before it is merged, so a device shows the new build at a glance.

1. **Bump the version** in the app's own version line (for example `Sing.version` and `build`) and set every script and stylesheet link on the page to the same `?v=` value. Links that keep an old number let a phone run old code. Check with `grep -o "v=[0-9.a-z-]*" index.html | sort | uniq -c`: one value only.
2. **Change the page's background tint slightly** (one colour variable, for example `--paper`), so Jimmy can see at a glance that the new build loaded. Keep it close to the last one; never change the ink or the layout for this.
3. **Add a line to the project's version log** (`version log.md` in the project folder): version, build, tint, and what changed in plain words.
4. **Run the smoke test** (phone, tablet and laptop widths, no errors) and say what was not checked (a real device, a real child's voice, a live sign-in).
5. **Then merge.** The change is small and reviewed, so it can merge straight away; a larger draft stays a draft.

Projects with a version log: Athena's Sing Along, now `sing/version log.md` in `ShimmyCane/Athena-s-Piano-Companion` (graduated 2026-12-21). Add others when they get one.
