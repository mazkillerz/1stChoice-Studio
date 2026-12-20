-- Content Series (Studio 3.57.0, Big System Round Part 8). A series (سلسلة) is a recurring kind of post with its own page in Studio:
-- its templates, its asset kit, its history (every episode, in order), what is coming (calendar + ideas) and a caption style.
--   * NEW table public.series (one row per series; archived with archived_at, NEVER deleted)
--   * NEW nullable series_id on designs, calendar_items, ideas (a series template = a team template with series_id)
--   * linking a design to a series does not move it to the top of "Recent" (designs_touch ignores series_id, like tags)
--   * seed for brand '1stchoice': «من الآخر؟» and «بين الرفوف» (by name, idempotent), the «من الآخر؟ · …» designs (by name prefix) and
--     the calendar items that hold one of them (or whose title starts with «من الآخر») are linked to «من الآخر؟»
-- Idempotent (run it twice: nothing changes the second time). Backups first, in the private schema (not reachable from the app).
-- Check afterwards with 20261219150000_series_check.sql.

-- 0. backups of what the seed changes (the first run's state is kept: a second run does not overwrite them)
create schema if not exists private;
create table if not exists private.backup_series_designs_20261219 as select id, name, updated_at from public.designs where brand = '1stchoice' and name like 'من الآخر%';
create table if not exists private.backup_series_calendar_20261219 as select id, day, title, design_ids, updated_at from public.calendar_items where brand = '1stchoice';
alter table private.backup_series_designs_20261219 enable row level security;
alter table private.backup_series_calendar_20261219 enable row level security;

-- 1. the table
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  name text not null,
  cover_path text,                                                     -- a photo uploaded as the cover (bucket path), or null
  cover_design uuid references public.designs(id) on delete set null,  -- or a saved design's picture
  folder text,                                                         -- the folder its episodes are saved in (brand kit `folders`), null = by size
  sections text[] not null default '{}',                               -- asset sections in its kit: brand asset groups + 'team:<folder>'
  asset_refs text[] not null default '{}',                             -- assets added one by one: brand asset ids or 'team:<id>'
  caption jsonb not null default '{}'::jsonb,                          -- {format: 'text with {topic}', hashtags: ['#a','#b']}
  sort integer not null default 0,
  author text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists series_brand_idx on public.series (brand) where archived_at is null;
alter table public.series enable row level security;
drop policy if exists "members all series" on public.series;
create policy "members all series" on public.series for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
grant select, insert, update on table public.series to authenticated;   -- no delete: a series is archived, never deleted

-- 2. series_id on designs, calendar items and ideas (nullable; a series that is archived keeps its links)
alter table public.designs add column if not exists series_id uuid references public.series(id) on delete set null;
alter table public.calendar_items add column if not exists series_id uuid references public.series(id) on delete set null;
alter table public.ideas add column if not exists series_id uuid references public.series(id) on delete set null;
create index if not exists designs_series_idx on public.designs (series_id) where series_id is not null;
create index if not exists calendar_items_series_idx on public.calendar_items (series_id) where series_id is not null;
create index if not exists ideas_series_idx on public.ideas (series_id) where series_id is not null;

-- 3. designs.updated_at: a change of tags or series alone keeps it (the "Recent" order of Saved stays put)
create or replace function public.designs_touch()
returns trigger language plpgsql set search_path to 'public' as $fn$
begin
  if (to_jsonb(new) - 'tags' - 'series_id' - 'updated_at') = (to_jsonb(old) - 'tags' - 'series_id' - 'updated_at') then new.updated_at = old.updated_at;
  else new.updated_at = now(); end if;
  return new;
end; $fn$;
drop trigger if exists designs_touch on public.designs;
create trigger designs_touch before update on public.designs for each row execute function public.designs_touch();

-- 4. seed (brand '1stchoice'): the owner's two series, then «من الآخر؟»'s designs and calendar items
do $seed$
declare
  br constant text := '1stchoice';
  sid uuid; ids uuid[]; cov uuid;
begin
  insert into public.series (brand, name, folder, sections, sort)
    select br, 'من الآخر؟', 'Posts', array['من الآخر · AI scenes'], 1   -- its kit: the brand kit's own asset group for it (Dec pack)
    where not exists (select 1 from public.series s where s.brand = br and s.name in ('من الآخر؟','من الآخر'));
  insert into public.series (brand, name, sort)
    select br, 'بين الرفوف', 2
    where not exists (select 1 from public.series s where s.brand = br and s.name = 'بين الرفوف');

  select s.id into sid from public.series s where s.brand = br and s.name in ('من الآخر؟','من الآخر') and s.archived_at is null order by s.created_at limit 1;
  if sid is null then return; end if;

  -- the episodes: «من الآخر؟ · topic» (any kind; a design already in another series is left alone)
  select coalesce(array_agg(d.id order by d.created_at), '{}') into ids from public.designs d
    where d.brand = br and btrim(d.name) like 'من الآخر%' and (d.series_id is null or d.series_id = sid);
  update public.designs set series_id = sid where id = any(ids) and series_id is distinct from sid;

  -- the cover: the newest episode, while the series has none
  select d.id into cov from public.designs d where d.id = any(ids) order by d.updated_at desc limit 1;
  update public.series set cover_design = cov where id = sid and cover_design is null and cover_path is null and cov is not null;

  -- calendar items that hold one of the episodes, or are titled «من الآخر…»
  update public.calendar_items c set series_id = sid
    where c.brand = br and c.series_id is null and (c.design_ids && ids or btrim(coalesce(c.title,'')) like 'من الآخر%');
end; $seed$;
