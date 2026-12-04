-- =====================================================================
--  TRADE BOARD + PRIVATE CHAT (with safety rules)
--   * Only people with at least one APPROVED order (and admins) can read
--     or write. Strangers who just signed up can't see anything.
--   * Phone numbers, emails, links and @handles are hidden automatically.
--   * People appear as "Nikola D." (first name + initial), never full names.
--   * Admins can read every chat, delete anything, and block people.
--   * Report button → admins get a notification.
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------
create table if not exists public.chat_bans (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.trade_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default '',
  author_is_admin boolean not null default false,
  title text not null check (char_length(title) between 1 and 80),
  have text not null default '' check (char_length(have) <= 300),
  want text not null default '' check (char_length(want) <= 300),
  body text not null default '' check (char_length(body) <= 1000),
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now()
);
create index if not exists trade_posts_activity on public.trade_posts (closed, last_activity_at desc);

create table if not exists public.trade_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.trade_posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default '',
  author_is_admin boolean not null default false,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists trade_replies_post on public.trade_replies (post_id, created_at);

-- A private chat between exactly two people (user_a < user_b, so each pair has one chat).
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  name_a text not null default '',
  name_b text not null default '',
  a_read_at timestamptz not null default now(),
  b_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index if not exists conversations_a on public.conversations (user_a, last_message_at desc);
create index if not exists conversations_b on public.conversations (user_b, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  sender_name text not null default '',
  sender_is_admin boolean not null default false,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conv on public.messages (conversation_id, created_at);

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('post', 'reply', 'message')),
  target_id uuid not null,
  target_author_id uuid references public.profiles (id) on delete set null,
  target_text text not null default '',   -- copy, so admins still see it if it's deleted
  link text not null default '',
  reason text not null default '' check (char_length(reason) <= 300),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------

-- Who may use the chat: admins, or people with an approved order, and not blocked.
create or replace function public.can_chat(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_user is not null
     and not exists (select 1 from public.chat_bans where profile_id = p_user)
     and (
       exists (select 1 from public.profiles where id = p_user and role in ('admin', 'owner'))
       or exists (select 1 from public.orders where user_id = p_user
                  and status::text in ('pending_payment', 'paid', 'ready', 'sent', 'completed'))
     );
$$;

-- "Nikola Dingilev" → "Nikola D."
create or replace function public.chat_name(p_user uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce(
    nullif(trim(
      split_part(trim(coalesce(p.full_name, '')), ' ', 1)
      || case when position(' ' in trim(coalesce(p.full_name, ''))) > 0
              then ' ' || upper(left(trim(split_part(trim(p.full_name), ' ', 2)), 1)) || '.'
              else '' end
    ), ''),
    'Member')
  from public.profiles p where p.id = p_user;
$$;

create or replace function public.is_admin_user(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = p_user and role in ('admin', 'owner'));
$$;

-- Hide contact details: phone numbers, emails, links, @handles.
create or replace function public.chat_clean(p text)
returns text language sql immutable set search_path = ''
as $$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    trim(coalesce(p, '')),
    '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[hidden]', 'g'),             -- email
    '(https?://|www\.)\S+', '[hidden]', 'gi'),                                        -- links
    '\m[A-Za-z0-9-]+\.(com|net|org|bg|eu|io|me|gg|ly|app|link|to|tv|co)\M\S*', '[hidden]', 'gi'), -- domains
    '\+?\d[\d\s().-]{6,}\d', '[hidden]', 'g'),                                        -- phone numbers
    '(^|\s)@[A-Za-z0-9_.]{2,}', '\1[hidden]', 'g');                                   -- @handles
$$;

