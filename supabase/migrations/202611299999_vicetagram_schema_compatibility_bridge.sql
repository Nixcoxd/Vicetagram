-- Align the existing Vicetagram schema with the 2.0 security and feature migrations.
-- Additive only: preserves all existing rows and legacy columns.
alter table public.profiles
  add column if not exists is_owner boolean not null default false,
  add column if not exists role text not null default 'user';

alter table public.call_signals
  add column if not exists ice_candidates jsonb not null default '[]'::jsonb,
  add column if not exists duration_seconds numeric(10,2);

alter table public.friend_requests
  add column if not exists from_player text,
  add column if not exists to_player text;

update public.friend_requests
set from_player = coalesce(from_player, sender_id, sender_username),
    to_player = coalesce(to_player, recipient_id, receiver_username)
where from_player is null or to_player is null;

create index if not exists friend_requests_from_to_status_idx
  on public.friend_requests (from_player, to_player, status);
create index if not exists friend_requests_to_status_idx
  on public.friend_requests (to_player, status, created_at desc);

-- Preserve legacy comment columns while exposing the 2.0 API fields.
alter table public.comments
  add column if not exists player_id text,
  add column if not exists body text;

update public.comments
set player_id = coalesce(player_id, username),
    body = coalesce(body, content)
where player_id is null or body is null;
