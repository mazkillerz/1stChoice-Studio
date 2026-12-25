# Videos around the hub (Saved, calendar, Feed, Team assets)

## What's New card (plain words)
**Videos play right in Saved.** A design with a video shows a small ▶ with its length. Tap it to watch, with sound. In the calendar, tap the picture to play it.
- **Post now** makes the video for you: it counts, you can cancel, then Share.
- **Save video** in a design's menu works in the background. Keep using Studio.
- **Team assets** now holds video clips too: add one, name it, tag it, reuse it. "Put away" never deletes.
- A tall video is offered as a Reel when you add it to the calendar. You can still pick Story or Post.

## Ship
- sw.js shell: `assets/video-play.js`, `assets/video-play.css`.
- run.mjs row: `video-hub` for assets/video-play.*, render.js, batch.js, calendar.*, feed.*, teamassets.*, series.js, search.js, studio.js, video-jobs.js.

## For the other tools
- `Studio.vidBadge(d,{sm})`, `Studio.playVideo({path|url|id,poster,title,actions})`, `Studio.planFormat(d)` (d = {tool, format, video:{w,h}}): use it for the format passed to `Studio.planDesign`.
- `StudioTeamAssets.open({video:true,onPick})`: a clip arrives as `{type:'video',vid}`; without `video:true` a host never sees clips.
- `StudioRender.design(d,stop,max,onPage,{still})`: `out[i].kind` is 'image' or 'video'; onPage(pg,pages,part,isVideo). The frame must offer `renderer.kind(pg)` and `renderer.video(pg,{onProgress,signal})`; onProgress takes 0..1 or {pct}.
- `StudioVideoJobs.start({run})` may return `note` with its files: shown at the end (what was left out).

## Lessons
- Call `video.load()` inside the tap before waiting for the link: a phone then lets that element start with sound. When it still refuses, show a big play button, never a silent video.
- A file for the share sheet after a long render needs a fresh tap: say "Your video is ready" and keep the button.
- A toast at the bottom covers a sheet's main button: while something counts there, say it in the sheet instead.
- ZIP: put the File itself in the ZIP's Blob and read it in pieces for the check sum, so a big MP4 is never whole in memory.

## Wording to approve
None in Arabic. English only: "Put away", "Use the first 60".
