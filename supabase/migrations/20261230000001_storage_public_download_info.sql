-- The Storage gateway looks up metadata before serving bytes from private buckets.
-- Permit this lookup only for the same published objects as the download itself.
alter policy library_public_read on storage.objects using (
  bucket_id = 'brainstorm-library'
  and (
    storage.allow_only_operation('object.get_authenticated')
    or storage.allow_only_operation('object.get_authenticated_info')
  )
  and cms_internal.released(name)
);
