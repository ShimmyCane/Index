---
name: see-more-projects
description: Add a "See more projects" link near the bottom of an app's settings, pointing at the ShimmyCane category page the app belongs to. Use when asked to add the see-more-projects link, or to link an app back to its category.
---

# See more projects

People are sent straight to one app, so each app links to the other projects in its category. It does not link to the full home page.

## 1. Pick the category

| Category | Page |
|---|---|
| Architecture | https://shimmycane.github.io/Index/categories/architecture.html |
| Family | https://shimmycane.github.io/Index/categories/family.html |
| Games | https://shimmycane.github.io/Index/categories/games.html |
| Learning | https://shimmycane.github.io/Index/categories/learning.html |

Use the page that lists this app. If none does, or you cannot read the pages, ask the owner which category it is. Do not guess. Do not use the Nursery page unless the owner says so.

## 2. Add the link

- Text: **See more projects**.
- Place: in the settings panel (⚙️), near the bottom, **just above the version**. If there is no version there, put it last. If the app has no settings panel, ask before adding one.
- Open in a new tab (`target="_blank" rel="noopener"`), so work in the app is not lost.
- A plain link in the app's own style, at least 44 px tall to tap.

```html
<a href="https://shimmycane.github.io/Index/categories/CATEGORY.html" target="_blank" rel="noopener">See more projects</a>
```

If the app has several pages with their own settings, add it to each.

## 3. Finish

- Follow this repo's own before-merge rules: version bump, cache-busting query strings, version log.
- Check in a headless browser at phone, tablet and laptop widths: the link shows, the address is right, no page errors.
- Open a draft pull request. The owner merges.
- If a ticket asked for this, reply on it with the pull request.
