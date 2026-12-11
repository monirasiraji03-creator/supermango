create table sm_customer360_v1.identity_links (
 source_key text primary key, root_key text not null, evidence text not null check(length(trim(evidence)) between 12 and 500),
 actor uuid not null, linked_at timestamptz not null default now(), active boolean not null default true,
 check(source_key<>root_key));
alter table sm_customer360_v1.identity_links enable row level security;
revoke all on sm_customer360_v1.identity_links from public,anon,authenticated;
create table sm_customer360_v1.link_audit (
 id bigint generated always as identity primary key, source_key text not null, root_key text not null, action text not null check(action in ('link','unlink')), evidence text not null, actor uuid not null, recorded_at timestamptz not null default now());
alter table sm_customer360_v1.link_audit enable row level security;
revoke all on sm_customer360_v1.link_audit from public,anon,authenticated;
create or replace function sm_customer360_v1.change_link(p_action text,p_source text,p_root text,p_evidence text) returns jsonb language plpgsql security definer set search_path='' as $f$
declare caller uuid:=auth.uid(); existing sm_customer360_v1.identity_links%rowtype; source_type text; root_type text; source_phone text; root_phone text;
begin
 if caller is null or not exists(select 1 from public.sm_members where user_id=caller and active and role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_action is null or p_action not in ('link','unlink') or p_source is null or p_root is null or p_source=p_root or length(p_source)>100 or length(p_root)>100 or p_evidence is null or length(trim(p_evidence)) not between 12 and 500 then raise exception 'INVALID_LINK';end if;
 perform pg_advisory_xact_lock(76432001);
 select * into existing from sm_customer360_v1.identity_links where source_key=p_source;
 if p_action='unlink' then
  if not found or not existing.active or existing.root_key<>p_root then raise exception 'LINK_NOT_FOUND';end if;
  update sm_customer360_v1.identity_links set active=false where source_key=p_source;
 else
  select source,phone into source_type,source_phone from sm_customer360_v1.sources where source_key=p_source;
  select source,phone into root_type,root_phone from sm_customer360_v1.sources where source_key=p_root;
  if source_type is null or root_type is null or source_type=root_type then raise exception 'INVALID_CROSS_SOURCE';end if;
  if source_phone is not null and root_phone is not null and source_phone<>root_phone then raise exception 'PHONE_CONFLICT_REVIEW_REQUIRED';end if;
  if existing.active then
   if existing.root_key=p_root then return jsonb_build_object('linked',true,'idempotent',true);end if;
   raise exception 'SOURCE_ALREADY_LINKED';
  end if;
  if exists(select 1 from sm_customer360_v1.identity_links where active and (source_key=p_root or root_key=p_source)) then raise exception 'LINK_CHAIN_NOT_ALLOWED';end if;
  insert into sm_customer360_v1.identity_links(source_key,root_key,evidence,actor,active) values(p_source,p_root,trim(p_evidence),caller,true)
  on conflict(source_key) do update set root_key=excluded.root_key,evidence=excluded.evidence,actor=excluded.actor,linked_at=now(),active=true;
 end if;
 insert into sm_customer360_v1.link_audit(source_key,root_key,action,evidence,actor) values(p_source,p_root,p_action,trim(p_evidence),caller);
 return jsonb_build_object('linked',p_action='link','idempotent',false);
end $f$;
revoke all on function sm_customer360_v1.change_link(text,text,text,text) from public,anon,authenticated;
grant execute on function sm_customer360_v1.change_link(text,text,text,text) to authenticated;
create or replace function public.sm_customer360_link_v1(p_action text,p_source text,p_root text,p_evidence text) returns jsonb language sql security invoker set search_path='' as $f$ select sm_customer360_v1.change_link(p_action,p_source,p_root,p_evidence) $f$;
revoke all on function public.sm_customer360_link_v1(text,text,text,text) from public,anon,authenticated;
grant execute on function public.sm_customer360_link_v1(text,text,text,text) to authenticated;
create or replace function sm_customer360_v1.list_profiles(p_limit integer,p_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.sm_members m where m.user_id=auth.uid() and m.active and m.role='admin') then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'INVALID_PAGE';end if;
 with src as materialized(select * from sm_customer360_v1.sources), matches as (select phone,count(*) n from src where phone is not null group by phone having count(*)>1), links as (select l.source_key,l.root_key,l.linked_at from sm_customer360_v1.identity_links l join src s on s.source_key=l.source_key join src r on r.source_key=l.root_key where l.active), page as (select s.*,coalesce(m.n,0) possible_phone_matches,coalesce(l.root_key,s.source_key) customer_key,l.linked_at,case when l.root_key is not null then 'owner_confirmed' else 'source_only' end link_status from src s left join matches m on m.phone=s.phone left join links l on l.source_key=s.source_key order by occurred_at desc nulls last,source_key limit p_limit offset p_offset)
 select jsonb_build_object('source_records',(select count(*) from src),'candidate_phone_groups',(select count(*) from matches),'verified_cross_source_links',(select count(*) from links),'distinct_customer_count',null,'rows',coalesce((select jsonb_agg(to_jsonb(page) order by occurred_at desc nulls last,source_key) from page),'[]'::jsonb)) into result;
 return result;
end $f$;
