# Save round (6 Dec 2026): team saving that works on every phone

Owner's brief: "fix the saving to team system overall… on iPhone… sometimes they're saving, it's not saving. It's loading, then nothing happening." 10 sessions, owner-directed (the save system instead of the backlog pick; 2.65.0 is Simplify-numbered: the full sweep runs there).

## What was found (read the code + a fake Supabase that runs the REAL cloud.js: `tests/_supa.mjs`)
1. **Sign-in lock without end.** supabase-js guards the saved sign-in with `navigator.locks` and waits for it with no limit (`_acquireLock(-1)`) before EVERY request (storage and REST call `getSession()` first). Safari freezes background tabs; a frozen tab that held the lock blocks every save in the open tab forever. Fixed with `safeLock` (cloud.js): 4 s, then this tab's own queue.
2. **Uploads had no limit** (by design, so a big photo on slow data could finish). Safari parks a page's uploads when the share sheet / another app takes over; a parked fetch never settles. Fixed: uploads go through XHR (`xhrFetch`), stopped after 25 s without progress (45 s waiting for the reply), then tried once more.
3. **config.js / cloud.js race.** Both load side by side and run in arrival order; cloud.js read the settings once at start. Fixed with a lazy `CFG` proxy.
4. Smaller: `toBlob` that never answers (Safari out of canvas memory) → 20 s cap; `img.decode()` silent → 4 s cap; `isMember()` read a failed check as "not on the team" in `ensureMember` → `checkMember`.
5. One team save at a time (`teamQ`) means ONE hung save blocked every later tap: with 1–4 fixed, every step now ends.

## What shipped (one version per session)
- 2.60.0 the hangs above + progress words (`saveWord`) + the `save-ios` suite.
- 2.61.0 the team save starts while the share sheet is open (`beforeShare`).
- 2.62.0 back from the background with a lost reply: wait for the page and the connection (`backAndOnline`), try once more, same id.
- 2.63.0 team outbox in IndexedDB (`outboxPut/Drop/Flush/Auto`); stable ids (`newDesignId`); kept saves sent by themselves.
- 2.64.0 Home's "N designs not sent yet" bar + list sheet (Send now, Remove with confirm).
- 2.65.0 Create + Video on the same outbox; Create's team save side by side with its share sheet; offline member fallback.
- 2.66.0 write-ahead: every save is in the outbox before it is sent; a 5 s heartbeat (`beat`, fresh 15 s) so a page left mid-save is finished by the next page and never twice.
- 2.67.0 Settings → Check team saving (`assets/savecheck.js`, `C.checkUpload`) + `studio:savelog` (written by `teamSend`); `savecheck` suite.
- 2.68.0 Saved: "Not sent yet" cards (cover from the outbox blob) that open the same sheet.
- 2.69.0 `hdWait`: counted HD picture wait with a 60 s limit (`window.STUDIO_HD_WAIT` in tests), then words, never a lower quality; home7 waits for the picture's tick (the team save can now finish first).

## Still open (backlog)
- The other cloud writes (Redraw cover, Saved rename/collections/delete, team assets) do not have the outbox; they have the same time limits through cloud.js.
- iPhone memory: free big canvases before uploading; real-device check on the friend's iPhone with Settings → Check team saving → Copy report.
