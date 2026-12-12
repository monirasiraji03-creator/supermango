create schema sm_research_v1;
revoke all on schema sm_research_v1 from public,anon,authenticated,service_role;
create table sm_research_v1.responses(
 id uuid primary key,
 version text not null check(version='AW02-V1'),
 source text not null check(source in ('facebook_paid','facebook_organic','direct','other','owner_qa')),
 answers jsonb not null,
 district text,
 note text check(note is null or char_length(note)<=300),
 test_only boolean not null,
 created_at timestamptz not null default now(),
 check(test_only=(source='owner_qa'))
);
create table sm_research_v1.rate_buckets(day date not null, ip_hash text not null, hits int not null check(hits between 1 and 5), primary key(day,ip_hash));
alter table sm_research_v1.responses enable row level security;
alter table sm_research_v1.rate_buckets enable row level security;
revoke all on all tables in schema sm_research_v1 from public,anon,authenticated,service_role;
create function sm_research_v1.valid_choices(v jsonb, allowed text[], max_count int) returns boolean
language plpgsql immutable security invoker set search_path='' as $f$
begin
 if jsonb_typeof(v) is distinct from 'array' then return false; end if;
 return jsonb_array_length(v) between 1 and max_count
 and not exists(select 1 from jsonb_array_elements(v) x where jsonb_typeof(x)<>'string')
 and not exists(select 1 from jsonb_array_elements_text(v) x where not(x=any(allowed)))
 and (select count(distinct x)=jsonb_array_length(v) from jsonb_array_elements_text(v) x)
 and (not(v ? 'none') or jsonb_array_length(v)=1);
