-- =====================================================================
--  Let customers cancel their OWN order while it is still unpaid.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================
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

  -- Only your own order, and only while it hasn't been paid yet.
  -- (The status trigger gives the packs back automatically.)
  update public.orders
     set status = 'cancelled'
   where id = p_order_id
     and user_id = auth.uid()
     and status = 'pending_payment'
  returning * into v_order;

  if not found then
    raise exception 'This order can no longer be cancelled' using errcode = 'P0001';
  end if;

  return v_order;
end;
$$;

revoke execute on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
