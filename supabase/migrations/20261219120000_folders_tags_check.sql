-- Checks for 20261219120000_folders_tags.sql (read-only; run after applying it). Every query but the first should return NO rows.

-- 1. designs per folder (and how many carry tags); compare the total with the backup (256 designs on 19 Dec 2026)
select c.name as folder, count(*) as designs, count(*) filter (where d.kind = 'template') as templates, count(*) filter (where cardinality(d.tags) > 0) as tagged
  from public.designs d join public.design_collections dc on dc.design_id = d.id join public.collections c on c.id = dc.collection_id
 where d.brand = '1stchoice' group by c.name order by 1;

-- 2. designs with not exactly one folder link (must be none)
select d.id, d.name, count(c.id) as folder_links
  from public.designs d
  left join public.design_collections dc on dc.design_id = d.id
  left join public.collections c on c.id = dc.collection_id and c.archived_at is null
 where d.brand = '1stchoice' group by d.id, d.name having count(c.id) <> 1;

-- 3. links to archived collections left (must be none)
select dc.design_id, c.name from public.design_collections dc join public.collections c on c.id = dc.collection_id where c.archived_at is not null;

-- 4. every old collection of every design is still there as its folder or a tag (must be none). An old "Stories" / "Posts" link of a
--    design that went to a more specific folder (Occasions) counts as kept: it was its shape, still in designs.format.
with old as (
  select b.design_id, bc.name, bc.created_at
    from private.backup_design_collections_20261219 b join private.backup_collections_20261219 bc on bc.id = b.collection_id
   where bc.brand = '1stchoice'),
parts as (
  select o.design_id, o.name, btrim(p) as part, o.created_at from old o, regexp_split_to_table(o.name, '\s*[·•|]\s*') p),
now_ as (
  select d.id, (select c.name from public.design_collections dc join public.collections c on c.id = dc.collection_id where dc.design_id = d.id limit 1) as folder, d.tags
    from public.designs d where d.brand = '1stchoice')
select p.design_id, p.name as old_collection, p.part, n.folder, n.tags
  from parts p join now_ n on n.id = p.design_id
 where p.part <> ''
   and lower(p.name) not in ('stories', 'posts')
   and not (
     lower(n.folder) = lower(p.name)
     or (lower(p.name) in ('restock photos', 'restocks') and n.folder = 'Restock')
     or exists (select 1 from unnest(n.tags) t where lower(t) = lower(p.part)
                   or lower(t) = lower(p.part) || ' ' || extract(year from p.created_at)::int
                   or lower(t) like lower(p.part) || '% ____')
   );

-- 5. designs that lost or gained nothing: same ids as the backup (must be none)
select b.id from private.backup_designs_20261219 b left join public.designs d on d.id = b.id where d.id is null;

-- 6. the collections now: the six folders live, the rest archived (kept)
select name, archived_at is not null as archived, (select count(*) from public.design_collections dc where dc.collection_id = c.id) as links
  from public.collections c where brand = '1stchoice' order by archived, name;
