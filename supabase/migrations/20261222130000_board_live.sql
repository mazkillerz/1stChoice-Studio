-- Boards shared with the team, and working on one together (bc-live).
--   * designs.shared_at    set = the board is in the team's list ("Share with team" is on)
--   * designs.archived_at  set = put away when sharing was switched off: out of every list, NEVER deleted (archived_by = who)
--   * NEW table public.board_updates    the small changes of a live board, in order, until a snapshot holds them
--   * NEW table public.board_snapshots  one row per live board: everything up to now (data), and the saved design it last matched (base)
--   * Realtime: team members may read and send on private channels "board:<design id>" only (broadcast + presence)
-- Additive and idempotent (run it twice: nothing changes the second time). Check afterwards with 20261222130000_board_live_check.sql.

alter table public.designs add column if not exists shared_at timestamptz;
alter table public.designs add column if not exists archived_at timestamptz;
alter table public.designs add column if not exists archived_by text;
create index if not exists designs_shared_idx on public.designs (brand, shared_at desc) where shared_at is not null;

create table if not exists public.board_updates (
  id bigint generated always as identity primary key,
  design_id uuid not null references public.designs(id) on delete cascade,
  client text not null,                       -- which open board sent it (a random id, not a person)
  author text,
  data text not null check (length(data) <= 8000000),   -- a Yjs update, base64
  created_at timestamptz not null default now()
);
create index if not exists board_updates_design_idx on public.board_updates (design_id, id);

create table if not exists public.board_snapshots (
  design_id uuid primary key references public.designs(id) on delete cascade,
  rev integer not null default 1,             -- goes up by one with each snapshot; a snapshot is only written over the one it was made from
  data text not null,                         -- a Yjs state, base64
  base jsonb,                                 -- the board as in designs.recipe the last time live editing and the saved design matched
  base_rev text,                              -- that saved design's recipe.rev
  author text,
  updated_at timestamptz not null default now()
);

alter table public.board_updates enable row level security;
alter table public.board_snapshots enable row level security;
drop policy if exists "members all board_updates" on public.board_updates;
create policy "members all board_updates" on public.board_updates for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
drop policy if exists "members all board_snapshots" on public.board_snapshots;
create policy "members all board_snapshots" on public.board_snapshots for all to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
revoke all on table public.board_updates, public.board_snapshots from anon;
grant select, insert, delete on table public.board_updates to authenticated;      -- delete: only rows a stored snapshot already holds
grant select, insert, update on table public.board_snapshots to authenticated;    -- no delete

-- Realtime (private channels): select = receive, insert = send and join presence
drop policy if exists "members read board channels" on realtime.messages;
create policy "members read board channels" on realtime.messages for select to authenticated
  using ((select realtime.topic()) like 'board:%' and realtime.messages.extension in ('broadcast','presence') and (select private.is_team_member()));
drop policy if exists "members send on board channels" on realtime.messages;
create policy "members send on board channels" on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) like 'board:%' and realtime.messages.extension in ('broadcast','presence') and (select private.is_team_member()));
