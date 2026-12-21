# Family Priorities: lessons

- **Test gestures with real touch, not only the mouse.** A swipe built on pointer capture passed every mouse test and failed on touch, because the child element's implicit touch capture fires `lostpointercapture`, which bubbles to the card. Check `e.target === card`. A CDP `Input.dispatchTouchEvent` script reproduces it in headless Chromium. Start the touch on the card title, not near the edge buttons.
- **Write the contract before splitting work across agents.** Four agents built four modules in parallel from one written API contract and they fit together first time.
