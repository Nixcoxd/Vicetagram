-- Vicetagram DM media foundation + immutable Auth/profile identity bridge.
-- Review in staging before applying. Existing profiles are linked lazily at next
-- verified login by email; no existing profile rows are deleted.

alter table public.profiles
  add column if not exists auth_user_id uuid;

create unique index if not exists profiles_auth_user_id_unique
  on public.profiles(auth_user_id)
  where auth_user_id is not null;

alter table public.direct_messages
  add column if not exists media_type text not null default 'text',
  add column if not exists media_path text,
  add column if not exists media_mime_type text,
  add column if not exists media_size_bytes bigint,
  add column if not exists duration_seconds numeric(8,2),
  add column if not exists delivered_at timestamptz,
  add column if not exists read_at timestamptz,
  add column if not exists reply_to_id bigint,
  add column if not exists client_message_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'direct_messages_media_type_check'
      and conrelid = 'public.direct_messages'::regclass
  ) then
    alter table public.direct_messages
      add constraint direct_messages_media_type_check
      check (media_type in ('text','image','audio','video','shared'));
  end if;
end $$;

create index if not exists direct_messages_recipient_created_idx
  on public.direct_messages (recipient_id, created_at desc);
create index if not exists direct_messages_sender_created_idx
  on public.direct_messages (sender_id, created_at desc);
create index if not exists direct_messages_unread_idx
  on public.direct_messages (recipient_id, read_at)
  where read_at is null;
create unique index if not exists direct_messages_sender_client_message_unique
  on public.direct_messages (sender_id, client_message_id)
  where client_message_id is not null;

create table if not exists public.direct_message_presence (
  sender_id text not null,
  recipient_id text not null,
  typing_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (sender_id, recipient_id),
  check (sender_id <> recipient_id)
);

-- A verified JWT can claim only the single profile whose email matches the
-- verified Auth email. auth_user_id is write-protected from ordinary clients.
create or replace function public.claim_my_vicetagram_profile()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_confirmed timestamptz;
  v_count integer;
  v_handle text;
begin
  if v_uid is null or v_email = '' then
    raise exception 'Se requiere una sesión autenticada.';
  end if;

  select email_confirmed_at into v_confirmed
  from auth.users
  where id = v_uid and lower(trim(email)) = v_email;

  if v_confirmed is null then
    raise exception 'Se requiere una cuenta con correo verificado.';
  end if;

  select count(*) into v_count
  from public.profiles
  where lower(trim(email)) = v_email
    and (auth_user_id is null or auth_user_id = v_uid);

  if v_count <> 1 then
    raise exception 'No existe exactamente un perfil disponible para este correo.';
  end if;

  perform set_config('vicetagram.claim_profile', 'on', true);

  update public.profiles
  set auth_user_id = v_uid
  where lower(trim(email)) = v_email
    and (auth_user_id is null or auth_user_id = v_uid)
  returning player_id into v_handle;

  if v_handle is null then
    raise exception 'No se pudo vincular el perfil a la sesión.';
  end if;

  return jsonb_build_object('player_id', v_handle);
end;
$$;

revoke all on function public.claim_my_vicetagram_profile() from public;
grant execute on function public.claim_my_vicetagram_profile() to authenticated;

create or replace function public.protect_profile_auth_user_id()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.auth_user_id is distinct from old.auth_user_id
     and coalesce(current_setting('vicetagram.claim_profile', true), '') <> 'on' then
    raise exception 'auth_user_id solo puede establecerse mediante el proceso seguro de vinculación.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_auth_user_id on public.profiles;
create trigger protect_profile_auth_user_id
before update of auth_user_id on public.profiles
for each row execute function public.protect_profile_auth_user_id();

-- Participant authorization derives solely from the immutable profiles mapping.
alter table public.direct_messages enable row level security;
drop policy if exists allow_all_dm_dev on public.direct_messages;
drop policy if exists dm_participants_select on public.direct_messages;
create policy dm_participants_select on public.direct_messages
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.auth_user_id = auth.uid()
      and p.player_id in (sender_id, recipient_id)
  )
);

drop policy if exists dm_sender_insert on public.direct_messages;
create policy dm_sender_insert on public.direct_messages
for insert to authenticated
with check (
  exists (select 1 from public.profiles p
          where p.auth_user_id = auth.uid() and p.player_id = sender_id)
  and exists (select 1 from public.profiles p where p.player_id = recipient_id)
);

drop policy if exists dm_participant_update on public.direct_messages;
create policy dm_participant_update on public.direct_messages
for update to authenticated
using (
  exists (select 1 from public.profiles p
          where p.auth_user_id = auth.uid()
            and p.player_id in (sender_id, recipient_id))
)
with check (
  exists (select 1 from public.profiles p
          where p.auth_user_id = auth.uid()
            and p.player_id in (sender_id, recipient_id))
);

drop policy if exists dm_sender_delete on public.direct_messages;
create policy dm_sender_delete on public.direct_messages
for delete to authenticated
using (
  exists (select 1 from public.profiles p
          where p.auth_user_id = auth.uid() and p.player_id = sender_id)
);

alter table public.direct_message_presence enable row level security;
drop policy if exists dm_presence_select_participants on public.direct_message_presence;
create policy dm_presence_select_participants on public.direct_message_presence
for select to authenticated
using (
  exists (select 1 from public.profiles p
          where p.auth_user_id = auth.uid()
            and p.player_id in (sender_id, recipient_id))
);
drop policy if exists dm_presence_insert_sender on public.direct_message_presence;
create policy dm_presence_insert_sender on public.direct_message_presence
for insert to authenticated
with check (
  exists (select 1 from public.profiles p
          where p.auth_user_id = auth.uid() and p.player_id = sender_id)
  and exists (select 1 from public.profiles p where p.player_id = recipient_id)
);
drop policy if exists dm_presence_update_sender on public.direct_message_presence;
create policy dm_presence_update_sender on public.direct_message_presence
for update to authenticated
using (exists (select 1 from public.profiles p
               where p.auth_user_id = auth.uid() and p.player_id = sender_id))
with check (exists (select 1 from public.profiles p
                    where p.auth_user_id = auth.uid() and p.player_id = sender_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dm-media', 'dm-media', false, 20971520,
  array['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','video/mp4','video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Private object policies use folder layout <sender_handle>/<recipient_handle>/<file>.
drop policy if exists dm_media_upload_participant on storage.objects;
create policy dm_media_upload_participant on storage.objects
for insert to authenticated
with check (
  bucket_id = 'dm-media'
  and exists (
    select 1 from public.profiles p
    where p.auth_user_id = auth.uid()
      and p.player_id = (storage.foldername(name))[1]
  )
  and exists (
    select 1 from public.profiles p
    where p.player_id = (storage.foldername(name))[2]
  )
);
drop policy if exists dm_media_read_participant on storage.objects;
create policy dm_media_read_participant on storage.objects
for select to authenticated
using (
  bucket_id = 'dm-media'
  and (
    exists (select 1 from public.profiles p
            where p.auth_user_id = auth.uid()
              and p.player_id = (storage.foldername(name))[1])
    or exists (select 1 from public.profiles p
               where p.auth_user_id = auth.uid()
                 and p.player_id = (storage.foldername(name))[2])
  )
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'direct_message_presence'
     ) then
    alter publication supabase_realtime add table public.direct_message_presence;
  end if;
end $$;
