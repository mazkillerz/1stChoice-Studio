# Backlog

Ranked ideas and bugs. Score = team impact + Mazoon impact + wow − effort (each 1–5). Highest first.

**Last session:** Video everywhere (25 Dec 2026, 3.72.0–3.74.0, `PROGRESS.md`). Left: try on a real iPhone and Android; photos and sounds inside a Video editor project still stay on the phone that added them; Whole photo style plays slowly in the preview; storage plan (1 GB ≈ 7–10 one-minute clips). Before that: UI/UX round (24 Dec 2026, 3.62.0–3.71.0, `studio-notes/uiux-round.md`). Before that: team assets round (10 Dec 2026, owner-directed, 10 sessions 3.20.0–3.29.0 on adding team assets and the background remover; plan and status in the lessons.md section of the same name). Before that: the marathon (8 Dec 2026, `studio-notes/marathon.md`), round 8 (29 Nov 2026, 2.48.0–2.57.0).
**Simplify session:** every 5th minor version. The next one is 2.5.0 (2.0.0 ran the pattern review and a Simplify pass over the round).

## Next up
_Video editor follow-ups (30 Oct 2026): the owner saw a blank white preview on the raw.githack.com preview link (could not be reproduced in Chromium; cross-origin pictures were one cause and are fixed; `?debug=1` lists every load and draw): check on the live site with him first. Done in 1.27.0: sound rows are one line (57 px, was 101). The Mix sheet itself is short on a phone (213 px): letting it grow taller when dragged up would show four or more. AAC export is untested on a real iPhone/Android (sandbox Chromium only has Opus). Motion blur (4 subframes) makes export ~4× slower than one frame: measure on a mid-range phone in phase 3._

| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 18 | ~~Fresh look on Board~~ done in 3.69.0; left: the lab start page | 1 | 3 | 3 | 2 | 5 | After approval. |
| 21 | Check haptics on a real iPhone (iOS 18 switch tick) and a real Android; the save tick fires after an async save, which iOS may not allow outside a tap | 2 | 2 | 2 | 1 | 5 | Needs a device. |
| 7 | ~~Background removal~~ shipped as a preview in 2.0.0 (see #54) | | | | | | |
| 14 | Board: component overrides beyond words (swap a photo or colour in one copy), and copies that follow the main's size | 1 | 4 | 3 | 3 | 5 | Follow-up to 0.4.0 components. Today only typed words are kept per copy. |
| 16 | Board: outline (stroke) on Union/Exclude combined shapes; today only Subtract/Intersect keep the bottom shape's outline | 1 | 2 | 1 | 3 | 1 | Needs a real outline path (vector boolean library) — only if asked. |
| 30 | Board flex follow-ups: wrap in row stacks, fill width for a child (price-list rows), per-side padding, a stack icon in Layers | 1 | 3 | 3 | 2 | 5 | From 1.17.0. Also: after Mazoon's OK on the preview, make flex the default (drop the toggle; keep reading `lab:flex` harmlessly). |
| 34 | Share text styles with the team (kept in Supabase next to collections) | 2 | 2 | 1 | 2 | 3 | From 1.19.0. Needs a table, so the owner's OK first. |
| 11 | ~~Second brand kit plumbing check~~ done (`brandkit`, test brand fixture with tokens) | | | | | | |

| 43 | Arabic day words in Saved search (`findDates` in brand.js): proposed اليوم / أمس / هالأسبوع, waiting for the owner's OK | 2 | 1 | 1 | 1 | 3 | From 1.32.0. English today / yesterday / this week work now. |

| 49 | Search "/" key hint: show always (built) or only until used once? | 1 | 1 | 1 | 1 | 2 | Owner's call, from 1.39.0. |

## From round 3 (2.3.0, 11 Nov 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 61 | ~~Owner approves the `team_assets` table~~ done 11 Nov 2026 (applied with his approval; row counts unchanged). Next: try Team assets on the live site with a real logo | 5 | 4 | 3 | 1 | 11 | |
| 62 | Owner's verdict on the New Studio look (flag `next`): make it the default, fold `next.css` in, archive the old bar and Saved | 4 | 5 | 5 | 2 | 12 | What's New card has the switch. |
| 63 | Full test round (owner said testing comes later): `node tests/run.mjs --all`, contrast, tapscan, taste, RTL; suites not yet moved to the new Save flow show up here | 3 | 3 | 1 | 3 | 4 | `taste`, `simplify15`, `review`, `queue`, `highlight-emoji` were being updated when the save builder stopped. |
| 64 | ~~Campaigns Save all~~ closed in round 4: Save all only saves pictures (StudioRender), it never writes team designs | | | | | | |
| 65 | ~~done in 2.12.0 (Pick the background)~~ Asset remover: coloured glows / shadows stay as a pale halo; a logo part close to the ground colour is eaten; a "tap the ground colour" picker would fix both | 2 | 3 | 3 | 2 | 6 | |
| 66 | ~~Team assets in Board done in 2.14.0~~; left: "Most used" across the team (needs a counter column); replace a picture but keep the id | 2 | 3 | 2 | 2 | 5 | |
| 67 | ~~done in 2.11.0 (badge + in-app note + notification while open)~~ Schedule reminders for planned posts (a push from the installed app at the planned time) | 3 | 4 | 4 | 3 | 8 | Needs notification permission; no server needed with the Notification Triggers fallback = check on open. |
| 68 | ~~Restock "repeat last"~~ shipped in 2.6.0 as **Same layout as last time** (one-page tools). Follow-ups: #71 | | | | | | |
| 71 | ~~Paged tools~~ done in 2.7.0. Left: Same layout for Create; a Settings switch "always use my last layout" if the team taps Use it every day | 3 | 2 | 2 | 2 | 5 | From 2.6.0. Ask the team first. |
| 72 | ~~done in 2.7.0 (`.slim-bar`)~~ Slim one-line banners for the draft and queue offers too (they cover ~108px of the preview top on a phone today, like the 2.6.0 pill fixed for its own offer) | 3 | 3 | 1 | 1 | 6 | Start fresh would become ×: a familiar button moves, so give the reason in What's New. |
| 69 | Brand kit editor in Studio (colours, fonts, phrases, logo) so a second brand needs no code | 2 | 5 | 5 | 4 | 8 | Step toward "beyond 1st Choice". |
| 70 | Video and Board save sheets on the shared Save component (three copies of the where/collection UI today) | 1 | 2 | 1 | 2 | 2 | |

## From round 4 (15 Nov 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 73 | ~~done in 2.44.0 (press-hold-drag swaps day + time)~~ Feed preview: drag tiles to reorder the planned posts (swaps their days) | 2 | 4 | 4 | 2 | 8 | From 2.9.0. Left: an Undo in the toast. |
| 74 | Brand kit editor (#69 next step): edit colours / phrases in the Brand kit page, saved for the owner to approve | 2 | 5 | 5 | 4 | 8 | 2.17.0 shows the kit read-only. Needs a table: owner's OK first. |
| 75 | Saved words for old designs: a one-off "refresh words" for designs saved before 2.16.0 (open in a render frame, save words only) | 3 | 2 | 1 | 2 | 4 | Today they get words on their next save. |
| 76 | Board: a team picture is not embedded in a Board file export and shows blank when signed out | 1 | 2 | 1 | 2 | 2 | From 2.14.0. |
| 77 | Reminders when Studio is closed would need Web Push (a server); only if the owner wants one | 3 | 3 | 3 | 4 | 5 | 2.11.0 is badge + in-app + notification while open. |
| 78 | Owner to approve UI wording from round 4 (none lands in a picture): Post now sheet, Feed "Profile preview", reminders, Brand kit lines | 1 | 1 | 1 | 1 | 2 | Listed in `studio-notes/pending/done/*.md`. |

## From the mega round (8 Nov 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 50 | Owner's OK on the previews (Team workflow, Import, Moving stories, Remove background, Live stock): switch each on for everyone by removing it from `FLAGS` | 4 | 4 | 3 | 1 | 10 | One line + drop the checks per feature. |
| 51 | Live stock: the owner adds `Access-Control-Allow-Origin: https://mazkillerz.github.io` (GET) to `location.1stchoice.cloud/api/public/locations`; then test on the live site | 4 | 2 | 3 | 1 | 8 | Studio side is built (`assets/stock.js`). Snippet in `studio-notes/pending/mega-w3-stock.md`. |
| 52 | More occasion packs: Ramadan, Eid, Winter camp (drop files into `brands/1stchoice/packs/<id>/`, see `brands/PACKS.md`) | 3 | 4 | 4 | 2 | 9 | Needs the owner's designs or a Claude Design board per occasion (import makes them layers). |
| 53 | Individual logins once the owner creates them in the Supabase dashboard: "Who's using" becomes the signed-in person; owner role from `team_members.role` | 3 | 3 | 2 | 2 | 6 | Never create accounts or type passwords. |
| 54 | Remove background: measure on the owner's real Android (first load 15 MB, ~1–3 s expected); person photos are soft on hair/fabric | 2 | 3 | 4 | 1 | 8 | u2netp, Apache-2.0. A bigger model only if a phone handles it. |
| 55 | Moving stories: preview the sound in Play; AAC on a real phone (sandbox only has Opus) | 1 | 3 | 3 | 2 | 5 | |
| 56 | Claude Design import: test with real new exports (the tests rebuild boards from shipped documents); zip64 | 1 | 4 | 3 | 2 | 6 | Inline SVG added in 2.0.0. |
| 57 | Campaign words on covers: a campaign word change shows on a design's cover only after it is opened and saved | 2 | 2 | 1 | 2 | 3 | Save all always uses the new words. |
| 58 | Brand check: a word list for "never name the types of sale points" (`rules.sale.words` in brand.js) from the owner | 2 | 2 | 1 | 1 | 4 | Check does nothing until the list exists. |
| 59 | Paid AI (image generation, captions) only if the owner later allows paid APIs | 2 | 4 | 5 | 3 | 8 | Owner said free only (Nov 2026). |
| 60 | ~~done in 2.10.0 (six suites in parts)~~ Split the >120 s suites (full, saved-versions, video-timeline, video, backgrounds, create-resize) into PARTs to bring the full sweep under 10 min | 1 | 1 | 1 | 2 | 1 | 16–25 min today on 4 CPUs. |

## UX audit findings (open)
- 2.15.0 sweep: `taste` crashed once on `page.goto(index.html?welcome=1)` with net::ERR_ABORTED under 4-way load, then passed 3 of 3 alone; if it repeats, wait for the previous page's navigation to settle before that goto.
- 2.8.0 release: `saveflow` crashed at launch under load 12 (builders + `--changed` at JOBS=3), passed 43/0 alone.
- 1.49.0 release: `draw-edges` "same pixels as before 1.49.0" fails a whole tool's group (Restock, Offer or Carousel) in about 1 run in 4 under load, then passes alone. On failure the suite now prints both pages' loaded fonts: identical, so not fonts. Next: hash per region or dump both canvases to find what differs (suspect an asset such as the HD can arriving at a different moment in the old-file page).
- 1.46.0 release: `create-render` "pixel-identical to Create’s own 2x Save" fails under 4-way load with the same 3880 px every time (1.43 and 1.46 releases), passes alone. A fixed count points at one element (likely a font not yet in for one of the two Creates). Look at it in 1.50. 1.49.0 lead: 1 of 8 runs fails under 4× `create-render` at once, with or without a font wait + re-measure in `exportFrame()` (tried and reverted), so it is not the late-font path. Next: dump both PNGs on the failing run and diff where the 3880 px sit.
- 1.43.0: a Google Fonts stylesheet that hangs (not fails) blocks the whole page from showing: `studio.css` starts with an `@import` of the interface font and pages link brand fonts in `<head>`. Offline it fails fast and is fine. If it matters, load the font CSS without blocking (`media="print" onload`) and keep the 12 s cap in `fontsReady()`.
- 1.43.0: `run.mjs` maps `studio.js` lines outside `tool()` / `home()` (e.g. `useBrand()`, `ensureFont()`, `fontsReady()`) to hub suites only; tool pages use them too, so it should add `TOOL_SUITES`.
- 1.43.0: `batch-saved` "desktop: ZIP pictures match the phone batch bytes" failed once in 12 runs under 4× load after the font fix, then 0 in 32; `font-ready` failed one unknown check once in 4 runs (Google Fonts through the sandbox proxy). Dump both files if either repeats.
- 1.38.0: Create's two emoji highlight templates make the start sheet load `highlight-emoji.js` + `stickers.js` once on the first visit (live previews); later visits use the IndexedDB preview cache (`create-stickers` 1e/1f check it).
- 1.36.0: Board-saved text styles can carry `wt` / `bf`; a tool page never shows such a style as "on" (applying works).
- 1.27.0: partly done in 1.32.0 (day words). Saved search matches name, tool and collection names only. If the team searches by date words ("yesterday") or by the words inside a design, add them to `findHit()` (one place).
- 1.21.0: Backgrounds on white are deliberately quiet (Fade is a soft darkening at the bottom). If the owner finds them too faint on a real phone, raise the light-ground alphas in `groundFx()` (one place); old designs are unaffected because Plain draws nothing.
- 1.14.0: cans were flippable as built; at release they got `noFlip:true` in the brand kit (lead decision, so a can's label never reads backwards). The owner can reverse it in `brands/1stchoice/brand.js`.
- 1.28.0: an emoji sticker in one colour (a picked colour) loses inner details such as the chat bubble's dots (same as Emoji covers). If the owner wants, draw the lighter parts as cut-outs instead.
- 1.19.0: partly done in 1.35.0 (Save this style beside Copy style, no empty styles block: one row less). The More tab is up to five rows on a phone (Reset/Hide, Copy/Paste, Paste on all text, the styles, Save this style) so the preview shrinks while it is open; if more lands in More, split it (a "Style" tab for copy/paste/styles). Shoot it at 360px too.
- 1.16.0: the Create picker's cards are wrapped in `.cr-tw` and Recently used cards are `.cr-rec[data-rtpl]`; keep both when changing the picker.
- 1.15.0: the toast's Undo is now a pill: check it still reads on the dark toast on a real phone.
- 1.17.0: Board's panel headings still use weight 800 (see #18).
- Tests: `share.mjs` fails 1–2 checks under parallel load and passes alone (seen again in the 1.13.0–1.19.0 combined run); known timing issue (service-worker wait).
- 1.11.0: owner to confirm the Did you know post's numbered lines (١ كولد برو · ٢ منعش · ٣ يصحصحك) or send real facts to approve.
- 1.10.0: Home can show "2 photos still waiting" and a Continue editing card for the same Restock job (they do different things); if the team finds two rows confusing, the waiting row could carry the unsaved story too.
- 1.8.0 release: `share` failed 2 checks (address clean after a share, pick-a-tool sheet) once in a 3-way parallel run and passed 31/31 alone: the service-worker wait is timing-sensitive under load.
- 1.7.0: Copy style on a layer whose colour is Auto copies no colour, so pasting it onto a coloured layer turns that layer back to Auto (like Canva). Watch whether that surprises anyone.
- 1.7.0: on a computer the More row now has a gap above Send back / Bring forward (it touched the row above before); same fix gave Copy/Paste style its spacing.
- 1.6.0: every queued story gets the same automatic name ("Restock – 28 Oct"); cards tell them apart by picture and time. An idea: let the name take the shop (place) when the brand kit has a list of sale points (never name the types of sale points).
- 1.6.0: `peek` "Peek fits the screen" (desktop) failed once under 4 parallel suites and passed 2 of 2 alone: a timing check; give it a wait for the open animation if it repeats.
- 1.6.0: a design opened again (used_at later than its name's date) shows its full automatic name, which can still be cut on the card; fine for now.
- 1.5.0: Saved: the chosen collection's ⋯ can sit under the row's end fade on a narrow phone; the row scrolls it into view, but check on a real phone.
- 1.5.0: drag in All tools has no auto-scroll; fine for up to ~8 pinned tools (the pinned list is at the top of the sheet). Add edge auto-scroll if someone pins most tools.
- 1.3.0: Peek opens from the picture in a design's menu (press and hold → picture). Watch whether the team finds it; a quicker way would be press and hold straight into Peek with the actions under it (changes a familiar gesture: ask first).
- 1.0.0 follow-ups: Collage's logo at default settings sits at y≈1700–1780, below the story safe line (1620); kept so old designs stay identical; decide with Mazoon whether new collages move it up. Create's story templates put the logo at the bottom 1740 too.
- 1.1.0: Carousel from photos makes slide 1 a Cover and the rest Photo + words; consider adding an End slide automatically when there are 3+ photos (ask Mazoon).
- 1.0.0: the welcome tour only opens on devices that never used Studio (owner's words: "for new devices"). Ask whether the current team should see it once too.
- 1.4.0: `tests/taste.mjs` now covers Carousel, Highlight covers and Create (first view); the note/toast monitor still only watches Restock, and the lab is not covered yet.
- 1.0.0: Templates library idea: team templates with real previews in the Team row (they use the saved thumbnail today). Favourites and Recently used shipped in 1.16.0.
- Share target (0.9.0): check on a real Android phone with Studio installed (Share → Studio appears, the sheet opens, HEIC from Samsung galleries opens in the tool). Chrome only picks up the new manifest after the installed app updates (can take a day); reinstalling forces it.
- Saved cards align their caption with the name's direction (Arabic names on the right). A grid that mixes both has captions on both sides; watch whether the team prefers one side for all.
- The Quick start note fades after 3.2 s: check on a real phone that it is long enough to read, and that Save's pulse is noticed.
- Board and the lab pages now get the interface font (IBM Plex Sans Arabic) through studio.css but keep their own 800 weights (drawn as 700); align them with the 400/500/600 scale with backlog #18.
- A saved design opened on a phone shows no "Saved design" label (`#designBar` is hidden on phones by `.panel>.banner{display:none}`); the Save sheet's switch says "Update “name” in the team" instead. Check whether the team misses the label.
- Picture-only save when signed in is now 3 taps (Save, switch off, Save); picture + team is 2 (was 3–5). Watch whether the team wants a direct picture-only button; if so add it under the Save button.
- Select mode (0.8.0): on a phone, check whether the team finds **Select** at the top right or only through press and hold → Select more. Swipe-to-tick across several cards (like Photos) would be faster for long lists.
- Inspector (layer editor) Done is still 40px tall visually; since 0.2.0 every Done has an invisible 48px hit area. Only enlarge it visibly if full.mjs stays green.
- Create: Templates already show a shimmer while loading (checked 0.2.0); only pre-rendered thumbnails would improve it further.
- Create top bar: the "Untitled design" title gets little room on a phone; check long names.
- What's New screenshots: consider WebP (smaller) once Safari support is confirmed for the team's phones (it is on iOS 14+).
- Check contrast of muted text (`--muted` #5f5b55 on #f5f4f1 ≈ 6:1, OK) on cream backgrounds in sheets.

## Done
- 1.36.0–1.39.0 (parallel round, 4 Nov 2026): Board stickers + sharp emoji + shared text styles (#26, #35) and a Board paste fix; Save pictures for Create drafts and saved Create designs (#42); team templates in Create's Recently used (#46); Product highlight Size + Position (#10); emoji highlight templates (#44); swipe to select in Saved; / key hint (#45). 1.40.0 Simplify: three shorter sheets, full sweep green.
- 1.35.0 (Simplify): More tab one row shorter on text layers, Home list/grid switch only with 2+ pinned tools, full sweep (65 suites + contrast + tapscan), stickers pixel check de-flaked, lessons 16–31 archived.
- 1.34.0 (team): stars on team templates in Create's picker (#36), templates opened from search count as Recently used, one word for Skip.
- 1.13.0–1.19.0 (parallel round, 29 Oct 2026): 1.13.0 (team) unfinished stories kept when you leave at once (the `queue.mjs` flake root cause), "N waiting" tag on tool rows, "device" not "phone" on a computer; 1.14.0 (Mazoon) Flip (#25) and Emoji highlight covers (#10 emoji part); 1.15.0 (Simplify) computer Save dock, quiet Done in sheets, `.link` text buttons, Offer camera, shorter labels, two new taste checks; 1.16.0 (team) Favourites + Recently used templates (#6), New badge off the headline, Create template `sub` lines; 1.17.0 (Mazoon) Board flex layout as a preview (#15); 1.18.0 (team) Save pictures from Saved (#5 second half); 1.19.0 (Mazoon) Text styles (#8) and Paste on all text (#22).
- 1.12.0 (Mazoon): Stickers pack (14 drawn stickers as asset layers `sticker:<id>`, Layers → Sticker, recolour/opacity/copy style/undo for free, old designs pixel-identical); fixed the empty Add an element card on a computer.
- 1.11.0 (team): Ice cold / Did you know / Your choice as finished 1080×1350 posts in Templates → Posts and search (#3); search finds Create templates by their Arabic words, and `?tpl=` behaviour locked in tests (#20).
- 1.10.0 (Simplify): 79 lines of old hub CSS removed (computed-style diff: 0 changes over 72 states); one Arabic normaliser (`Studio.normText`) for hub search and Create, Arabic digits ٠–٩ now searchable; `home7` / `polish71` split into parts; All tools camera (Carousel / Highlight from photos 4 → 3 taps); the several-photos note back to one line; tapscan counts a wrapping label as the hit area; Save all on a computer says ZIP.
- 1.9.0 (Mazoon): Save all N slides/covers ("Saving n of N" + Cancel, one share sheet on a phone, one in-browser ZIP on a computer, files `<design>-01.png`…); `quickpages.mjs` fixed (red since 1.5.0: it picked Carousel/Highlight from the + menu).
- 1.8.0 (team): photos keep waiting (IndexedDB `studio:queue:<brand>:<tool>` + `…:pos`; Home row "N photos still waiting" with ✕; tool banner Continue / Clear; a reload on the same story restores it with one-tap Save) and a quiet Skip on the ready note (3+ taps → 1). Fixed `simplify.mjs` grouping check (red since 1.5.0).
- 1.6.0 (team): Several shops in a row (`queue:true` tools: Restock, Photo story; + menu, row camera, search shortcut and share sheet take several photos); Saved cards drop the automatic date when the caption gives it, and old dates read "18 Oct" (was the 1.5.0 audit note).
- 1.5.0: + menu slimmed to 3 photo tools + New design + More tools (was the 1.1.0 audit note); All tools ordering by drag; sort sheet; Saved filters in one row; card fixes.
- 1.4.0 (Mazoon, 3 parallel helpers): Highlight covers **Product** type (the brand kit's HD can pictures in the circle, picker in Style); Create template search (English + Arabic, empty state, ✕) and `?tpl=` on an open design shows the picker on that template; taste checks for Carousel, Highlight, Create + labels on icon-only controls; checkbox rows aligned with their sheet heading (4px).
- 1.3.0 (team): Peek, a saved design big with swipe to the next (#23); the shared photo waits on Home ("Your photo is in", Pick / ✕); `tests/run.mjs --quick`, `--dry`, origin/main as base, studio.js mapped by tool()/home(), slowest first (26 → 13 suites, 487 → 193 s). Hub tool thumbnails checked: kept (a fresh render was worse).
- 1.2.0 (owner-directed, Mazoon): Studio's own logo (the dragon from the owner: app icons 180/192/256/512, a separate maskable icon, the mark next to the brand logo on Home, inverted in dark; old "1st" icons in `_archive/app icons 1st mark (2026-10-25)/`); pins keep the order you set, All tools › Order on your home moves one up (#19).
- Idea: the dragon in the welcome tour and on the What's New page header; a higher-resolution source of the dragon would sharpen the 512px icon (the owner's picture is ~400px across).
- 1.1.0 (team): Carousel (up to 10) and Highlight covers (up to 12) start from photos in +, camera rows and the share sheet, one slide/cover per photo (#12); Collage drops on a photo's border swap it (audit finding); own icons for both tools.
- 1.0.0 (owner-directed milestone, preview branch): first-run welcome (3 swipes, once per new device, Settings → Welcome tour), Templates library (Home · Templates · Saved; restock, stories, posts, highlights, team; real previews; one tap opens a preset `?preset=` or a Create template), 8 new Create templates, Restock (Cans with no photo + one-tap Save, Split, Big words, photo shape, headline size, button colour), Photo story (Whole photo, Caption, Poster, Arch, headline size, shade, words colour, logo switch), Collage (more grids for 2–9, border + colour, gap to 80, edge space), photo looks + Light for every photo, Move tab (nudge, centre, middle, rotate), Swap two / Shuffle, + menu on one inset with an icon per tool + Templates, Settings sheet, one-line notes, What's New milestone banner + bold; #24 (Templates in +) and #20 partly (search shows template previews for presets).
- 0.9.0 (team): share photos from the phone's gallery into Studio (Android, installed: manifest `share_target`, sw.js POST handler → IndexedDB → hub pick-a-tool sheet → Quick start), Last time tag on the photo tool used last in + and the share sheet (#4, part of #24); Android install hint mentions sharing.
- 0.8.0 (Mazoon): Saved page select mode (Select / Select all / Clear; Collection adds the ticked designs to an existing or new collection, keeping their others; Take out while a collection is chosen; Delete many with one confirm; ✕ / Escape / Back stop; press and hold → Select more), 7 designs a row on a computer (#22 and the desktop tiles audit finding).
- 0.7.1 (owner-directed polish): chosen collection chip readable in both themes with its full shadow; Rename / Delete collection in a ⋯ menu on the chosen chip (Delete asks first); design cards framed with the name (2 lines, `dir="auto"`) and time grouped; search clear ✕ at the end and magnifier at the start; Arabic search rows and the design menu header right to left; Quick start note fades in ~3 s (swipe / tap the photo), no second Save, bar Save one tap until the first edit; Snap labelled; Lucide bar icons, filled for the current tab; IBM Plex Sans Arabic with 400/500/600; one spacing rhythm; layered dark surfaces; friendly empty states, New design card and tip on sparse Saved; contrast + RTL sweep script.
- 0.7.0 (owner-directed): Fresh look is the default (switch removed) and more polished (wash, button light, sheets slide up, chip pop, greeting); + button (Restock / Photo story / Collage from a photo, New design) and a camera button on photo-first rows instead of the Start from a photo block; Saved designs row on home + Saved page (picture grid, type + collection filters, press and hold / ⋯ actions with confirmed delete); one-tap save sheet (team on for new designs when signed in, name filled, last collection); Looks good · Save adds to the team too (#13); scroll lock for pop-ups, sheets and search; bottom bar Home + Saved with a centred highlight; What's New: latest as a big card, grouped older versions, type filters.
- 0.6.0 (owner-directed): universal search at the top of the hub (tools, templates, saved designs, collections, unfinished stories, settings and actions; recent searches + shortcuts; Arabic-aware), pinned home + All tools library with stars (per device; Restock on a new device, the three photo-first tools on a device that used Studio before), Fresh look preview behind a switch (motion, soft depth, one bold blue accent, save tick + haptics), white "Saved!" tick for everyone.
- 0.5.0 (Simplify): one-tap Save on a phone (two taps → one; sheet then offers Add to the team, no second picture), hub tools grouped (Stories / Posts and covers / Make anything) with Restock first, two tool views instead of three, shorter hub intro, tapscan counts `::after` hit areas and skips screen-reader-only inputs.
- 0.4.0: Board gets two Penpot ideas: Combine shapes (union/subtract/intersect/exclude, live and editable, Combine in the quick bar) and Components (main + copies that follow it, words kept per copy, detach/reset/go to main).
- 0.3.0: Quick start ready bar ("Looks good · Save" saves in one tap; Change words), bigger Text place pad on phones (cells 30 → 45px).
- 0.2.0: Highlight covers tool (icon / word / photo, shared look, one PNG per cover), pager wording per tool (`pageNoun`), `cols` on seg fields, bigger Done on the main sheets + 48px hit area on every Done, hex box 44px.
- 0.1.0: Quick start from a photo (Restock / Photo story / Collage), What's New page + badge, tap targets (hub view switch, Experimental, Create back / Design menu / page + / Done).

## From round 5 (2.18.0–2.30.0, 15 Nov 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 73 | Owner's verdict on **New Home** (flag `home2`): make it the default, drop `#calRow` and the flag | 4 | 5 | 4 | 1 | 12 | What's New 2.21.0 has the switch. |
| 74 | Try voice notes on a real Android and iPhone (48 kHz, NS/AGC on, EC off; Opus 96k / AAC 128k); adjust per phone if one sounds worse | 4 | 3 | 2 | 1 | 8 | Sandbox has no mic. |
| 75 | ~~closed in 2.43.0: "Coming up" left with the archived New Home preview~~ | | | | | | |
| 76 | Notify a teammate of a reply on their idea (push needs a server; today: badge + "N new" on open) | 4 | 3 | 4 | 4 | 7 | Owner's OK for a tiny edge function first. |
| 77 | Calendar: move a post to another day by press-and-drag on a phone (week view), without fighting the tab swipe | 3 | 3 | 3 | 3 | 6 | |
| 78 | ~~done in 2.43.0 (Make the design)~~ Ideas: turn an idea into a design in one tap. Left: a design opened from Continue editing after the tab closed does not link (the idea is kept per tab) | 3 | 4 | 4 | 3 | 8 | |

## From round 7 (2.43.0–2.47.0, 29 Nov 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 79 | Undo in the hub toast for a Feed swap or a calendar move (today: drag back) | 2 | 2 | 1 | 1 | 4 | |
| 80 | ~~done in 2.47.0 (kit group headings, folded to the cans)~~ Highlight Product lists every brand picture (213 since the crayon packs); a "Cans only / All pictures" switch or groups by kit group | 2 | 3 | 2 | 2 | 5 | 2.45.0 folds it to the first 9 (the cans). |
| 81 | Owner sessions that add templates or suites should run `--changed` before merging: 2.36.0's GTA VI posts left `create` and `create-import` red on main until 2.43.0 | 1 | 1 | 1 | 1 | 2 | Process note. |

## From round 8 (2.48.0–2.57.0, 29 Nov 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 82 | Story frame in Create's story pages (Instagram bars as a Konva overlay next to the safe zones) | 1 | 3 | 2 | 2 | 4 | 2.49.0 covers the tool pages only. |
| 83 | Page colours / fonts for every page at once ("all pages" switch) | 1 | 3 | 2 | 1 | 5 | 2.52.0 / 2.54.0 change the open page only. |
| 84 | Highlight profile preview: the cover names under the circles (typed once, kept per design, never drawn) | 1 | 3 | 2 | 2 | 4 | 2.57.0 shows numbers. |
| 85 | Make the design from a new (not yet saved) planned post: save the post first, then open the maker | 3 | 2 | 2 | 1 | 6 | 2.56.0 offers it once the post exists. |
| 86 | Folded colour lists in the inspector's colour tab too (layers), if the owner likes the sheets' fold | 2 | 2 | 1 | 1 | 4 | 2.50.0 folds the sheets only; tests that tap inspector swatches need a More tap. |
| 87 | Words of old designs: owners with 120+ old designs fill them over several visits (120 per load); measure the recipe download size on mobile data | 2 | 1 | 1 | 1 | 3 | 2.53.0. |

| 88 | Video timeline for keyboard and screen readers: clips sit inside the timeline slider (role=slider) and have tabindex=-1, so Tab never reaches them; split the scrubber from the clip rows (a toolbar of clips, arrows move between them) | 2 | 3 | 1 | 2 | 4 | Found by the 2.91.0 axe pass (nested-interactive). |

## From the team assets round (3.20.0–3.29.0, 10 Dec 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 120 | After **Edit picture**, offer "Use the new picture in N designs" (designs keep the old file on purpose today) | 2 | 3 | 2 | 3 | 4 | Needs a scan of saved recipes for `team:<id>` refs; a design's own Update would then write it. Ask the owner first: posted stories must never change by themselves. |
| 121 | Try the remover on the owner's real problem pictures (white logos on white, product shots with white labels) and tune from them | 4 | 5 | 2 | 1 | 10 | The suite fixtures are drawn; real JPEG noise and phone shadows behave differently. Ask him to add two or three to Team assets. |
| 122 | Sticker look (outline + soft shadow) in **Create** and **Board** too: a Konva image needs a cached outline canvas per node (`stkField` / `stkPaint` from studio.js) rebuilt on load | 3 | 3 | 3 | 3 | 6 | Tool pages have it since 3.26.0. Konva's own `stroke` on an Image draws its box, not its shape; its shadow already follows alpha (Board has Shadow). |
| 123 | Soft shadow for shapes and vector stickers on tool pages | 2 | 2 | 2 | 2 | 3 | Needs the offscreen composite from `stickerDraw` (a stroked shape casts two overlapping shadows if drawn straight). |
| 124 | Text soft shadow is half as soft in the saved 2160×3840 picture as in the preview (`shadowBlur=24` is in output pixels, not scaled by `scale`) | 2 | 3 | 1 | 1 | 5 | Found while building 3.26.0 (its own shadow scales). Fixing it changes every saved picture with a text shadow slightly: ask the owner which one looks right first. |

| 125 | Pick several team assets into a design at once (Select in the library from a design → "Add 3 to the design", placed side by side) | 3 | 3 | 2 | 2 | 6 | 3.28.0 made Select move and remove; from a design it still places one at a time. Needs a layout for several new layers (a row, each ≤ 40% wide). |
| 126 | "Already in the library?" for the Edit picture flow and for shared pictures from another phone (the fingerprint cache is per device; a shared fingerprint column would make the first check instant) | 2 | 2 | 1 | 2 | 3 | A column needs a migration and the owner's OK; today missing fingerprints come from at most 24 previews of the same shape. |
| 127 | Crop: fixed shapes (square, 4:5, 9:16) and a small straighten angle for photos taken at a slant | 2 | 3 | 2 | 2 | 5 | 3.29.0 crops freely and turns in quarter turns; a slanted logo photo still needs a straighten |

## From the UI/UX round (3.62.0–3.71.0, 24 Dec 2026)
| # | Idea | Team | Mazoon | Wow | Effort | Score | Notes |
|---|------|-----:|-------:|----:|-------:|------:|-------|
| 130 | Templates: the New badge pushes the line under a title onto two lines; a quieter mark | 1 | 2 | 1 | 1 | 3 | `templates` and `tplfav` check where the badge sits. |
| 131 | Folder counts follow the search in Templates (today they show every template) | 1 | 1 | 1 | 1 | 2 | |
| 132 | Pull to close: try on a real iPhone and Android (tested with simulated touch only) | 3 | 3 | 1 | 1 | 6 | |
