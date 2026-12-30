begin;
select set_config('test.catalog_count',jsonb_array_length(public.read_catalog())::text,true);
select set_config('test.out_id',gen_random_uuid()::text,true);
select set_config('test.admin_id',gen_random_uuid()::text,true);
select set_config('test.release_slug','security-'||replace(gen_random_uuid()::text,'-',''),true);
select set_config('test.contact_id',coalesce((select id::text from public.content_items where module='contact' limit 1),''),true);
select set_config('test.contact_updated_at',coalesce((select updated_at::text from public.content_items where module='contact' limit 1),''),true);
select set_config('test.contact_live',exists(select 1 from cms_internal.live where module='contact')::text,true);

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values(current_setting('test.out_id')::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',current_setting('test.out_id')||'@example.invalid','{}','{}','{}',now(),now()),
(current_setting('test.admin_id')::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',current_setting('test.admin_id')||'@example.invalid','{}','{}','{}',now(),now());
insert into public.admin_users(id) values(current_setting('test.admin_id')::uuid);

set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.out_id'),'role','authenticated')::text,true);
do $$begin
 if public.cms_admin() then raise exception 'non-admin authorized';end if;
 begin
  insert into public.content_items(module,title) values('latest','blocked');
  raise exception 'non-admin inserted content';
 exception when insufficient_privilege then null;end;
end$$;

select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.admin_id'),'role','authenticated')::text,true);
select public.save_content(jsonb_build_object(
 'module','releases','title','Security test release','slug',current_setting('test.release_slug'),
 'status','Draft','fields',jsonb_build_object('music',true),
 'private',jsonb_build_object('upc','000000000000'),'tracks','[]'::jsonb,'links','[]'::jsonb,'assets','[]'::jsonb));
do $$begin
 if not public.cms_admin() then raise exception 'admin check failed';end if;
 if (select count(*) from public.release_private_details where upc='000000000000')<1 then raise exception 'private save failed';end if;
 if jsonb_array_length(public.read_catalog())<>current_setting('test.catalog_count')::int then raise exception 'draft leaked';end if;
 update public.content_items set status='Published' where slug=current_setting('test.release_slug');
 if jsonb_array_length(public.read_catalog())<>current_setting('test.catalog_count')::int+1 then raise exception 'published catalog failed';end if;
 if public.read_catalog()::text like '%000000000000%' then raise exception 'private value leaked';end if;
end$$;

select public.save_content(jsonb_build_object(
 'id',nullif(current_setting('test.contact_id'),'')::uuid,
 'updated_at',nullif(current_setting('test.contact_updated_at'),'')::timestamptz,
 'module','contact','title','Security test contact','slug',null,'status','Published',
 'fields',jsonb_build_object('manager','Security Test Manager','phone','+1 555 0100','whatsapp','15550100','email','security@example.invalid','internalOnly','contact-secret'),
 'private','{}'::jsonb,'tracks','[]'::jsonb,'links','[]'::jsonb,'assets','[]'::jsonb));
reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$begin
 begin
  perform (select count(*) from public.content_items);
  raise exception 'anonymous read table';
 exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.read_catalog())<>current_setting('test.catalog_count')::int+1+(case when current_setting('test.contact_live')='true' then 0 else 1 end) then raise exception 'public projection failed';end if;
 if not (public.read_catalog() @> '[{"module":"contact","fields":{"manager":"Security Test Manager","phone":"+1 555 0100","whatsapp":"15550100","email":"security@example.invalid"}}]'::jsonb) then raise exception 'public manager contact missing';end if;
 if public.read_catalog()::text like '%contact-secret%' then raise exception 'unapproved contact field leaked';end if;
end$$;
rollback;
