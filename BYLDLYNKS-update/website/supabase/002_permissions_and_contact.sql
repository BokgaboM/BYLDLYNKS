-- ==========================================================================
-- BYLDLYNKS — 002: website permissions + contact form messages
-- Run ONCE, after schema.sql: Supabase → SQL Editor → New query → paste → Run.
--
-- Why: new Supabase projects don't let the website's publishable key use a
-- table until it is GRANTed. Row Level Security (from schema.sql) still
-- decides WHICH rows each person can see or change.
-- ==========================================================================

-- 1. Contact form messages: anyone can send, only admins can read
create table if not exists public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 120),
  email       text not null check (length(email) between 3 and 254 and email like '%@%'),
  message     text not null check (length(message) between 1 and 5000),
  handled     boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
create policy "contact anyone can send" on public.contact_messages for insert to anon, authenticated with check (handled = false);
create policy "contact admins read"     on public.contact_messages for select using (public.is_admin());
create policy "contact admins update"   on public.contact_messages for update using (public.is_admin());

-- 2. Signed-in users: may use every table; RLS limits them to their own rows
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 3. Visitors who are not signed in: read the public marketplace only, and send contact messages
grant select on public.categories, public.professional_profiles, public.professional_categories,
                public.portfolio_items, public.stores, public.products, public.jobs, public.reviews to anon;
grant insert on public.contact_messages to anon;

-- 4. Profiles: everyone sees the public columns. Phone numbers and suspension flags stay private.
revoke select on public.profiles from anon, authenticated;
grant select (id, role, full_name, avatar_url, city, province, verification, created_at) on public.profiles to anon, authenticated;

-- Your own full profile (including your phone number): select * from public.my_profile();
create or replace function public.my_profile()
returns setof public.profiles language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid();
$$;
revoke execute on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- 5. Server-side code (Edge Functions with the secret key) can do everything
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- 6. Tables added later get the signed-in grant automatically (still protected by RLS)
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
