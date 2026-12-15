CREATE OR REPLACE FUNCTION sm_customer360_v1.list_profiles(p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members m where m.user_id=auth.uid() and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'INVALID_PAGE';end if;
 with src as materialized(select * from sm_customer360_v1.sources), matches as (select phone,count(*) n from src where phone is not null group by phone having count(*)>1), links as (select l.source_key,l.root_key,l.linked_at from sm_customer360_v1.identity_links l join src s on s.source_key=l.source_key join src r on r.source_key=l.root_key where l.active), page as (select s.*,coalesce(m.n,0) possible_phone_matches,coalesce(l.root_key,s.source_key) customer_key,l.linked_at,case when l.root_key is not null then 'owner_confirmed' else 'source_only' end link_status from src s left join matches m on m.phone=s.phone left join links l on l.source_key=s.source_key order by occurred_at desc nulls last,source_key limit p_limit offset p_offset)
 select jsonb_build_object('source_records',(select count(*) from src),'candidate_phone_groups',(select count(*) from matches),'verified_cross_source_links',(select count(*) from links),'distinct_customer_count',null,'rows',coalesce((select jsonb_agg(to_jsonb(page) order by occurred_at desc nulls last,source_key) from page),'[]'::jsonb)) into result;
 return result || jsonb_build_object('social_coverage', (select jsonb_object_agg(s.source,jsonb_build_object('verified_accounts',(select count(*) from sm_customer360_v1.social_accounts a where a.platform=s.platform and a.enabled),'reviewed_sources',(select count(*) from sm_customer360_v1.sources x where x.source=s.source))) from (values ('instagram_dm','instagram'),('facebook_comment','facebook'),('instagram_comment','instagram')) s(source,platform)));
end $function$;
