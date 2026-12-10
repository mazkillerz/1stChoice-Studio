# Lessons

What worked, what failed, and process tweaks. Newest session first.

## Scoreboard (self-score at the end of every session; see the skill's Reflect step)
| Session | Version | Quality (1–5) | Speed (1–5) | Owner-reported issues after the previous release | Taste checks | Do better next time |
|---|---|---|---|---|---|---|
| team assets round | 3.24.0 | 5 (`share-assets` 36/0 first full run: share sheet → add flow, photo kept until added, signed out, drop on a computer, 360x640) | 5 | 0 | pass | Seed IndexedDB the way the service worker writes it to test a share flow without the worker; filter Chrome's vibrate intervention from console-error checks |
| team assets round | 3.23.0 | 5 (`teamassets-edit` 29/0 with the real remover; writing it found a live bug since 3.21.0: a tap in Touch up bubbled to the library's `[data-mode]` handler and reset Logo/Strength/taps — fixed, with a check that fails on 3.22.0) | 4 | 0 | pass | A `data-*` attribute used as state (`data-mode`) must not collide with a delegated handler's selector: scope handlers to their own container and grep for the attribute name before adding it |
| team assets round | 3.22.0 | 5 (edge error measured against ground truth per fixture before and after: photo 0.139→0.114, paper logo 0.133→0.107; `cutout-pro` 93/0) | 4 | 0 | pass | Put numbers on an image change (error vs truth, halo, lost) before looking at pictures |
| team assets round | 3.21.0 | 5 (`cutout-touch` 25/0 four runs in a row; found Chrome dropping the tap after a quick stroke) | 4 (two debug loops on dropped taps) | 0 | pass | Any paint or drag surface gets a non-passive `touchmove` preventDefault, or the next tap is lost |
| team assets round | 3.20.0 (Simplify) | 4 (full sweep green, but it caught my own regression: a picked ground inside a frame was kept; fixed before the merge) | 3 (the sweep hit the 30-min background limit at 197/222 and needed a second run) | 0 | pass | Run a sweep longer than 30 min in two halves; rerun every mapped suite after the LAST algorithm edit |
| marathon (50 sessions) | 2.70.0–3.19.0 | 5 (every release a new suite; merges only on green `--changed` runs; full sweep at the end) | 4 (context ran out twice; marathon.md's Resume protocol picked up each time) | 0 | pass | Release entries need their `## ver · date` heading (3.3–3.9 lost theirs: release.py adds it now); a new test that "passes" against a page that does not exist (brand.html) proves nothing: assert the page loaded |
| save round | 2.69.0 | 5 (`save-ios` 52/0; HD wait bounded with words, no quality drop) | 5 | 0 | pass | Every await on the save path needs a limit and a sentence; grep for bare awaits in save() first |
| save round | 2.68.0 | 5 (`savecheck` Saved cards; a page load sent one waiting design by itself, so the test counts relatively) | 5 | 0 | pass | Tests around the outbox must expect auto-send at any page load |
| save round | 2.67.0 | 4 (`savecheck` 41/0; one unexplained flake in 7 runs) | 5 | 0 | pass | Give the owner a diagnostic they can send instead of guessing at one iPhone |
| save round | 2.66.0 | 4 (`save-ios` 48/0; the full sweep caught home7-save racing the early team save) | 4 | 0 | pass | When an order changes (team before picture), grep the suites for waits on the old order |
| save round | 2.60.0–2.65.0 | 5 (a fake Supabase that runs the REAL cloud.js found the endless sign-in lock, no-limit uploads and the config race) | 4 | 1 (iPhone saves spinning) | pass | Test the real network client, not only the fake API, for anything about hangs |
| round 8 | 2.57.0 | 4 (`hl-profile` 17/0; a phone shot showed the new pop-up broken by Home's `.see-all` class, which had also broken All slides since it was built) | 5 | 0 | pass | Prefix every new class with its module; grep studio.css for a class name before using it |
| round 8 | 2.56.0 | 5 (`cal-make` 29/0, reuses the idea mechanism: per-tab key, draft field, link on the first team save) | 5 | 0 | pass | Generalise a working mechanism (ideas → posts) instead of building a second one |
| round 8 | 2.55.0 (Simplify) | 4 (`simplify255` 15/0, `igframe` 32/0; full sweep run on the round head) | 4 | 0 | pass | Measure sheets again after each Simplify: sliders were the next biggest rows |
| round 8 | 2.54.0 | 5 (`create-fonts` 14/0 first try) | 5 | 0 | pass | Pair features that share a UI (Page colours → Page fonts) in back-to-back sessions |
| round 8 | 2.53.0 | 5 (`old-words` 12/0 first try; read-only, cached by updated_at) | 5 | 0 | pass | Prefer a client-side, read-only backfill over a migration when the data can be derived |
| round 8 | 2.52.0 | 5 (`create-colors` 19/0, independent census of colours in the test) | 5 | 0 | pass | Count the expected state independently in the test, not with the app's own function |
| round 8 | 2.51.0 | 5 (`cal-copy` 22/0 first try; `calendar` updated for the new menu row) | 5 | 0 | pass | Grep suites for exact menu-row lists before adding a row |
| round 8 | 2.50.0 (Simplify) | 4 (`simplify250` 16/0; the full sweep found 3 suites typing into the now-folded #hex: test-side fixes) | 4 | 0 | pass | When a control gets folded, grep suites for `.fill(` on it, not only for taps |
| round 8 | 2.49.0 | 5 (`igframe` 27/0; phone shots at 390 light + 360 dark before the suite) | 5 | 0 | pass | Shoot 360 dark early when adding a top-bar button |
| round 8 | 2.48.0 | 5 (`idea-draft` 20/0; `--changed` 117 suites green) | 4 (each `--changed` run took ~21 min: merged in batches after that) | 0 | pass | Batch merges: one `--changed`/`--all` run on the newest head covers several versions |
| round 7 | 2.47.0 | 4 (`simplify245` 61/0 with heading checks; `--changed` run at release) | 4 (an idea (Carousel panorama) was dropped on reading the code: it already existed) | 0 | pass | Grep a tool for the feature before planning it |
| round 7 | 2.46.0 | 5 (`cal-move` 23/0; `--changed` 21 suites green; a phone shot caught the old `.drop` clash that no suite saw) | 4 (two debug loops: fixed `bar.offsetParent` is null, a drop below the last day) | 0 | pass | Never use a bare one-word class (`.drop`) for a state: prefix it with the module (`cal-drop`) |
| round 7 | 2.45.0 (Simplify) | 5 (full sweep 168 suites: 167 then 168 after a test-side fix in `cutout-pick`, red on main; contrast + tapscan clean) | 4 (one engine option, `fold:N`, shortened three sheets; three older suites needed "tap More first") | 0 | pass | Grep every suite for taps on the choices a change hides before the targeted run |
| round 7 | 2.44.0 | 5 (`feed-move` 27/0 first try; `--changed` 14 suites green) | 5 (drafted while the 2.43 run was going, applied in one step) | 0 | pass | Draft the next session's patch as a script while a long run holds the tree |
| round 7 | 2.43.0 | 4 (`idea-make` 32/0; `--changed` 123 suites: two red were red on main since 2.36.0 and were fixed) | 4 (cloud.js in the diff pulled in 123 suites, 21 min) | 0 | pass | Check main's own red suites at the start of a round |
| round 6 (overnight) | 2.33.0–2.35.0 | 4 (every builder suite green; merged branch re-run per merge; screenshots of each merged screen caught Saved names still cut) | 4 (10 parts in ~3 h with 6 sonnet builders, 3 at a time) | 10 parts in the owner's brief (work lost, editor panels, Back, voice player, Ideas bars, Saved ⋯/titles, What's New, Home preview, alignment) | pass | Treat every owner note as app-wide from the start (now a skill rule); screenshot each merged screen before release. |
| round 5 (1–10) | 2.18.0–2.26.0 | 4 (each release `--changed` green or a load-only timing red re-run green alone; three test-side fixes: a row opened twice, a duplicated `.cal-home-post`, `.st-ind` now on Home too; new suites plantabs, calspeed, ideas-thread, home2, instantplan, ideas-unread, search-plan, today-fresh) | 4 (6 builders in waves of ≤3 + an integration copy so release tests never ran on a tree being edited; the owner's six sessions live in ~2.5 h) | 0 known about 2.17.0 | pass | A new copy of a shared class (`.st-ind`, `.cal-home-post`) breaks every suite that queries it unscoped: scope test selectors to their page from the start |
| round 4 | 2.10.0–2.17.0 | 4 (two full sweeps with `--all`: 2.10 139/140 then 140 after fixing `templates`, red on main since 2.5.2; 2.15 143/144, the one red a load crash that passed 3/3 alone; contrast and tapscan clean; every release `--changed` green) | 4 (8 builders in 3 waves of ≤3, ten releases in one session; one lead edit wiped taste.md and was caught before push; two merges needed a Settings / run.mjs resolve) | 0 | pass | Never rewrite a notes file with a string-index edit: use line-by-line edits and check `wc -l` before committing |
| round 4 | 2.9.0 | 4 (feed 26/0 incl. 360 + desktop; `--changed` 10 suites green) | 5 (builder done in ~13 min; one run.mjs conflict, keep both) | 0 known about 2.8.0 | pass | Builders on the same file (calendar.js) stayed conflict-free by keeping one in a new module with a marked hook |
| round 4 | 2.8.0 | 4 (post-now 52/0; `--changed` 80 suites, 79 green, `saveflow` crashed at start under load 12 and passed 43/0 alone) | 4 (builder ~25 min; the lead's Simplify cuts rode along unannounced until 2.10.0) | 0 known about 2.7.0 | pass | Run `--changed` with builders paused or JOBS=2: load 12 made a suite crash at launch |
| 63 | 2.7.0 | 4 (new `pagedlayout` 25/0 light + dark at 390/360; `--changed` before merge; before/after phone shots from a worktree of HEAD) | 5 (two backlog items in one pass, no subagents needed) | 0 known about 2.6.0 | pass | A paged tool's Quick start input exists only when the tool is pinned: pin it in the test first |
| 62 | 2.6.0 | 4 (new `lastlayout` 27/0 light + dark; `--changed` before merge; phone shots of the new banner in both themes caught a 108px banner over the design, cut to a 52px pill) | 5 (one feature + its UI in one pass, no subagents needed for a change this size) | 0 known about 2.5.3 | pass | Check how an existing pattern looks on a phone before reusing it (the draft banner already covered the preview top) |
| team notes round | 2.5.0 | 4 (`--changed` before merge; new `resave`; What's New rebuilt with its suite; shots of Home + look in both themes) | 4 (root cause of the duplicates found by reading the kind logic + the live data in minutes; 2 builders in worktrees) | 0 reported about 2.4.2; this round answers 5 team notes | pass | Read the real data first (SQL) before designing a cleanup: only 1–3 suspect rows existed |
| plan round | 2.4.0 | 4 (`--changed` before merge; new `calpick`, `ideas` 70, `kpis` 36; shots of every changed screen in both themes) | 4 (two sonnet builders on new files + lead on hub/calendar/save; everything asked shipped in one session) | 4 (Save preview, tick pill, posts as stories, second filter row) + the preview look rejected | pass | Measure sheets with Phone + Team and on small previews before release: both owner bugs only showed in that state. |
| round 3 | 2.3.0 | 4 (owner asked for light testing, but merging publishes, so `--changed` ran once before the merge: 111 suites, 11 red, then all green; 3 real bugs caught after merging: a history step cancelling a page load, Saved jumping to the top when a pop-up closed, the Team group not refreshing; the other reds were old suites still on the old Save flow or the old Done behaviour) | 3 (5 builders + lead hit the 5-hour limit after ~2.5 h; two builders cut off minutes before done, the lead finished their merges and test updates) | 2 (Back/Done in the editor; saves reaching the team with no choice) | pass (35/35) | Run 3 builders, not 5; after a flow change grep every suite for the old taps before the merge; apply Supabase migrations while the owner is in the chat |
| mega round | 1.54.0, 1.55.0, 2.0.0 | 4 (each release swept in full with `--all`: 1.54 100 suites, 1.55 111, 2.0 see release; every red traced: a hub-offline race, a brand hex in a new css, a test comparing fields the pack move changed; 17 builders, all with their own suite) | 3 (two 5-hour limit stops: 6 builders + tests at once is too many; 3 at a time worked; ~15 merge conflicts, all "both sides appended") | 1 (the "saves another version" report, fixed in 1.54) | pass | Run 3 builders at once from the start; give later builders a note when data moves (packs); one registration list per hook point (design menu, Settings, Home rows) so parallel features don't collide |
| 55–61 | 1.46.0–1.50.0 | 4 (each release `--changed` green or only known load flakes, rerun green alone; 1.50 full sweep 82 of 83 suites green, the one red = `draw-edges` load flake, tapscan clean; two app fixes by the lead: Home font wait, offline team check) | 4 (released seven versions in one lead pass after the limit reset; a Create font fix was tried, measured and reverted) | 0 | pass | Measure a suspected flake fix against the old code under the same load before keeping it (the Create font wait did not change the 1-in-8 rate) |
| 53–54 | 1.44.0 + 1.45.0 | 5 (1.44: `--changed` all green; 1.45 full sweep: 77 suites all green in 18 min, tapscan clean; simplify45 + toolfix43 new) | 4 (lead ran the sweep itself instead of waking the Simplify session, saving usage) | 0 | pass | Combine small finished branches into one release when the numbering forces it; run the sweep from the lead |
| 52 | 1.43.0 | 4 (font-ready 8/0 incl. a new hanging-fonts check; the pixel flake was an app bug: Save drew before the font stylesheet was in) | 3 (the shared usage limit stopped three sessions mid-round; main moved on meanwhile, so the round was renumbered) | 0 | pass | Run at most two helper sessions at once; one 12 s cap for a whole wait, not one per step |
| 51 | 1.40.0 | 5 (full sweep 80 runs: 79 then 80 green after a test-side video fix; contrast + tapscan clean; simplify40 34/0 new; three cuts) | 4 (the 19-min sweep waited for wave 1) | 0 | pass | Open sheets with a real tap in shot scripts; take "before" shots from the base |
| 50 | 1.39.0 | 5 (select-swipe 38/0; 38 suites green at release) | 5 (first to finish, ~13 min) | 0 | pass | Repaint state, never the list, while a finger is down on it |
| 49 | 1.38.0 | 5 (highlight-product 63/0 with a pixel hash against the old file; 27 suites green) | 4 (one test decision needed the lead) | 0 | pass | A template that needs lazy data loads it in the start sheet's previews: check the lazy-load tests when adding one |
| 48 | 1.37.0 | 4 (create-render 47/0; one code bug and one timing flake fixed before the report; the suite had its own port hard-coded) | 5 | 0 | pass | Default every new suite's BASE to :8080, whatever port you test on |
| 47 | 1.36.0 | 5 (board-stickers 57/0; found and fixed an old Board paste bug) | 4 | 0 | pass | Shoot the first build sooner (the sticker tile blow-up showed only in the shot) |
| 46 | 1.35.0 | 5 (full sweep: 65 suites, contrast clean, tapscan clean; new suite simplify35 23/0; fixed the flaky stickers pixel check, red once on main) | 4 (the 2-at-a-time sweep was too slow and was restarted at 4 at a time on the branch head) | 0 | pass | Start the full sweep with JOBS=4 on the branch head once the cuts are in, not on main first |
| 45 | 1.34.0 | 5 (new suite tplteam 24/0 by a sonnet helper on the first run; `--changed` at release) | 5 (both items in one pass; notes and the pattern review written while the helper tested) | 0 (no owner reports since 1.33.0 known) | pass | Read a truncated line in full before calling it a bug (a `cut -c` made run.mjs look broken) |
| 44 | 1.33.0 | 5 (flip 72/0 incl. old designs pixel-identical; emoji-stickers 32/0 with a held-back file proving Save waits) | 5 (parallel; fit 1.31's loader on the first try after one lead note) | 0 | pass | Name the globals another session reads before changing how a file loads |
| 43 | 1.32.0 | 5 (continue-clear 32/0 new; saved-find 65/0, alltools-cam 89/0) | 5 (first of the round to finish, ~12 min) | 0 | pass | Propose Arabic words in the notes and leave brand.js alone until the owner approves |
| 42 | 1.31.0 | 5 (create-stickers 56/0; found two Create bugs by tapping through for the before shots) | 5 (parallel) | 0 | pass | Check new tap areas in the Add sheet at 360px by eye too |
| 41 | 1.30.0 | 5 (full sweep 65/65 green, 3252 checks; contrast + tapscan clean; simplify30 27/0 and fails 16 on main; two flaky suites fixed) | 5 (cuts shipped while the main baseline ran in the background) | 0 | pass | Grep every place that draws a control when a rule about it lands (hub dialogs missed the quiet Done for 15 versions) |
| 40 | 1.29.0 | 5 (backgrounds 66/0, Plain proven pixel-identical against the base; `--changed` 22 suites green) | 5 (one parallel session, done in ~25 min) | 0 | 35/35 pass | Check that a save flow needs a real photo before writing the save test |




## Team assets round (10 Dec 2026, 10 sessions 3.20.0–3.29.0; owner: "10 improve studio sessions, mostly the team asset adding", the remover must keep the inside)
- The owner's real problem was a default, not an algorithm: Clear inside areas was ON. Turning the default round (keep every enclosed area, tap to clear one) fixed it with one switch less. Check defaults before tuning maths.
- An enclosed area can still be background (a picked ground inside a frame): anything the person marked as ground (picks, seeds) is outside by definition. `cutout-pick` caught it only in the full sweep.
- Chrome on a phone treats a quick drag as a fling and drops the next click for ~150 ms; a non-passive `touchmove` preventDefault on the drawing surface fixes it (6/6). Tool pages and Create were already fine (5/5).
- Photo mode is slow because of the model, not the maths: keeping the model's outline per picture (`key`) made Strength and taps ~5x faster.
- Background runs stop at 30 min: split a full sweep (it was 197 of 222 suites when stopped).

## Round 8 (29 Nov 2026, 10 sessions 2.48.0–2.57.0; owner: "Improve studio 10 sessions")
- Ten sessions in one go: a release run (`--changed` ~21 min, `--all` ~45 min) per version would have been 4+ hours of waiting. Each version still got its own commit, changelog entry, suite and shots, but the merges to `main` were batched: 2.48.0 alone, then one full sweep on the newest head covering 2.49–2.57. Run the sweep in `/home/user/studio-int` (:8090) so the main checkout stays free for the next session.
- The full sweep is where folded/hidden controls bite: three old suites typed into the #hex input that 2.50.0 moved behind More colours. Grep suites for `.fill(` and taps on anything a Simplify hides.
- `.see-all` (Home's See all link: inline-flex, accent colour) also styled the tool pages' All slides pop-up, which used the same class: title hidden, slides cut off, unnoticed since it was built. Only a phone shot of the new profile pop-up showed it. Same lesson as `.drop` in round 7: never reuse a bare one-word class.
- Two Create features sharing one entry point (Page sheet → Colours / Fonts on this page) were each ~20 minutes: a sheet with a list + a second sheet that returns to it via `onClose`.
- A read-only, device-side backfill (words of old designs, cached by `updated_at`) solved a data gap without a migration or the owner's approval.

## Round 7 (29 Nov 2026, 5 sessions 2.43.0–2.47.0; owner: "Improve studio 5 sessions")
- Owner-directed content sessions (2.36–2.42) merged with `create` and `create-import` red: the GTA VI headlines were 1080 wide with stroke + shadow (outside the page), and the import suite compared GTA VI posts that were never Claude Design boards. Fixed at their cause (narrower box, centred text looks the same) and by scoping the import suite with a reason. `cutout-pick` was red too (waited for a hidden `[data-add]`, the 2.33 lesson again).
- A change to `assets/cloud.js` maps to ~120 suites (21 min at JOBS=4): fine once per release, but draft the next session meanwhile instead of idling, and never edit served files during the run.
- Hold-to-drag on touch worked first try with one pattern (Feed, then the calendar): pointer events + a 320 ms hold + a non-passive `touchmove` that only prevents while lifted + eat the next click. CDP touch events drive it in tests.
- A global `.drop` (the photo drop zone, `position:absolute;inset:0`) matched the calendar's and the Ideas board's drop state since they were built: desktop drag covered the page with a grey box. Only a screenshot showed it. State classes are module-prefixed now (`cal-drop`, `id-drop`).
- `offsetParent` is null for a `position:fixed` element: use `getClientRects().length` to ask "is it shown".
- Simplify by measurement again: sheet heights at 390 pointed at Highlight (1357) and a Product grid of 213 brand pictures (7000+ px) that grew silently as the owner's packs added assets. A generic engine option (`fold:N`) fixed all four grids; the long-term fix is grouping (#80).

## 2.7.0 (14 Nov 2026, Mazoon session: Same layout for paged tools, slim offers)
- Paged tools skip restoring saved values in `KEY` (`if(!PG)`), so their shared settings (`global` fields: Ring, colours, dots) were never remembered; keeping only the `global` fields in the last layout fills that gap without copying one cover's word onto every cover.
- Copying extras onto several pages needs fresh ids per page (the same renaming `dupPage` does), or two pages share one layer entry.
- A fresh plain open after a save shows the draft offer, not Same layout (the offer waits for the draft line to be hidden): test the offer through Quick start, the real path.
- `.mini.queue-go` (blue outline text) would have beaten `.mini.solid` on the same button (equal specificity, later rule): drop the variant class when a button changes look.

## 2.6.0 (14 Nov 2026, team session: Same layout as last time)
- Tools already remembered words and look per tool (`KEY`); the real gap for "repeat last" was the layout (layers, extras, photo looks). Read what the engine already stores before designing a "remember" feature.
- Layers get default entries (`{dx:0,dy:0,k:1,color:null,hidden:false}`) as soon as they are drawn, so "has the person moved anything" must ignore default values (`realLayers()`), not count keys.
- Quick start writes a draft at once (`draftId` set), so "fresh story" is `!design && !want && !preset`, not `!draftId`.
- Reusing `.banner` as-is put a 108px box over the top of the design on a phone; one phone shot found it before any test did.

## Round 1.43.0–1.50.0 (5–7 Nov 2026, lead; owner: "Improve studio 10 sessions bug improvements please", then "Continue all sessions")
- Ten version sessions planned as bug-fix rounds per area; eight helper sessions ran, the lead did the rest. Four or five at once used the shared 5-hour limit in ~55 min and three stopped mid-turn; two had pushed finished work, one had pushed nothing. Lesson: two at once, push every fix.
- `main` moved during the wait (another session shipped 1.41.0/1.42.0). The round was renumbered at release: 1.43 save fixes, 1.44 Board + video, 1.45 Simplify + tool pages, 1.46 hub, 1.47 Create, 1.48 queue, 1.49 drawing, 1.50 Simplify.
- Lead review caught two things the sessions' own suites missed: a per-step font cap that allowed 30 s, and Home waiting for brand fonts (found because `home7-saved` / `select-swipe` went red at release). Run the hub suites when module-level `studio.js` changes.
- Open load flakes for the next session (backlog): `create-render` 3880 px (1 in 8), `draw-edges` old-vs-new pixels (about 1 in 4, fonts proven identical), `batch-saved` ZIP once.

## 1.36.0–1.39.0 (sessions 47–50, parallel round of five with a lead)
- Worked: four sessions at once plus the Simplify one started when the first finished; all four reported within ~25 min, releases one after another in order with one `--changed` each (9, 42, 27, 38 suites).
- Worked: scopes by file kept merges conflict-free (only `home()` was shared, by two distant blocks).
- Failed: a suite written on a helper port (`create-render`, :8082) failed in the lead's run on :8080. Rule: every suite defaults to :8080 and reads `BASE`.
- Failed: `contrast.mjs` read its URL only from argv, so inside `run.mjs` on another port it reported 0/0 (fixed in 1.40.0).
- Lesson: a hidden render frame of an autosaving editor must drop its draft id after opening, not only skip its own save (1.37.0).
- Lesson: a name clash inside one IIFE breaks the whole Board script; `node --check lab/<file>.js` catches it in a second (1.36.0).
- 1.40.0: measure each sheet's scroll height at 390 first (one number per sheet): it pointed straight at the longest (Collage 1522, Highlight 1363, Carousel 1292).
- 1.40.0: shot scripts open sheets with `pg.tap`, not `el.click()` from `evaluate` (a programmatic click leaves keyboard-style focus, and the focus ring looks like a bug).
- 1.40.0 sweep: `video` arrow-key check failed alone too; the touch drag before it left the timeline coasting (test-side, fixed by waiting for time to settle).
- Lesson: in Board, Escape after a colour pop has closed clears the selection; tests must not press Escape "to be safe" (1.36.0).

## 1.35.0 (session 46, Simplify + pattern review)
- Worked: shooting the tool and hub screens at 390 and 360 first; the cuts came from the shots (More tab one row shorter, the list/grid switch with one tool), not from the backlog.
- Worked: "before" shots straight from the sweep's worktree of `main` on :8081 while it ran.
- Didn't work: the sweep at JOBS=2 did 9 suites in 20 min (would pass the 2-hour limit); at JOBS=4 the other 58 took 17 min. Only `share` failed under load, as before.
- Watch out: hiding a block's only content (Text styles with nothing saved) leaves an empty flex item with a gap: hide the block itself.
- Pattern review: lessons for sessions 16–31 and scoreboard rows 11–30 moved to `_archive/lessons sessions 16-31 (2026-11-04)/`; five durable rules went into the skill's test tips; the test-map gap line found `continue-clear` and `create-stickers` missing from the skill table (added).

## 1.34.0 (session 45, team: team template stars, search → Recently used, Skip wording)
- Worked: a search entry can carry its own `opened()` hook (search.js calls it before navigating, also for a new-tab open), so the hub marks Recently used without search.js knowing about templates.
- Worked: keeping `data-star` for brand templates and adding `data-tstar` for team ones left tplfav untouched.
- Watch out: Create's template search walks every `.cr-tw`; a wrapper without `[data-tpl]` (team cards) must be skipped, or a search hides it.

## Round 1.29.0–1.33.0 (30 Oct 2026, lead)
- Four sessions at once + the Simplify one started after 1.29.0 shipped: no usage pause (the 5-hour limit showed a warning near the end). Wave 1 finished in 12–32 min; 1.30.0's full sweep took ~80 min and set the pace.
- Test-merging the finished branches on top of `main` while 1.30.0 ran meant the final release was mechanical: one predicted one-line conflict (TOOLS rows: 1.30 blurbs + 1.32 `quick`), resolved by a script prepared in advance.
- Passing one session's contract to another (1.31's `CR.stickersReady()` globals → 1.33's lazy loader) before either finished avoided the only real cross-session risk.
- Never `pkill -f http-server` from a shell whose command line contains the same words: it killed the release shell once (skill tip, still easy to forget).
- The combined run caught the one thing no single branch could: 1.32's camera button on New place / Cinematic rows cut 1.30's new one-line descriptions at 360px (simplify30). Fixed by shortening the two lines. Always run the combined `--changed` after the last merge, not only per branch.
- A session that sends "done" before reading the lead's answer to its own question: fold the answer in at merge, don't wait.

## Older sessions (1–39)
Sessions 32–39 (1.21.0–1.28.0) and scoreboard rows 31–39 were moved to `_archive/lessons sessions 32-39 (2026-11-05)/lessons.md` at the 1.45.0 pattern review; their durable rules are in the skill.
Sessions 16–31 (1.5.0–1.20.0) and their scoreboard rows were moved to `_archive/lessons sessions 16-31 (2026-11-04)/lessons.md` at the 1.35.0 pattern review; their durable rules are in the skill. Sessions 1–15:
Folded into the skill (Repo notes, Testing, Engine gotchas) and `taste.md` at the 1.10.0 pattern review. The full text is in `_archive/lessons sessions 1-15 (2026-10-28)/lessons.md`. Still worth a line here:
- Check that a backlog finding still holds before picking it (0.2.0, 1.11.0: #20 had been handled since 1.4.0).
- Board: panel/seg clicks within 250 ms merge into one undo step; wait ≥ 400 ms in tests (0.4.0).

## Round 4 (15 Nov 2026, 2.8.0–2.17.0)
- Three sonnet builders at a time with one shared brief file (`brief-common.md` in the scratchpad) + a short per-topic brief worked: 8 builders, no usage stop, each with its own suite. Builders that did not own `VERSION`/`sw.js`/changelog left the lead nothing to untangle but list conflicts in `run.mjs` (HUB_SUITES, MAP rows): a tiny "union the list" resolver did each one in a second.
- Two builders on one file (calendar.js) stayed conflict-free when one of them put its code in a new module with a small marked hook.
- A builder's "before" shot taken by hiding the new row is not a before shot: take it from a worktree of the base commit, or ship only the after shot.
- Check a stale backlog item before briefing it (#64 described a writer that did not exist).
- A sweep suite red on main for weeks (`templates`, since 2.5.2 changed the press scale) hides behind "known flaky": the full sweep at a Simplify release is where it gets fixed.
- A service-worker `notificationclick` must not navigate an open Studio tab (it could leave a design mid-edit): focus it only.

