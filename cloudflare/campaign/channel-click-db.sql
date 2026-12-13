begin;
create table sm_insights_v24.channel_clicks_v1(event_id uuid primary key, day date not null default ((now() at time zone 'Asia/Dhaka')::date), page text not null check(page in ('/','/blog','/blog/bangladesh-mango-season','/blog/mishti-kacha-am-o-paka-am','/blog/sweetest-mango-in-bangladesh','/blog/mango-sweetness-nutrition-comparison','/blog/low-fiber-mango-varieties','/blog/bangladesh-mango-season-2027','/blog/best-mango-for-family','/blog/gobindobhog-mango','/blog/gopalbhog-mango','/blog/himsagar-mango','/blog/langra-mango','/blog/haribhanga-mango','/blog/amrapali-mango','/blog/fazli-mango','/blog/bari-aam-4-mango','/blog/gourmati-mango','/blog/ashwina-mango','/blog/nak-fazli-mango','/blog/banana-mango')), source text not null check(source in ('direct','facebook','instagram','google','whatsapp','messenger','youtube','chatgpt','other','owner_qa')), language text not null check(language in ('bn','en')), test_only boolean not null);
alter table sm_insights_v24.channel_clicks_v1 enable row level security;
revoke all on sm_insights_v24.channel_clicks_v1 from public,anon,authenticated;
create function public.sm_channel_click_v1(worker_key text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare eid uuid; today date:=(now() at time zone 'Asia/Dhaka')::date; n_now int; k text;
begin
if worker_key is null or worker_key !~ '^[a-f0-9]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) or not exists(select 1 from sm_insights_v24.config where singleton and enabled) then raise exception 'MEASUREMENT_DENIED' using errcode='42501';end if;
if jsonb_typeof(p) is distinct from 'object' or length(p::text)>700 or not p ?& array['event_id','page','source','language','ip_hash','consent'] or (select count(*) from jsonb_object_keys(p))<>6 or p->'consent' is distinct from 'true'::jsonb then raise exception 'INVALID_EVENT';end if;
k:=p->>'ip_hash'; eid:=(p->>'event_id')::uuid;
if k is null or k !~ '^[a-f0-9]{64}$' or eid is null or p->>'page' is null or p->>'page' not in ('/','/blog','/blog/bangladesh-mango-season','/blog/mishti-kacha-am-o-paka-am','/blog/sweetest-mango-in-bangladesh','/blog/mango-sweetness-nutrition-comparison','/blog/low-fiber-mango-varieties','/blog/bangladesh-mango-season-2027','/blog/best-mango-for-family','/blog/gobindobhog-mango','/blog/gopalbhog-mango','/blog/himsagar-mango','/blog/langra-mango','/blog/haribhanga-mango','/blog/amrapali-mango','/blog/fazli-mango','/blog/bari-aam-4-mango','/blog/gourmati-mango','/blog/ashwina-mango','/blog/nak-fazli-mango','/blog/banana-mango') or p->>'source' is null or p->>'source' not in ('direct','facebook','instagram','google','whatsapp','messenger','youtube','chatgpt','other','owner_qa') or p->>'language' is null or p->>'language' not in ('bn','en') then raise exception 'INVALID_EVENT';end if;
perform pg_advisory_xact_lock(hashtextextended('sm_channel:'||eid::text,0));
if exists(select 1 from sm_insights_v24.channel_clicks_v1 where event_id=eid) then return jsonb_build_object('ok',true,'duplicate',true);end if;
insert into sm_insights_v24.limits(bucket,key,n) values(today,encode(extensions.digest('channel_global','sha256'),'hex'),1) on conflict(bucket,key) do update set n=sm_insights_v24.limits.n+1 where sm_insights_v24.limits.n<5000 returning n into n_now;
if not found then raise exception 'RATE_LIMIT';end if;
insert into sm_insights_v24.limits(bucket,key,n) values(today,k,1) on conflict(bucket,key) do update set n=sm_insights_v24.limits.n+1 where sm_insights_v24.limits.n<60 returning n into n_now;
if not found then raise exception 'RATE_LIMIT';end if;
insert into sm_insights_v24.channel_clicks_v1(event_id,page,source,language,test_only) values(eid,p->>'page',p->>'source',p->>'language',p->>'source'='owner_qa');
delete from sm_insights_v24.limits where bucket<today-1;
return jsonb_build_object('ok',true,'duplicate',false);
end $$;
revoke all on function public.sm_channel_click_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.sm_channel_click_v1(text,jsonb) to anon;
create function public.sm_channel_report_v1() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=auth.uid(); d date:=(now() at time zone 'Asia/Dhaka')::date;
begin
if a is null or not exists(select 1 from public.sm_members where user_id=a and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
return (select jsonb_build_object('from',d-29,'to',d,'clicks',count(*) filter(where not test_only),'qa_clicks',count(*) filter(where test_only),'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.clicks desc,x.page,x.source) from (select page,source,language,count(*) clicks from sm_insights_v24.channel_clicks_v1 where day between d-29 and d and not test_only group by page,source,language)x),'[]'::jsonb)) from sm_insights_v24.channel_clicks_v1 where day between d-29 and d);
end $$;
revoke all on function public.sm_channel_report_v1() from public,anon,authenticated;
grant execute on function public.sm_channel_report_v1() to authenticated;
commit;