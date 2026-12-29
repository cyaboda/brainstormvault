-- No content is seeded. Create the first administrator after inviting them
-- through Supabase Auth (Auth > Users), then run with that exact UUID.
-- Never grant authority from user-editable auth metadata.
-- insert into public.admin_users(id) values ('<invited-auth-user-uuid>');

-- Private URL-only preview endpoint, called only with this service role from
-- the server after admin authorization.
