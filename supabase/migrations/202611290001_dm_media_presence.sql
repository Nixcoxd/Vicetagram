-- Vicetagram DM media and presence foundation.
-- This migration is intentionally conservative: the current application maps
-- profiles.player_id (text) separately from auth.users.id. Do NOT authorize
-- access from user_metadata.player_id: users can edit user metadata themselves.
-- Establish an immutable auth.uid() -> player_id mapping before adding client
-- RLS policies for messages, presence, or private media.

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

alter table public.direct_messages
  add column if not exists client_message_id uuid;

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

-- Default-deny until immutable auth identity mapping and participant policies
-- are designed and verified. Do not add policies based on user_metadata.
alter table public.direct_message_presence enable row level security;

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

-- No storage.objects policies are created here. The bucket remains private.
-- Upload/download must be implemented through an authenticated server endpoint
-- that verifies the user's immutable identity and conversation membership.
