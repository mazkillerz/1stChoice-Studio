# Big System Round: rules for every builder (read fully before starting)

You are a builder in a team. The lead (main model) plans, reviews and merges. Read `/home/user/1stChoice-Studio/PROGRESS.md`
(plan + contracts) and `CLAUDE.md` in your worktree first, and the sections of `.claude/skills/studio-improver/SKILL.md` that
touch your area (grep it). The owner's notes are EXAMPLES: fix the same problem everywhere in Studio.

## Your tree
- Work ONLY in your own worktree `/home/user/studio-<topic>` on branch `claude/bsr-<topic>` (the lead made it). Never touch
  `/home/user/1stChoice-Studio` or another builder's tree. Never `git stash`, never rebase, never push, never merge to main.
- Commit every working step (small commits, clear messages, plain English). The lead merges your branch.
- Serve your tree on YOUR port only: `cd /home/user/studio-<topic> && npx http-server -p <port> -c-1 . >/dev/null 2>&1 &`, and run
  suites with `BASE=http://127.0.0.1:<port>/ JOBS=1 node tests/<suite>.mjs`. Link Playwright once:
  `mkdir -p node_modules && ln -sfn /opt/node-tools/node_modules/playwright node_modules/playwright && ln -sfn /opt/node-tools/node_modules/playwright-core node_modules/playwright-core`.
- The box has 4 CPUs shared by 5 builders: run only the suites for what you changed, one at a time, never `run.mjs --all`.
  Google Fonts failing in the sandbox is a known false failure. Kill your http-server when you finish.
- `node --check <file>.js` after every JS edit.

## Hard rules (owner, locked)
- **Never break saving.** Every team save goes through `Studio.lab.teamSend` + `C.saveDesign`; don't add save/upload code elsewhere.
  If you touch the Save sheet or cloud.js, run `save-rebuild`, `save-ios`, `saveflow`, `resave`, `smoke`.
- Save quality: 1080×1920 canvas exported at 2× PNG, never lower.
- **Never delete files or data.** Move replaced files to `_archive/<what> (2026-12-19)/` and `git add -f` them (`_archive/` is git-ignored).
- **Do not apply Supabase migrations or deploy anything.** Write migration files in `supabase/migrations/<timestamp>_<name>.sql`
  (additive, idempotent, RLS on with ONE policy per table `members all <table>` for `authenticated` using `(select private.is_team_member())`,
  backups first for any data change). The lead applies them. `cloud.js` must keep working before a migration lands (missing column/table
  → reads return []/defaults, saves retry without the new columns), and `tests/fakecloud.js` mirrors every API you add.
- Brand-agnostic engine: no 1st Choice names, colours or words in `assets/` or `tools/`; they go in `brands/1stchoice/brand.js`.
- Arabic: never invent brand wording. Interface text is plain English. Every text input takes Arabic (dir="auto").
- Phone first: 390×844 touch, then 1280×800. Taps ≥ 48px (44 floor). Light + dark. `dialog()` for pop-ups, `Studio.nav` for Back,
  `Studio.lazy(name,{css,global})` to load a module, `Studio.normText` for any matching.
- Free tools only, no paid AI, no external paid APIs.
- Simplicity gate: every change makes Studio easier, never more confusing. Fewer taps, fewer rows, nothing new on a first screen unless asked.
- Hot shared files (`assets/studio.js`, `assets/studio.css`, `brands/1stchoice/brand.js`, `tests/run.mjs`): edit only the regions your
  part owns; put NEW CSS in one block at the end of studio.css marked `/* bsr-<topic> */ … /* /bsr-<topic> */`. Don't reformat other code.
- Lead-owned files, do NOT edit: `VERSION` line in studio.js, `sw.js`, `studio-notes/changelog.md`, `PROGRESS.md`, the skill.
  Instead write `studio-notes/pending/bsr-<topic>.md` with: what you did (owner words), files added that the sw.js shell needs, new
  suites + `run.mjs` MAP rows you added, a What's New card draft (title + 2-line note, plain words for the team), what you archived,
  any wording that needs the owner's approval, lessons for the skill, and anything the lead must do (migrations to apply, wiring).

## Tests
- Write `tests/bsr-<topic>.mjs` (phone first, light + dark when visual) checking your feature, and add it to `tests/run.mjs` MAP for
  your files. Then run your suite + the existing suites mapped to your files (`node tests/run.mjs --dry --changed` shows them; run
  them one at a time with BASE on your port). Fix what you broke. A test that tapped the old way is updated, not deleted.
- Report back to the lead in **under 300 words**: what's done, what's not, test results (suite: pass/fail), and the pending note path.
