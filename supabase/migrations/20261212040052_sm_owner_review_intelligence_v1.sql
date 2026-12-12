create view sm_live_crm_v22.meta_triage_v1 as
with b as (select id,name,submitted_at,sm_customer360_v1.normalize_phone(phone) phone,coalesce(provider_profile,'{}')||coalesce(csv_profile,'{}') profile from sm_campaign_v20.meta_ad_leads)
select id,name,submitted_at,coalesce(profile->'lead_quality'->>'status','pending_review') quality,
case when profile->'lead_quality'->>'status'='owner_confirmed_fake' then 'blocked_fake' when profile->'lead_quality'->>'status'='suspicious_review' then 'exception' when profile->'lead_quality'->>'status'='qualified' then 'owner_qualified' when phone is not null and lower(trim(coalesce(profile->'answers'->>'advance_news',''))) in ('yes','হ্যাঁ','হাঁ','হা','জ্বি','জি') then 'reported_interest' else 'unconfirmed_interest' end stage
from b;
revoke all on sm_live_crm_v22.meta_triage_v1 from public,anon,authenticated;
create function public.sm_owner_review_v1() returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();sid text:=auth.jwt()->>'session_id';
begin
if a is null or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' or not sm_live_crm_v22.reply_actor(a,sid::uuid) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
return jsonb_build_object(
'sync',(select to_jsonb(s)-'run_id'-'singleton' from sm_live_crm_v22.auto_sync_run_v1 s),
'health',(select jsonb_build_object('finished_at',finished_at,'services',result->'services') from sm_credential_health_v1.state where mode='health'),
'recovery',(select jsonb_build_object('finished_at',finished_at,'status',result->>'status','pending',result->'pending') from sm_credential_health_v1.state where mode='reconcile'),
'items',coalesce((select jsonb_agg(to_jsonb(x)) from (select t.id thread_id,p.display_name,i.inferred_stage,i.banana_interest,t.needs_reply,case when s.provider_name is not null and p.display_name is distinct from s.provider_name then 'name_conflict' when s.status='history_unavailable' then 'history_unavailable' when s.status='partial' or s.history_complete=false then 'history_partial' when t.needs_reply then 'customer_reply' else 'none' end reason from sm_live_crm_v22.threads t left join sm_live_crm_v22.thread_profiles p on p.thread_id=t.id left join sm_live_crm_v22.auto_sync_v1 s on s.thread_id=t.id left join sm_live_crm_v22.intent_v1 i on i.thread_id=t.id where t.channel='messenger' and coalesce(p.classification,'unclassified') not in ('owner_test','validation_test') and (t.needs_reply or s.history_complete=false or s.provider_name is distinct from p.display_name and s.provider_name is not null) order by t.last_inbound desc limit 100)x),'[]'::jsonb),
'meta_pipeline',coalesce((select jsonb_object_agg(stage,n) from (select stage,count(*) n from sm_live_crm_v22.meta_triage_v1 group by stage) x),'{}'::jsonb),
'messenger_pipeline',coalesce((select jsonb_object_agg(inferred_stage,n) from (select i.inferred_stage,count(*) n from sm_live_crm_v22.intent_v1 i join sm_live_crm_v22.thread_profiles p using(thread_id) where p.classification='live' group by i.inferred_stage)x),'{}'::jsonb),
'suspicious',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,name from sm_live_crm_v22.meta_triage_v1 where stage='exception' order by submitted_at desc limit 50)x),'[]'::jsonb),
'identity_candidates',coalesce((select jsonb_agg(to_jsonb(x)) from (select m.source_key meta_key,t.source_key thread_key,m.name,case when t.phone is not null and t.phone=m.phone then 'same_phone' else 'same_name_only' end match_reason from sm_customer360_v1.sources t join sm_customer360_v1.sources m on m.source='meta' and t.source='messenger' and ((t.phone is not null and t.phone=m.phone) or (t.name is not null and lower(trim(t.name))=lower(trim(m.name)))) where coalesce(m.profile->'lead_quality'->>'status','')<>'owner_confirmed_fake' and not exists(select 1 from sm_customer360_v1.identity_links l where l.active and ((l.source_key=m.source_key and l.root_key=t.source_key) or (l.source_key=t.source_key and l.root_key=m.source_key))) order by t.source_key,m.source_key limit 50)x),'[]'::jsonb),
'dispatch_enabled',false);
end $$;
revoke all on function public.sm_owner_review_v1() from public,anon,authenticated;
grant execute on function public.sm_owner_review_v1() to authenticated;
CREATE OR REPLACE FUNCTION public.sm_inbox_context_v1(p_op text, p_thread uuid, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid:=auth.uid();sid text:=auth.jwt()->>'session_id';t sm_live_crm_v22.threads%rowtype;cls text;ph text;em text;ad text;proof text;ct jsonb;history jsonb;num bigint;rev integer;prior sm_live_crm_v22.thread_contact_details%rowtype;
begin
 if a is null or sid is null or sid !~ '^[0-9a-fA-F-]{36}$' or not sm_live_crm_v22.reply_actor(a,sid::uuid) then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 if p_thread is null or jsonb_typeof(p) is distinct from 'object' or length(p::text)>2500 then raise exception 'INVALID_CONTEXT_REQUEST';end if;
 select * into t from sm_live_crm_v22.threads where id=p_thread;
 if not found then raise exception 'THREAD_NOT_FOUND';end if;
 select classification into cls from sm_live_crm_v22.thread_profiles where thread_id=p_thread;
 if p_op='provider_ref' then
   if t.channel<>'messenger' or coalesce(cls,'unclassified') not in ('live','unclassified') then raise exception 'PROFILE_LOOKUP_NOT_ALLOWED';end if;
   return jsonb_build_object('thread_id',t.id,'account_ref',t.account_ref,'sender_ref',t.sender_ref);
 elsif p_op='read' then
   select jsonb_build_object('phone',phone,'email',email,'address',address,'source','owner_confirmed','updated_at',updated_at,'revision',revision) into ct from sm_live_crm_v22.thread_contact_details where thread_id=t.id;
   select count(*) into num from (select id from sm_live_crm_v22.messages where thread_id=t.id union all select request_id from sm_live_crm_v22.reply_ledger where thread_id=t.id and state='accepted' union all select id from sm_live_crm_v22.provider_replies_v1 v where v.thread_id=t.id and not exists(select 1 from sm_live_crm_v22.reply_ledger r where r.thread_id=t.id and r.provider_message_id=v.provider_event and r.state='accepted')) z;
   select coalesce(jsonb_agg(to_jsonb(z) order by occurred_at,event_id),'[]'::jsonb) into history from (
    select * from (select m.id::text event_id,'incoming'::text direction,m.occurred_at,m.kind,m.body,'received'::text state from sm_live_crm_v22.messages m where m.thread_id=t.id
      union all select r.request_id::text,'outgoing',coalesce(r.finished_at,r.created_at),'text',r.body,'accepted' from sm_live_crm_v22.reply_ledger r where r.thread_id=t.id and r.state='accepted' union all select v.id::text,'outgoing',v.occurred_at,'text',v.body,'provider_synced' from sm_live_crm_v22.provider_replies_v1 v where v.thread_id=t.id and not exists(select 1 from sm_live_crm_v22.reply_ledger r where r.thread_id=t.id and r.provider_message_id=v.provider_event and r.state='accepted')) v order by occurred_at desc,event_id desc limit 200) z;
   return jsonb_build_object('thread_id',t.id,'channel',t.channel,'contact',coalesce(ct,'{}'::jsonb),'timeline',history,'total',num,'intelligence',coalesce((select to_jsonb(i)-'thread_id' from sm_live_crm_v22.intent_v1 i where i.thread_id=t.id),'{}'::jsonb),'history_sync',coalesce((select jsonb_build_object('status',status,'checked_at',checked_at,'complete',history_complete) from sm_live_crm_v22.auto_sync_v1 where thread_id=t.id),'{}'::jsonb),'consent_status','UNVERIFIED','dispatch_enabled',false);
 elsif p_op='save_contact' then
   if coalesce(cls,'unclassified')<>'live' then raise exception 'LIVE_CLASSIFICATION_REQUIRED';end if;
   if (select count(*) from jsonb_object_keys(p))<>5 or not(p ?& array['phone','email','address','evidence','expected_revision']) or jsonb_typeof(p->'expected_revision') is distinct from 'number' or (p->>'expected_revision') !~ '^[0-9]{1,9}$' or jsonb_typeof(p->'evidence') is distinct from 'string' or exists(select 1 from jsonb_each(p) k where k.key in ('phone','email','address') and jsonb_typeof(k.value) not in ('string','null')) then raise exception 'INVALID_CONTACT';end if;
   ph:=nullif(trim(p->>'phone'),'');em:=nullif(trim(p->>'email'),'');ad:=nullif(trim(p->>'address'),'');proof:=trim(p->>'evidence');
   if ph is not null then ph:=sm_customer360_v1.normalize_phone(ph);if ph is null or ph !~ '^\+8801[3-9][0-9]{8}$' then raise exception 'PHONE_FORMAT_REVIEW';end if;end if;
   if proof is null or length(proof) not between 1 and 500 or (em is not null and (length(em)>254 or em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (ad is not null and (length(ad)>300 or ad ~ '[[:cntrl:]]')) then raise exception 'INVALID_CONTACT';end if;
   perform 1 from sm_live_crm_v22.threads where id=t.id for update;
   select classification into cls from sm_live_crm_v22.thread_profiles where thread_id=t.id;
   if cls is distinct from 'live' then raise exception 'LIVE_CLASSIFICATION_REQUIRED';end if;
   select * into prior from sm_live_crm_v22.thread_contact_details where thread_id=t.id for update;
   rev:=coalesce(prior.revision,0);
   if rev<>(p->>'expected_revision')::integer then raise exception 'CONTACT_CHANGED_REFRESH';end if;
   if rev>0 then
     insert into sm_live_crm_v22.thread_contact_history(thread_id,revision,previous_record) values(t.id,rev,to_jsonb(prior));
   end if;
   insert into sm_live_crm_v22.thread_contact_details(thread_id,phone,email,address,evidence,updated_by,revision) values(t.id,ph,em,ad,proof,a,rev+1)
   on conflict(thread_id) do update set phone=excluded.phone,email=excluded.email,address=excluded.address,evidence=excluded.evidence,updated_by=excluded.updated_by,updated_at=now(),revision=excluded.revision;
   return jsonb_build_object('ok',true,'thread_id',t.id,'dispatch_enabled',false);
 else raise exception 'INVALID_CONTEXT_OPERATION';end if;
end $function$
;
create or replace view sm_customer360_v1.sources as  SELECT 'meta:'::text || m.id AS source_key,
    'meta'::text AS source,
    m.submitted_at AS occurred_at,
    NULLIF(TRIM(BOTH FROM m.name), ''::text) AS name,
    sm_customer360_v1.normalize_phone(m.phone) AS phone,
    NULLIF(TRIM(BOTH FROM m.email), ''::text) AS email,
    'reported'::text AS identity_status,
    COALESCE(m.provider_profile, '{}'::jsonb) || COALESCE(m.csv_profile, '{}'::jsonb) AS profile,
    'new'::text AS stage
   FROM sm_campaign_v20.meta_ad_leads m
UNION ALL
 SELECT 'priority:'::text || l.id AS source_key,
    'priority'::text AS source,
    l.created_at AS occurred_at,
    NULLIF(TRIM(BOTH FROM l.profile ->> 'customer_name'::text), ''::text) AS name,
    sm_customer360_v1.normalize_phone(l.phone) AS phone,
    NULL::text AS email,
    'reported'::text AS identity_status,
    COALESCE(l.profile, '{}'::jsonb) AS profile,
    l.state AS stage
   FROM sm_campaign_v20.leads l
  WHERE l.withdrawn_at IS NULL AND l.state <> 'withdrawn'::text
UNION ALL
 SELECT 'thread:'::text || t.id AS source_key,
    t.channel AS source,
    t.last_inbound AS occurred_at,
    NULLIF(TRIM(BOTH FROM p.display_name), ''::text) AS name,
    c.phone,
    c.email,
        CASE
            WHEN p.name_source = 'owner_confirmed'::text THEN 'name_reviewed'::text
            ELSE 'reported'::text
        END AS identity_status,
    jsonb_build_object('classification', p.classification, 'name_source', p.name_source, 'needs_reply', t.needs_reply, 'unread', t.unread, 'address_reported', c.address, 'contact_source',
        CASE
            WHEN c.thread_id IS NOT NULL THEN 'owner_confirmed'::text
            ELSE 'unverified'::text
        END) || jsonb_build_object('intelligence',coalesce(to_jsonb(i)-'thread_id','{}'::jsonb)) AS profile,
    'conversation'::text AS stage
   FROM sm_live_crm_v22.threads t
     JOIN sm_live_crm_v22.thread_profiles p ON p.thread_id = t.id
     LEFT JOIN sm_live_crm_v22.thread_contact_details c ON c.thread_id = t.id
     LEFT JOIN sm_live_crm_v22.intent_v1 i ON i.thread_id=t.id
  WHERE p.classification = 'live'::text;;

