-- =====================================================================
--  Admins change an order's status through ONE checked function
--  (approve, reject, mark ready / completed / cancelled ...).
--  It explains exactly what's wrong instead of silently doing nothing.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================
create or replace function public.admin_set_order_status(
  p_order_id uuid,
  p_status text,
  p_expected text default null,   -- only change it if the order is currently in this status
  p_note text default null
)
returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_role text;
  v_order public.orders;
begin
  if auth.uid() is null then
    raise exception 'Not logged in' using errcode = '28000';
  end if;

  select role::text into v_role from public.profiles where id = auth.uid();
  if v_role is null then
    raise exception 'Your account has no profile row' using errcode = 'P0001';
  end if;
  if v_role not in ('admin', 'owner') then
    raise exception 'Only admins can change orders (your role is "%")', v_role using errcode = 'P0001';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0001';
  end if;

  if p_expected is not null and v_order.status::text <> p_expected then
    raise exception 'Order #% is already "%"', v_order.order_number, v_order.status using errcode = 'P0001';
  end if;

  if v_order.status::text = p_status then
    return v_order;
  end if;

  -- The status triggers still run: stock goes back on cancel, invalid steps are refused.
  update public.orders
     set status = p_status::public.order_status,
         admin_note = coalesce(p_note, admin_note)
   where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke execute on function public.admin_set_order_status(uuid, text, text, text) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
