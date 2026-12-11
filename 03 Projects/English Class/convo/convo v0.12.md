# English Class: convo v0.12

Jimmy (2026-12-11), answers:
1. **Merge the automatic sync (PR #327): yes.**
2. **Keep the family sign-in on the device across reloads: yes.**

## What this does
- After sign-in, a renewed sign-in token (a refresh token) is kept in the device's storage. The page renews it when it loads and every 50 minutes, so the family does not sign in again after each reload.
- Sign out clears it.
- The email and password are still not stored. Only the renewed token is kept.

## Risk, for the record
- Anyone with access to this device's browser storage can use the sign-in until it is signed out. On a shared device, sign out when finished.
