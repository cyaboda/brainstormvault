-- Add manager contact details to the allowlisted public catalog projection.
-- Values remain private until the contact item itself is published.
create or replace function public.read_catalog() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'order',c.sort_order,'id',c.id,'module',c.module,'title',c.title,'slug',c.slug,
 'related_id',(select id from cms_internal.live where id=c.related_id),
 'fields',(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(c.fields)
   where key=any(array['artist','collaborators','kind','genre','subgenre','description','date','year','language','explicit','copyright','credits','music','featured','presave','url','bio','short','philosophy','influences','career','bioEs','shortEs','philosophyEs','influencesEs','careerEs','city','country','seo','keywords','ogTitle','ogDescription','timezone','Spotify','Instagram','YouTube','SoundCloud','X','generalOn','collabOn','licenseOn','pressOn'])
   or (c.module='contact' and key in ('general','collab','license','press') and c.fields->>(key||'On')='true')
   or (c.module='contact' and key in ('manager','phone','whatsapp','email') and nullif(btrim(c.fields->>key),'') is not null)),
 'tracks',coalesce((select jsonb_agg(t.title order by t.position) from public.tracks t where t.item_id=c.id),'[]'),
 'links',coalesce((select jsonb_agg(jsonb_build_object('label',l.label,'url',l.url) order by l.position)
 from public.content_links l where l.item_id=c.id and (l.label<>'Pre-save' or c.fields->>'presave'='true')),'[]'),
 'assets',coalesce((select jsonb_agg(jsonb_build_object('slot',a.slot,'id',a.asset_id) order by a.position)
 from public.content_assets a where a.item_id=c.id),'[]')
 ) order by c.sort_order,c.updated_at desc),'[]') from cms_internal.live c
$$;
revoke all on function public.read_catalog() from public;
grant execute on function public.read_catalog() to anon,authenticated;
