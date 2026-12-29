-- Keep SELECT on its read policy so the linter and planner avoid overlapping
-- permissive policies. Writes still require the allowlisted administrator.
do $$
declare t text;
begin
 foreach t in array array['content_items','release_private_details','tracks','track_codes','content_links','content_assets','media_assets'] loop
  execute format('drop policy staff_write on public.%I',t);
  execute format('create policy staff_insert on public.%I for insert to authenticated with check ((select public.cms_admin()))',t);
  execute format('create policy staff_update on public.%I for update to authenticated using ((select public.cms_admin())) with check ((select public.cms_admin()))',t);
  execute format('create policy staff_delete on public.%I for delete to authenticated using ((select public.cms_admin()))',t);
 end loop;
end $$;
