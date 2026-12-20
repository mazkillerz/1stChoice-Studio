-- Folders + tags (Studio 3.50.0, Big System Round Part 1). Saved moves from many collections to a few FIXED folders (the brand kit's
-- `folders` in brands/1stchoice/brand.js) plus free tags. A design sits in exactly ONE folder; a month, a style or a partner is a tag.
--   * a folder is still a row in `collections` (same name) and the design's one link in `design_collections` (old apps keep working)
--   * NEW designs.tags text[] (default '{}') and collections.archived_at (old collections are archived, NEVER deleted)
--   * every old collection becomes the design's folder (by name / `match`) or tags ("November · Omani cat" → "November 2026", "Omani cat";
--     the month gets the year the collection was made). Folder priority: Restock > Occasions > Collabs > Games, then Stories / Posts the
--     design was already in, then its tool (Restock tool → Restock), then its shape (post / square / carousel → Posts, else Stories).
--     A specific folder that lost (a design in Restock AND Occasions) becomes a tag, so nothing is lost.
--   * a change of tags alone no longer moves a design to the top of "Recent" (designs.updated_at stays); every other change still does.
-- Idempotent (run it twice: nothing changes the second time). Backups first, in the private schema (not reachable from the app).
-- Check afterwards with 20261219120000_folders_tags_check.sql.

