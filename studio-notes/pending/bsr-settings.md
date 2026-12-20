# bsr-settings: Part 2 (Settings + previews) and Part 5 (Home tool tiles)

Commits: 7b45f75 (Settings, 3.51.0), 69f182a (Home tiles, 3.54.0). Branch `claude/bsr-settings`.

## What I did (owner words)
- **Settings** is now the account line plus four groups, each one tap away: **Brand · Team · App · About**. Each opens its own sheet with "‹ Settings" to go back (the phone's Back works too).
- **Previews are empty and hidden.** Team workflow (reviews, captions, phrasebook) and Remove background are part of Studio for everyone. Import a Claude Design board and Moving stories are archived. Old preview switches are cleared on every device.
- New in App: **Look** (Auto / Light / Dark, per phone; the dark style already existed), **Haptics** on/off, **Storage on this phone** (how much space Studio uses; read-only).
- New in About: **Send feedback** (opens New idea with "Feedback: " ready).
- Search finds "Brand settings", "Team settings", "App settings" (also "dark mode", "haptics"), "About settings", and "Send feedback"; "Try preview" rows are gone.
- **Home tools** are now small square tiles in one row you swipe sideways, with the name under each. Your most-opened pinned tools come first (once you drag your own order in All tools, that order stays). The last tile is All tools. Press and hold a photo tool to open Quick start (take or pick a photo, or open the tool). A one-line tip shows until you've used it once. "2 waiting" became a small number badge on the tile.
- Home is shorter (390×844, `document.body.scrollHeight`): 1 pin 1145 → 1121 px; 4 pins 1435 → 1121 px (tools section 513 → 199 px). Today's plan was already on top.

## What each remaining setting does
- **Account / Sign in** (top line + Team): sign in with the team login, or sign out; the owner adds or removes teammates here.
- Brand · **Brand kit**: logo, colours, fonts and approved words.
- Brand · **Team assets**: the logos and cut-outs the whole team shares.
- Brand · **Brand check**: quiet warnings before you save if a design breaks a brand rule (per phone).
- Brand · **Phrasebook**: the approved Arabic lines; suggest a new one.
- Team · **Who's using Studio**: your name, which goes on the designs you save.
- Team · **I'm the owner**: shows the owner-only buttons on this phone.
- Team · **On the team**: read-only list of the people on the team login (shown when signed in).
- App · **Look**: Auto follows the phone's light/dark setting; Light or Dark forces one (per phone).
- App · **Remind me about planned posts**: a badge and a note before today's planned posts.
- App · **Haptics**: the small buzz on taps and saves (per phone).
- App · **Check team saving**: tests sign-in and a tiny upload, shows the save log, copies a report.
- App · **Install Studio**: put Studio on the home screen like an app (hidden once installed).
- App · **Storage on this phone**: how much space Studio uses; unfinished stories, pins and recent searches stay on the phone.
- About · **What's new** (New badge until opened), **Welcome tour**, **Send feedback**, **Experimental** (Board, passcode, unchanged), version line.
- About · **Previews**: only shows while something new is waiting to try (none now).

## Archived
- `_archive/create-import-and-motion (2026-12-19)/`: `tools/create-import.js`, `tools/create-motion.js`, `tools/create-motion.css`, `tests/create-import.mjs`, `tests/create-motion.mjs`. Entry points removed (Create Add → Import, Templates start → Import, ⋯ → Moving story, drag-and-drop import). Old designs with moving-story settings open and save as stills (their `enter`/`motion` layer attrs are inert; tested).
- Settings rows removed: the "Previews" row (hidden while empty); the separate "Help and more" / "On this phone" / "Brand and team" headings. No team-message setting existed, so none was added (Team = members, login).

## Lead must do
- **sw.js (blocking):** remove `tools/create-import.js`, `tools/create-motion.js`, `tools/create-motion.css` from the shell list, or the service worker install fails (files moved). No new shipped files.
- Leftover `flags.on('team')` / `flags.on('cutout')` checks in regions I stayed out of (Save sheet `rvSend` and `CAP_ON`, tool-page `cutRow`, design menu `teamRows` in studio.js): they answer true now (`FLAGS_ON`), safe; tidy them after the Saved/cutout merges if you like.
- `assets/whatsnew.js` has `LIVE_FLAGS` (keep in step with `FLAGS`); old `[flag:]` notes now say "Now part of Studio for everyone." or "This preview has ended."
- run.mjs MAP: added `bsr-settings`, `bsr-home` row; removed `create-import`/`create-motion` rows and timing.

## Tests (port 8082, one at a time)
New: `bsr-settings` pass, `bsr-home` pass. Updated + pass: simplify215, flags, welcome, who, savecheck, bk-packs, brandpage, phrasebook, reminders, rules, r6-nav, whatsnew, nav, pins, pinorder, home7-hub (home7.mjs), alltools-cam, waiting-tag, simplify15, simplify35, fresh, hub-fixes, faststart, a11y-motion, r6-home, taste, smoke.

## What's New drafts
- **3.51.0 · Settings in four simple groups** · Settings is now Brand, Team, App and About, one tap each. Team workflow and Remove background are on for everyone; two unused previews are put away. New: choose Light or Dark, and switch the buzz off.
- **3.54.0 · Tools as small tiles on Home** · Your tools are now small tiles in one row: swipe sideways, your most-used come first, All tools is last. Press and hold a tile to start from a photo. Home is much shorter, so today's plan stays on top.

## Lessons for the skill
- `display:contents` wrapper + `.sr-only` (absolute) children inside a `scroll-snap` row made Chrome start the row scrolled to the end; the tile row uses no snap.
- A long press can't open a file picker on touch (no user activation until the finger lifts), so it opens a small Quick start sheet whose label holds the file input.
- Stacked Settings sheets: `dialog()` + `NAV` handle two layers fine; actions that leave close both sheets first.
