-- Brand guide (Studio 4.0): the team's own version of the brand guidelines, one row per section, edited in Studio (Brand kit → Edit).
-- The starting content ships with Studio (brands/<id>/guide.js); a row here replaces that whole section. data = null means "back to the original".
--   * NEW table public.brand_guide          one row per brand + section
--   * NEW table public.brand_guide_versions every earlier version of a section, written only by the trigger below. Nothing is ever deleted.
-- Touches no existing table and no existing data, so there is nothing to back up. Idempotent (a second run changes nothing).
-- Check afterwards with 20261226200000_brand_guide_check.sql.

create schema if not exists private;

-- 1. the sections
create table if not exists public.brand_guide (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  section text not null,
  data jsonb,                                  -- {id,title,lead,blocks:[…]} (format: studio-notes/brand-guide.md); null = the starting content
  updated_by text,                             -- the name in Studio ("Who's using Studio")
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),   -- set by the trigger: Studio compares it so a save never lands on top of a newer one
  constraint brand_guide_brand_section_key unique (brand, section),
  constraint brand_guide_data_object check (data is null or jsonb_typeof(data) = 'object'),
  constraint brand_guide_data_size check (data is null or octet_length(data::text) < 262144)
);
alter table public.brand_guide enable row level security;
drop policy if exists "members all brand_guide" on public.brand_guide;
create policy "members all brand_guide" on public.brand_guide for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));

-- 2. every earlier version
create table if not exists public.brand_guide_versions (
  id bigint generated always as identity primary key,
  brand text not null,
  section text not null,
  data jsonb,                                  -- the section as it was (null = the starting content)
  updated_by text,                             -- who had saved that version
  updated_at timestamptz not null,             -- when that version was saved
  replaced_at timestamptz not null default now()
);
create index if not exists brand_guide_versions_idx on public.brand_guide_versions (brand, section, id desc);
alter table public.brand_guide_versions enable row level security;
drop policy if exists "members all brand_guide_versions" on public.brand_guide_versions;
create policy "members all brand_guide_versions" on public.brand_guide_versions for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));

-- 3. only the rights Studio uses: no delete anywhere, and the history can only be read
revoke all on table public.brand_guide, public.brand_guide_versions from anon, authenticated;
grant select, insert, update on table public.brand_guide to authenticated;
grant select on table public.brand_guide_versions to authenticated;

-- 4. the history: an update first keeps the row it replaces. Runs as the owner because the team may not write the history itself.
create or replace function private.brand_guide_keep()
returns trigger language plpgsql security definer set search_path = '' as $fn$
begin
  if tg_op = 'INSERT' then
    new.created_at := now(); new.updated_at := now();
    return new;
  end if;
  new.id := old.id; new.brand := old.brand; new.section := old.section; new.created_at := old.created_at;   -- a section never turns into another one
  if new.data is not distinct from old.data then   -- the same content again: no new version, nothing changes
    new.updated_by := old.updated_by; new.updated_at := old.updated_at;
    return new;
  end if;
  insert into public.brand_guide_versions (brand, section, data, updated_by, updated_at)
    values (old.brand, old.section, old.data, old.updated_by, old.updated_at);
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end; $fn$;
revoke all on function private.brand_guide_keep() from public, anon, authenticated;
drop trigger if exists brand_guide_keep on public.brand_guide;
create trigger brand_guide_keep before insert or update on public.brand_guide for each row execute function private.brand_guide_keep();
