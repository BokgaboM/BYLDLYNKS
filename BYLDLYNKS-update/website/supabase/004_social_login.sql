-- ==========================================================================
-- BYLDLYNKS — 004: Google and Apple sign-in
-- Run once in Supabase: SQL Editor → New query → paste → Run. Safe to run twice.
--
-- People who sign up with email choose their role on the sign-up form.
-- People who use "Continue with Google / Apple" skip that form, so they are
-- created as a client with role_chosen = false. The website then asks them
-- once which role they want and saves it with set_my_role(). After that the
-- role is locked again, exactly like email accounts.
-- ==========================================================================

-- 1. Remember whether the person has picked their role yet (everyone who already exists has)
alter table public.profiles add column if not exists role_chosen boolean not null default true;

-- 2. New accounts: use the role from the sign-up form if there is one; Google/Apple accounts get to choose later.
--    Google sends the name as full_name or name, so use either.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  chosen public.user_role := 'client';
  picked boolean := false;
begin
  if new.raw_user_meta_data ->> 'role' in ('client', 'professional', 'store') then
    chosen := (new.raw_user_meta_data ->> 'role')::public.user_role;
    picked := true;
  end if;

  insert into public.profiles (id, role, full_name, phone, role_chosen)
  values (new.id, chosen,
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
          new.raw_user_meta_data ->> 'phone',
          picked);

  if chosen = 'professional' then
    insert into public.professional_profiles (id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;

-- 3. Users still can't change their own role, verification, suspension or role_chosen,
--    except through set_my_role() below (which sets a flag for this one transaction).
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null
     and coalesce(current_setting('byldlynks.allow_role', true), '') <> 'on' then
    new.role := old.role;
    new.verification := old.verification;
    new.is_suspended := old.is_suspended;
    new.role_chosen := old.role_chosen;
  end if;
  return new;
end $$;

-- 4. Pick your role, once. Admin can't be chosen; after the first pick it does nothing.
create or replace function public.set_my_role(new_role public.user_role)
returns public.user_role language plpgsql security definer set search_path = public as $$
declare
  cur record;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if new_role not in ('client', 'professional', 'store') then raise exception 'That role can''t be chosen'; end if;

  select role, role_chosen into cur from public.profiles where id = auth.uid();
  if not found then raise exception 'Profile not found'; end if;
  if cur.role_chosen then return cur.role; end if;            -- already picked: no changes

  perform set_config('byldlynks.allow_role', 'on', true);       -- only for this transaction
  update public.profiles set role = new_role, role_chosen = true where id = auth.uid();
  perform set_config('byldlynks.allow_role', '', true);

  if new_role = 'professional' then
    insert into public.professional_profiles (id) values (auth.uid()) on conflict do nothing;
  end if;
  return new_role;
end $$;

revoke execute on function public.set_my_role(public.user_role) from public, anon;
grant execute on function public.set_my_role(public.user_role) to authenticated;
