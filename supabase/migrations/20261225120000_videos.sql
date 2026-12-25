-- Videos in designs (Studio: video everywhere). A video is kept once per brand, as the file it came as, so any device can export from it.
--   * NEW table public.videos: one row per video, written LAST, after every file of it has arrived. No other table is touched
--   * files (bucket 'studio'): <brand>/videos/<id>/orig-<key>-00.part, -01.part … (the original cut in 20 MB pieces: the bucket takes 25 MB
--     a file), proxy.mp4 (the small copy for the screen) and poster.jpg
--   * nothing deletes a video: archived_at takes it out of the lists, and signed-in users have no delete right on this table
--   * the bucket also takes video files; its other types and its 25 MB limit stay as they are
--   * NEW function public.studio_storage_use(): how much of the bucket is used, for Settings (team members only)
-- Additive and idempotent (run it twice: nothing changes the second time). Nothing here changes saved data, so there is nothing to back up.

-- 1. the videos
create table if not exists public.videos (
  id text primary key check (id ~ '^v[a-z0-9]{12,}$'),  -- made from the file itself: the same file is kept once
  brand text not null,
  name text,
  w int, h int, dur real, fps real, audio boolean,      -- of the original file
  bytes bigint,                                         -- all the pieces together
  parts int not null check (parts > 0),
  part_key text,                                        -- which set of pieces is the real one (a copy made smaller is not the same bytes twice)
  part_type text,                                       -- what the joined file is: video/mp4, video/quicktime, video/webm
  proxy_path text, poster_path text,
  reduced boolean not null default false,               -- the team's copy was made smaller than the file (a 4K clip)
  library boolean not null default false,               -- shown in team assets
  tags text[] not null default '{}',
  author text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists videos_brand_library_idx on public.videos (brand, library);
alter table public.videos enable row level security;
drop policy if exists "members all videos" on public.videos;
create policy "members all videos" on public.videos for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
revoke all on table public.videos from anon, authenticated;
grant select, insert, update on table public.videos to authenticated;

-- 2. the bucket takes videos too (the pieces go up as plain bytes)
update storage.buckets set allowed_mime_types = (
  select array(select distinct unnest(allowed_mime_types || array['video/mp4','video/quicktime','video/webm','application/octet-stream']))
) where id = 'studio' and allowed_mime_types is not null;   -- null = every type is allowed already

-- 3. how much of the storage is used
create or replace function public.studio_storage_use()
returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if (select private.is_team_member()) is not true then raise exception 'team members only' using errcode = '42501'; end if;
  return (select json_build_object(
      'bytes', coalesce(sum((o.metadata->>'size')::bigint), 0),
      'video_bytes', coalesce(sum((o.metadata->>'size')::bigint) filter (where o.name ~ '^[^/]+/videos/' or o.name ~ '/play-[^/]*$'), 0),
      'videos', (select count(*) from public.videos))
    from storage.objects o where o.bucket_id = 'studio');
end $$;
revoke all on function public.studio_storage_use() from public, anon;
grant execute on function public.studio_storage_use() to authenticated;

-- check (reads only; expected: true, 1 | {video types in the list} | anon false, authenticated true)
-- select relrowsecurity, (select count(*) from pg_policies where tablename='videos') from pg_class where oid='public.videos'::regclass;
-- select allowed_mime_types, file_size_limit from storage.buckets where id='studio';
-- select has_function_privilege('anon','public.studio_storage_use()','execute'), has_function_privilege('authenticated','public.studio_storage_use()','execute');
-- select has_table_privilege('authenticated','public.videos','delete');   -- false
