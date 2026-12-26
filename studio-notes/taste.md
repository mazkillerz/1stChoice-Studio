# Taste
Mazoon's design taste and the issues he keeps raising. Read at the start of every session; update at the end (Reflect step). Newest evidence wins.
_Last reviewed: 2026-12-24 (UI/UX round, 3.70.0 pattern review: no owner fix requests known after 3.61.1; he asked for "UI/UX Deep overview and Impprovement 10 sessions" [S]; rows 4, 5 and 8 had open cases found by the audit, now checked by `ux10-hub`, `ux10-plan`, `ux10-sheets`). Earlier: 2026-11-29 (round 8, 2.50.0 and 2.55.0 pattern reviews: no owner fix requests since round 6; he asked for "Improve studio 10 sessions" [S]. New checks: `simplify250` (one-row colour lists, five phrases), `simplify255` (one-row sliders), `hl-profile` (no `.see-all` clash). 2026-11-29 (2.45.0 pattern review: no owner fix requests since round 6; he asked for "Improve studio 5 sessions" [S]; the drag-to-move he loved (1.5.0) now also moves posts in the Feed and the calendar. Earlier: 2026-11-15 (2.10.0 pattern review: no owner fix requests after 2.5.2; he asked for "Improve studio 10 sessions with a big simplify session" [S]; rows 15 and 16 renumbered (they shared 13/14); rows 13, 15, 16 have checks (calpick, nav, saveflow). Earlier: 2026-11-07 (1.50.0 pattern review: no owner fix requests after 1.40.0; counts unchanged; he asked for a whole round of bug fixes ("Improve studio 10 sessions bug improvements please", 5 Nov) and "Continue all sessions" (7 Nov) [S]; dead CSS (`simplify45`) and Board touch sizes (`board-touch`) now have checks; earlier: 1.45.0 review the same; 1.40.0 pattern review: no owner fix requests known after 1.35.0; counts unchanged; the rejected "New" label on hub tools now has a check (`simplify40`); earlier: 1.35.0 pattern review: no owner fix requests known after 1.33.0 or 1.34.0; counts unchanged; every rejected rule still has a check (taste.mjs `links:underline`, `clutter:states`, simplify15/30, brandkit, home7-saved); a control that only matters with more content now stays hidden until then (the list/grid switch with one tool); earlier: 2026-10-30 (1.29–1.33 round: no owner fix requests known after 1.28.0; 1.30.0 found the one-blue-button rule broken in two hub dialogs (All tools, Settings Done) and unequal icons in the design menu, both now checked by `simplify30`; tool descriptions cut with … are now a check too (row 8); earlier: 2026-10-29 (1.21.0: no owner fix requests known after 1.20.0; built his chosen backlog item, built-in backgrounds; earlier: 1.20.0: no owner fix requests known after 1.13–1.19; earlier: 1.15.0 pattern review: no fix requests after 1.12.0; rows 2, 4, 5, 12 settled (no report since 1.5.0); two rejected things were back on screen, underlined links and three blue buttons in the phone Save sheet, and now have checks `links:underline` and `clutter:states`; earlier: 2026-10-28, 1.10.0 pattern review: no fix requests after 1.7.0, 1.8.0 or 1.9.0; rows 3, 6, 7, 8, 9, 10, 11 settled (fixed for 3+ releases, checks kept); row 12's check moved to home7-saved (saved15.mjs never existed); earlier: 1.7.0: no fix requests after 1.6.0; 1.6.0: no fix requests after 1.5.0; earlier: 1.3.0: no fix requests after 1.2.0; asked for faster tests mid-session; earlier: 1.1.0: no new fix requests after 1.0.0; earlier: 1.0.0, after the release: rows 4 and 10 raised again in the 1.0.0 brief and fixed; rows 1–8 and 10 are now checked automatically by tests/taste.mjs, rows 9 and 11 by the suites named in the table)_

Evidence key: **[S]** his own words in a session or brief. **[C]** taken from an owner-directed session's changelog, commit or notes (his exact words not visible). **(inferred)** my reading; ask before leaning on it.
Built from 15 past Studio sessions (first prompt read in 8; only the newest part of 7 long ones, so their early briefs are known through changelog, PLAN and commits), plus lessons, changelog, backlog, PLAN, docs/review-v5 and git log.

## How he likes Studio to look and feel
- Calm and clean, not busy. 0.7.1 "calmer, cleaner look": lighter titles, only weights 400/500/600, one spacing rhythm (4-8-12-16-24-32). [C 25 Oct]
- One blue button per screen state: sheet Done buttons are quiet (grey) since 1.15.0, so Save is the only blue one; secondary actions are blue text buttons, never underlined. [C 1.15.0, inferred from rows 2 and 10]
- Simple beats clever: "every change must make Studio easier, never more confusing". [S 24 Oct] New things hide behind a tap, a sheet or More.
- One bold accent, blue #3d5afe, on the main button of every screen; the rest is neutral. Kept as the default one day after its preview (0.6.0 to 0.7.0). [C]
- Feels like a native phone app, close to Apple's (inferred): springy taps, sheets that slide up, page fades, filled icon on the current tab, haptic buzz and a big tick on save.
- Motion must be smooth and never in the way: "make animations smooth everywhere". [S 25 Oct] One easing curve; reduced motion respected; nothing delays a tap.
- Dark mode has layers, not flat black: page < cards < sheets/menus/bars. [C 0.7.1] The Android bottom strip matches the theme. [C 18 Oct]
- Type: IBM Plex Sans Arabic for Studio's own UI; designs keep the brand fonts (Cairo, Lalezar). Arabic and English sit side by side as equals. [C 0.7.1]
- Icons come from one set (Lucide style): same size, same stroke, current tab filled. Each tool gets its own icon: "Give Restock, Photo story and Collage their own distinct icons". [S 25 Oct]
- Alignment is noticed at the pixel: icon and label centred in the highlight, headings start where the icons below start. [S 25 Oct, C 0.7.0]
- Empty and sparse pages are friendly: say what to do, one button, never a bare page. [C 0.7.1]
- Brand in designs: White is the main look, Cream the second, never mixed on one design; HD can cut-outs only; no cheers or clinking; no cat mascot unless asked. [S CLAUDE.md]
- Photos: no Polaroid frame look (dropped 22 Oct); clean grids, adjustable gaps, edge to edge allowed. [S PLAN]
- Phone decides the layout; wide screens just show more per row (7 designs a row). [C 0.8.0]

## How he likes to work
- Starts from his phone with a few words: "Improve Studio" (4 sessions, 24-25 Oct). You pick the work. When he sends a numbered list, do that list first. [S]
- Merge always: "Merge always". [S 24 Oct] Big redesigns still ship behind a toggle or on a preview branch: "Use a preview branch for my approval before shipping". [S 25 Oct]
- He wants to try work on his phone before it ships: "how can I try it from branch". [S 22 Oct] End with a link or steps.
- End note is short: what changed, what he must do, wording to approve. [S CLAUDE.md]
- Every change gets a What's New card with before/after screenshots and tap counts. It must "look beautiful"; 1.0.0 gets a special entry. [S 24-25 Oct]
- Fewer taps is the scoreboard. Count restock, photo story and save before and after, and say it.
- Catch it before he sees it: "so it's caught before I see it". [S 25 Oct] Run the checks, fix, then report. Do not hand him bugs.
- The skill must learn: this file, an auto-check per recurring issue, pattern review at every Simplify session and major version, a self-score per session. [S 25 Oct]
- Saves usage: cheap models run routine tests; smoke test + targeted suites every session; full sweep only in Simplify sessions. [S 25 Oct] Tests must be quick: "Still suite tests taking too long lets adjust the skill" [S 25 Oct, 1.3.0]: `--quick` while working, `--changed` once before merging.
- Sessions get cut by usage limits (he set auto-resume tasks 24 Oct, inferred). Commit small and often.
- Trusts a reasoned call: "do whats best accordingly" (Penpot, 24 Oct). [S] We ported its ideas instead of embedding it.
- Other sessions can run at once: "keeping in mind another session ongoing". [S 24 Oct] Fetch main and merge it in before release.
- No AI features in 1.0.0. [S 25 Oct]
- Big features come in phases, each in its own session with its own helpers, approved on a preview branch before the next phase; still no AI features; test phone-first in both themes and in Arabic. [S 30 Oct, Video editor]
- When a build needs his files (reels, sounds), ask where they are before starting. [S 30 Oct]
- Answers choice questions fast (22 Oct, Create). Offer a recommended option, ask at most two questions.
- The team uses Studio on phones for restock stories. Team jobs come before his power tools.

## Recurring issues (he had to report these more than once)
Counts = separate versions or briefs where the issue was raised. "Exists" = already automated; "New" = still to build. "Settled" = fixed for 3+ releases; the check keeps running.

| # | Issue | Times raised (versions/dates) | Example | Check that catches it |
|---|-------|------|---------|------|
| 1 | Too many steps or taps | 8: 0.1.0, 0.3.0, 0.5.0, 0.7.0, 0.7.1, 0.9.0 (all 24-25 Oct), gate 24 Oct, 1.0.0 brief | Save was two taps on a phone, then one (0.5.0). Save with collection was five, then two (0.7.0). | Tap budget in smoke.mjs: Restock photo to saved <= 2 taps, Photo story <= 2, Save + team <= 2. A change may not raise a count. (Exists: smoke.mjs tap budget + taste.mjs + simplify15 for Offer) Scrolls count too: a control the job needs below ~1 screen of options is a cut (Carousel slide type, 1.40.0). |
| 2 | Clutter, more on screen than the job needs **(settled 1.15.0)** | 8: 0.5.0, 0.6.0, 0.7.0, 0.7.1, Phase 3 (22 Oct), gate 24 Oct, 1.0.0 brief, 1.5.0 brief (tools listed twice, two chip rows, + menu too long) | Big Start-from-a-photo buttons became one + button. Home shows only pinned tools. | First view of home and of each tool: at most one filled primary button, no two visible controls with the same label or action; every state of a screen, open sheets included, <= 2 accent-filled buttons (chosen chips aside): taste.mjs `clutter:states` (1.15.0); the Save sheet: simplify15. (Exists: taste.mjs) An option that does nothing in the current state stays hidden until it would (Collage Border colour at 0, 1.40.0). |
| 3 | Pop-ups, notes and sheets in the way **(settled 1.10.0)** | 6: 18 Oct (invisible design pop-up, tap-outside), 0.3.0, 0.7.0, 0.7.1, 1.0.0 brief | "Your photo is in" note stayed over the design with a second Save button. Page scrolled behind All tools. | No toast or note covers more than 15% of the preview or stays longer than 3.5 s; it can be dismissed by tap or swipe; every dialog fully inside the viewport (also 1280x800); page scrollY unchanged while one is open. (Exists in part: quicksave, home7 scroll lock) |
| 4 | Edges and sizes that do not line up **(settled 1.15.0)** | 5: Phase 3 (22 Oct), 0.7.0, 0.7.1, 1.0.0 brief (25 Oct), 1.5.0 brief (Template badge under ⋯; posts with a grey gap in cards) | "Start from a photo" title sits further left than the icons below it (+ menu). Home icon taller than Saved icon. | Every heading in a menu or sheet starts at the same x as the icons of its rows (+/-1px); sibling icons have equal rendered size (+/-1px); bar highlight centres icon and label (<=2px). (Exists: taste.mjs) |
| 5 | RTL and Arabic layout **(settled 1.15.0)** | 4 plus hard rule: 18 Oct (inputs), 0.7.1, 1.0.0 brief, 1.5.0 brief (mixed Arabic/English names wrapping messily: now one line) | Arabic name and its time on opposite sides; "1 h ago" read "h ago 1"; search icon over the clear button. | Seed approved Arabic names. No Arabic text runs left-to-right; rows with Arabic are :dir(rtl) with chevrons mirrored; times and numbers inside bdi; start/end icons never overlap. Run in light and dark. (Exists: contrast.mjs, polish71) |
| 6 | Contrast in light and dark **(settled 1.10.0)** | 4: Phase 3 (22 Oct), 0.6.0, 0.7.1, 1.0.0 brief | Grey tick on green. Chosen chip blank in light, dark on dark in dark. | Text >= 4.5:1 (large text 3:1) on every screen in both themes, including aria-pressed/selected, pressed and disabled states; icons and ticks >= 3:1; a selected state must differ from the unselected one. (Exists: contrast.mjs. Selected states New) |
| 7 | Tap targets and fiddly touch **(settled 1.10.0)** | 6: 18 Oct, 22 Oct (Create handles), 0.1.0, 0.2.0, 0.3.0, 0.7.1 | Done buttons too small; 9-spot pad cells; Create handles "too small / fiddly". | Every visible control >= 44px (goal 48px) or has a >= 48px hit area; 8px between neighbours; handles >= 44px hit area; tap picks the top layer, empty tap deselects. (Exists: tapscan.mjs) |
| 8 | Hidden, cut off or squeezed on small phones **(settled 1.10.0)** | 6, mostly [C]: 18 Oct x2, 0.1.0, 0.3.0, 0.7.1, 0.7.1 tests | Restock hidden in a sideways scroller. Chip shadow cut in a hard line. Title squeezed at 360px. Desktop ready card below the fold. | At 360, 390, 412 and 1280x800: no horizontal page scroll; no clipped text (scrollWidth <= clientWidth + 1 unless a clamp is intended); 12px+ room under chip rows; last row clear of the fixed bar. (Exists: taste.mjs) |
| 9 | Work lost or overwritten by accident **(raised again round 6)** | 5: round 6 (16 Nov: leaving a saved design/template lost edits; Continue did nothing for templates), 18 Oct x2, 22 Oct (drafts), 0.7.0 | Start fresh deleted a draft ("owner hit it"). Team switch left on. | Start fresh adds a draft (count +1); deleting always asks; opening a saved design never turns "save to team" on. (Exists: v5, home7, simplify) Round 6: saved designs and templates keep a linked draft: `r6-resume`. |
| 10 | Controls that do not say what they do **(settled 1.10.0)** | 3: 0.7.1 x2, 1.0.0 brief | Magnet icon (Snap) with no word; three tools sharing one camera icon; underlined text links. | Icon-only controls have a visible label or a tooltip; no two tools share an icon; secondary actions sit in a menu; no button or link is underlined: taste.mjs `links:underline` (1.15.0). (Exists: taste.mjs) |
| 11 | Shared-CSS slip makes a control look wrong **(settled 1.10.0)** | 2: 0.6.0 (tick), 0.7.1 (chip), both specificity | `.chip.col{background}` beat `.chip[aria-pressed]`. | Compare computed styles, not only screenshots; a variant class that sets colours needs its own selected-state rule. (Exists: contrast.mjs after a CSS change) |
| 12 | Browser-native controls and stuck focus rings **(settled 1.15.0)** | 1: 1.5.0 brief (the native Sort dropdown; a blue ring stuck on it) | The Sort `<select>` | Use Studio sheets, not `<select>`, on hub pages; `:focus:not(:focus-visible){outline:none}` on new buttons; home7 (Saved part) checks the sort button has no outline after a tap. (Exists: home7-saved) |
| 13 | Preview too small / squeezed where it matters | 1: 2.4.0 brief (Save sheet preview "far too small" with Phone + Team; the save tick stretched into a pill) | The Save sheet left a ~50px sliver of the design | Save sheet on a phone keeps ≥120px preview width with Phone + Team and Save on screen; the tick is a circle: `calpick` (Exists) |
| 14 | Wrong counts / labels from guessed data | 1: 2.4.0 brief (Create posts counted as stories in Pick a design) | "Post – 8 Nov" under Stories, Posts 0 | Shape comes from `designs.format`, never the tool alone: `calpick` picker check (Exists) |
| 15 | Back / Done not going one step back | 2: round 6 brief (16 Nov: Templates → collection → design → Back went Home; Back must return to the same screen, collection, tab and scroll), round 3 brief (11 Nov 2026): Layers → Asset, Back jumped to Home, Done closed everything | Tool sheets kept no history | Every overlay registers with `Studio.nav`; `nav` suite walks sheets, dialogs, menus and views with the phone's Back. (Exists: nav) Round 6: one Back helper on every page + hub memory: `r6-nav`. |
| 16 | Saves reaching the team by themselves, or with no collection | 2: 2.2.1 (collection lost), round 3 brief ("Save should no longer save straight to the team", collection required) | Team switch on by default; collection optional | Save starts on My phone; Team needs a collection; `saveflow` asserts a My phone save writes no design and a Team save lands in its collection. (Exists: saveflow, smoke) |
| 17 | Controls covering the preview; names cut off | 1: round 6 brief (Saved ⋯ over previews, titles cut; "check every grid") | ⋯ on the picture, one-line names | No control overlaps a preview image; names show on two lines at full width: `r6-saved` (every grid). |
| 18 | Too many stacked bars; two buttons for one job | 1: round 6 brief (Ideas: tabs + search/New + type row + stage tabs; a New button next to the +) | Ideas had four control rows | One control row under the Plan tabs; no New button where the + does it: `r6-ideas`, `calendar`. |
| 19 | A player or control that looks alive but does nothing | 1: round 6 brief (voice note: waveform vanished, time stuck at 0:00, no seeking) | Voice player | Waveform visible while playing, time advances, tap/drag seeks: `r6-ideas`. |
| 20 | The background remover takes away white or light parts INSIDE the picture (he only wants the background around the outline gone) | 1: team assets round brief (10 Dec 2026, "the most important tool") | A white cup or the middle of a logo went see-through with its white background | Since 3.20.0 the add flow keeps every enclosed area (`holes:false`) and a tap clears one: `cutout-pro` (inside areas stay solid on the fixtures, taps, Clear all), `teamassets` (the default keeps the inside), `cutout-pick` (a picked ground inside a frame is still cleared), `team-crop` (3.29.0: a cropped part keeps its inside area until tapped, and the tap moves with a crop or a turn). |

## Things he rejected (never do again)
- **One-tap save** (Quick start's Save saving at once, 2.4.0 and before): "when I tap save, I should choose first whether to save and add to team or not" (12 Nov 2026). [S] Save on a phone always opens the Save sheet (My phone / Phone + Team) first; tap budgets are +1 because of it. Checked by smoke/taste/quicksave.
- Anything hidden under a pinned button in a sheet (the collection chips under Save, 2.4.0 screenshot), and buttons that follow you while scrolling ("the button for choose a collection is moving with me when scrolling", 12 Nov). [S] No sticky buttons inside sheets.
- The "New Studio look" as a whole (2.3.0 preview): felt less polished than the current design; keep the current sizing, the calendar at the top of Home and its polish (2.4.0 brief). [S] Only instant Saved, collection on cards, the bigger design menu and the calendar time were blended in.
- A second filter row under the collection chips (All / Stories / Posts in Pick a design) (2.4.0 brief). [S]
- Anything saved to the team without him choosing it, or a team save with no collection. [S 11 Nov]
- Losing or overwriting work: Start fresh deleting a draft; team save on by default for an opened design. [S/C 22 Oct, 25 Oct]
- Polaroid frames; the "New" label on hub tools. [S 22 Oct PLAN]
- The engine choosing a 1st Choice word, colour or font by itself: everything brand-specific comes from the brand kit. [S CLAUDE.md; checked by brandkit.mjs since 1.20.0]
- Board's fiddly selection as the base of Create; he chose an own phone-first editor. [S 22 Oct]
- A page that scrolls behind a pop-up. [C 0.7.0]
- A lingering note with its own second Save button over the design. [C 0.7.1]
- Icon-only buttons with no word; underlined links for secondary actions. [C 0.7.1] (They were back on screen for 8 versions until 1.15.0 added `links:underline`; three blue buttons in a sheet likewise, now `clutter:states`.)
- Weight-800 bold, one flat black in dark mode. [C 0.7.1]
- A sideways scroller that hides the team's main tool. [C 0.1.0 lesson]
- New features on the first screen; moving familiar buttons without a reason (the + menu order stays fixed). [S 24 Oct]
- Big redesigns shipped straight to main without a toggle or preview. [S locked core]
- AI features in 1.0.0. [S 25 Oct]
- Brand slips: invented Arabic, غرشة, خوي, cheers or clinking, cat mascot, Cream mixed with White, drawn cans. [S CLAUDE.md]

## Things he loved (do more)
- Press-and-drag to reorder (asked for it by name, 1.5.0) over arrow buttons. [S 26 Oct]
- A + menu with only the three photo tools and New design, with More for the rest. [S 26 Oct]
- One-tap flows: Quick start from a photo, one-tap Save, share from the gallery. He kept asking for fewer steps. (inferred from repeat asks)
- The fresh look (blue accent, spring taps, soft depth, save tick plus buzz): made the default after one preview day. [C 24-25 Oct]
- Search at the top that finds everything, Arabic with or without harakat; a home that shows only his pinned tools. (inferred)
- The + button in the thumb zone; the Saved grid with filters; select several. (inferred)
- Power tools with depth: Create, Board with Penpot ideas, Highlight covers. [C]
- What's New with before/after pictures and plain "one tap instead of two" notes. [S format]
- Tests that catch problems for him (contrast scan, tap scan, smoke). [S 25 Oct]

- His own Studio logo: the black dragon (25 Oct 2026, 1.2.0). Studio's mark, not the brand's: it never goes on designs. [C 25 Oct]

- (11 Nov 2026) He asks for bold, full creative freedom rounds ("surprise me"), upgrades over testing, and a ranked plan first; big UI still behind a toggle for his approval. [S]

## Open questions to ask him
- New Studio look (preview `next`, 2.3.0): keep the bar Home · Saved · + · Plan · Templates? Two columns in Saved by default?
- Save: should a phone remember the last collection (still one tap to confirm), or always start empty as now?
- Backgrounds (1.21.0): are the finishes strong enough on white on a real phone? Carousel has them since 1.22.0; Highlight covers left out on purpose (no room on a small cover). Which other tools want them (Cinematic, New place, Offer, Collage gaps)?
- Saved cards align captions with each name's direction, so a mixed grid has captions on both sides. One side for all?
- The "Your photo is in" note fades after about 3 s. Long enough to read and notice the Save pulse?
- Does the team miss a "Saved design" label on a phone (hidden today)?
- Want a direct picture-only Save button and a direct team-only save, now that Save is 3 and 2 taps?
- Swipe to select (1.39.0): does the team find it?
- Welcome intro (1.0.0): is 3 swipes the ceiling, and should it also show on devices that already use Studio?
- Should Studio's own labels ever be Arabic, or English UI with Arabic content only?
- Is one blue accent right for the Cream look too, or should the UI stay neutral there?
- Haptics and share target: confirmed on a real Android phone and an iPhone?

## Team notes round (2.5.0, 12 Nov 2026) [S]
- "Re-saving an edited design creates a second design" (team note, very important): re-save must update the original; "Save as a copy" only when asked. Check: `resave` suite (+ `saved-versions`).
- Wants Studio to open fast and all at once, no content popping in one row after another: placeholders + cached numbers on Home. Check: `home7-hub`, `smoke`; keep every Home row in index.html.
- Wants smooth animated switching between Calendar, Ideas and Goals; subtle animated backgrounds and polished motion (big look changes behind a preview).
- Live stock in Restock: not needed (archived). Moving stories and the Claude Design import: explain in plain words, keep only if useful.
- What's New: hero card for the latest, older versions collapsed, New / Improved / Fixed with icons, one plain line per change.
- 2.5.1 [S]: flicker on the Home Calendar row and when switching Plan tabs (redraws); a horizontally scrolling chip row is rejected ("make it fixed, no scrolling"); page-wide slide/resize between tabs rejected ("the bar fixed, the content fixed, no animation of resizing the entire page"); the browser's "Leave site?" on Back is wrong (wants the Update prompt); sheets must slide up and close on an outside tap. Checks: `ideas`/`calendar`/`kpis` (no-redraw), `home7-hub`, `nav`.
- 2.5.2 [S]: page switchers within thumb reach (bottom), never at the top of a phone page; the bottom bar must stretch with no gap; a highlight must never overshoot its box (no spring on bounded movers); "make the new look the default"; Back must ask before losing work in EVERY tool, not only saved designs. Checks: `home7-hub` (+ inside the bar), `smoke`, `nav`.


## Round 5 (15 Nov 2026, 15-session round) [S]
- Calendar / Ideas / Goals: the floating strip above the bottom bar "covers content and looks crowded", switching was slow and old text overlapped the new one. He now wants **swipeable tabs at the top of the section, like Instagram profile tabs**, with an indicator that follows, instant switching (all three kept ready) and zero overlap. This replaces the 2.5.2 wish for switchers at the bottom (newest evidence wins). Check: `nav`, `kpis`, `calendar`, `ideas` (shell), `plantabs`.
- Calendar Week / Month / Feed switching must be instant and smooth (draw from cache, no reload). Check: `calspeed`.
- Ideas: no inbox (straight to the board, "new" dot until opened), a discussion thread per idea (text + voice replies, who and when), several voice notes, and **voice notes must never be lost by accident** (confirm + archive + restore). Check: `ideas`, `ideas-thread`.
- Voice notes must sound clear (high quality speech), not heavily compressed.
- Home: rejected the big tools grid ("really bad: huge cards, only two visible, camera button covering the artwork, bad crops") and the "+ Idea" pill. Wants a hierarchy: slim header, search, Today (tabs with today's posts), compact tools list; all at once with placeholders. Check: `home2`.
- What's New: max one level of opening ("4–5 taps" to reach an older version was rejected); a jump bar to any version. Check: `whatsnew`.

## What's New + brand kit round (26 Dec 2026) [S]
- What's New: "too many version entries, too much text, hard to read". Wants one card per big round with a clear name, three short groups, about 10 words a line, small changes together per month, one filter row, and a WhatsApp message to copy for the partners. This replaces the 2.5.0 and round 5 notes about rows per version. Check: `releases`.
- Brand kit: must show the brand as it is now, be editable by the team, and export as an agency-level PDF. Check: `brand-guide`, `guide-pdf`.
- Brand words: no "order now", no Kuwaiti ج endings, "..." at the end of a line. Check: `rules`, `label-2026`.
