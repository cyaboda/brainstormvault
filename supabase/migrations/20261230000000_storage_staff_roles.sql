-- The staff predicate requires authenticated EXECUTE on public.cms_admin().
-- Anonymous downloads are evaluated only by library_public_read.
alter policy library_staff_read on storage.objects to authenticated;
alter policy library_staff_insert on storage.objects to authenticated;
alter policy library_staff_remove on storage.objects to authenticated;
