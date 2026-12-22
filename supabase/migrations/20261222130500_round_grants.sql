-- Applied 22 Dec 2026 (as board_live_grants and work_in_progress_grants), after 20261222130000_board_live.sql.
-- Supabase gives signed-in users every right on a new table by default; keep only the ones Studio uses.
revoke all on table public.board_updates, public.board_snapshots from authenticated;
grant select, insert, delete on table public.board_updates to authenticated;
grant select, insert, update on table public.board_snapshots to authenticated;
revoke truncate, references, trigger on table public.work_in_progress from authenticated;
