-- Vicetagram 2.0: safe Auth profile creation and call signaling authorization.
-- Prepared for manual review/application against the owner's reported schema.
-- This migration has NOT been applied by the assistant.

alter table public.profiles
  add column if not exists auth_user_id uuid;

create unique index if not exists profiles_auth_user_id_unique
  on public.profiles (auth_user_id)
  where auth_user_id is not null;

create or replace function public.current_vicetagram_player_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_id
  from public.profiles p
  where p.auth_user_id = (select auth.uid())
  limit 1
$$;

revoke all on function public.current_vicetagram_player_id() from public, anon;
grant execute on function public.current_vicetagram_player_id() to authenticated;

do $$
begin
  if exists (
    select 1
    from public.profiles
    where player_id is not null
    group by lower(trim(player_id))
    having count(*) > 1
  ) then
    raise exception 'Hay player_id duplicados ignorando mayúsculas/espacios. Corrígelos antes de aplicar esta migración.';
  end if;
end
$$;

create unique index if not exists profiles_player_id_normalized_unique
  on public.profiles ((lower(trim(player_id))))
  where player_id is not null;

-- Auth signup creates a new profile using the real columns in public.profiles.
-- It never attaches an unverified signup to an existing legacy profile.
create or replace function public.handle_new_vicetagram_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
  v_handle text;
  v_display_name text;
  v_account_type text;
  v_inserted integer;
begin
  if v_email = '' then
    raise exception 'Se requiere un correo para crear el perfil Vicetagram.';
  end if;

  v_handle := nullif(trim(new.raw_user_meta_data ->> 'player_id'), '');
  if v_handle is null then
    v_handle := split_part(v_email, '@', 1);
  end if;

  if v_handle is null or v_handle !~ '^[A-Za-z0-9._-]{3,30}$' then
    raise exception 'El identificador de jugador debe tener entre 3 y 30 caracteres alfanuméricos, punto, guion o guion bajo.';
  end if;

  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    v_handle
  );
  -- Solo se aceptan las categorías funcionales conocidas; nunca un rol de propietario.
  v_account_type := case
    when new.raw_user_meta_data ->> 'account_type' in ('cuenta básica', 'creador de capturas')
      then new.raw_user_meta_data ->> 'account_type'
    else 'cuenta básica'
  end;

  insert into public.profiles (
    player_id,
    email,
    display_name,
    account_type,
    auth_user_id
  )
  values (
    v_handle,
    v_email,
    v_display_name,
    v_account_type,
    new.id
  )
  on conflict do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted <> 1 then
    raise exception 'El correo o el identificador ya está asociado a un perfil Vicetagram.';
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_vicetagram_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_vicetagram_profile on auth.users;
create trigger on_auth_user_created_vicetagram_profile
after insert on auth.users
for each row execute function public.handle_new_vicetagram_user();

-- Remove the known permissive development policy before applying participant rules.
alter table public.call_signals enable row level security;
drop policy if exists allow_all_call_signals_dev on public.call_signals;
drop policy if exists call_signals_read_participant on public.call_signals;
drop policy if exists call_signals_insert_caller on public.call_signals;
drop policy if exists call_signals_update_participant on public.call_signals;

create policy call_signals_read_participant
on public.call_signals
for select to authenticated
using (
  caller_id = public.current_vicetagram_player_id()
  or callee_id = public.current_vicetagram_player_id()
);

create policy call_signals_insert_caller
on public.call_signals
for insert to authenticated
with check (
  status = 'ringing'
  and caller_id = public.current_vicetagram_player_id()
  and caller_id <> callee_id
  and offer_sdp is null
  and answer_sdp is null
  and coalesce(ice_candidates, '[]'::jsonb) = '[]'::jsonb
  and exists (
    select 1 from public.profiles p
    where p.player_id = caller_id
      and coalesce(p.is_banned, false) = false
  )
  and exists (
    select 1 from public.profiles p
    where p.player_id = callee_id
      and coalesce(p.is_banned, false) = false
  )
);

create policy call_signals_update_participant
on public.call_signals
for update to authenticated
using (
  caller_id = public.current_vicetagram_player_id()
  or callee_id = public.current_vicetagram_player_id()
)
with check (
  caller_id = public.current_vicetagram_player_id()
  or callee_id = public.current_vicetagram_player_id()
);

create or replace function public.guard_call_signal_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_handle text;
  v_actor_is_banned boolean := false;
  v_expected_role text;
  v_old_candidates jsonb := coalesce(old.ice_candidates, '[]'::jsonb);
  v_new_candidates jsonb := coalesce(new.ice_candidates, '[]'::jsonb);
  v_old_count integer;
  v_new_count integer;
  v_i integer;
