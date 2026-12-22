-- Reads only. Expected: 3 columns, 2 tables with row security on, 2 + 2 policies, 0 rows visible to anon.
select column_name from information_schema.columns where table_schema='public' and table_name='designs' and column_name in ('shared_at','archived_at','archived_by') order by 1;
select relname, relrowsecurity from pg_class where oid in ('public.board_updates'::regclass,'public.board_snapshots'::regclass);
select schemaname, tablename, policyname, cmd from pg_policies where policyname like 'members%board%' order by 2, 3;
select has_table_privilege('anon','public.board_updates','select') as anon_updates, has_table_privilege('anon','public.board_snapshots','select') as anon_snapshots;
