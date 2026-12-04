-- =====================================================================
--  Allow deleting a pack when all its orders are cancelled or completed.
--  Old orders keep the pack's name (order_items.pack_name), they just stop
--  linking to the deleted pack. Packs with ACTIVE orders still can't be deleted.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- 1) Old order lines may lose their link to a deleted pack.
alter table public.order_items alter column pack_id drop not null;
alter table public.order_items drop constraint if exists order_items_pack_id_fkey;
alter table public.order_items
  add constraint order_items_pack_id_fkey
  foreign key (pack_id) references public.packs (id) on delete set null;

-- 2) …but never while someone still has an active order for it.
create or replace function public.protect_pack_delete()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.order_items i
    join public.orders o on o.id = i.order_id
    where i.pack_id = old.id
      and o.status::text not in ('cancelled', 'completed')
  ) then
    raise exception 'Pack has active orders' using errcode = 'P0001';
  end if;
  return old;
end;
$$;
drop trigger if exists packs_protect_delete on public.packs;
create trigger packs_protect_delete before delete on public.packs
  for each row execute function public.protect_pack_delete();

notify pgrst, 'reload schema';
