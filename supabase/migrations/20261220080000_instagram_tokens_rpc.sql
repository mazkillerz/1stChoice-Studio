-- Studio 3.52.0: the private schema is not served by the API, so the edge function reads and writes tokens through these two
-- functions. Only the service role may call them (anon and authenticated cannot); the token never reaches the app.
create or replace function public.ig_token_get(p_brand text)
returns setof private.ig_tokens language sql security definer set search_path = '' as $$
  select * from private.ig_tokens where brand = p_brand
$$;
create or replace function public.ig_token_put(p_row jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.ig_tokens (brand, access_token, page_token, expires_at, data_expires_at, refreshed_at)
  values (p_row->>'brand', p_row->>'access_token', p_row->>'page_token', (p_row->>'expires_at')::timestamptz,
          (p_row->>'data_expires_at')::timestamptz, coalesce((p_row->>'refreshed_at')::timestamptz, now()))
  on conflict (brand) do update set access_token = excluded.access_token, page_token = excluded.page_token,
    expires_at = excluded.expires_at, data_expires_at = excluded.data_expires_at, refreshed_at = excluded.refreshed_at;
end $$;
revoke all on function public.ig_token_get(text) from public, anon, authenticated;
revoke all on function public.ig_token_put(jsonb) from public, anon, authenticated;
grant execute on function public.ig_token_get(text) to service_role;
grant execute on function public.ig_token_put(jsonb) to service_role;
