-- =====================================================================
--  Admin panel (Phase 5): lets admins manage pack pictures in Storage.
--  Supabase needs a "select" rule on the files to delete or replace them.
--  (The pictures are public anyway – this only affects the Storage API.)
--  Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================
drop policy if exists "pack-images: admin read" on storage.objects;
create policy "pack-images: admin read" on storage.objects for select to authenticated
  using (bucket_id = 'pack-images' and public.is_admin());

-- Make sure admins can manage pack data, pictures, pickup people, settings,
-- tags and roles (same as 02-grants.sql, repeated here in case it was skipped).
grant select, insert, update, delete on public.packs, public.pack_images, public.pickup_people to authenticated;
grant select, update on public.settings, public.profiles to authenticated;
grant select, insert, update, delete on public.tags, public.profile_tags to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;

notify pgrst, 'reload schema';
