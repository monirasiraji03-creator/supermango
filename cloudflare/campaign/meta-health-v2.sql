-- After aw02-health.rc.sql and meta.rc.sql. One database per environment.
-- Set LOCAL sm.release_scope to the deployment environment in this transaction.
create table sm_campaign_v20.meta_scope(singleton boolean primary key check(singleton),scope text not null check(scope in ('qa','production')));
alter table sm_campaign_v20.meta_scope enable row level security;
revoke all on sm_campaign_v20.meta_scope from public,anon,authenticated;
insert into sm_campaign_v20.meta_scope values(true,current_setting('sm.release_scope',true));
alter table sm_campaign_v20.meta_dispatch
 add column attempts smallint not null default 0 check(attempts between 0 and 2),
 add column http_status integer,add column error_code integer,add column error_subcode integer,
 add column receipt_verified_at timestamptz,add column dedup_verified_at timestamptz,
 add constraint dedup_requires_receipt check(dedup_verified_at is null or receipt_verified_at is not null);
create index if not exists meta_dispatch_created on sm_campaign_v20.meta_dispatch(created_at);
create or replace function public.sm_meta_step(worker_key text,eid uuid,kind text,step text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if worker_key is null or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex') and coalesce((to_jsonb(g)->>'enabled')::boolean,true)) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if step='claim' then
 insert into sm_campaign_v20.meta_dispatch(id,name) values(eid,kind) on conflict do nothing;
 elsif step='queued' then
 update sm_campaign_v20.meta_dispatch set queued=true where id=eid and name=kind and not queued;
 elsif step in ('attempt','retry') then
 update sm_campaign_v20.meta_dispatch set attempts=attempts+1 where id=eid and name=kind and state='claimed' and ((step='attempt' and attempts=0) or (step='retry' and attempts=1 and http_status=429));
 elsif step ~ '^provider:[0-9]{1,3}:[0-9]{1,10}:[0-9]{1,10}$' then
 update sm_campaign_v20.meta_dispatch set http_status=split_part(step,':',2)::int,
 error_code=nullif(split_part(step,':',3)::int,0),error_subcode=nullif(split_part(step,':',4)::int,0)
 where id=eid and name=kind and state='claimed' and attempts>0;
 elsif step in ('accepted','auth','permission','parameter','unconfirmed','rate_limit','config_missing','no_match') then
 update sm_campaign_v20.meta_dispatch set state=step,updated_at=now() where id=eid and name=kind and state='claimed' and
 (step='unconfirmed' or (step in ('config_missing','no_match') and attempts=0) or (step in ('accepted','auth','permission','parameter','rate_limit') and attempts>0));
 else return false; end if;
 return found;
end $$;
create or replace function public.sm_meta_health() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.sm_members where user_id=auth.uid() and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(x order by name),'[]') from (
 select name,(select scope from sm_campaign_v20.meta_scope where singleton) environment,
 count(*) actions,sum(attempts) attempts,count(*) filter(where queued) browser_queue,
 count(*) filter(where state='accepted') accepted,count(*) filter(where state='claimed') pending,
 count(*) filter(where state='unconfirmed') uncertain,count(*) filter(where state in ('auth','permission','parameter','rate_limit')) failed,
 count(*) filter(where state in ('config_missing','no_match')) suppressed,
 count(*) filter(where state='no_match') no_match,count(*) filter(where state='config_missing') missing,
 count(receipt_verified_at) receipts,count(dedup_verified_at) deduplicated,
 max(updated_at) filter(where state='accepted') last_ok,
 (array_agg(concat_ws(' / ',state,http_status,error_code,error_subcode) order by updated_at desc) filter(where state not in ('accepted','claimed')))[1] last_error
 from sm_campaign_v20.meta_dispatch where created_at>=now()-interval '24 hours' group by name) x);
end $$;
do $$ declare old text; patched text; begin
 select pg_get_functiondef('public.sm_aw02_entry_v1'::regproc) into old;
 patched:=replace(old,'''meta_no_optin''','''meta_no_optin'',''meta_no_match''');
 if patched=old then raise exception 'Review AW02 allowlist';end if;
 execute patched;
end $$;
