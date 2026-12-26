-- Checks for 20261226200000_brand_guide.sql (run after it). 1-4 only read; 5 writes inside a transaction that is rolled back.

-- 1. row level security is on and each table has exactly one policy. Expected: 2 rows, both true, 1
select c.relname, c.relrowsecurity, (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c where c.oid in ('public.brand_guide'::regclass, 'public.brand_guide_versions'::regclass) order by 1;

-- 2. rights. Expected: authenticated: brand_guide INSERT, SELECT, UPDATE; brand_guide_versions SELECT. anon: no rows
select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type) as rights
from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('brand_guide', 'brand_guide_versions') and grantee in ('anon', 'authenticated')
group by 1, 2 order by 1, 2;

-- 3. the trigger function: runs as its owner, fixed search_path, nobody may call it. Expected: true, {search_path=""}, false, false
select p.prosecdef, p.proconfig, has_function_privilege('anon', p.oid, 'execute') as anon_can, has_function_privilege('authenticated', p.oid, 'execute') as auth_can
from pg_proc p where p.oid = 'private.brand_guide_keep()'::regprocedure;

-- 4. the trigger. Expected: 1 row
select tgname from pg_trigger where tgrelid = 'public.brand_guide'::regclass and not tgisinternal;

-- 5. the history works (rolled back: nothing stays). Expected: versions 2, first_kept 1, same_content_adds_none true, now null, stamp_moves true
begin;
insert into public.brand_guide (brand, section, data, updated_by) values ('_check', 's', '{"n":1}', 'a');
update public.brand_guide set data = '{"n":2}', updated_by = 'b' where brand = '_check';
update public.brand_guide set data = '{"n":2}', updated_by = 'c' where brand = '_check';
update public.brand_guide set data = null, updated_by = 'c' where brand = '_check';
select (select count(*) from public.brand_guide_versions where brand = '_check') as versions,
       (select data->>'n' from public.brand_guide_versions where brand = '_check' order by id limit 1) as first_kept,
       (select count(*) from public.brand_guide_versions where brand = '_check' and data->>'n' = '2') = 1 as same_content_adds_none,
       (select data from public.brand_guide where brand = '_check') as now,
       (select updated_at > created_at from public.brand_guide where brand = '_check') as stamp_moves;
rollback;
