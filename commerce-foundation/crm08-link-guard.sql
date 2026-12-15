CREATE OR REPLACE FUNCTION sm_customer360_v1.change_link(p_action text, p_source text, p_root text, p_evidence text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if exists(select 1 from sm_customer360_v1.sources s where s.source_key in (p_source,p_root) and s.source='meta' and s.profile->'lead_quality'->>'status'='owner_confirmed_fake') then raise exception 'FAKE_SOURCE_LINK_DENIED';end if;
  if exists(select 1 from sm_customer360_v1.sources candidate cross join sm_customer360_v1.sources member
   where candidate.source_key=p_source and (member.source_key=p_root or member.source_key in(select l.source_key from sm_customer360_v1.identity_links l where l.active and l.root_key=p_root))
   and ((candidate.phone is not null and member.phone is not null and candidate.phone<>member.phone) or
     (nullif(trim(candidate.email),'') is not null and nullif(trim(member.email),'') is not null and lower(trim(candidate.email))<>lower(trim(member.email))))) then raise exception 'CONTACT_CONFLICT_REVIEW_REQUIRED';end if;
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
end $function$;
