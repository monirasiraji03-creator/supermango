create schema sm_insights_v24;
revoke all on schema sm_insights_v24 from public,anon,authenticated;
create table sm_insights_v24.config(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into sm_insights_v24.config default values;
create table sm_insights_v24.activity(
 event_id uuid primary key, kind text not null check(kind in ('PageView','PriorityClick','MessengerClick','WhatsAppClick','PackView')),
 source text not null check(source in ('direct','facebook','instagram','google','whatsapp','messenger','youtube','other')),
 device text not null check(device in ('mobile','tablet','desktop')),
 language text not null check(language in ('bn','en')),
 received_at timestamptz not null default now()
);
create index on sm_insights_v24.activity(received_at);
create table sm_insights_v24.limits(bucket date not null,key text not null check(key ~ '^[a-f0-9]{64}$' or key='global'),n integer not null check(n between 1 and 5000),primary key(bucket,key));
alter table sm_insights_v24.config enable row level security;
alter table sm_insights_v24.activity enable row level security;
alter table sm_insights_v24.limits enable row level security;
revoke all on all tables in schema sm_insights_v24 from public,anon,authenticated;
create function public.sm_campaign_measure_v24(worker_key text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare k text; eid uuid; today date:=(now() at time zone 'Asia/Dhaka')::date; n_now int;
begin
 if worker_key is null or worker_key !~ '^[a-f0-9]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) or not exists(select 1 from sm_insights_v24.config where singleton and enabled) then raise exception 'MEASUREMENT_DENIED' using errcode='42501';end if;
 if jsonb_typeof(p) is distinct from 'object' or length(p::text)>900 or not p ?& array['event_id','kind','source','device','language','ip_hash','consent'] or (select count(*) from jsonb_object_keys(p))<>7 or p->'consent' is distinct from 'true'::jsonb then raise exception 'INVALID_EVENT';end if;
 k:=p->>'ip_hash';eid:=(p->>'event_id')::uuid;
 if k is null or k !~ '^[a-f0-9]{64}$' or eid is null or p->>'kind' is null or p->>'kind' not in ('PageView','PriorityClick','MessengerClick','WhatsAppClick','PackView') or p->>'source' is null or p->>'source' not in ('direct','facebook','instagram','google','whatsapp','messenger','youtube','other') or p->>'device' is null or p->>'device' not in ('mobile','tablet','desktop') or p->>'language' is null or p->>'language' not in ('bn','en') then raise exception 'INVALID_EVENT';end if;
 perform pg_advisory_xact_lock(hashtextextended('sm_measure:'||eid::text,0));
 if exists(select 1 from sm_insights_v24.activity where event_id=eid) then return jsonb_build_object('ok',true,'duplicate',true);end if;
 insert into sm_insights_v24.limits(bucket,key,n) values(today,'global',1) on conflict(bucket,key) do update set n=sm_insights_v24.limits.n+1 where sm_insights_v24.limits.n<5000 returning n into n_now;
 if not found then return jsonb_build_object('ok',false,'code','RATE_LIMIT');end if;
 insert into sm_insights_v24.limits(bucket,key,n) values(today,k,1) on conflict(bucket,key) do update set n=sm_insights_v24.limits.n+1 where sm_insights_v24.limits.n<60 returning n into n_now;
 if not found then raise exception 'RATE_LIMIT' using errcode='P0001';end if;
 insert into sm_insights_v24.activity(event_id,kind,source,device,language) values(eid,p->>'kind',p->>'source',p->>'device',p->>'language');
 delete from sm_insights_v24.limits where bucket<today-1;
 return jsonb_build_object('ok',true,'duplicate',false);
end $$;
revoke all on function public.sm_campaign_measure_v24(text,jsonb) from public,anon,authenticated;
grant execute on function public.sm_campaign_measure_v24(text,jsonb) to anon;
create function sm_insights_v24.traffic(p jsonb) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare d1 date:=coalesce((p->>'from')::date,(now() at time zone 'Asia/Dhaka')::date-29);d2 date:=coalesce((p->>'to')::date,(now() at time zone 'Asia/Dhaka')::date); g text:=coalesce(p->>'group_by','kind'); f jsonb:=coalesce(p->'filters','{}'); off int:=coalesce((p->>'offset')::int,0); lim int:=coalesce((p->>'limit')::int,25);needle text:=lower(coalesce(p->>'search','')); result jsonb; dims text[]:=array['kind','source','device','language'];st timestamptz;en timestamptz;pr timestamptz;
begin
 if jsonb_typeof(p) is distinct from 'object' or length(p::text)>6000 or p->>'mode' not in('live','test') or not g=any(dims) or d2-d1 not between 0 and 365 or off not between 0 and 1000000 or lim not in(25,50,100) or length(needle)>80 or jsonb_typeof(f)<>'object' then raise exception 'INVALID_FILTER';end if;
 if exists(select 1 from jsonb_each(f) x where not x.key=any(dims) or jsonb_typeof(x.value)<>'string' or length(x.value#>>'{}')>150) then raise exception 'INVALID_FILTER';end if;
 if p->>'mode'='test' then return jsonb_build_object('available',false,'reason','Synthetic traffic is not retained.','dataset','traffic','mode','test');end if;
 st:=d1::timestamp at time zone 'Asia/Dhaka';en:=(d2+1)::timestamp at time zone 'Asia/Dhaka';pr:=(d1-(d2-d1+1))::timestamp at time zone 'Asia/Dhaka';
 with base as materialized(select received_at stamp,jsonb_build_object('id',event_id::text,'kind',kind,'source',source,'device',device,'language',language) rec from sm_insights_v24.activity where received_at>=pr and received_at<en),
 matched as materialized(select * from base b where not exists(select 1 from jsonb_each_text(f) x where x.value<>'' and x.value is distinct from b.rec->>x.key) and (needle='' or position(needle in lower(rec->>'id'))>0)),
 cur as materialized(select * from matched where stamp>=st and stamp<en),
 totals as(select count(*) records,count(*) filter(where rec->>'kind'='PageView') pageviews,count(*) filter(where rec->>'kind'='PriorityClick') priority_clicks,count(*) filter(where rec->>'kind'='MessengerClick') messenger_clicks,count(*) filter(where rec->>'kind'='WhatsAppClick') whatsapp_clicks,count(*) filter(where rec->>'kind'='PackView') pack_views from cur),
 opts as(select a.key,jsonb_agg(a.val order by a.val) vals from(select distinct x.key,b.rec->>x.key val from base b cross join unnest(dims)x(key) where b.stamp>=st and b.stamp<en)a group by a.key),
 groups as(select coalesce(rec->>g,'unspecified') label,count(*) records from cur group by 1 order by count(*) desc,1),
 daily as(select (stamp at time zone 'Asia/Dhaka')::date as report_date,count(*) records from cur group by 1),
 page as(select rec||jsonb_build_object('date',stamp) item from cur order by stamp desc,rec->>'id' offset off limit lim)
 select jsonb_build_object('available',true,'mode','live','dataset','traffic','from',d1,'to',d2,'snapshot',false,'summary',to_jsonb(totals),'previous_records',(select count(*) from matched where stamp>=pr and stamp<st),'breakdown',coalesce((select jsonb_agg(to_jsonb(x)) from groups x),'[]'),'daily',coalesce((select jsonb_agg(to_jsonb(x) order by x.report_date) from daily x),'[]'),'options',coalesce((select jsonb_object_agg(key,vals) from opts),'{}'),'rows',coalesce((select jsonb_agg(item) from page),'[]'),'offset',off,'limit',lim) into result from totals;
 return result;
end $$;
revoke all on function sm_insights_v24.traffic(jsonb) from public,anon,authenticated;
create function sm_insights_v24.admin(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r jsonb;coverage jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members m where m.user_id=auth.uid() and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p->>'dataset'='traffic' then
 r:=sm_insights_v24.traffic(p);
 coverage:=sm_insights_v23.admin(jsonb_build_object('mode','live','dataset','orders'))->'coverage';
 r:=r||jsonb_build_object('coverage',coverage);
 else r:=sm_insights_v23.admin(p);end if;
 return r||jsonb_build_object('coverage',coalesce(r->'coverage','{}')||jsonb_build_object('campaign_measurement_enabled',(select enabled from sm_insights_v24.config where singleton)));
end $$;
revoke all on function sm_insights_v24.admin(jsonb) from public,anon,authenticated;
grant usage on schema sm_insights_v24 to authenticated;
grant execute on function sm_insights_v24.admin(jsonb) to authenticated;
create function public.sm_insights_report_v24(p jsonb) returns jsonb language sql stable security invoker set search_path='' as $$select sm_insights_v24.admin(p)$$;
revoke all on function public.sm_insights_report_v24(jsonb) from public,anon,authenticated;
grant execute on function public.sm_insights_report_v24(jsonb) to authenticated;