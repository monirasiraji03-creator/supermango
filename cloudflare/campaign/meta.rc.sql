-- Apply with aw02-health.rc.sql in staging. No raw identifiers or URLs.
create table sm_campaign_v20.meta_dispatch (
 id uuid primary key, name text not null check(name in ('PageView','ViewContent','WhatsAppChannelClick','CompleteRegistration')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 state text not null default 'claimed', queued boolean not null default false
);
alter table sm_campaign_v20.meta_dispatch enable row level security;
revoke all on sm_campaign_v20.meta_dispatch from public,anon,authenticated;
create function public.sm_meta_step(worker_key text,eid uuid,kind text,step text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if worker_key is null or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if step='claim' then
 insert into sm_campaign_v20.meta_dispatch(id,name) values(eid,kind) on conflict do nothing;
 elsif step='queued' then
 update sm_campaign_v20.meta_dispatch set queued=true where id=eid and name=kind and not queued;
 elsif step in ('accepted','auth','permission','parameter','unconfirmed','rate_limit','config_missing') then
 update sm_campaign_v20.meta_dispatch set state=step,updated_at=now() where id=eid and name=kind and state='claimed';
 else return false; end if;
 return found;
end $$;
revoke all on function public.sm_meta_step(text,uuid,text,text) from public,authenticated;
grant execute on function public.sm_meta_step(text,uuid,text,text) to anon;
create function public.sm_meta_health() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.sm_members where user_id=auth.uid() and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(x),'[]') from (select name,count(*) actions,count(*) filter(where queued) browser_queue,
 count(*) filter(where state='accepted') accepted,count(*) filter(where state='claimed') pending,
 count(*) filter(where state='unconfirmed') uncertain,count(*) filter(where state in ('auth','permission','parameter','rate_limit')) failed,
 count(*) filter(where state='config_missing') missing,max(updated_at) filter(where state='accepted') last_ok,
 (array_agg(state order by updated_at desc) filter(where state not in ('accepted','claimed')))[1] last_error
 from sm_campaign_v20.meta_dispatch where created_at>=now()-interval '24 hours' group by name) x);
end $$;
revoke all on function public.sm_meta_health() from public,anon;
grant execute on function public.sm_meta_health() to authenticated;
