-- Studio 3.52.0 (Big System Round, Part 3): real Instagram numbers in Goals.
-- Additive and idempotent: new tables only, no existing row is changed (so no backup is needed; kpi_months is only
-- written later by the instagram-sync edge function, which keeps hand-typed numbers, see the function).
-- Reads: team members (RLS, one policy per table). Writes: only the edge function with the service role (it bypasses RLS).
-- The access token lives in private.ig_tokens: the private schema is not exposed to the API and anon/authenticated get no grants.

-- 1. the connected account (one per brand). Never holds a token.
create table if not exists public.ig_account (
  brand text primary key,
  ig_user_id text,
  page_id text,
  username text,
  connected_at timestamptz,
  last_sync_at timestamptz,          -- last run of any kind (stories runs too)
  last_full_sync_at timestamptz,     -- last full run (the one that writes month totals into kpi_months)
  last_error text,
  token_expires_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.ig_account add column if not exists last_full_sync_at timestamptz;
alter table public.ig_account enable row level security;
drop policy if exists "members read ig_account" on public.ig_account;
create policy "members read ig_account" on public.ig_account for select to authenticated using ((select private.is_team_member()));

-- 2. tokens: private schema, service role only
create schema if not exists private;
create table if not exists private.ig_tokens (
  brand text primary key,
  access_token text not null,          -- long-lived user token (about 60 days)
  page_token text,                     -- Page token made from it (does not expire while the app keeps access)
  expires_at timestamptz,
  data_expires_at timestamptz,         -- Meta's "data access" end (about 90 days after the last login)
  refreshed_at timestamptz not null default now()
);
alter table private.ig_tokens enable row level security;   -- no policy: nobody but the service role
revoke all on table private.ig_tokens from anon, authenticated;
grant all on table private.ig_tokens to service_role;
grant usage on schema private to service_role;

-- 3. every post, reel, carousel and story with its numbers (one row per Instagram media id)
create table if not exists public.ig_media (
  id text primary key,
  brand text not null,
  kind text not null check (kind in ('post','reel','story','carousel')),
  posted_at timestamptz,
  caption text,
  permalink text,
  thumb_url text,
  reach integer,
  likes integer,
  comments integer,
  saves integer,
  shares integer,
  views integer,
  plays integer,
  replies integer,
  exits integer,
  taps_forward integer,
  fetched_at timestamptz not null default now(),
  raw jsonb not null default '{}'::jsonb
);
create index if not exists ig_media_brand_posted_idx on public.ig_media (brand, posted_at desc);
alter table public.ig_media enable row level security;
drop policy if exists "members read ig_media" on public.ig_media;
create policy "members read ig_media" on public.ig_media for select to authenticated using ((select private.is_team_member()));

-- 4. one row per day for the account: followers (count that day), reach, profile views
create table if not exists public.ig_daily (
  brand text not null,
  day date not null,
  followers integer,
  reach integer,
  profile_views integer,
  fetched_at timestamptz not null default now(),
  primary key (brand, day)
);
alter table public.ig_daily enable row level security;
drop policy if exists "members read ig_daily" on public.ig_daily;
create policy "members read ig_daily" on public.ig_daily for select to authenticated using ((select private.is_team_member()));

grant select on public.ig_account, public.ig_media, public.ig_daily to authenticated;
grant all on public.ig_account, public.ig_media, public.ig_daily to service_role;

-- 5. the schedule. pg_cron runs the jobs, pg_net makes the HTTPS call. The function URL and the shared secret are read
--    from Vault at run time, so nothing secret is in this file. Until the lead stores them (see the pending note), the jobs
--    run and do nothing.
--      select vault.create_secret('https://bvlqzvyhlusfbzzcmskp.supabase.co/functions/v1/instagram-sync', 'instagram_sync_url');
--      select vault.create_secret('<same value as the CRON_SECRET function secret>', 'instagram_cron_secret');
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function private.ig_cron_call(what text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  u text;
  s text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'instagram_sync_url' limit 1;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'instagram_cron_secret' limit 1;
  if u is null or s is null then return; end if;          -- not set up yet: quietly nothing
  perform net.http_post(
    url := u,
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',s),
    body := jsonb_build_object('action','sync','what',what),
    timeout_milliseconds := 120000
  );
end $$;
revoke all on function private.ig_cron_call(text) from public, anon, authenticated;

-- Oman is UTC+4. Full sync every day at 04:30 Oman (00:30 UTC).
-- Stories expire 24 h after posting, so their numbers are fetched four times a day: 03:00, 09:00, 15:00, 21:00 Oman.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'instagram-sync-daily') then perform cron.unschedule('instagram-sync-daily'); end if;
  if exists (select 1 from cron.job where jobname = 'instagram-sync-stories') then perform cron.unschedule('instagram-sync-stories'); end if;
  perform cron.schedule('instagram-sync-daily', '30 0 * * *', $c$select private.ig_cron_call('all')$c$);
  perform cron.schedule('instagram-sync-stories', '0 5,11,17,23 * * *', $c$select private.ig_cron_call('stories')$c$);
end $$;
