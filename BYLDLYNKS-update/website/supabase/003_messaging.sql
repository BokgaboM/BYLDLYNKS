-- ==========================================================================
-- BYLDLYNKS — 003: real messaging
-- Run ONCE, after schema.sql and 002: Supabase → SQL Editor → New query → paste → Run.
-- 1. Tightens who can join a conversation (you can only add yourself to a NEW,
--    empty conversation you just created; members can add the other person).
-- 2. Switches on live delivery (Realtime) for new messages.
-- ==========================================================================

-- True when nobody has joined the conversation yet (i.e. you are creating it)
create or replace function public.conversation_is_empty(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.conversation_members where conversation_id = conv);
$$;
revoke execute on function public.conversation_is_empty(uuid) from public, anon;
grant execute on function public.conversation_is_empty(uuid) to authenticated;

drop policy if exists "members add" on public.conversation_members;
create policy "members add" on public.conversation_members for insert with check (
  (profile_id = auth.uid() and public.conversation_is_empty(conversation_id))   -- the person starting the chat
  or public.is_conversation_member(conversation_id)                             -- a member adding the other person
);

-- Live delivery of new messages (still limited by Row Level Security)
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
