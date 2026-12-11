create schema if not exists sm_customer360_v1;
revoke all on schema sm_customer360_v1 from public,anon,authenticated;
grant usage on schema sm_customer360_v1 to authenticated;
create or replace function sm_customer360_v1.normalize_phone(p text) returns text language sql immutable set search_path='' as $f$
 select case when x ~ '^8801[3-9][0-9]{8}$' then '+'||x when x ~ '^01[3-9][0-9]{8}$' then '+88'||x when x ~ '^1[3-9][0-9]{8}$' then '+880'||x else null end from (select regexp_replace(translate(coalesce(p,''),'০১২৩৪৫৬৭৮৯','0123456789'),'[ +().-]','','g') x) n
$f$;
revoke all on function sm_customer360_v1.normalize_phone(text) from public,anon,authenticated;
create or replace view sm_customer360_v1.sources with (security_invoker=true) as
select 'meta:'||m.id as source_key,'meta'::text as source,m.submitted_at as occurred_at,nullif(trim(m.name),'') as name,sm_customer360_v1.normalize_phone(m.phone) as phone,nullif(trim(m.email),'') as email,'reported'::text as identity_status,coalesce(m.csv_profile,'{}'::jsonb) as profile,'new'::text as stage from sm_campaign_v20.meta_ad_leads m
union all
select 'priority:'||l.id,'priority',l.created_at,nullif(trim(l.profile->>'customer_name'),''),sm_customer360_v1.normalize_phone(l.phone),null::text,'reported',coalesce(l.profile,'{}'::jsonb),l.state from sm_campaign_v20.leads l where l.withdrawn_at is null and l.state<>'withdrawn'
union all
select 'thread:'||t.id,t.channel,t.last_inbound,nullif(trim(p.display_name),''),null::text,null::text,case when p.name_source='verified' then 'name_reviewed' else 'reported' end,jsonb_build_object('classification',p.classification,'name_source',p.name_source,'needs_reply',t.needs_reply,'unread',t.unread),'conversation' from sm_live_crm_v22.threads t join sm_live_crm_v22.thread_profiles p on p.thread_id=t.id where p.classification='live';
revoke all on sm_customer360_v1.sources from public,anon,authenticated;
create or replace function sm_customer360_v1.list_profiles(p_limit integer,p_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members m where m.user_id=auth.uid() and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'INVALID_PAGE';end if;
 with src as materialized(select * from sm_customer360_v1.sources), matches as (select phone,count(*) n from src where phone is not null group by phone having count(*)>1), page as (select s.*,coalesce(m.n,0) possible_phone_matches from src s left join matches m on m.phone=s.phone order by occurred_at desc nulls last,source_key limit p_limit offset p_offset)
 select jsonb_build_object('source_records',(select count(*) from src),'candidate_phone_groups',(select count(*) from matches),'verified_cross_source_links',0,'distinct_customer_count',null,'rows',coalesce((select jsonb_agg(to_jsonb(page) order by occurred_at desc nulls last,source_key) from page),'[]'::jsonb)) into result;
 return result;
end $f$;
revoke all on function sm_customer360_v1.list_profiles(integer,integer) from public,anon,authenticated;
grant execute on function sm_customer360_v1.list_profiles(integer,integer) to authenticated;
create or replace function public.sm_customer360_list_v1(p_limit integer default 100,p_offset integer default 0) returns jsonb language sql stable security invoker set search_path='' as $f$ select sm_customer360_v1.list_profiles(p_limit,p_offset) $f$;
revoke all on function public.sm_customer360_list_v1(integer,integer) from public,anon,authenticated;
grant execute on function public.sm_customer360_list_v1(integer,integer) to authenticated;
