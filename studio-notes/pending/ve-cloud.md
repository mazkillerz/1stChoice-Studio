# ve-cloud (videos in the team cloud, storage)
**Lead must do:** apply `supabase/migrations/20261225120000_videos.sql` (additive, safe to run twice; checked on a local Postgres 16 with stand-in tables). Check queries are at its end. Until then videos say they can't be kept in the team yet; everything else works.

**What's New (team):** *Team storage in Settings.* Settings → App now shows how much of the team's storage is used and how many more videos fit. Studio tells you on Home when it gets close to full. Nothing is ever deleted.

**sw.js shell:** no new files (cloud.js, config.js, studio.js changed).
**run.mjs:** add `video-cloud` for assets/cloud.js, assets/config.js, tests/_supa.mjs, tests/fakecloud.js and supabase/migrations (about 1.5 min).

**Lessons**
- `sniff()` reads every `ftyp` file as a voice note; a video needs `sniffVideo` (`prepare(file,{what:'video'})`).
- A copy made smaller is never the same bytes twice, so its pieces carry a key; never resume by size alone.
- Upload progress was one global (`upProg`); a background video has its own per path (`pathProg`), so the Save sheet's percent stays right.
- PART (20 MB) must never change: stored videos are cut by it.
- fakecloud flags: `fakecloud-novideo`, `fakecloud-storage`, `fakecloud-videodelay`, `fakecloud-videocalls`, `fakecloud-playfail`. _supa knobs: `failPath`, `noVideo`, `usedBytes`.

**Storage plan:** 1 GB holds about 10 one-minute videos at 80 MB each. `storageLimit` in assets/config.js must change if the plan does.
