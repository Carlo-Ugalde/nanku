-- Staff roles live in auth.users.raw_app_meta_data->>'role' ('admin' | 'viewer').
-- Viewers get no direct table access: they read through /api/admin/reservations.
-- BEFORE running: set role=admin on every existing admin account.

create schema if not exists private;
grant usage on schema private to authenticated;

-- Reads the role from the user row, not from the token, so granting or revoking
-- it takes effect at once, without signing in again.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid() and raw_app_meta_data ->> 'role' = 'admin'
  )
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

alter policy "Authenticated users can read all reservations" on public.reservations using ((select private.is_admin()));
alter policy "Authenticated users can update reservations" on public.reservations using ((select private.is_admin())) with check ((select private.is_admin()));
alter policy "Authenticated users can delete reservations" on public.reservations using ((select private.is_admin()));
alter policy "Admins can manage live music schedule" on public.live_music_schedule using ((select private.is_admin())) with check ((select private.is_admin()));
alter policy "Admins can manage weekly events" on public.weekly_events using ((select private.is_admin())) with check ((select private.is_admin()));
alter policy "Admins can manage artists" on public.artists using ((select private.is_admin())) with check ((select private.is_admin()));

-- The public reschedule pages use the service role, so nobody needs these open policies.
drop policy "Authenticated insert" on public.reschedule_proposals;
drop policy "Public read by token" on public.reschedule_proposals;
drop policy "Public update by token" on public.reschedule_proposals;
create policy "Admins read reschedule proposals" on public.reschedule_proposals
  for select to authenticated using ((select private.is_admin()));
