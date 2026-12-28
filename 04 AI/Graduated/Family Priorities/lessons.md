# Family Priorities: lessons

- **Test gestures with real touch, not only the mouse.** A swipe built on pointer capture passed every mouse test and failed on touch, because the child element's implicit touch capture fires `lostpointercapture`, which bubbles to the card. Check `e.target === card`. A CDP `Input.dispatchTouchEvent` script reproduces it in headless Chromium. Start the touch on the card title, not near the edge buttons.
- **Write the contract before splitting work across agents.** Four agents built four modules in parallel from one written API contract and they fit together first time.
- **A public Pages URL is case-sensitive in its path.** `…/Family-Priorities/` answers 200; the lowercase `…/family-priorities/` answers 404. Check the link with the repo's exact name.
- **Pages can answer 404 for a few minutes after it is switched on.** The repo says Pages is on at once, but the first deploy takes time. Retry before deciding it is broken.
- **Check the published copy from its own root.** Serve the clone's folder, not the nursery, so a missing file shows up before the owner finds it. The one-line README a new repo starts with is replaced, not kept.
- **Read names in the published copy with care.** A list name can be a place. Reword it in the published copy and say so in the checklist.
