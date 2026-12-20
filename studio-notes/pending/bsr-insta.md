# bsr-insta (Part 3): Goals with real Instagram numbers (3.52.0)

## What it does (owner words)
Goals can now read your real Instagram numbers. Once you connect Instagram (one token, pasted once), Goals counts your
posts, stories and reels from Instagram and fills in reach, likes, saves, comments and followers by itself every day, with
this month next to last month (▲/▼ %) and a tiny 6-month trend in each number. Until you connect, Goals works exactly as
before with numbers you type. A number you type still wins until the next Instagram update.

## Files
- NEW `supabase/migrations/20261219130000_instagram.sql` (NOT applied): `ig_account` (+ `last_full_sync_at`), `private.ig_tokens`
  (no grants to anon/authenticated, service_role only), `ig_media`, `ig_daily`; RLS on, ONE policy per table **"members read <table>"
  (select only)**, not "members all": writes are only the edge function's (service role bypasses RLS). This is a deliberate
  exception to the "members all" rule so the team can't overwrite imported numbers. pg_cron + pg_net (`create extension if not exists`),
  `private.ig_cron_call(what)` reads the URL + secret from **Vault**; jobs `instagram-sync-daily` (00:30 UTC = 04:30 Oman, full)
  and `instagram-sync-stories` (05,11,17,23 UTC = 09:00, 15:00, 21:00, 03:00 Oman). Additive only, no existing row touched → no backup needed.
- NEW `supabase/functions/instagram-sync/index.ts` (Graph API v22.0, Instagram API with Facebook Login): actions status / connect / sync /
  refresh; cron via `x-cron-secret`. Type-checked with `tsc --strict` against a Deno shim (deno is not on the box).
- NEW `assets/instagram.js` (lazy, `StudioInstagram`): status, connect, syncNow, months. Missing function/tables → null / plain message.
- `assets/kpis.js` / `assets/kpis.css`: Instagram line + Sync now, owner-only Connect card + sheet, counts from Instagram, Comments added
  to the numbers, tiny trend bars, owner warning when the connection ends within 10 days or the last sync failed.
- `tests/fakecloud.js`: `C.client()` now also has `functions.invoke('instagram-sync')` and `from()` (ig_media / ig_daily / ig_account);
  flags `fakecloud-noig`, `fakecloud-igsyncfail`, `fakecloud-igcalls`, `fakecloud-igdelay`.
- `SETUP_INSTAGRAM.md` (repo root): the owner's step-by-step.
- `tests/bsr-insta.mjs` (70 checks); `tests/kpis.mjs` line 76 now finds Followers by name (Comments shifted it). `run.mjs` MAP:
  `bsr-insta` added to the kpis row + new row `[/assets\/instagram\.|tests\/bsr-insta/,['bsr-insta','kpis']]`.
- sw.js shell: add `assets/instagram.js` (lazy; only if the shell lists lazy modules like kpis.js).
- Nothing archived. No studio.js / cloud.js / studio.css edits.

## Lead: exact steps (once the owner has the Meta app, SETUP_INSTAGRAM.md Part D)
1. Apply `supabase/migrations/20261219130000_instagram.sql` (apply_migration, name `instagram`). It installs pg_cron and pg_net
   (both available, not installed today). Check: `select jobname, schedule from cron.job;` shows the two jobs.
2. Deploy the function: `deploy_edge_function` name `instagram-sync`, file `index.ts`, **verify_jwt = false** (it verifies the
   JWT itself with `auth.getUser` + `am_i_team_member()`; the cron call has no JWT).
3. Function secrets (Edge Functions → Secrets): `META_APP_ID`, `META_APP_SECRET` (from the owner, App settings → Basic),
   `CRON_SECRET` (random, e.g. `openssl rand -hex 24`). Optional `ALLOWED_ORIGINS` (default `https://mazkillerz.github.io`;
   localhost/127.0.0.1 always allowed). SUPABASE_URL / ANON / SERVICE_ROLE are built in.
4. Vault (SQL, once): `select vault.create_secret('https://bvlqzvyhlusfbzzcmskp.supabase.co/functions/v1/instagram-sync','instagram_sync_url');`
   `select vault.create_secret('<CRON_SECRET value>','instagram_cron_secret');` Until both exist the cron jobs do nothing.
5. Owner pastes the token in Goals → Connect (first sync reads 3 months). Check `select * from ig_account;` and `get_logs` for the function.
6. Note: until step 1–2 are done the app shows nothing new to members; the owner sees the Connect card, and Connect answers
   "Instagram is not switched on in Studio yet…". If you'd rather hide the card until the function exists, say so.

## Rules the function follows
- Token: exchanged to long-lived (60 days) + the Page token (no own expiry; Meta's data-access date ~90 days applies). Refreshed when
  older than 50 days or ending within 10 days, at the start of every sync. Never returned to the app.
- Metrics per type (deprecated ones skipped per media, never failing the run): feed reach, likes, comments, saved, shares, views,
  total_interactions; reels + ig_reels_avg_watch_time; stories reach, replies, shares, views, total_interactions, navigation breakdown
  (tap_forward / tap_exit). Account: followers_count snapshot per day, daily reach, profile_views (total_value).
- Month totals into `kpi_months.engagement` {v, src:'instagram', at}: reach (unique, month total_value; falls back to the sum of daily
  reach only when every day is there), likes/comments/saves/shares (sum over the month's posts + reels), followers (last daily count).
  A manual number with `at` later than `last_full_sync_at` is kept (the hand wins until the next import).
- Errors: plain sentences only (token ended / Instagram busy / permission missing / not set up), HTTP 200 with {ok:false,message}.

## What's New card (draft)
**Goals reads Instagram** · Connect Instagram once and Goals fills in posts, stories, reels, reach, likes, saves, comments and
followers by itself every day, with this month next to last month. Until then, type numbers as before.

## Wording
No brand wording. Interface text is plain English.

## Lessons for the skill
- Meta tokens: use the Page token from `/me/accounts` with a long-lived user token; `follower_count` insight is NEW followers per day,
  not the total (use `followers_count` field daily). `impressions`/`plays`/`exits`/`taps_forward` are deprecated in v22 (use `views`,
  `navigation` with `story_navigation_action_type`). Account `total_value` ranges are capped at 30 days.
- pg_cron + Vault (`vault.decrypted_secrets`) keeps secrets out of migrations.
- fakecloud: extend `C.client()` (functions + a tiny thenable query builder) instead of adding new C.* methods when a module talks to Supabase directly.

## Tests (port 8083)
bsr-insta 70/70 · kpis 36/36 · kpi-pace 11/11 · plantabs 38/38 · instantplan 75/75 · taste 35/35 · saveflow 43/43 · cloud-urlcache 9/9 · search-plan 11/11 · idea-make 34/34 · teamassets 35/35.
Not done here: a Settings entry for Connect (Settings is another builder's; Goals has it), and an "instagram" search keyword on act:goals in studio.js (Part 9).
