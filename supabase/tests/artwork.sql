begin;

insert into public.content_items(id,module,title,slug,status,publish_at,fields) values
  ('aa000000-0000-4000-8000-000000000001','releases','Published artwork test','artwork-public-test','Published',null,'{"music":true}'),
  ('aa000000-0000-4000-8000-000000000002','releases','Draft artwork test','artwork-draft-test','Draft',null,'{"music":true}'),
  ('aa000000-0000-4000-8000-000000000003','releases','Future artwork test','artwork-future-test','Scheduled',now()+interval '1 day','{"music":true}');
insert into public.media_assets(id,name,path,mime,bytes) values
  ('bb000000-0000-4000-8000-000000000001','Published PNG','test-live.png','image/png',10),
  ('bb000000-0000-4000-8000-000000000002','Draft JPEG','test-draft.jpg','image/jpeg',10),
  ('bb000000-0000-4000-8000-000000000003','Scheduled WebP','test-future.webp','image/webp',10),
  ('bb000000-0000-4000-8000-000000000004','Internal PDF','test-internal.pdf','application/pdf',10);
insert into public.content_assets(item_id,asset_id,slot,position) values
  ('aa000000-0000-4000-8000-000000000001','bb000000-0000-4000-8000-000000000001','image',1),
  ('aa000000-0000-4000-8000-000000000002','bb000000-0000-4000-8000-000000000002','image',1),
  ('aa000000-0000-4000-8000-000000000003','bb000000-0000-4000-8000-000000000003','image',1);
insert into storage.objects(bucket_id,name)
select 'brainstorm-library',path from public.media_assets where id::text like 'bb000000-%';

set local role anon;
select set_config('storage.operation','storage.object.get_authenticated',true);
do $$begin
  if (select array_agg(name order by name) from storage.objects
      where bucket_id='brainstorm-library' and name like 'test-%')
      is distinct from array['test-live.png'] then
    raise exception 'Only the published cover should be downloadable';
  end if;
end$$;
select set_config('storage.operation','object.get_authenticated_info',true);
do $$begin
  if (select array_agg(name order by name) from storage.objects
      where bucket_id='brainstorm-library' and name like 'test-%')
      is distinct from array['test-live.png'] then
    raise exception 'The Storage metadata lookup must see only the published cover';
  end if;
end$$;
select set_config('storage.operation','storage.object.list',true);
do $$begin
  if exists(select from storage.objects where bucket_id='brainstorm-library') then
    raise exception 'Anonymous listings must remain blocked';
  end if;
end$$;
reset role;
do $$begin
  if (select public from storage.buckets where id='brainstorm-library') is distinct from false then
    raise exception 'The media bucket must remain private';
  end if;
end$$;

rollback;
