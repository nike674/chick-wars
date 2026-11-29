-- =====================================================================
--  Classmates only: new accounts must be APPROVED by an admin before
--  they can order or see who the pickup people are.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

alter table public.profiles add column if not exists approved boolean not null default false;
alter table public.profiles add column if not exists school_class text;

-- Admins and the Owner are always approved; existing customers are NOT
-- (approve the ones you know on the Admin page).
update public.profiles set approved = true where role in ('admin', 'owner');

-- Is the logged-in user approved (or an admin)?
create or replace function public.is_approved()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and (approved or role in ('admin', 'owner'))
  );
$$;
grant execute on function public.is_approved() to anon, authenticated, service_role;

-- Save the class typed in at sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, school_class)
  values (
    new.id,
    new.email,
    nullif(left(new.raw_user_meta_data ->> 'full_name', 100), ''),
    nullif(left(new.raw_user_meta_data ->> 'school_class', 50), '')
  );
  return new;
end;
$$;

-- Roles AND approval can only be changed by admins.
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  -- Admins and the Owner always count as approved.
  if new.role in ('admin', 'owner') then
    new.approved := true;
  end if;

  if auth.uid() is null then
    return new;  -- SQL Editor / server: allowed
  end if;

  if new.email is distinct from old.email then
    raise exception 'Email cannot be changed here';
  end if;

  if new.approved is distinct from old.approved and not public.is_admin() then
    raise exception 'Only admins can approve accounts';
  end if;

  if new.role is distinct from old.role then
    if old.role = 'owner' then
      raise exception 'The Owner cannot be demoted';
    end if;
    if new.role = 'owner' then
      raise exception 'Only the database can make someone Owner';
    end if;
    if not public.is_admin() then
      raise exception 'Only admins can change roles';
    end if;
  end if;

  return new;
end;
$$;

-- Pickup people's names: only approved accounts may see them.
drop policy if exists "pickup_people: public read" on public.pickup_people;
drop policy if exists "pickup_people: approved read" on public.pickup_people;
create policy "pickup_people: approved read" on public.pickup_people
  for select to authenticated using (public.is_approved());
revoke select on public.pickup_people from anon;

-- Ordering requires an approved account.
create or replace function public.require_approved_order()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_approved() then
    raise exception 'Your account is waiting for approval' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists orders_require_approved on public.orders;
create trigger orders_require_approved before insert on public.orders
  for each row execute function public.require_approved_order();

notify pgrst, 'reload schema';
