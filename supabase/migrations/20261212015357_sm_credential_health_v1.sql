create schema sm_credential_health_v1;
revoke all on schema sm_credential_health_v1 from public,anon,authenticated;
create table sm_credential_health_v1.state(mode text primary key check(mode in ('health','reconcile')),run_id uuid,started_at timestamptz,finished_at timestamptz,result jsonb not null default '{}'::jsonb);
insert into sm_credential_health_v1.state(mode) values('health'),('reconcile');
create table sm_credential_health_v1.history(run_id uuid primary key,mode text not null,started_at timestamptz not null,finished_at timestamptz not null,result jsonb not null);
create table sm_credential_health_v1.queue(lead_id text primary key check(lead_id ~ '^[0-9]{1,30}$'),first_seen timestamptz not null default now(),last_seen timestamptz not null default now(),attempts integer not null default 0,recovered_at timestamptz);
alter table sm_credential_health_v1.state enable row level security;
alter table sm_credential_health_v1.history enable row level security;
alter table sm_credential_health_v1.queue enable row level security;
revoke all on all tables in schema sm_credential_health_v1 from public,anon,authenticated;
do $$ begin
 if exists(select 1 from vault.secrets where name='sm_credential_health_cron_v1') then raise exception 'VAULT_NAME_EXISTS';end if;
 perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'sm_credential_health_cron_v1','Dedicated server health scheduler key; not a Meta token');
end $$;
create function public.sm_credential_health_worker_v1(p_op text,p_key text,p_mode text,p_run uuid default null,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare k text; s sm_credential_health_v1.state%rowtype; rid uuid; ids jsonb; 
begin
 if auth.role() is distinct from 'service_role' or p_mode is null or p_mode not in ('health','reconcile') or p_key is null or p_key !~ '^[a-f0-9]{64}$' then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 select decrypted_secret into k from vault.decrypted_secrets where name='sm_credential_health_cron_v1';
 if k is null or extensions.digest(k,'sha256')<>extensions.digest(p_key,'sha256') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 select * into s from sm_credential_health_v1.state where mode=p_mode for update;
 if p_op='claim' then
   if s.started_at>now()-interval '3 minutes' then return jsonb_build_object('busy',true);end if;
   rid:=gen_random_uuid();
   update sm_credential_health_v1.state set run_id=rid,started_at=now() where mode=p_mode;
   return jsonb_build_object('run_id',rid);
 end if;
 if s.run_id is distinct from p_run or p_run is null or s.started_at<now()-interval '3 minutes' or (s.finished_at is not null and s.finished_at>=s.started_at) then raise exception 'STALE_RUN';end if;
 if p_op='queue' and p_mode='reconcile' then
   if jsonb_typeof(p_data->'ids') is distinct from 'array' or jsonb_array_length(p_data->'ids')>500 or exists(select 1 from jsonb_array_elements_text(p_data->'ids') x where x !~ '^[0-9]{1,30}$') then raise exception 'INVALID_IDS';end if;
   insert into sm_credential_health_v1.queue(lead_id) select distinct x from jsonb_array_elements_text(p_data->'ids') x where not exists(select 1 from sm_campaign_v20.meta_ad_leads m where m.id=x) on conflict(lead_id) do update set last_seen=now();
   update sm_credential_health_v1.queue q set recovered_at=now() where q.recovered_at is null and exists(select 1 from sm_campaign_v20.meta_ad_leads m where m.id=q.lead_id);
   select coalesce(jsonb_agg(lead_id),'[]'::jsonb) into ids from (select lead_id from sm_credential_health_v1.queue where recovered_at is null order by attempts,first_seen,lead_id limit 20) q;
   update sm_credential_health_v1.queue set attempts=attempts+1 where lead_id in(select jsonb_array_elements_text(ids));
   return jsonb_build_object('ids',ids);
 elsif p_op='finish' then
   if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>16000 or p_data->>'status' not in ('healthy','warning','invalid','unavailable','partial','disabled') then raise exception 'INVALID_RESULT';end if;
   if p_mode='reconcile' then
     update sm_credential_health_v1.queue q set recovered_at=now() where q.recovered_at is null and exists(select 1 from sm_campaign_v20.meta_ad_leads m where m.id=q.lead_id);
     p_data:=p_data||jsonb_build_object('pending',(select count(*) from sm_credential_health_v1.queue where recovered_at is null),'recovered_total',(select count(*) from sm_credential_health_v1.queue where recovered_at is not null));
   end if;
   update sm_credential_health_v1.state set finished_at=now(),result=p_data where mode=p_mode;
   insert into sm_credential_health_v1.history values(p_run,p_mode,s.started_at,now(),p_data);
   return jsonb_build_object('ok',true,'result',p_data);
 else raise exception 'INVALID_OPERATION';end if;
end $$;
revoke all on function public.sm_credential_health_worker_v1(text,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sm_credential_health_worker_v1(text,text,text,uuid,jsonb) to service_role;
create function public.sm_credential_health_report_v1()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members where user_id=auth.uid() and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 return jsonb_build_object('state',(select jsonb_agg(jsonb_build_object('mode',mode,'started_at',started_at,'finished_at',finished_at,'result',result) order by mode) from sm_credential_health_v1.state),'pending',(select count(*) from sm_credential_health_v1.queue where recovered_at is null),'recovered',(select count(*) from sm_credential_health_v1.queue where recovered_at is not null));
end $$;
revoke all on function public.sm_credential_health_report_v1() from public,anon,authenticated;
grant execute on function public.sm_credential_health_report_v1() to authenticated;
