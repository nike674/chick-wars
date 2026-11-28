-- =====================================================================
--  FIX: let the website read/write the tables (Row Level Security still
--  decides WHICH rows each person may see or change).
--  Newer Supabase projects don't grant this automatically for tables
--  created in the SQL Editor. Safe to run more than once.
-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;

-- Public shop data: anyone may read (only admins may change, via RLS).
grant select on public.packs, public.pack_images, public.pickup_people, public.settings
  to anon, authenticated;
grant insert, update, delete on public.packs, public.pack_images, public.pickup_people
  to authenticated;
grant update on public.settings to authenticated;

-- Accounts, tags
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.tags, public.profile_tags to authenticated;

-- Orders (created only through place_order(); admins update status)
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- Server-side admin key (used later for Stripe payments) gets full access.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Functions
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.place_order(jsonb, public.delivery_type, public.payment_method, uuid, text, text, text)
  to authenticated, service_role;

-- Storage: let admins upload pack pictures
grant select, insert, update, delete on storage.objects to authenticated;

-- Make the website notice the changes right away.
notify pgrst, 'reload schema';
