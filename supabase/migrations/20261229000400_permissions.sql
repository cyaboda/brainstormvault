-- All public queries pass through this allowlisted projection only.
revoke all on schema cms_internal from anon,authenticated;
grant usage on schema cms_internal to anon,authenticated;
revoke all on cms_internal.live from public,anon,authenticated;
revoke all on function cms_internal.released(text) from public;
grant execute on function cms_internal.released(text) to anon,authenticated;
revoke all on function public.read_catalog() from public;
grant execute on function public.read_catalog() to anon,authenticated;
revoke all on function public.cms_admin() from public,anon;
grant execute on function public.cms_admin() to authenticated;
revoke all on function public.save_content(jsonb) from public,anon;
grant execute on function public.save_content(jsonb) to authenticated;
