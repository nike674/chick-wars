-- =====================================================================
--  Make YOUR account the Owner.
--  1. First sign up on the website with your email.
--  2. Change the email below to yours (keep the quotes).
--  3. Paste into Supabase → SQL Editor → New query → Run.
-- =====================================================================
update public.profiles
set role = 'owner'
where email = 'YOUR-EMAIL@example.com'
returning email, role;
