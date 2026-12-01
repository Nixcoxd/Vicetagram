create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(), target_player text not null, actor_player text not null,
  stars_before integer not null check (stars_before between 0 and 5),
  stars_after integer not null check (stars_after between 0 and 5),
  restriction_until timestamptz, reason text not null, created_at timestamptz not null default now()
);
alter table public.moderation_actions enable row level security;
revoke all on public.moderation_actions from anon, authenticated;
grant select on public.moderation_actions to authenticated;
create policy moderation_actions_select_owner_or_target on public.moderation_actions for select to authenticated
using (target_player = public.current_vicetagram_player_id() or exists (
  select 1 from public.profiles actor where actor.auth_user_id = (select auth.uid()) and (coalesce(actor.is_owner, false) or actor.role = 'owner')
));

create table if not exists public.moderation_appeals (
  id uuid primary key default gen_random_uuid(), action_id uuid references public.moderation_actions(id) on delete set null,
  player_id text not null, message text not null check (length(trim(message)) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by text, reviewed_at timestamptz, resolution text, created_at timestamptz not null default now()
);
alter table public.moderation_appeals enable row level security;
revoke all on public.moderation_appeals from anon, authenticated;
grant select, insert on public.moderation_appeals to authenticated;
create policy moderation_appeals_select_owner_or_player on public.moderation_appeals for select to authenticated
using (player_id = public.current_vicetagram_player_id() or exists (
  select 1 from public.profiles actor where actor.auth_user_id = (select auth.uid()) and (coalesce(actor.is_owner, false) or actor.role = 'owner')
));
create policy moderation_appeals_insert_self on public.moderation_appeals for insert to authenticated
with check (player_id = public.current_vicetagram_player_id() and status = 'pending' and reviewed_by is null and reviewed_at is null and resolution is null);
create policy moderation_appeals_update_owner on public.moderation_appeals for update to authenticated
using (exists (select 1 from public.profiles actor where actor.auth_user_id = (select auth.uid()) and (coalesce(actor.is_owner, false) or actor.role = 'owner')))
with check (status in ('approved','rejected') and reviewed_by = public.current_vicetagram_player_id());

create or replace function private.guard_vicetagram_moderation_fields()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (new.warning_stars is distinct from old.warning_stars or new.is_banned is distinct from old.is_banned
    or new.moderation_restricted_until is distinct from old.moderation_restricted_until
    or new.moderation_reason is distinct from old.moderation_reason
    or new.moderation_updated_at is distinct from old.moderation_updated_at)
    and (select auth.uid()) is not null
    and not exists (select 1 from public.profiles actor where actor.auth_user_id = (select auth.uid()) and (coalesce(actor.is_owner, false) or actor.role = 'owner'))
  then raise exception 'Los campos de moderación solo pueden ser modificados por el equipo administrador.'; end if;
  return new;
end;
$$;
revoke all on function private.guard_vicetagram_moderation_fields() from public, anon, authenticated;
drop trigger if exists guard_vicetagram_moderation_fields on public.profiles;
create trigger guard_vicetagram_moderation_fields before update on public.profiles
for each row execute function private.guard_vicetagram_moderation_fields();

create or replace function public.admin_set_profile_moderation_v2(
  p_target_player_id text, p_warning_stars integer, p_restriction_hours integer default null, p_reason text default null
)
returns table(player_id text, warning_stars integer, is_banned boolean, moderation_restricted_until timestamptz, moderation_reason text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor_is_owner boolean; v_actor_player_id text; v_profile public.profiles%rowtype;
  v_old_stars integer; v_hours integer; v_clean_reason text;
begin
  select (coalesce(p.is_owner, false) or p.role = 'owner'), p.player_id into v_actor_is_owner, v_actor_player_id
  from public.profiles p where p.auth_user_id = (select auth.uid());
  if coalesce(v_actor_is_owner, false) = false then raise exception 'Solo el propietario de Vicetagram puede moderar cuentas.'; end if;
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

create policy user_reports_select_owner on public.user_reports for select to authenticated
using (exists (select 1 from public.profiles actor where actor.auth_user_id = (select auth.uid()) and (coalesce(actor.is_owner, false) or actor.role = 'owner')));
