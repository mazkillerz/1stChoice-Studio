-- Past designs into their series (Studio 3.60.0). Additive: only fills series_id where it is empty; nothing is deleted or renamed.
-- Matched by the design's own name, words or layers (Got Talent logo), checked by hand on 22 Dec 2026. Idempotent.
create schema if not exists private;
create table if not exists private.backup_series_links_designs_20261222 as select id, name, series_id, updated_at from public.designs;
create table if not exists private.backup_series_links_calendar_20261222 as select id, title, series_id, updated_at from public.calendar_items;
create table if not exists private.backup_series_links_ideas_20261222 as select id, title, series_id, updated_at from public.ideas;
create table if not exists private.backup_series_20261222 as select * from public.series;
alter table private.backup_series_links_designs_20261222 enable row level security;
alter table private.backup_series_links_calendar_20261222 enable row level security;
alter table private.backup_series_links_ideas_20261222 enable row level security;
alter table private.backup_series_20261222 enable row level security;
do $m$
declare br constant text := '1stchoice'; gt uuid; ma uuid;
begin
  select id into gt from public.series where brand=br and name='Got Talent' and archived_at is null order by created_at limit 1;
  select id into ma from public.series where brand=br and name in ('من الآخر؟','من الآخر') and archived_at is null order by created_at limit 1;
  if gt is not null then
    update public.designs set series_id=gt where brand=br and series_id is null and (
      name ilike '%got talent%' or recipe::text ilike '%Got Talent logo%'
      or name = 'Your photo could be next – Story');
    update public.calendar_items set series_id=gt where brand=br and series_id is null and title ilike '%got talent%';
    update public.ideas set series_id=gt where brand=br and series_id is null and title ilike '%got talent%';
  end if;
  if ma is not null then
    update public.designs set series_id=ma where brand=br and series_id is null and name like 'Who discovered coffee? (teaser)%';
  end if;
end $m$;
