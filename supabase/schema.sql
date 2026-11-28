-- =====================================================================
--  CHICK WARS – database setup
--  Paste this whole file into Supabase → SQL Editor → New query → Run.
--  It is safe to run only ONCE on a new project.
--  Afterwards also run 02-grants.sql (gives the website access to the tables).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------------
create type public.user_role as enum ('customer', 'admin', 'owner');
create type public.pack_status as enum ('upcoming', 'available', 'sold_out', 'archived');
create type public.order_status as enum ('pending_payment', 'paid', 'ready', 'sent', 'completed', 'cancelled');
create type public.delivery_type as enum ('pickup', 'boxnow');
create type public.payment_method as enum ('card', 'cash');

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------

-- One row per user account (created automatically on sign-up).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now()
);

-- Custom tags such as "Worker", shown as small badges.
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#3f8a3a',
  created_at timestamptz not null default now()
);

create table public.profile_tags (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (profile_id, tag_id)
);

-- Card packs / collections.
--  stock_limit      = total packs that can ever be sold (pre-orders included)
--  preorder_limit   = how many of those can be pre-ordered before release
--  stock_reserved / preorder_reserved are counted by the database itself.
create table public.packs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null,
  name_bg text not null,
  description_en text not null default '',
  description_bg text not null default '',
  price_cents integer not null check (price_cents >= 0),
  stock_limit integer not null default 0 check (stock_limit >= 0),
  stock_reserved integer not null default 0 check (stock_reserved >= 0),
  preorder_limit integer not null default 0 check (preorder_limit >= 0),
  preorder_reserved integer not null default 0 check (preorder_reserved >= 0),
  release_date date not null,
  status public.pack_status not null default 'upcoming',
  color text not null default '#3f8a3a',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- These two rules make overselling impossible at the database level.
  constraint stock_not_oversold check (stock_reserved <= stock_limit),
  constraint preorders_not_oversold check (preorder_reserved <= preorder_limit)
);

