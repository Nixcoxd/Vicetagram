create index if not exists moderation_appeals_action_id_idx on public.moderation_appeals(action_id);

drop policy if exists user_reports_select_own on public.user_reports;
drop policy if exists user_reports_select_owner on public.user_reports;
drop policy if exists user_reports_select_reporter_or_owner on public.user_reports;
create policy user_reports_select_reporter_or_owner on public.user_reports
for select to authenticated
using (
  reporter_player = public.current_vicetagram_player_id()
  or exists (
    select 1 from public.profiles actor
    where actor.auth_user_id = (select auth.uid())
      and (coalesce(actor.is_owner, false) or actor.role = 'owner')
  )
);

revoke all on function public.admin_set_profile_moderation(text, integer, boolean) from public, anon, authenticated;
