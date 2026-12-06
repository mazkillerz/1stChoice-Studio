# Save round (6 Dec 2026): team saving that works on every phone

Owner's brief: "fix the saving to team system overall… on iPhone… sometimes they're saving, it's not saving. It's loading, then nothing happening." 10 sessions, owner-directed (the save system instead of the backlog pick; 2.65.0 is Simplify-numbered: the full sweep runs there).

## What was found (read the code + a fake Supabase that runs the REAL cloud.js: `tests/_supa.mjs`)
1. **Sign-in lock without end.** supabase-js guards the saved sign-in with `navigator.locks` and waits for it with no limit (`_acquireLock(-1)`) before EVERY request (storage and REST call `getSession()` first). Safari freezes background tabs; a frozen tab that held the lock blocks every save in the open tab forever. Fixed with `safeLock` (cloud.js): 4 s, then this tab's own queue.
2. **Uploads had no limit** (by design, so a big photo on slow data could finish). Safari parks a page's uploads when the share sheet / another app takes over; a parked fetch never settles. Fixed: uploads go through XHR (`xhrFetch`), stopped after 25 s without progress (45 s waiting for the reply), then tried once more.
3. **config.js / cloud.js race.** Both load side by side and run in arrival order; cloud.js read the settings once at start. Fixed with a lazy `CFG` proxy.
4. Smaller: `toBlob` that never answers (Safari out of canvas memory) → 20 s cap; `img.decode()` silent → 4 s cap; `isMember()` read a failed check as "not on the team" in `ensureMember` → `checkMember`.
5. One team save at a time (`teamQ`) means ONE hung save blocked every later tap: with 1–4 fixed, every step now ends.

## Plan (one version each; main shipped its own 2.59.0 (Got Talent) during the round, so the save round is 2.60.0 onward)
- 2.60.0 the hangs above + progress words (`saveWord`) + `save-ios` suite. **done**
- 2.61.0 the team upload runs WHILE the share sheet is open (not after it), so it is usually done before the person leaves; Simplify-numbered: full sweep at the round's end.
- 2.62.0 coming back to the page mid-save (from the share sheet's Instagram / the lock screen): "Still sending…" and a stalled save picks itself up.
- 2.63.0 team outbox: a save that could not finish is kept on the phone (IndexedDB, with its photos) and sent by itself when the connection is back; a new design gets its id before the first try, so a retry never makes a copy.
- 2.64.0 outbox on Home / Saved ("Waiting to send"), Send now.
- 2.65.0 Create + Video on the same outbox and early start.
- 2.66.0 one place for every save message; full sweep + pattern review.
- 2.67.0 the other cloud writes (Redraw cover, Saved rename/collections/delete, team assets) get the same limits and words.
- 2.68.0 Settings → "Check team saving": sign-in, read, a tiny upload + remove, speed; a local log of the last saves; Copy report (for the owner to send).
- 2.69.0 iPhone memory: free big canvases before uploading, HD can pictures (10 MB PNGs) on slow data, home-screen app sign-in.
