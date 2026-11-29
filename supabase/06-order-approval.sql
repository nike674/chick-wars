-- =====================================================================
--  Admins approve ORDERS (not accounts).
--  Every new order starts as "awaiting_approval"; an admin approves it
--  (→ pending payment) or rejects it (→ cancelled, packs back on sale).
--  Works whether or not 05-approval.sql was run before.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- 1) New order status
alter type public.order_status add value if not exists 'awaiting_approval' before 'pending_payment';

-- 2) Undo account approval (from 05, if it was run)
drop trigger if exists orders_require_approved on public.orders;
drop function if exists public.require_approved_order();
drop policy if exists "pickup_people: approved read" on public.pickup_people;
drop policy if exists "pickup_people: public read" on public.pickup_people;
drop policy if exists "pickup_people: logged-in read" on public.pickup_people;
-- Pickup people are visible to logged-in users only (not to anonymous visitors).
create policy "pickup_people: logged-in read" on public.pickup_people
  for select to authenticated using (true);
revoke select on public.pickup_people from anon;
grant select on public.pickup_people to authenticated;

-- 4) Customers may cancel while the order waits for approval OR payment
create or replace function public.cancel_my_order(p_order_id uuid)
returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if auth.uid() is null then
    raise exception 'You need to be logged in' using errcode = '28000';
  end if;

  update public.orders
     set status = 'cancelled'
   where id = p_order_id
     and user_id = auth.uid()
     and status::text in ('awaiting_approval', 'pending_payment')
  returning * into v_order;

  if not found then
    raise exception 'This order can no longer be cancelled' using errcode = 'P0001';
  end if;
  return v_order;
end;
$$;
revoke execute on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated, service_role;

-- 5) New orders start as "awaiting_approval".
--    (Set by a trigger so place_order() doesn't need to change.)
create or replace function public.new_order_awaits_approval()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.status := 'awaiting_approval';
  return new;
end;
$$;
drop trigger if exists orders_await_approval on public.orders;
create trigger orders_await_approval before insert on public.orders
  for each row execute function public.new_order_awaits_approval();

-- 6) Only allow sensible status changes for an order waiting for approval:
--    approve (→ pending_payment) or reject (→ cancelled).
create or replace function public.check_approval_step()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.status::text = 'awaiting_approval'
     and new.status::text not in ('awaiting_approval', 'pending_payment', 'cancelled') then
    raise exception 'Approve the order first' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists orders_check_approval_step on public.orders;
create trigger orders_check_approval_step before update of status on public.orders
  for each row execute function public.check_approval_step();

notify pgrst, 'reload schema';
