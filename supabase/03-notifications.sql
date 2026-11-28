-- =====================================================================
--  Phone notifications for admins and the Owner.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- One row per phone/computer that turned notifications on.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  locale text not null default 'en' check (locale in ('en', 'bg')),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Private server settings (e.g. the notification signing keys).
-- Created automatically by the website the first time it's needed.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

-- Only the server (secret key) may touch these tables: RLS on, no policies,
-- and no access at all for the public website roles.
alter table public.push_subscriptions enable row level security;
alter table public.app_secrets enable row level security;
revoke all on public.push_subscriptions, public.app_secrets from anon, authenticated;
grant all on public.push_subscriptions, public.app_secrets to service_role;

notify pgrst, 'reload schema';