-- Fills in the name, cleans the text and stops spam (server side, can't be skipped).
create or replace function public.chat_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_recent int;
begin
  if auth.uid() is not null and not public.can_chat(auth.uid()) then
    raise exception 'Chat is not unlocked for your account' using errcode = 'P0001';
  end if;

  if tg_table_name = 'trade_posts' then
    new.author_id := coalesce(auth.uid(), new.author_id);
    new.author_name := public.chat_name(new.author_id);
    new.author_is_admin := public.is_admin_user(new.author_id);
    new.title := left(public.chat_clean(new.title), 80);
    new.have := left(public.chat_clean(new.have), 300);
    new.want := left(public.chat_clean(new.want), 300);
    new.body := left(public.chat_clean(new.body), 1000);
    select count(*) into v_recent from public.trade_posts
     where author_id = new.author_id and created_at > now() - interval '1 hour';
    if v_recent >= 5 then
      raise exception 'Too many posts – please wait a bit' using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'trade_replies' then
    new.author_id := coalesce(auth.uid(), new.author_id);
    new.author_name := public.chat_name(new.author_id);
    new.author_is_admin := public.is_admin_user(new.author_id);
    new.body := left(public.chat_clean(new.body), 1000);
    select count(*) into v_recent from public.trade_replies
     where author_id = new.author_id and created_at > now() - interval '1 minute';
    if v_recent >= 6 then
      raise exception 'Too many messages – please wait a minute' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.trade_posts where id = new.post_id and closed) then
      raise exception 'This trade offer is closed' using errcode = 'P0001';
    end if;
    update public.trade_posts set last_activity_at = now() where id = new.post_id;
  elsif tg_table_name = 'messages' then
    new.sender_id := coalesce(auth.uid(), new.sender_id);
    new.sender_name := public.chat_name(new.sender_id);
    new.sender_is_admin := public.is_admin_user(new.sender_id);
    new.body := left(public.chat_clean(new.body), 1000);
    select count(*) into v_recent from public.messages
     where sender_id = new.sender_id and created_at > now() - interval '1 minute';
    if v_recent >= 15 then
      raise exception 'Too many messages – please wait a minute' using errcode = 'P0001';
    end if;
    update public.conversations
       set last_message_at = now(),
           a_read_at = case when user_a = new.sender_id then now() else a_read_at end,
           b_read_at = case when user_b = new.sender_id then now() else b_read_at end
     where id = new.conversation_id;
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trade_posts_before_insert on public.trade_posts;
create trigger trade_posts_before_insert before insert on public.trade_posts
  for each row execute function public.chat_before_insert();
drop trigger if exists trade_replies_before_insert on public.trade_replies;
create trigger trade_replies_before_insert before insert on public.trade_replies
  for each row execute function public.chat_before_insert();
drop trigger if exists messages_before_insert on public.messages;
create trigger messages_before_insert before insert on public.messages
  for each row execute function public.chat_before_insert();

-- Authors may only open/close their post (not rewrite it after people replied).
create or replace function public.trade_post_before_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.author_id := old.author_id;
    new.author_name := old.author_name;
    new.author_is_admin := old.author_is_admin;
    new.title := old.title;
    new.have := old.have;
    new.want := old.want;
    new.body := old.body;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
drop trigger if exists trade_posts_before_update on public.trade_posts;
create trigger trade_posts_before_update before update on public.trade_posts
  for each row execute function public.trade_post_before_update();

