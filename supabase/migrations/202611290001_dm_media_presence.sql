-- Vicetagram DM media and presence foundation
-- Apply in Supabase SQL Editor before deploying this branch.

alter table public.direct_messages
  add column if not exists media_type text not null default 'text',
  add column if not exists media_path text,
  add column if not exists media_mime_type text,
  add column if not exists media_size_bytes bigint,
  add column if not exists duration_seconds numeric(8,2),
  add column if not exists delivered_at timestamptz,
  add column if not exists read_at timestamptz,
  add column if not exists reply_to_id bigint;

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

create table if not exists public.direct_message_presence (
  sender_id text not null,
  recipient_id text not null,
  typing_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (sender_id, recipient_id),
  check (sender_id <> recipient_id)
);

alter table public.direct_message_presence enable row level security;

drop policy if exists "dm_presence_select_participants" on public.direct_message_presence;
create policy "dm_presence_select_participants"
on public.direct_message_presence for select to authenticated
using (
  (auth.jwt() -> 'user_metadata' ->> 'player_id') = sender_id
  or (auth.jwt() -> 'user_metadata' ->> 'player_id') = recipient_id
);

drop policy if exists "dm_presence_insert_sender" on public.direct_message_presence;
create policy "dm_presence_insert_sender"
on public.direct_message_presence for insert to authenticated
with check ((auth.jwt() -> 'user_metadata' ->> 'player_id') = sender_id);

drop policy if exists "dm_presence_update_sender" on public.direct_message_presence;
create policy "dm_presence_update_sender"
on public.direct_message_presence for update to authenticated
using ((auth.jwt() -> 'user_metadata' ->> 'player_id') = sender_id)
with check ((auth.jwt() -> 'user_metadata' ->> 'player_id') = sender_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dm-media',
  'dm-media',
  false,
  20971520,
  array['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','video/mp4','video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = 20971520,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dm_media_upload_own_conversation" on storage.objects;
create policy "dm_media_upload_own_conversation"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'dm-media'
  and (storage.foldername(name))[1] = (auth.jwt() -> 'user_metadata' ->> 'player_id')
);

drop policy if exists "dm_media_read_conversation" on storage.objects;
create policy "dm_media_read_conversation"
on storage.objects for select to authenticated
using (
  bucket_id = 'dm-media'
  and (
    (storage.foldername(name))[1] = (auth.jwt() -> 'user_metadata' ->> 'player_id')
    or (storage.foldername(name))[2] = (auth.jwt() -> 'user_metadata' ->> 'player_id')
  )
);

-- Realtime publication: safe to rerun if the table is already included.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'direct_message_presence'
     ) then
    alter publication supabase_realtime add table public.direct_message_presence;
  end if;
end $$;
