create or replace function private.current_vicetagram_is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select coalesce(p.is_owner, false) or p.role = 'owner'
    from public.profiles p
    where p.auth_user_id = (select auth.uid())
    limit 1
  ), false);
$$;
revoke all on function private.current_vicetagram_is_owner() from public, anon;
grant execute on function private.current_vicetagram_is_owner() to authenticated;

drop policy if exists profiles_update_owner_moderation on public.profiles;
create policy profiles_update_owner_moderation on public.profiles
for update to authenticated
using (private.current_vicetagram_is_owner())
with check (private.current_vicetagram_is_owner());

create or replace function public.admin_set_profile_moderation_v2(
  p_target_player_id text, p_warning_stars integer,
  p_restriction_hours integer default null, p_reason text default null
)
returns table(player_id text, warning_stars integer, is_banned boolean, moderation_restricted_until timestamptz, moderation_reason text)
language plpgsql security invoker set search_path = ''
as $$
declare
  v_actor_player_id text; v_profile public.profiles%rowtype;
  v_old_stars integer; v_hours integer; v_clean_reason text;
begin
  if not private.current_vicetagram_is_owner() then raise exception 'Solo el propietario de Vicetagram puede moderar cuentas.'; end if;
  select p.player_id into v_actor_player_id from public.profiles p where p.auth_user_id = (select auth.uid());
  if p_warning_stars is null or p_warning_stars < 0 or p_warning_stars > 5 then raise exception 'El contador de estrellas debe estar entre 0 y 5.'; end if;
  if p_restriction_hours is not null and (p_restriction_hours < 1 or p_restriction_hours > 720) then raise exception 'La duración debe estar entre 1 y 720 horas.'; end if;
  v_hours := coalesce(p_restriction_hours, case p_warning_stars when 3 then 24 when 4 then 72 when 5 then 168 else null end);
  v_clean_reason := case when p_warning_stars >= 3 then coalesce(nullif(left(trim(coalesce(p_reason, '')), 500), ''), 'Restricción por infracciones comunitarias')
    else coalesce(nullif(left(trim(coalesce(p_reason, '')), 500), ''), 'Restricción retirada por administración') end;
  select p.warning_stars into v_old_stars from public.profiles p where p.player_id = p_target_player_id;
  if not found then raise exception 'No existe el perfil indicado.'; end if;
  update public.profiles p set warning_stars = p_warning_stars, is_banned = false,
    moderation_restricted_until = case when p_warning_stars >= 3 then now() + make_interval(hours => v_hours) else null end,
    moderation_reason = case when p_warning_stars >= 3 then v_clean_reason else null end,
    moderation_updated_at = now()
  where p.player_id = p_target_player_id returning p.* into v_profile;
  insert into public.moderation_actions(target_player, actor_player, stars_before, stars_after, restriction_until, reason)
  values (v_profile.player_id, coalesce(v_actor_player_id, 'owner'), coalesce(v_old_stars, 0), v_profile.warning_stars, v_profile.moderation_restricted_until, v_clean_reason);
  return query select v_profile.player_id, v_profile.warning_stars, false, v_profile.moderation_restricted_until, v_profile.moderation_reason;
end;
$$;
revoke all on function public.admin_set_profile_moderation_v2(text, integer, integer, text) from public, anon;
grant execute on function public.admin_set_profile_moderation_v2(text, integer, integer, text) to authenticated;