-- Start (or reopen) a private chat with someone. Both must be allowed to chat.
create or replace function public.start_conversation(p_other uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_a uuid;
  v_b uuid;
  v_id uuid;
begin
  if not public.can_chat(v_me) then
    raise exception 'Chat is not unlocked for your account' using errcode = 'P0001';
  end if;
  if p_other is null or p_other = v_me then
    raise exception 'You can''t chat with yourself' using errcode = 'P0001';
  end if;
  if not public.can_chat(p_other) then
    raise exception 'This person can''t receive messages' using errcode = 'P0001';
  end if;
  v_a := least(v_me, p_other);
  v_b := greatest(v_me, p_other);
  insert into public.conversations (user_a, user_b, name_a, name_b)
  values (v_a, v_b, public.chat_name(v_a), public.chat_name(v_b))
  on conflict (user_a, user_b) do update set name_a = excluded.name_a, name_b = excluded.name_b
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.mark_conversation_read(p_id uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.conversations
     set a_read_at = case when user_a = auth.uid() then now() else a_read_at end,
         b_read_at = case when user_b = auth.uid() then now() else b_read_at end
   where id = p_id and auth.uid() in (user_a, user_b);
$$;

-- Report something. Keeps a copy of the text for the admins.
create or replace function public.report_chat(p_kind text, p_target uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_author uuid;
  v_text text;
  v_link text;
  v_id uuid;
begin
  if not public.can_chat(auth.uid()) then
    raise exception 'Chat is not unlocked for your account' using errcode = 'P0001';
  end if;
  if p_kind = 'post' then
    select author_id, title || E'\n' || have || E'\n' || want || E'\n' || body, '/trade/' || id
      into v_author, v_text, v_link from public.trade_posts where id = p_target;
  elsif p_kind = 'reply' then
    select author_id, body, '/trade/' || post_id
      into v_author, v_text, v_link from public.trade_replies where id = p_target;
  elsif p_kind = 'message' then
    select m.sender_id, m.body, '/messages/' || m.conversation_id
      into v_author, v_text, v_link
      from public.messages m join public.conversations c on c.id = m.conversation_id
     where m.id = p_target and auth.uid() in (c.user_a, c.user_b);
  end if;
  if v_link is null then
    raise exception 'Not found' using errcode = 'P0001';
  end if;
  insert into public.chat_reports (reporter_id, kind, target_id, target_author_id, target_text, link, reason)
  values (auth.uid(), p_kind, p_target, v_author, left(v_text, 1500), v_link, left(coalesce(p_reason, ''), 300))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------
alter table public.chat_bans     enable row level security;
alter table public.trade_posts   enable row level security;
alter table public.trade_replies enable row level security;
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.chat_reports  enable row level security;

drop policy if exists "chat_bans: admin" on public.chat_bans;
create policy "chat_bans: admin" on public.chat_bans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "trade_posts: read" on public.trade_posts;
drop policy if exists "trade_posts: insert" on public.trade_posts;
drop policy if exists "trade_posts: update" on public.trade_posts;
drop policy if exists "trade_posts: delete" on public.trade_posts;
create policy "trade_posts: read" on public.trade_posts for select to authenticated
  using (public.can_chat((select auth.uid())) or public.is_admin());
create policy "trade_posts: insert" on public.trade_posts for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_chat((select auth.uid())));
create policy "trade_posts: update" on public.trade_posts for update to authenticated
  using (author_id = (select auth.uid()) or public.is_admin())
  with check (author_id = (select auth.uid()) or public.is_admin());
create policy "trade_posts: delete" on public.trade_posts for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

drop policy if exists "trade_replies: read" on public.trade_replies;
drop policy if exists "trade_replies: insert" on public.trade_replies;
drop policy if exists "trade_replies: delete" on public.trade_replies;
create policy "trade_replies: read" on public.trade_replies for select to authenticated
  using (public.can_chat((select auth.uid())) or public.is_admin());
create policy "trade_replies: insert" on public.trade_replies for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_chat((select auth.uid())));
create policy "trade_replies: delete" on public.trade_replies for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

-- Private chats: only the two people in it – and admins (for safety).
drop policy if exists "conversations: read" on public.conversations;
create policy "conversations: read" on public.conversations for select to authenticated
  using ((select auth.uid()) in (user_a, user_b) or public.is_admin());

drop policy if exists "messages: read" on public.messages;
drop policy if exists "messages: insert" on public.messages;
drop policy if exists "messages: delete" on public.messages;
create policy "messages: read" on public.messages for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.conversations c
               where c.id = conversation_id and (select auth.uid()) in (c.user_a, c.user_b))
  );
create policy "messages: insert" on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and public.can_chat((select auth.uid()))
    and exists (select 1 from public.conversations c
                where c.id = conversation_id and (select auth.uid()) in (c.user_a, c.user_b))
  );
create policy "messages: delete" on public.messages for delete to authenticated
  using (sender_id = (select auth.uid()) or public.is_admin());

drop policy if exists "chat_reports: admin" on public.chat_reports;
create policy "chat_reports: admin" on public.chat_reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Access for the website
-- ---------------------------------------------------------------------
grant select, insert, update, delete on public.trade_posts, public.trade_replies to authenticated;
grant select on public.conversations to authenticated;
grant select, insert, delete on public.messages to authenticated;
grant select, insert, update, delete on public.chat_bans, public.chat_reports to authenticated;
grant all on public.chat_bans, public.trade_posts, public.trade_replies, public.conversations,
  public.messages, public.chat_reports to service_role;

revoke execute on function public.can_chat(uuid), public.chat_name(uuid), public.is_admin_user(uuid),
  public.start_conversation(uuid), public.mark_conversation_read(uuid),
  public.report_chat(text, uuid, text) from public, anon;
grant execute on function public.can_chat(uuid), public.start_conversation(uuid),
  public.mark_conversation_read(uuid), public.report_chat(text, uuid, text) to authenticated, service_role;
grant execute on function public.chat_name(uuid), public.is_admin_user(uuid) to service_role;

notify pgrst, 'reload schema';
