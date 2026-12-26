# What's New: releases (branch claude/wb-news, 26 Dec 2026)

## For the lead
- `sw.js` SHELL: add `'studio-notes/releases.md'` next to `'studio-notes/changelog.md'` (without it an offline page falls back to month-by-month Small updates). Bump the cache.
- Release this round: `python3 studio-notes/release.py <version> <entry.md> --release <release.md>`. Several versions in one round: run it for each with the same `id:` and a growing `versions:` range; the entry is replaced, not doubled. Versions released without `--release` wait in the month's Small updates until a release claims them (`release.py --release <release.md>` alone does that).
- Skill rule (text to paste into "Versioning and What's New"): *Every round ends with ONE release in `studio-notes/releases.md` (name, id, versions, lead of 8 words or fewer, `team:` message). Each card has a line of about 10 plain words (`short:` when the title isn't one). A small change between rounds gets a version and joins Small updates by itself. `release.py` refuses the rest. Never remove a version, card, note or picture.*
- Skill lines that are out of date: 32–33, 60 (milestone banner is gone; the line still marks the version), 140, 151, 165, 175; the test map row "What's New, changelog" is `whatsnew`, `r6-whatsnew`, `releases`. `taste.md` 123 and 134: rows are releases now.
- README line 226: "What's New (assets/whatsnew.js/.css) built from studio-notes/changelog.md (the record) and releases.md (the releases); check with studio-notes/check_releases.py".

## What's New card (draft)
### What's New shows releases, not versions
type: improve
short: What's New: one card per round, one line per change
Each round is one release with New, Improved and Fixed. Tap a line for the full note and pictures. Older releases are a simple list by month. Links to old versions still work.

### Copy for team
type: feature
short: Copy for team: a WhatsApp message for every release
Tap Copy for team on a release and paste it in WhatsApp: the highlights, and two or three things to try.

## Decisions
- 34 releases: 33 written, plus December's Small updates (2.59.0, 3.74.2). The 8 Dec marathon is four releases by theme (Studio 3.0, tools, home and saved, calendar and ideas).
- The newest release is always the hero, also when that is the month's Small updates.
- Rows show a picture icon, not thumbnails: 40 tiny screenshots were noise and downloads. The hero keeps thumbnails.
- Filter chips lost their counts, and the 1.0 / 2.0 / 3.0 banners are gone (less on screen).
- The pop-up ends with the version's own lead line, so that text is still reachable.
- `team-ar:` works ("Copy in Arabic"), but no Arabic message is written: the wording needs the owner.

## Measured at 390 px
- Before: 33,677 px with every version listed (2,157 px showed 13 of 272). Now: about 3,900 px and 780 words for the whole history.
