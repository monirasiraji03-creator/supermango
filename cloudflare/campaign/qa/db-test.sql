begin;
do $$
declare k text:=encode(extensions.gen_random_bytes(32),'hex');i uuid:=gen_random_uuid(); u uuid:=gen_random_uuid();j jsonb;v text;
begin
insert into sm_campaign_v20.gateway values(true,encode(extensions.digest(k,'sha256'),'hex'));
insert into public.sm_members values(u,true,'admin');
perform set_config('request.jwt.claim.sub',u::text,true);
execute 'set local role anon';
begin perform public.sm_meta_step('invalid',i,'PageView','claim');raise exception 'invalid worker';exception when insufficient_privilege then null;end;
begin perform public.sm_meta_health();raise exception 'anon';exception when insufficient_privilege then null;end;
begin perform * from sm_campaign_v20.meta_dispatch;raise exception 'read';exception when insufficient_privilege then null;end;
if not public.sm_aw02_entry_v1(k,'unknown','meta_no_optin') then raise exception 'suppression';end if;
foreach v in array array['accepted','permission','unconfirmed','claimed','config_missing'] loop
i:=gen_random_uuid();
if not public.sm_meta_step(k,i,'PageView','claim') or public.sm_meta_step(k,i,'PageView','claim') then raise exception 'duplicate';end if;
if v<>'claimed' then
if not public.sm_meta_step(k,i,'PageView',v) then raise exception 'transition';end if;
if public.sm_meta_step(k,i,'PageView','accepted') then raise exception 'rewrite';end if;
end if;end loop;
execute 'reset role';execute 'set local role authenticated';
begin perform public.sm_meta_step(k,i,'PageView','claim');raise exception 'auth caller';exception when insufficient_privilege then null;end;
j:=public.sm_meta_health();
if not j @> '[{"actions":5,"accepted":1,"failed":1,"pending":1,"uncertain":1,"missing":1}]'::jsonb then raise exception 'wrong stats %',j;end if;
perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
begin perform public.sm_meta_health();raise exception 'nonadmin';exception when insufficient_privilege then null;end;
execute 'reset role';
end $$;
select count(*) as fixture_rows,(select sum(hits) from sm_research_v1.aw02_entry_counts) suppressed from sm_campaign_v20.meta_dispatch;rollback;