end $f$;
create function sm_research_v1.valid_answers(a jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $f$
begin
 if jsonb_typeof(a) is distinct from 'object' then return false; end if;
 return coalesce((select count(*)=7 from jsonb_object_keys(a)) and sm_research_v1.valid_choices(a->'channel',array['online','market','orchard','mixed','lapsed']::text[],1)
 and sm_research_v1.valid_choices(a->'concern',array['taste','quality','variety','weight','price','delay','remedy','none','other']::text[],2)
 and sm_research_v1.valid_choices(a->'trust',array['orchard','taste','packing','reviews','cod','remedy','referral','other']::text[],2)
 and sm_research_v1.valid_choices(a->'content',array['taste','orchard','family','education','offers','fun','none']::text[],2)
 and sm_research_v1.valid_choices(a->'mango',array['green_sweet','green_sour','ripe','none']::text[],3)
 and sm_research_v1.valid_choices(a->'wait',array['quality','rare','priority','offers','service','none','other']::text[],2)
 and sm_research_v1.valid_choices(a->'alert',array['d30','d7','d1','sale','none']::text[],1),false);
end $f$;
revoke all on all functions in schema sm_research_v1 from public,anon,authenticated,service_role;
create function public.sm_research_capture_v1(worker_key text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $f$
declare rid uuid; src text; d text; msg text; daykey date:=(now() at time zone 'Asia/Dhaka')::date; n int; existing sm_research_v1.responses%rowtype;
begin
 if worker_key is null or worker_key !~ '^[0-9a-f]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 if jsonb_typeof(p) is distinct from 'object' or p->'consent' is distinct from 'true'::jsonb or p->'eligible' is distinct from 'true'::jsonb or p->>'version' is distinct from 'AW02-V1' or not sm_research_v1.valid_answers(p->'answers') or coalesce(p->>'ip_hash','') !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_PAYLOAD'; end if;
 rid:=(p->>'id')::uuid; if rid is null then raise exception 'INVALID_ID';end if;
 src:=p->>'source'; if src is null or src not in ('facebook_paid','facebook_organic','direct','other','owner_qa') then raise exception 'INVALID_SOURCE';end if;
 d:=nullif(p->>'district',''); if d is not null and not(d=any(array['BD1004','BD1006','BD1009','BD1042','BD1078','BD1079','BD2003','BD2012','BD2013','BD2015','BD2019','BD2022','BD2030','BD2046','BD2051','BD2075','BD2084','BD3026','BD3029','BD3033','BD3035','BD3048','BD3054','BD3056','BD3059','BD3067','BD3068','BD3082','BD3086','BD3093','BD4001','BD4018','BD4041','BD4044','BD4047','BD4050','BD4055','BD4057','BD4065','BD4087','BD4539','BD4561','BD4572','BD4589','BD5010','BD5038','BD5064','BD5069','BD5070','BD5076','BD5081','BD5088','BD5527','BD5532','BD5549','BD5552','BD5573','BD5577','BD5585','BD5594','BD6036','BD6058','BD6090','BD6091','outside']::text[])) then raise exception 'INVALID_DISTRICT';end if;
 msg:=nullif(btrim(p->>'note'),''); if msg is not null and (char_length(msg)>300 or msg ~ '[0-9০-৯]{6,}' or msg ~ '@') then raise exception 'NO_CONTACT_DETAILS';end if;
 perform pg_advisory_xact_lock(82920001);
 select * into existing from sm_research_v1.responses where id=rid;
 if found then
  if existing.answers=p->'answers' and existing.source=src and existing.district is not distinct from d and existing.note is not distinct from msg then return jsonb_build_object('ok',true,'duplicate',true);end if;
  raise exception 'SUBMISSION_CONFLICT';
 end if;
 if (select count(*) from sm_research_v1.responses where created_at>=daykey::timestamp at time zone 'Asia/Dhaka')>=1000 then return jsonb_build_object('ok',false,'limit',true);end if;
 delete from sm_research_v1.rate_buckets where day<daykey-1;
 insert into sm_research_v1.rate_buckets(day,ip_hash,hits) values(daykey,p->>'ip_hash',1) on conflict(day,ip_hash) do update set hits=sm_research_v1.rate_buckets.hits+1 where sm_research_v1.rate_buckets.hits<5 returning hits into n;
 if n is null then return jsonb_build_object('ok',false,'limit',true);end if;
 insert into sm_research_v1.responses(id,version,source,answers,district,note,test_only) values(rid,'AW02-V1',src,p->'answers',d,msg,src='owner_qa');
 return jsonb_build_object('ok',true,'duplicate',false);
end $f$;
revoke all on function public.sm_research_capture_v1(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.sm_research_capture_v1(text,jsonb) to anon;
create function public.sm_research_report_v1() returns jsonb
language plpgsql stable security definer set search_path='' as $f$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members where user_id=auth.uid() and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 select jsonb_build_object('completed',count(*) filter(where not test_only),'qa',count(*) filter(where test_only),'source',coalesce((select jsonb_object_agg(source,n) from(select source,count(*) n from sm_research_v1.responses where not test_only group by source)s),'{}'::jsonb),'answers',coalesce((select jsonb_agg(to_jsonb(x)) from(select j.key question,v.value choice,count(*) n from sm_research_v1.responses r cross join lateral jsonb_each(r.answers) j cross join lateral jsonb_array_elements_text(j.value) v where not r.test_only group by 1,2 order by 1,3 desc,2)x),'[]'::jsonb),'districts',coalesce((select jsonb_object_agg(district,n) from(select district,count(*) n from sm_research_v1.responses where not test_only and district is not null group by district)x),'{}'::jsonb),'notes',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,created_at,source,note from sm_research_v1.responses where not test_only and note is not null order by created_at desc limit 100)x),'[]'::jsonb)) into result from sm_research_v1.responses;
 return result;
end $f$;
revoke all on function public.sm_research_report_v1() from public,anon,authenticated,service_role;
grant execute on function public.sm_research_report_v1() to authenticated;
comment on schema sm_research_v1 is 'Anonymous AW02 research, private storage, no CRM lead writes. QA excluded from reports.';