begin
  select p.player_id, coalesce(p.is_banned, false)
    into v_handle, v_actor_is_banned
  from public.profiles p
  where p.auth_user_id = (select auth.uid());

  if v_handle is null then
    raise exception 'Perfil no vinculado a la sesión.';
  end if;

  if coalesce(v_actor_is_banned, false)
     and (
       new.offer_sdp is distinct from old.offer_sdp
       or new.answer_sdp is distinct from old.answer_sdp
       or new.ice_candidates is distinct from old.ice_candidates
       or new.status = 'accepted'
     ) then
    raise exception 'La cuenta está suspendida y no puede iniciar ni negociar llamadas.';
  end if;

  if new.caller_id is distinct from old.caller_id
     or new.callee_id is distinct from old.callee_id
     or new.call_type is distinct from old.call_type
     or new.created_at is distinct from old.created_at then
    raise exception 'La identidad y el tipo de llamada no se pueden modificar.';
  end if;

  if new.offer_sdp is distinct from old.offer_sdp then
    if v_handle <> old.caller_id or old.offer_sdp is not null then
      raise exception 'Solo el emisor puede establecer la oferta SDP inicial.';
    end if;
  end if;

  if new.answer_sdp is distinct from old.answer_sdp then
    if v_handle <> old.callee_id or old.answer_sdp is not null then
      raise exception 'Solo el destinatario puede establecer la respuesta SDP inicial.';
    end if;
  end if;

  if new.ice_candidates is distinct from old.ice_candidates then
    if new.ice_candidates is null
       or jsonb_typeof(v_old_candidates) <> 'array'
       or jsonb_typeof(v_new_candidates) <> 'array' then
      raise exception 'La lista ICE debe ser un arreglo JSON.';
    end if;

    v_old_count := jsonb_array_length(v_old_candidates);
    v_new_count := jsonb_array_length(v_new_candidates);

    if v_new_count < v_old_count then
      raise exception 'No se pueden eliminar candidatos ICE existentes.';
    end if;

    if v_old_count > 0 then
      for v_i in 0..(v_old_count - 1) loop
        if v_new_candidates -> v_i is distinct from v_old_candidates -> v_i then
          raise exception 'No se pueden modificar candidatos ICE existentes.';
        end if;
      end loop;
    end if;

    v_expected_role := case
      when v_handle = old.caller_id then 'caller'
      when v_handle = old.callee_id then 'callee'
      else null
    end;

    if v_expected_role is null then
      raise exception 'No autorizado para añadir candidatos ICE.';
    end if;

    if v_new_count > v_old_count then
      for v_i in v_old_count..(v_new_count - 1) loop
        if coalesce(v_new_candidates -> v_i ->> 'role', '') <> v_expected_role
           or v_new_candidates -> v_i -> 'candidate' is null then
          raise exception 'Solo puedes añadir tus propios candidatos ICE.';
        end if;
      end loop;
    end if;
  end if;

  if new.status is distinct from old.status then
    if v_handle = old.callee_id
       and old.status = 'ringing'
       and new.status in ('accepted', 'declined') then
      null;
    elsif v_handle in (old.caller_id, old.callee_id)
       and old.status in ('ringing', 'accepted')
       and new.status = 'ended' then
      null;
    else
      raise exception 'Transición de estado de llamada no autorizada.';
    end if;
  end if;

  if new.duration_seconds is distinct from old.duration_seconds then
    if new.status <> 'ended'
       or v_handle not in (old.caller_id, old.callee_id)
       or new.duration_seconds < 0 then
      raise exception 'La duración solo se puede registrar al finalizar una llamada.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_call_signal_update on public.call_signals;
create trigger guard_call_signal_update
before update on public.call_signals
for each row execute function public.guard_call_signal_update();

revoke all on function public.guard_call_signal_update() from public, anon, authenticated;

revoke all on table public.call_signals from public, anon, authenticated;
grant select, insert, update on table public.call_signals to authenticated;

do $$
declare
  v_sequence text;
begin
  v_sequence := pg_get_serial_sequence('public.call_signals', 'id');
  if v_sequence is not null then
    execute format('grant usage, select on sequence %s to authenticated', v_sequence);
    execute format('revoke all on sequence %s from public, anon', v_sequence);
  end if;
end
$$;

create index if not exists call_signals_callee_status_created_idx
  on public.call_signals (callee_id, status, created_at desc);
create index if not exists call_signals_caller_created_idx
  on public.call_signals (caller_id, created_at desc);