-- Pictures of a pack (files live in Storage bucket "pack-images").
create table public.pack_images (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references public.packs (id) on delete cascade,
  path text not null,            -- path inside the "pack-images" bucket
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index on public.pack_images (pack_id, position);

-- People customers can pick up from.
create table public.pickup_people (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- Shop-wide settings (exactly one row).
create table public.settings (
  id integer primary key default 1 check (id = 1),
  boxnow_fee_cents integer not null default 0 check (boxnow_fee_cents >= 0),
  shop_open boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  user_id uuid not null references public.profiles (id),
  status public.order_status not null default 'pending_payment',
  delivery_type public.delivery_type not null,
  payment_method public.payment_method not null,
  pickup_person_id uuid references public.pickup_people (id),
  boxnow_locker text,
  customer_name text,
  customer_phone text,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  delivery_fee_cents integer not null default 0 check (delivery_fee_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  stripe_session_id text unique,
  admin_note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  cancelled_at timestamptz,
  -- Box Now is card-only and needs a locker; pickup needs a person.
  constraint boxnow_card_only check (delivery_type <> 'boxnow' or payment_method = 'card'),
  constraint boxnow_needs_locker check (delivery_type <> 'boxnow' or coalesce(trim(boxnow_locker), '') <> ''),
  constraint pickup_needs_person check (delivery_type <> 'pickup' or pickup_person_id is not null)
);
create index on public.orders (user_id, created_at desc);
create index on public.orders (status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  pack_id uuid not null references public.packs (id),
  pack_name text not null,       -- copy of the name at the time of ordering
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  is_preorder boolean not null default false
);
create index on public.order_items (order_id);

-- ---------------------------------------------------------------------
-- 3. Helper functions
-- ---------------------------------------------------------------------

-- Is the logged-in user an admin (or the owner)?
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'owner')
  );
$$;

-- Keep packs.updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger packs_touch before update on public.packs
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Protect roles:
--  * only admins can change someone's role
--  * nobody can make someone Owner or demote the Owner from the website
--    (the Owner is set once, by hand, in the SQL Editor)
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  -- auth.uid() is null in the SQL Editor / server-side admin tools: allowed.
  if auth.uid() is null then
    return new;
  end if;

  if new.email is distinct from old.email then
    raise exception 'Email cannot be changed here';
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
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_profile_role();

-- The Owner's account can't be deleted through the website either.
create or replace function public.protect_owner_delete()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.role = 'owner' and auth.uid() is not null then
    raise exception 'The Owner cannot be deleted';
  end if;
  return old;
end;
$$;
create trigger profiles_protect_owner_delete before delete on public.profiles
  for each row execute function public.protect_owner_delete();

-- ---------------------------------------------------------------------
-- 4. Ordering (stock is reserved safely here)
-- ---------------------------------------------------------------------
-- place_order() is the ONLY way to create an order. It:
--   * reads prices and the Box Now fee from the database (never from the browser)
--   * reserves stock with a single atomic UPDATE per pack, so two people
--     ordering the last pack at the same moment can't both get it
--   * rolls back everything if any pack doesn't have enough stock
--
-- p_items looks like: [{"pack_id": "...", "quantity": 2}, ...]
create or replace function public.place_order(
  p_items jsonb,
  p_delivery_type public.delivery_type,
  p_payment_method public.payment_method,
  p_pickup_person_id uuid default null,
  p_boxnow_locker text default null,
  p_customer_name text default null,
  p_customer_phone text default null
)
returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_settings public.settings;
  v_order public.orders;
  v_item record;
  v_pack public.packs;
  v_subtotal integer := 0;
  v_fee integer := 0;
begin
  if v_user is null then
    raise exception 'You need to be logged in to order' using errcode = '28000';
  end if;

  select * into v_settings from public.settings where id = 1;
  if not coalesce(v_settings.shop_open, false) then
    raise exception 'The shop is closed right now' using errcode = 'P0001';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty' using errcode = 'P0001';
  end if;

  if p_delivery_type = 'boxnow' then
    if p_payment_method <> 'card' then
      raise exception 'Box Now orders must be paid by card' using errcode = 'P0001';
    end if;
    v_fee := v_settings.boxnow_fee_cents;
    p_pickup_person_id := null;
  else
    if not exists (select 1 from public.pickup_people where id = p_pickup_person_id and active) then
      raise exception 'Please choose who you pick up from' using errcode = 'P0001';
    end if;
    p_boxnow_locker := null;
  end if;

  insert into public.orders (
    user_id, delivery_type, payment_method, pickup_person_id, boxnow_locker,
    customer_name, customer_phone, subtotal_cents, delivery_fee_cents, total_cents
  ) values (
    v_user, p_delivery_type, p_payment_method, p_pickup_person_id, nullif(trim(p_boxnow_locker), ''),
    nullif(trim(p_customer_name), ''), nullif(trim(p_customer_phone), ''), 0, v_fee, 0
  ) returning * into v_order;

  -- Combine duplicate lines and lock packs in a fixed order (prevents deadlocks).
  for v_item in
    select (e ->> 'pack_id')::uuid as pack_id, sum((e ->> 'quantity')::int) as quantity
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 50 then
      raise exception 'Invalid quantity' using errcode = 'P0001';
    end if;

    -- Available pack: reserve from the normal stock.
    update public.packs
       set stock_reserved = stock_reserved + v_item.quantity
     where id = v_item.pack_id
       and status = 'available'
       and stock_reserved + v_item.quantity <= stock_limit
    returning * into v_pack;

    if found then
      insert into public.order_items (order_id, pack_id, pack_name, quantity, unit_price_cents, is_preorder)
      values (v_order.id, v_pack.id, v_pack.name_en, v_item.quantity, v_pack.price_cents, false);
    else
      -- Upcoming pack: reserve a pre-order (counts toward total stock too).
      update public.packs
         set preorder_reserved = preorder_reserved + v_item.quantity,
             stock_reserved = stock_reserved + v_item.quantity
       where id = v_item.pack_id
         and status = 'upcoming'
         and preorder_reserved + v_item.quantity <= preorder_limit
         and stock_reserved + v_item.quantity <= stock_limit
      returning * into v_pack;

      if not found then
        select * into v_pack from public.packs where id = v_item.pack_id;
        raise exception 'Not enough stock for "%"', coalesce(v_pack.name_en, 'unknown pack')
          using errcode = 'P0001';
      end if;

      insert into public.order_items (order_id, pack_id, pack_name, quantity, unit_price_cents, is_preorder)
      values (v_order.id, v_pack.id, v_pack.name_en, v_item.quantity, v_pack.price_cents, true);
    end if;

    -- Mark as sold out automatically when the last pack goes.
    update public.packs set status = 'sold_out'
     where id = v_pack.id and status = 'available' and stock_reserved >= stock_limit;

    v_subtotal := v_subtotal + v_pack.price_cents * v_item.quantity;
  end loop;

  update public.orders
     set subtotal_cents = v_subtotal, total_cents = v_subtotal + v_fee
   where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

-- When an order becomes Cancelled, give its stock back (whoever cancels it).
-- A cancelled order can't be re-opened (that would double-count stock).
create or replace function public.handle_order_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_item record;
begin
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be re-opened';
  end if;

  if new.status = 'paid' and old.status <> 'paid' and new.paid_at is null then
    new.paid_at := now();
  end if;

  if new.status = 'cancelled' and old.status <> 'cancelled' then
    new.cancelled_at := now();
    for v_item in select * from public.order_items where order_id = new.id loop
      update public.packs
         set stock_reserved = greatest(0, stock_reserved - v_item.quantity),
             preorder_reserved = case when v_item.is_preorder
                                      then greatest(0, preorder_reserved - v_item.quantity)
                                      else preorder_reserved end,
             status = case when status = 'sold_out' then 'available'::public.pack_status else status end
       where id = v_item.pack_id;
    end loop;
  end if;
  return new;
end;
$$;
create trigger orders_status_change before update of status on public.orders
  for each row execute function public.handle_order_status();

-- ---------------------------------------------------------------------
-- 5. Row Level Security (who can read / write what)
-- ---------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.tags          enable row level security;
alter table public.profile_tags  enable row level security;
alter table public.packs         enable row level security;
alter table public.pack_images   enable row level security;
alter table public.pickup_people enable row level security;
alter table public.settings      enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;

-- profiles: you see/edit yourself; admins see/edit everyone (roles guarded by trigger)
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy "profiles: update own or admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

-- tags: admins manage; everyone logged in can read tag names
create policy "tags: read" on public.tags for select to authenticated using (true);
create policy "tags: admin write" on public.tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "profile_tags: read own or admin" on public.profile_tags
  for select to authenticated using (profile_id = (select auth.uid()) or public.is_admin());
create policy "profile_tags: admin write" on public.profile_tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- packs, images, pickup people, settings: anyone can read, only admins write
create policy "packs: public read" on public.packs for select to anon, authenticated using (true);
create policy "packs: admin write" on public.packs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "pack_images: public read" on public.pack_images for select to anon, authenticated using (true);
create policy "pack_images: admin write" on public.pack_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "pickup_people: public read" on public.pickup_people for select to anon, authenticated using (true);
create policy "pickup_people: admin write" on public.pickup_people for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "settings: public read" on public.settings for select to anon, authenticated using (true);
create policy "settings: admin update" on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- orders: customers read their own; only admins change them.
-- (New orders are created only through place_order().)
create policy "orders: read own or admin" on public.orders
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "orders: admin update" on public.orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "order_items: read own or admin" on public.order_items
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );

-- Functions: only logged-in users may call place_order.
revoke execute on function public.place_order from public, anon;
grant execute on function public.place_order to authenticated;

-- ---------------------------------------------------------------------
-- 6. Storage bucket for pack pictures
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pack-images', 'pack-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "pack-images: admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'pack-images' and public.is_admin());
create policy "pack-images: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'pack-images' and public.is_admin());
create policy "pack-images: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'pack-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- 7. Starting data (change it later in the admin panel)
-- ---------------------------------------------------------------------
insert into public.settings (id, boxnow_fee_cents, shop_open) values (1, 300, true);

insert into public.pickup_people (name, position) values
  ('Pickup person 1 (rename me)', 1),
  ('Pickup person 2 (rename me)', 2);

insert into public.tags (name, color) values ('Worker', '#e07b3c');

insert into public.packs
  (slug, name_en, name_bg, description_en, description_bg, price_cents,
   stock_limit, stock_reserved, preorder_limit, preorder_reserved, release_date, status, color)
values
  ('first-hatch', 'First Hatch', 'Първо излюпване',
   'The very first Chick Wars collection.', 'Първата колекция на Chick Wars.',
   1000, 150, 150, 0, 0, '2026-10-01', 'archived', '#c9a227'),
  ('feather-storm', 'Feather Storm', 'Перена буря',
   'November''s collection: wind-powered chicks and stormy rare cards.',
   'Колекцията за ноември: пиленца с вятърни сили и бурни редки карти.',
   1250, 200, 163, 0, 0, '2026-11-01', 'available', '#3f8a3a'),
  ('frost-coop', 'Frost Coop', 'Леден курник',
   'December''s winter collection with icy chick warriors.',
   'Зимната колекция за декември с ледени пилешки воини.',
   1250, 200, 52, 80, 52, '2026-12-01', 'upcoming', '#3b82c4'),
  ('golden-egg', 'Golden Egg', 'Златното яйце',
   'A New Year special collection with golden foil cards.',
   'Специална новогодишна колекция със златни карти.',
   1500, 150, 50, 50, 50, '2027-01-01', 'upcoming', '#e07b3c');
