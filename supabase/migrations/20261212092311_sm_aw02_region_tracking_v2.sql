alter table sm_research_v1.responses add column utm_content text not null default 'unknown' check(utm_content in ('unknown','dhaka_savar','chattogram_sylhet'));
create table sm_research_v1.starts(id uuid primary key,source text not null check(source in ('facebook_paid','facebook_organic','direct','other','owner_qa')),utm_content text not null check(utm_content in ('unknown','dhaka_savar','chattogram_sylhet')),started_at timestamptz not null default now());
create table sm_research_v1.start_rate(day date not null,ip_hash text not null,hits integer not null check(hits between 1 and 20),primary key(day,ip_hash));
alter table sm_research_v1.starts enable row level security;
alter table sm_research_v1.start_rate enable row level security;
revoke all on sm_research_v1.starts,sm_research_v1.start_rate from public,anon,authenticated,service_role;
create function public.sm_research_event_v2(worker_key text,op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $f$
declare rid uuid; src text; region text; prev sm_research_v1.starts%rowtype; old sm_research_v1.responses%rowtype; result jsonb; n integer; daykey date:=(now() at time zone 'Asia/Dhaka')::date;
begin
 if worker_key is null or worker_key !~ '^[0-9a-f]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 if jsonb_typeof(p) is distinct from 'object' or p->'consent' is distinct from 'true'::jsonb or p->'eligible' is distinct from 'true'::jsonb or p->>'version' is distinct from 'AW02-V1' or coalesce(p->>'ip_hash','') !~ '^[0-9a-f]{64}$' or coalesce(p->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then raise exception 'INVALID_PAYLOAD'; end if;
 rid:=(p->>'id')::uuid; src:=p->>'source'; region:=p->>'utm_content';
 if src is null or src not in ('facebook_paid','facebook_organic','direct','other','owner_qa') or region is null or region not in ('unknown','dhaka_savar','chattogram_sylhet') or (region<>'unknown' and src not in ('facebook_paid','owner_qa')) then raise exception 'INVALID_COHORT';end if;
 perform pg_advisory_xact_lock(82920001);
 select * into prev from sm_research_v1.starts where id=rid;
 if found and (prev.source<>src or prev.utm_content<>region) then raise exception 'START_CONFLICT';end if;
 if op='start' then
  if prev.id is not null then return jsonb_build_object('ok',true,'duplicate',true); end if;
  if exists(select 1 from sm_research_v1.responses where id=rid) then return jsonb_build_object('ok',false,'conflict',true);end if;
  if (select count(*) from sm_research_v1.starts where started_at>=daykey::timestamp at time zone 'Asia/Dhaka')>=3000 then return jsonb_build_object('ok',false,'limit',true);end if;
  delete from sm_research_v1.start_rate where day<daykey-1;
  insert into sm_research_v1.start_rate(day,ip_hash,hits) values(daykey,p->>'ip_hash',1) on conflict(day,ip_hash) do update set hits=sm_research_v1.start_rate.hits+1 where sm_research_v1.start_rate.hits<20 returning hits into n;
  if n is null then return jsonb_build_object('ok',false,'limit',true);end if;
  insert into sm_research_v1.starts(id,source,utm_content) values(rid,src,region);
  return jsonb_build_object('ok',true,'duplicate',false);
 elsif op='submit' then
  select * into old from sm_research_v1.responses where id=rid;
  if found and old.utm_content<>region then raise exception 'SUBMISSION_CONFLICT';end if;
  result:=public.sm_research_capture_v1(worker_key,p-'utm_content');
  if result->'ok'='true'::jsonb and result->'duplicate'='false'::jsonb then update sm_research_v1.responses set utm_content=region where id=rid;end if;
  return result;
 else raise exception 'INVALID_OP';
 end if;
end $f$;
revoke all on function public.sm_research_event_v2(text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.sm_research_event_v2(text,text,jsonb) to anon;
create function public.sm_research_region_report_v2() returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare base jsonb; regions jsonb;
begin
 base:=public.sm_research_report_v1();
 select jsonb_agg(to_jsonb(x) order by x.utm_content) into regions from (
 select c.utm_content,
 (select count(*) from sm_research_v1.responses r where not r.test_only and r.utm_content=c.utm_content) completed,
 (select count(*) from sm_research_v1.starts s where s.source<>'owner_qa' and s.utm_content=c.utm_content) started,
 (select count(*) from sm_research_v1.starts s join sm_research_v1.responses r on r.id=s.id and r.source=s.source and r.utm_content=s.utm_content and r.created_at>=s.started_at where not r.test_only and s.source<>'owner_qa' and s.utm_content=c.utm_content) matched_completed,
 (select count(*) from sm_research_v1.responses r where r.test_only and r.utm_content=c.utm_content) qa_completed,
 (select count(*) from sm_research_v1.starts s where s.source='owner_qa' and s.utm_content=c.utm_content) qa_started,
 coalesce((select jsonb_agg(to_jsonb(z)) from(select j.key question,v.value choice,count(*) n from sm_research_v1.responses r cross join lateral jsonb_each(r.answers) j cross join lateral jsonb_array_elements_text(j.value) v where not r.test_only and r.utm_content=c.utm_content group by 1,2 order by 1,3 desc,2)z),'[]'::jsonb) answers
 from (values('dhaka_savar'),('chattogram_sylhet'),('unknown')) c(utm_content))x;
 return base||jsonb_build_object('regions',regions);
end $f$;
revoke all on function public.sm_research_region_report_v2() from public,anon,authenticated,service_role;
grant execute on function public.sm_research_region_report_v2() to authenticated;
