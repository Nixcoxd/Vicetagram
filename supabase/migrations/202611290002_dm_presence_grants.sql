-- Apply after 202611290001_dm_media_presence.sql if the first migration
-- was already executed before this explicit grant was committed.
grant select, insert, update on table public.direct_message_presence to authenticated;
