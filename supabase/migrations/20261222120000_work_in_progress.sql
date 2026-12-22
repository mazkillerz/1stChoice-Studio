-- Unfinished work of the team (bc-work, Studio 3.60.0). Drafts stay on each phone; this table only says what is in progress, so the team can
-- SEE it (whose, which tool, name, a tiny picture). Nothing in it can be opened as a design: the draft itself never leaves the phone.
--   * NEW table public.work_in_progress; no other table is touched
--   * a phone writes its own rows quietly (assets/wip.js) and sets archived_at when a piece is finished; never deleted
--   * thumb = a small JPEG as a data URL (about 6 KB), so no file goes to storage
-- Idempotent. RLS like the other team tables: signed-in team members only.
create table if not exists public.work_in_progress (
  id text primary key,                                  -- '<device>:<draft>'
  brand text not null,
  device text not null,                                 -- a random id made on the phone
  device_name text,                                     -- 'iPhone', 'Android', 'Windows'…
  author text,                                          -- the name in Settings on that phone, or null
  tool text not null,
  name text not null default '',
  thumb text check (thumb is null or length(thumb) <= 60000),
  link_design uuid,                                     -- unsaved changes to this saved design. No foreign key on purpose: a draft may point at a design
                                                        -- that is gone or still waiting to upload, and one bad link would refuse the phone's whole batch
  edited_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),           -- the phone still had it then (rows of a phone gone for 30 days are not shown)
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists work_in_progress_brand_idx on public.work_in_progress (brand, edited_at desc) where archived_at is null;
create index if not exists work_in_progress_device_idx on public.work_in_progress (device);
alter table public.work_in_progress enable row level security;
drop policy if exists "members all work_in_progress" on public.work_in_progress;
create policy "members all work_in_progress" on public.work_in_progress for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
revoke all on table public.work_in_progress from anon;
revoke delete on table public.work_in_progress from authenticated;
grant select, insert, update on table public.work_in_progress to authenticated;
-- check (must return one row: true, 1)
-- select relrowsecurity, (select count(*) from pg_policies where tablename='work_in_progress') from pg_class where oid='public.work_in_progress'::regclass;
