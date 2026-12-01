alter function public.admin_set_profile_moderation_v2(text, integer, integer, text) security invoker;

drop policy if exists profiles_update_owner_moderation on public.profiles;
create policy profiles_update_owner_moderation on public.profiles
for update to authenticated
using (exists (
  select 1 from public.profiles actor
  where actor.auth_user_id = (select auth.uid())
    and (coalesce(actor.is_owner, false) or actor.role = 'owner')
))
with check (exists (
  select 1 from public.profiles actor
  where actor.auth_user_id = (select auth.uid())
    and (coalesce(actor.is_owner, false) or actor.role = 'owner')
));

revoke all on function public.admin_list_user_reports(integer) from public, anon, authenticated;
