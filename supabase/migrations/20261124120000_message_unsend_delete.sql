-- Message actions: Unsend, Delete for me (and Mark as unread, which needs no schema).
--
--   unsent_at       Set when the sender unsends a message. Its text and attachment
--                   are wiped and it disappears for everyone. The row is kept only so
--                   a reply that quoted it can show "Message unsent".
--
--   message_hidden  "Delete for me": hides one message for one user only.
--                   source = 'bounded' (doctor ↔ patient chat) or 'community'.
--
-- Not applied automatically: run it in the Supabase SQL editor (or CLI).

alter table public.bounded_messages add column if not exists unsent_at timestamptz;
alter table public.community_messages add column if not exists unsent_at timestamptz;

create table if not exists public.message_hidden (
  user_id uuid not null,
  source text not null check (source in ('bounded', 'community')),
  message_id uuid not null,
  hidden_at timestamptz not null default now(),
  primary key (user_id, source, message_id)
);

create index if not exists message_hidden_user_source_idx on public.message_hidden (user_id, source);

-- Only the server (service role) reads or writes this table.
alter table public.message_hidden enable row level security;
