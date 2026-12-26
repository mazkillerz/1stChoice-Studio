# Video everywhere: progress log (25 Dec 2026)

Owner's brief: use videos in every design by himself (Got Talent example). Parts: 1 video as a layer, 2 controls (trim, sound, loop), 3 video slots in templates,
4 export + saving, 5 storage, 6 everywhere (phase 1 stories/posts/templates/Video editor, phase 2 the Board). Locked: quality rule, never delete, back up first, free tools only.
Start state: Studio **3.71.0** (0f44a88). Lead branch `claude/zealous-lovelace-nflj56` (port 8080). Previous round: `studio-notes/board-cleanup-round.md`.
**Resume:** read this file + `studio-notes/video-engine.md` (the contract), `git worktree list`, `git branch -a --list '*claude/ve-*'`. Only what was pushed to the lead branch survives a new container.

## What was there (audit)
- Video editor (`tools/video*`, `assets/reel-*.js`): timeline, coded reels, own clips (kept on the device only), MP4 by WebCodecs. Weak: clips read by seeking a `<video>`, always 30 fps, 12 Mbps, no AAC where the browser has no encoder (iPhone before iOS 26), blocks the page.
- Create and the Board: Konva, `kind:'image'` layers with crop, corners, photo slots. Tool pages: photos drawn on a canvas. No video anywhere.
- Cloud: bucket `studio` (private, 25 MB a file, pictures + voice only), 128 MB used of 1 GB (free plan; 50 MB a file is the plan's own cap, 5 GB traffic a month).

## Decisions
- One engine `assets/video-engine.js` (`StudioVideo`) on Mediabunny (MPL-2.0, vendored): exact frames from the ORIGINAL file → canvas → H.264 High + AAC. ffmpeg.wasm only when the browser has no H.264 encoder.
- A video layer IS an image layer (`imgId:'vid:<id>'` + `vid:{…}`): crop, corners, slots, undo, copy and layers work as they do for photos.
- Cloud: files ≤ 1080 on the short side go up byte for byte, in 20 MB parts (no re-encode). Bigger ones (4K) get one 1080 copy for the cloud; the phone that has the original always exports from the original.
- The editor plays a 540 copy (proxy). Team mates download the proxy; the original only when they export.

## Plan
| # | Work | Branch · port | Effort | Status |
|---|---|---|---|---|
| 1 | Engine, proxy, export, quality test | lead · 8080 | high | **done** (engine, export pill, `video-engine` + `video-quality` tests) |
| 2 | Cloud: `videos` table, upload in parts, storage meter in Settings | ve-cloud · 8081 | medium | **merged**, migration applied (backup `private.backup_storage_buckets_20261225`; 262 designs, 326 files the same after) |
| 3 | Create: video layers, controls, slots, Got Talent, save | ve-create · 8082 | high | **merged** |
| 4 | Video editor on the engine | ve-editor · 8083 | medium | **merged** |
| 5 | Saved, calendar, Post now, team assets | ve-hub · 8081 | medium | **merged**, `video-e2e` = template → team → partner gets the MP4 |
| 6 | Story tool pages | ve-tools · 8083 | medium | **merged** |
| 7 | Phase 2: Board | ve-board · 8082 | high | **merged** |
| 8 | Review, What's New, skill, main | lead | high | **done** |

## Log
- 25 Dec: audit done, plan written.
- 25 Dec: engine, cloud (migration applied), Create, Video editor, hub, Board, story tools merged. Reviewer found 15 points: all fixed except an old cached copy of Studio (everyone reopens it once).
- 25 Dec: 246 suites: 235 passed first. After the fixes only `calendar`, `bsr-series`, `calpick`, `simplify245`, `highlight` fail, the same on the version before (3.71.0); `bc-live` flakes on both. 3.72.0–3.74.0 on main.
- 26 Dec: 3.74.1: the owner's Android could not save 11 files (Chrome shares at most 10 files / 50 MB): those go to the downloads now.
- 26 Dec: 3.74.2 series kit saves; 3.75.0 Got Talent vouchers, rules, two stories + 4 assets (from the pages the owner confirmed; the ticket and rosette are our own drawings, the Canva ones were stock with a watermark). Spelling fixed: استخدام, الأول إلى.
- 26 Dec: 3.76.0 five photo stories (Gemini scenes from the owner; the real label warped over the AI one, whiskers removed from the cat). Templates dec26-photo-*, scenes dec26-ps-*.
- **Left:** the phone list in `studio-notes/owner-checklist.md` (real iPhone + Android, a first real upload to the team); those five old suites; photos and sounds of a Video editor project still stay on their phone; storage plan.
