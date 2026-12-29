-- This internal view is the single publication clock for content and files.
create view cms_internal.live as
select c.* from public.content_items c
where (status='Published' or (status='Scheduled' and publish_at<=now()))
and (module<>'latest' or related_id is null or exists(select from public.content_items r where r.id=c.related_id and r.module='releases' and (r.status='Published' or (r.status='Scheduled' and r.publish_at<=now()))))
and (module<>'releases' or fields->>'music'='true' or fields->>'featured'='true'
 or exists(select from public.content_items n where n.related_id=c.id and n.module='latest'
 and (n.status='Published' or (n.status='Scheduled' and n.publish_at<=now()))));

create function public.read_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'order',c.sort_order,'id',c.id,'module',c.module,'title',c.title,'slug',c.slug,
 'related_id',(select id from cms_internal.live where id=c.related_id),
 'fields',(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(c.fields)
   where key=any(array['artist','collaborators','kind','genre','subgenre','description','date','year','language','explicit','copyright','credits','music','featured','presave','url','bio','short','philosophy','influences','career','bioEs','shortEs','philosophyEs','influencesEs','careerEs','city','country','seo','keywords','ogTitle','ogDescription','timezone','Spotify','Instagram','YouTube','SoundCloud','X','generalOn','collabOn','licenseOn','pressOn'])
   or (c.module='contact' and key in ('general','collab','license','press') and c.fields->>(key||'On')='true')),
 'tracks',coalesce((select jsonb_agg(t.title order by t.position) from public.tracks t where t.item_id=c.id),'[]'),
 'links',coalesce((select jsonb_agg(jsonb_build_object('label',l.label,'url',l.url) order by l.position)
 from public.content_links l where l.item_id=c.id and (l.label<>'Pre-save' or c.fields->>'presave'='true')),'[]'),
 'assets',coalesce((select jsonb_agg(jsonb_build_object('slot',a.slot,'id',a.asset_id) order by a.position)
 from public.content_assets a where a.item_id=c.id),'[]')
 ) order by c.sort_order,c.updated_at desc),'[]') from cms_internal.live c
$$;
revoke all on function public.read_catalog() from public;
grant execute on function public.read_catalog() to anon,authenticated;
