begin;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('11111111-1111-4111-8111-111111111111','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cms-out@example.invalid','{}','{}','{}',now(),now()),
('22222222-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cms-admin@example.invalid','{}','{}','{}',now(),now());
insert into public.admin_users(id) values('22222222-2222-4222-8222-222222222222');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
do $$begin
 if public.cms_admin() then raise exception 'non-admin authorized';end if;
 begin
 insert into public.content_items(module,title) values('latest','blocked');
 raise exception 'non-admin inserted content';
 exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
select public.save_content('{"module":"releases","title":"Test release","slug":"test-release","status":"Draft","fields":{"music":true},"private":{"upc":"000000000000"},"tracks":[],"links":[],"assets":[]}');
do $$begin
 if not public.cms_admin() then raise exception 'admin check failed';end if;
 if (select count(*) from public.release_private_details where upc='000000000000')<>1 then raise exception 'private save failed';end if;
 if jsonb_array_length(public.read_catalog())<>0 then raise exception 'draft leaked';end if;
 update public.content_items set status='Published' where slug='test-release';
 if jsonb_array_length(public.read_catalog())<>1 then raise exception 'published catalog failed';end if;
 if public.read_catalog()::text like '%000000000000%' then raise exception 'private value leaked';end if;
end$$;
reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$begin
 begin
  perform (select count(*) from public.content_items);
  raise exception 'anonymous read table';
 exception when insufficient_privilege then null;
 end;
 if jsonb_array_length(public.read_catalog())<>1 then raise exception 'public projection failed';end if;
end$$;
rollback;
