-- Disposable isolated QA only. Requires an empty dispatch table and gateway. Never use on production.
begin;
do $$ declare k text:=encode(extensions.gen_random_bytes(32),'hex');u uuid:=gen_random_uuid();i uuid;v text;j jsonb;
begin
insert into sm_campaign_v20.gateway(singleton,key_hash) values(true,encode(extensions.digest(k,'sha256'),'hex'));
insert into public.sm_members values(u,true,'admin');
execute 'set local role anon';
begin perform public.sm_meta_health();raise exception 'access';exception when insufficient_privilege then null;end;
begin perform public.sm_meta_step('wrong',gen_random_uuid(),'PageView','claim');raise exception 'missing auth';exception when insufficient_privilege then null;end;
if not public.sm_aw02_entry_v1(k,'unknown','meta_no_match') then raise exception 'suppression';end if;
foreach v in array array['accepted','claimed','no_match','config_missing','unconfirmed','parameter'] loop
i:=gen_random_uuid();
if not public.sm_meta_step(k,i,'PageView','claim') or public.sm_meta_step(k,i,'PageView','claim') then raise exception 'replay';end if;
if v in ('accepted','unconfirmed','parameter') then
 perform public.sm_meta_step(k,i,'PageView','attempt');
 if public.sm_meta_step(k,i,'PageView','retry') then raise exception 'unsafe retry';end if;
end if;
if v='accepted' then perform public.sm_meta_step(k,i,'PageView','queued');end if;
if v='parameter' then perform public.sm_meta_step(k,i,'PageView','provider:400:100:0');end if;
if v<>'claimed' then perform public.sm_meta_step(k,i,'PageView',v);end if;
end loop;
execute 'reset role';execute 'set local role authenticated';
begin perform public.sm_meta_health();raise exception 'missing admin';exception when insufficient_privilege then null;end;
perform set_config('request.jwt.claim.sub',u::text,true);
j:=public.sm_meta_health();
if not j @> '[{"environment":"qa","actions":6,"accepted":1,"attempts":3,"browser_queue":1,"pending":1,"uncertain":1,"failed":1,"no_match":1,"missing":1,"suppressed":2,"receipts":0,"deduplicated":0}]' then raise exception 'stats %',j;end if;
execute 'reset role';
end $$;
select count(*) events,count(*) filter(where http_status=400 and error_code=100) redacted from sm_campaign_v20.meta_dispatch;
rollback;