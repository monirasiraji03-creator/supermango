create table sm_research_v1.aw02_entry_counts(
day date not null,region text not null,stage text not null,hits bigint not null default 1,primary key(day,region,stage));
alter table sm_research_v1.aw02_entry_counts enable row level security;
revoke all on sm_research_v1.aw02_entry_counts from public,anon,authenticated;
create function public.sm_aw02_entry_v1(worker_key text, cohort text, stage_name text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if worker_key is null or worker_key !~ '^[0-9a-f]{64}$' or not exists(select 1 from sm_campaign_v20.gateway g where g.singleton and g.key_hash=encode(extensions.digest(worker_key,'sha256'),'hex')) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if cohort is null or cohort not in ('dhaka_savar','chattogram_sylhet','unknown') or stage_name is null or stage_name not in ('view','first_input','eligible','exit','start_failed','submit_failed') then return false;end if;
 insert into sm_research_v1.aw02_entry_counts as c(day,region,stage) values((now() at time zone 'Asia/Dhaka')::date,cohort,stage_name) on conflict(day,region,stage) do update set hits=c.hits+1;
 return true;
end $$;
revoke all on function public.sm_aw02_entry_v1(text,text,text) from public,authenticated,anon;
grant execute on function public.sm_aw02_entry_v1(text,text,text) to anon;
create or replace function public.sm_aw02_paid_funnel_v1() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members where user_id=auth.uid() and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501'; end if;
 return (select jsonb_agg(to_jsonb(f)||jsonb_build_object('entry',coalesce((select jsonb_object_agg(stage,n) from (select stage,sum(hits) n from sm_research_v1.aw02_entry_counts c where c.region=f.region group by stage) a),'{}'::jsonb)) order by region) from sm_research_v1.aw02_paid_funnel_v1 f);
end $$;