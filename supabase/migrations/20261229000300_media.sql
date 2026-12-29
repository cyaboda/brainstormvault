-- No public bucket. Eligibility is checked on each download, including scheduled items.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('brainstorm-library','brainstorm-library',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']);
create function cms_internal.released(object_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from cms_internal.live c join public.content_assets r on r.item_id=c.id
 join public.media_assets a on a.id=r.asset_id where a.path=object_path)
$$;
revoke all on function cms_internal.released(text) from public;
grant usage on schema cms_internal to anon,authenticated;
revoke all on cms_internal.live from public,anon,authenticated;
grant execute on function cms_internal.released(text) to anon,authenticated;
grant execute on function public.cms_admin() to public;
create policy library_public_read on storage.objects for select to anon,authenticated
using(bucket_id='brainstorm-library' and storage.allow_only_operation('object.get_authenticated') and cms_internal.released(name));
create policy library_staff_read on storage.objects for select to public
using(bucket_id='brainstorm-library' and (select public.cms_admin()));
create policy library_staff_insert on storage.objects for insert to public
with check(bucket_id='brainstorm-library' and (select public.cms_admin()));
create function cms_internal.storage_admin_remove(object_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.cms_admin() and not exists(select from public.media_assets where path=object_path)
$$;
revoke all on function cms_internal.storage_admin_remove(text) from public;
grant execute on function cms_internal.storage_admin_remove(text) to public;
create policy library_staff_remove on storage.objects for delete to public
using(bucket_id='brainstorm-library' and cms_internal.storage_admin_remove(name));
