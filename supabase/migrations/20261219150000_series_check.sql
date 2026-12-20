-- Checks for 20261219150000_series.sql (run after it). Query 1 and 2 show what is there; queries 3–7 must return NO rows.

-- 1. the series of the brand, with how many episodes, templates, calendar items and ideas each holds
select s.name, s.folder, s.archived_at is not null as archived,
  (select count(*) from public.designs d where d.series_id = s.id and d.kind <> 'template') as episodes,
  (select count(*) from public.designs d where d.series_id = s.id and d.kind = 'template') as templates,
  (select count(*) from public.calendar_items c where c.series_id = s.id) as calendar_items,
  (select count(*) from public.ideas i where i.series_id = s.id) as ideas,
  s.cover_design is not null as has_cover
from public.series s where s.brand = '1stchoice' order by s.sort, s.created_at;
-- expected (20 Dec): «من الآخر؟» episodes 5, templates 0, calendar_items 1, has_cover true; «بين الرفوف» all 0

-- 2. the linked designs (name, kind, updated_at must equal the backup: linking does not reorder Saved)
select d.name, d.kind, d.updated_at, b.updated_at as before
from public.designs d left join private.backup_series_designs_20261219 b on b.id = d.id
where d.series_id is not null order by d.created_at;

-- 3. a linked design whose updated_at changed (must be none)
select d.id, d.name from public.designs d join private.backup_series_designs_20261219 b on b.id = d.id
where d.series_id is not null and d.updated_at is distinct from b.updated_at;

-- 4. a «من الآخر» design left out of the series (must be none)
select d.id, d.name from public.designs d
where d.brand = '1stchoice' and btrim(d.name) like 'من الآخر%' and d.series_id is null;

-- 5. two live series with the same name in one brand (must be none; a second run made no copy)
select brand, name, count(*) from public.series where archived_at is null group by brand, name having count(*) > 1;

-- 6. a series_id pointing at another brand's series (must be none)
select 'design' as what, d.id from public.designs d join public.series s on s.id = d.series_id where s.brand <> d.brand
union all select 'calendar', c.id from public.calendar_items c join public.series s on s.id = c.series_id where s.brand <> c.brand
union all select 'idea', i.id from public.ideas i join public.series s on s.id = i.series_id where s.brand <> i.brand;

-- 7. RLS: the table has row level security on and exactly one policy (must be none)
select c.relname from pg_class c where c.relname = 'series' and c.relnamespace = 'public'::regnamespace
  and (not c.relrowsecurity or (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = 'series') <> 1);
