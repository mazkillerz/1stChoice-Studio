# Video editor on the shared engine (branch claude/ve-editor)

## What's New card
### The Video editor keeps your clips at full quality
type: improve
Your clips now go into the finished video straight from the original file, at their own speed (30 or 60 frames) and their own loudness. The video is made beside your work: keep editing while the little counter runs, then tap Save. Saving to the team sends your clips too, so a partner can open the project on another phone and finish it.

## For the lead
- sw.js shell: nothing new from this branch beyond `assets/video-engine.js`, `assets/video-jobs.js/.css`. `assets/vendor/mp4-muxer.js` is no longer loaded by anything: take it out of the sw.js list, then move it to `_archive/`.
- `tests/run.mjs`: rows for `tools/video*`, `assets/reel-export.js`, `assets/reel-project.js`, `assets/video-engine.js`, `assets/video-jobs.js` → add `video-editor-engine`.
- `C.saveDesign` gets `play:{blob,dur,w,h}` from the Video editor, only when `C.videoSave` exists.
- SKILL.md / README: the recorder way is gone; the Save sheet no longer shows a time estimate (the counter shows the time left); the cover picture button moved into the Save sheet.

## Engine additions (assets/video-engine.js)
- `sources[].len`: seconds a source is on screen from `start`; outside it `get(key)` is null and its decoder is closed. `sources[].blob` / `audio[].blob`: a file the engine doesn't keep (brand-kit clip, old `m…` clip).
- `pcm` may be a function `(startOf)=>{L,R}`; `startOf(key)` = the real first frame's time, so the sound lines up with it.
- `sound(id,{screen,blob})` = whole decoded sound; `still(vid,t,{blob})` = one exact frame of the original.
- The decoded-sound cache tells the small copy and the original apart (a preview made first would have left its sound in the final file).
- `video-jobs.js`: after "Leave" the browser no longer asks a second time, and videos waiting in line stop too.

## Lessons
- Clips one after the other: round each clip's start to the output frame grid, or a frame shows twice or is skipped.
- Tests: ffmpeg `-ac 1` on float sound makes stereo 3 dB louder; use `pan=mono|c0=c0`.

## Not done
- Photos and sounds in a project still stay on the phone that added them; clips added before this update too (add them again to share them).