-- 0. backups (the first run's state is kept: a second run does not overwrite them)
create schema if not exists private;
create table if not exists private.backup_collections_20261219 as select * from public.collections;
create table if not exists private.backup_design_collections_20261219 as select * from public.design_collections;
create table if not exists private.backup_designs_20261219 as select id, brand, name, kind, format, tool from public.designs;
alter table private.backup_collections_20261219 enable row level security;
alter table private.backup_design_collections_20261219 enable row level security;
alter table private.backup_designs_20261219 enable row level security;

-- 1. the new columns (additive)
alter table public.designs add column if not exists tags text[] not null default '{}';
alter table public.collections add column if not exists archived_at timestamptz;

-- 2. designs.updated_at follows real changes only: a tags-only update keeps it (the "Recent" order of Saved stays put)
create or replace function public.designs_touch()
returns trigger language plpgsql set search_path to 'public' as $fn$
begin
  if (to_jsonb(new) - 'tags' - 'updated_at') = (to_jsonb(old) - 'tags' - 'updated_at') then new.updated_at = old.updated_at;
  else new.updated_at = now(); end if;
  return new;
end; $fn$;
drop trigger if exists designs_touch on public.designs;
create trigger designs_touch before update on public.designs for each row execute function public.designs_touch();

-- 3. folders + tags for every design of the brand
create or replace function pg_temp.bsr_key(x text) returns text language sql immutable as
  $k$ select regexp_replace(regexp_replace(lower(btrim(coalesce(x,''))),'\s+',' ','g'),'s$','') $k$;

do $mig$
declare
  br constant text := '1stchoice';
  months constant text[] := array['january','february','march','april','may','june','july','august','september','october','november','december'];
  mons3 constant text[] := array['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  fr record; dr record; cr record;
  part text; mi int; shape text; folder text; fid uuid; t text;
  hits text[]; tg text[]; kept text[];
begin
  -- the brand kit's folders (keep in step with brands/1stchoice/brand.js `folders`); fmt = filed by shape; ord = chip order / priority
  create temp table bsr_f(name text primary key, ord int, fmt text[], tools text[], keys text[]) on commit drop;
  insert into bsr_f values
    ('Stories',  1, '{story,cover}', '{}',        '{stories,story}'),
    ('Posts',    2, '{post,square}', '{}',        '{posts,post}'),
    ('Restock',  3, '{}',            '{restock}', '{restock,restock photos}'),
    ('Occasions',4, '{}',            '{}',        '{occasions,occasion stories}'),
    ('Collabs',  5, '{}',            '{}',        '{collabs,collab}'),
    ('Games',    6, '{}',            '{}',        '{games,game}');

  -- a folder with no collection of its own name takes over its oldest matching one ("Restock Photos" → "Restock"); then the missing ones are made
  for fr in select * from bsr_f order by ord loop
    if not exists (select 1 from public.collections where brand = br and name = fr.name) then
      update public.collections set name = fr.name
       where id = (select co.id from public.collections co
                    where co.brand = br and pg_temp.bsr_key(co.name) = any (select pg_temp.bsr_key(x) from unnest(fr.keys || fr.name) x)
                    order by co.created_at limit 1);
    end if;
    insert into public.collections (brand, name) values (br, fr.name) on conflict (brand, name) do nothing;
  end loop;
  update public.collections set archived_at = null where brand = br and name in (select name from bsr_f) and archived_at is not null;

  for dr in select id, kind, format, tool, coalesce(tags, '{}') as tags from public.designs where brand = br loop
    hits := '{}'; tg := '{}'; folder := null;
    for cr in select co.name, co.created_at,
                    (select f.name from bsr_f f where pg_temp.bsr_key(co.name) = any (select pg_temp.bsr_key(x) from unnest(f.keys || f.name) x) order by f.ord limit 1) as fol
               from public.design_collections dc join public.collections co on co.id = dc.collection_id
              where dc.design_id = dr.id order by dc.added_at, co.name loop
      if cr.fol is not null then
        if not (cr.fol = any (hits)) then hits := hits || cr.fol; end if;
      else
        foreach part in array regexp_split_to_array(cr.name, '\s*[·•|]\s*') loop
          part := regexp_replace(btrim(part), '\s+', ' ', 'g');
          continue when part = '';
          mi := array_position(months, lower(part));
          if mi is null then mi := array_position(mons3, lower(part)); end if;
          if mi is not null then part := initcap(months[mi]) || ' ' || extract(year from cr.created_at)::int; end if;
          tg := tg || left(part, 40);
        end loop;
      end if;
    end loop;
    shape := case when dr.format in ('post','story','square','cover') then dr.format when dr.tool = 'highlight' then 'cover' when dr.tool = 'carousel' then 'post' else 'story' end;
    select f.name into folder from bsr_f f where f.name = any (hits) and cardinality(f.fmt) = 0 order by f.ord limit 1;     -- Restock > Occasions > Collabs > Games
    if folder is null then select f.name into folder from bsr_f f where f.name = any (hits) order by f.ord limit 1; end if;  -- already in Stories / Posts
    if folder is null then select f.name into folder from bsr_f f where dr.tool = any (f.tools) order by f.ord limit 1; end if;
    if folder is null then select f.name into folder from bsr_f f where shape = any (f.fmt) order by f.ord limit 1; end if;
    if folder is null then folder := 'Stories'; end if;
    -- a specific folder that lost becomes a tag (Stories / Posts that lost are only the shape, which the design keeps in `format`)
    foreach t in array hits loop
      if t <> folder and exists (select 1 from bsr_f where name = t and cardinality(fmt) = 0) then tg := tg || t; end if;
    end loop;
    kept := dr.tags;
    foreach t in array tg loop
      if not exists (select 1 from unnest(kept) k where lower(k) = lower(t)) then kept := kept || t; end if;
    end loop;
    if kept is distinct from dr.tags then update public.designs set tags = kept where id = dr.id; end if;
    select id into fid from public.collections where brand = br and name = folder;
    insert into public.design_collections (design_id, collection_id) values (dr.id, fid) on conflict do nothing;
    delete from public.design_collections where design_id = dr.id and collection_id <> fid;
  end loop;

  -- every collection that is not a folder is archived (kept, with its cover; the app no longer lists it)
  update public.collections set archived_at = now() where brand = br and archived_at is null and name not in (select name from bsr_f);
end $mig$;
