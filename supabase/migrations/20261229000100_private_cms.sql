-- Only the two projection functions below are available to the public.
create schema cms_internal;
revoke all on schema cms_internal from public;
create table public.admin_users(
 id uuid primary key references auth.users on delete cascade,
 enabled boolean not null default true, created_at timestamptz not null default now()
);
create function public.cms_admin() returns boolean language sql stable security definer
set search_path='' as $$
 select exists(select from public.admin_users where id=auth.uid() and enabled)
$$;
revoke all on function public.cms_admin() from public,anon;
grant execute on function public.cms_admin() to authenticated;

create table public.content_items(
 id uuid primary key default gen_random_uuid(),
 module text not null check(module in ('releases','latest','visuals','archive','profile','contact','settings')),
 title text not null check(length(trim(title)) between 1 and 300),
 slug text unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 status text not null default 'Draft' check(status in ('Draft','Scheduled','Published','Archived')),
 publish_at timestamptz, sort_order int not null default 0,
 related_id uuid references public.content_items on delete restrict,
 fields jsonb not null default '{}' check(jsonb_typeof(fields)='object'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(status!='Scheduled' or publish_at is not null),
 check((module='releases')=(slug is not null)),check(id<>related_id)
);
create unique index singleton_module on public.content_items(module) where module in ('profile','contact','settings');
create index publication_lookup on public.content_items(module,status,publish_at);
create index related_item on public.content_items(related_id);
create table public.release_private_details(
 item_id uuid primary key references public.content_items on delete cascade,
 catalog_number text, upc text, distribution text, distribution_status text, notes text, preferences text
);
create table public.tracks(
 id uuid primary key default gen_random_uuid(), item_id uuid not null references public.content_items on delete cascade,
 position int not null check(position>0),title text not null, collaborators text,duration text,composers text,producers text,credits text,
 unique(item_id,position)
);
create table public.track_codes(
 track_id uuid primary key references public.tracks on delete cascade,isrc text not null
);
create table public.content_links(
 id uuid primary key default gen_random_uuid(),item_id uuid not null references public.content_items on delete cascade,
 label text not null,url text not null check(url ~ '^https://'),position int not null,unique(item_id,position)
);
create table public.media_assets(
 id uuid primary key default gen_random_uuid(),name text not null, path text not null unique,
 mime text not null check(mime in ('image/jpeg','image/webp','image/png','application/pdf')),
 bytes int not null check(bytes between 1 and 10485760),
 created_at timestamptz not null default now()
);
create table public.content_assets(
 item_id uuid not null references public.content_items on delete cascade,
 asset_id uuid not null references public.media_assets on delete restrict,
 slot text not null check(slot in ('image','gallery','pdf')),position int not null,
 primary key(item_id,slot,position)
);
create index asset_refs on public.content_assets(asset_id);
create table public.integrations(
 id uuid primary key default gen_random_uuid(), name text unique not null,
 status text not null default 'Not configured' check(status in ('Not configured','Connected','Connection error')),
 updated_at timestamptz not null default now()
);
insert into public.integrations(name) values('Symphonic');
create table public.audit_logs(
 id uuid primary key default gen_random_uuid(),actor uuid,action text not null, subject uuid, label text,
 created_at timestamptz not null default now()
);
create index recent_actions on public.audit_logs(created_at desc);
do $$
declare t text;
begin
 foreach t in array array['admin_users','content_items','release_private_details','tracks','track_codes','content_links','content_assets','media_assets','integrations','audit_logs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy staff_read on public.%I for select to authenticated using ((select public.cms_admin()))',t);
  if t not in ('admin_users','integrations','audit_logs') then
   execute format('grant insert,update,delete on public.%I to authenticated',t);
   execute format('create policy staff_write on public.%I for all to authenticated using ((select public.cms_admin())) with check ((select public.cms_admin()))',t);
  end if;
 end loop;
end $$;
create function cms_internal.audit() returns trigger language plpgsql security definer set search_path='' as $$
declare payload jsonb=coalesce(to_jsonb(new),to_jsonb(old));
begin
 insert into public.audit_logs(actor,action,subject,label) values(auth.uid(),tg_op||' '||coalesce(payload->>'module',tg_table_name),(payload->>'id')::uuid,coalesce(payload->>'title',payload->>'name'));
 return null;
end $$;
create trigger log_content after insert or update or delete on public.content_items for each row execute function cms_internal.audit();
create trigger log_media after insert or delete on public.media_assets for each row execute function cms_internal.audit();
create trigger log_admin after insert or update or delete on public.admin_users for each row execute function cms_internal.audit();

-- All dependent rows are replaced in the same transaction. A stale edit rolls back.
create or replace function public.save_content(doc jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare
 k uuid=(doc->>'id')::uuid;
 part jsonb; tid uuid; n int:=0; priv jsonb=doc->'private';
begin
 if not public.cms_admin() then raise insufficient_privilege; end if;
 if k is null then
  insert into public.content_items(module,title,slug,status,publish_at,sort_order,related_id,fields)
  values(doc->>'module',doc->>'title',doc->>'slug',doc->>'status',(doc->>'publish_at')::timestamptz,
  (coalesce(doc->>'sort_order','0'))::int,(doc->>'related_id')::uuid,doc->'fields') returning id into k;
 else
  update public.content_items set title=doc->>'title',slug=doc->>'slug',status=doc->>'status',
  publish_at=(doc->>'publish_at')::timestamptz,sort_order=(coalesce(doc->>'sort_order','0'))::int,
  related_id=(doc->>'related_id')::uuid,fields=coalesce(doc->'fields','{}'::jsonb),updated_at=clock_timestamp()
  where id=k and module=doc->>'module' and updated_at=(doc->>'updated_at')::timestamptz;
  if not found then raise exception 'stale edit'; end if;
  delete from public.tracks where item_id=k;
  delete from public.content_links where item_id=k;
  delete from public.content_assets where item_id=k;
 end if;
 if doc->>'module' in ('releases','settings') then
  insert into public.release_private_details values(k,priv->>'catalog_number',priv->>'upc',priv->>'distribution',priv->>'distribution_status',priv->>'notes',priv->>'preferences')
  on conflict(item_id) do update set catalog_number=excluded.catalog_number,upc=excluded.upc,distribution=excluded.distribution,distribution_status=excluded.distribution_status,notes=excluded.notes,preferences=excluded.preferences;
 end if;
 for part in select * from jsonb_array_elements(doc->'tracks') loop
  n:=n+1;
  insert into public.tracks(item_id,position,title,collaborators,duration,composers,producers,credits)
  values(k,n,part->>'title',part->>'collaborators',part->>'duration',part->>'composers',part->>'producers',part->>'credits') returning id into tid;
  if nullif(part->>'isrc','') is not null then insert into public.track_codes values(tid,part->>'isrc');end if;
 end loop;
 insert into public.content_links(item_id,label,url,position)
 select k,v->>'label',v->>'url',i from jsonb_array_elements(doc->'links') with ordinality as src(v,i);
 insert into public.content_assets(item_id,asset_id,slot,position)
 select k,(v->>'id')::uuid,v->>'slot',i from jsonb_array_elements(doc->'assets') with ordinality as src(v,i);
 return k;
end $$;
revoke all on function public.save_content(jsonb) from public,anon;
grant execute on function public.save_content(jsonb) to authenticated;
